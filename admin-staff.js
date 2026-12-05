/* ---------- Entrance staff (organiser) ---------- */

(function () {
  const msg = document.getElementById("sf_msg");
  const list = document.getElementById("sf_list");
  const createChecks = document.getElementById("sf_events");

  let events = [];
  let staffRows = [];

  function eventName(id) {
    const e = events.find(function (x) {
      return x.id === id;
    });
    return e ? e.name : id;
  }

  function buildChecks(container, selected) {
    container.innerHTML = "";
    events.forEach(function (e) {
      const label = document.createElement("label");
      label.style.cssText = "display:block;text-align:left;margin:8px 0";

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = e.id;
      cb.checked = selected.indexOf(e.id) !== -1;
      cb.style.cssText = "display:inline-block;width:auto;margin:0 10px 0 0;padding:0";

      label.appendChild(cb);
      label.appendChild(document.createTextNode(e.name));
      container.appendChild(label);
    });
  }

  function picked(container) {
    return Array.from(container.querySelectorAll("input:checked")).map(function (cb) {
      return cb.value;
    });
  }

  async function load() {
    try {
      const results = await Promise.all([
        db.collection("events").orderBy("createdAt", "desc").get(),
        db.collection("staff").get()
      ]);

      events = [];
      results[0].forEach(function (d) {
        events.push({ id: d.id, name: d.data().eventName || d.id });
      });

      staffRows = [];
      results[1].forEach(function (d) {
        staffRows.push({ uid: d.id, s: d.data() });
      });
      staffRows.sort(function (a, b) {
        return String(a.s.name).localeCompare(String(b.s.name));
      });

      buildChecks(createChecks, eventId ? [eventId] : []);
      renderList();
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  }

  async function change(r, changes, done) {
    try {
      await db.collection("staff").doc(r.uid).update(changes);
      msg.textContent = done;
      await load();
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  }

  function renderList() {
    list.innerHTML = "";

    if (staffRows.length === 0) {
      list.textContent = "No staff yet.";
      return;
    }

    staffRows.forEach(function (r) {
      const s = r.s;
      const row = document.createElement("div");
      row.style.marginBottom = "22px";

      const p = document.createElement("p");
      p.textContent = s.name + " | " + s.email + " | " +
        (s.role === "supervisor" ? "Supervisor" : "Check-in staff") + " | " +
        (s.active ? "Active" : "Deactivated");
      row.appendChild(p);

      const evp = document.createElement("p");
      evp.className = "small";
      evp.textContent = "Events: " + ((s.events || []).map(eventName).join(", ") || "none");
      row.appendChild(evp);

      const panel = document.createElement("div");
      panel.style.display = "none";

      const grid = document.createElement("div");
      grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px";

      function btn(label, fn) {
        const b = document.createElement("button");
        b.textContent = label;
        b.addEventListener("click", fn);
        grid.appendChild(b);
      }

      btn("Edit events", function () {
        panel.innerHTML = "";
        const checks = document.createElement("div");
        buildChecks(checks, s.events || []);
        panel.appendChild(checks);

        const save = document.createElement("button");
        save.textContent = "Save events";
        save.addEventListener("click", function () {
          change(r, { events: picked(checks) }, "Events updated.");
        });
        panel.appendChild(save);

        panel.style.display = "block";
      });

      btn(s.active ? "Deactivate" : "Activate", function () {
        change(r, { active: !s.active }, s.active ? "Access removed." : "Access restored.");
      });

      btn(s.role === "supervisor" ? "Make check-in staff" : "Make supervisor", function () {
        change(r, { role: s.role === "supervisor" ? "checkin" : "supervisor" }, "Role updated.");
      });

      btn("Reset password", async function () {
        try {
          await auth.sendPasswordResetEmail(s.email);
          msg.textContent = "A password reset email was sent to " + s.email + ".";
        } catch (error) {
          msg.textContent = "Error: " + error.message;
        }
      });

      btn("Remove", async function () {
        if (!confirm("Remove " + s.name + "? Their login will have no access.")) {
          return;
        }
        try {
          await db.collection("staff").doc(r.uid).delete();
          msg.textContent = "Removed.";
          await load();
        } catch (error) {
          msg.textContent = "Error: " + error.message;
        }
      });

      row.appendChild(grid);
      row.appendChild(panel);
      list.appendChild(row);
    });
  }

  document.getElementById("sf_createBtn").addEventListener("click", async function () {
    const name = document.getElementById("sf_name").value.trim();
    const email = document.getElementById("sf_email").value.trim();
    const password = document.getElementById("sf_password").value;
    const role = document.getElementById("sf_role").value;
    const chosen = picked(createChecks);

    if (name === "" || email === "" || password.length < 6) {
      msg.textContent = "Please enter the name, the email and a password of at least 6 characters.";
      return;
    }

    if (chosen.length === 0) {
      msg.textContent = "Please choose at least one event.";
      return;
    }

    msg.textContent = "Creating the login...";

    try {
      const secondary = firebase.apps.find(function (a) {
        return a.name === "staffCreator";
      }) || firebase.initializeApp(firebaseConfig, "staffCreator");

      const cred = await secondary.auth().createUserWithEmailAndPassword(email, password);
      const uid = cred.user.uid;
      await secondary.auth().signOut();

      await db.collection("staff").doc(uid).set({
        name: name,
        email: email,
        role: role,
        events: chosen,
        active: true,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      document.getElementById("sf_name").value = "";
      document.getElementById("sf_email").value = "";
      document.getElementById("sf_password").value = "";
      msg.textContent = "Staff login created. Give them the staff page address, their email and the temporary password.";
      await load();
    } catch (error) {
      msg.textContent = error.code === "auth/email-already-in-use"
        ? "That email already has a login. Use a different email, or ask them to reset their password."
        : "Error: " + error.message;
    }
  });

  const card = document.getElementById("sf_createBtn").closest(".card");
  document.getElementById("eventArea").prepend(card);

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      load();
    }
  });
})();