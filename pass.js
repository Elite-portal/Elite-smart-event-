/* ---------- Personal invitation and QR pass (guest) ---------- */

let passInfo = null;

function qrDataUrl(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createDataURL(8, 4);
}

function passImage(qrUrl, name, code, eventName) {
  return new Promise(function (resolve) {
    const img = new Image();
    img.onload = function () {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 860;
      const x = c.getContext("2d");
      x.fillStyle = "#ffffff";
      x.fillRect(0, 0, 640, 860);
      x.fillStyle = "#171717";
      x.textAlign = "center";
      x.font = "bold 34px Georgia";
      x.fillText(String(eventName).slice(0, 30), 320, 70);
      x.font = "22px Georgia";
      x.fillText("Personal QR Invitation", 320, 110);
      x.drawImage(img, 60, 140, 520, 520);
      x.font = "bold 40px Georgia";
      x.fillText(String(name).slice(0, 26), 320, 730);
      x.font = "28px Georgia";
      x.fillText("Guest ID: " + code, 320, 785);
      x.font = "20px Georgia";
      x.fillText("Show this code at the entrance", 320, 830);
      resolve(c.toDataURL("image/png"));
    };
    img.src = qrUrl;
  });
}

async function savePass(qrUrl, name, code) {
  const e = await getEventData();
  const png = await passImage(qrUrl, name, code, e.eventName || "Event");
  const fileName = "invitation-" + code + ".png";

  try {
    const blob = await (await fetch(png)).blob();
    const file = new File([blob], fileName, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "My invitation" });
      return;
    }
  } catch (error) {
    if (error && error.name === "AbortError") {
      return;
    }
  }

  const a = document.createElement("a");
  a.href = png;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function passLinkFor(token) {
  return window.location.origin + window.location.pathname +
    "?event=" + encodeURIComponent(eventId) + "&t=" + encodeURIComponent(token);
}

function passLine(parent, text, bold) {
  const p = document.createElement("p");
  p.textContent = text;
  if (bold) {
    p.style.fontWeight = "bold";
  }
  parent.appendChild(p);
  return p;
}

async function renderPass() {
  const body = document.getElementById("passBody");

  if (!currentGuest) {
    return;
  }

  body.innerHTML = "";
  passLine(body, "Loading...", false);

  let info = passInfo && passInfo.guestId === currentPhone ? passInfo : null;

  if (!info) {
    try {
      const doc = await eventRef().collection("guestPasses").doc(currentPhone).get();
      if (doc.exists) {
        const d = doc.data();
        info = { token: d.token, code: d.code, status: d.status, guestId: currentPhone };
      }
    } catch (error) {
      info = null;
    }
  }

  body.innerHTML = "";

  if (!info) {
    passLine(body, "Your QR invitation is not available here. Please open your personal invitation link, or contact the organiser.", false);
    return;
  }

  if (info.status === "revoked") {
    passLine(body, "This invitation has been cancelled. Please contact the organiser.", false);
    return;
  }

  const qrUrl = qrDataUrl(passLinkFor(info.token));

  const img = document.createElement("img");
  img.src = qrUrl;
  img.style.cssText = "width:240px;max-width:100%;background:#fff;padding:8px;border-radius:8px";
  body.appendChild(img);

  passLine(body, String(currentGuest.name), true);
  passLine(body, "Guest ID: " + info.code, false);
  passLine(body, "Invitation: Valid", false);
  passLine(body, Number(currentGuest.seat) > 0
    ? tableLabel(currentGuest.table) + " • Seat " + currentGuest.seat
    : "Seat to be announced", false);
  passLine(body, "Show this QR code at the entrance.", true);

  const note = passLine(body, "Opening this page does not check you in. Our staff will scan your QR code at the entrance.", false);
  note.className = "small";

  const save = document.createElement("button");
  save.textContent = "Save QR to my phone";
  save.style.marginTop = "10px";
  save.addEventListener("click", function () {
    savePass(qrUrl, currentGuest.name, info.code);
  });
  body.appendChild(save);
}

async function openGuest(phone, g) {
  currentPhone = phone;
  currentGuest = g;
  galleryLoaded = false;
  result.textContent = "";

  await showWelcome(g);
  startHelp();
  if (typeof startProgramme === "function") {
    startProgramme();
  }
  if (typeof startAnnouncements === "function") {
    startAnnouncements();
  }

  findCard.style.display = "none";
  guestNav.show();
  guestNav.select("seat");
}

async function openByToken() {
  const t = new URLSearchParams(window.location.search).get("t");

  if (!t || !eventId) {
    return;
  }

  result.textContent = "Opening your invitation...";

  try {
    const p = await eventRef().collection("passes").doc(t).get();

    if (!p.exists) {
      result.textContent = "This invitation link is not valid.";
      return;
    }

    const pass = p.data();

    if (pass.status === "revoked") {
      result.textContent = "This invitation has been cancelled. Please contact the organiser.";
      return;
    }

    const gd = await eventRef().collection("guests").doc(pass.guestId).get();

    if (!gd.exists) {
      result.textContent = "This invitation link is not valid.";
      return;
    }

    passInfo = { token: t, code: pass.code, status: pass.status, guestId: pass.guestId };
    await openGuest(pass.guestId, gd.data());
  } catch (error) {
    result.textContent = error && error.code === "permission-denied"
      ? "This event link is closed. Thank you for celebrating with us."
      : "We could not open your invitation. Please try again.";
  }
}

resolveEvent().then(openByToken);