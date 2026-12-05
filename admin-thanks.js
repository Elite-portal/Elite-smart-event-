/* ---------- Thank you (organiser) ---------- */

(function () {
  const endedSel = document.getElementById("ty_ended");
  const message = document.getElementById("ty_message");
  const msg = document.getElementById("ty_msg");
  const copyMsg = document.getElementById("ty_copyMsg");

  const defaultText = "Thank you for celebrating with us! Your presence made the day unforgettable.";

  async function load() {
    try {
      const doc = await eventRef().get();
      const e = doc.exists ? doc.data() : {};
      endedSel.value = e.ended === "yes" ? "yes" : "";
      message.value = e.thankYouMessage || "";
            document.getElementById("ty_message_sw").value = e.thankYouMessage_sw || "";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  }

  document.getElementById("ty_saveBtn").addEventListener("click", async function () {
    msg.textContent = "Saving...";
    try {
      await eventRef().set({
        ended: endedSel.value,
                thankYouMessage: message.value.trim(),
        thankYouMessage_sw: document.getElementById("ty_message_sw").value.trim()
      }, { merge: true });
      msg.textContent = endedSel.value === "yes"
        ? "Saved. Guests now see the thank-you screen."
        : "Saved. Guests see the normal welcome.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  document.getElementById("ty_copyBtn").addEventListener("click", async function () {
    const text = (message.value.trim() || defaultText) +
      "\n\nSee and save the photos here: " + guestPageLink() +
      "\n(Enter your name and phone number to open it.)";
    try {
      await navigator.clipboard.writeText(text);
      copyMsg.textContent = "Copied. Paste it into WhatsApp or a message.";
    } catch (error) {
      copyMsg.textContent = "Could not copy automatically.";
    }
  });

  const card = document.getElementById("ty_saveBtn").closest(".card");
  document.getElementById("eventArea").prepend(card);

  if (typeof adminTabs !== "undefined" && typeof adminNav !== "undefined" && adminNav.add) {
    adminTabs.thanks = [card];
    adminNav.add({ id: "thanks", label: "Thanks" });
  }

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      load();
    }
  });
})();