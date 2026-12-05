/* ---------- Default event (organiser) ---------- */

(function () {
  const current = document.getElementById("df_current");
  const msg = document.getElementById("df_msg");
  let unsub = null;

  function ref() {
    return db.collection("events").doc("_default");
  }

  function watch() {
    if (unsub) {
      unsub();
    }

    unsub = ref().onSnapshot(function (doc) {
      const d = doc.exists ? doc.data() : {};

      if (!d.eventId) {
        current.textContent = "No default event is set. Guests need the event link or QR code.";
        return;
      }

      current.textContent = d.eventId === eventId
        ? "This event is the default event for the plain website address."
        : "The default event is: " + (d.eventName || d.eventId);
    });
  }

  document.getElementById("df_setBtn").addEventListener("click", async function () {
    msg.textContent = "Saving...";
    try {
      await ref().set({
        eventId: eventId,
        eventName: document.getElementById("eventTitle").textContent || eventId
      });
      msg.textContent = "Done. The plain website address now opens this event.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  document.getElementById("df_clearBtn").addEventListener("click", async function () {
    try {
      await ref().delete();
      msg.textContent = "Default event cleared.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  const card = document.getElementById("df_setBtn").closest(".card");
  document.getElementById("eventArea").prepend(card);

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      watch();
    }
  });
})();