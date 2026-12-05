/* ---------- Agenda (organiser) ---------- */

(function () {
  const list = document.getElementById("pg_list");
  const msg = document.getElementById("pg_msg");
  let unsub = null;

  function minutesOf(t) {
    const p = String(t || "").split(":");
    return Number(p[0]) * 60 + Number(p[1] || 0);
  }

  function watch() {
    if (unsub) {
      unsub();
    }

    unsub = eventRef().collection("programme").onSnapshot(function (snapshot) {
      const items = [];
      snapshot.forEach(function (doc) {
        items.push({ id: doc.id, data: doc.data() });
      });

      items.sort(function (a, b) {
        return minutesOf(a.data.time) - minutesOf(b.data.time);
      });

      list.innerHTML = "";

      if (items.length === 0) {
        list.textContent = "No agenda items yet.";
        return;
      }

      items.forEach(function (it) {
        const d = it.data;
        const row = document.createElement("div");
        row.style.marginBottom = "14px";

        const p = document.createElement("p");
        p.textContent = d.time + " — " + d.title + (d.speaker ? " (" + d.speaker + ")" : "");
        row.appendChild(p);

        const del = document.createElement("button");
        del.textContent = "Delete";
        del.addEventListener("click", async function () {
          if (!confirm("Delete this agenda item?")) {
            return;
          }
          try {
            await eventRef().collection("programme").doc(it.id).delete();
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

  document.getElementById("pg_addBtn").addEventListener("click", async function () {
    const time = document.getElementById("pg_time").value;
    const title = document.getElementById("pg_title").value.trim();
    const speaker = document.getElementById("pg_speaker").value.trim();
          document.getElementById("pg_title_sw").value = "";

    if (time === "" || title === "") {
      msg.textContent = "Please choose a time and write the activity.";
      return;
    }

    msg.textContent = "Saving...";

    try {
            await eventRef().collection("programme").add({
        time: time,
        title: title,
        title_sw: document.getElementById("pg_title_sw").value.trim(),
        speaker: speaker
      });
      document.getElementById("pg_title").value = "";
      document.getElementById("pg_speaker").value = "";
      msg.textContent = "Added to the agenda.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  const card = document.getElementById("pg_addBtn").closest(".card");
    document.getElementById("eventArea").prepend(card);
  if (typeof adminTabs !== "undefined" && typeof adminNav !== "undefined" && adminNav.add) {
    adminTabs.programme = [card];
    adminNav.add({ id: "programme", label: "Agenda" });
  }

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      watch();
    }
  });
})();