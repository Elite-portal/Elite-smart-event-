/* ---------- Staff check-in ---------- */

const auth = firebase.auth();

let eventId = "";
let eventInfo = {};
let stream = null;
let scanning = false;
let detector = null;
let current = null;
let busy = false;
let lastMethod = "qr";

const canvas = document.createElement("canvas");

function el(id) {
  return document.getElementById(id);
}

function eventRef() {
  return db.collection("events").doc(eventId);
}

function now() {
  return firebase.firestore.FieldValue.serverTimestamp();
}

function whenText(ts) {
  let d = null;
  if (ts && ts.toDate) {
    d = ts.toDate();
  } else if (ts instanceof Date) {
    d = ts;
  }
  return d ? d.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "just now";
}

function addLine(parent, text, big) {
  const p = document.createElement("p");
  p.textContent = text;
  if (big) {
    p.style.fontSize = "1.6em";
    p.style.fontWeight = "bold";
  }
  parent.appendChild(p);
}

/* ---------- Login ---------- */

el("stLoginBtn").addEventListener("click", async function () {
  const email = el("stEmail").value.trim();
  const password = el("stPassword").value;
  const msg = el("stLoginMsg");

  if (email === "" || password === "") {
    msg.textContent = "Please enter your email and password.";
    return;
  }

  msg.textContent = "Signing in...";

  try {
    await auth.signInWithEmailAndPassword(email, password);
    el("stPassword").value = "";
    msg.textContent = "";
  } catch (error) {
    msg.textContent = "Login failed. Check your email and password.";
  }
});

el("stLogout").addEventListener("click", function () {
  auth.signOut();
});

auth.onAuthStateChanged(function (user) {
  if (user) {
    el("stLogin").style.display = "none";
    el("stMain").style.display = "block";
    el("stWho").textContent = "Signed in as " + user.email;
    loadEvents();
  } else {
    stopScan();
    el("stLogin").style.display = "block";
    el("stMain").style.display = "none";
  }
});

/* ---------- Event choice ---------- */

async function chooseEvent() {
  eventId = el("stEvent").value;

  try {
    localStorage.setItem("staff-event", eventId);
  } catch (e) {
    // storage not available
  }

  eventInfo = {};
  if (!eventId) {
    return;
  }

  try {
    const doc = await eventRef().get();
    eventInfo = doc.exists ? doc.data() : {};
  } catch (error) {
    el("stMsg").textContent = "Error: " + error.message;
  }
}

async function loadEvents() {
  const sel = el("stEvent");
  sel.innerHTML = "";

  try {
    const snap = await db.collection("events").orderBy("createdAt", "desc").get();
    snap.forEach(function (doc) {
      const opt = document.createElement("option");
      opt.value = doc.id;
      opt.textContent = doc.data().eventName || doc.id;
      sel.appendChild(opt);
    });

    let saved = "";
    try {
      saved = localStorage.getItem("staff-event") || "";
    } catch (e) {
      saved = "";
    }
    if (saved && Array.from(sel.options).some(function (o) {
      return o.value === saved;
    })) {
      sel.value = saved;
    }

    await chooseEvent();
  } catch (error) {
    el("stMsg").textContent = "Error: " + error.message;
  }
}

el("stEvent").addEventListener("change", chooseEvent);

/* ---------- Result card ---------- */

function attendanceText(g) {
  return g.arrived ? "Checked in at " + whenText(g.arrivedAt) : "Not checked in";
}

function showVerdict(kind, id, g, pass, note) {
  const styles = {
    valid: ["✔ VALID INVITATION", "#1b8a3a", "#ffffff"],
    checked: ["✔ GUEST CHECKED IN", "#1b8a3a", "#ffffff"],
    already: ["⚠ ALREADY CHECKED IN", "#d68910", "#171717"],
    notfound: ["✖ GUEST NOT FOUND", "#c0392b", "#ffffff"],
    cancelled: ["✖ INVITATION CANCELLED", "#c0392b", "#ffffff"],
    wrong: ["✖ WRONG EVENT", "#c0392b", "#ffffff"]
  };
  const s = styles[kind];

  const v = el("stVerdict");
  v.textContent = s[0];
  v.style.cssText = "background:" + s[1] + ";color:" + s[2] + ";font-size:1.5em;font-weight:bold;padding:18px;border-radius:12px;margin-bottom:14px";

  const d = el("stDetails");
  d.innerHTML = "";

  if (g) {
    addLine(d, g.name, true);
    addLine(d, "Guest ID: " + (pass && pass.code ? pass.code : "no QR pass"), false);
    addLine(d, "Event: " + (eventInfo.eventName || eventId), false);
    addLine(d, "Invitation: " + (kind === "cancelled" ? "Cancelled" : (pass ? "Valid" : "No QR pass")), false);
    addLine(d, "Table: " + (g.table || "-"), false);
    addLine(d, "Seat: " + (Number(g.seat) > 0 ? g.seat : "to be announced"), false);
    addLine(d, "Attendance: " + attendanceText(g), false);
  }

  if (note) {
    addLine(d, note, false);
  }

  current = g ? { id: id, g: g, pass: pass } : null;
  el("stConfirmBtn").style.display = kind === "valid" ? "block" : "none";
  el("stConfirmBtn").disabled = false;

  el("stResults").innerHTML = "";
  el("stResultCard").style.display = "block";
  el("stResultCard").scrollIntoView({ behavior: "smooth", block: "start" });
}

function logResult(result, id, g, pass, method) {
  const u = auth.currentUser;
  eventRef().collection("checkinLog").add({
    result: result,
    guestId: id || "",
    code: pass && pass.code ? pass.code : "",
    name: g ? g.name : "",
    method: method,
    staffId: u ? u.uid : "",
    staffEmail: u ? u.email : "",
    at: now()
  }).catch(function () {
    // the check-in itself is not blocked by a logging problem
  });
}

function judge(id, g, pass, method) {
  if (pass && pass.status === "revoked") {
    showVerdict("cancelled", id, g, pass, "Do not admit without the organiser's approval.");
    logResult("cancelled", id, g, pass, method);
    return;
  }

  if (g.arrived) {
    showVerdict("already", id, g, pass, "Previous check-in: " + whenText(g.arrivedAt));
    logResult("already", id, g, pass, method);
    return;
  }

  showVerdict("valid", id, g, pass, pass ? "" : "This guest has no QR pass (manual check-in).");
}

/* ---------- Scanning ---------- */

function parseScan(text) {
  let ev = "";
  let t = String(text).trim();

  try {
    const u = new URL(t);
    ev = u.searchParams.get("event") || "";
    t = u.searchParams.get("t") || "";
  } catch (e) {
    // a plain token, not a link
  }

  return { ev: ev, t: t };
}

async function handleScan(text) {
  const p = parseScan(text);

  if (!eventId) {
    el("stMsg").textContent = "Please choose an event first.";
    return;
  }

  if (p.ev && p.ev !== eventId) {
    showVerdict("wrong", "", null, null, "This invitation belongs to a different event. Do not admit.");
    logResult("wrongevent", "", null, null, "qr");
    return;
  }

  if (!/^[A-Za-z0-9_-]{10,64}$/.test(p.t)) {
    showVerdict("notfound", "", null, null, "This QR code is not a valid invitation.");
    logResult("notfound", "", null, null, "qr");
    return;
  }

  try {
    const pd = await eventRef().collection("passes").doc(p.t).get();

    if (!pd.exists) {
      showVerdict("notfound", "", null, null, "This QR code is not recognised for this event.");
      logResult("notfound", "", null, null, "qr");
      return;
    }

    const pass = pd.data();
    const gd = await eventRef().collection("guests").doc(pass.guestId).get();

    if (!gd.exists) {
      showVerdict("notfound", "", null, null, "The guest record was not found.");
      logResult("notfound", pass.guestId, null, pass, "qr");
      return;
    }

    judge(pass.guestId, gd.data(), pass, "qr");
  } catch (error) {
    el("stMsg").textContent = "Error: " + error.message;
  }
}

function stopScan() {
  scanning = false;

  if (stream) {
    stream.getTracks().forEach(function (t) {
      t.stop();
    });
    stream = null;
  }

  el("stScanner").style.display = "none";
}

async function scanLoop() {
  if (!scanning) {
    return;
  }

  const video = el("stVideo");
  let text = "";

  try {
    if (detector) {
      const codes = await detector.detect(video);
      if (codes.length > 0) {
        text = codes[0].rawValue;
      }
    } else if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      const w = 480;
      canvas.width = w;
      canvas.height = Math.round(video.videoHeight * (w / video.videoWidth));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
      if (code) {
        text = code.data;
      }
    }
  } catch (e) {
    // try again on the next frame
  }

  if (text) {
    stopScan();
    handleScan(text);
    return;
  }

  setTimeout(scanLoop, 200);
}

async function startScan() {
  stopScan();
  el("stMsg").textContent = "";
  el("stResultCard").style.display = "none";

  if (!eventId) {
    el("stMsg").textContent = "Please choose an event first.";
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    el("stMsg").textContent = "This browser cannot use the camera. Please use the search box instead.";
    return;
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
  } catch (error) {
    el("stMsg").textContent = "The camera is not allowed. Open your browser's site settings, allow the camera for this page, then reload and try again. You can still search by name or Guest ID.";
    return;
  }

  const video = el("stVideo");
  video.srcObject = stream;
  el("stScanner").style.display = "block";
  el("stScanner").scrollIntoView({ behavior: "smooth", block: "start" });

  try {
    await video.play();
  } catch (e) {
    // the video starts when the browser allows it
  }

  detector = null;
  if ("BarcodeDetector" in window) {
    try {
      detector = new BarcodeDetector({ formats: ["qr_code"] });
    } catch (e) {
      detector = null;
    }
  }

  scanning = true;
  scanLoop();
}

el("stScanBtn").addEventListener("click", startScan);
el("stStopBtn").addEventListener("click", stopScan);
el("stBackBtn").addEventListener("click", startScan);

/* ---------- Confirm entry ---------- */

el("stConfirmBtn").addEventListener("click", async function () {
  if (!current || busy) {
    return;
  }

  busy = true;
  el("stConfirmBtn").disabled = true;

  try {
    const ref = eventRef().collection("guests").doc(current.id);

    const outcome = await db.runTransaction(async function (tx) {
      const snap = await tx.get(ref);

      if (!snap.exists) {
        return { kind: "notfound" };
      }

      const data = snap.data();
      if (data.arrived) {
        return { kind: "already", g: data };
      }

      tx.update(ref, {
        arrived: true,
        arrivedAt: now(),
        arrivedBy: auth.currentUser.uid,
        arrivedVia: "staff"
      });
      return { kind: "approved" };
    });

    const id = current.id;
    const pass = current.pass;

    if (outcome.kind === "approved") {
      const g = Object.assign({}, current.g, { arrived: true, arrivedAt: new Date() });
      showVerdict("checked", id, g, pass, "Entry confirmed. Please welcome the guest.");
            logResult("approved", id, g, pass, lastMethod);
    } else if (outcome.kind === "already") {
      showVerdict("already", id, outcome.g, pass, "Someone else just checked this guest in. Previous check-in: " + whenText(outcome.g.arrivedAt));
      logResult("already", id, outcome.g, pass, "confirmed");
    } else {
      showVerdict("notfound", "", null, null, "The guest record was not found.");
    }
  } catch (error) {
    el("stMsg").textContent = "Error: " + error.message;
    el("stConfirmBtn").disabled = false;
  }

  busy = false;
});

/* ---------- Manual search ---------- */

function capitalise(s) {
  return s.replace(/\b\w/g, function (c) {
    return c.toUpperCase();
  });
}

async function searchGuests(q) {
  const found = {};

  const digits = q.replace(/\s+/g, "");
  if (/^[0-9+]{6,}$/.test(digits)) {
    const d = await eventRef().collection("guests").doc(digits).get();
    if (d.exists) {
      found[d.id] = d.data();
    }
  }

  if (/^[A-Za-z0-9]{6}$/.test(q)) {
    const ps = await eventRef().collection("guestPasses").where("code", "==", q.toUpperCase()).limit(3).get();
    for (const p of ps.docs) {
      const gd = await eventRef().collection("guests").doc(p.id).get();
      if (gd.exists) {
        found[gd.id] = gd.data();
      }
    }
  }

  const variants = [q, capitalise(q), q.toLowerCase(), q.toUpperCase()].filter(function (v, i, a) {
    return a.indexOf(v) === i;
  });

  for (const v of variants) {
    const ns = await eventRef().collection("guests").orderBy("name").startAt(v).endAt(v + "\uf8ff").limit(10).get();
    ns.forEach(function (d) {
      found[d.id] = d.data();
    });
  }

  return found;
}

async function openManual(id, g) {
  let pass = null;
  try {
    const pd = await eventRef().collection("guestPasses").doc(id).get();
    pass = pd.exists ? pd.data() : null;
  } catch (e) {
    pass = null;
  }
  judge(id, g, pass, "manual");
}

async function runSearch() {
  const q = el("stSearch").value.trim();
  const out = el("stResults");
  const msg = el("stMsg");

  out.innerHTML = "";
  msg.textContent = "";
  el("stResultCard").style.display = "none";

  if (!eventId) {
    msg.textContent = "Please choose an event first.";
    return;
  }

  if (q.length < 2) {
    msg.textContent = "Please type at least two characters.";
    return;
  }

  msg.textContent = "Searching...";

  try {
    const found = await searchGuests(q);
    const ids = Object.keys(found);

    msg.textContent = ids.length === 0 ? "No guest found. Try another spelling, the Guest ID or the phone number." : "";

    ids.slice(0, 10).forEach(function (id) {
      const g = found[id];
      const b = document.createElement("button");
      b.style.marginTop = "8px";
      b.textContent = g.name + " — " + (g.table || "-") + ", seat " + (Number(g.seat) > 0 ? g.seat : "?") + (g.arrived ? " ✔" : "");
      b.addEventListener("click", function () {
        openManual(id, g);
      });
      out.appendChild(b);
    });
  } catch (error) {
    msg.textContent = "Error: " + error.message;
  }
}

el("stSearchBtn").addEventListener("click", runSearch);
el("stSearch").addEventListener("keydown", function (e) {
  if (e.key === "Enter") {
    runSearch();
  }
});
/* ---------- Roles and exceptions (step 2e) ---------- */

let role = "";
let staffEvents = [];

function roleLabel() {
  if (role === "admin") {
    return "Administrator";
  }
  return role === "supervisor" ? "Event supervisor" : "Check-in staff";
}

function canException() {
  return role === "admin" || role === "supervisor";
}

async function detectRole(user) {
  role = "";
  staffEvents = [];

  try {
    const a = await db.collection("admins").doc(user.uid).get();
    if (a.exists) {
      role = "admin";
      return;
    }
  } catch (e) {
    // not an administrator
  }

  try {
    const s = await db.collection("staff").doc(user.uid).get();
    if (s.exists && s.data().active === true) {
      role = s.data().role === "supervisor" ? "supervisor" : "checkin";
      staffEvents = s.data().events || [];
    }
  } catch (e) {
    role = "";
  }
}

function addOption(sel, id, name) {
  const opt = document.createElement("option");
  opt.value = id;
  opt.textContent = name;
  sel.appendChild(opt);
}

async function loadEvents() {
  const sel = el("stEvent");
  const user = auth.currentUser;

  sel.innerHTML = "";
  eventId = "";

  if (!user) {
    return;
  }

  await detectRole(user);

  if (!role) {
    el("stWho").textContent = "Signed in as " + user.email;
    el("stMsg").textContent = "This account has no check-in access. Please ask the organiser to set you up.";
    return;
  }

  el("stWho").textContent = "Signed in as " + user.email + " (" + roleLabel() + ")";

  try {
    if (role === "admin") {
      const snap = await db.collection("events").orderBy("createdAt", "desc").get();
      snap.forEach(function (doc) {
        addOption(sel, doc.id, doc.data().eventName || doc.id);
      });
    } else {
      for (const id of staffEvents) {
        try {
          const d = await db.collection("events").doc(id).get();
          if (d.exists) {
            addOption(sel, id, d.data().eventName || id);
          }
        } catch (e) {
          // an event this person cannot open is skipped
        }
      }
    }

    if (sel.options.length === 0) {
      el("stMsg").textContent = "No events are assigned to you yet.";
      return;
    }

    let saved = "";
    try {
      saved = localStorage.getItem("staff-event") || "";
    } catch (e) {
      saved = "";
    }
    if (saved && Array.from(sel.options).some(function (o) {
      return o.value === saved;
    })) {
      sel.value = saved;
    }

    await chooseEvent();
  } catch (error) {
    el("stMsg").textContent = "Error: " + error.message;
  }
}

function showVerdict(kind, id, g, pass, note) {
  const styles = {
    valid: ["✔ VALID INVITATION", "#1b8a3a", "#ffffff"],
    checked: ["✔ GUEST CHECKED IN", "#1b8a3a", "#ffffff"],
    already: ["⚠ ALREADY CHECKED IN", "#d68910", "#171717"],
    notfound: ["✖ GUEST NOT FOUND", "#c0392b", "#ffffff"],
    cancelled: ["✖ INVITATION CANCELLED", "#c0392b", "#ffffff"],
    wrong: ["✖ WRONG EVENT", "#c0392b", "#ffffff"],
    nopass: ["✖ NO QR PASS", "#c0392b", "#ffffff"]
  };
  const s = styles[kind];

  const v = el("stVerdict");
  v.textContent = s[0];
  v.style.cssText = "background:" + s[1] + ";color:" + s[2] + ";font-size:1.5em;font-weight:bold;padding:18px;border-radius:12px;margin-bottom:14px";

  const d = el("stDetails");
  d.innerHTML = "";

  if (g) {
    addLine(d, g.name, true);
    addLine(d, "Guest ID: " + (pass && pass.code ? pass.code : "no QR pass"), false);
    addLine(d, "Event: " + (eventInfo.eventName || eventId), false);
    addLine(d, "Invitation: " + (kind === "cancelled" ? "Cancelled" : (pass ? "Valid" : "No QR pass")), false);
    addLine(d, "Table: " + (g.table || "-"), false);
    addLine(d, "Seat: " + (Number(g.seat) > 0 ? g.seat : "to be announced"), false);
    addLine(d, "Attendance: " + attendanceText(g), false);
  }

  if (note) {
    addLine(d, note, false);
  }

  current = g ? { id: id, g: g, pass: pass } : null;

  el("stConfirmBtn").style.display = kind === "valid" ? "block" : "none";
  el("stConfirmBtn").disabled = false;
  el("stExceptionBtn").style.display = (kind === "cancelled" || kind === "nopass") && canException() && g ? "block" : "none";
  el("stExceptionBtn").disabled = false;

  el("stResults").innerHTML = "";
  el("stResultCard").style.display = "block";
  el("stResultCard").scrollIntoView({ behavior: "smooth", block: "start" });
}

function judge(id, g, pass, method) {
  const help = canException() ? "You can approve an exception." : "Do not admit. Please call a supervisor.";

  if (pass && pass.status === "revoked") {
    showVerdict("cancelled", id, g, pass, help);
    logResult("cancelled", id, g, pass, method);
    return;
  }

  if (g.arrived) {
    showVerdict("already", id, g, pass, "Previous check-in: " + whenText(g.arrivedAt));
    logResult("already", id, g, pass, method);
    return;
  }

  if (!pass) {
    showVerdict("nopass", id, g, null, "No QR pass exists for this guest. " + help);
    logResult("nopass", id, g, null, method);
    return;
  }

    lastMethod = method;
  showVerdict("valid", id, g, pass, "");
}

el("stExceptionBtn").addEventListener("click", async function () {
  if (!current || busy || !canException()) {
    return;
  }

  const note = (prompt("Reason for allowing this entry (required):") || "").trim();

  if (note.length < 3) {
    el("stMsg").textContent = "A reason is required to approve an exception.";
    return;
  }

  busy = true;
  el("stExceptionBtn").disabled = true;

  try {
    const ref = eventRef().collection("guests").doc(current.id);

    const outcome = await db.runTransaction(async function (tx) {
      const snap = await tx.get(ref);

      if (!snap.exists) {
        return { kind: "notfound" };
      }

      if (snap.data().arrived) {
        return { kind: "already", g: snap.data() };
      }

      tx.update(ref, {
        arrived: true,
        arrivedAt: now(),
        arrivedBy: auth.currentUser.uid,
        arrivedVia: "exception",
        exceptionNote: note.slice(0, 200)
      });
      return { kind: "approved" };
    });

    const id = current.id;
    const pass = current.pass;

    if (outcome.kind === "approved") {
      const g = Object.assign({}, current.g, { arrived: true, arrivedAt: new Date() });
      showVerdict("checked", id, g, pass, "Exception approved. Reason saved: " + note);

      const u = auth.currentUser;
      eventRef().collection("checkinLog").add({
        result: "exception",
        guestId: id,
        code: pass && pass.code ? pass.code : "",
        name: g.name,
        method: "exception",
        staffId: u.uid,
        staffEmail: u.email,
        note: note.slice(0, 200),
        at: now()
      }).catch(function () {
        // the check-in itself is not blocked by a logging problem
      });
    } else if (outcome.kind === "already") {
      showVerdict("already", id, outcome.g, pass, "Previous check-in: " + whenText(outcome.g.arrivedAt));
    } else {
      showVerdict("notfound", "", null, null, "The guest record was not found.");
    }
  } catch (error) {
    el("stMsg").textContent = "Error: " + error.message;
    el("stExceptionBtn").disabled = false;
  }

  busy = false;
});