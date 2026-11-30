/* ---------- Live dashboard (organiser) ---------- */

(function () {
  const summary = document.getElementById("db_summary");
  const stats = document.getElementById("db_stats");
  const nowEl = document.getElementById("db_now");
  const nextEl = document.getElementById("db_next");
  const recent = document.getElementById("db_recent");
  const missing = document.getElementById("db_missing");

  let guests = [];
  let items = [];
  let requests = [];
  let unsubs = [];
  let timer = null;

  function minutesOf(t) {
    const p = String(t || "").split(":");
    return Number(p[0]) * 60 + Number(p[1] || 0);
  }

  function addLine(parent, text) {
    const p = document.createElement("p");
    p.textContent = text;
    parent.appendChild(p);
  }

  function arrivedMillis(g) {
    return g.arrivedAt && g.arrivedAt.toMillis ? g.arrivedAt.toMillis() : Date.now();
  }

  function render() {
    const total = guests.length;
    const arrivedGuests = guests.filter(function (g) {
      return g.arrived;
    });
    const arrived = arrivedGuests.length;
    const percent = total === 0 ? 0 : Math.round(arrived / total * 100);

    summary.textContent = arrived + " of " + total + " arrived (" + percent + "%)";

    stats.innerHTML = "";
    addLine(stats, "Invited guests: " + total);
    addLine(stats, "Checked in: " + arrived);
    addLine(stats, "Not yet arrived: " + (total - arrived));

    const vips = guests.filter(function (g) {
      return g.category === "VIP" || g.category === "VVIP";
    });
    const vipsIn = vips.filter(function (g) {
      return g.arrived;
    }).length;
    addLine(stats, "VIP / VVIP arrived: " + vipsIn + " of " + vips.length);

    const open = requests.filter(function (r) {
      return r.status !== "resolved";
    }).length;
        const rsvpYes = guests.filter(function (g) {
      return g.rsvp === "yes";
    }).length;
    const rsvpNo = guests.filter(function (g) {
      return g.rsvp === "no";
    }).length;
    addLine(stats, "RSVP: " + rsvpYes + " yes, " + rsvpNo + " no, " + (total - rsvpYes - rsvpNo) + " no reply");
    addLine(stats, "Open guest requests: " + open);

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let current = -1;
    items.forEach(function (it, i) {
      if (minutesOf(it.time) <= nowMin) {
        current = i;
      }
    });

    if (items.length === 0) {
      nowEl.textContent = "No agenda items added yet.";
      nextEl.textContent = "";
    } else {
      if (current >= 0) {
        const c = items[current];
        nowEl.textContent = c.time + " — " + c.title + (c.speaker ? " (" + c.speaker + ")" : "");
      } else {
        nowEl.textContent = "Nothing has started yet.";
      }
      const next = items[current + 1];
      nextEl.textContent = next ? next.time + " — " + next.title : "No more items today.";
    }

    recent.innerHTML = "";
    const latest = arrivedGuests.slice().sort(function (a, b) {
      return arrivedMillis(b) - arrivedMillis(a);
    }).slice(0, 8);

    if (latest.length === 0) {
      addLine(recent, "No check-ins yet.");
    }

    latest.forEach(function (g) {
      let when = "just now";
      if (g.arrivedAt && g.arrivedAt.toDate) {
        when = g.arrivedAt.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
      addLine(recent, when + " — " + g.name + " (" + g.table + ")");
    });

    missing.innerHTML = "";
    const waiting = guests.filter(function (g) {
      return !g.arrived;
    }).sort(function (a, b) {
      return String(a.name).localeCompare(String(b.name));
    });

    if (waiting.length === 0) {
      addLine(missing, total === 0 ? "No guests yet." : "Everyone has arrived.");
    }

    waiting.slice(0, 30).forEach(function (g) {
      const tag = g.category && g.category !== "General" ? " [" + g.category + "]" : "";
      addLine(missing, g.name + " — " + g.table + ", seat " + g.seat + tag);
    });

    if (waiting.length > 30) {
      addLine(missing, "+ " + (waiting.length - 30) + " more (see the Guests tab)");
    }
  }

  function stop() {
    unsubs.forEach(function (u) {
      u();
    });
    unsubs = [];
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function start() {
    stop();

    unsubs.push(eventRef().collection("guests").onSnapshot(function (snap) {
      guests = [];
      snap.forEach(function (doc) {
        guests.push(doc.data());
      });
      render();
    }, function (error) {
      summary.textContent = "Error: " + error.message;
    }));

    unsubs.push(eventRef().collection("programme").onSnapshot(function (snap) {
      items = [];
      snap.forEach(function (doc) {
        items.push(doc.data());
      });
      items.sort(function (a, b) {
        return minutesOf(a.time) - minutesOf(b.time);
      });
      render();
    }));

    unsubs.push(eventRef().collection("requests").onSnapshot(function (snap) {
      requests = [];
      snap.forEach(function (doc) {
        requests.push(doc.data());
      });
      render();
    }));

    timer = setInterval(render, 60000);
  }

  const card = summary.closest(".card");
    document.getElementById("eventArea").prepend(card);
  const canAdd = typeof adminTabs !== "undefined" && typeof adminNav !== "undefined" && adminNav.add;
  if (canAdd) {
    adminTabs.dashboard = [card];
    adminNav.add({ id: "dashboard", label: "Live" });
  }

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      start();
      if (canAdd) {
        adminNav.select("dashboard");
      }
    } else {
      stop();
    }
  });
})();