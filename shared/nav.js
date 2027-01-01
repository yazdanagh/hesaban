/* Shared Hesaban site navigation, courses menu, and language sync. */
(function () {
  "use strict";

  var LANG_KEY = "probLang";
  var SITE_LINKS = [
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
    },
    {
      id: "contact",
      path: "contact/index.html",
      match: "/contact",
      en: "Contact",
      fa: "تماس"
    }
  ];
  var COURSE_GROUPS = [
    {
      id: "courses",
      en: "Courses",
      fa: "دوره‌های آموزشی",
      items: [
        {
          id: "number-theory",
          path: "number-theory/index.html",
          match: "/number-theory",
          en: "Number Theory",
          fa: "نظریه اعداد",
          children: [
            {
              id: "divisibility",
              path: "number-theory/divisibility/index.html",
              match: "/number-theory/divisibility",
              en: "1. Divisibility",
              fa: "۱. بخش‌پذیری"
            },
            {
              id: "congruences",
              path: "number-theory/congruences/index.html",
              match: "/number-theory/congruences",
              en: "2. Congruences & CRT",
              fa: "۲. همنهشتی و قضیه باقی‌مانده چینی"
            },
            {
              id: "periodic-powers",
              path: "number-theory/periodic-powers/index.html",
              match: "/number-theory/periodic-powers",
              en: "3. Fermat & Euler",
              fa: "۳. فرما و اویلر"
            }
          ]
        }
      ]
    },
    {
      id: "explorers",
      en: "Interactive Explorers",
      fa: "درس‌های تعاملی",
      items: [
        {
          id: "distributions",
          path: "distributions/index.html",
          match: "/distributions",
          en: "Probability Distributions",
          fa: "توزیع‌های احتمال"
        },
        {
          id: "rsa",
          path: "rsa/index.html",
          match: "/rsa",
          en: "RSA Cryptography",
          fa: "رمزنگاری RSA"
        },
        {
          id: "exponents-logarithms",
          path: "exponents-logarithms/index.html",
          match: "/exponents-logarithms",
          en: "Exponents & Logarithms",
          fa: "توان و لگاریتم"
        }
      ]
    }
  ];
  var TOPICS = SITE_LINKS.concat(
    COURSE_GROUPS.reduce(function (list, group) {
      group.items.forEach(function (item) {
        list.push(item);
        if (item.children) list = list.concat(item.children);
      });
      return list;
    }, [])
  );

  var BRAND = { en: "Hesaban", fa: "حسابان" };
  var COURSES_LABEL = { en: "Courses", fa: "دوره‌ها" };
  var menuOpen = false;
  var eventsBound = false;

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

  function currentPath() {
    var path = "";
    try { path = decodeURIComponent(location.pathname || ""); } catch (e) { path = location.pathname || ""; }
    return path.replace(/\\/g, "/");
  }

  function pathMatches(path, match) {
    if (!match) return false;
    if (match === "/rsa") {
      return /\/rsa(?:\/|$)/.test(path) && path.indexOf("/rsa2") === -1;
    }
    return path.indexOf(match) !== -1;
  }

  function currentId() {
    var path = currentPath();
    var best = null;
    var bestLen = -1;
    for (var i = 0; i < TOPICS.length; i++) {
      var topic = TOPICS[i];
      if (pathMatches(path, topic.match) && topic.match.length > bestLen) {
        best = topic.id;
        bestLen = topic.match.length;
      }
    }
    return best;
  }

  function isCourseRoute(id) {
    if (!id) return false;
    for (var g = 0; g < COURSE_GROUPS.length; g++) {
      var items = COURSE_GROUPS[g].items;
      for (var i = 0; i < items.length; i++) {
        if (items[i].id === id) return true;
        var kids = items[i].children || [];
        for (var k = 0; k < kids.length; k++) {
          if (kids[k].id === id) return true;
        }
      }
    }
    return false;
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

  function burger() {
    return (
      '<span class="hesaban-nav-burger" aria-hidden="true">' +
      "<span></span><span></span><span></span>" +
      "</span>"
    );
  }

  function labelOf(item, lang) {
    return lang === "fa" ? item.fa : item.en;
  }

  function linkHtml(item, lang, active, extraClass) {
    var href = withLang(joinRoot(item.path), lang);
    var current = item.id === active ? ' aria-current="page"' : "";
    return (
      '<a class="' + extraClass + '" data-topic="' + item.id + '" href="' + href + '"' + current + ">" +
      labelOf(item, lang) +
      "</a>"
    );
  }

  function coursesMenuHtml(lang, active) {
    return COURSE_GROUPS.map(function (group) {
      var items = group.items.map(function (item) {
        var childActive = (item.children || []).some(function (child) { return child.id === active; });
        var parentCurrent = item.id === active || childActive ? ' aria-current="page"' : "";
        var children = "";
        if (item.children && item.children.length) {
          children =
            '<div class="hesaban-courses-sub">' +
            item.children.map(function (child) {
              return linkHtml(child, lang, active, "hesaban-courses-sublink");
            }).join("") +
            "</div>";
        }
        return (
          '<div class="hesaban-courses-item">' +
          '<a class="hesaban-courses-link" data-topic="' + item.id + '" href="' +
          withLang(joinRoot(item.path), lang) + '"' + parentCurrent + ">" +
          labelOf(item, lang) +
          "</a>" +
          children +
          "</div>"
        );
      }).join("");
      return (
        '<section class="hesaban-courses-group">' +
        '<h2 class="hesaban-courses-heading">' + labelOf(group, lang) + "</h2>" +
        items +
        "</section>"
      );
    }).join("");
  }

  function setMenuOpen(open) {
    menuOpen = !!open;
    var host = document.getElementById("hesaban-nav");
    var button = document.getElementById("hesaban-courses-btn");
    var menu = document.getElementById("hesaban-courses-menu");
    if (!host || !button || !menu) return;
    host.classList.toggle("is-courses-open", menuOpen);
    button.setAttribute("aria-expanded", menuOpen ? "true" : "false");
    if (menuOpen) menu.removeAttribute("hidden");
    else menu.setAttribute("hidden", "");
    document.body.classList.toggle("hesaban-courses-open", menuOpen);
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    document.addEventListener("click", function (event) {
      var host = document.getElementById("hesaban-nav");
      if (!host) return;
      var button = event.target.closest && event.target.closest("#hesaban-courses-btn");
      if (button && host.contains(button)) {
        event.preventDefault();
        setMenuOpen(!menuOpen);
        return;
      }
      var link = event.target.closest && event.target.closest("#hesaban-nav a");
      if (link) {
        setMenuOpen(false);
        return;
      }
      if (menuOpen && !host.contains(event.target)) setMenuOpen(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        var button = document.getElementById("hesaban-courses-btn");
        if (button) button.focus();
      }
    });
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
    host.setAttribute("aria-label", lang === "fa" ? "ناوبری حسابان" : "Hesaban navigation");
    document.body.classList.add("has-hesaban-nav");

    var active = currentId();
    var siteTabs = SITE_LINKS.map(function (item) {
      return linkHtml(item, lang, active, "hesaban-nav-tab");
    }).join("");
    var coursesLabel = lang === "fa" ? COURSES_LABEL.fa : COURSES_LABEL.en;
    var coursesCurrent = isCourseRoute(active) ? " is-active" : "";

    host.innerHTML =
      '<div class="hesaban-nav-inner">' +
      '<div class="hesaban-nav-start">' +
      '<a class="hesaban-nav-brand" href="' + withLang(joinRoot("index.html"), lang) + '">' +
      mark() +
      '<span class="hesaban-nav-brand-label">' + (lang === "fa" ? BRAND.fa : BRAND.en) + "</span>" +
      "</a>" +
      '<button type="button" class="hesaban-nav-courses' + coursesCurrent + '" id="hesaban-courses-btn" aria-expanded="false" aria-controls="hesaban-courses-menu" aria-haspopup="true">' +
      burger() +
      '<span class="hesaban-nav-courses-label">' + coursesLabel + "</span>" +
      "</button>" +
      "</div>" +
      '<div class="hesaban-nav-tabs">' + siteTabs + "</div>" +
      "</div>" +
      '<div class="hesaban-courses-menu" id="hesaban-courses-menu" hidden role="menu" aria-label="' +
      (lang === "fa" ? "فهرست دوره‌ها" : "Courses menu") + '">' +
      coursesMenuHtml(lang, active) +
      "</div>";

    setMenuOpen(false);
    bindEvents();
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
    siteLinks: SITE_LINKS,
    courseGroups: COURSE_GROUPS,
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
