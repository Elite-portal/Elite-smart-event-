/* ---------- Language engine (English / Kiswahili) ---------- */

const I18N = { lang: "en", mode: "both", texts: {}, patterns: [] };
const i18nRecords = new WeakMap();
const i18nAttrs = ["placeholder", "title"];

function tr(en) {
  if (I18N.lang !== "sw") {
    return en;
  }

  const key = en.trim();
  if (key === "") {
    return en;
  }

  if (Object.prototype.hasOwnProperty.call(I18N.texts, key)) {
    const direct = I18N.texts[key];
    return en.replace(key, function () {
      return direct;
    });
  }

  for (let i = 0; i < I18N.patterns.length; i++) {
    const p = I18N.patterns[i];
    if (p[0].test(key)) {
      const done = key.replace(p[0], p[1]);
      return en.replace(key, function () {
        return done;
      });
    }
  }

  return en;
}

function translateAttr(el, name) {
  if (!el.hasAttribute(name)) {
    return;
  }

  el.__i18n = el.__i18n || {};
  const rec = el.__i18n[name];
  const current = el.getAttribute(name);
  const en = rec && current === rec.shown ? rec.en : current;
  const shown = tr(en);

  el.__i18n[name] = { en: en, shown: shown };
  if (current !== shown) {
    el.setAttribute(name, shown);
  }
}

function translateNode(node) {
  if (node.nodeType === 3) {
    const rec = i18nRecords.get(node);
    const en = rec && node.nodeValue === rec.shown ? rec.en : node.nodeValue;
    const shown = tr(en);

    i18nRecords.set(node, { en: en, shown: shown });
    if (node.nodeValue !== shown) {
      node.nodeValue = shown;
    }
    return;
  }

  if (node.nodeType === 1) {
    const tag = node.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA") {
      i18nAttrs.forEach(function (a) {
        translateAttr(node, a);
      });
      return;
    }

    i18nAttrs.forEach(function (a) {
      translateAttr(node, a);
    });

    node.childNodes.forEach(translateNode);
  }
}

const i18nObserver = new MutationObserver(function (mutations) {
  mutations.forEach(function (m) {
    if (m.type === "characterData") {
      translateNode(m.target);
    } else {
      m.addedNodes.forEach(translateNode);
    }
  });
});

i18nObserver.observe(document.body, { childList: true, subtree: true, characterData: true });

function savedLanguage() {
  try {
    const v = localStorage.getItem("elite-lang");
    return v === "sw" || v === "en" ? v : "";
  } catch (e) {
    return "";
  }
}

function paintSwitcher() {
  const box = document.getElementById("langSwitch");
  if (!box) {
    return;
  }
  Array.from(box.children).forEach(function (b) {
    const on = b.dataset.lang === I18N.lang;
    b.style.backgroundColor = on ? "var(--accent)" : "transparent";
    b.style.color = on ? "var(--button-text)" : "var(--accent)";
  });
}

function setLanguage(lang, save) {
  I18N.lang = lang === "sw" ? "sw" : "en";
  document.documentElement.lang = I18N.lang;

  if (save) {
    try {
      localStorage.setItem("elite-lang", I18N.lang);
    } catch (e) {
      // storage not available
    }
  }

  translateNode(document.body);
    if (typeof refreshContent === "function") {
    refreshContent();
    }
  paintSwitcher();
}

function buildSwitcher() {
  const box = document.createElement("div");
  box.id = "langSwitch";
  box.style.cssText = "position:absolute;top:10px;right:12px;display:none;gap:6px;z-index:25";

  [["en", "🇬🇧 English"], ["sw", "🇹🇿 Kiswahili"]].forEach(function (l) {
    const b = document.createElement("button");
    b.textContent = l[1];
    b.dataset.lang = l[0];
    b.style.cssText = "width:auto;padding:6px 10px;font-size:12px;border-radius:999px;border:1px solid var(--accent);font-weight:bold";
    b.addEventListener("click", function () {
      setLanguage(l[0], true);
    });
    box.appendChild(b);
  });

  document.body.appendChild(box);
}

function applyLanguageSettings(e) {
  const mode = e.languageMode === "en" || e.languageMode === "sw" ? e.languageMode : "both";
  I18N.mode = mode;

  let lang;
  if (mode === "en") {
    lang = "en";
  } else if (mode === "sw") {
    lang = "sw";
  } else {
    lang = savedLanguage() || (e.defaultLang === "sw" ? "sw" : "en");
  }

  setLanguage(lang, false);

  const box = document.getElementById("langSwitch");
  if (box) {
    box.style.display = mode === "both" ? "flex" : "none";
  }
}

buildSwitcher();

window.addEventListener("load", function () {
  const saved = savedLanguage();
  if (saved) {
    setLanguage(saved, false);
  } else {
    translateNode(document.body);
  }
});