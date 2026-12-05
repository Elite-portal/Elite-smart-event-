/* ---------- Organiser tabs (final layout) ---------- */

(function () {
  function cardOf(id) {
    const el = document.getElementById(id);
    return el ? el.closest(".card") : null;
  }

  const tabs = {
            dashboard: [cardOf("db_summary"), cardOf("an_postBtn"), cardOf("eventTitle"), cardOf("df_setBtn"), cardOf("cl_closeBtn"), cardOf("logoutBtn")],
    registration: [cardOf("addBtn")],
    guests: [cardOf("guestList"), cardOf("copyWishesBtn")],
        agenda: [cardOf("pg_addBtn"), cardOf("sp_addBtn")],
        qr: [cardOf("ps_createBtn")],
        staff: [cardOf("sf_createBtn")],
        checkin: [cardOf("ci_exportBtn")],
    event: [cardOf("saveEventBtn")],
    gallery: [cardOf("uploadPhotoBtn")],
    design: [cardOf("saveThemeBtn")],
    report: [cardOf("fbs_summary"), cardOf("ty_saveBtn"), cardOf("rp_buildBtn")]
  };

  function apply(name) {
    Object.keys(tabs).forEach(function (key) {
      tabs[key].forEach(function (el) {
        if (el) {
          el.classList.toggle("tab-hidden", key !== name);
        }
      });
    });
  }

  const oldBar = document.querySelector(".navbar");
  if (oldBar) {
    oldBar.remove();
  }

  const nav = createNav([
    { id: "dashboard", label: "Dashboard" },
    { id: "registration", label: "Register" },
    { id: "guests", label: "Guests" },
    { id: "agenda", label: "Agenda" },
        { id: "qr", label: "QR Pass" },
        { id: "staff", label: "Staff" },
        { id: "checkin", label: "Check-in" },
    { id: "event", label: "Event" },
    { id: "gallery", label: "Gallery" },
    { id: "design", label: "Design" },
    { id: "report", label: "Report" },
    { label: "Events", href: "admin.html" }
  ], apply);

  auth.onAuthStateChanged(function (user) {
    if (user && eventId) {
      nav.show();
      nav.select("dashboard");
    } else {
      nav.hide();
    }
  });
})();