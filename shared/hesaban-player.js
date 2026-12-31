/* Shared Hesaban lesson-player chrome.
   Plain script (no ES modules) so topic pages work on hesaban.online and from file://. */
(function () {
  "use strict";

  var LANG_KEY = "probLang";
  var MODE_KEY = "hesabanViewMode";
  var SPEED_KEY = "hesabanAnimSpeed";
  var SPEED_MUL = { slow: 0.55, normal: 1, fast: 1.8 };

  var STRINGS = {
    en: {
      soundOn: "Sound On",
      soundOff: "Sound Off",
      soundTitle: "Toggle sound (M)",
      scenes: "Scenes",
      stage: "Animation stage",
      prev: "Previous",
      play: "Play",
      pause: "Pause",
      replay: "Replay",
      next: "Next",
      auto: "Auto-advance",
      prevTitle: "Previous scene (Left arrow)",
      playTitle: "Play or pause (Space)",
      replayTitle: "Replay this scene",
      nextTitle: "Next scene (Right arrow)",
      hint: "Space play/pause · ← → scenes · M mute",
      hintSlides: "← → slides · M mute",
      animate: "Animate",
      slides: "Slides",
      modeLabel: "View mode",
      speedLabel: "Animation speed",
      speedSlow: "Slow",
      speedNormal: "Normal",
      speedFast: "Fast",
      slideOf: function (i, n) { return "Slide " + i + " / " + n; },
      prevSlide: "Previous slide (Left arrow)",
      nextSlide: "Next slide (Right arrow)",
      langTitle: "Switch language / تغییر زبان"
    },
    fa: {
      soundOn: "صدا روشن",
      soundOff: "صدا خاموش",
      soundTitle: "روشن یا خاموش کردن صدا (M)",
      scenes: "صحنه‌ها",
      stage: "صحنهٔ انیمیشن",
      prev: "قبلی",
      play: "پخش",
      pause: "توقف",
      replay: "پخش مجدد",
      next: "بعدی",
      auto: "حرکت خودکار",
      prevTitle: "صحنهٔ قبلی (فلش چپ)",
      playTitle: "پخش یا توقف (فاصله)",
      replayTitle: "پخش دوبارهٔ این صحنه",
      nextTitle: "صحنهٔ بعدی (فلش راست)",
      hint: "فاصله: پخش/توقف · ← → صحنه‌ها · M صدا",
      hintSlides: "← → اسلایدها · M صدا",
      animate: "انیمیشن",
      slides: "اسلاید",
      modeLabel: "حالت نمایش",
      speedLabel: "سرعت پویانمایی",
      speedSlow: "آهسته",
      speedNormal: "عادی",
      speedFast: "سریع",
      slideOf: function (i, n) { return "اسلاید " + faNum(i) + " از " + faNum(n); },
      prevSlide: "اسلاید قبلی (فلش چپ)",
      nextSlide: "اسلاید بعدی (فلش راست)",
      langTitle: "تغییر زبان / Switch language"
    }
  };

  var PLAY_HTML =
    '<svg class="play-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
    '<path class="play-tri" d="M4.6 2.7c0-.7.8-1.1 1.4-.7l7.2 4.6c.6.4.6 1.3 0 1.7L6 13.9c-.6.4-1.4 0-1.4-.7V2.7z"/>' +
    '<g class="pause-bars">' +
    '<rect x="3.6" y="2.8" width="3.1" height="10.4" rx="0.7"/>' +
    '<rect x="9.3" y="2.8" width="3.1" height="10.4" rx="0.7"/>' +
    "</g></svg>" +
    '<span class="play-label">Play</span>';

  var lang = "en";
  var viewMode = "animate";
  var animSpeed = "normal";
  var muted = false;
  var playing = false;
  var bound = false;
  var enhanced = false;
  var page = null;

  function faNum(x) {
    return String(x).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; });
  }

  function strings(code) {
    return STRINGS[code === "fa" ? "fa" : "en"];
  }

  function $(id) {
    return document.getElementById(id);
  }

  function readStored(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function writeStored(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  function queryParam(name) {
    try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; }
  }

  function replaceQuery(name, value) {
    try {
      var url = new URL(location.href);
      url.searchParams.set(name, value);
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (e) {}
  }

  function initialLang() {
    var q = queryParam("lang");
    if (q === "fa" || q === "en") return q;
    var stored = readStored(LANG_KEY);
    if (stored === "fa" || stored === "en") return stored;
    var htmlLang = document.documentElement.getAttribute("lang");
    if (htmlLang === "fa" || htmlLang === "en") return htmlLang;
    return "en";
  }

  function initialMode() {
    var q = queryParam("mode");
    if (q === "slides" || q === "animate") return q;
    var stored = readStored(MODE_KEY);
    if (stored === "slides" || stored === "animate") return stored;
    return "animate";
  }

  function initialSpeed() {
    var stored = readStored(SPEED_KEY);
    if (stored === "slow" || stored === "normal" || stored === "fast") return stored;
    if (stored === "0.55") return "slow";
    if (stored === "1" || stored === "1.0" || stored === "1x") return "normal";
    if (stored === "1.8") return "fast";
    return "normal";
  }

  function persistLang() {
    writeStored(LANG_KEY, lang);
    replaceQuery("lang", lang);
  }

  function persistMode() {
    writeStored(MODE_KEY, viewMode);
    replaceQuery("mode", viewMode);
  }

  function persistSpeed() {
    writeStored(SPEED_KEY, animSpeed);
  }

  function applyDocumentLang() {
    var root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "fa" ? "rtl" : "ltr";
  }

  function isSlides() {
    return viewMode === "slides";
  }

  function speedMul() {
    return SPEED_MUL[animSpeed] || 1;
  }

  function ensurePlayButton() {
    var btn = $("playBtn");
    if (!btn) return;
    if (!btn.querySelector(".play-icon") || !btn.querySelector(".play-label")) {
      btn.innerHTML = PLAY_HTML;
    }
    btn.classList.add("play");
    if (!btn.getAttribute("title")) btn.title = strings(lang).playTitle;
  }

  function ensureSpeedToggle() {
    var bar = document.querySelector("footer.bar");
    if (!bar) return;
    var toggle = $("speedToggle");
    if (!toggle) {
      toggle = document.createElement("div");
      toggle.className = "speed-toggle";
      toggle.id = "speedToggle";
      toggle.setAttribute("role", "group");
      toggle.innerHTML =
        '<button type="button" data-speed="slow" aria-pressed="false">Slow</button>' +
        '<button type="button" data-speed="normal" aria-pressed="true">Normal</button>' +
        '<button type="button" data-speed="fast" aria-pressed="false">Fast</button>';
      var time = $("timeLabel");
      if (time && time.parentNode === bar) bar.insertBefore(toggle, time);
      else bar.appendChild(toggle);
    }
  }

  function applyPlayButton() {
    var btn = $("playBtn");
    if (!btn) return;
    var u = strings(lang);
    btn.classList.toggle("is-playing", playing);
    btn.setAttribute("aria-pressed", playing ? "true" : "false");
    btn.title = u.playTitle;
    var label = btn.querySelector(".play-label");
    if (label) label.textContent = playing ? u.pause : u.play;
    else btn.textContent = playing ? u.pause : u.play;
  }

  function applyModeChrome() {
    var u = strings(lang);
    document.body.classList.toggle("slides-mode", isSlides());
    var toggle = $("modeToggle");
    if (toggle) {
      toggle.setAttribute("aria-label", u.modeLabel);
      toggle.querySelectorAll("button").forEach(function (btn) {
        var mode = btn.getAttribute("data-mode");
        btn.textContent = mode === "slides" ? u.slides : u.animate;
        btn.setAttribute("aria-pressed", mode === viewMode ? "true" : "false");
      });
    }
    var prev = $("prevBtn");
    var next = $("nextBtn");
    if (prev) prev.title = isSlides() ? u.prevSlide : u.prevTitle;
    if (next) next.title = isSlides() ? u.nextSlide : u.nextTitle;
    var hint = document.querySelector(".hint");
    if (hint) hint.textContent = isSlides() ? u.hintSlides : u.hint;
  }

  function applySpeedChrome() {
    var u = strings(lang);
    var toggle = $("speedToggle");
    if (!toggle) return;
    toggle.setAttribute("aria-label", u.speedLabel);
    toggle.querySelectorAll("button").forEach(function (btn) {
      var speed = btn.getAttribute("data-speed");
      btn.textContent = speed === "slow" ? u.speedSlow : speed === "fast" ? u.speedFast : u.speedNormal;
      btn.setAttribute("aria-pressed", speed === animSpeed ? "true" : "false");
    });
  }

  function applySoundChrome() {
    var u = strings(lang);
    var btn = $("soundBtn");
    var label = $("soundLabel");
    if (btn) {
      btn.title = u.soundTitle;
      btn.setAttribute("aria-pressed", muted ? "false" : "true");
    }
    if (label) label.textContent = muted ? u.soundOff : u.soundOn;
  }

  function applyLangChrome() {
    var u = strings(lang);
    applyDocumentLang();
    var langBtn = $("langBtn");
    if (langBtn) {
      langBtn.title = u.langTitle;
      langBtn.setAttribute("aria-label", u.langTitle);
      langBtn.querySelectorAll(".lo").forEach(function (el) {
        el.classList.toggle("on", el.getAttribute("data-lang") === lang);
      });
      langBtn.setAttribute("aria-pressed", lang === "fa" ? "true" : "false");
    }
    var prev = $("prevBtn");
    var replay = $("replayBtn");
    var next = $("nextBtn");
    if (prev) prev.textContent = u.prev;
    if (replay) {
      replay.textContent = u.replay;
      replay.title = u.replayTitle;
    }
    if (next) next.textContent = u.next;
    var auto = document.querySelector(".toggle");
    if (auto && auto.lastChild) auto.lastChild.textContent = " " + u.auto;
    var chapters = $("chapters");
    if (chapters) chapters.setAttribute("aria-label", u.scenes);
    var stage = document.querySelector(".canvas-card");
    if (stage) stage.setAttribute("aria-label", u.stage);
    applyPlayButton();
    applyModeChrome();
    applySpeedChrome();
    applySoundChrome();
    if (window.HesabanNav && typeof window.HesabanNav.refresh === "function") {
      window.HesabanNav.refresh(lang);
    }
  }

  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
    } catch (e) {}
  }

  function setLang(next, persist) {
    lang = next === "fa" ? "fa" : "en";
    if (persist) persistLang();
    applyLangChrome();
    emit("hesaban:lang", { lang: lang });
    if (page && typeof page.onLang === "function") page.onLang(lang);
  }

  function setViewMode(next, persist) {
    viewMode = next === "slides" ? "slides" : "animate";
    if (persist) persistMode();
    applyModeChrome();
    emit("hesaban:mode", { mode: viewMode });
    if (page && typeof page.onMode === "function") page.onMode(viewMode);
  }

  function setAnimSpeed(next, persist) {
    animSpeed = next === "slow" || next === "fast" ? next : "normal";
    if (persist) persistSpeed();
    applySpeedChrome();
    emit("hesaban:speed", { speed: animSpeed, mul: speedMul() });
    if (page && typeof page.onSpeed === "function") page.onSpeed(animSpeed, speedMul());
  }

  function setMuted(next) {
    muted = !!next;
    applySoundChrome();
    emit("hesaban:sound", { muted: muted });
    if (page && typeof page.onSound === "function") page.onSound(muted);
  }

  function updatePlayBtn(isPlaying) {
    if (typeof isPlaying === "boolean") playing = isPlaying;
    applyPlayButton();
  }

  function unlockSound() {
    if (page && page.sound && typeof page.sound.unlock === "function") page.sound.unlock();
  }

  function typingTarget(el) {
    if (!el || !el.tagName) return false;
    var tag = el.tagName;
    return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || el.isContentEditable;
  }

  function onKeydown(e) {
    if (typingTarget(e.target)) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (isSlides()) {
        var next = $("nextBtn");
        if (next) next.click();
      } else {
        var play = $("playBtn");
        if (play) play.click();
      }
    } else if (e.code === "ArrowRight") {
      e.preventDefault();
      var n = $("nextBtn");
      if (n) n.click();
    } else if (e.code === "ArrowLeft") {
      e.preventDefault();
      var p = $("prevBtn");
      if (p) p.click();
    } else if (e.key === "m" || e.key === "M") {
      var sound = $("soundBtn");
      if (sound) sound.click();
    }
  }

  function bindControls() {
    if (bound) return;
    bound = true;

    var langBtn = $("langBtn");
    if (langBtn) {
      langBtn.addEventListener("click", function () {
        setLang(lang === "fa" ? "en" : "fa", true);
      });
    }

    var modeToggle = $("modeToggle");
    if (modeToggle) {
      modeToggle.querySelectorAll("button").forEach(function (btn) {
        btn.addEventListener("click", function () {
          setViewMode(btn.getAttribute("data-mode"), true);
        });
      });
    }

    var speedToggle = $("speedToggle");
    if (speedToggle) {
      speedToggle.querySelectorAll("button").forEach(function (btn) {
        btn.addEventListener("click", function () {
          unlockSound();
          setAnimSpeed(btn.getAttribute("data-speed"), true);
        });
      });
    }

    var soundBtn = $("soundBtn");
    if (soundBtn) {
      soundBtn.addEventListener("click", function () {
        unlockSound();
        setMuted(!muted);
      });
    }

    window.addEventListener("keydown", onKeydown);
  }

  function createSound(options) {
    options = options || {};
    var extraChime = !!options.extraChime;
    var filteredTick = !!options.filteredTick;
    var extraPluck = !!options.extraPluck;
    var api = {
      ctx: null,
      master: null,
      unlock: function () {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!api.ctx) {
          api.ctx = new AC();
          api.master = api.ctx.createGain();
          api.master.gain.value = 0.2;
          api.master.connect(api.ctx.destination);
        }
        if (api.ctx.state === "suspended") api.ctx.resume();
      },
      ok: function () {
        return api.ctx && !muted;
      },
      env: function (g, t0, a, d, peak) {
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + a);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
      },
      tone: function (freq, t0, dur, type, peak) {
        var o = api.ctx.createOscillator();
        var g = api.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t0);
        api.env(g, t0, 0.012, dur, peak);
        o.connect(g);
        g.connect(api.master);
        o.start(t0);
        o.stop(t0 + dur + 0.05);
      },
      chime: function () {
        if (!api.ok()) return;
        var t = api.ctx.currentTime;
        api.tone(659.25, t, 0.55, "sine", 0.55);
        api.tone(987.77, t + 0.13, 0.75, "sine", 0.42);
        if (extraChime) api.tone(1318.5, t + 0.13, 0.4, "triangle", 0.06);
      },
      tick: function () {
        if (!api.ok()) return;
        var t = api.ctx.currentTime;
        var o = api.ctx.createOscillator();
        var g = api.ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(210, t);
        o.frequency.exponentialRampToValueAtTime(110, t + 0.05);
        api.env(g, t, 0.003, 0.06, 0.28);
        if (filteredTick) {
          var f = api.ctx.createBiquadFilter();
          f.type = "lowpass";
          f.frequency.value = 700;
          o.connect(f);
          f.connect(g);
        } else {
          o.connect(g);
        }
        g.connect(api.master);
        o.start(t);
        o.stop(t + 0.09);
      },
      pluck: function (i) {
        if (!api.ok()) return;
        var scale = [523.25, 587.33, 659.25, 783.99, 880.00, 987.77, 1046.5, 1174.7];
        var f = scale[((i % scale.length) + scale.length) % scale.length];
        var t = api.ctx.currentTime;
        api.tone(f, t, 0.26, "sine", 0.26);
        if (extraPluck) api.tone(f * 2, t, 0.12, "triangle", 0.04);
      },
      reveal: function () {
        if (!api.ok()) return;
        var t = api.ctx.currentTime;
        api.tone(783.99, t, 0.38, "sine", 0.16);
        api.tone(1174.66, t + 0.09, 0.48, "sine", 0.11);
      }
    };
    return api;
  }

  function enhance() {
    if (!$("playBtn") && !$("modeToggle")) return api;
    if (!enhanced) {
      lang = initialLang();
      viewMode = initialMode();
      animSpeed = initialSpeed();
      if (queryParam("lang") === "fa" || queryParam("lang") === "en") persistLang();
      if (queryParam("mode") === "slides" || queryParam("mode") === "animate") persistMode();
      enhanced = true;
    }
    ensurePlayButton();
    ensureSpeedToggle();
    applyLangChrome();
    bindControls();
    return api;
  }

  function bindPage(hooks) {
    page = hooks || {};
    if (page.sound) unlockSound = function () {
      if (page.sound && typeof page.sound.unlock === "function") page.sound.unlock();
    };
    applyLangChrome();
    return api;
  }

  var api = {
    LANG_KEY: LANG_KEY,
    MODE_KEY: MODE_KEY,
    SPEED_KEY: SPEED_KEY,
    SPEED_MUL: SPEED_MUL,
    strings: strings,
    faNum: faNum,
    initialLang: initialLang,
    initialMode: initialMode,
    initialSpeed: initialSpeed,
    createSound: createSound,
    enhance: enhance,
    bindPage: bindPage,
    applyChrome: applyLangChrome,
    applyModeChrome: applyModeChrome,
    applySpeedChrome: applySpeedChrome,
    updatePlayBtn: updatePlayBtn,
    setLang: setLang,
    setViewMode: setViewMode,
    setAnimSpeed: setAnimSpeed,
    setMuted: setMuted,
    isSlides: isSlides,
    speedMul: speedMul,
    get lang() { return lang; },
    get mode() { return viewMode; },
    get speed() { return animSpeed; },
    get muted() { return muted; },
    get playing() { return playing; }
  };

  window.HesabanPlayer = api;

  lang = initialLang();
  applyDocumentLang();

  function boot() {
    if ($("playBtn") || $("modeToggle")) enhance();
    else if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", enhance);
    }
  }

  boot();
})();
