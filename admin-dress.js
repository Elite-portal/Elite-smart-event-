/* ---------- Dress code photo ---------- */

(function () {
  const input = document.getElementById("dressPhotoInput");
  const preview = document.getElementById("dressPreview");
  const msg = document.getElementById("dressPhotoMsg");

  function ref() {
    return eventRef().collection("assets").doc("dress");
  }

  async function loadDress() {
    try {
      const doc = await ref().get();
      if (doc.exists && doc.data().image) {
        preview.src = doc.data().image;
        preview.style.display = "block";
      } else {
        preview.style.display = "none";
      }
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  }

  document.getElementById("saveDressPhotoBtn").addEventListener("click", async function () {
    const file = input.files[0];

    if (!file) {
      msg.textContent = "Please choose a photo first.";
      return;
    }

    msg.textContent = "Saving...";

    try {
      const dataUrl = await resizeImage(file, 900);
      if (dataUrl.length > 800000) {
        msg.textContent = "This photo is too large. Try another one.";
        return;
      }
      await ref().set({ image: dataUrl });
      msg.textContent = "Dress code photo saved.";
      input.value = "";
      loadDress();
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  document.getElementById("removeDressPhotoBtn").addEventListener("click", async function () {
    try {
      await ref().delete();
      msg.textContent = "Dress code photo removed.";
      loadDress();
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      loadDress();
    }
  });
})();