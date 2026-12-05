/* ---------- Speakers (organiser) ---------- */

(function () {
  const list = document.getElementById("sp_list");
  const msg = document.getElementById("sp_msg");
  let unsub = null;

  document.getElementById("sp_addBtn").addEventListener("click", async function () {
    const name = document.getElementById("sp_name").value.trim();
    const role = document.getElementById("sp_role").value.trim();
    const bio = document.getElementById("sp_bio").value.trim();
    const file = document.getElementById("sp_photo").files[0];

    if (name === "") {
      msg.textContent = "Please write the speaker's name.";
      return;
    }

    msg.textContent = "Saving...";

    try {
      let photo = "";
      if (file) {
        photo = await resizeImage(file, 300);
        if (photo.length > 150000) {
          msg.textContent = "This photo is too large. Try another one.";
          return;
        }
      }

      await eventRef().collection("speakers").add({
        name: name,
        role: role,
        bio: bio,
                role_sw: document.getElementById("sp_role_sw").value.trim(),
        bio_sw: document.getElementById("sp_bio_sw").value.trim(),
        photo: photo,
        order: Date.now()
      });

      document.getElementById("sp_name").value = "";
      document.getElementById("sp_role").value = "";
      document.getElementById("sp_bio").value = "";
            document.getElementById("sp_role_sw").value = "";
      document.getElementById("sp_bio_sw").value = "";
      document.getElementById("sp_photo").value = "";
      msg.textContent = "Speaker added.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  function watch() {
    if (unsub) {
      unsub();
    }

    unsub = eventRef().collection("speakers").onSnapshot(function (snapshot) {
      const items = [];
      snapshot.forEach(function (doc) {
        items.push({ id: doc.id, data: doc.data() });
      });
      items.sort(function (a, b) {
        return (a.data.order || 0) - (b.data.order || 0);
      });

      list.innerHTML = "";

      if (items.length === 0) {
        list.textContent = "No speakers added yet.";
        return;
      }

      items.forEach(function (it) {
        const s = it.data;
        const row = document.createElement("div");
        row.style.marginBottom = "18px";

        if (s.photo) {
          const img = document.createElement("img");
          img.src = s.photo;
          img.style.cssText = "width:64px;height:64px;border-radius:50%;object-fit:cover";
          row.appendChild(img);
        }

        const p = document.createElement("p");
        p.textContent = s.name + (s.role ? " — " + s.role : "");
        row.appendChild(p);

        const del = document.createElement("button");
        del.textContent = "Delete";
        del.addEventListener("click", async function () {
          if (!confirm("Delete this speaker?")) {
            return;
          }
          try {
            await eventRef().collection("speakers").doc(it.id).delete();
          } catch (error) {
            msg.textContent = "Error: " + error.message;
          }
        });
        row.appendChild(del);

        list.appendChild(row);
      });
    }, function (error) {
      msg.textContent = "Error: " + error.message;
    });
  }

  const card = document.getElementById("sp_addBtn").closest(".card");
  document.getElementById("eventArea").prepend(card);

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      watch();
    }
  });
})();