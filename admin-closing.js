/* ---------- Event link: close, reopen, auto-close (organiser) ---------- */

(function () {
  const status = document.getElementById("cl_status");
  const msg = document.getElementById("cl_msg");
  const autoBox = document.getElementById("cl_auto");
  let unsub = null;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function toLocalInput(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function watch() {
    if (unsub) {
      unsub();
    }

    unsub = eventRef().onSnapshot(function (doc) {
      const e = doc.exists ? doc.data() : {};
      const closeAt = e.closeAt && e.closeAt.toDate ? e.closeAt.toDate() : null;
      let text;

      if (e.closed === true) {
        text = "The event link is CLOSED. Guests cannot open it.";
      } else if (closeAt && closeAt <= new Date()) {
        text = "The event link is CLOSED (the auto-close time has passed).";
      } else if (closeAt) {
        text = "The event link is OPEN. It will close automatically on " + closeAt.toLocaleString() + ".";
      } else {
        text = "The event link is OPEN.";
      }

      status.textContent = text;

      if (closeAt && document.activeElement !== autoBox) {
        autoBox.value = toLocalInput(closeAt);
      }
    }, function (error) {
      status.textContent = "Error: " + error.message;
    });
  }

  document.getElementById("cl_closeBtn").addEventListener("click", async function () {
    if (!confirm("Close the event link now? Guests will not be able to open it until you reopen it.")) {
      return;
    }
    try {
      await eventRef().set({ closed: true }, { merge: true });
      msg.textContent = "The event link is now closed.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  document.getElementById("cl_openBtn").addEventListener("click", async function () {
    try {
      await eventRef().set({
        closed: false,
        closeAt: firebase.firestore.FieldValue.delete()
      }, { merge: true });
      autoBox.value = "";
      msg.textContent = "The event link is open again.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  document.getElementById("cl_saveAutoBtn").addEventListener("click", async function () {
    if (autoBox.value === "") {
      msg.textContent = "Please choose a date and time first.";
      return;
    }
    try {
      await eventRef().set({
        closeAt: firebase.firestore.Timestamp.fromDate(new Date(autoBox.value))
      }, { merge: true });
      msg.textContent = "Auto-close time saved.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  document.getElementById("cl_removeAutoBtn").addEventListener("click", async function () {
    try {
      await eventRef().set({ closeAt: firebase.firestore.FieldValue.delete() }, { merge: true });
      autoBox.value = "";
      msg.textContent = "Auto-close removed.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  const card = document.getElementById("cl_closeBtn").closest(".card");
  document.getElementById("eventArea").prepend(card);

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      watch();
    }
  });
})();