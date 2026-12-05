/* ---------- QR passes (organiser) ---------- */

(function () {
  const summary = document.getElementById("ps_summary");
  const msg = document.getElementById("ps_msg");
  const list = document.getElementById("ps_list");
  const search = document.getElementById("ps_search");
  const ccBox = document.getElementById("ps_cc");
  const viewer = document.getElementById("ps_viewer");

  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  let rows = [];
  let eventInfo = {};
  let usedCodes = {};

  function now() {
    return firebase.firestore.FieldValue.serverTimestamp();
  }

  function randomBytes(n) {
    const b = new Uint8Array(n);
    crypto.getRandomValues(b);
    return b;
  }

  function newToken() {
    const text = btoa(String.fromCharCode.apply(null, randomBytes(18)));
    return text.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function newCode() {
    let code = "";
    do {
      code = Array.from(randomBytes(6)).map(function (x) {
        return CODE_CHARS.charAt(x % CODE_CHARS.length);
      }).join("");
    } while (usedCodes[code]);
    usedCodes[code] = true;
    return code;
  }

  function guestBase() {
    return window.location.origin + window.location.pathname.replace(/admin\.html$/, "");
  }

  function passLink(token) {
    return guestBase() + "?event=" + encodeURIComponent(eventId) + "&t=" + encodeURIComponent(token);
  }

  function waNumber(raw) {
    const text = String(raw).trim();
    const cc = ccBox.value.replace(/[^0-9]/g, "") || "255";
    const d = text.replace(/[^0-9]/g, "");
    if (text.startsWith("+")) {
      return d;
    }
    if (d.startsWith("00")) {
      return d.slice(2);
    }
    if (d.startsWith("0")) {
      return cc + d.slice(1);
    }
    if (d.startsWith(cc)) {
      return d;
    }
    return cc + d;
  }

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

  async function load() {
    summary.textContent = "Loading...";

    try {
      const results = await Promise.all([
        eventRef().get(),
        eventRef().collection("guests").get(),
        eventRef().collection("guestPasses").get()
      ]);

      eventInfo = results[0].exists ? results[0].data() : {};

      const passes = {};
      usedCodes = {};
      results[2].forEach(function (d) {
        passes[d.id] = d.data();
        if (d.data().code) {
          usedCodes[d.data().code] = true;
        }
      });

      rows = [];
      results[1].forEach(function (d) {
        rows.push({ id: d.id, g: d.data(), pass: passes[d.id] || null });
      });
      rows.sort(function (a, b) {
        return String(a.g.name).localeCompare(String(b.g.name));
      });

      render();
    } catch (error) {
      summary.textContent = "Error: " + error.message;
    }
  }

  function render() {
    const q = search.value.trim().toLowerCase();
    let valid = 0;
    let revoked = 0;
    let none = 0;

    rows.forEach(function (r) {
      if (!r.pass) {
        none++;
      } else if (r.pass.status === "revoked") {
        revoked++;
      } else {
        valid++;
      }
    });

    summary.textContent = rows.length + " guests: " + valid + " valid, " + revoked + " revoked, " + none + " without a pass";

    list.innerHTML = "";
    rows.filter(function (r) {
      return q === "" ||
        String(r.g.name).toLowerCase().indexOf(q) !== -1 ||
        String(r.id).indexOf(q) !== -1 ||
        (r.pass && String(r.pass.code).toLowerCase().indexOf(q) !== -1);
    }).forEach(addRow);
  }

  function addRow(r) {
    const row = document.createElement("div");
    row.style.marginBottom = "18px";

    let state = "No pass yet";
    if (r.pass) {
      state = r.pass.status === "revoked" ? "Revoked" : "Valid";
    }

    const p = document.createElement("p");
    p.textContent = r.g.name + " | " + r.id +
      (r.pass ? " | ID " + r.pass.code : "") +
      " | " + state +
      (r.pass && r.pass.sharedAt ? " | Link shared ✓" : "");
    row.appendChild(p);

    const grid = document.createElement("div");
    grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px";

    function btn(label, fn) {
      const b = document.createElement("button");
      b.textContent = label;
      b.addEventListener("click", fn);
      grid.appendChild(b);
    }

    if (!r.pass) {
      btn("Create pass", function () {
        createFor([r]);
      });
    } else {
      btn("View QR", function () {
        showQr(r);
      });
      if (r.pass.status !== "revoked") {
        btn("WhatsApp", function () {
          share(r);
        });
      }
      btn("Regenerate", function () {
        regenerate(r);
      });
      if (r.pass.status === "revoked") {
        btn("Restore", function () {
          setStatus(r, "valid");
        });
      } else {
        btn("Revoke", function () {
          setStatus(r, "revoked");
        });
      }
    }

    row.appendChild(grid);
    list.appendChild(row);
  }

  async function createFor(target) {
    if (target.length === 0) {
      msg.textContent = "Every guest already has a pass.";
      return;
    }

    msg.textContent = "Creating passes...";

    try {
      for (let i = 0; i < target.length; i += 200) {
        const batch = db.batch();
        target.slice(i, i + 200).forEach(function (r) {
          const token = newToken();
          const code = newCode();
          batch.set(eventRef().collection("guestPasses").doc(r.id), {
            token: token,
            code: code,
            status: "valid",
            createdAt: now()
          });
          batch.set(eventRef().collection("passes").doc(token), {
            guestId: r.id,
            code: code,
            status: "valid",
            createdAt: now()
          });
        });
        await batch.commit();
      }

      msg.textContent = target.length + " pass(es) created.";
      await load();
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  }

  async function regenerate(r) {
    if (!confirm("Create a new QR for " + r.g.name + "? The old QR will stop working.")) {
      return;
    }

    try {
      const token = newToken();
      const batch = db.batch();
      batch.delete(eventRef().collection("passes").doc(r.pass.token));
      batch.set(eventRef().collection("guestPasses").doc(r.id), {
        token: token,
        code: r.pass.code,
        status: "valid",
        createdAt: now()
      });
      batch.set(eventRef().collection("passes").doc(token), {
        guestId: r.id,
        code: r.pass.code,
        status: "valid",
        createdAt: now()
      });
      await batch.commit();

      viewer.innerHTML = "";
      msg.textContent = "New QR created for " + r.g.name + ".";
      await load();
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  }

  async function setStatus(r, status) {
    if (status === "revoked" && !confirm("Revoke the invitation for " + r.g.name + "? Staff will see it as cancelled.")) {
      return;
    }

    try {
      const batch = db.batch();
      batch.update(eventRef().collection("guestPasses").doc(r.id), { status: status });
      batch.update(eventRef().collection("passes").doc(r.pass.token), { status: status });
      await batch.commit();

      msg.textContent = status === "revoked" ? "Invitation revoked." : "Invitation restored.";
      await load();
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  }

  function share(r) {
    const first = String(r.g.name).trim().split(/\s+/)[0];
    const text = "Dear " + first + ",\n\nYour personal invitation to " + (eventInfo.eventName || "our event") +
      " is ready. Open it for all the details and show the QR code at the entrance:\n" + passLink(r.pass.token);

    window.open("https://wa.me/" + waNumber(r.id) + "?text=" + encodeURIComponent(text), "_blank");

    eventRef().collection("guestPasses").doc(r.id).update({ sharedAt: now() }).then(function () {
      r.pass.sharedAt = new Date();
      render();
    }).catch(function (error) {
      msg.textContent = "Error: " + error.message;
    });
  }

  async function showQr(r) {
    const url = qrDataUrl(passLink(r.pass.token));

    viewer.innerHTML = "";

    const box = document.createElement("div");
    box.style.cssText = "text-align:center;margin:16px 0;padding:14px;border:1px solid var(--accent);border-radius:12px";

    const img = document.createElement("img");
    img.src = url;
    img.style.cssText = "width:240px;max-width:100%;background:#fff;padding:8px;border-radius:8px";
    box.appendChild(img);

    const name = document.createElement("p");
    name.style.fontWeight = "bold";
    name.textContent = r.g.name;
    box.appendChild(name);

    const code = document.createElement("p");
    code.textContent = "Guest ID: " + r.pass.code;
    box.appendChild(code);

    if (r.pass.status === "revoked") {
      const note = document.createElement("p");
      note.textContent = "This invitation is revoked.";
      box.appendChild(note);
    }

    const dl = document.createElement("button");
    dl.textContent = "Download Pass Image";
    dl.addEventListener("click", async function () {
      const png = await passImage(url, r.g.name, r.pass.code, eventInfo.eventName || "Event");
      const a = document.createElement("a");
      a.href = png;
      a.download = "invitation-" + r.pass.code + ".png";
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
    box.appendChild(dl);

    const close = document.createElement("button");
    close.textContent = "Close";
    close.style.marginTop = "10px";
    close.addEventListener("click", function () {
      viewer.innerHTML = "";
    });
    box.appendChild(close);

    viewer.appendChild(box);
    box.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  document.getElementById("ps_createBtn").addEventListener("click", function () {
    createFor(rows.filter(function (r) {
      return !r.pass;
    }));
  });

  document.getElementById("ps_refreshBtn").addEventListener("click", load);
  search.addEventListener("input", render);

  const card = document.getElementById("ps_createBtn").closest(".card");
  document.getElementById("eventArea").prepend(card);

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      load();
    }
  });
})();