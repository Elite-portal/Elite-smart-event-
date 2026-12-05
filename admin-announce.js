/* ---------- Announcements (organiser) ---------- */

(function () {
  const box = document.getElementById("an_text");
  const msg = document.getElementById("an_msg");
  const current = document.getElementById("an_current");
  let unsub = null;

  function ref() {
    return eventRef().collection("assets").doc("announcement");
  }

  document.getElementById("an_postBtn").addEventListener("click", async function () {
    const text = box.value.trim();

    if (text === "") {
      msg.textContent = "Please write the announcement first.";
      return;
    }

    msg.textContent = "Posting...";

    try {
            await ref().set({
        text: text,
        text_sw: document.getElementById("an_text_sw").value.trim(),
        at: firebase.firestore.FieldValue.serverTimestamp()
      });
      await eventRef().set({ announcement: text }, { merge: true });
      box.value = "";
            document.getElementById("an_text_sw").value = "";
      msg.textContent = "Posted. Guests with the page open see it now.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  document.getElementById("an_clearBtn").addEventListener("click", async function () {
    try {
      await ref().delete();
      await eventRef().set({ announcement: "" }, { merge: true });
      msg.textContent = "Announcement cleared.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  function watch() {
    if (unsub) {
      unsub();
    }
    unsub = ref().onSnapshot(function (doc) {
      const d = doc.exists ? doc.data() : {};
      current.textContent = d.text ? "Current announcement: " + d.text : "No announcement is showing.";
    });
  }

  const card = document.getElementById("an_postBtn").closest(".card");
  document.getElementById("eventArea").prepend(card);

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      watch();
    }
  });
})();