/* ---------- Guest feedback (organiser) ---------- */

(function () {
  const summary = document.getElementById("fbs_summary");
  const stats = document.getElementById("fbs_stats");
  const comments = document.getElementById("fbs_comments");
  let unsub = null;

  function addLine(parent, text) {
    const p = document.createElement("p");
    p.textContent = text;
    parent.appendChild(p);
  }

  function avg(list, key) {
    const vals = list.map(function (f) {
      return Number(f[key]);
    }).filter(function (n) {
      return !isNaN(n);
    });
    if (vals.length === 0) {
      return "-";
    }
    const sum = vals.reduce(function (a, b) {
      return a + b;
    }, 0);
    return (sum / vals.length).toFixed(1);
  }

  function millis(f) {
    return f.createdAt && f.createdAt.toMillis ? f.createdAt.toMillis() : Date.now();
  }

  function watch() {
    if (unsub) {
      unsub();
    }

    unsub = eventRef().collection("feedback").onSnapshot(function (snap) {
      const list = [];
      snap.forEach(function (doc) {
        list.push(doc.data());
      });

      summary.textContent = list.length + " feedback form(s) received";

      stats.innerHTML = "";
      addLine(stats, "Overall experience: " + avg(list, "overall") + " / 5");
      addLine(stats, "Food and drinks: " + avg(list, "food") + " / 5");
      addLine(stats, "Programme: " + avg(list, "programme") + " / 5");
      addLine(stats, "Venue: " + avg(list, "venue") + " / 5");

      comments.innerHTML = "";
      const withText = list.filter(function (f) {
        return f.comment;
      }).sort(function (a, b) {
        return millis(b) - millis(a);
      }).slice(0, 30);

      if (withText.length === 0) {
        addLine(comments, "No comments yet.");
      }

      withText.forEach(function (f) {
        addLine(comments, "“" + f.comment + "” — " + f.name);
      });
    }, function (error) {
      summary.textContent = "Error: " + error.message;
    });
  }

  const card = summary.closest(".card");
  document.getElementById("eventArea").prepend(card);

  if (typeof adminTabs !== "undefined" && typeof adminNav !== "undefined" && adminNav.add) {
    adminTabs.reviews = [card];
    adminNav.add({ id: "reviews", label: "Reviews" });
  }

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      watch();
    }
  });
})();