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

  items.forEach(function (item) {
    const b = document.createElement("button");
    b.textContent = item.label;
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
    bar.appendChild(b);
  });

  document.body.appendChild(bar);

  return {
    select: select,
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