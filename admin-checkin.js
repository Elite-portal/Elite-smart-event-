/* ---------- Check-in overview (organiser) ---------- */

(function () {
  const summary = document.getElementById("ci_summary");
  const stats = document.getElementById("ci_stats");
  const list = document.getElementById("ci_list");
  const logBox = document.getElementById("ci_log");
  const msg = document.getElementById("ci_msg");
  const search = document.getElementById("ci_search");
  const filter = document.getElementById("ci_filter");

  let rows = [];
  let passes = {};
  let names = {};
  let unsub = null;
  let eventName = "";

  function dateOf(t) {
    if (t && t.toDate) {
      return t.toDate();
    }
    return t instanceof Date ? t : null;
  }

  function when(t) {
    const d = dateOf(t);
    return d ? d.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  }

  function methodOf(g) {
    if (!g.arrived) {
      return "";
    }
    if (g.arrivedVia === "exception") {
      return "Exception";
    }
    if (g.arrivedVia === "staff") {
      return "Staff confirmed";
    }
    return "Self check-in";
  }

  function whoOf(g) {
    if (!g.arrived) {
      return "";
    }
    if (!g.arrivedBy) {
      return "the guest";
    }
    return names[g.arrivedBy] || "staff";
  }

  function addLine(parent, text, bold) {
    const p = document.createElement("p");
    p.textContent = text;
    if (bold) {
      p.style.fontWeight = "bold";
    }
    parent.appendChild(p);
  }

  function render() {
    const total = rows.length;
    const inRows = rows.filter(function (r) {
      return r.g.arrived;
    });
    const percent = total === 0 ? 0 : Math.round(inRows.length / total * 100);

    summary.textContent = inRows.length + " of " + total + " checked in (" + percent + "%)";

    const byMethod = { "Staff confirmed": 0, "Exception": 0, "Self check-in": 0 };
    const byStaff = {};

    inRows.forEach(function (r) {
      const m = methodOf(r.g);
      byMethod[m] = (byMethod[m] || 0) + 1;
      if (r.g.arrivedBy) {
        const n = whoOf(r.g);
        byStaff[n] = (byStaff[n] || 0) + 1;
      }
    });

    stats.innerHTML = "";
    addLine(stats, "Invited guests: " + total, false);
    addLine(stats, "Checked in: " + inRows.length, false);
    addLine(stats, "Outstanding: " + (total - inRows.length), false);
    addLine(stats, "Confirmed by staff: " + byMethod["Staff confirmed"], false);
    addLine(stats, "Exceptions approved: " + byMethod["Exception"], false);
    addLine(stats, "Self check-in: " + byMethod["Self check-in"], false);

    Object.keys(byStaff).forEach(function (n) {
      addLine(stats, "Checked in by " + n + ": " + byStaff[n], false);
    });

    const q = search.value.trim().toLowerCase();
    const f = filter.value;

    const shown = rows.filter(function (r) {
      const code = passes[r.id] && passes[r.id].code ? String(passes[r.id].code).toLowerCase() : "";
      const okText = q === "" ||
        String(r.g.name).toLowerCase().indexOf(q) !== -1 ||
        String(r.id).indexOf(q) !== -1 ||
        code.indexOf(q) !== -1;

      let okFilter = true;
      if (f === "in") {
        okFilter = !!r.g.arrived;
      } else if (f === "out") {
        okFilter = !r.g.arrived;
      } else if (f === "exception") {
        okFilter = r.g.arrivedVia === "exception";
      }

      return okText && okFilter;
    });

    list.innerHTML = "";

    shown.slice(0, 100).forEach(function (r) {
      const g = r.g;
      const code = passes[r.id] && passes[r.id].code ? passes[r.id].code : "no pass";
      const row = document.createElement("div");
      row.style.marginBottom = "14px";

      addLine(row, g.name + " | " + code + " | " + (g.table || "-") + ", seat " + (Number(g.seat) > 0 ? g.seat : "?"), true);

      if (g.arrived) {
        addLine(row, "Checked in " + when(g.arrivedAt) + " by " + whoOf(g) + " (" + methodOf(g) + ")", false);
        if (g.exceptionNote) {
          addLine(row, "Reason: " + g.exceptionNote, false);
        }
      } else {
        addLine(row, "Not checked in", false);
      }

      list.appendChild(row);
    });

    if (shown.length > 100) {
      addLine(list, "Showing the first 100 of " + shown.length + ". Use the search box to narrow the list.", false);
    } else if (shown.length === 0) {
      addLine(list, "No guests match.", false);
    }
  }

  async function loadSupport() {
    try {
      const results = await Promise.all([
        eventRef().get(),
        eventRef().collection("guestPasses").get(),
        db.collection("staff").get()
      ]);

      eventName = results[0].exists ? (results[0].data().eventName || eventId) : eventId;

      passes = {};
      results[1].forEach(function (d) {
        passes[d.id] = d.data();
      });

      names = {};
      results[2].forEach(function (d) {
        names[d.id] = d.data().name || d.data().email || "staff";
      });
      if (auth.currentUser) {
        names[auth.currentUser.uid] = "Administrator";
      }

      render();
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  }

  function watch() {
    if (unsub) {
      unsub();
    }

    unsub = eventRef().collection("guests").onSnapshot(function (snap) {
      rows = [];
      snap.forEach(function (d) {
        rows.push({ id: d.id, g: d.data() });
      });
      rows.sort(function (a, b) {
        return String(a.g.name).localeCompare(String(b.g.name));
      });
      render();
    }, function (error) {
      msg.textContent = "Error: " + error.message;
    });

    loadSupport();
    loadLog();
  }

  async function loadLog() {
    logBox.innerHTML = "";

    try {
      const snap = await eventRef().collection("checkinLog").orderBy("at", "desc").limit(50).get();

      if (snap.empty) {
        addLine(logBox, "No activity yet.", false);
        return;
      }

      snap.forEach(function (d) {
        const l = d.data();
        const line = when(l.at) + " | " + String(l.result).toUpperCase() +
          (l.name ? " | " + l.name : "") +
          " | " + (l.staffEmail || "") +
          (l.method ? " | " + l.method : "") +
          (l.note ? " | " + l.note : "");
        addLine(logBox, line, false);
      });
    } catch (error) {
      addLine(logBox, "Error: " + error.message, false);
    }
  }

  function csvCell(v) {
    const s = String(v === undefined || v === null ? "" : v);
    return '"' + s.replace(/"/g, '""') + '"';
  }

  document.getElementById("ci_exportBtn").addEventListener("click", function () {
    const head = ["Name", "Phone", "Guest ID", "Category", "Table", "Seat", "RSVP", "Invitation", "Checked in", "Check-in time", "Checked in by", "Method", "Exception reason"];
    const lines = [head];

    rows.forEach(function (r) {
      const g = r.g;
      const p = passes[r.id];
      const d = dateOf(g.arrivedAt);

      lines.push([
        g.name,
        r.id,
        p ? p.code : "",
        g.category || "General",
        g.table || "",
        Number(g.seat) > 0 ? g.seat : "",
        g.rsvp === "yes" ? "Yes" : g.rsvp === "no" ? "No" : "",
        p ? (p.status === "revoked" ? "Cancelled" : "Valid") : "No pass",
        g.arrived ? "Yes" : "No",
        d ? d.toLocaleString() : "",
        whoOf(g),
        methodOf(g),
        g.exceptionNote || ""
      ]);
    });

    const csv = "\ufeff" + lines.map(function (l) {
      return l.map(csvCell).join(",");
    }).join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "attendance-" + String(eventName).replace(/[^A-Za-z0-9]+/g, "-").slice(0, 30) + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();

    msg.textContent = "Attendance report downloaded (" + rows.length + " guests).";
  });

  document.getElementById("ci_logBtn").addEventListener("click", loadLog);
  search.addEventListener("input", render);
  filter.addEventListener("change", render);

  const card = document.getElementById("ci_exportBtn").closest(".card");
  document.getElementById("eventArea").prepend(card);

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      watch();
    }
  });
})();