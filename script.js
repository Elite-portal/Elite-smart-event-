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
      loadTable(found);
      galleryCard.style.display = "block";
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
async function loadBackground() {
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

loadBackground();