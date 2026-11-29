/* ---------- Performance report (organiser) ---------- */

(function () {
  const out = document.getElementById("rp_out");
  const msg = document.getElementById("rp_msg");
  let report = null;

  function pct(a, b) {
    return b === 0 ? "0%" : Math.round(a / b * 100) + "%";
  }

  function avg(list, key) {
    const vals = list.map(function (f) {
      return Number(f[key]);
    }).filter(function (n) {
      return !isNaN(n);
    });
    if (vals.length === 0) {
      return "no data";
    }
    const sum = vals.reduce(function (a, b) {
      return a + b;
    }, 0);
    return (sum / vals.length).toFixed(1) + " / 5";
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  async function countOf(q) {
    try {
      if (typeof q.count === "function") {
        const s = await q.count().get();
        return s.data().count;
      }
    } catch (error) {
      // not available
    }
    return null;
  }

  function timeText(d) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  async function build() {
    const ref = eventRef();
    const results = await Promise.all([
      ref.get(),
      ref.collection("guests").get(),
      ref.collection("feedback").get(),
      ref.collection("requests").get(),
      ref.collection("programme").get(),
      countOf(ref.collection("wishes")),
      countOf(ref.collection("guestPhotos").where("status", "==", "approved")),
      countOf(ref.collection("guestPhotos").where("status", "==", "pending"))
    ]);

    const e = results[0].exists ? results[0].data() : {};
    const guests = [];
    results[1].forEach(function (d) {
      guests.push(d.data());
    });
    const fb = [];
    results[2].forEach(function (d) {
      fb.push(d.data());
    });
    const reqs = [];
    results[3].forEach(function (d) {
      reqs.push(d.data());
    });
    const agenda = [];
    results[4].forEach(function (d) {
      agenda.push(d.data());
    });
    agenda.sort(function (a, b) {
      return String(a.time).localeCompare(String(b.time));
    });
    const wishes = results[5];
    const photosApproved = results[6];
    const photosPending = results[7];

    const total = guests.length;
    const arrived = guests.filter(function (g) {
      return g.arrived;
    });
    const confirmed = guests.filter(function (g) {
      return g.rsvp === "yes";
    });
    const declined = guests.filter(function (g) {
      return g.rsvp === "no";
    });
    const confirmedCame = confirmed.filter(function (g) {
      return g.arrived;
    }).length;
    const vips = guests.filter(function (g) {
      return g.category === "VIP" || g.category === "VVIP";
    });
    const vipsIn = vips.filter(function (g) {
      return g.arrived;
    }).length;

    const tables = {};
    const cats = {};
    guests.forEach(function (g) {
      const t = String(g.table);
      if (!tables[t]) {
        tables[t] = 0;
      }
      if (g.arrived) {
        tables[t]++;
      }

      const c = g.category || "General";
      if (!cats[c]) {
        cats[c] = { total: 0, arrived: 0 };
      }
      cats[c].total++;
      if (g.arrived) {
        cats[c].arrived++;
      }
    });
    const tableNames = Object.keys(tables);
    const tablesUsed = tableNames.filter(function (t) {
      return tables[t] > 0;
    }).length;

    const times = [];
    const hours = {};
    arrived.forEach(function (g) {
      if (g.arrivedAt && g.arrivedAt.toDate) {
        const d = g.arrivedAt.toDate();
        times.push(d);
        const h = d.getHours();
        hours[h] = (hours[h] || 0) + 1;
      }
    });
    times.sort(function (a, b) {
      return a - b;
    });
    let peak = "no data";
    let peakCount = 0;
    Object.keys(hours).forEach(function (h) {
      if (hours[h] > peakCount) {
        peakCount = hours[h];
        peak = h + ":00 to " + (Number(h) + 1) + ":00 (" + hours[h] + " guests)";
      }
    });

    const resolved = reqs.filter(function (r) {
      return r.status === "resolved";
    }).length;

    const sections = [];

    sections.push({
      title: "Attendance",
      rows: [
        ["Total invited guests", String(total)],
        ["Confirmed guests (RSVP yes)", String(confirmed.length)],
        ["Declined (RSVP no)", String(declined.length)],
        ["No response", String(total - confirmed.length - declined.length)],
        ["Actual attendance", String(arrived.length)],
        ["Attendance percentage", pct(arrived.length, total)],
        ["Confirmed guests who attended", confirmedCame + " of " + confirmed.length + " (" + pct(confirmedCame, confirmed.length) + ")"]
      ]
    });

    const catRows = [["VIP / VVIP guests received", vipsIn + " of " + vips.length + " (" + pct(vipsIn, vips.length) + ")"]];
    Object.keys(cats).forEach(function (c) {
      catRows.push([c, cats[c].arrived + " of " + cats[c].total + " (" + pct(cats[c].arrived, cats[c].total) + ")"]);
    });
    sections.push({ title: "Guest categories", rows: catRows });

    sections.push({
      title: "Seating utilization",
      rows: [
        ["Seats assigned", String(total)],
        ["Seats occupied", arrived.length + " (" + pct(arrived.length, total) + ")"],
        ["Tables in use", tablesUsed + " of " + tableNames.length]
      ]
    });

    sections.push({
      title: "Arrival timeline",
      rows: [
        ["First arrival", times.length ? timeText(times[0]) : "no data"],
        ["Last arrival", times.length ? timeText(times[times.length - 1]) : "no data"],
        ["Busiest arrival hour", peak]
      ]
    });

    sections.push({
      title: "Guest feedback",
      rows: [
        ["Feedback forms received", fb.length + " (" + pct(fb.length, arrived.length) + " of guests who attended)"],
        ["Overall experience", avg(fb, "overall")],
        ["Food and drinks", avg(fb, "food")],
        ["Programme", avg(fb, "programme")],
        ["Venue", avg(fb, "venue")]
      ]
    });

    sections.push({
      title: "Service and engagement",
      rows: [
        ["Guest requests received", String(reqs.length)],
        ["Requests resolved", resolved + " (" + pct(resolved, reqs.length) + ")"],
        ["Wishes received", wishes === null ? "n/a" : String(wishes)],
        ["Guest photos shared (approved)", photosApproved === null ? "n/a" : String(photosApproved)],
        ["Guest photos awaiting approval", photosPending === null ? "n/a" : String(photosPending)]
      ]
    });

    if (agenda.length) {
      sections.push({
        title: "Programme",
        rows: agenda.map(function (a) {
          return [a.time, a.title + (a.speaker ? " (" + a.speaker + ")" : "")];
        })
      });
    }

    const comments = fb.filter(function (f) {
      return f.comment;
    }).slice(0, 15).map(function (f) {
      return f.comment + " — " + f.name;
    });

    return {
      title: "Event Performance Report",
      meta: [
        e.eventName || eventId,
        "Date: " + (e.date || "not set"),
        "Venue: " + (e.venue || "not set"),
        "Generated: " + new Date().toLocaleString()
      ],
      sections: sections,
      comments: comments
    };
  }

  function addP(parent, text, bold) {
    const p = document.createElement("p");
    p.textContent = text;
    if (bold) {
      p.style.fontWeight = "bold";
    }
    parent.appendChild(p);
  }

  function show(r) {
    out.innerHTML = "";
    addP(out, r.title, true);
    r.meta.forEach(function (m) {
      addP(out, m, false);
    });
    r.sections.forEach(function (s) {
      const h = document.createElement("h3");
      h.textContent = s.title;
      out.appendChild(h);
      s.rows.forEach(function (row) {
        addP(out, row[0] + ": " + row[1], false);
      });
    });
    if (r.comments.length) {
      const h = document.createElement("h3");
      h.textContent = "Guest comments";
      out.appendChild(h);
      r.comments.forEach(function (c) {
        addP(out, "“" + c + "”", false);
      });
    }
  }

  function toText(r) {
    let t = r.title.toUpperCase() + "\n" + r.meta.join("\n") + "\n";
    r.sections.forEach(function (s) {
      t += "\n" + s.title.toUpperCase() + "\n";
      s.rows.forEach(function (row) {
        t += "- " + row[0] + ": " + row[1] + "\n";
      });
    });
    if (r.comments.length) {
      t += "\nGUEST COMMENTS\n";
      r.comments.forEach(function (c) {
        t += "- " + c + "\n";
      });
    }
    return t;
  }

  function toHtml(r) {
    let h = "<!DOCTYPE html><html><head><meta charset='UTF-8'><title>" + esc(r.title) + "</title>";
    h += "<style>body{font-family:Georgia,serif;color:#222;margin:32px;}h1{border-bottom:3px solid #b8903f;padding-bottom:8px;}";
    h += "h2{color:#8a6a24;margin-top:28px;}table{width:100%;border-collapse:collapse;}td{padding:8px;border-bottom:1px solid #ddd;}";
    h += "td:last-child{text-align:right;font-weight:bold;}.meta{color:#555;}.quote{margin:6px 0;font-style:italic;}</style></head><body>";
    h += "<h1>" + esc(r.title) + "</h1>";
    h += "<p class='meta'>" + r.meta.map(esc).join("<br>") + "</p>";
    r.sections.forEach(function (s) {
      h += "<h2>" + esc(s.title) + "</h2><table>";
      s.rows.forEach(function (row) {
        h += "<tr><td>" + esc(row[0]) + "</td><td>" + esc(row[1]) + "</td></tr>";
      });
      h += "</table>";
    });
    if (r.comments.length) {
      h += "<h2>Guest comments</h2>";
      r.comments.forEach(function (c) {
        h += "<p class='quote'>“" + esc(c) + "”</p>";
      });
    }
    h += "<p class='meta' style='margin-top:30px'>Prepared with ELITE Smart Event Management</p></body></html>";
    return h;
  }

  document.getElementById("rp_buildBtn").addEventListener("click", async function () {
    msg.textContent = "Building the report...";
    try {
      report = await build();
      show(report);
      msg.textContent = "Report ready.";
    } catch (error) {
      msg.textContent = "Error: " + error.message;
    }
  });

  document.getElementById("rp_copyBtn").addEventListener("click", async function () {
    if (!report) {
      msg.textContent = "Generate the report first.";
      return;
    }
    try {
      await navigator.clipboard.writeText(toText(report));
      msg.textContent = "Copied. Paste it into WhatsApp, an email or a document.";
    } catch (error) {
      msg.textContent = "Could not copy automatically.";
    }
  });

  document.getElementById("rp_printBtn").addEventListener("click", function () {
    if (!report) {
      msg.textContent = "Generate the report first.";
      return;
    }
    const w = window.open("", "_blank");
    if (!w) {
      msg.textContent = "Please allow pop-ups, then try again.";
      return;
    }
    w.document.write(toHtml(report));
    w.document.close();
    setTimeout(function () {
      w.print();
    }, 500);
  });

  const card = document.getElementById("rp_buildBtn").closest(".card");
  document.getElementById("eventArea").prepend(card);

  if (typeof adminTabs !== "undefined" && typeof adminNav !== "undefined" && adminNav.add) {
    adminTabs.report = [card];
    adminNav.add({ id: "report", label: "Report" });
  }
})();