/* ---------- Invitation page ---------- */

const params = new URLSearchParams(window.location.search);
const eventId = params.get("event");
const guestPhone = params.get("g");

function eventRef() {
  return db.collection("events").doc(eventId);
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

function applyDesign(e) {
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

function rsvpText(answer) {
  return answer === "yes"
    ? "Thank you! You are confirmed. We look forward to seeing you!"
    : "Thank you for letting us know. You will be missed.";
}

async function sendRsvp(answer) {
  const note = document.getElementById("iv_rsvpMsg");
  note.textContent = "Saving...";
  try {
    await eventRef().collection("guests").doc(guestPhone).update({ rsvp: answer });
    note.textContent = rsvpText(answer);
  } catch (error) {
    note.textContent = "Could not save your answer. Please try again.";
  }
}

async function loadInvitation() {
  const errorBox = document.getElementById("iv_error");

  if (!eventId) {
    errorBox.textContent = "This invitation link is incomplete.";
    return;
  }

  try {
    const doc = await eventRef().get();
    const e = doc.exists ? doc.data() : {};
    applyDesign(e);

    let guest = null;
    if (guestPhone) {
      const gd = await eventRef().collection("guests").doc(guestPhone).get();
      if (gd.exists) {
        guest = gd.data();
      }
    }

    const hello = document.getElementById("iv_hello");
    if (guest) {
      const firstRaw = String(guest.name).trim().split(/\s+/)[0];
      hello.textContent = "Dear " + firstRaw.charAt(0).toUpperCase() + firstRaw.slice(1);
    } else {
      hello.textContent = "You are invited";
    }

    document.getElementById("iv_event").textContent = e.eventName || "";
    document.getElementById("iv_line").textContent = e.welcomeLine || "You are warmly invited to celebrate this special day with us.";

    const pill = document.getElementById("iv_date");
    pill.textContent = e.date || "";
    pill.style.display = e.date ? "inline-block" : "none";

    document.getElementById("iv_venue").textContent = e.venue ? "Venue: " + e.venue : "";

    const destination = e.venueAddress || e.venue;
    if (destination) {
      const a = document.getElementById("iv_directions");
      a.href = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination);
      a.style.display = "inline";
    }

    if (e.inviteVideo && e.inviteVideo.startsWith("http")) {
      document.getElementById("iv_videoLink").href = e.inviteVideo;
      document.getElementById("iv_videoWrap").style.display = "block";
    }

    document.getElementById("iv_seatLink").href = "./?event=" + encodeURIComponent(eventId);

    if (guest) {
      document.getElementById("iv_rsvp").style.display = "block";
      if (guest.rsvp === "yes" || guest.rsvp === "no") {
        document.getElementById("iv_rsvpMsg").textContent = rsvpText(guest.rsvp);
      }
    }

    try {
      const photoDoc = await eventRef().collection("assets").doc("invitation").get();
      if (photoDoc.exists && photoDoc.data().image) {
        const img = document.getElementById("iv_photo");
        img.src = photoDoc.data().image;
        img.style.display = "block";
      }
    } catch (error) {
      // no invitation photo yet
    }
  } catch (error) {
    errorBox.textContent = "Could not load your invitation. Please try again.";
  }
}

document.getElementById("iv_yes").addEventListener("click", function () {
  sendRsvp("yes");
});

document.getElementById("iv_no").addEventListener("click", function () {
  sendRsvp("no");
});

loadInvitation();