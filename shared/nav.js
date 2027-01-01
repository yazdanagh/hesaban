/* Shared Hesaban topic list, top nav renderer, and language sync. */
(function () {
  "use strict";

  var LANG_KEY = "probLang";
  var TOPICS = [
    {
      id: "distributions",
      path: "distributions/index.html",
      match: "/distributions",
      en: "Probability Distributions",
      fa: "توزیع‌های احتمال"
    },
    {
      id: "exponents-logarithms",
      path: "exponents-logarithms/index.html",
      match: "/exponents-logarithms",
      en: "Exponents & Logarithms",
      fa: "توان و لگاریتم"
    },
    {
      id: "number-theory",
      path: "number-theory/index.html",
      match: "/number-theory",
      en: "Number Theory",
      fa: "نظریه اعداد"
    },
    {
      id: "rsa",
      path: "rsa/index.html",
      match: "/rsa",
      en: "RSA Cryptography",
      fa: "رمزنگاری RSA"
    },
    {
      id: "principles",
      path: "principles/index.html",
      match: "/principles",
      en: "Principles",
      fa: "اصول"
    },
    {
      id: "contributors",
      path: "contributors/index.html",
      match: "/contributors",
      en: "Contributors",
      fa: "مشارکت‌کنندگان"
    }
  ];

  var BRAND = { en: "Hesaban", fa: "حسابان" };

  function navScript() {
    return document.currentScript || document.querySelector('script[src*="nav.js"]');
  }

  function rootPrefix() {
    var script = navScript();
    var raw = (script && script.getAttribute("data-root")) || ".";
    raw = String(raw).replace(/\/+$/, "");
    return raw || ".";
  }

  function joinRoot(rel) {
    var root = rootPrefix();
    var clean = String(rel || "").replace(/^\.\//, "");
    if (!clean) return root === "." ? "./index.html" : root + "/index.html";
    return (root === "." ? "./" : root + "/") + clean;
  }

  function readStoredLang() {
    try {
      var stored = localStorage.getItem(LANG_KEY);
      if (stored === "fa" || stored === "en") return stored;
    } catch (e) {}
    return null;
  }

  function writeStoredLang(lang) {
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
  }

  function queryLang() {
    try {
      var q = new URLSearchParams(location.search).get("lang");
      if (q === "fa" || q === "en") return q;
    } catch (e) {}
    return null;
  }

  function resolveLang(explicit) {
    if (explicit === "fa" || explicit === "en") return explicit;
    var fromQuery = queryLang();
    if (fromQuery) return fromQuery;
    var stored = readStoredLang();
    if (stored) return stored;
    var htmlLang = document.documentElement.getAttribute("lang");
    if (htmlLang === "fa" || htmlLang === "en") return htmlLang;
    return "en";
  }

  function withLang(href, lang) {
    try {
      var hash = "";
      var relative = href;
      if (href.indexOf("://") === -1) {
        var parts = href.split("#");
        relative = parts[0].split("?")[0];
        hash = parts[1] ? "#" + parts[1] : "";
        return relative + "?lang=" + encodeURIComponent(lang) + hash;
      }
      var url = new URL(href, location.href);
      url.searchParams.set("lang", lang);
      return url.pathname + url.search + url.hash;
    } catch (e) {
      return href + (href.indexOf("?") === -1 ? "?" : "&") + "lang=" + encodeURIComponent(lang);
    }
  }

  function currentTopicId() {
    var path = "";
    try { path = decodeURIComponent(location.pathname || ""); } catch (e) { path = location.pathname || ""; }
    path = path.replace(/\\/g, "/");
    for (var i = 0; i < TOPICS.length; i++) {
      if (path.indexOf(TOPICS[i].match) !== -1) return TOPICS[i].id;
    }
    return null;
  }

  function applyDocumentLang(lang) {
    var root = document.documentElement;
    var dir = lang === "fa" ? "rtl" : "ltr";
    if (root.lang !== lang) root.lang = lang;
    if (root.dir !== dir) root.dir = dir;
  }

  function brandLabel() {
    return document.querySelector(".hesaban-nav-brand-label");
  }

  function navMatchesLang(lang) {
    var label = brandLabel();
    return !!(label && label.textContent === (lang === "fa" ? BRAND.fa : BRAND.en));
  }

  function mark() {
    return (
      '<span class="hesaban-nav-mark" aria-hidden="true">' +
      '<svg viewBox="0 0 64 64" width="14" height="14">' +
      '<rect width="64" height="64" rx="14" fill="#123663"/>' +
      '<path d="M7 49C21 49 20 14 32 14s11 35 25 35" fill="none" stroke="#f5b82e" stroke-width="7" stroke-linecap="round"/>' +
      "</svg></span>"
    );
  }

  function render(lang) {
    lang = resolveLang(lang);
    applyDocumentLang(lang);
    if (queryLang()) writeStoredLang(lang);
    if (navMatchesLang(lang) && document.getElementById("hesaban-nav")) return;

    var host = document.getElementById("hesaban-nav");
    if (!host) {
      host = document.createElement("nav");
      host.id = "hesaban-nav";
      if (document.body.firstChild) document.body.insertBefore(host, document.body.firstChild);
      else document.body.appendChild(host);
    }

    host.className = "hesaban-nav";
    host.setAttribute("aria-label", lang === "fa" ? "موضوع‌های حسابان" : "Hesaban topics");
    document.body.classList.add("has-hesaban-nav");

    var active = currentTopicId();
    var tabs = TOPICS.map(function (topic) {
      var href = withLang(joinRoot(topic.path), lang);
      var current = topic.id === active ? ' aria-current="page"' : "";
      return (
        '<a class="hesaban-nav-tab" data-topic="' + topic.id + '" href="' + href + '"' + current + ">" +
        (lang === "fa" ? topic.fa : topic.en) +
        "</a>"
      );
    }).join("");

    host.innerHTML =
      '<div class="hesaban-nav-inner">' +
      '<a class="hesaban-nav-brand" href="' + withLang(joinRoot("index.html"), lang) + '">' +
      mark() +
      '<span class="hesaban-nav-brand-label">' + (lang === "fa" ? BRAND.fa : BRAND.en) + "</span>" +
      "</a>" +
      '<div class="hesaban-nav-tabs">' + tabs + "</div>" +
      "</div>";
  }

  function refresh(lang) {
    lang = resolveLang(lang);
    if (navMatchesLang(lang)) {
      applyDocumentLang(lang);
      return;
    }
    render(lang);
  }

  window.HesabanNav = {
    topics: TOPICS,
    langKey: LANG_KEY,
    resolveLang: resolveLang,
    refresh: refresh,
    withLang: withLang,
    joinRoot: joinRoot
  };

  var initial = resolveLang();
  applyDocumentLang(initial);
  if (queryLang()) writeStoredLang(initial);

  function mount() {
    render(resolveLang());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }

  window.addEventListener("hesaban:lang", function (event) {
    var next = event && event.detail && event.detail.lang;
    refresh(next);
  });

  if (window.MutationObserver) {
    var observer = new MutationObserver(function () {
      var htmlLang = document.documentElement.getAttribute("lang");
      if (htmlLang === "fa" || htmlLang === "en") {
        if (!navMatchesLang(htmlLang)) refresh(htmlLang);
      }
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
})();
