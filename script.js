const params = new URLSearchParams(window.location.search);
const DEFAULT_EVENT = "mary-john-s-wedding-8gbb";
const eventId = params.get("event") || DEFAULT_EVENT;

function eventRef() {
  return db.collection("events").doc(eventId);
}

const findBtn = document.getElementById("findBtn");
const guestName = document.getElementById("guestName");
const guestPhone = document.getElementById("guestPhone");
const result = document.getElementById("result");
const arriveBtn = document.getElementById("arriveBtn");
const arriveResult = document.getElementById("arriveResult");
const eventCard = document.getElementById("eventCard");
const eventBody = document.getElementById("eventBody");
const tableCard = document.getElementById("tableCard");
const tableBody = document.getElementById("tableBody");
const galleryCard = document.getElementById("galleryCard");
const galleryBtn = document.getElementById("galleryBtn");
const galleryResult = document.getElementById("galleryResult");
const galleryBody = document.getElementById("galleryBody");

let currentPhone = "";

if (!eventId) {
  result.textContent = "Please open this page using your event's QR code.";
}

function tableId(t) {
  return t.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

async function loadTable(g) {
  tableBody.innerHTML = "";

  try {
    const doc = await eventRef().collection("tables").doc(tableId(String(g.table || ""))).get();
    if (!doc.exists) {
      tableCard.style.display = "none";
      return;
    }

    const names = doc.data().names || [];
    const others = names.filter(function (n) {
      return n.toLowerCase() !== g.name.toLowerCase();
    });

    if (others.length === 0) {
      const p = document.createElement("p");
      p.textContent = "No other guests are listed at your table yet.";
      tableBody.appendChild(p);
    } else {
      others.forEach(function (n) {
        const p = document.createElement("p");
        p.textContent = n;
        tableBody.appendChild(p);
      });
    }

    tableCard.style.display = "block";
  } catch (error) {
    tableCard.style.display = "none";
  }
}

function addLine(label, text) {
  if (!text) {
    return;
  }
  const p = document.createElement("p");
  p.textContent = label + ": " + text;
  eventBody.appendChild(p);
}

async function loadEvent() {
  eventBody.innerHTML = "";

  try {
    const doc = await eventRef().get();
    if (!doc.exists) {
      eventCard.style.display = "none";
      return;
    }
    const e = doc.data();

    const title = document.createElement("h2");
    title.textContent = e.eventName || "Event Details";
    eventBody.appendChild(title);

    addLine("Date", e.date);
    addLine("Announcement", e.announcement);
    addLine("Venue", e.venue);

    if (e.mapLink && e.mapLink.startsWith("http")) {
      const p = document.createElement("p");
      const a = document.createElement("a");
      a.href = e.mapLink;
      a.textContent = "Open map";
      a.target = "_blank";
      a.style.color = "#D6AD68";
      p.appendChild(a);
      eventBody.appendChild(p);
    }

    addLine("Parking", e.parking);
    addLine("Dress code", e.dressCode);
    addLine("Wi-Fi", e.wifi);

    if (e.timetable) {
      const h = document.createElement("h2");
      h.textContent = "Timetable";
      eventBody.appendChild(h);
      e.timetable.split("|").forEach(function (item) {
        const p = document.createElement("p");
        p.textContent = item.trim();
        eventBody.appendChild(p);
      });
    }

    eventCard.style.display = "block";
  } catch (error) {
    eventCard.style.display = "none";
  }
}

function showArrival(g) {
  if (g.arrived) {
    arriveBtn.style.display = "none";
    arriveResult.textContent = "You have already checked in.";
  } else {
    arriveBtn.style.display = "block";
    arriveResult.textContent = "";
  }
}

findBtn.addEventListener("click", async function () {
  const name = guestName.value.trim();
  const phone = guestPhone.value.trim();

  arriveBtn.style.display = "none";
  arriveResult.textContent = "";
  eventCard.style.display = "none";
  tableCard.style.display = "none";
  galleryCard.style.display = "none";
    hideGuestNav();
    document.getElementById("helpCard").style.display = "none";
    document.getElementById("wishCard").style.display = "none";

  if (!eventId) {
    result.textContent = "Please open this page using your event's QR code.";
    return;
  }

  if (name === "" || phone === "") {
    result.textContent = "Please enter your name and phone number.";
    return;
  }

  result.textContent = "Searching...";

  try {
    const doc = await eventRef().collection("guests").doc(phone).get();

    let found = null;
    if (doc.exists) {
      const g = doc.data();
      if (g.name.toLowerCase() === name.toLowerCase()) {
        found = g;
      }
    }

    if (found) {
      currentPhone = phone;
      result.textContent = "Welcome, " + found.name + "! Your seat is " + found.seat + " at " + found.table + ".";
      showArrival(found);
            showWelcome(found);
      loadTable(found);
      galleryCard.style.display = "block";
            showGuestNav();
            document.getElementById("helpCard").style.display = "block";
      startHelp(found);
            document.getElementById("wishCard").style.display = "block";
      loadWishes();
      loadEvent();
    } else {
      result.textContent = "Sorry, we could not find you. Please check your name and phone number.";
    }
  } catch (error) {
    result.textContent = "Error: " + error.message;
  }
});

arriveBtn.addEventListener("click", async function () {
  arriveResult.textContent = "Checking you in...";

  try {
    await eventRef().collection("guests").doc(currentPhone).update({
      arrived: true,
      arrivedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    arriveBtn.style.display = "none";
    arriveResult.textContent = "Thank you! You are checked in.";
  } catch (error) {
    arriveResult.textContent = "Could not check in. You may already be checked in.";
  }
});

galleryBtn.addEventListener("click", async function () {
  galleryResult.textContent = "Loading photos...";
  galleryBody.innerHTML = "";

  try {
    const snapshot = await eventRef().collection("gallery").orderBy("createdAt", "desc").limit(20).get();

    if (snapshot.empty) {
      galleryResult.textContent = "No photos have been added yet.";
      return;
    }

    snapshot.forEach(function (doc) {
      const img = document.createElement("img");
      img.src = doc.data().image;
      img.style.width = "100%";
      img.style.borderRadius = "8px";
      img.style.marginTop = "10px";
      galleryBody.appendChild(img);
    });

    galleryResult.textContent = "";
  } catch (error) {
    galleryResult.textContent = "Could not load photos.";
  }
});
async function loadbackground() {
  if (!eventId) {
    return;
  }

  try {
    const doc = await eventRef().get();
    if (doc.exists && doc.data().cover) {
      const style = document.body.style;
      style.backgroundImage = "linear-gradient(rgba(23,23,23,0.7), rgba(23,23,23,0.7)), url('" + doc.data().cover + "')";
      style.backgroundSize = "cover";
      style.backgroundPosition = "center";
      style.backgroundRepeat = "no-repeat";
      style.backgroundAttachment = "fixed";
      style.minHeight = "100vh";
    }
  } catch (error) {
    // no cover photo, keep the plain dark background
  }
}

loadDesign();
/* ---------- Wishes wall ---------- */

async function loadWishes() {
  const wishList = document.getElementById("wishList");

  try {
    const snapshot = await eventRef().collection("wishes").orderBy("createdAt", "desc").limit(30).get();
    wishList.innerHTML = "";

    if (snapshot.empty) {
      wishList.textContent = "Be the first to send a wish!";
      return;
    }

    snapshot.forEach(function (doc) {
      const w = doc.data();
      const p = document.createElement("p");
      p.textContent = w.message + " — " + w.name;
      wishList.appendChild(p);
    });
  } catch (error) {
    wishList.textContent = "";
  }
}

document.getElementById("wishBtn").addEventListener("click", async function () {
  const wishInput = document.getElementById("wishInput");
  const wishResult = document.getElementById("wishResult");
  const wishBtn = document.getElementById("wishBtn");
  const message = wishInput.value.trim();
  const name = guestName.value.trim() || "Guest";

  if (message === "") {
    wishResult.textContent = "Please write your wish first.";
    return;
  }

  wishBtn.disabled = true;
  wishResult.textContent = "Sending...";

  try {
    await eventRef().collection("wishes").add({
      name: name.slice(0, 60),
      message: message.slice(0, 300),
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    wishInput.value = "";
    wishResult.textContent = "Thank you! Your wish was sent.";
    loadWishes();
  } catch (error) {
    wishResult.textContent = "Could not send your wish. Please try again.";
  }

  wishBtn.disabled = false;
});
/* ---------- Help requests ---------- */

let helpGuest = null;
let helpUnsubscribers = [];

function statusText(status) {
  if (status === "resolved") {
    return "Resolved ✓";
  }
  if (status === "seen") {
    return "Seen. The organiser is on the way.";
  }
  return "Sent. Waiting for the organiser.";
}

function storageKey() {
  return "requests-" + eventId + "-" + currentPhone;
}

function savedRequestIds() {
  try {
    return JSON.parse(localStorage.getItem(storageKey()) || "[]");
  } catch (e) {
    return [];
  }
}

function saveRequestId(id) {
  try {
    const ids = savedRequestIds();
    ids.push(id);
    localStorage.setItem(storageKey(), JSON.stringify(ids.slice(-10)));
  } catch (e) {
    // storage not available, requests still work
  }
}

function watchRequest(id) {
  const helpList = document.getElementById("helpList");
  const row = document.createElement("p");
  helpList.prepend(row);

  const unsub = eventRef().collection("requests").doc(id).onSnapshot(function (doc) {
    if (!doc.exists) {
      row.remove();
      return;
    }
    const r = doc.data();
    row.textContent = r.message + " — " + statusText(r.status);
  }, function () {
    row.textContent = "Could not load this request.";
  });

  helpUnsubscribers.push(unsub);
}

function startHelp(g) {
  helpGuest = g;
  helpUnsubscribers.forEach(function (u) {
    u();
  });
  helpUnsubscribers = [];
  document.getElementById("helpList").innerHTML = "";
  savedRequestIds().forEach(watchRequest);
}

document.getElementById("helpBtn").addEventListener("click", async function () {
  const helpInput = document.getElementById("helpInput");
  const helpResult = document.getElementById("helpResult");
  const helpBtn = document.getElementById("helpBtn");
  const message = helpInput.value.trim();

  if (!helpGuest) {
    return;
  }

  if (message === "") {
    helpResult.textContent = "Please write what you need.";
    return;
  }

  helpBtn.disabled = true;
  helpResult.textContent = "Sending...";

  try {
    const ref = await eventRef().collection("requests").add({
      name: String(helpGuest.name).slice(0, 60),
      table: String(helpGuest.table).slice(0, 60),
      seat: Number(helpGuest.seat),
      message: message.slice(0, 300),
      status: "open",
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    saveRequestId(ref.id);
    watchRequest(ref.id);
    helpInput.value = "";
    helpResult.textContent = "Request sent.";
  } catch (error) {
    helpResult.textContent = "Could not send your request. Please try again.";
  }

  helpBtn.disabled = false;
});
/* ---------- Navigation menu ---------- */

const guestTabs = {
    seat: [findBtn.closest(".card"), document.getElementById("welcomeCard"), tableCard],
  event: [eventCard],
  photos: [galleryCard],
  wishes: [document.getElementById("wishCard")],
  help: [document.getElementById("helpCard")]
};

function applyGuestTab(name) {
  Object.keys(guestTabs).forEach(function (key) {
    guestTabs[key].forEach(function (el) {
      if (el) {
        el.classList.toggle("tab-hidden", key !== name);
      }
    });
  });
}

const guestNav = createNav([
  { id: "seat", label: "Seat" },
  { id: "event", label: "Event" },
  { id: "photos", label: "Photos" },
    { id: "design", label: "Design" },
  { id: "wishes", label: "Wishes" },
  { id: "help", label: "Help" }
], applyGuestTab);

function showGuestNav() {
  guestNav.show();
  guestNav.select("seat");
}

function hideGuestNav() {
  guestNav.hide();
  Object.keys(guestTabs).forEach(function (key) {
    guestTabs[key].forEach(function (el) {
      if (el) {
        el.classList.remove("tab-hidden");
      }
    });
  });
}
/* ---------- Design ---------- */

const defaultTheme = {
  bg: "#171717",
  card: "#222222",
  accent: "#d6ad68",
  text: "#d6ad68",
  font: "Georgia, serif",
  size: 16,
  overlay: 70
};

const themeInputs = ["th_bg", "th_card", "th_accent", "th_text", "th_font", "th_size", "th_overlay"];

function contrastColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? "#171717" : "#ffffff";
}

function readThemeForm() {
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

function fillThemeForm(t) {
  document.getElementById("th_bg").value = t.bg;
  document.getElementById("th_card").value = t.card;
  document.getElementById("th_accent").value = t.accent;
  document.getElementById("th_text").value = t.text;
  document.getElementById("th_font").value = t.font;
  document.getElementById("th_size").value = t.size;
  document.getElementById("th_overlay").value = t.overlay;
  updatePreview();
}

function updatePreview() {
  const t = readThemeForm();
  document.getElementById("th_sizeLabel").textContent = t.size;
  document.getElementById("th_overlayLabel").textContent = t.overlay;

  const el = document.getElementById("themePreview");
  el.style.setProperty("--bg", t.bg);
  el.style.setProperty("--card", t.card);
  el.style.setProperty("--accent", t.accent);
  el.style.setProperty("--text", t.text);
  el.style.setProperty("--input-text", contrastColor(t.bg));
  el.style.setProperty("--button-text", contrastColor(t.accent));
  el.style.setProperty("--font", t.font);
  el.style.setProperty("--font-size", t.size + "px");
}

themeInputs.forEach(function (id) {
  document.getElementById(id).addEventListener("input", updatePreview);
});

async function loadTheme() {
  try {
    const doc = await eventRef().get();
    const saved = doc.exists && doc.data().theme ? doc.data().theme : {};
    fillThemeForm(Object.assign({}, defaultTheme, saved));
  } catch (error) {
    document.getElementById("themeResult").textContent = "Error: " + error.message;
  }
}

document.getElementById("saveThemeBtn").addEventListener("click", async function () {
  const themeResult = document.getElementById("themeResult");
  themeResult.textContent = "Saving...";
  try {
    await eventRef().set({ theme: readThemeForm() }, { merge: true });
    themeResult.textContent = "Design saved. Guests will see it the next time they open the page.";
  } catch (error) {
    themeResult.textContent = "Error: " + error.message;
  }
});

document.getElementById("resetThemeBtn").addEventListener("click", async function () {
  const themeResult = document.getElementById("themeResult");
  fillThemeForm(defaultTheme);
  try {
    await eventRef().update({ theme: firebase.firestore.FieldValue.delete() });
    themeResult.textContent = "Design reset to the Elite default.";
  } catch (error) {
    themeResult.textContent = "Error: " + error.message;
  }
});

auth.onAuthStateChanged(function (user) {
  if (user && eventId) {
    loadTheme();
  }
});
/* ---------- Design ---------- */

function contrastColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? "#171717" : "#ffffff";
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
}

async function loadDesign() {
  if (!eventId) {
    return;
  }

  try {
    const doc = await eventRef().get();
    if (!doc.exists) {
      return;
    }

    const e = doc.data();
    const t = e.theme || {};
    const root = document.documentElement.style;

    if (t.bg) {
      root.setProperty("--bg", t.bg);
      root.setProperty("--input-text", contrastColor(t.bg));
    }
    if (t.card) {
      root.setProperty("--card", t.card);
    }
    if (t.accent) {
      root.setProperty("--accent", t.accent);
      root.setProperty("--button-text", contrastColor(t.accent));
    }
    if (t.text) {
      root.setProperty("--text", t.text);
    }
    if (t.font) {
      root.setProperty("--font", t.font);
    }
    if (t.size) {
      root.setProperty("--font-size", t.size + "px");
    }

    if (e.cover) {
      const alpha = (t.overlay === undefined ? 70 : Number(t.overlay)) / 100;
      const overlay = hexToRgba(t.bg || "#171717", alpha);
      const style = document.body.style;
      style.backgroundImage = "linear-gradient(" + overlay + ", " + overlay + "), url('" + e.cover + "')";
      style.backgroundSize = "cover";
      style.backgroundPosition = "center";
      style.backgroundRepeat = "no-repeat";
      style.backgroundAttachment = "fixed";
      style.minHeight = "100vh";
    }
  } catch (error) {
    // keep the default design
  }
}
/* ---------- Welcome screen ---------- */

const welcomeCard = document.getElementById("welcomeCard");
const findCard = findBtn.closest(".card");

function greetingForNow() {
  const h = new Date().getHours();
  if (h < 12) {
    return "Good morning";
  }
  if (h < 17) {
    return "Good afternoon";
  }
  return "Good evening";
}

function tableLabel(t) {
  const s = String(t);
  return /table/i.test(s) ? s : "Table " + s;
}

async function showWelcome(g) {
  let e = {};

  try {
    const doc = await eventRef().get();
    if (doc.exists) {
      e = doc.data();
    }
  } catch (error) {
    // use the default texts
  }

  const firstRaw = String(g.name).trim().split(/\s+/)[0];
  const first = firstRaw.charAt(0).toUpperCase() + firstRaw.slice(1);

  document.getElementById("wGreeting").textContent = greetingForNow();
  document.getElementById("wName").textContent = "Welcome, " + first + "!";
  document.getElementById("wEvent").textContent = e.eventName || "";
  document.getElementById("wLine").textContent = e.welcomeLine || "You're warmly invited to celebrate this special day.";

  const pill = document.getElementById("wDate");
  pill.textContent = e.date || "";
  pill.style.display = e.date ? "inline-block" : "none";

  document.getElementById("wSeat").textContent = tableLabel(g.table) + " • Seat " + g.seat;
  document.getElementById("wNote").textContent = e.welcomeNote || "Your seat is ready. We look forward to seeing you.";

  document.getElementById("welcomeAction").appendChild(arriveBtn);
  document.getElementById("welcomeAction").appendChild(arriveResult);

  findCard.classList.add("gone");
  welcomeCard.style.display = "block";
}

document.getElementById("notYouBtn").addEventListener("click", function () {
  welcomeCard.style.display = "none";
  findCard.classList.remove("gone");

  findCard.appendChild(arriveBtn);
  findCard.appendChild(arriveResult);
  arriveBtn.style.display = "none";
  arriveResult.textContent = "";

  eventCard.style.display = "none";
  tableCard.style.display = "none";
  galleryCard.style.display = "none";
  ["wishCard", "helpCard"].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) {
      el.style.display = "none";
    }
  });

  hideGuestNav();
  result.textContent = "";
  guestName.value = "";
  guestPhone.value = "";
});