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
      prevBeat: "Previous sub-slide",
      nextBeat: "Next sub-slide",
      speedTitle: "Speed",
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
      prevBeat: "زیر‌اسلاید قبلی",
      nextBeat: "زیر‌اسلاید بعدی",
      speedTitle: "سرعت",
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

  var CHEV_PREV_SCENE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M11.2 6.2 5.4 12l5.8 5.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.2 6.2 12.4 12l5.8 5.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEV_NEXT_SCENE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5.8 6.2 11.6 12l-5.8 5.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.8 6.2 18.6 12l-5.8 5.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEV_PREV_BEAT = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 6.2 8.7 12l5.8 5.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEV_NEXT_BEAT = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.5 6.2 15.3 12l-5.8 5.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var REPLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.2 7.2A6.6 6.6 0 1 1 5.8 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7.4 4.6v4.2H3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var MODE_ANIM_SVG = '<svg class="mode-anim" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 6.5v11l9-5.5-9-5.5z" fill="currentColor"/><path d="M4.5 8.2c1.4-2.4 3.2-3.4 5.2-3.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M19.5 15.8c-1.4 2.4-3.2 3.4-5.2 3.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var MODE_SLIDES_SVG = '<svg class="mode-slides" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="7" width="14" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 5h11v11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var AUTO_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 7.5v9l7-4.5-7-4.5z" fill="currentColor"/><path d="M13 7.5v9l7-4.5-7-4.5z" fill="currentColor"/></svg>';

  function ensurePlayButton() {
    var btn = $("playBtn");
    if (!btn) return;
    if (!btn.querySelector(".play-icon") || !btn.querySelector(".play-label")) {
      btn.innerHTML = PLAY_HTML;
    }
    btn.classList.add("play");
    if (!btn.getAttribute("title")) btn.title = strings(lang).playTitle;
  }

  function iconButton(id, className, html) {
    var btn = $(id);
    if (btn) return btn;
    btn = document.createElement("button");
    btn.type = "button";
    btn.id = id;
    btn.className = className;
    btn.innerHTML = html;
    return btn;
  }

  function ensureIconBar() {
    var bar = document.querySelector("footer.bar");
    if (!bar || bar.classList.contains("icon-bar")) return;
    var transport = bar.querySelector(".transport");
    if (!transport) {
      transport = document.createElement("div");
      transport.className = "transport";
    }
    var prev = $("prevBtn") || $("prevSceneBtn");
    var next = $("nextBtn") || $("nextSceneBtn");
    if (prev) {
      prev.id = "prevBtn";
      prev.classList.add("chev");
      prev.innerHTML = CHEV_PREV_SCENE;
    }
    if (next) {
      next.id = "nextBtn";
      next.classList.add("chev");
      next.innerHTML = CHEV_NEXT_SCENE;
    }
    var prevBeat = iconButton("prevBeatBtn", "btn chev beat-nav", CHEV_PREV_BEAT);
    var nextBeat = iconButton("nextBeatBtn", "btn chev beat-nav", CHEV_NEXT_BEAT);
    prevBeat.hidden = true;
    nextBeat.hidden = true;
    var play = $("playBtn");
    var replay = $("replayBtn");
    if (replay) {
      replay.classList.add("btn");
      replay.innerHTML = REPLAY_SVG;
    }
    if (prev) transport.appendChild(prev);
    transport.appendChild(prevBeat);
    if (play) transport.appendChild(play);
    if (replay) transport.appendChild(replay);
    transport.appendChild(nextBeat);
    if (next) transport.appendChild(next);

    var modeBtn = iconButton("modeBtn", "icon-btn", MODE_ANIM_SVG + MODE_SLIDES_SVG);
    var speedBtn = iconButton("speedBtn", "icon-btn", '<span class="speed-badge">1×</span>');
    var autoBtn = iconButton("autoAdvBtn", "icon-btn", AUTO_SVG);
    var auto = $("autoAdv");
    var toggle = bar.querySelector(".toggle");
    if (!auto) {
      auto = document.createElement("input");
      auto.type = "checkbox";
      auto.id = "autoAdv";
      auto.checked = true;
    }
    if (!toggle) {
      toggle = document.createElement("label");
      toggle.className = "toggle";
    }
    toggle.appendChild(auto);

    var time = $("timeLabel");
    var hint = bar.querySelector(".hint");
    var lesson = $("prevLesson");
    var modeToggle = $("modeToggle");
    var speedToggle = $("speedToggle");
    bar.classList.add("icon-bar");
    if (modeToggle) bar.appendChild(modeToggle);
    bar.appendChild(modeBtn);
    bar.appendChild(transport);
    if (speedToggle) bar.appendChild(speedToggle);
    bar.appendChild(speedBtn);
    bar.appendChild(autoBtn);
    bar.appendChild(toggle);
    if (time) bar.appendChild(time);
    if (hint) bar.appendChild(hint);
    if (lesson) bar.appendChild(lesson);
  }

  function speedBadge(speed) {
    if (speed === "slow") return "0.5×";
    if (speed === "fast") return "1.5×";
    return "1×";
  }

  function applyIconChrome() {
    var u = strings(lang);
    var prev = $("prevBtn");
    var next = $("nextBtn");
    var replay = $("replayBtn");
    var play = $("playBtn");
    if (prev) {
      if (!prev.querySelector("svg")) prev.innerHTML = CHEV_PREV_SCENE;
      prev.title = u.prevTitle;
      prev.setAttribute("aria-label", u.prevTitle);
    }
    if (next) {
      if (!next.querySelector("svg")) next.innerHTML = CHEV_NEXT_SCENE;
      next.title = u.nextTitle;
      next.setAttribute("aria-label", u.nextTitle);
    }
    if (replay) {
      if (!replay.querySelector("svg")) replay.innerHTML = REPLAY_SVG;
      replay.title = u.replayTitle;
      replay.setAttribute("aria-label", u.replayTitle);
    }
    if (play) {
      play.title = u.playTitle;
      play.setAttribute("aria-label", u.playTitle);
    }
    var prevBeat = $("prevBeatBtn");
    var nextBeat = $("nextBeatBtn");
    if (prevBeat) {
      prevBeat.title = u.prevBeat;
      prevBeat.setAttribute("aria-label", u.prevBeat);
    }
    if (nextBeat) {
      nextBeat.title = u.nextBeat;
      nextBeat.setAttribute("aria-label", u.nextBeat);
    }
    var modeBtn = $("modeBtn");
    if (modeBtn) {
      var slides = isSlides();
      modeBtn.dataset.mode = slides ? "slides" : "animate";
      var modeLabel = slides ? u.slides : u.animate;
      modeBtn.title = modeLabel;
      modeBtn.setAttribute("aria-label", modeLabel);
      modeBtn.setAttribute("aria-pressed", slides ? "false" : "true");
    }
    var speedBtn = $("speedBtn");
    if (speedBtn) {
      var speedName = animSpeed === "slow" ? u.speedSlow : animSpeed === "fast" ? u.speedFast : u.speedNormal;
      var speedLabel = u.speedTitle + ": " + speedName;
      speedBtn.title = speedLabel;
      speedBtn.setAttribute("aria-label", speedLabel);
      var badge = speedBtn.querySelector(".speed-badge");
      if (badge) badge.textContent = speedBadge(animSpeed);
    }
    var autoBtn = $("autoAdvBtn");
    var auto = $("autoAdv");
    if (autoBtn) {
      autoBtn.title = u.auto;
      autoBtn.setAttribute("aria-label", u.auto);
      autoBtn.setAttribute("aria-pressed", auto && auto.checked ? "true" : "false");
    }
  }

  function setBeatNav(on) {
    var prevBeat = $("prevBeatBtn");
    var nextBeat = $("nextBeatBtn");
    if (prevBeat) prevBeat.hidden = !on;
    if (nextBeat) nextBeat.hidden = !on;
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
    var auto = document.querySelector(".toggle");
    if (auto && auto.lastChild && auto.lastChild.nodeType === 3) auto.lastChild.textContent = " " + u.auto;
    var chapters = $("chapters");
    if (chapters) chapters.setAttribute("aria-label", u.scenes);
    var stage = document.querySelector(".canvas-card");
    if (stage) stage.setAttribute("aria-label", u.stage);
    applyPlayButton();
    applyModeChrome();
    applySpeedChrome();
    applySoundChrome();
    applyIconChrome();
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
    applyIconChrome();
    emit("hesaban:mode", { mode: viewMode });
    if (page && typeof page.onMode === "function") page.onMode(viewMode);
  }

  function setAnimSpeed(next, persist) {
    animSpeed = next === "slow" || next === "fast" ? next : "normal";
    if (persist) persistSpeed();
    applySpeedChrome();
    applyIconChrome();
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
        var nextBeat = $("nextBeatBtn");
        var next = nextBeat && !nextBeat.hidden ? nextBeat : $("nextBtn");
        if (next) next.click();
      } else {
        var play = $("playBtn");
        if (play) play.click();
      }
    } else if (e.code === "ArrowRight") {
      e.preventDefault();
      var nBeat = $("nextBeatBtn");
      var n = nBeat && !nBeat.hidden ? nBeat : $("nextBtn");
      if (n) n.click();
    } else if (e.code === "ArrowLeft") {
      e.preventDefault();
      var pBeat = $("prevBeatBtn");
      var p = pBeat && !pBeat.hidden ? pBeat : $("prevBtn");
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

    var modeBtn = $("modeBtn");
    if (modeBtn) {
      modeBtn.addEventListener("click", function () {
        setViewMode(isSlides() ? "animate" : "slides", true);
      });
    }

    var speedBtn = $("speedBtn");
    if (speedBtn) {
      speedBtn.addEventListener("click", function () {
        unlockSound();
        var order = ["slow", "normal", "fast"];
        var next = order[(order.indexOf(animSpeed) + 1) % order.length];
        setAnimSpeed(next, true);
      });
    }

    var autoBtn = $("autoAdvBtn");
    if (autoBtn) {
      autoBtn.addEventListener("click", function () {
        var box = $("autoAdv");
        if (!box) return;
        box.checked = !box.checked;
        box.dispatchEvent(new Event("change"));
        applyIconChrome();
      });
    }

    var prevBeat = $("prevBeatBtn");
    var nextBeat = $("nextBeatBtn");
    if (prevBeat) {
      prevBeat.addEventListener("click", function () {
        if (page && typeof page.onBeat === "function") page.onBeat(-1);
      });
    }
    if (nextBeat) {
      nextBeat.addEventListener("click", function () {
        if (page && typeof page.onBeat === "function") page.onBeat(1);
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
    ensureIconBar();
    applyLangChrome();
    bindControls();
    return api;
  }

  function bindPage(hooks) {
    page = hooks || {};
    if (page.sound) unlockSound = function () {
      if (page.sound && typeof page.sound.unlock === "function") page.sound.unlock();
    };
    setBeatNav(!!(page.beats || typeof page.onBeat === "function"));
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
    setBeatNav: setBeatNav,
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
