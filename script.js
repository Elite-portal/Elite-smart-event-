/* ---------- Event ---------- */

const params = new URLSearchParams(window.location.search);
let eventId = params.get("event") || "";

 function eventRef() {
  return db.collection("events").doc(eventId);
 }


let eventPromise = null;

function resolveEvent() {
  if (eventPromise) {
    return eventPromise;
  }

  eventPromise = (async function () {
    if (!eventId) {
      try {
        const doc = await db.collection("events").doc("_default").get();
        if (doc.exists && doc.data().eventId) {
          eventId = doc.data().eventId;
        }
      } catch (error) {
        // no default event is set
      }
    }
    return eventId;
  })();

  return eventPromise;
}
/* ---------- Page elements ---------- */

const findCard = document.getElementById("findCard");
const findBtn = document.getElementById("findBtn");
const guestName = document.getElementById("guestName");
const guestPhone = document.getElementById("guestPhone");
const result = document.getElementById("result");

const welcomeCard = document.getElementById("welcomeCard");
const arriveBtn = document.getElementById("arriveBtn");
const arriveResult = document.getElementById("arriveResult");

const tableCard = document.getElementById("tableCard");
const tableBody = document.getElementById("tableBody");
const newsCard = document.getElementById("newsCard");
const newsBody = document.getElementById("newsBody");
const speakersCard = document.getElementById("speakersCard");
const homeCard = document.getElementById("homeCard");
const feedbackCard = document.getElementById("feedbackCard");
const programmeCard = document.getElementById("programmeCard");
const programmeNow = document.getElementById("programmeNow");
const programmeBody = document.getElementById("programmeBody");
const menuCard = document.getElementById("menuCard");
const menuBody = document.getElementById("menuBody");
const eventCard = document.getElementById("eventCard");
const eventBody = document.getElementById("eventBody");
const galleryCard = document.getElementById("galleryCard");
const galleryBody = document.getElementById("galleryBody");
const galleryResult = document.getElementById("galleryResult");
const wishCard = document.getElementById("wishCard");
const wishList = document.getElementById("wishList");
const helpCard = document.getElementById("helpCard");
const helpList = document.getElementById("helpList");

const sections = {
    welcome: [welcomeCard, homeCard],
access: [document.getElementById("passCard"), tableCard],
  news: [newsCard],
    feedback: [feedbackCard],
      programme: [programmeCard, speakersCard],
    menu: [menuCard],
  event: [eventCard],
  photos: [galleryCard],
  wishes: [wishCard],
  help: [helpCard]
};

let currentPhone = "";
let currentGuest = null;
let eventData = null;
let galleryLoaded = false;
let helpUnsubscribers = [];
let tablematesOn = true;

/* ---------- Helpers ---------- */

function tableId(t) {
  return t.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

function tableLabel(t) {
  const s = String(t);
  return /table/i.test(s) ? s : "Table " + s;
}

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

async function getEventData(refresh) {
  if (eventData && !refresh) {
    return eventData;
  }
  try {
    const doc = await eventRef().get();
    eventData = doc.exists ? doc.data() : {};
  } catch (error) {
    eventData = eventData || {};
  }
  return eventData;
}

function addLine(parent, label, text) {
  if (!text) {
    return false;
  }
  const p = document.createElement("p");
  p.textContent = label + ": " + text;
  parent.appendChild(p);
  return true;
}

/* ---------- Design ---------- */

async function loadDesign() {
  const e = await getEventData();
  const t = e.theme || {};
    if (typeof applyLanguageSettings === "function") {
    applyLanguageSettings(e);
    }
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
    if (t.heading) {
    root.setProperty("--heading", t.heading);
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
}

/* ---------- Welcome screen and check-in ---------- */

function showArrival(g) {
    setStatus(g);
  if (g.arrived) {
    arriveBtn.style.display = "none";
    arriveResult.textContent = "You have already checked in.";
  } else {
        const staffOnly = eventData && eventData.selfCheckIn === "no";
    arriveBtn.style.display = staffOnly ? "none" : "block";
    arriveResult.textContent = staffOnly ? "Check-in is done by our staff at the entrance." : "";
  }
}

async function showWelcome(g) {
  const e = await getEventData();

  const firstRaw = String(g.name).trim().split(/\s+/)[0];
    tablematesOn = e.showTablemates !== "no";
  const first = firstRaw.charAt(0).toUpperCase() + firstRaw.slice(1);

  document.getElementById("wGreeting").textContent = greetingForNow();
    document.getElementById("topSub").textContent = e.eventName || "Smart Event Management";
  document.getElementById("wName").textContent = "Welcome, " + first + "!";
    const catPill = document.getElementById("wCategory");
  const cat = g.category && g.category !== "General" ? g.category : "";
  catPill.textContent = cat;
  catPill.style.display = cat ? "inline-block" : "none";
  document.getElementById("wEvent").textContent = e.eventName || "";
  document.getElementById("wLine").textContent = pick(e, "welcomeLine") || "You're warmly invited to celebrate this special day.";

  const pill = document.getElementById("wDate");
  pill.textContent = e.date || "";
  pill.style.display = e.date ? "inline-block" : "none";

    document.getElementById("wSeat").textContent = Number(g.seat) > 0
    ? tableLabel(g.table) + " • Seat " + g.seat
    : "Seat to be announced";
  document.getElementById("wNote").textContent = pick(e, "welcomeNote") || "Your seat is ready. We look forward to seeing you.";

  showArrival(g);
    applyThankYou(g, e);
    showRsvp(g, e);
}

arriveBtn.addEventListener("click", async function () {
  arriveResult.textContent = "Checking you in...";

  try {
    await eventRef().collection("guests").doc(currentPhone).update({
      arrived: true,
      arrivedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    if (currentGuest) {
      currentGuest.arrived = true;
            setStatus(currentGuest);
    }
    arriveBtn.style.display = "none";
    arriveResult.textContent = "Thank you! You are checked in.";
  } catch (error) {
    arriveResult.textContent = "Could not check in. You may already be checked in.";
  }
});

/* ---------- Tablemates ---------- */

async function loadTable() {
  tableBody.innerHTML = "";
  if (!currentGuest) {
    return;
  }

  try {
    const doc = await eventRef().collection("tables").doc(tableId(String(currentGuest.table || ""))).get();
    const names = doc.exists ? (doc.data().names || []) : [];
    const others = names.filter(function (n) {
      return n.toLowerCase() !== currentGuest.name.toLowerCase();
    });

    if (others.length === 0) {
      const p = document.createElement("p");
      p.textContent = "No other guests are listed at your table yet.";
      tableBody.appendChild(p);
      return;
    }

    others.forEach(function (n) {
      const p = document.createElement("p");
      p.textContent = n;
      tableBody.appendChild(p);
    });
  } catch (error) {
    tableBody.textContent = "Could not load your tablemates.";
  }
}

/* ---------- Announcements ---------- */

async function renderNews() {
  const e = await getEventData(true);
  newsBody.innerHTML = "";
  const p = document.createElement("p");
  p.style.fontSize = "1.2em";
  p.textContent = e.announcement ? e.announcement : "No announcements yet. Please check back soon.";
  newsBody.appendChild(p);
}

/* ---------- Event details ---------- */

async function renderEvent() {
  const e = await getEventData(true);
  eventBody.innerHTML = "";

  const title = document.createElement("h2");
  title.textContent = e.eventName || "Event Details";
  eventBody.appendChild(title);

  let count = 0;
  if (addLine(eventBody, "Date", e.date)) {
    count++;
  }
  if (addLine(eventBody, "Venue", e.venue)) {
    count++;
  }

  if (e.mapLink && e.mapLink.startsWith("http")) {
    const p = document.createElement("p");
    const a = document.createElement("a");
    a.href = e.mapLink;
    a.textContent = "Open map";
    a.target = "_blank";
    p.appendChild(a);
    eventBody.appendChild(p);
    count++;
  }

    const destination = e.venueAddress || e.venue;
  if (destination) {
    const p = document.createElement("p");
    const a = document.createElement("a");
    a.href = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination);
    a.textContent = "Get directions";
    a.target = "_blank";
    p.appendChild(a);
    eventBody.appendChild(p);
    count++;
  }
  if (addLine(eventBody, "Parking", pick(e, "parking"))) {
    count++;
  }
  if (addLine(eventBody, "Dress code", pick(e, "dressCode"))) {
    count++;
  }
    if (pick(e, "dressDetails")) {
    const p = document.createElement("p");
    p.textContent = pick(e, "dressDetails");
    eventBody.appendChild(p);
    count++;
  }

  try {
    const dressDoc = await eventRef().collection("assets").doc("dress").get();
    if (dressDoc.exists && dressDoc.data().image) {
      const img = document.createElement("img");
      img.src = dressDoc.data().image;
      img.style.width = "100%";
      img.style.borderRadius = "8px";
      img.style.margin = "8px 0";
      eventBody.appendChild(img);
      count++;
    }
  } catch (error) {
    // no dress code photo
  }
  if (addLine(eventBody, "Wi-Fi", e.wifi)) {
    count++;
  }

  if (e.timetable) {
    const h = document.createElement("h2");
    h.textContent = "Timetable";
    eventBody.appendChild(h);
    e.timetable.split("|").forEach(function (item) {
      const p = document.createElement("p");
      p.textContent = item.trim();
      eventBody.appendChild(p);
    });
    count++;
  }

  if (count === 0) {
    const p = document.createElement("p");
    p.textContent = "Event details will be posted soon.";
    eventBody.appendChild(p);
  }
}

/* ---------- Photo gallery ---------- */

async function loadGallery() {
  if (galleryLoaded) {
    return;
  }

  galleryResult.textContent = "Loading photos...";
  galleryBody.innerHTML = "";

  try {
    const snapshot = await eventRef().collection("gallery").orderBy("createdAt", "desc").limit(20).get();

    if (snapshot.empty) {
      galleryResult.textContent = "No photos have been added yet.";
      return;
    }

        photos.forEach(function (d, i) {
      const wrap = document.createElement("div");
      wrap.style.marginTop = "14px";

      const img = document.createElement("img");
      img.src = d.image;
      img.style.width = "100%";
      img.style.borderRadius = "8px";
      wrap.appendChild(img);

      const dl = document.createElement("button");
      dl.textContent = "Save to my phone";
      dl.style.marginTop = "8px";
      dl.addEventListener("click", function () {
        savePhoto(d.image, "photo-" + (i + 1) + ".jpg");
      });
      wrap.appendChild(dl);

      galleryBody.appendChild(wrap);
    });

    galleryResult.textContent = "";
    galleryLoaded = true;
  } catch (error) {
    galleryResult.textContent = "Could not load photos.";
  }
}

/* ---------- Wishes wall ---------- */

async function loadWishes() {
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
    wishList.textContent = "Could not load the wishes.";
  }
}

document.getElementById("wishBtn").addEventListener("click", async function () {
  const wishInput = document.getElementById("wishInput");
  const wishResult = document.getElementById("wishResult");
  const wishBtn = document.getElementById("wishBtn");
  const message = wishInput.value.trim();
  const name = currentGuest ? String(currentGuest.name) : "Guest";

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

function stopHelp() {
  helpUnsubscribers.forEach(function (u) {
    u();
  });
  helpUnsubscribers = [];
  helpList.innerHTML = "";
}

function startHelp() {
  stopHelp();
  savedRequestIds().forEach(watchRequest);
}

document.getElementById("helpBtn").addEventListener("click", async function () {
  const helpInput = document.getElementById("helpInput");
  const helpResult = document.getElementById("helpResult");
  const helpBtn = document.getElementById("helpBtn");
  const message = helpInput.value.trim();

  if (!currentGuest) {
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
      name: String(currentGuest.name).slice(0, 60),
      table: String(currentGuest.table).slice(0, 60),
      seat: Number(currentGuest.seat),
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

function showTab(name) {
    currentTab = name;
  Object.keys(sections).forEach(function (key) {
    sections[key].forEach(function (el) {
            const hide = el === tableCard && !tablematesOn;
      el.style.display = key === name && !hide ? "block" : "none";
    });
  });

    if (name === "access") {
    renderPass();
    }
    if (name === "access") {
    loadTable();
  }
  if (name === "news") {
    renderNews();
  }
    if (name === "menu") {
    renderMenu();
    }
    if (name === "programme") {
    startSpeakers();
    }
    if (name === "programme") {
    startProgramme();
    }
  if (name === "event") {
    renderEvent();
  }
  if (name === "photos") {
    loadGallery();
  }
  if (name === "wishes") {
    loadWishes();
  }
}
const guestNav = createAreaNav(showTab);

function newsButton() {
  return document.querySelector('.bottombar button[data-area="info"]');
}

function hideAllSections() {
  Object.keys(sections).forEach(function (key) {
    sections[key].forEach(function (el) {
      el.style.display = "none";
    });
  });
}

/* ---------- Find my seat ---------- */

findBtn.addEventListener("click", async function () {
  const name = guestName.value.trim();
  const phone = guestPhone.value.trim();
    await resolveEvent();
  if (!eventId) {
    result.textContent = "No event is open right now.";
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
      if (String(g.name).toLowerCase() === name.toLowerCase()) {
        found = g;
      }
    }

    if (!found) {
      result.textContent = "Sorry, we could not find you. Please check your name and phone number.";
      return;
    }

    currentPhone = phone;
    currentGuest = found;
    galleryLoaded = false;
    result.textContent = "";

    await showWelcome(found);
    startHelp();
        if (typeof startAnnouncements === "function") {
      startAnnouncements();
        }
        if (typeof startProgramme === "function") {
      startProgramme();
    }
    findCard.style.display = "none";
    guestNav.show();
    guestNav.select("seat");
  } catch (error) {
        result.textContent = error && error.code === "permission-denied"
      ? "This event link is closed. Thank you for celebrating with us."
      : "Error: " + error.message;
  }
});

document.getElementById("notYouBtn").addEventListener("click", function () {
  stopHelp();
  hideAllSections();
  guestNav.hide();
  currentGuest = null;
  currentPhone = "";
  findCard.style.display = "block";
    document.getElementById("topSub").textContent = "Smart Event Management";
  result.textContent = "";
  guestName.value = "";
  guestPhone.value = "";
});

resolveEvent().then(loadDesign);
/* ---------- Photo gallery with guest uploads ---------- */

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

function millis(d) {
  return d.createdAt && d.createdAt.toMillis ? d.createdAt.toMillis() : 0;
}

async function loadGallery() {
  if (galleryLoaded) {
    return;
  }

  galleryResult.textContent = "Loading photos...";
  galleryBody.innerHTML = "";

  try {
    const organiser = await eventRef().collection("gallery").orderBy("createdAt", "desc").limit(20).get();
        const guests = await eventRef().collection("guestPhotos").where("status", "==", "approved").limit(60).get();

    const photos = [];
    organiser.forEach(function (doc) {
      photos.push(doc.data());
    });
    guests.forEach(function (doc) {
      photos.push(doc.data());
    });

    if (photos.length === 0) {
      galleryResult.textContent = "No photos have been added yet.";
      return;
    }

    photos.sort(function (a, b) {
      return millis(b) - millis(a);
    });

    photos.forEach(function (d) {
      const img = document.createElement("img");
      img.src = d.image;
      img.style.width = "100%";
      img.style.borderRadius = "8px";
      img.style.marginTop = "10px";
      galleryBody.appendChild(img);
    });

    galleryResult.textContent = "";
    galleryLoaded = true;
  } catch (error) {
    galleryResult.textContent = "Could not load photos.";
  }
}

function uploadCountKey() {
  return "photos-" + eventId + "-" + currentPhone;
}

function uploadCount() {
  try {
    return Number(localStorage.getItem(uploadCountKey()) || "0");
  } catch (e) {
    return 0;
  }
}

function addUploadCount() {
  try {
    localStorage.setItem(uploadCountKey(), String(uploadCount() + 1));
  } catch (e) {
    // storage not available
  }
}

document.getElementById("guestPhotoBtn").addEventListener("click", async function () {
  const input = document.getElementById("guestPhotoInput");
  const msg = document.getElementById("guestPhotoResult");
  const btn = document.getElementById("guestPhotoBtn");
  const file = input.files[0];

  if (!currentGuest) {
    return;
  }

  if (!file) {
    msg.textContent = "Please choose a photo first.";
    return;
  }

    if (uploadCount() >= 50) {
        msg.textContent = "You have reached the limit of 50 photos.";
    return;
  }

  btn.disabled = true;
  msg.textContent = "Uploading...";

  try {
    const dataUrl = await resizeImage(file, 900);
    if (dataUrl.length > 700000) {
      msg.textContent = "This photo is too large. Try another one.";
      btn.disabled = false;
      return;
    }

    await eventRef().collection("guestPhotos").add({
      name: String(currentGuest.name).slice(0, 60),
      image: dataUrl,
      status: "pending",
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    addUploadCount();
    input.value = "";
    msg.textContent = "Thank you! Your photo was sent. It will appear in the gallery once the organiser approves it.";
  } catch (error) {
    msg.textContent = "Could not upload your photo. Please try again.";
  }

  btn.disabled = false;
});
async function savePhoto(dataUrl, fileName) {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], fileName, { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: fileName });
      return;
    }
  } catch (error) {
    if (error && error.name === "AbortError") {
      return;
    }
  }

  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
/* ---------- Menu ---------- */

async function renderMenu() {
  const e = await getEventData(true);
  menuBody.innerHTML = "";

  const lines = String(pick(e, "menu")).split("\n");
  let count = 0;

  lines.forEach(function (line) {
    const text = line.trim();
    if (text === "") {
      return;
    }
    count++;

    const colon = text.indexOf(":");
    if (colon === -1) {
      const p = document.createElement("p");
      p.textContent = text;
      menuBody.appendChild(p);
      return;
    }

    const h = document.createElement("h3");
    h.textContent = text.slice(0, colon).trim();
    menuBody.appendChild(h);

    text.slice(colon + 1).split(",").forEach(function (item) {
      const dish = item.trim();
      if (dish !== "") {
        const p = document.createElement("p");
        p.textContent = dish;
        menuBody.appendChild(p);
      }
    });
  });

  if (count === 0) {
    const p = document.createElement("p");
    p.textContent = "The menu will be posted soon.";
    menuBody.appendChild(p);
  }
}
/* ---------- Agenda (live) ---------- */

let programmeItems = [];
let programmeUnsub = null;

function minutesOf(t) {
  const p = String(t || "").split(":");
  return Number(p[0]) * 60 + Number(p[1] || 0);
}

function renderProgramme() {
  programmeNow.innerHTML = "";
  programmeBody.innerHTML = "";

  if (programmeItems.length === 0) {
    const p = document.createElement("p");
    p.textContent = "The agenda will be posted soon.";
    programmeBody.appendChild(p);
    return;
  }

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let currentIndex = -1;

  programmeItems.forEach(function (it, i) {
    if (minutesOf(it.time) <= nowMin) {
      currentIndex = i;
    }
  });

  if (currentIndex >= 0) {
    const cur = programmeItems[currentIndex];
    const p = document.createElement("p");
    p.style.fontWeight = "bold";
    p.textContent = "Happening now: " + cur.title + (cur.speaker ? " (" + cur.speaker + ")" : "");
    programmeNow.appendChild(p);
  }

  const next = programmeItems[currentIndex + 1];
  if (next) {
    const p = document.createElement("p");
    p.textContent = "Up next at " + next.time + ": " + next.title;
    programmeNow.appendChild(p);
  }

  programmeItems.forEach(function (it, i) {
    const p = document.createElement("p");
    p.textContent = it.time + " — " + it.title + (it.speaker ? " (" + it.speaker + ")" : "");
    if (i === currentIndex) {
      p.style.fontWeight = "bold";
      p.textContent = "▶ " + p.textContent;
    }
    programmeBody.appendChild(p);
  });
}

function startProgramme() {
  if (programmeUnsub) {
    return;
  }

  programmeUnsub = eventRef().collection("programme").onSnapshot(function (snapshot) {
    programmeItems = [];
    snapshot.forEach(function (doc) {
            programmeItems.push(itemWithLang(doc.data()));
    });
    programmeItems.sort(function (a, b) {
      return minutesOf(a.time) - minutesOf(b.time);
    });
    renderProgramme();
        updateHomeNow();
  }, function () {
    programmeBody.textContent = "Could not load the agenda.";
  });

  setInterval(renderProgramme, 60000);
}
/* ---------- Feedback ---------- */

["fb_overall", "fb_food", "fb_programme", "fb_venue"].forEach(function (id) {
  const sel = document.getElementById(id);
  [["5", "5 - Excellent"], ["4", "4 - Very good"], ["3", "3 - Good"], ["2", "2 - Fair"], ["1", "1 - Poor"]].forEach(function (o) {
    const opt = document.createElement("option");
    opt.value = o[0];
    opt.textContent = o[1];
    sel.appendChild(opt);
  });
});

document.getElementById("fb_btn").addEventListener("click", async function () {
  const msg = document.getElementById("fb_msg");
  const btn = document.getElementById("fb_btn");

  if (!currentGuest) {
    return;
  }

  btn.disabled = true;
  msg.textContent = "Sending...";

  try {
    await eventRef().collection("feedback").doc(currentPhone).set({
      name: String(currentGuest.name).slice(0, 60),
      category: String(currentGuest.category || "General").slice(0, 40),
      overall: Number(document.getElementById("fb_overall").value),
      food: Number(document.getElementById("fb_food").value),
      programme: Number(document.getElementById("fb_programme").value),
      venue: Number(document.getElementById("fb_venue").value),
      comment: document.getElementById("fb_comment").value.trim().slice(0, 500),
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    document.getElementById("fb_comment").value = "";
    msg.textContent = "Thank you for your feedback!";
  } catch (error) {
    msg.textContent = "We could not send your feedback. You may have already sent it. Thank you!";
  }

  btn.disabled = false;
});
/* ---------- Thank-you mode ---------- */

function startConfetti() {
  const symbols = ["🎉", "🎊", "✨", "💛", "🥂"];
  for (let i = 0; i < 40; i++) {
    const s = document.createElement("span");
    s.className = "confetti";
    s.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    s.style.left = Math.random() * 100 + "vw";
    s.style.animationDuration = (3 + Math.random() * 3) + "s";
    s.style.animationDelay = (Math.random() * 2) + "s";
    document.body.appendChild(s);
    setTimeout(function () {
      s.remove();
    }, 9000);
  }
}

function applyThankYou(g, e) {
  const box = document.querySelector("#welcomeCard .seatbox");
  const actions = document.getElementById("thankActions");

  if (e.ended !== "yes") {
    box.style.display = "block";
    actions.style.display = "none";
    return;
  }

  const firstRaw = String(g.name).trim().split(/\s+/)[0];
  const first = firstRaw.charAt(0).toUpperCase() + firstRaw.slice(1);

  document.getElementById("wGreeting").textContent = "Thank you";
  document.getElementById("wName").textContent = "Thank you, " + first + "! 🎉";
  document.getElementById("wLine").textContent = pick(e, "thankYouMessage") || "Thank you for celebrating with us! Your presence made the day unforgettable.";

  box.style.display = "none";
  actions.style.display = "block";
  arriveBtn.style.display = "none";
  arriveResult.textContent = "";
  startConfetti();
}

document.getElementById("thankPhotosBtn").addEventListener("click", function () {
  guestNav.select("photos");
});

document.getElementById("thankFeedbackBtn").addEventListener("click", function () {
  guestNav.select("feedback");
});
/* ---------- RSVP ---------- */

function showRsvp(g, e) {
  const box = document.getElementById("rsvpBox");
  const note = document.getElementById("rsvpMsg");

  if (e.ended === "yes" || g.arrived) {
    box.style.display = "none";
    return;
  }

  box.style.display = "block";

  if (g.rsvp === "yes") {
    note.textContent = "You are confirmed. We look forward to seeing you!";
  } else if (g.rsvp === "no") {
    note.textContent = "Thank you for letting us know. You will be missed.";
  } else {
    note.textContent = "";
  }
}

async function sendRsvp(answer) {
  const note = document.getElementById("rsvpMsg");

  if (!currentGuest) {
    return;
  }

  note.textContent = "Saving...";

  try {
    await eventRef().collection("guests").doc(currentPhone).update({ rsvp: answer });
    currentGuest.rsvp = answer;
    note.textContent = answer === "yes"
      ? "Thank you! You are confirmed. We look forward to seeing you!"
      : "Thank you for letting us know. You will be missed.";
  } catch (error) {
    note.textContent = "Could not save your answer. Please try again.";
  }
}

document.getElementById("rsvpYes").addEventListener("click", function () {
  sendRsvp("yes");
});

document.getElementById("rsvpNo").addEventListener("click", function () {
  sendRsvp("no");
});
/* ---------- Quick Access home ---------- */

const homeTileList = [
  ["event", "📍", "Event"],
  ["programme", "🗓️", "Agenda"],
  ["menu", "🍽️", "Menu"],
  ["news", "📢", "News"],
  ["photos", "📷", "Photos"],
  ["wishes", "💌", "Wishes"],
  ["help", "🛎️", "Help"],
  ["feedback", "⭐", "Rate us"]
];

homeTileList.forEach(function (t) {
  const b = document.createElement("button");

  const icon = document.createElement("span");
  icon.className = "ico";
  icon.textContent = t[1];
  b.appendChild(icon);

  const label = document.createElement("span");
  label.textContent = t[2];
  b.appendChild(label);

  b.addEventListener("click", function () {
    guestNav.select(t[0]);
  });

  document.getElementById("homeTiles").appendChild(b);
});

function updateHomeNow() {
  const box = document.getElementById("homeNow");
  box.innerHTML = "";

  if (typeof programmeItems === "undefined" || programmeItems.length === 0) {
    const p = document.createElement("p");
    p.textContent = "Today's agenda will appear here.";
    box.appendChild(p);
    return;
  }

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let current = -1;

  programmeItems.forEach(function (it, i) {
    if (minutesOf(it.time) <= nowMin) {
      current = i;
    }
  });

  if (current >= 0) {
    const c = programmeItems[current];
    const p = document.createElement("p");
    p.style.fontWeight = "bold";
    p.textContent = "Happening now: " + c.title + (c.speaker ? " (" + c.speaker + ")" : "");
    box.appendChild(p);
  }

  const next = programmeItems[current + 1];
  if (next) {
    const p = document.createElement("p");
    p.textContent = "Up next at " + next.time + ": " + next.title;
    box.appendChild(p);
  }

  if (current < 0 && !next) {
    const p = document.createElement("p");
    p.textContent = "Today's agenda will appear here.";
    box.appendChild(p);
  }
}

setInterval(updateHomeNow, 60000);
/* ---------- Announcements (live) ---------- */

let announceUnsub = null;
let announceReady = false;
let announcement = { text: "", ms: 0 };

function seenKey() {
  return "seen-announce-" + eventId;
}

function lastSeen() {
  try {
    return Number(localStorage.getItem(seenKey()) || "0");
  } catch (e) {
    return 0;
  }
}

function newsButton() {
  return Array.from(document.querySelectorAll(".navbar button")).find(function (b) {
    return b.textContent.indexOf("News") !== -1 || b.textContent.indexOf("Habari") !== -1;
  });
}

function setDot(on) {
  const b = newsButton();
  if (!b) {
    return;
  }
  let dot = b.querySelector(".dot");
  if (on && !dot) {
    dot = document.createElement("span");
    dot.className = "dot";
    b.appendChild(dot);
  }
  if (!on && dot) {
    dot.remove();
  }
}

function markSeen() {
  try {
    localStorage.setItem(seenKey(), String(announcement.ms));
  } catch (e) {
    // storage not available
  }
  setDot(false);
}

function showBanner(text) {
  const old = document.getElementById("announceBanner");
  if (old) {
    old.remove();
  }

  const d = document.createElement("div");
  d.id = "announceBanner";
  d.textContent = "📢 " + text;
  d.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:30;padding:14px 16px;background:var(--accent);color:var(--button-text);font-weight:bold;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,0.4);cursor:pointer";
  d.addEventListener("click", function () {
    d.remove();
    guestNav.select("news");
  });
  document.body.appendChild(d);

  setTimeout(function () {
    d.remove();
  }, 12000);

  if (navigator.vibrate) {
    navigator.vibrate([200, 100, 200]);
  }
}

async function systemNotify(text) {
  try {
    if (!("serviceWorker" in navigator) || !("Notification" in window) || Notification.permission !== "granted") {
      return;
    }
    const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register("sw.js"));
    await reg.showNotification("New announcement", { body: text, vibrate: [200, 100, 200] });
  } catch (e) {
    // notifications not available
  }
}

function addAlertButton() {
  if (!("Notification" in window) || Notification.permission === "granted") {
    return;
  }

  const b = document.createElement("button");
  b.style.marginTop = "14px";
  b.textContent = "Turn on alert notifications";
  b.addEventListener("click", async function () {
    const result = await Notification.requestPermission();
    b.textContent = result === "granted" ? "Alerts are on ✓" : "Alerts were not allowed";
    b.disabled = true;
    if (result === "granted" && "serviceWorker" in navigator) {
      try {
        await navigator.serviceWorker.register("sw.js");
      } catch (e) {
        // ignore
      }
    }
  });
  newsBody.appendChild(b);
}

async function renderNews() {
  newsBody.innerHTML = "";

  let text = announcement.text;
  if (!text) {
    const e = await getEventData(true);
    text = e.announcement || "";
  }

  const p = document.createElement("p");
  p.style.fontSize = "1.2em";
  p.textContent = text || "No announcements yet. Please check back soon.";
  newsBody.appendChild(p);

  if (announcement.ms) {
    const t = document.createElement("p");
    t.style.opacity = "0.7";
    t.style.fontSize = "0.8em";
    t.textContent = "Posted " + new Date(announcement.ms).toLocaleString();
    newsBody.appendChild(t);
  }

  addAlertButton();
  markSeen();
}

function startAnnouncements() {
  if (announceUnsub) {
    return;
  }

  try {
    if ("Notification" in window && Notification.permission === "granted" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js");
    }
  } catch (e) {
    // ignore
  }

  announceUnsub = eventRef().collection("assets").doc("announcement").onSnapshot(function (doc) {
    const d = doc.exists ? doc.data() : {};
    const ms = d.at && d.at.toMillis ? d.at.toMillis() : 0;
        announcementRaw = d;
    const text = pick(d, "text");
    const firstLoad = !announceReady;

    announceReady = true;
    announcement = { text: text, ms: ms };

    if (newsCard.style.display === "block") {
      renderNews();
      return;
    }

    if (text && ms > lastSeen()) {
      setDot(true);
      showBanner(text);
      if (!firstLoad) {
        systemNotify(text);
      }
    }
  });
}
/* ---------- Speakers (live) ---------- */

let speakersUnsub = null;

function startSpeakers() {
  if (speakersUnsub) {
    return;
  }

  const body = document.getElementById("speakersBody");

  speakersUnsub = eventRef().collection("speakers").onSnapshot(function (snap) {
    const list = [];
    snap.forEach(function (doc) {
      list.push(doc.data());
    });
    list.sort(function (a, b) {
      return (a.order || 0) - (b.order || 0);
    });

    body.innerHTML = "";

    if (list.length === 0) {
      const p = document.createElement("p");
      p.textContent = "Speakers will be announced soon.";
      body.appendChild(p);
      return;
    }

    list.forEach(function (s) {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:12px;text-align:left;margin:14px 0";

      if (s.photo) {
        const img = document.createElement("img");
        img.src = s.photo;
        img.style.cssText = "width:64px;height:64px;border-radius:50%;object-fit:cover;flex:none";
        row.appendChild(img);
      }

      const info = document.createElement("div");

      const name = document.createElement("p");
      name.style.cssText = "margin:0;font-weight:bold";
      name.textContent = s.name;
      info.appendChild(name);

      if (s.role) {
        const role = document.createElement("p");
        role.style.cssText = "margin:2px 0";
        role.textContent = s.role;
        info.appendChild(role);
      }

      if (s.bio) {
        const bio = document.createElement("p");
        bio.style.cssText = "margin:2px 0;opacity:0.8;font-size:0.9em";
        bio.textContent = s.bio;
        info.appendChild(bio);
      }

      row.appendChild(info);
      body.appendChild(row);
    });
  }, function () {
    body.textContent = "Could not load the speakers.";
  });
}
/* ---------- Gallery with save buttons ---------- */

function photoTime(d) {
  return d.createdAt && d.createdAt.toMillis ? d.createdAt.toMillis() : 0;
}

async function savePhoto(dataUrl, fileName) {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], fileName, { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: fileName });
      return;
    }
  } catch (error) {
    if (error && error.name === "AbortError") {
      return;
    }
  }

  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function loadGallery() {
  if (galleryLoaded) {
    return;
  }

  galleryResult.textContent = "Loading photos...";
  galleryBody.innerHTML = "";

  try {
    const organiser = await eventRef().collection("gallery").orderBy("createdAt", "desc").limit(20).get();
    const guests = await eventRef().collection("guestPhotos").where("status", "==", "approved").limit(60).get();

    const photos = [];
    organiser.forEach(function (doc) {
      photos.push(doc.data());
    });
    guests.forEach(function (doc) {
      photos.push(doc.data());
    });

    if (photos.length === 0) {
      galleryResult.textContent = "No photos have been added yet.";
      return;
    }

    photos.sort(function (a, b) {
      return photoTime(b) - photoTime(a);
    });

    photos.forEach(function (d, i) {
      const wrap = document.createElement("div");
      wrap.style.marginTop = "14px";

      const img = document.createElement("img");
      img.src = d.image;
      img.style.width = "100%";
      img.style.borderRadius = "8px";
      wrap.appendChild(img);

      const dl = document.createElement("button");
      dl.textContent = "Save to my phone";
      dl.style.marginTop = "8px";
      dl.addEventListener("click", function () {
        savePhoto(d.image, "photo-" + (i + 1) + ".jpg");
      });
      wrap.appendChild(dl);

      galleryBody.appendChild(wrap);
    });

    galleryResult.textContent = "";
    galleryLoaded = true;
  } catch (error) {
    galleryResult.textContent = "Could not load photos.";
  }
}
/* ---------- Attendance status line ---------- */

function setStatus(g) {
  const el = document.getElementById("wStatus");
  if (!el) {
    return;
  }

  if (g.arrived) {
    let when = "";
    if (g.arrivedAt && g.arrivedAt.toDate) {
      when = " at " + g.arrivedAt.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    el.textContent = "Attendance: Checked in" + when;
  } else {
    el.textContent = "Attendance: Not checked in yet";
  }
}
/* ---------- Content in two languages ---------- */

let currentTab = "";
let announcementRaw = null;

function pick(obj, field) {
  const en = obj[field];
  const sw = obj[field + "_sw"];

  if (I18N.lang === "sw") {
    return sw || en || "";
  }
  return en || sw || "";
}

function refreshContent() {
  if (!currentGuest) {
    return;
  }

  if (announcementRaw) {
    announcement.text = pick(announcementRaw, "text");
  }

  showWelcome(currentGuest);
    if (typeof renderProgramme === "function") {
    renderProgramme();
  }
  if (typeof updateHomeNow === "function") {
    updateHomeNow();
  }
  if (typeof renderSpeakers === "function") {
    renderSpeakers();
  }

  if (currentTab) {
    showTab(currentTab);
  }
}
/* ---------- Agenda and speakers in two languages ---------- */

function itemWithLang(d) {
  const copy = Object.assign({}, d);
  Object.defineProperty(copy, "title", {
    get: function () {
      return pick(d, "title");
    },
    enumerable: true
  });
  return copy;
}

let speakersList = [];

function renderSpeakers() {
  const body = document.getElementById("speakersBody");
  body.innerHTML = "";

  if (speakersList.length === 0) {
    const p = document.createElement("p");
    p.textContent = "Speakers will be announced soon.";
    body.appendChild(p);
    return;
  }

  speakersList.forEach(function (s) {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;gap:12px;text-align:left;margin:14px 0";

    if (s.photo) {
      const img = document.createElement("img");
      img.src = s.photo;
      img.style.cssText = "width:64px;height:64px;border-radius:50%;object-fit:cover;flex:none";
      row.appendChild(img);
    }

    const info = document.createElement("div");

    const name = document.createElement("p");
    name.style.cssText = "margin:0;font-weight:bold";
    name.textContent = s.name;
    info.appendChild(name);

    const roleText = pick(s, "role");
    if (roleText) {
      const role = document.createElement("p");
      role.style.cssText = "margin:2px 0";
      role.textContent = roleText;
      info.appendChild(role);
    }

    const bioText = pick(s, "bio");
    if (bioText) {
      const bio = document.createElement("p");
      bio.style.cssText = "margin:2px 0;opacity:0.8;font-size:0.9em";
      bio.textContent = bioText;
      info.appendChild(bio);
    }

    row.appendChild(info);
    body.appendChild(row);
  });
}

function startSpeakers() {
  if (speakersUnsub) {
    return;
  }

  speakersUnsub = eventRef().collection("speakers").onSnapshot(function (snap) {
    speakersList = [];
    snap.forEach(function (doc) {
      speakersList.push(doc.data());
    });
    speakersList.sort(function (a, b) {
      return (a.order || 0) - (b.order || 0);
    });
    renderSpeakers();
  }, function () {
    document.getElementById("speakersBody").textContent = "Could not load the speakers.";
  });
}