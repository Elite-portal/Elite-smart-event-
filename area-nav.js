/* ---------- Guest navigation: five areas ---------- */

const GUEST_AREAS = [
  { id: "welcome", icon: "🏠", label: "Welcome", subs: [["welcome", "Welcome"]] },
  { id: "celebration", icon: "🎉", label: "Celebration", subs: [["event", "Event"], ["programme", "Agenda"], ["menu", "Menu"]] },
  { id: "info", icon: "ℹ️", label: "Guest Info", subs: [["news", "News"], ["help", "Help"]] },
  { id: "access", icon: "🎫", label: "My Access", subs: [["access", "Seating"]] },
  { id: "memories", icon: "📷", label: "Memories", subs: [["photos", "Photos"], ["wishes", "Wishes"], ["feedback", "Rate us"]] }
];

function createAreaNav(onSelect) {
  const bar = document.createElement("div");
  bar.className = "bottombar";
  bar.style.display = "none";

  const sub = document.createElement("div");
  sub.id = "subNav";
  sub.className = "subbar";
  sub.style.display = "none";

  const topSub = document.getElementById("topSub");
  if (topSub) {
    topSub.insertAdjacentElement("afterend", sub);
  } else {
    document.body.prepend(sub);
  }

  const areaButtons = {};
  const lastSub = {};

  function paintAreas(areaId) {
    Object.keys(areaButtons).forEach(function (id) {
      areaButtons[id].classList.toggle("active", id === areaId);
    });
  }

  function renderSubs(area, key) {
    sub.innerHTML = "";

    if (area.subs.length < 2) {
      sub.style.display = "none";
      return;
    }

    sub.style.display = "flex";
    area.subs.forEach(function (s) {
      const b = document.createElement("button");
      b.className = "subtab" + (s[0] === key ? " active" : "");
      b.textContent = s[1];
      b.addEventListener("click", function () {
        go(area, s[0]);
      });
      sub.appendChild(b);
    });
  }

  function go(area, key) {
    lastSub[area.id] = key;
    paintAreas(area.id);
    renderSubs(area, key);
    onSelect(key);
    window.scrollTo(0, 0);
  }

  GUEST_AREAS.forEach(function (area) {
    const b = document.createElement("button");
    b.dataset.area = area.id;

    const icon = document.createElement("span");
    icon.className = "ico";
    icon.textContent = area.icon;
    b.appendChild(icon);

    const label = document.createElement("span");
    label.textContent = area.label;
    b.appendChild(label);

    b.addEventListener("click", function () {
      go(area, lastSub[area.id] || area.subs[0][0]);
    });

    areaButtons[area.id] = b;
    bar.appendChild(b);
  });

  document.body.appendChild(bar);

  function select(id) {
    const key = id === "seat" ? "welcome" : id;
    const area = GUEST_AREAS.find(function (a) {
      return a.subs.some(function (s) {
        return s[0] === key;
      });
    }) || GUEST_AREAS[0];
    go(area, key);
  }

  return {
    select: select,
    show: function () {
      bar.style.display = "flex";
      document.body.classList.add("has-bottom");
    },
    hide: function () {
      bar.style.display = "none";
      sub.style.display = "none";
      document.body.classList.remove("has-bottom");
    }
  };
}