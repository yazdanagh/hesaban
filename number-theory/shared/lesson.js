/* Shared Animate / Slides playback for Hesaban number-theory lessons. */
(function (global) {
  "use strict";

  const MODE_KEY = "hesabanViewMode";
  const W = 1200, H = 720;
  const FA_FONT = "Vazirmatn, Vazir, IRANSans, 'Noto Sans Arabic', 'Geeza Pro', 'Segoe UI', Tahoma, sans-serif";

  function start(cfg) {
    const canvas = document.getElementById("cv");
    const ctx = canvas.getContext("2d");
    const COLORS = cfg.colors || ["#1d4e89","#2b6cb0","#6a3fa0","#1f6aa5","#0e8a86","#2e7d46","#d06a1c"];
    const scenes = cfg.scenes;
    const FA_BEATS = cfg.faBeats;
    const FA_SHORT = cfg.faShort;
    const FA_TITLE = cfg.faTitle;
    const UI = cfg.ui;

    let sceneIndex = 0, sceneTime = 0, prevTime = 0, playing = false;
    let autoAdvance = true, muted = false, lastTs = 0, started = false;
    let lang = "en", viewMode = "animate", loopOn = false, rafId = 0;

    function faNum(x){ return String(x).replace(/[0-9]/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]); }
    function N(x){ return lang==="fa" ? faNum(x) : String(x); }
    function U(){ return UI[lang]; }
    function T(en, fa){ return lang==="fa" ? fa : en; }
    function clamp(x,a,b){ return Math.max(a, Math.min(b, x)); }
    function isSlides(){ return viewMode === "slides"; }
    const M = (s)=>"<span class='math' dir='ltr'>"+s+"</span>";

    const Snd = {
      ctx:null, master:null,
      unlock(){
        const AC = window.AudioContext || window.webkitAudioContext;
        if(!AC) return;
        if(!this.ctx){
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.2;
          this.master.connect(this.ctx.destination);
        }
        if(this.ctx.state === "suspended") this.ctx.resume();
      },
      ok(){ return this.ctx && !muted; },
      env(g,t0,a,d,peak){
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0+a);
        g.gain.exponentialRampToValueAtTime(0.0001, t0+a+d);
      },
      tone(freq,t0,dur,type,peak){
        const o=this.ctx.createOscillator();
        const g=this.ctx.createGain();
        o.type=type; o.frequency.setValueAtTime(freq,t0);
        this.env(g,t0,0.012,dur,peak);
        o.connect(g); g.connect(this.master);
        o.start(t0); o.stop(t0+dur+0.05);
      },
      chime(){
        if(!this.ok()) return;
        const t=this.ctx.currentTime;
        this.tone(659.25, t, 0.55, "sine", 0.55);
        this.tone(987.77, t+0.13, 0.75, "sine", 0.42);
      },
      tick(){
        if(!this.ok()) return;
        const t=this.ctx.currentTime;
        const o=this.ctx.createOscillator();
        const g=this.ctx.createGain();
        o.type="triangle";
        o.frequency.setValueAtTime(210,t);
        o.frequency.exponentialRampToValueAtTime(110,t+0.05);
        this.env(g,t,0.003,0.06,0.28);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t+0.09);
      },
      pluck(i){
        if(!this.ok()) return;
        const scale=[523.25,587.33,659.25,783.99,880.00,987.77,1046.5,1174.7];
        const f=scale[((i%scale.length)+scale.length)%scale.length];
        this.tone(f,this.ctx.currentTime,0.26,"sine",0.26);
      },
      reveal(){
        if(!this.ok()) return;
        const t=this.ctx.currentTime;
        this.tone(783.99,t,0.38,"sine",0.16);
        this.tone(1174.66,t+0.09,0.48,"sine",0.11);
      }
    };

    const chapters = document.getElementById("chapters");
    const beatsEl = document.getElementById("beats");
    const paramsEl = document.getElementById("params");
    const playBtn = document.getElementById("playBtn");
    const prog = document.getElementById("prog");
    const timeLabel = document.getElementById("timeLabel");
    const soundBtn = document.getElementById("soundBtn");
    const soundLabel = document.getElementById("soundLabel");

    scenes.forEach((s, i)=>{
      const b = document.createElement("button");
      b.className = "pill";
      b.style.setProperty("--pc", COLORS[i % COLORS.length]);
      b.innerHTML = '<span class="num">'+(i+1)+'</span><span class="pname">'+s.short+'</span><span class="tag">'+s.group+'</span>';
      b.addEventListener("click", ()=>{ Snd.unlock(); if(isSlides()) goSlide(i, 0); else goScene(i, false); });
      chapters.appendChild(b);
    });

    function isolateEn(html){
      return html.replace(/<span class='math'>/g, "<span class='math' dir='ltr'>").replace(/<p class='math'>/g, "<p class='math' dir='ltr'>");
    }
    function liveHtml(html){
      return cfg.liveHtml ? cfg.liveHtml(html, api) : html;
    }
    function renderNotes(){
      const s = scenes[sceneIndex];
      document.documentElement.style.setProperty("--accent", COLORS[sceneIndex % COLORS.length]);
      document.getElementById("kicker").textContent = U().sceneOf(sceneIndex+1) + " · " + U().groups[s.group];
      document.getElementById("sceneTitle").textContent = lang==="fa" ? FA_TITLE[sceneIndex] : s.title;
      beatsEl.innerHTML = s.beats.map((b, i)=> '<div class="beat '+(b.cls||"")+'" data-i="'+i+'">'+(lang==="fa" ? liveHtml(FA_BEATS[sceneIndex][i]) : isolateEn(liveHtml(b.html)))+'</div>').join("");
      updateBeats();
      renderParams();
      [...chapters.children].forEach((el, i)=> el.setAttribute("aria-current", i===sceneIndex ? "true" : "false"));
    }
    function slider(id, label, min, max, step, value, out){
      return '<label class="param"><span>'+label+'</span><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"><output id="'+id+'Out">'+out+'</output></label>';
    }
    function restartScene(){
      if(isSlides()){
        sceneTime = keyframeTime(sceneIndex, currentBeatIndex());
        prevTime = sceneTime;
        playing = false;
        updatePlayBtn();
        draw();
        return;
      }
      sceneTime = 0; prevTime = 0; playing = true; started = true; updatePlayBtn();
    }
    function pauseForParam(){
      playing = false; updatePlayBtn();
      if(isSlides()) draw();
    }
    function renderParams(){
      let html = cfg.renderParams ? cfg.renderParams(api) : "";
      html += '<div class="side-actions"><button class="btn small solid" id="simBtn">' + U().sim + '</button></div>';
      paramsEl.innerHTML = html;
      if(cfg.bindParams) cfg.bindParams(api);
      const sim = document.getElementById("simBtn");
      if(sim) sim.addEventListener("click", ()=>{ Snd.unlock(); restartScene(); });
    }
    function updateBeats(){
      const s = scenes[sceneIndex];
      let latest = null;
      beatsEl.querySelectorAll(".beat").forEach((node, i)=>{
        const on = sceneTime >= s.beats[i].at;
        node.classList.toggle("on", on);
        if(on) latest = node;
      });
      if(latest && latest.dataset.seen !== "1"){
        latest.dataset.seen = "1";
        if(window.matchMedia && !window.matchMedia("(max-width: 768px)").matches){
          latest.scrollIntoView({block:"nearest"});
        }
      }
    }
    function currentBeatIndex(){
      const s = scenes[sceneIndex];
      let idx = 0;
      for(let i=0;i<s.beats.length;i++) if(sceneTime + 1e-6 >= s.beats[i].at) idx = i;
      return idx;
    }
    function keyframeTime(si, bi){
      const s = scenes[si];
      const start = s.beats[bi].at;
      const end = bi + 1 < s.beats.length ? s.beats[bi+1].at : s.dur;
      return Math.min(s.dur, Math.max(start, end - 0.02));
    }
    function totalSlides(){ return scenes.reduce((n, s)=> n + s.beats.length, 0); }
    function slideNumber(){
      let n = 0;
      for(let i=0;i<sceneIndex;i++) n += scenes[i].beats.length;
      return n + currentBeatIndex() + 1;
    }
    function persistMode(){
      try{ localStorage.setItem(MODE_KEY, viewMode); }catch(e){}
      try{
        const url = new URL(location.href);
        url.searchParams.set("mode", viewMode);
        history.replaceState(null, "", url.pathname + url.search + url.hash);
      }catch(e){}
    }
    function initialMode(){
      const q = new URLSearchParams(location.search).get("mode");
      if(q === "slides" || q === "animate") return q;
      try{
        const s = localStorage.getItem(MODE_KEY);
        if(s === "slides" || s === "animate") return s;
      }catch(e){}
      return "animate";
    }
    function stopLoop(){
      loopOn = false;
      if(rafId){ cancelAnimationFrame(rafId); rafId = 0; }
    }
    function startLoop(){
      if(loopOn || isSlides()) return;
      loopOn = true;
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
    function goSlide(si, bi){
      sceneIndex = clamp(si, 0, scenes.length-1);
      const maxBeat = scenes[sceneIndex].beats.length - 1;
      bi = clamp(bi, 0, maxBeat);
      sceneTime = keyframeTime(sceneIndex, bi);
      prevTime = sceneTime;
      playing = false;
      renderNotes();
      updatePlayBtn();
      applyModeChrome();
      draw();
    }
    function stepSlide(dir){
      let si = sceneIndex;
      let bi = currentBeatIndex() + dir;
      if(bi >= scenes[si].beats.length){
        if(si >= scenes.length - 1) return;
        si += 1; bi = 0;
      } else if(bi < 0){
        if(si <= 0) return;
        si -= 1; bi = scenes[si].beats.length - 1;
      }
      Snd.unlock();
      goSlide(si, bi);
    }
    function applyModeChrome(){
      const u = U();
      document.body.classList.toggle("slides-mode", isSlides());
      const toggle = document.getElementById("modeToggle");
      if(toggle){
        toggle.setAttribute("aria-label", u.modeLabel);
        toggle.querySelectorAll("button").forEach(btn=>{
          const mode = btn.dataset.mode;
          btn.textContent = mode === "slides" ? u.slides : u.animate;
          btn.setAttribute("aria-pressed", mode === viewMode ? "true" : "false");
        });
      }
      if(isSlides()){
        document.getElementById("prevBtn").title = u.prevSlide;
        document.getElementById("nextBtn").title = u.nextSlide;
        document.querySelector(".hint").textContent = u.hintSlides;
        timeLabel.textContent = u.slideOf(slideNumber(), totalSlides());
      }
    }
    function setViewMode(next, persist){
      viewMode = next === "slides" ? "slides" : "animate";
      if(persist) persistMode();
      if(isSlides()){
        playing = false;
        stopLoop();
        goSlide(sceneIndex, currentBeatIndex());
      } else {
        stopLoop();
        sceneTime = 0; prevTime = 0; playing = false;
        renderNotes();
        updatePlayBtn();
        startLoop();
        draw();
      }
      applyChrome();
    }
    function updatePlayBtn(){ playBtn.textContent = playing ? U().pause : U().play; }
    function goScene(i, autoplay){
      sceneIndex = (i + scenes.length) % scenes.length;
      sceneTime = 0; prevTime = 0; playing = !!autoplay;
      renderNotes(); updatePlayBtn(); Snd.reveal();
    }
    function resize(){
      const wrap = canvas.parentElement;
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      canvas._dpr = dpr; canvas._cssW = rect.width; canvas._cssH = rect.height;
      if(isSlides()) draw();
    }
    function paintStage(){
      cfg.draw(ctx, sceneIndex, sceneTime, api);
    }
    function draw(){
      const dpr = canvas._dpr || 1;
      const cssW = canvas._cssW || canvas.clientWidth;
      const cssH = canvas._cssH || canvas.clientHeight;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      const s = Math.min(cssW / W, cssH / H);
      const ox = (cssW - W*s)/2, oy = (cssH - H*s)/2;
      ctx.setTransform(dpr*s, 0, 0, dpr*s, dpr*ox, dpr*oy);
      paintStage();
      const dur = scenes[sceneIndex].dur;
      prog.style.width = (clamp(sceneTime/dur,0,1)*100) + "%";
      const mm = (sec)=>{
        sec = Math.max(0, sec);
        return Math.floor(sec/60) + ":" + String(Math.floor(sec%60)).padStart(2,"0");
      };
      const tt = mm(sceneTime) + " / " + mm(dur);
      timeLabel.textContent = isSlides() ? U().slideOf(slideNumber(), totalSlides()) : ((lang==="fa" ? faNum(tt) : tt) + "  ·  " + U().sceneTag(sceneIndex+1));
      updateBeats();
    }
    function fireSounds(from, to){
      if(to <= from || !cfg.soundCues) return;
      cfg.soundCues(sceneIndex).forEach(c=>{
        if(c.t > from && c.t <= to){
          if(c.kind==="chime") Snd.chime();
          else if(c.kind==="tick") Snd.tick();
          else if(c.kind==="pluck") Snd.pluck(c.n||0);
          else if(c.kind==="reveal") Snd.reveal();
        }
      });
    }
    function tick(ts){
      if(!loopOn || isSlides()){ loopOn = false; return; }
      if(!lastTs) lastTs = ts;
      let dt = (ts - lastTs)/1000;
      lastTs = ts;
      dt = clamp(dt, 0, 0.05);
      if(playing){
        prevTime = sceneTime;
        sceneTime += dt;
        const dur = scenes[sceneIndex].dur;
        if(sceneTime >= dur){
          fireSounds(prevTime, dur);
          if(autoAdvance && sceneIndex < scenes.length-1) goScene(sceneIndex+1, true);
          else { sceneTime = dur; playing = false; updatePlayBtn(); }
        } else fireSounds(prevTime, sceneTime);
      }
      draw();
      rafId = requestAnimationFrame(tick);
    }

    document.getElementById("playBtn").addEventListener("click", ()=>{
      Snd.unlock(); started = true;
      const dur = scenes[sceneIndex].dur;
      if(!playing && sceneTime >= dur - 0.01){
        if(autoAdvance && sceneIndex < scenes.length-1) goScene(sceneIndex+1, true);
        else { sceneTime = 0; prevTime = 0; playing = true; }
      } else playing = !playing;
      updatePlayBtn();
    });
    document.getElementById("replayBtn").addEventListener("click", ()=>{
      Snd.unlock(); sceneTime = 0; prevTime = 0; playing = true; started = true; updatePlayBtn();
    });
    document.getElementById("prevBtn").addEventListener("click", ()=>{ Snd.unlock(); if(isSlides()) stepSlide(-1); else goScene(sceneIndex-1, false); });
    document.getElementById("nextBtn").addEventListener("click", ()=>{ Snd.unlock(); if(isSlides()) stepSlide(1); else goScene(sceneIndex+1, false); });
    document.getElementById("modeToggle").querySelectorAll("button").forEach(btn=>{
      btn.addEventListener("click", ()=>{ setViewMode(btn.dataset.mode, true); });
    });
    document.getElementById("autoAdv").addEventListener("change", (e)=>{ autoAdvance = e.target.checked; });
    soundBtn.addEventListener("click", ()=>{
      Snd.unlock(); muted = !muted;
      soundBtn.setAttribute("aria-pressed", muted ? "false" : "true");
      soundLabel.textContent = muted ? U().soundOff : U().soundOn;
    });
    window.addEventListener("keydown", (e)=>{
      if(e.target && (e.target.tagName==="INPUT" || e.target.tagName==="SELECT" || e.target.tagName==="TEXTAREA")) return;
      if(e.code==="Space"){ e.preventDefault(); if(isSlides()) stepSlide(1); else document.getElementById("playBtn").click(); }
      else if(e.code==="ArrowRight"){ e.preventDefault(); document.getElementById("nextBtn").click(); }
      else if(e.code==="ArrowLeft"){ e.preventDefault(); document.getElementById("prevBtn").click(); }
      else if(e.key==="m" || e.key==="M"){ soundBtn.click(); }
    });
    window.addEventListener("resize", resize);

    const langBtn = document.getElementById("langBtn");
    function applyChrome(){
      const u = U();
      const root = document.documentElement;
      root.lang = lang;
      root.dir = lang === "fa" ? "rtl" : "ltr";
      document.title = u.docTitle;
      document.querySelector(".eyebrow").textContent = u.eyebrow;
      document.querySelector("h1").textContent = u.h1;
      document.querySelector(".sub").textContent = u.sub;
      document.getElementById("prevBtn").textContent = u.prev;
      document.getElementById("prevBtn").title = isSlides() ? u.prevSlide : u.prevTitle;
      document.getElementById("playBtn").title = u.playTitle;
      document.getElementById("replayBtn").textContent = u.replay;
      document.getElementById("replayBtn").title = u.replayTitle;
      document.getElementById("nextBtn").textContent = u.next;
      document.getElementById("nextBtn").title = isSlides() ? u.nextSlide : u.nextTitle;
      document.querySelector(".toggle span, .toggle").lastChild.textContent = " " + u.auto;
      document.querySelector(".hint").textContent = isSlides() ? u.hintSlides : u.hint;
      applyModeChrome();
      soundBtn.title = u.soundTitle;
      soundLabel.textContent = muted ? u.soundOff : u.soundOn;
      langBtn.title = u.langTitle;
      chapters.setAttribute("aria-label", u.scenes);
      document.querySelector(".canvas-card").setAttribute("aria-label", u.stage);
      [...chapters.children].forEach((el, i)=>{
        el.querySelector(".num").textContent = lang==="fa" ? faNum(i+1) : String(i+1);
        el.querySelector(".pname").textContent = lang==="fa" ? FA_SHORT[i] : scenes[i].short;
        el.querySelector(".tag").textContent = u.groups[scenes[i].group];
      });
      langBtn.querySelectorAll(".lo").forEach(el=> el.classList.toggle("on", el.dataset.lang === lang));
      langBtn.setAttribute("aria-pressed", lang === "fa" ? "true" : "false");
      updatePlayBtn();
      applyLessonNav();
      if(window.HesabanNav) window.HesabanNav.refresh(lang);
      try{ window.dispatchEvent(new CustomEvent("hesaban:lang", {detail:{lang:lang}})); }catch(e){}
    }
    function withLang(href){
      if(window.HesabanNav && window.HesabanNav.withLang) return window.HesabanNav.withLang(href, lang);
      return href.split("?")[0] + "?lang=" + encodeURIComponent(lang);
    }
    function applyLessonNav(){
      const nav = document.getElementById("lessonNav");
      if(!nav || !cfg.lessons) return;
      const prev = cfg.lessons.prev, next = cfg.lessons.next;
      const prevA = nav.querySelector("[data-dir=prev]");
      const nextA = nav.querySelector("[data-dir=next]");
      if(prevA){
        if(prev){
          prevA.hidden = false;
          prevA.href = withLang(prev.href);
          prevA.textContent = lang==="fa" ? ("→ " + prev.fa) : ("← " + prev.en);
        } else prevA.hidden = true;
      }
      if(nextA){
        if(next){
          nextA.hidden = false;
          nextA.href = withLang(next.href);
          nextA.textContent = lang==="fa" ? (next.fa + " ←") : (next.en + " →");
        } else nextA.hidden = true;
      }
    }
    function setLang(next, persist){
      lang = next === "fa" ? "fa" : "en";
      if(persist){
        try{ localStorage.setItem("probLang", lang); }catch(e){}
        try{
          const url = new URL(location.href);
          url.searchParams.set("lang", lang);
          history.replaceState(null, "", url.pathname + url.search + url.hash);
        }catch(e){}
      }
      applyChrome(); renderNotes(); draw();
    }
    function initialLang(){
      const ql = new URLSearchParams(location.search).get("lang");
      if(ql === "fa" || ql === "en") return ql;
      try{ const s = localStorage.getItem("probLang"); if(s === "fa" || s === "en") return s; }catch(e){}
      return "en";
    }
    langBtn.addEventListener("click", ()=>{ setLang(lang === "fa" ? "en" : "fa", true); });

    const q = new URLSearchParams(location.search);
    if(q.has("scene")) sceneIndex = clamp(Number(q.get("scene"))||0, 0, scenes.length-1);
    if(q.has("t")) sceneTime = Math.max(0, Number(q.get("t"))||0);
    if(q.get("play")==="1") playing = true;
    viewMode = initialMode();
    if(q.get("mode")==="slides" || q.get("mode")==="animate") persistMode();

    const mMQ = window.matchMedia("(max-width: 768px)");
    const isMobile = ()=> mMQ.matches;
    const M_TXT = {
      en:{full:"Full", anim:"Animation", graph:"Graph", notes:"Notes", controls:"Controls", expand:"Expand graphic", close:"Close", prevBeat:"Previous note", nextBeat:"Next note", views:"Graphic view"},
      fa:{full:"کامل", anim:"انیمیشن", graph:"نمودار", notes:"یادداشت", controls:"کنترل‌ها", expand:"بزرگ‌نمایی تصویر", close:"بستن", prevBeat:"یادداشت قبلی", nextBeat:"یادداشت بعدی", views:"نمای تصویر"}
    };
    const MT = ()=> M_TXT[lang] || M_TXT.en;
    const M_CROPS = cfg.crops || scenes.map(()=>null);
    let mView = "full", mTab = "notes", mBeatManual = -1, mBeatShown = -1, mLastLatest = -1, mExpanded = false;
    const canvasCard = document.querySelector(".canvas-card");
    const notesEl = document.getElementById("notes");
    const canvasWrap = canvas.parentElement;
    const mViewbar = document.createElement("div");
    mViewbar.className = "m-viewbar m-only";
    mViewbar.innerHTML = '<div class="m-views" role="group"><button type="button" data-v="full"></button><button type="button" data-v="anim"></button><button type="button" data-v="graph"></button></div><span class="m-spacer"></span>'
      + '<button type="button" class="m-iconbtn m-expand"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>';
    canvasCard.insertBefore(mViewbar, canvasWrap);
    const mClose = document.createElement("button");
    mClose.type = "button"; mClose.className = "m-iconbtn m-close m-only"; mClose.innerHTML = "&times;";
    canvasCard.appendChild(mClose);
    const mCapbar = document.createElement("div");
    mCapbar.className = "m-capbar m-only";
    mCapbar.innerHTML = '<div class="m-tabs" role="tablist"><button type="button" data-t="notes"></button><button type="button" data-t="controls"></button></div>'
      + '<div class="m-beatnav"><button type="button" class="m-bp">&#8249;</button><div class="m-dots"></div><span class="m-step"></span><button type="button" class="m-bn">&#8250;</button></div>';
    notesEl.insertBefore(mCapbar, beatsEl);
    const mDots = mCapbar.querySelector(".m-dots");
    const mStep = mCapbar.querySelector(".m-step");

    function mEffectiveView(){
      if(!isMobile()) return "full";
      if(!M_CROPS[sceneIndex]) return "full";
      return mView;
    }
    function mApplyView(){
      const v = mEffectiveView();
      canvasCard.classList.toggle("m-mode-anim", v==="anim");
      canvasCard.classList.toggle("m-mode-graph", v==="graph");
      const crop = M_CROPS[sceneIndex];
      const noSplit = !crop;
      mViewbar.querySelectorAll(".m-views button").forEach(b=>{
        const k = b.dataset.v;
        b.disabled = noSplit && k !== "full";
        b.setAttribute("aria-pressed", k===v ? "true" : "false");
      });
      mViewbar.querySelector(".m-views").style.visibility = noSplit ? "hidden" : "visible";
      if(v !== "full"){
        const r = crop[v];
        canvasWrap.style.setProperty("--m-ar", (r[2]/r[3]).toFixed(4));
      }
      resize();
    }
    function mScrollPill(){
      if(!isMobile()) return;
      const a = chapters.querySelector('[aria-current="true"]');
      if(a && a.scrollIntoView) a.scrollIntoView({behavior:"smooth", inline:"center", block:"nearest"});
    }
    function mApplyTab(){
      notesEl.classList.toggle("m-controls", mTab==="controls");
      mCapbar.querySelectorAll(".m-tabs button").forEach(b=> b.setAttribute("aria-pressed", b.dataset.t===mTab ? "true" : "false"));
    }
    function mBuildDots(){
      const n = scenes[sceneIndex].beats.length;
      mDots.innerHTML = "";
      for(let i=0;i<n;i++){
        const d = document.createElement("button");
        d.type = "button"; d.dataset.i = String(i);
        d.addEventListener("click", ()=>{ if(isSlides()) goSlide(sceneIndex, i); else { mBeatManual = i; mSyncCaption(); } });
        mDots.appendChild(d);
      }
    }
    function mSyncCaption(){
      if(!isMobile()) return;
      const s = scenes[sceneIndex];
      const n = s.beats.length;
      if(mDots.children.length !== n) mBuildDots();
      let latest = -1;
      for(let i=0;i<n;i++) if(sceneTime >= s.beats[i].at) latest = i;
      if(latest !== mLastLatest){ mLastLatest = latest; mBeatManual = -1; }
      const idx = mBeatManual >= 0 ? Math.min(mBeatManual, n-1) : Math.max(0, latest);
      const nodes = beatsEl.querySelectorAll(".beat");
      if(idx !== mBeatShown || !beatsEl.querySelector(".beat.m-active")){
        nodes.forEach((nd,i)=> nd.classList.toggle("m-active", i===idx));
        beatsEl.scrollTop = 0;
        mBeatShown = idx;
      }
      [...mDots.children].forEach((d,i)=>{
        d.classList.toggle("seen", i <= latest);
        d.classList.toggle("cur", i === idx);
      });
      const f = (x)=> lang==="fa" ? faNum(x) : String(x);
      mStep.textContent = f(idx+1) + "/" + f(n);
      mCapbar.querySelector(".m-bp").disabled = idx <= 0;
      mCapbar.querySelector(".m-bn").disabled = idx >= n-1;
      mCapbar._idx = idx;
    }
    function mChrome(){
      const t = MT();
      const vb = mViewbar.querySelectorAll(".m-views button");
      vb[0].textContent = t.full; vb[1].textContent = t.anim; vb[2].textContent = t.graph;
      mViewbar.querySelector(".m-views").setAttribute("aria-label", t.views);
      const ex = mViewbar.querySelector(".m-expand");
      ex.setAttribute("aria-label", t.expand); ex.title = t.expand;
      mClose.setAttribute("aria-label", t.close); mClose.title = t.close;
      const tb = mCapbar.querySelectorAll(".m-tabs button");
      tb[0].textContent = t.notes; tb[1].textContent = t.controls;
      const rtl = lang === "fa";
      const bp = mCapbar.querySelector(".m-bp"), bn = mCapbar.querySelector(".m-bn");
      bp.innerHTML = rtl ? "&#8250;" : "&#8249;";
      bn.innerHTML = rtl ? "&#8249;" : "&#8250;";
      bp.setAttribute("aria-label", t.prevBeat); bn.setAttribute("aria-label", t.nextBeat);
      mBeatShown = -2;
      mSyncCaption();
    }
    function mSetExpanded(on){
      mExpanded = !!on && isMobile();
      canvasCard.classList.toggle("m-expanded", mExpanded);
      document.body.style.overflow = "";
      requestAnimationFrame(()=>{ resize(); draw(); });
    }
    mViewbar.querySelectorAll(".m-views button").forEach(b=> b.addEventListener("click", ()=>{
      if(b.disabled) return;
      mView = b.dataset.v; mApplyView(); draw();
    }));
    mViewbar.querySelector(".m-expand").addEventListener("click", ()=> mSetExpanded(true));
    mClose.addEventListener("click", ()=> mSetExpanded(false));
    mCapbar.querySelectorAll(".m-tabs button").forEach(b=> b.addEventListener("click", ()=>{ mTab = b.dataset.t; mApplyTab(); }));
    mCapbar.querySelector(".m-bp").addEventListener("click", ()=>{ if(isSlides()) stepSlide(-1); else { mBeatManual = Math.max(0, (mCapbar._idx||0) - 1); mSyncCaption(); } });
    mCapbar.querySelector(".m-bn").addEventListener("click", ()=>{ if(isSlides()) stepSlide(1); else { mBeatManual = Math.min(scenes[sceneIndex].beats.length-1, (mCapbar._idx||0) + 1); mSyncCaption(); } });

    let mTouch = null;
    canvasWrap.addEventListener("touchstart", (e)=>{
      if(!isMobile() || e.touches.length !== 1){ mTouch = null; return; }
      mTouch = {x:e.touches[0].clientX, y:e.touches[0].clientY, t:Date.now()};
    }, {passive:true});
    canvasWrap.addEventListener("touchend", (e)=>{
      if(!mTouch || !isMobile()) return;
      const p = e.changedTouches[0];
      const dx = p.clientX - mTouch.x, dy = p.clientY - mTouch.y;
      mTouch = null;
      if(Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      let forward = dx < 0;
      if(lang === "fa") forward = !forward;
      Snd.unlock();
      if(isSlides()) stepSlide(forward ? 1 : -1);
      else goScene(sceneIndex + (forward ? 1 : -1), false);
    }, {passive:true});

    window.addEventListener("keydown", (e)=>{ if(e.key === "Escape" && mExpanded) mSetExpanded(false); });
    const mOnChange = ()=>{
      if(!isMobile() && mExpanded) mSetExpanded(false);
      mApplyView(); mSyncCaption(); mScrollPill();
    };
    if(mMQ.addEventListener) mMQ.addEventListener("change", mOnChange); else mMQ.addListener(mOnChange);
    if(window.ResizeObserver){ new ResizeObserver(()=>{ resize(); }).observe(canvasWrap); }

    const _renderNotes = renderNotes;
    renderNotes = function(){
      _renderNotes();
      mBeatManual = -1; mLastLatest = -1; mBeatShown = -2;
      if(isMobile()){ mBuildDots(); mApplyView(); mSyncCaption(); mScrollPill(); }
    };
    const _updateBeats = updateBeats;
    updateBeats = function(){ _updateBeats(); mSyncCaption(); };
    const _draw = draw;
    draw = function(){
      const v = mEffectiveView();
      if(v === "full"){ _draw(); return; }
      const dpr = canvas._dpr || 1;
      const cssW = canvas._cssW || canvas.clientWidth;
      const cssH = canvas._cssH || canvas.clientHeight;
      const r = M_CROPS[sceneIndex][v];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      const s = Math.min(cssW / r[2], cssH / r[3]);
      const ox = (cssW - r[2]*s)/2 - r[0]*s;
      const oy = (cssH - r[3]*s)/2 - r[1]*s;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, cssW, cssH); ctx.clip();
      ctx.setTransform(dpr*s, 0, 0, dpr*s, dpr*ox, dpr*oy);
      ctx.beginPath(); ctx.rect(r[0], r[1], r[2], r[3]); ctx.clip();
      paintStage();
      ctx.restore();
      const dur = scenes[sceneIndex].dur;
      prog.style.width = (clamp(sceneTime/dur,0,1)*100) + "%";
      updateBeats();
    };
    const _applyChrome = applyChrome;
    applyChrome = function(){ _applyChrome(); mChrome(); };

    const api = {
      get lang(){ return lang; },
      get sceneIndex(){ return sceneIndex; },
      get sceneTime(){ return sceneTime; },
      N: N, T: T, M: M, U: U, slider: slider,
      restartScene: restartScene, pauseForParam: pauseForParam,
      renderNotes: function(){ renderNotes(); },
      draw: function(){ draw(); },
      isSlides: isSlides,
      Snd: Snd,
      W: W, H: H
    };
    if(cfg.onReady) cfg.onReady(api);

    lang = initialLang();
    applyChrome();
    renderNotes();
    resize();
    updatePlayBtn();
    if(isSlides()) goSlide(sceneIndex, currentBeatIndex());
    else {
      draw();
      startLoop();
    }
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>draw());
    return api;
  }

  global.HesabanLesson = { start: start, W: W, H: H, FA_FONT: FA_FONT };
})(window);
