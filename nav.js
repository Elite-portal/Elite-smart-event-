const NAV_ICONS = {
  seat: "🪑",
  news: "📢",
  menu: "🍽️",
  programme: "🗓️",
  event: "📍",
  photos: "📷",
  wishes: "💌",
  help: "🛎️",
  feedback: "⭐",
  home: "🏠",
  guests: "👥",
  design: "🎨",
  dashboard: "📊",
  reviews: "⭐",
  thanks: "🎉",
  report: "📄",
    events: "📁",
  registration: "📝",
  agenda: "🗓️",
    gallery: "📷",
    qr: "🎫",
    staff: "🛡️",
  checkin: "✅"
};

function createNav(items, onSelect) {
  const bar = document.createElement("div");
  bar.className = "navbar";
  bar.style.display = "none";
  const buttons = {};

  function select(id) {
    Object.keys(buttons).forEach(function (key) {
      buttons[key].classList.toggle("active", key === id);
    });
    onSelect(id);
    window.scrollTo(0, 0);
  }

  function addItem(item, beforeEnd) {
    const b = document.createElement("button");

    const icon = document.createElement("span");
    icon.className = "ico";
    icon.textContent = NAV_ICONS[item.id || String(item.label).toLowerCase()] || "•";
    b.appendChild(icon);

    const label = document.createElement("span");
    label.textContent = item.label;
    b.appendChild(label);

    b.addEventListener("click", function () {
      if (item.href) {
        window.location.href = item.href;
      } else {
        select(item.id);
      }
    });

    if (!item.href) {
      buttons[item.id] = b;
    }

    if (beforeEnd && bar.lastChild) {
      bar.insertBefore(b, bar.lastChild);
    } else {
      bar.appendChild(b);
    }
  }

  items.forEach(function (item) {
    addItem(item, false);
  });

  document.body.appendChild(bar);

  return {
    select: select,
    add: function (item) {
      addItem(item, true);
    },
    show: function () {
      bar.style.display = "flex";
      document.body.classList.add("has-nav");
    },
    hide: function () {
      bar.style.display = "none";
      document.body.classList.remove("has-nav");
    }
  };
}