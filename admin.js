const params = new URLSearchParams(window.location.search);
const eventId = params.get("event");

function eventRef() {
  return db.collection("events").doc(eventId);
}

function guestPageLink() {
  const base = window.location.origin + window.location.pathname.replace(/admin\.html$/, "");
  return base + "?event=" + eventId;
}

function makeEventId(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
  const rand = Math.random().toString(36).slice(2, 6);
  return (base || "event") + "-" + rand;
}

function tableId(t) {
  return t.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

const eventFields = ["eventName", "date", "venue", "mapLink", "parking", "dressCode", "wifi", "announcement", "timetable", "welcomeLine", "welcomeNote"];

/* ---------- Events list ---------- */

async function loadEventsList() {
  const list = document.getElementById("eventsList");
  try {
    const snapshot = await db.collection("events").orderBy("createdAt", "desc").get();
    list.innerHTML = "";
    if (snapshot.empty) {
      list.textContent = "No events yet. Create your first one below.";
      return;
    }
    snapshot.forEach(function (doc) {
      const e = doc.data();
      const p = document.createElement("p");
      const a = document.createElement("a");
      a.href = "admin.html?event=" + doc.id;
      a.textContent = e.eventName || doc.id;
      a.style.color = "#D6AD68";
      p.appendChild(a);
      list.appendChild(p);
    });
  } catch (error) {
    list.textContent = "Error: " + error.message;
  }
}

document.getElementById("createEventBtn").addEventListener("click", async function () {
  const nameBox = document.getElementById("newEventName");
  const result = document.getElementById("createEventResult");
  const name = nameBox.value.trim();

  if (name === "") {
    result.textContent = "Please enter the event name.";
    return;
  }

  result.textContent = "Creating...";

  try {
    const id = makeEventId(name);
    await db.collection("events").doc(id).set({
      eventName: name,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    window.location.href = "admin.html?event=" + id;
  } catch (error) {
    result.textContent = "Error: " + error.message;
  }
});

/* ---------- Guest link ---------- */

function showGuestLink() {
  document.getElementById("guestLink").textContent = guestPageLink();
}

document.getElementById("copyLinkBtn").addEventListener("click", async function () {
  const copyResult = document.getElementById("copyResult");
  try {
    await navigator.clipboard.writeText(guestPageLink());
    copyResult.textContent = "Link copied.";
  } catch (error) {
    copyResult.textContent = "Could not copy. Press and hold the link above to copy it.";
  }
});

/* ---------- Guests ---------- */

const addBtn = document.getElementById("addBtn");
const newName = document.getElementById("newName");
const newPhone = document.getElementById("newPhone");
const newSeat = document.getElementById("newSeat");
const newTable = document.getElementById("newTable");
const adminResult = document.getElementById("adminResult");

addBtn.addEventListener("click", async function () {
  const name = newName.value.trim();
  const phone = newPhone.value.trim();
  const seat = newSeat.value.trim();
  const table = newTable.value.trim();

  if (name === "" || phone === "" || seat === "" || table === "") {
    adminResult.textContent = "Please fill in all four boxes.";
    return;
  }

  adminResult.textContent = "Saving...";

  try {
    const ref = eventRef().collection("guests").doc(phone);
    const existing = await ref.get();

    if (existing.exists) {
      adminResult.textContent = "A guest with this phone number already exists.";
      return;
    }

    await ref.set({
      name: name,
      phone: phone,
      seat: Number(seat),
      table: table
    });

    adminResult.textContent = name + " added: seat " + seat + " at " + table + ".";
    newName.value = "";
    newPhone.value = "";
    newSeat.value = "";
    newTable.value = "";
    loadGuests();
  } catch (error) {
    adminResult.textContent = "Error: " + error.message;
  }
});

async function loadGuests() {
  const guestList = document.getElementById("guestList");
  const guestCount = document.getElementById("guestCount");

  try {
    const snapshot = await eventRef().collection("guests").get();
    let arrivedCount = 0;
    guestList.innerHTML = "";

    snapshot.forEach(function (doc) {
      const g = doc.data();
      if (g.arrived) {
        arrivedCount++;
      }
      const row = document.createElement("p");
      const status = g.arrived ? "Arrived" : "Not yet";
      row.textContent = g.name + " | " + g.phone + " | Seat " + g.seat + " | " + g.table + " | " + status;
      guestList.appendChild(row);
    });

    guestCount.textContent = "Arrived: " + arrivedCount + " of " + snapshot.size;
  } catch (error) {
    guestCount.textContent = "Error: " + error.message;
  }
}

document.getElementById("refreshBtn").addEventListener("click", loadGuests);

async function rebuildTables() {
  const rebuildResult = document.getElementById("rebuildResult");
  rebuildResult.textContent = "Updating...";

  try {
    const snapshot = await eventRef().collection("guests").get();
    const groups = {};

    snapshot.forEach(function (doc) {
      const g = doc.data();
      const id = tableId(String(g.table || ""));
      if (id === "") {
        return;
      }
      if (!groups[id]) {
        groups[id] = { table: g.table, names: [] };
      }
      groups[id].names.push(g.name);
    });

    const batch = db.batch();
    Object.keys(groups).forEach(function (id) {
      batch.set(eventRef().collection("tables").doc(id), groups[id]);
    });
    await batch.commit();

    rebuildResult.textContent = "Tablemate lists updated for " + Object.keys(groups).length + " table(s).";
  } catch (error) {
    rebuildResult.textContent = "Error: " + error.message;
  }
}

document.getElementById("rebuildBtn").addEventListener("click", rebuildTables);

/* ---------- Event details ---------- */

const saveEventBtn = document.getElementById("saveEventBtn");
const eventResult = document.getElementById("eventResult");

async function loadEventForm() {
  try {
    const doc = await eventRef().get();
    if (doc.exists) {
      const e = doc.data();
      document.getElementById("eventTitle").textContent = e.eventName || eventId;
      eventFields.forEach(function (f) {
        document.getElementById("ev_" + f).value = e[f] || "";
      });
    }
  } catch (error) {
    eventResult.textContent = "Error: " + error.message;
  }
}

saveEventBtn.addEventListener("click", async function () {
  const data = {};
  eventFields.forEach(function (f) {
    data[f] = document.getElementById("ev_" + f).value.trim();
  });

  eventResult.textContent = "Saving...";

  try {
    await eventRef().set(data, { merge: true });
    document.getElementById("eventTitle").textContent = data.eventName || eventId;
    eventResult.textContent = "Event details saved.";
  } catch (error) {
    eventResult.textContent = "Error: " + error.message;
  }
});

/* ---------- Photos ---------- */

function resizeImage(file, maxSize) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onerror = function () {
      reject(new Error("Could not read the photo."));
    };
    reader.onload = function () {
      const img = new Image();
      img.onerror = function () {
        reject(new Error("This file is not a valid image."));
      };
      img.onload = function () {
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxSize) {
          h = Math.round(h * maxSize / w);
          w = maxSize;
        } else if (h >= w && h > maxSize) {
          w = Math.round(w * maxSize / h);
          h = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function loadAdminPhotos() {
  const box = document.getElementById("photoPreview");
  try {
    const snapshot = await eventRef().collection("gallery").orderBy("createdAt", "desc").limit(12).get();
    box.innerHTML = "";
    snapshot.forEach(function (doc) {
      const img = document.createElement("img");
      img.src = doc.data().image;
      img.style.width = "100%";
      img.style.borderRadius = "8px";
      img.style.marginTop = "10px";
      box.appendChild(img);
    });
  } catch (error) {
    box.textContent = "Error: " + error.message;
  }
}

document.getElementById("uploadPhotoBtn").addEventListener("click", async function () {
  const photoInput = document.getElementById("photoInput");
  const photoResult = document.getElementById("photoResult");
  const file = photoInput.files[0];

  if (!file) {
    photoResult.textContent = "Please choose a photo first.";
    return;
  }

  photoResult.textContent = "Uploading...";

  try {
    const dataUrl = await resizeImage(file, 900);
    if (dataUrl.length > 900000) {
      photoResult.textContent = "This photo is too large. Try another one.";
      return;
    }
    await eventRef().collection("gallery").add({
      image: dataUrl,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    photoResult.textContent = "Photo uploaded.";
    photoInput.value = "";
    loadAdminPhotos();
  } catch (error) {
    photoResult.textContent = "Error: " + error.message;
  }
});

/* ---------- Login ---------- */

const auth = firebase.auth();
const loginArea = document.getElementById("loginArea");
const adminArea = document.getElementById("adminArea");
const eventsArea = document.getElementById("eventsArea");
const eventArea = document.getElementById("eventArea");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const loginResult = document.getElementById("loginResult");

loginBtn.addEventListener("click", async function () {
  const email = loginEmail.value.trim();
  const password = loginPassword.value;

  if (email === "" || password === "") {
    loginResult.textContent = "Please enter your email and password.";
    return;
  }

  loginResult.textContent = "Signing in...";

  try {
    await auth.signInWithEmailAndPassword(email, password);
    loginPassword.value = "";
    loginResult.textContent = "";
  } catch (error) {
    loginResult.textContent = "Login failed. Check your email and password.";
  }
});

logoutBtn.addEventListener("click", function () {
  auth.signOut();
});

auth.onAuthStateChanged(function (user) {
  if (user) {
    loginArea.style.display = "none";
    adminArea.style.display = "block";

    if (eventId) {
      eventsArea.style.display = "none";
      eventArea.style.display = "block";
      showGuestLink();
      loadGuests();
      loadEventForm();
      loadAdminPhotos();
    } else {
      eventsArea.style.display = "block";
      eventArea.style.display = "none";
      loadEventsList();
    }
  } else {
    loginArea.style.display = "block";
    adminArea.style.display = "none";
  }
});
/* ---------- Cover photo ---------- */

async function loadCover() {
  const preview = document.getElementById("coverPreview");
  try {
    const doc = await eventRef().get();
    if (doc.exists && doc.data().cover) {
      preview.src = doc.data().cover;
      preview.style.display = "block";
    } else {
      preview.style.display = "none";
    }
  } catch (error) {
    document.getElementById("coverResult").textContent = "Error: " + error.message;
  }
}

document.getElementById("saveCoverBtn").addEventListener("click", async function () {
  const coverInput = document.getElementById("coverInput");
  const coverResult = document.getElementById("coverResult");
  const file = coverInput.files[0];

  if (!file) {
    coverResult.textContent = "Please choose a photo first.";
    return;
  }

  coverResult.textContent = "Saving...";

  try {
    const dataUrl = await resizeImage(file, 1000);
    if (dataUrl.length > 700000) {
      coverResult.textContent = "This photo is too large. Try another one.";
      return;
    }
    await eventRef().set({ cover: dataUrl }, { merge: true });
    coverResult.textContent = "Cover photo saved.";
    coverInput.value = "";
    loadCover();
  } catch (error) {
    coverResult.textContent = "Error: " + error.message;
  }
});

document.getElementById("removeCoverBtn").addEventListener("click", async function () {
  const coverResult = document.getElementById("coverResult");
  try {
    await eventRef().update({ cover: firebase.firestore.FieldValue.delete() });
    coverResult.textContent = "Cover photo removed.";
    loadCover();
  } catch (error) {
    coverResult.textContent = "Error: " + error.message;
  }
});

auth.onAuthStateChanged(function (user) {
  if (user && eventId) {
    loadCover();
  }
});
/* ---------- Bulk import ---------- */

document.getElementById("bulkBtn").addEventListener("click", async function () {
  const bulkInput = document.getElementById("bulkInput");
  const bulkResult = document.getElementById("bulkResult");
  const lines = bulkInput.value.split("\n");
  const toAdd = [];
  const problems = [];
  const seenPhones = {};

  lines.forEach(function (line, index) {
    if (line.trim() === "") {
      return;
    }

    const parts = line.split(/[,\t]/).map(function (p) {
      return p.trim();
    });
    const name = parts[0];
    const phone = (parts[1] || "").replace(/\s+/g, "");
    const seat = parts[2];
    const table = parts[3];

    if (parts.length < 4 || !name || !phone || !seat || isNaN(Number(seat)) || !table) {
      problems.push("Line " + (index + 1) + " is not complete.");
      return;
    }

    if (seenPhones[phone]) {
      problems.push("Line " + (index + 1) + ": phone " + phone + " is repeated in your list.");
      return;
    }

    seenPhones[phone] = true;
    toAdd.push({ name: name, phone: phone, seat: Number(seat), table: table });
  });

  if (toAdd.length === 0) {
    bulkResult.textContent = problems.length ? problems.join(" ") : "Please paste your guest list first.";
    return;
  }

  bulkResult.textContent = "Importing...";

  try {
    const existing = await eventRef().collection("guests").get();
    const existingPhones = {};
    existing.forEach(function (doc) {
      existingPhones[doc.id] = true;
    });

    const fresh = toAdd.filter(function (g) {
      if (existingPhones[g.phone]) {
        problems.push("Phone " + g.phone + " (" + g.name + ") already exists, skipped.");
        return false;
      }
      return true;
    });

    for (let i = 0; i < fresh.length; i += 400) {
      const batch = db.batch();
      fresh.slice(i, i + 400).forEach(function (g) {
        batch.set(eventRef().collection("guests").doc(g.phone), g);
      });
      await batch.commit();
    }

    bulkResult.textContent = fresh.length + " guest(s) imported." + (problems.length ? " Notes: " + problems.join(" ") : "");

    if (problems.length === 0) {
      bulkInput.value = "";
    }

    loadGuests();
    rebuildTables();
  } catch (error) {
    bulkResult.textContent = "Error: " + error.message;
  }
});
/* ---------- Wishes ---------- */

async function loadAdminWishes() {
  const box = document.getElementById("adminWishes");

  try {
    const snapshot = await eventRef().collection("wishes").orderBy("createdAt", "desc").limit(100).get();
    box.innerHTML = "";

    if (snapshot.empty) {
      box.textContent = "No wishes yet.";
      return;
    }

    snapshot.forEach(function (doc) {
      const w = doc.data();
      const row = document.createElement("div");
      row.style.marginBottom = "14px";

      const p = document.createElement("p");
      p.textContent = w.message + " — " + w.name;
      row.appendChild(p);

      const delBtn = document.createElement("button");
      delBtn.textContent = "Delete Wish";
      delBtn.addEventListener("click", async function () {
        if (!confirm("Delete this wish?")) {
          return;
        }
        try {
          await eventRef().collection("wishes").doc(doc.id).delete();
          loadAdminWishes();
        } catch (error) {
          box.textContent = "Error: " + error.message;
        }
      });
      row.appendChild(delBtn);

      box.appendChild(row);
    });
  } catch (error) {
    box.textContent = "Error: " + error.message;
  }
}

async function getAllWishesText() {
  const eventDoc = await eventRef().get();
  const eventName = eventDoc.exists ? (eventDoc.data().eventName || "") : "";
  const snapshot = await eventRef().collection("wishes").orderBy("createdAt", "asc").get();

  if (snapshot.empty) {
    return "";
  }

  let text = "Wishes for " + eventName + "\n\n";
  let n = 0;
  snapshot.forEach(function (doc) {
    n++;
    const w = doc.data();
    text += n + ". " + w.message + "\n   — " + w.name + "\n\n";
  });
  return text;
}

document.getElementById("copyWishesBtn").addEventListener("click", async function () {
  const msg = document.getElementById("wishesMsg");
  try {
    const text = await getAllWishesText();
    if (text === "") {
      msg.textContent = "There are no wishes to copy yet.";
      return;
    }
    await navigator.clipboard.writeText(text);
    msg.textContent = "Copied. Paste it into WhatsApp, a message or an email.";
  } catch (error) {
    msg.textContent = "Could not copy. Try the download button instead.";
  }
});

document.getElementById("downloadWishesBtn").addEventListener("click", async function () {
  const msg = document.getElementById("wishesMsg");
  try {
    const text = await getAllWishesText();
    if (text === "") {
      msg.textContent = "There are no wishes to download yet.";
      return;
    }
    const blob = new Blob([text], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "wishes.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    msg.textContent = "Wishes file downloaded.";
  } catch (error) {
    msg.textContent = "Error: " + error.message;
  }
});

auth.onAuthStateChanged(function (user) {
  if (user && eventId) {
    loadAdminWishes();
  }
});
/* ---------- Guest requests ---------- */

let requestsUnsubscribe = null;

function watchRequests() {
  if (requestsUnsubscribe) {
    requestsUnsubscribe();
  }

  const list = document.getElementById("requestList");
  const count = document.getElementById("requestCount");

  requestsUnsubscribe = eventRef().collection("requests").orderBy("createdAt", "desc").limit(50).onSnapshot(function (snapshot) {
    list.innerHTML = "";
    let open = 0;

    snapshot.forEach(function (doc) {
      const r = doc.data();
      if (r.status !== "resolved") {
        open++;
      }

      const row = document.createElement("div");
      row.style.marginBottom = "18px";
      row.style.opacity = r.status === "resolved" ? "0.5" : "1";

      const p = document.createElement("p");
      p.textContent = r.name + " (" + r.table + ", seat " + r.seat + "): " + r.message + " [" + r.status + "]";
      row.appendChild(p);

      if (r.status === "open") {
        const seenBtn = document.createElement("button");
        seenBtn.textContent = "Seen";
        seenBtn.style.width = "48%";
        seenBtn.style.marginRight = "4%";
        seenBtn.addEventListener("click", function () {
          doc.ref.update({ status: "seen" });
        });
        row.appendChild(seenBtn);
      }

      if (r.status !== "resolved") {
        const doneBtn = document.createElement("button");
        doneBtn.textContent = "Resolved";
        doneBtn.style.width = r.status === "open" ? "48%" : "100%";
        doneBtn.addEventListener("click", function () {
          doc.ref.update({ status: "resolved" });
        });
        row.appendChild(doneBtn);
      }

      list.appendChild(row);
    });

    count.textContent = open === 0 ? "No open requests." : "Open requests: " + open;
  }, function (error) {
    count.textContent = "Error: " + error.message;
  });
}

auth.onAuthStateChanged(function (user) {
  if (user && eventId) {
    watchRequests();
  }
});
/* ---------- Navigation menu ---------- */

const adminTabs = {
  home: [document.getElementById("eventTitle").closest(".card"), document.getElementById("logoutBtn").closest(".card")],
  guests: [document.getElementById("addBtn").closest(".card"), document.getElementById("guestList").closest(".card")],
    photos: [document.getElementById("uploadPhotoBtn").closest(".card")],
  design: [document.getElementById("saveThemeBtn").closest(".card")]
};

function applyAdminTab(name) {
  Object.keys(adminTabs).forEach(function (key) {
    adminTabs[key].forEach(function (el) {
      el.classList.toggle("tab-hidden", key !== name);
    });
  });
}

const adminNav = createNav([
  { id: "home", label: "Home" },
  { id: "guests", label: "Guests" },
  { id: "event", label: "Event" },
  { id: "photos", label: "Photos" },
  { label: "Events", href: "admin.html" }
], applyAdminTab);

auth.onAuthStateChanged(function (user) {
  if (user && eventId) {
    adminNav.show();
    adminNav.select("home");
  } else {
    adminNav.hide();
  }
});
/* ---------- Guest photos (approval) ---------- */

async function loadGuestPhotos() {
  const list = document.getElementById("guestPhotosList");
  const msg = document.getElementById("guestPhotosMsg");

  try {
    const snapshot = await eventRef().collection("guestPhotos").limit(60).get();
    const items = [];
    snapshot.forEach(function (doc) {
      items.push({ id: doc.id, data: doc.data() });
    });

    items.sort(function (a, b) {
      const pa = a.data.status === "pending" ? 0 : 1;
      const pb = b.data.status === "pending" ? 0 : 1;
      if (pa !== pb) {
        return pa - pb;
      }
      const ta = a.data.createdAt && a.data.createdAt.toMillis ? a.data.createdAt.toMillis() : 0;
      const tb = b.data.createdAt && b.data.createdAt.toMillis ? b.data.createdAt.toMillis() : 0;
      return tb - ta;
    });

    list.innerHTML = "";
    let pending = 0;

    items.forEach(function (item) {
      const d = item.data;
      const row = document.createElement("div");
      row.style.marginBottom = "22px";

      const img = document.createElement("img");
      img.src = d.image;
      img.style.width = "100%";
      img.style.borderRadius = "8px";
      row.appendChild(img);

      const p = document.createElement("p");
      p.textContent = "From " + d.name + " — " + (d.status === "pending" ? "Waiting for approval" : "Approved");
      row.appendChild(p);

      if (d.status === "pending") {
        pending++;

        const okBtn = document.createElement("button");
        okBtn.textContent = "Approve";
        okBtn.style.width = "48%";
        okBtn.style.marginRight = "4%";
        okBtn.addEventListener("click", async function () {
          try {
            await eventRef().collection("guestPhotos").doc(item.id).update({ status: "approved" });
            loadGuestPhotos();
          } catch (error) {
            msg.textContent = "Error: " + error.message;
          }
        });
        row.appendChild(okBtn);

        const noBtn = document.createElement("button");
        noBtn.textContent = "Reject";
        noBtn.style.width = "48%";
        noBtn.addEventListener("click", async function () {
          if (!confirm("Reject and delete this photo?")) {
            return;
          }
          try {
            await eventRef().collection("guestPhotos").doc(item.id).delete();
            loadGuestPhotos();
          } catch (error) {
            msg.textContent = "Error: " + error.message;
          }
        });
        row.appendChild(noBtn);
      } else {
        const rmBtn = document.createElement("button");
        rmBtn.textContent = "Remove from gallery";
        rmBtn.addEventListener("click", async function () {
          if (!confirm("Remove this photo from the gallery?")) {
            return;
          }
          try {
            await eventRef().collection("guestPhotos").doc(item.id).delete();
            loadGuestPhotos();
          } catch (error) {
            msg.textContent = "Error: " + error.message;
          }
        });
        row.appendChild(rmBtn);
      }

      list.appendChild(row);
    });

    msg.textContent = pending === 0 ? "No photos waiting for approval." : pending + " photo(s) waiting for approval.";
  } catch (error) {
    msg.textContent = "Error: " + error.message;
  }
}

document.getElementById("refreshGuestPhotosBtn").addEventListener("click", loadGuestPhotos);

auth.onAuthStateChanged(function (user) {
  if (user && eventId) {
    loadGuestPhotos();
  }
});
/* ---------- Design (safe to paste twice) ---------- */

(function () {
  if (!document.getElementById("saveThemeBtn")) {
    return;
  }

  const defaults = {
    bg: "#171717",
    card: "#222222",
    accent: "#d6ad68",
    text: "#d6ad68",
    font: "Georgia, serif",
    size: 16,
    overlay: 70
  };

  const ids = ["th_bg", "th_card", "th_accent", "th_text", "th_font", "th_size", "th_overlay"];

  function contrast(hex) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#171717" : "#ffffff";
  }

  function readForm() {
    return {
      bg: document.getElementById("th_bg").value,
      card: document.getElementById("th_card").value,
      accent: document.getElementById("th_accent").value,
      text: document.getElementById("th_text").value,
      font: document.getElementById("th_font").value,
      size: Number(document.getElementById("th_size").value),
      overlay: Number(document.getElementById("th_overlay").value)
    };
  }

  function preview() {
    const t = readForm();
    document.getElementById("th_sizeLabel").textContent = t.size;
    document.getElementById("th_overlayLabel").textContent = t.overlay;

    const el = document.getElementById("themePreview");
    el.style.setProperty("--bg", t.bg);
    el.style.setProperty("--card", t.card);
    el.style.setProperty("--accent", t.accent);
    el.style.setProperty("--text", t.text);
    el.style.setProperty("--input-text", contrast(t.bg));
    el.style.setProperty("--button-text", contrast(t.accent));
    el.style.setProperty("--font", t.font);
    el.style.setProperty("--font-size", t.size + "px");
  }

  function fillForm(t) {
    document.getElementById("th_bg").value = t.bg;
    document.getElementById("th_card").value = t.card;
    document.getElementById("th_accent").value = t.accent;
    document.getElementById("th_text").value = t.text;
    document.getElementById("th_font").value = t.font;
    document.getElementById("th_size").value = t.size;
    document.getElementById("th_overlay").value = t.overlay;
    preview();
  }

  const msg = document.getElementById("themeResult");

  ids.forEach(function (id) {
    document.getElementById(id).addEventListener("input", preview);
  });

  document.getElementById("saveThemeBtn").addEventListener("click", async function () {
    msg.textContent = "Saving...";
    try {
      await eventRef().set({ theme: readForm() }, { merge: true });
      msg.textContent = "Design saved. Guests will see it the next time they open the page.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  document.getElementById("resetThemeBtn").addEventListener("click", async function () {
    fillForm(defaults);
    try {
      await eventRef().update({ theme: firebase.firestore.FieldValue.delete() });
      msg.textContent = "Design reset to the Elite default.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  const card = document.getElementById("saveThemeBtn").closest(".card");
  if (typeof adminTabs !== "undefined" && !adminTabs.design) {
    adminTabs.design = [card];
    if (typeof adminNav !== "undefined" && adminNav.add) {
      adminNav.add({ id: "design", label: "Design" });
    }
  }

  auth.onAuthStateChanged(async function (user) {
    if (!user || !eventId) {
      return;
    }
    try {
      const doc = await eventRef().get();
      const saved = doc.exists && doc.data().theme ? doc.data().theme : {};
      fillForm(Object.assign({}, defaults, saved));
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });
})();