(function(){
"use strict";

const MathNT = window.NTMath;
const D = window.NTDraw;
const Player = window.HesabanPlayer;
const W = 1200, H = 720;
const COLORS = ["#1d4e89","#0e8a86","#6a3fa0","#d06a1c","#2e7d46","#1f6aa5"];
const COL = {
  prime:"#1d4e89", composite:"#b0a48e", divisor:"#0e8a86", quotient:"#d06a1c",
  remainder:"#d64545", gcd:"#1f9d55", one:"#8a5a00", ink:"#123056", paper:"#fffdf8"
};

const canvas = document.getElementById("cv");
const ctx = canvas.getContext("2d");
const chapters = document.getElementById("chapters");
const beatsEl = document.getElementById("beats");
const paramsEl = document.getElementById("params");
const playBtn = document.getElementById("playBtn");
const prog = document.getElementById("prog");
const timeLabel = document.getElementById("timeLabel");
const Snd = Player.createSound({filteredTick:true});

const state = {
  divB: 12, divA: 3, divTouched: false,
  facN: 48, facTouched: false,
  sieveN: 50, sieveStep: 0, sieveAuto: true, sieveTl: null,
  gcdA: 48, gcdB: 18,
  euA: 48, euB: 18,
  bzA: 48, bzB: 18,
  err: "",
  invalid: {}
};

let lang = Player.lang || "en";
let viewMode = Player.mode || "animate";
let sceneIndex = 0, sceneTime = 0, prevTime = 0, playing = false;
let autoAdvance = true, lastTs = 0, loopOn = false, rafId = 0;
let reduceMotion = false;

function faNum(x){ return String(x).replace(/[0-9]/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]); }
function N(x){ return lang==="fa" ? faNum(x) : String(x); }
function T(en, fa){ return lang==="fa" ? fa : en; }
function clamp(x,a,b){ return Math.max(a, Math.min(b, x)); }
function isSlides(){ return Player ? Player.isSlides() : viewMode === "slides"; }
function speedMul(){ return Player ? Player.speedMul() : 1; }
function M(s){ return "<span class='math' dir='ltr'>"+s+"</span>"; }
function reduced(){
  return reduceMotion || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}
function animT(t){ return (isSlides() || reduced()) ? 1e9 : t; }

function U(){
  return lang==="fa" ? {
    docTitle:"بخش‌پذیری و الگوریتم اقلیدس — حسابان",
    eyebrow:"نظریه اعداد · باقی‌مانده، عدد اول و ب‌م‌م",
    h1:"بخش‌پذیری و الگوریتم اقلیدس",
    sub:"۱۲ را به دسته‌های برابر تقسیم کنید، ۴۸ و ۱۸ را تجزیه کنید، عددهای اول را غربال کنید، سپس مستطیل را تا ب‌م‌م کاشی کنید.",
    sceneOf:(i)=>"صحنهٔ "+faNum(i)+" از "+faNum(6),
    sceneTag:(i)=>"صحنهٔ "+faNum(i)+"/"+faNum(6),
    groups:{Div:"بخش‌پذیری", Prime:"اول", Sieve:"غربال", Gcd:"ب‌م‌م", Euclid:"اقلیدس", Bezout:"بزو"},
    prevLesson:"→ نظریه اعداد", nextLesson:"همنهشتی ←",
    nextHandoff:"درس بعد: همنهشتی و باقی چینی",
    nextHandoffNote:"وارون‌های پیمانه‌ای در درس همنهشتی می‌آیند.",
    replay:"پخش دوبارهٔ این صحنه"
  } : {
    docTitle:"Divisibility & the Euclidean Algorithm — Hesaban",
    eyebrow:"Number theory · remainders, primes, and gcd",
    h1:"Divisibility & the Euclidean Algorithm",
    sub:"Group 12 into equal piles, factor 48 and 18, sieve primes, then tile a rectangle down to the gcd.",
    sceneOf:(i)=>"Scene "+i+" of 6",
    sceneTag:(i)=>"scene "+i+"/6",
    groups:{Div:"Divisibility", Prime:"Primes", Sieve:"Sieve", Gcd:"GCD", Euclid:"Euclid", Bezout:"Bézout"},
    prevLesson:"← Number theory", nextLesson:"Congruences →",
    nextHandoff:"Next lesson: Congruences & CRT",
    nextHandoffNote:"Modular inverses come next in Congruences & CRT.",
    replay:"Replay this scene"
  };
}

function divmod(b, a){
  a = Math.max(1, a|0); b = Math.max(0, b|0);
  const q = Math.floor(b / a), r = b - q * a;
  return {b:b, a:a, q:q, r:r, divides: r===0};
}

function parseIntSafe(v, min, max){
  const n = Number(v);
  if(!Number.isFinite(n)) return null;
  const i = Math.trunc(n);
  if(i < min || i > max) return null;
  return i;
}

function primesForSieve(n){
  const out = [];
  for(let p=2; p*p<=n; p++) if(MathNT.isPrime(p)) out.push(p);
  return out;
}

function remainingPrimesAfterSieve(limit){
  const sieving = primesForSieve(limit);
  return MathNT.primesUpTo(limit).filter(p => sieving.indexOf(p) < 0);
}

function multiplesFromSquare(p, limit){
  const out = [];
  for(let m = p * p; m <= limit; m += p) out.push(m);
  return out;
}

function sieveSnapshot(limit, step){
  const primes = primesForSieve(limit);
  const crossed = {};
  const selected = {};
  const maxStep = primes.length;
  const s = clamp(step, 0, maxStep);
  for(let i=0;i<s;i++){
    const p = primes[i];
    selected[p] = true;
    for(let m=p*p; m<=limit; m+=p) crossed[m] = crossed[m] || p;
  }
  const current = s < maxStep ? primes[s] : null;
  return {primes:primes, crossed:crossed, selected:selected, current:current, done:s>=maxStep, step:s, maxStep:maxStep};
}

function emptySieveFrame(){
  return {
    pile: [], crossed: {}, active: null, deem: null, scanN: null,
    fly: null, sweep: null, cutoff: false, highlightRest: false,
    done: false, phase: "intro", badgeP: null
  };
}

function applySievingPrime(frame, p, limit){
  if(frame.pile.indexOf(p) < 0) frame.pile.push(p);
  multiplesFromSquare(p, limit).forEach(m => { frame.crossed[m] = frame.crossed[m] || p; });
}

function sieveManualFrame(limit, step){
  const snap = sieveSnapshot(limit, step);
  const frame = emptySieveFrame();
  frame.crossed = snap.crossed;
  frame.pile = snap.primes.slice(0, snap.step);
  frame.active = snap.current;
  frame.done = snap.done;
  frame.phase = snap.done ? "done" : (snap.step === 0 ? "intro" : "select");
  frame.badgeP = snap.current;
  if(snap.done){
    remainingPrimesAfterSieve(limit).forEach(p => frame.pile.push(p));
    frame.cutoff = true;
    frame.highlightRest = true;
  } else if(snap.current){
    frame.deem = snap.current;
  }
  return frame;
}

function sieveSlideFrame(limit, bix){
  const sieving = primesForSieve(limit);
  const frame = emptySieveFrame();
  if(bix <= 0) return frame;
  if(bix === 1){
    applySievingPrime(frame, sieving[0], limit);
    frame.phase = "sweep";
    frame.active = sieving[0];
    frame.badgeP = sieving[0];
    return frame;
  }
  sieving.forEach(p => applySievingPrime(frame, p, limit));
  frame.cutoff = bix >= 3;
  frame.highlightRest = bix >= 3;
  if(bix >= 4){
    remainingPrimesAfterSieve(limit).forEach(p => frame.pile.push(p));
    frame.done = true;
    frame.phase = "done";
  } else if(bix >= 3){
    frame.phase = "cutoff";
  } else {
    frame.phase = "sieved";
  }
  return frame;
}

function buildSieveTimeline(limit){
  const sieving = primesForSieve(limit);
  const rest = remainingPrimesAfterSieve(limit);
  const phases = [];
  let t = 0;
  const beatAt = [0, 0, 0, 0, 0];
  const intro = 0.72;
  phases.push({kind:"intro", t0:t, t1:t+intro});
  t += intro;
  sieving.forEach((p, idx) => {
    if(idx === 0) beatAt[1] = t;
    if(idx === 1) beatAt[2] = t;
    const scanDur = idx === 0 ? 0.38 : 0.58;
    const deemDur = 0.62;
    const flyDur = 0.68;
    const selectDur = 0.78;
    const mults = multiplesFromSquare(p, limit);
    const sweepDur = Math.max(1.08, Math.min(2.7, 0.5 + mults.length * 0.082));
    phases.push({kind:"scan", p:p, idx:idx, t0:t, t1:t+scanDur}); t += scanDur;
    phases.push({kind:"deem", p:p, idx:idx, t0:t, t1:t+deemDur}); t += deemDur;
    phases.push({kind:"fly", p:p, idx:idx, t0:t, t1:t+flyDur}); t += flyDur;
    phases.push({kind:"select", p:p, idx:idx, t0:t, t1:t+selectDur}); t += selectDur;
    phases.push({kind:"sweep", p:p, idx:idx, mults:mults, t0:t, t1:t+sweepDur}); t += sweepDur;
  });
  if(!beatAt[2]) beatAt[2] = beatAt[1];
  beatAt[3] = t;
  const cue = 1.18;
  phases.push({kind:"cutoff", t0:t, t1:t+cue}); t += cue;
  beatAt[4] = t;
  const cascadeDur = Math.max(1.45, 0.42 + rest.length * 0.125);
  phases.push({kind:"cascade", rest:rest, t0:t, t1:t+cascadeDur}); t += cascadeDur;
  const hold = 1.35;
  phases.push({kind:"done", t0:t, t1:t+hold}); t += hold;
  return {limit:limit, sieving:sieving, rest:rest, phases:phases, dur:t, beatAt:beatAt};
}

function rebuildSieveTimeline(){
  const tl = buildSieveTimeline(state.sieveN);
  state.sieveTl = tl;
  scenes[2].dur = tl.dur;
  tl.beatAt.forEach((at, i) => { if(scenes[2].beats[i]) scenes[2].beats[i].at = at; });
  return tl;
}

function sieveTimeline(){
  if(!state.sieveTl || state.sieveTl.limit !== state.sieveN) rebuildSieveTimeline();
  return state.sieveTl;
}

function phaseU(ph, t){
  return clamp((t - ph.t0) / Math.max(0.001, ph.t1 - ph.t0), 0, 1);
}

function sieveFrameAt(limit, t){
  const tl = (state.sieveTl && state.sieveTl.limit === limit) ? state.sieveTl : buildSieveTimeline(limit);
  const frame = emptySieveFrame();
  const tt = clamp(t, 0, tl.dur);
  for(let i=0;i<tl.phases.length;i++){
    const ph = tl.phases[i];
    if(tt < ph.t0) break;
    const u = phaseU(ph, tt);
    const finished = tt >= ph.t1 - 1e-6;
    frame.phase = ph.kind;
    frame.badgeP = ph.p || frame.badgeP;
    if(ph.kind === "intro"){
      frame.phase = "intro";
    } else if(ph.kind === "scan"){
      const from = ph.idx === 0 ? 2 : tl.sieving[ph.idx - 1] + 1;
      frame.scanN = Math.round(D.lerp(from, ph.p, D.easeInOut(u)));
      frame.active = ph.p;
    } else if(ph.kind === "deem"){
      frame.deem = ph.p;
      frame.active = ph.p;
    } else if(ph.kind === "fly"){
      frame.deem = ph.p;
      frame.active = ph.p;
      if(finished){
        if(frame.pile.indexOf(ph.p) < 0) frame.pile.push(ph.p);
      } else {
        frame.fly = {p: ph.p, u: D.easeInOut(u)};
      }
    } else if(ph.kind === "select"){
      if(frame.pile.indexOf(ph.p) < 0) frame.pile.push(ph.p);
      frame.active = ph.p;
    } else if(ph.kind === "sweep"){
      if(frame.pile.indexOf(ph.p) < 0) frame.pile.push(ph.p);
      frame.active = ph.p;
      const n = ph.mults.length;
      if(!n){
        frame.sweep = {p: ph.p, currentM: null, already: false, slash: 1};
      } else if(finished){
        ph.mults.forEach(m => { frame.crossed[m] = frame.crossed[m] || ph.p; });
        frame.sweep = {p: ph.p, currentM: ph.mults[n-1], already: false, slash: 1};
      } else {
        const pos = u * n;
        const shown = Math.min(n - 1, Math.floor(pos));
        for(let k=0;k<shown;k++){
          const m = ph.mults[k];
          frame.crossed[m] = frame.crossed[m] || ph.p;
        }
        const currentM = ph.mults[shown];
        const already = !!frame.crossed[currentM];
        const slash = D.easeOut(pos - shown);
        if(!already && slash > 0.5) frame.crossed[currentM] = ph.p;
        frame.sweep = {p: ph.p, currentM: currentM, already: already, slash: slash};
      }
    } else if(ph.kind === "cutoff"){
      tl.sieving.forEach(p => applySievingPrime(frame, p, limit));
      frame.cutoff = true;
      frame.highlightRest = true;
      frame.active = null;
    } else if(ph.kind === "cascade"){
      tl.sieving.forEach(p => applySievingPrime(frame, p, limit));
      frame.cutoff = true;
      frame.highlightRest = true;
      const rest = ph.rest;
      const n = rest.length;
      if(!n){
        frame.done = finished;
      } else if(finished){
        rest.forEach(p => { if(frame.pile.indexOf(p) < 0) frame.pile.push(p); });
      } else {
        const pos = u * n;
        const shown = Math.min(n - 1, Math.floor(pos));
        for(let k=0;k<shown;k++){
          if(frame.pile.indexOf(rest[k]) < 0) frame.pile.push(rest[k]);
        }
        frame.deem = rest[shown];
        frame.badgeP = rest[shown];
        frame.fly = {p: rest[shown], u: D.easeInOut(pos - shown), cascade: true};
      }
    } else if(ph.kind === "done"){
      tl.sieving.forEach(p => applySievingPrime(frame, p, limit));
      tl.rest.forEach(p => { if(frame.pile.indexOf(p) < 0) frame.pile.push(p); });
      frame.cutoff = true;
      frame.highlightRest = true;
      frame.done = true;
      frame.active = null;
    }
  }
  return frame;
}

function currentSieveFrame(t){
  const limit = state.sieveN;
  if(!state.sieveAuto) return sieveManualFrame(limit, state.sieveStep);
  if(isSlides() || reduced()) return sieveSlideFrame(limit, beatIndex(t, 2));
  return sieveFrameAt(limit, t);
}

function sieveBadge(frame, limit){
  const p = frame.badgeP;
  if(frame.phase === "intro") return T("List 2 … "+N(limit)+". 1 is not prime.", "فهرست ۲ … "+N(limit)+". ۱ اول نیست.");
  if(frame.phase === "scan") return T("Scan to the next unmarked number", "عدد خط‌نخوردهٔ بعدی را پیدا کنید");
  if(frame.phase === "deem" || frame.phase === "fly"){
    if(frame.fly && frame.fly.cascade) return T(N(p)+" stays unmarked → prime!", N(p)+" خط نخورده ماند ← اول است!");
    return T(N(p)+" is unmarked → prime!", N(p)+" خط نخورده ← اول است!");
  }
  if(frame.phase === "select") return T("Select "+N(p)+" to sieve multiples of "+N(p), "انتخاب "+N(p)+" برای خط زدن مضرب‌های "+N(p));
  if(frame.phase === "sweep") return T("Crossing multiples of "+N(p)+" from "+N(p*p), "خط زدن مضرب‌های "+N(p)+" از "+N(p*p));
  if(frame.phase === "sieved") return T("Sieving primes are in the pile", "اول‌های غربال در توده هستند");
  if(frame.phase === "cutoff") return T("After √N, every leftover is prime", "پس از √N هر بازمانده اول است");
  if(frame.phase === "cascade") return T("Collect the remaining primes into the pile", "عددهای اول باقی را در توده جمع کنید");
  const count = MathNT.primesUpTo(limit).length;
  return T("Sieve complete · π("+N(limit)+") = "+N(count), "غربال تمام شد · π("+N(limit)+") = "+N(count));
}

function factorTree(n){
  n = Math.abs(n|0);
  if(n < 2) return {n:n, leaf:true, prime:false};
  if(MathNT.isPrime(n)) return {n:n, leaf:true, prime:true};
  let p = 2;
  while(n % p) p += p===2 ? 1 : 2;
  return {n:n, leaf:false, left:{n:p, leaf:true, prime:true}, right:factorTree(n/p)};
}

function treeDepth(node){
  if(!node || node.leaf) return 1;
  return 1 + Math.max(treeDepth(node.left), treeDepth(node.right));
}

function collectLeaves(node, out){
  if(!node) return out;
  if(node.leaf){ out.push(node.n); return out; }
  collectLeaves(node.left, out); collectLeaves(node.right, out);
  return out;
}

function superscript(e){
  return String(e).replace(/[0-9]/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
}
function factorPretty(n){
  const f = MathNT.factorize(n);
  if(!f.length) return String(n);
  return f.map(t => t.e===1 ? String(t.p) : t.p + superscript(t.e)).join(" × ");
}

function gcdFromFactors(a, b){
  const fa = MathNT.factorize(a), fb = MathNT.factorize(b);
  const map = {};
  fa.forEach(t => { map[t.p] = {a:t.e, b:0}; });
  fb.forEach(t => { map[t.p] = map[t.p] || {a:0,b:0}; map[t.p].b = t.e; });
  const primes = Object.keys(map).map(Number).sort((x,y)=>x-y);
  let g = 1;
  const parts = [];
  primes.forEach(p=>{
    const m = Math.min(map[p].a, map[p].b);
    if(m>0){ g *= Math.pow(p, m); parts.push(m===1 ? String(p) : p + superscript(m)); }
  });
  return {g:g, parts:parts, map:map, primes:primes};
}

function euclidPack(a, b){
  a = Math.abs(a|0); b = Math.abs(b|0);
  if(a===0 && b===0) return {ok:false, g:null, steps:[], a:0, b:0};
  const swapped = b > a;
  const A = swapped ? b : a, B = swapped ? a : b;
  const pack = MathNT.euclidSteps(A, B);
  return {ok:true, g:pack.g, steps:pack.steps, a:A, b:B, swapped:swapped, origA:a, origB:b};
}

function bezoutPack(a, b){
  a = a|0; b = b|0;
  if(a===0 && b===0) return {ok:false};
  const r = MathNT.egcd(a, b);
  return {ok:true, g:r.g, x:r.x, y:r.y, a:a, b:b, check: a*r.x + b*r.y};
}

const scenes = [
  {id:"div", short:"Divide", group:"Div", dur:20, title:"Divisibility & Remainders",
    beats:[
      {at:0, html:"<h3>Twelve counters</h3><p>Start with "+M("b = 12")+" items. A positive divisor "+M("a")+" tries to pack them into equal groups of size "+M("a")+".</p>"},
      {at:4.2, html:"<h3>Groups of 3</h3><p>Four complete groups appear and nothing is left over: "+M("12 = 3 × 4")+". The remainder is "+M("0")+", so "+M("3 | 12")+".</p>"},
      {at:9.0, html:"<h3>Groups of 5</h3><p>Two groups of 5 fit, and "+M("2")+" counters remain: "+M("12 = 5 × 2 + 2")+". The remainder is not zero, so "+M("5 ∤ 12")+".</p>"},
      {at:14.0, cls:"formula", html:"<h3>Definition and division algorithm</h3><p>"+M("a | b")+" means "+M("b = a·k")+" for some integer "+M("k")+", with "+M("a ≠ 0")+". For a positive divisor, "+M("b = q·a + r")+" with "+M("0 ≤ r &lt; a")+".</p>"}
    ]},
  {id:"factor", short:"Factor", group:"Prime", dur:22, title:"Primes & Unique Factorization",
    beats:[
      {at:0, html:"<h3>Prime and composite</h3><p>A prime "+M("p &gt; 1")+" has exactly two positive divisors. "+M("1")+" is neither prime nor composite.</p>"},
      {at:4.0, html:"<h3>One path: 48 = 2 × 24</h3><p>Split composite nodes until every leaf is prime. This path ends at "+M("2⁴ × 3")+".</p>"},
      {at:9.0, html:"<h3>Another path: 48 = 6 × 8</h3><p>A different first split still ends at the same prime leaves "+M("2, 2, 2, 2, 3")+".</p>"},
      {at:13.6, cls:"formula", html:"<h3>Fundamental theorem</h3><p>Every integer greater than 1 factors into primes in exactly one way, apart from order: "+M("48 = 2⁴ × 3")+".</p>"},
      {at:18.4, cls:"example", html:"<h3>Read the prime pile</h3><p>Composite numbers have more than two positive divisors. The prime pile is the fingerprint of the number.</p>"}
    ]},
  {id:"sieve", short:"Sieve", group:"Sieve", dur:22, title:"Sieve of Eratosthenes",
    beats:[
      {at:0, html:"<h3>List every prime up to N</h3><p>The sieve lists primes up to "+M("N")+", default "+M("N = 50")+". New primes join the pile.</p>"},
      {at:4.0, html:"<h3>Keep 2, cross its multiples</h3><p>Keep "+M("2")+", send it to the pile, then cross from "+M("2²")+".</p>"},
      {at:8.4, html:"<h3>Then 3, 5 and 7</h3><p>Each next unmarked number is prime. Cross multiples from its square.</p>"},
      {at:13.6, cls:"formula", html:"<h3>Stop at √N</h3><p>Every composite "+M("n ≤ N")+" has a prime factor "+M("≤ √N")+". Leftover unmarked numbers are prime.</p>"},
      {at:18.2, cls:"example", html:"<h3>The surviving list</h3><p>Remaining primes cascade into the pile.</p>"}
    ]},
  {id:"gcdfact", short:"GCD", group:"Gcd", dur:20, title:"GCD from Prime Factorization",
    beats:[
      {at:0, html:"<h3>Greatest common divisor</h3><p>"+M("gcd(a, b)")+" is the largest positive integer that divides both. Start from the prime piles of "+M("48")+" and "+M("18")+".</p>"},
      {at:4.0, html:"<h3>Write both fingerprints</h3><p>"+M("48 = 2⁴ × 3")+" and "+M("18 = 2 × 3²")+".</p>"},
      {at:8.4, html:"<h3>Keep the shared powers</h3><p>Take the smaller exponent of each shared prime: "+M("2^min(4,1) × 3^min(1,2)")+".</p>"},
      {at:12.8, cls:"formula", html:"<h3>The shared product is the gcd</h3><p>"+M("gcd(48, 18) = 2 × 3 = 6")+".</p>"},
      {at:16.6, cls:"example", html:"<h3>Factoring large numbers is slow</h3><p>This method needs the full prime factorization. Euclid’s algorithm finds the same gcd without factoring.</p>"}
    ]},
  {id:"euclid", short:"Euclid", group:"Euclid", dur:22, title:"The Euclidean Algorithm",
    beats:[
      {at:0, html:"<h3>Same pair, faster method</h3><p>Reuse "+M("(48, 18)")+". Euclid finds "+M("gcd(a, b)")+" without writing prime factors.</p>"},
      {at:4.2, html:"<h3>First tiling</h3><p>Two 18-squares fit in a 48 × 18 rectangle, leaving a 12-wide strip: "+M("48 = 2·18 + 12")+".</p>"},
      {at:8.6, html:"<h3>Tile the leftover</h3><p>The strip is 18 × 12. One 12-square fits, remainder 6: "+M("18 = 1·12 + 6")+".</p>"},
      {at:12.8, html:"<h3>Last square fills exactly</h3><p>"+M("12 = 2·6 + 0")+". The last nonzero remainder is "+M("gcd(48, 18) = 6")+".</p>"},
      {at:17.0, cls:"formula", html:"<h3>The invariant</h3><p>"+M("gcd(a, b) = gcd(b, a mod b)")+" for "+M("b &gt; 0")+". Common divisors of "+M("a")+" and "+M("b")+" also divide "+M("r = a − qb")+". "+M("gcd(a, 0) = |a|")+" for "+M("a ≠ 0")+".</p>"}
    ]},
  {id:"bezout", short:"Bézout", group:"Bezout", dur:20, title:"Bézout & Extended Euclid",
    beats:[
      {at:0, html:"<h3>Continue Euclid backwards</h3><p>There exist integers "+M("x, y")+" with "+M("ax + by = gcd(a, b)")+".</p>"},
      {at:4.0, html:"<h3>Rewrite the last remainder</h3><p>"+M("6 = 18 − 1·12")+".</p>"},
      {at:8.2, html:"<h3>Substitute 12</h3><p>"+M("12 = 48 − 2·18")+", so "+M("6 = 3·18 − 48")+".</p>"},
      {at:12.6, cls:"formula", html:"<h3>One valid pair</h3><p>"+M("18·3 + 48·(−1) = 6")+". Other pairs "+M("(x, y)")+" also work.</p>"},
      {at:16.8, cls:"example", html:"<h3>Next: Congruences &amp; CRT</h3><p>Modular inverses come next in <a href='../congruences/index.html'>Congruences &amp; CRT</a>.</p>"}
    ]}
];

const FA_SHORT = ["تقسیم","تجزیه","غربال","ب‌م‌م","اقلیدس","بزو"];
const FA_TITLE = ["بخش‌پذیری و باقی‌مانده","عددهای اول و تجزیهٔ یکتا","غربال اراتستن","ب‌م‌م از تجزیهٔ اول","الگوریتم اقلیدس","اتحاد بزو و اقلیدس گسترش‌یافته"];
const FA_BEATS = [
  [
    "<h3>دوازده مهره</h3><p>با "+M("b = 12")+" مهره آغاز کنید. مقسوم‌علیه مثبت "+M("a")+" می‌کوشد آن‌ها را در دسته‌های هم‌اندازهٔ "+M("a")+" بچیند.</p>",
    "<h3>دسته‌های ۳تایی</h3><p>چهار دستهٔ کامل ساخته می‌شود و چیزی نمی‌ماند: "+M("12 = 3 × 4")+". باقی "+M("0")+" است، پس "+M("3 | 12")+".</p>",
    "<h3>دسته‌های ۵تایی</h3><p>دو دستهٔ ۵تایی جا می‌شود و "+M("2")+" مهره می‌ماند: "+M("12 = 5 × 2 + 2")+". باقی صفر نیست، پس "+M("5 ∤ 12")+".</p>",
    "<h3>تعریف و الگوریتم تقسیم</h3><p>"+M("a | b")+" یعنی "+M("b = a·k")+" برای عدد صحیحی مثل "+M("k")+"، با "+M("a ≠ 0")+". برای مقسوم‌علیه مثبت، "+M("b = q·a + r")+" با "+M("0 ≤ r &lt; a")+".</p>"
  ],
  [
    "<h3>اول و مرکب</h3><p>عدد اول "+M("p &gt; 1")+" دقیقاً دو مقسوم‌علیه مثبت دارد. "+M("1")+" نه اول است و نه مرکب.</p>",
    "<h3>یک مسیر: ۴۸ = ۲ × ۲۴</h3><p>گره‌های مرکب را تا اول شدن برگ‌ها بشکنید. این مسیر به "+M("2⁴ × 3")+" می‌رسد.</p>",
    "<h3>مسیر دیگر: ۴۸ = ۶ × ۸</h3><p>شکست نخست دیگر هم به همان برگ‌های اول "+M("2, 2, 2, 2, 3")+" می‌رسد.</p>",
    "<h3>قضیهٔ بنیادی</h3><p>هر عدد صحیح بزرگ‌تر از ۱، صرف‌نظر از ترتیب، دقیقاً به یک شکل حاصل‌ضرب عددهای اول است: "+M("48 = 2⁴ × 3")+".</p>",
    "<h3>تودهٔ اول را بخوانید</h3><p>عدد مرکب بیش از دو مقسوم‌علیه مثبت دارد. تودهٔ اول اثر انگشت عدد است.</p>"
  ],
  [
    "<h3>همهٔ عددهای اول تا N</h3><p>غربال اول‌ها تا "+M("N")+" را فهرست می‌کند. پیش‌فرض "+M("N = 50")+". اول تازه به توده می‌رود.</p>",
    "<h3>۲ را نگه دارید، مضرب‌ها را خط بزنید</h3><p>"+M("2")+" را به توده بفرستید و از "+M("2²")+" خط بزنید.</p>",
    "<h3>سپس ۳، ۵ و ۷</h3><p>هر عدد خط‌نخوردهٔ بعدی اول است. مضرب‌ها از مربعش خط می‌خورند.</p>",
    "<h3>در √N بایستید</h3><p>هر مرکب "+M("n ≤ N")+" عامل اولی "+M("≤ √N")+" دارد. بازمانده‌های خط‌نخورده اول‌اند.</p>",
    "<h3>فهرست بازماندگان</h3><p>اول‌های باقی به توده می‌ریزند.</p>"
  ],
  [
    "<h3>بزرگ‌ترین مقسوم‌علیه مشترک</h3><p>"+M("gcd(a, b)")+" بزرگ‌ترین عدد صحیح مثبتی است که هر دو را می‌شمارد. از تودهٔ اول "+M("48")+" و "+M("18")+" آغاز کنید.</p>",
    "<h3>هر دو اثر انگشت را بنویسید</h3><p>"+M("48 = 2⁴ × 3")+" و "+M("18 = 2 × 3²")+".</p>",
    "<h3>توان‌های مشترک را نگه دارید</h3><p>از هر عدد اول مشترک نمای کوچک‌تر را بردارید: "+M("2^min(4,1) × 3^min(1,2)")+".</p>",
    "<h3>حاصل‌ضرب مشترک همان ب‌م‌م است</h3><p>"+M("gcd(48, 18) = 2 × 3 = 6")+".</p>",
    "<h3>تجزیهٔ عددهای بزرگ کند است</h3><p>این روش به تجزیهٔ کامل نیاز دارد. الگوریتم اقلیدس همان ب‌م‌م را بی‌تجزیه پیدا می‌کند.</p>"
  ],
  [
    "<h3>همان جفت، روش سریع‌تر</h3><p>همان "+M("(48, 18)")+" را به کار ببرید. اقلیدس "+M("gcd(a, b)")+" را بی‌نوشتن عامل‌های اول پیدا می‌کند.</p>",
    "<h3>کاشی نخست</h3><p>دو مربع ۱۸ در مستطیل ۴۸ × ۱۸ جا می‌شود و نواری به پهنای ۱۲ می‌ماند: "+M("48 = 2·18 + 12")+".</p>",
    "<h3>نوار باقی را کاشی کنید</h3><p>نوار ۱۸ × ۱۲ است. یک مربع ۱۲ جا می‌شود و باقی ۶ است: "+M("18 = 1·12 + 6")+".</p>",
    "<h3>آخرین مربع دقیقاً پر می‌کند</h3><p>"+M("12 = 2·6 + 0")+". آخرین باقی ناصفر "+M("gcd(48, 18) = 6")+" است.</p>",
    "<h3>ناوردا</h3><p>"+M("gcd(a, b) = gcd(b, a mod b)")+" برای "+M("b &gt; 0")+". مقسوم‌علیه‌های مشترک "+M("a")+" و "+M("b")+" باقی "+M("r = a − qb")+" را هم می‌شمارند. "+M("gcd(a, 0) = |a|")+" برای "+M("a ≠ 0")+".</p>"
  ],
  [
    "<h3>اقلیدس را از عقب ادامه دهید</h3><p>عددهای صحیحی "+M("x, y")+" هستند که "+M("ax + by = gcd(a, b)")+".</p>",
    "<h3>آخرین باقی را بازنویسی کنید</h3><p>"+M("6 = 18 − 1·12")+".</p>",
    "<h3>۱۲ را جایگزین کنید</h3><p>"+M("12 = 48 − 2·18")+"، پس "+M("6 = 3·18 − 48")+".</p>",
    "<h3>یک جفت معتبر</h3><p>"+M("18·3 + 48·(−1) = 6")+". جفت‌های دیگری "+M("(x, y)")+" هم کار می‌کنند.</p>",
    "<h3>بعد: همنهشتی و باقی چینی</h3><p>وارون‌های پیمانه‌ای در <a href='../congruences/index.html'>همنهشتی و باقی چینی</a> می‌آیند.</p>"
  ]
];

function beatIndex(t, scene){
  const s = scenes[scene];
  let i = 0;
  for(let k=0;k<s.beats.length;k++) if(t >= s.beats[k].at) i = k;
  return i;
}

function liveDivBeat(html, i){
  if(i < scenes[0].beats.length-1) return html;
  const d = divmod(state.divB, state.divA);
  return html + "<p class='math' dir='ltr'>"+d.b+" = "+d.a+" × "+d.q+" + "+d.r+"</p>";
}

function liveSieveBeat(html, i){
  const limit = state.sieveN;
  const primes = MathNT.primesUpTo(limit);
  if(i === 4){
    return "<h3>"+(lang==="fa" ? "فهرست بازماندگان" : "The surviving list")+"</h3><p>"+(lang==="fa" ? "برای " : "For ")+M("N = "+limit)+(lang==="fa" ? ": " : ": ")+M(primes.join(", "))+"</p>";
  }
  return html;
}

function drawLegend(c, items, x, y){
  items.forEach((it, i)=>{
    const px = x + i*150;
    D.rr(c, px, y, 18, 18, 4); c.fillStyle = it.color; c.fill();
    D.text(c, it.label, px+24, y+14, {size:14, weight:"800", color:COL.ink});
  });
}

function drawDiv(c, t){
  D.workshop(c, W, H);
  const bix = beatIndex(t, 0);
  let b = state.divB, a = state.divA;
  if(!state.divTouched){
    a = bix >= 2 ? 5 : 3;
    b = 12;
  }
  const d = divmod(b, a);
  D.text(c, T("Grouping "+N(b)+" by "+N(a), "دسته‌بندی "+N(b)+" با "+N(a)), 48, 46, {size:24, weight:"800", color:COL.ink});
  drawLegend(c, [
    {color:COL.divisor, label:T("divisor a","مقسوم‌علیه a")},
    {color:COL.quotient, label:T("quotient q","خارج‌قسمت q")},
    {color:COL.remainder, label:T("remainder r","باقی r")}
  ], 48, 64);

  const count = Math.min(b, 60);
  let groupP;
  if(isSlides() || reduced()) groupP = bix >= 1 ? 1 : 0;
  else groupP = D.progress(t, bix>=2 && !state.divTouched ? 9.0 : 1.2, bix>=2 && !state.divTouched ? 12.4 : 3.6);
  const cell = count > 36 ? 26 : 38;
  const gap = 8;
  const originX = 64, originY = 118;
  const groupW = d.a * (cell + 6) + 16;
  const groupH = cell + 28;
  const groupsPerRow = Math.max(1, Math.floor(1080 / Math.max(groupW + 16, 80)));
  for(let g=0; g<d.q && groupP>0.45; g++){
    const gx = 64 + (g % groupsPerRow) * (groupW + 18);
    const gy = 118 + Math.floor(g / groupsPerRow) * (groupH + 16);
    D.card(c, gx, gy, groupW, groupH, 12, "#e7f6f4", COL.divisor);
    D.text(c, T("group ","دسته ")+N(g+1), gx+10, gy+16, {size:12, weight:"800", color:COL.divisor});
  }
  if(d.r && groupP>0.45){
    const rx = 64, ry = 118 + Math.ceil(Math.max(d.q,1) / groupsPerRow) * (groupH + 16);
    D.card(c, rx, ry, Math.max(120, d.r*(cell+6)+16), groupH, 12, "#fdecec", COL.remainder);
    D.text(c, T("remainder","باقی"), rx+10, ry+16, {size:12, weight:"800", color:COL.remainder});
  }
  for(let i=0;i<count;i++){
    const row0 = Math.floor(i / 12), col0 = i % 12;
    const x0 = originX + col0 * (cell+gap);
    const y0 = originY + 24 + row0 * (cell+gap);
    let x1, y1, fill;
    if(i < d.q * d.a){
      const g = Math.floor(i / d.a), k = i % d.a;
      const gx = 64 + (g % groupsPerRow) * (groupW + 18);
      const gy = 118 + Math.floor(g / groupsPerRow) * (groupH + 16);
      x1 = gx + 8 + k * (cell + 6);
      y1 = gy + 20;
      fill = COL.divisor;
    } else {
      const k = i - d.q * d.a;
      const ry = 118 + Math.ceil(Math.max(d.q,1) / groupsPerRow) * (groupH + 16);
      x1 = 72 + k * (cell + 6);
      y1 = ry + 20;
      fill = COL.remainder;
    }
    const x = D.lerp(x0, x1, groupP);
    const y = D.lerp(y0, y1, groupP);
    D.rr(c, x, y, cell, cell, 10);
    c.fillStyle = groupP > 0.55 ? fill : "#1d4e89";
    c.fill();
    D.text(c, N(i+1), x+cell/2, y+cell/2+5, {size: Math.max(11, cell*0.36), weight:"800", align:"center", color:"#fff"});
  }
  if(b > 60) D.text(c, T("Showing the first 60 counters.", "۶۰ مهرهٔ نخست نمایش داده می‌شود."), 70, 448, {size:16, weight:"700"});

  const eqY = 470;
  D.card(c, 48, eqY, 1100, 210, 18, COL.paper, "#e4dccb");
  const qHi = groupP > 0.7;
  D.text(c, N(d.b)+"  =  "+N(d.a)+"  ×  "+N(d.q)+"  +  "+N(d.r), 80, eqY+58, {size:36, weight:"800", color:COL.ink});
  D.text(c, T("dividend b","مقسوم b"), 80, eqY+96, {size:16, weight:"800", color:"#1d4e89"});
  D.text(c, T("divisor a","مقسوم‌علیه a"), 250, eqY+96, {size:16, weight:"800", color:COL.divisor});
  D.text(c, T("quotient q","خارج‌قسمت q"), 430, eqY+96, {size:16, weight:"800", color:COL.quotient});
  D.text(c, T("remainder r","باقی r"), 640, eqY+96, {size:16, weight:"800", color:COL.remainder});
  const verdict = d.divides
    ? T(N(d.a)+" divides "+N(d.b)+", because the remainder is 0.", N(d.a)+" عدد "+N(d.b)+" را می‌شمارد، چون باقی ۰ است.")
    : T(N(d.a)+" does not divide "+N(d.b)+", remainder "+N(d.r)+".", N(d.a)+" عدد "+N(d.b)+" را نمی‌شمارد، باقی "+N(d.r)+".");
  D.text(c, verdict, 80, eqY+150, {size:22, weight:"800", color: d.divides ? COL.gcd : COL.remainder});
  D.text(c, d.divides ? (N(d.a)+" | "+N(d.b)) : (N(d.a)+" ∤ "+N(d.b)), 80, eqY+188, {size:22, weight:"800", color:COL.ink});
  if(qHi){ /* labels already drawn */ }
}

function drawTree(c, node, x, y, w, reveal, depth, maxDepth){
  if(!node) return;
  const show = reveal >= depth / Math.max(1, maxDepth);
  if(!show && depth>0) return;
  const fill = node.leaf ? (node.prime ? COL.prime : "#d9c7a4") : "#fff9ee";
  const stroke = node.leaf ? (node.prime ? COL.prime : "#8a5a00") : "#f0b429";
  D.card(c, x-32, y, 64, 34, 10, fill, stroke);
  D.text(c, N(node.n), x, y+23, {size:16, weight:"800", align:"center", color: node.leaf && node.prime ? "#fff" : COL.ink});
  if(node.leaf) return;
  const childReveal = reveal;
  const dx = Math.max(w/4, 52);
  const lx = x - dx, rx = x + dx, cy = y + 62;
  if(childReveal >= (depth+1)/Math.max(1,maxDepth) - 0.02){
    D.arrow(c, x-10, y+40, lx, cy, COL.prime);
    D.arrow(c, x+10, y+40, rx, cy, COL.prime);
    drawTree(c, node.left, lx, cy, w/2, childReveal, depth+1, maxDepth);
    drawTree(c, node.right, rx, cy, w/2, childReveal, depth+1, maxDepth);
  }
}

function pathTree48A(){
  return {n:48, leaf:false,
    left:{n:2, leaf:true, prime:true},
    right:{n:24, leaf:false,
      left:{n:2, leaf:true, prime:true},
      right:{n:12, leaf:false,
        left:{n:2, leaf:true, prime:true},
        right:{n:6, leaf:false,
          left:{n:2, leaf:true, prime:true},
          right:{n:3, leaf:true, prime:true}}}}};
}
function pathTree48B(){
  return {n:48, leaf:false,
    left:{n:6, leaf:false, left:{n:2, leaf:true, prime:true}, right:{n:3, leaf:true, prime:true}},
    right:{n:8, leaf:false,
      left:{n:2, leaf:true, prime:true},
      right:{n:4, leaf:false, left:{n:2, leaf:true, prime:true}, right:{n:2, leaf:true, prime:true}}}};
}

function drawFactor(c, t){
  D.workshop(c, W, H);
  const bix = beatIndex(t, 1);
  const n = state.facN;
  D.text(c, T("Prime factorization", "تجزیه به عامل‌های اول"), 48, 44, {size:24, weight:"800", color:COL.ink});
  drawLegend(c, [
    {color:COL.prime, label:T("prime","اول")},
    {color:"#fff9ee", label:T("composite","مرکب")},
    {color:"#d9c7a4", label:T("1: neither","۱: هیچ‌کدام")}
  ], 48, 60);

  const demo = !state.facTouched && n===48;
  if(!demo){
    const tree = factorTree(n);
    const depth = treeDepth(tree);
    const reveal = (isSlides()||reduced()) ? 1 : D.progress(t, 1.0, 8.5);
    drawTree(c, tree, 420, 120, 560, Math.max(reveal, 0.2), 0, depth);
    D.formulaBar(c, 740, 140, 400, [
      N(n) + " = " + factorPretty(n),
      MathNT.isPrime(n) ? T("prime","اول") : T("composite","مرکب"),
      T("unique up to order","یکتا صرف‌نظر از ترتیب")
    ]);
    return;
  }

  const leftReveal = (isSlides()||reduced()) ? 1 : (bix>=1 ? D.progress(t, 4.0, 8.4) : D.progress(t, 0.6, 3.4)*0.4);
  const rightReveal = (isSlides()||reduced()) ? 1 : (bix>=2 ? D.progress(t, 9.0, 13.0) : 0);
  D.text(c, T("48 = 2 × 24", "۴۸ = ۲ × ۲۴"), 250, 108, {size:18, weight:"800", align:"center", color:COL.ink});
  drawTree(c, pathTree48A(), 250, 120, 400, Math.max(leftReveal, 0.15), 0, 5);
  if(rightReveal>0){
    D.text(c, T("48 = 6 × 8", "۴۸ = ۶ × ۸"), 820, 108, {size:18, weight:"800", align:"center", color:COL.ink});
    drawTree(c, pathTree48B(), 820, 120, 400, rightReveal, 0, 4);
  }
  D.card(c, 48, 530, 1104, 150, 18, COL.paper, "#e4dccb");
  D.text(c, "48 = 2 × 2 × 2 × 2 × 3 = 2⁴ × 3", 76, 582, {size:24, weight:"800", color:COL.ink});
  D.text(c, T("Both paths end at the same prime pile.", "هر دو مسیر به همان تودهٔ اول می‌رسند."), 76, 624, {size:20, weight:"800", color:COL.prime});
  const leaves = [2,2,2,2,3];
  leaves.forEach((p,i)=>{
    D.rr(c, 760+i*56, 600, 48, 42, 10);
    c.fillStyle = COL.prime; c.fill();
    D.text(c, N(p), 784+i*56, 628, {size:18, weight:"800", align:"center", color:"#fff"});
  });
}

function drawGcdFactors(c, t){
  D.workshop(c, W, H);
  const a = state.gcdA, b = state.gcdB;
  const bix = beatIndex(t, 3);
  const g = gcdFromFactors(a, b);
  D.text(c, T("GCD from prime factors", "ب‌م‌م از عامل‌های اول"), 48, 44, {size:24, weight:"800", color:COL.ink});
  drawLegend(c, [
    {color:COL.prime, label:T("prime","اول")},
    {color:COL.gcd, label:T("shared","مشترک")}
  ], 48, 60);

  const showB = (isSlides()||reduced()) ? 1 : (bix>=1 ? 1 : D.progress(t, 0.8, 3.4));
  const pairP = (isSlides()||reduced()) ? 1 : (bix>=2 ? D.progress(t, 8.4, 12.2) : 0);
  D.card(c, 60, 110, 520, 250, 18, COL.paper, "#e4dccb");
  D.card(c, 620, 110, 520, 250, 18, COL.paper, "#e4dccb");
  D.text(c, N(a)+" = "+factorPretty(a), 88, 160, {size:26, weight:"800", color:COL.ink});
  if(showB>0.2) D.text(c, N(b)+" = "+factorPretty(b), 648, 160, {size:26, weight:"800", color:COL.ink});

  function pile(factors, x, y, other){
    let px = x;
    const rest = other.slice();
    factors.forEach(p=>{
      const idx = rest.indexOf(p);
      const shared = idx !== -1 && pairP > 0.35;
      if(idx !== -1) rest.splice(idx,1);
      D.rr(c, px, y, 48, 42, 10);
      c.fillStyle = shared ? COL.gcd : COL.prime; c.fill();
      D.text(c, N(p), px+24, y+28, {size:18, weight:"800", align:"center", color:"#fff"});
      px += 56;
    });
  }
  const leavesA = MathNT.factorize(a).flatMap(f => Array(f.e).fill(f.p));
  const leavesB = MathNT.factorize(b).flatMap(f => Array(f.e).fill(f.p));
  pile(leavesA, 88, 200, leavesB);
  if(showB>0.2) pile(leavesB, 648, 200, leavesA);

  D.card(c, 60, 390, 1080, 270, 18, COL.paper, "#e4dccb");
  const parts = g.primes.map(p=>{
    const ea = (g.map[p]&&g.map[p].a)||0, eb = (g.map[p]&&g.map[p].b)||0;
    return p+"^min("+ea+","+eb+")";
  });
  if(pairP>0.2 || bix>=2){
    D.text(c, "gcd("+a+", "+b+") = "+(parts.join(" × ")||"1"), 88, 450, {size:24, weight:"800", color:COL.ink});
    D.text(c, "= "+(g.parts.join(" × ")||"1")+" = "+g.g, 88, 500, {size:28, weight:"800", color:COL.gcd});
  }
  if(bix>=4 || isSlides()){
    D.text(c, T("Factoring large numbers is slow. Euclid finds the same gcd without factoring.", "تجزیهٔ عددهای بزرگ کند است. اقلیدس همان ب‌م‌م را بی‌تجزیه پیدا می‌کند."), 88, 560, {size:18, weight:"800", color:"#334155"});
  }
}

function sieveLayout(limit){
  const nums = [];
  for(let n=2;n<=limit;n++) nums.push(n);
  const cols = limit <= 30 ? 6 : limit <= 56 ? 8 : 10;
  const rows = Math.ceil(nums.length / cols);
  const pileH = 122;
  const gridX = 34;
  const gridY = 84;
  const gridMaxW = 690;
  const gridMaxH = H - pileH - 16 - gridY;
  const cell = Math.max(28, Math.min(48, Math.floor(gridMaxW / cols), Math.floor(gridMaxH / rows)));
  return {
    nums: nums, cols: cols, rows: rows, cell: cell,
    gridX: gridX, gridY: gridY,
    pileX: 24, pileY: H - pileH - 8, pileW: W - 48, pileH: pileH
  };
}

function sieveCellBox(n, layout){
  const i = n - 2;
  const col = i % layout.cols, row = Math.floor(i / layout.cols);
  return {
    x: layout.gridX + col * layout.cell,
    y: layout.gridY + row * layout.cell,
    cx: layout.gridX + col * layout.cell + layout.cell / 2,
    cy: layout.gridY + row * layout.cell + layout.cell / 2
  };
}

function sievePileSlot(i, count, layout){
  const token = count > 18 ? 28 : 32;
  const gap = 6;
  const per = Math.max(8, Math.min(16, Math.floor((layout.pileW - 28) / (token + gap))));
  const col = i % per, row = Math.floor(i / per);
  return {
    x: layout.pileX + 16 + col * (token + gap),
    y: layout.pileY + 34 + row * (token + 4),
    s: token,
    cx: layout.pileX + 16 + col * (token + gap) + token / 2,
    cy: layout.pileY + 34 + row * (token + 4) + token / 2
  };
}

function drawSieveSlash(c, x, y, cell, progress, already){
  const p = clamp(progress, 0, 1);
  if(p <= 0) return;
  c.save();
  c.strokeStyle = already ? "#b08968" : "#d64545";
  c.lineWidth = already ? 1.8 : 2.3;
  c.lineCap = "round";
  const x1 = x + 8, y1 = y + cell - 8, x2 = x + cell - 8, y2 = y + 8;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(D.lerp(x1, x2, p), D.lerp(y1, y2, p));
  c.stroke();
  c.restore();
}

function drawPrimeToken(c, p, x, y, s, glow){
  c.save();
  if(glow){
    c.shadowColor = "rgba(245,184,46,.7)";
    c.shadowBlur = 16;
  }
  D.rr(c, x, y, s, s, 8);
  c.fillStyle = COL.prime; c.fill();
  c.shadowColor = "transparent";
  D.text(c, N(p), x + s/2, y + s/2 + 5, {size: Math.max(12, s*0.42), weight:"800", align:"center", color:"#fff"});
  c.restore();
}

function drawSieve(c, t){
  D.workshop(c, W, H);
  const limit = state.sieveN;
  const layout = sieveLayout(limit);
  const frame = currentSieveFrame(t);
  const inPile = {};
  frame.pile.forEach(p => { inPile[p] = true; });
  const flyingP = frame.fly ? frame.fly.p : null;

  D.text(c, T("Primes up to ","عددهای اول تا ")+N(limit), 34, 38, {size:24, weight:"800", color:COL.ink});
  D.text(c, T("√N ≈ ","√N ≈ ")+N(Math.sqrt(limit).toFixed(2))+"   ·   "+T("sieve primes ≤ √N, then collect the rest","اول‌های ≤ √N را غربال کنید، سپس بقیه را جمع کنید"), 34, 64, {size:15, weight:"800", color:"#5d6b7a"});

  layout.nums.forEach(n => {
    const box = sieveCellBox(n, layout);
    const x = box.x, y = box.y, cell = layout.cell;
    let fill = "#fffdf8", color = COL.ink, stroke = "#e4dccb", lw = 1.4;
    const crossed = !!frame.crossed[n];
    const kept = inPile[n] || (frame.done && MathNT.isPrime(n) && !crossed);
    if(crossed){ fill = "#f4efe6"; color = "#6b5e4e"; }
    else if(kept){ fill = COL.prime; color = "#fff"; stroke = COL.prime; }
    if(frame.scanN === n && !crossed){ stroke = "#d06a1c"; lw = 2.4; }
    if(frame.deem === n){ fill = "#f5b82e"; color = "#3a2a05"; stroke = "#b8860b"; lw = 2.6; }
    if(frame.active === n && (frame.phase === "select" || frame.phase === "sweep")){
      fill = "#f5b82e"; color = "#3a2a05"; stroke = "#1d4e89"; lw = 3;
    }
    if(frame.sweep && frame.sweep.currentM === n){
      stroke = frame.sweep.already ? "#b08968" : "#d06a1c";
      lw = 2.8;
      if(!crossed){ fill = "#fff4d6"; color = "#3a2a05"; }
    }
    if(frame.highlightRest && !crossed && MathNT.isPrime(n) && !inPile[n] && flyingP !== n){
      stroke = "#f0b429"; lw = 2.6;
      if(!kept){ fill = "#fff9ee"; }
    }
    D.rr(c, x+2, y+2, cell-4, cell-4, 8);
    c.fillStyle = fill; c.fill();
    c.strokeStyle = stroke; c.lineWidth = lw; c.stroke();
    if(frame.active === n && (frame.phase === "select" || frame.phase === "sweep")){
      c.save();
      c.strokeStyle = "rgba(29,78,137,.35)";
      c.lineWidth = 6;
      D.rr(c, x+1, y+1, cell-2, cell-2, 9);
      c.stroke();
      c.restore();
    }
    D.text(c, N(n), box.cx, box.cy + 5, {size: Math.max(11, cell*0.34), weight:"800", align:"center", color:color});
    if(crossed){
      const sweeping = frame.sweep && frame.sweep.currentM === n;
      drawSieveSlash(c, x, y, cell, sweeping ? frame.sweep.slash : 1, sweeping && frame.sweep.already);
    } else if(frame.sweep && frame.sweep.currentM === n && frame.sweep.already){
      drawSieveSlash(c, x, y, cell, frame.sweep.slash, true);
    }
  });

  const infoX = layout.gridX + layout.cols * layout.cell + 22;
  const infoW = Math.max(280, 1172 - infoX);
  const badge = sieveBadge(frame, limit);
  D.card(c, infoX, 84, infoW, 78, 14, "#fff9ee", "#f0b429");
  D.text(c, badge, infoX + 16, 128, {size: 16, weight:"800", color: COL.ink});

  const sieving = primesForSieve(limit);
  const lines = [
    T("N = ","N = ")+N(limit),
    T("sieve primes: ","اول‌های غربال: ")+sieving.map(N).join(", "),
    T("pile count: ","شمار توده: ")+N(frame.pile.length)
  ];
  if(frame.active) lines.push(T("active prime ","اول فعال ")+N(frame.active));
  if(frame.done) lines.push("π("+N(limit)+") = "+N(MathNT.primesUpTo(limit).length));
  D.formulaBar(c, infoX, 176, infoW, lines);
  drawLegend(c, [
    {color:"#f5b82e", label:T("active / new prime","اول فعال / تازه")},
    {color:"#efe7d8", label:T("crossed","خط‌خورده")},
    {color:COL.prime, label:T("in primes pile","در تودهٔ اول")}
  ], infoX, 176 + 28 + lines.length * 26 + 18);

  if(frame.cutoff){
    D.card(c, infoX, 430, infoW, 92, 14, "#f8fbff", "#d9e6f5");
    D.text(c, T("Any composite ≤ N has a prime factor ≤ √N.", "هر مرکب ≤ N عامل اولی ≤ √N دارد."), infoX+16, 466, {size:15, weight:"800", color:COL.ink});
    D.text(c, T("Unmarked leftovers are therefore prime.", "بازمانده‌های خط‌نخورده پس اول‌اند."), infoX+16, 494, {size:15, weight:"800", color:COL.prime});
  }

  D.card(c, layout.pileX, layout.pileY, layout.pileW, layout.pileH, 16, "#fffdf8", "#e4dccb");
  D.text(c, T("Primes", "اعداد اول"), layout.pileX + 16, layout.pileY + 24, {size:16, weight:"800", color:COL.ink});
  D.text(c, N(frame.pile.length)+" / "+N(MathNT.primesUpTo(limit).length), layout.pileX + layout.pileW - 16, layout.pileY + 24, {size:14, weight:"800", align:"right", color:"#5d6b7a"});
  frame.pile.forEach((p, i) => {
    if(flyingP === p) return;
    const slot = sievePileSlot(i, MathNT.primesUpTo(limit).length, layout);
    drawPrimeToken(c, p, slot.x, slot.y, slot.s, frame.done);
  });

  if(frame.fly){
    const p = frame.fly.p;
    const from = sieveCellBox(p, layout);
    const slotIndex = frame.pile.length;
    const slot = sievePileSlot(slotIndex, MathNT.primesUpTo(limit).length, layout);
    const u = frame.fly.u;
    const s = D.lerp(layout.cell - 8, slot.s, u);
    const x = D.lerp(from.cx, slot.cx, u) - s/2;
    const y = D.lerp(from.cy, slot.cy, u) - s/2 - Math.sin(u * Math.PI) * 28;
    drawPrimeToken(c, p, x, y, s, true);
  }
}

function drawTilesSynced(c, a, b, showSteps, highlight){
  let w = a, h = b;
  if(h>w){ const tmp=w; w=h; h=tmp; }
  const layers = MathNT.squareTiles(w, h);
  const scale = Math.min(520 / Math.max(1,w), 420 / Math.max(1,h));
  const ox = 60, oy = 100;
  D.card(c, ox-10, oy-10, w*scale+20, h*scale+20, 12, "#f4efe6", "#c9b89a");
  let x=0, y=0, rw=w, rh=h;
  const palette = [COL.divisor, "#2b6cb0", COL.gcd, COL.quotient, "#6a3fa0"];
  const nshow = clamp(showSteps, 0, layers.length);
  for(let i=0;i<nshow;i++){
    const layer = layers[i];
    const hot = highlight === i;
    for(let k=0;k<layer.count;k++){
      const sx = ox + (rw>=rh ? (x + k*rh)*scale : x*scale);
      const sy = oy + (rw>=rh ? y*scale : (y + k*rw)*scale);
      const side = layer.side * scale;
      D.rr(c, sx+2, sy+2, Math.max(2,side-4), Math.max(2,side-4), 6);
      c.fillStyle = palette[i % palette.length];
      c.globalAlpha = hot ? 0.96 : 0.82; c.fill(); c.globalAlpha = 1;
      if(side > 22) D.text(c, N(layer.side), sx+side/2, sy+side/2+6, {size: Math.max(12, side*0.22), weight:"800", align:"center", color:"#fff"});
    }
    if(rw>=rh){ x += layer.count*rh; rw = layer.remain; }
    else { y += layer.count*rw; rh = layer.remain; }
    if(rw>0 && rh>0){
      D.rr(c, ox + x*scale + 2, oy + y*scale + 2, Math.max(2,rw*scale-4), Math.max(2,rh*scale-4), 6);
      c.fillStyle = "rgba(214,69,69,.28)"; c.fill();
    }
  }
  return layers;
}

function drawEuclid(c, t){
  D.workshop(c, W, H);
  const pack = euclidPack(state.euA, state.euB);
  D.text(c, T("Euclidean tiling", "کاشی‌کاری اقلیدسی"), 48, 44, {size:24, weight:"800", color:COL.ink});
  if(!pack.ok){
    D.formulaBar(c, 80, 120, 700, [T("gcd(0, 0) is undefined", "gcd(0, 0) تعریف نشده است")]);
    return;
  }
  const bix = beatIndex(t, 4);
  let show = pack.steps.length;
  if(!isSlides() && !reduced() && state.euA===48 && state.euB===18){
    show = bix<=0 ? 0 : bix===1 ? 1 : bix===2 ? 2 : pack.steps.length;
  } else if(isSlides()){
    show = bix<=0 ? 0 : Math.min(pack.steps.length, bix);
  }
  const highlight = Math.max(0, show-1);
  const layers = drawTilesSynced(c, pack.a, pack.b, show, highlight);
  const lines = [];
  pack.steps.forEach((st,i)=>{
    if(i < show) lines.push(N(st.a)+" = "+N(st.q)+"·"+N(st.b)+" + "+N(st.r));
  });
  if(show >= pack.steps.length) lines.push("gcd("+N(pack.origA)+", "+N(pack.origB)+") = "+N(pack.g));
  if(pack.b===0) lines.unshift("gcd("+N(pack.origA)+", 0) = "+N(pack.g));
  const barH = D.formulaBar(c, 680, 100, 470, lines.length ? lines : [T("Press play to tile.", "برای کاشی‌کاری پخش را بزنید.")]);
  const invY = 116 + barH;
  D.card(c, 680, invY, 470, 200, 16, "#f8fbff", "#d9e6f5");
  D.text(c, "gcd(a, b) = gcd(b, a mod b)", 700, invY+36, {size:18, weight:"800", color:COL.ink});
  D.text(c, T("Common divisors of a and b", "مقسوم‌علیه‌های مشترک a و b"), 700, invY+70, {size:16, weight:"700"});
  D.text(c, T("also divide r = a − qb.", "باقی r = a − qb را هم می‌شمارند."), 700, invY+96, {size:16, weight:"700"});
  D.text(c, T("gcd(a, 0) = |a| for a ≠ 0", "gcd(a, 0) = |a| برای a ≠ 0"), 700, invY+132, {size:16, weight:"800", color:COL.gcd});
  D.text(c, T("gcd(0, 0) is left undefined", "gcd(0, 0) تعریف‌نشده می‌ماند"), 700, invY+164, {size:16, weight:"800", color:"#8a5a00"});
  if(layers && highlight>=0 && pack.steps[highlight]){
    const st = pack.steps[highlight];
    D.text(c, T("highlighted: remainder ","برجسته: باقی ")+N(st.r), 60, 560, {size:18, weight:"800", color:COL.remainder});
  }
}

function drawBezout(c, t){
  D.workshop(c, W, H);
  const pack = bezoutPack(state.bzA, state.bzB);
  D.text(c, T("Backward substitution", "جایگذاری بازگشتی"), 48, 44, {size:24, weight:"800", color:COL.ink});
  if(!pack.ok){
    D.formulaBar(c, 80, 120, 720, [T("gcd(0, 0) is undefined", "gcd(0, 0) تعریف نشده است")]);
    return;
  }
  const eu = euclidPack(state.bzA, state.bzB);
  const bix = beatIndex(t, 5);
  const showEq = (isSlides()||reduced()) ? eu.steps.length : Math.min(eu.steps.length, Math.max(1, bix+1));
  eu.steps.forEach((st,i)=>{
    if(i>=showEq) return;
    const hot = i === Math.min(bix, eu.steps.length-1);
    D.card(c, 60, 90+i*78, 540, 66, 14, hot ? "#fff9ee" : "#fff", hot ? "#f0b429" : "#e4dccb");
    D.text(c, N(st.a)+" = "+N(st.q)+" × "+N(st.b)+" + "+N(st.r), 84, 132+i*78, {size:24, weight:"800", color:COL.ink});
  });
  const right = [];
  const g = pack.g;
  if(state.bzA===48 && state.bzB===18){
    if(bix>=1 || isSlides()) right.push("6 = 18 − 12");
    if(bix>=2) right.push("12 = 48 − 2·18");
    if(bix>=3) right.push("6 = 18 − (48 − 2·18)", "6 = 3·18 − 48", "18·3 + 48·(−1) = 6");
  } else {
    right.push("gcd("+N(pack.a)+", "+N(pack.b)+") = "+N(g));
    right.push(N(pack.a)+"·("+N(pack.x)+") + "+N(pack.b)+"·("+N(pack.y)+") = "+N(pack.check));
  }
  const subP = (isSlides()||reduced()) ? 1 : D.progress(t, 8.2, 12.2);
  D.formulaBar(c, 640, 90, 510, right.length ? right : [T("Watch the remainders rewrite.", "بازنویسی باقی‌ها را ببینید.")]);
  D.card(c, 640, 360, 510, 280, 16, COL.paper, "#e4dccb");
  D.text(c, T("Live identity", "اتحاد زنده"), 664, 400, {size:18, weight:"800", color:COL.ink});
  D.text(c, N(pack.b)+"·("+N(pack.y)+") + "+N(pack.a)+"·("+N(pack.x)+")", 664, 450, {size:24, weight:"800", color:COL.ink});
  D.text(c, "= "+N(pack.check), 664, 496, {size:26, weight:"800", color: pack.check===pack.g ? COL.gcd : COL.remainder});
  D.text(c, T("gcd = ","ب‌م‌م = ")+N(pack.g), 664, 540, {size:20, weight:"800", color:COL.gcd});
  D.text(c, T("Another pair: add b/g to x and subtract a/g from y.", "جفت دیگر: b/g را به x بیفزایید و a/g را از y کم کنید."), 664, 584, {size:15, weight:"700"});
  if(subP>0){ /* substitution already listed by beat */ }
}

function draw(scene, t){
  if(scene===0) drawDiv(ctx, t);
  else if(scene===1) drawFactor(ctx, t);
  else if(scene===2) drawSieve(ctx, t);
  else if(scene===3) drawGcdFactors(ctx, t);
  else if(scene===4) drawEuclid(ctx, t);
  else drawBezout(ctx, t);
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
function totalSlides(){ return scenes.reduce((n,s)=> n + s.beats.length, 0); }
function slideNumber(){
  let n = 0;
  for(let i=0;i<sceneIndex;i++) n += scenes[i].beats.length;
  return n + currentBeatIndex() + 1;
}

function isolateEn(html){
  return html.replace(/<span class='math'>/g, "<span class='math' dir='ltr'>").replace(/<p class='math'>/g, "<p class='math' dir='ltr'>");
}

function renderNotes(){
  const s = scenes[sceneIndex];
  document.documentElement.style.setProperty("--accent", COLORS[sceneIndex % COLORS.length]);
  document.getElementById("kicker").textContent = U().sceneOf(sceneIndex+1) + " · " + U().groups[s.group];
  document.getElementById("sceneTitle").textContent = lang==="fa" ? FA_TITLE[sceneIndex] : s.title;
  beatsEl.innerHTML = s.beats.map((b,i)=>{
    let html = lang==="fa" ? FA_BEATS[sceneIndex][i] : isolateEn(b.html);
    if(sceneIndex===0) html = liveDivBeat(html, i);
    if(sceneIndex===2) html = liveSieveBeat(html, i);
    return '<div class="beat '+(b.cls||"")+'" data-i="'+i+'">'+html+'</div>';
  }).join("");
  updateBeats();
  renderParams();
  [...chapters.children].forEach((el,i)=> el.setAttribute("aria-current", i===sceneIndex ? "true" : "false"));
  if(isMobile()){ mBuildDots(); mApplyView(); mSyncCaption(); mScrollPill(); }
}

function syncDivDemo(){
  if(sceneIndex !== 0 || state.divTouched) return;
  const bix = beatIndex(sceneTime, 0);
  const wantA = bix >= 2 ? 5 : 3;
  if(state.divB !== 12 || state.divA !== wantA){
    state.divB = 12; state.divA = wantA;
    const bEl = document.getElementById("divB");
    const aEl = document.getElementById("divA");
    if(bEl) bEl.value = "12";
    if(aEl) aEl.value = String(wantA);
  }
}

function updateBeats(){
  syncDivDemo();
  const s = scenes[sceneIndex];
  let latest = null;
  beatsEl.querySelectorAll(".beat").forEach((node,i)=>{
    const on = sceneTime >= s.beats[i].at;
    node.classList.toggle("on", on);
    if(on) latest = node;
  });
  if(latest && latest.dataset.seen !== "1"){
    latest.dataset.seen = "1";
    if(!isMobile()) latest.scrollIntoView({block:"nearest"});
  }
  mSyncCaption();
}

function pauseForParam(){
  playing = false; updatePlayBtn();
  drawScene();
}

function field(id, label, value){
  const shown = (state.invalid && state.invalid[id] != null) ? state.invalid[id] : value;
  const bad = !!(state.invalid && Object.prototype.hasOwnProperty.call(state.invalid, id));
  return '<label class="num-field"><span>'+label+'</span><input id="'+id+'" type="number" inputmode="numeric" value="'+shown+'"'+(bad?' aria-invalid="true" class="is-invalid"':'')+'></label>';
}

function clearInvalid(){
  state.err = "";
  state.invalid = {};
}

function applyInvalidChrome(shake){
  paramsEl.querySelectorAll("input[type=number]").forEach(inp=>{
    const bad = !!(state.invalid && Object.prototype.hasOwnProperty.call(state.invalid, inp.id));
    inp.classList.toggle("is-invalid", bad);
    if(bad) inp.setAttribute("aria-invalid", "true");
    else inp.removeAttribute("aria-invalid");
    if(bad && shake){
      inp.classList.remove("is-invalid");
      void inp.offsetWidth;
      inp.classList.add("is-invalid");
    }
  });
  let box = document.getElementById("inputWarn");
  if(state.err){
    if(!box){
      box = document.createElement("div");
      box.id = "inputWarn";
      box.className = "err";
      box.setAttribute("role", "alert");
      const sim = document.getElementById("simBtn");
      if(sim && sim.parentNode) sim.parentNode.parentNode.insertBefore(box, sim.parentNode);
      else paramsEl.appendChild(box);
    }
    box.innerHTML = '<span class="warn-ico" aria-hidden="true">!</span><span>'+state.err+'</span>';
  } else if(box){
    box.remove();
  }
}

function rejectInputs(invalidMap, msg){
  state.invalid = invalidMap;
  state.err = msg;
  applyInvalidChrome(true);
}

function renderParams(){
  const sid = scenes[sceneIndex].id;
  let html = "";
  state.err = state.err || "";
  if(sid==="div"){
    html += '<div class="legend-mini"><span><i class="sw" style="background:'+COL.divisor+'"></i>'+T("divisor","مقسوم‌علیه")+'</span><span><i class="sw" style="background:'+COL.remainder+'"></i>'+T("remainder","باقی")+'</span></div>';
    html += '<div class="ctrl-bar"><div class="num-row">'+field("divB", T("Dividend b","مقسوم b"), state.divB)+field("divA", T("Divisor a","مقسوم‌علیه a"), state.divA)+'</div>';
    html += '<div class="picks" data-scope="div"><button type="button" id="chapterReset">'+T("Reset","بازنشانی")+'</button></div></div>';
  } else if(sid==="factor"){
    html += '<div class="ctrl-bar"><div class="num-row one">'+field("facN", T("Number n","عدد n"), state.facN)+'</div>';
    html += '<div class="picks" data-scope="factor"><button type="button" id="factorReset">'+T("Reset","بازنشانی")+'</button></div></div>';
  } else if(sid==="sieve"){
    html += '<label class="param"><span>'+T("Limit N","حد N")+'</span><input type="range" id="sieveN" min="20" max="100" step="1" value="'+state.sieveN+'"><output id="sieveNOut">'+N(state.sieveN)+'</output></label>';
    html += '<div class="picks" data-scope="sieve"><button type="button" id="sievePrev" >'+T("Prev step","گام قبل")+'</button><button type="button" id="sieveNext">'+T("Next step","گام بعد")+'</button><button type="button" id="sieveReset">'+T("Reset","بازنشانی")+'</button></div>';
  } else if(sid==="gcdfact"){
    html += '<div class="ctrl-bar"><div class="num-row">'+field("gcdA", "a", state.gcdA)+field("gcdB", "b", state.gcdB)+'</div>';
    html += '<div class="picks" data-scope="gcdfact"><button type="button" id="gcdReset">'+T("Reset","بازنشانی")+'</button></div></div>';
  } else if(sid==="euclid"){
    html += '<div class="ctrl-bar"><div class="num-row">'+field("euA", "a", state.euA)+field("euB", "b", state.euB)+'</div>';
    html += '<div class="picks" data-scope="euclid"><button type="button" data-eu="48,18">48, 18</button><button type="button" data-eu="18,0">18, 0</button><button type="button" data-eu="0,0">0, 0</button></div></div>';
  } else if(sid==="bezout"){
    html += '<div class="ctrl-bar"><div class="num-row">'+field("bzA", "a", state.bzA)+field("bzB", "b", state.bzB)+'</div>';
    html += '<div class="picks" data-scope="bezout"><button type="button" data-bz="48,18">48, 18</button><button type="button" data-bz="18,48">18, 48</button><button type="button" data-bz="7,26">7, 26</button></div></div>';
    const pack = bezoutPack(state.bzA, state.bzB);
    if(pack.ok){
      html += '<p class="math bz-live" dir="ltr">x = '+pack.x+', y = '+pack.y+' · '+pack.b+'·('+pack.y+') + '+pack.a+'·('+pack.x+') = '+pack.check+'</p>';
    }
    const nextHref = (window.HesabanNav && HesabanNav.withLang) ? HesabanNav.withLang("../congruences/index.html", lang) : "../congruences/index.html?lang="+lang;
    html += '<div class="ctrl-bar handoff"><p>'+U().nextHandoffNote+'</p><a class="btn small solid" id="nextLessonBtn" href="'+nextHref+'">'+U().nextLesson+'</a></div>';
  }
  html += '<div class="side-actions"><button class="btn small solid" id="simBtn" type="button">'+U().replay+'</button></div>';
  paramsEl.innerHTML = html;
  bindParams();
  applyInvalidChrome(false);
}

function setErr(msg){ state.err = msg || ""; if(!msg) state.invalid = {}; }

function bindParams(){
  const sim = document.getElementById("simBtn");
  if(sim) sim.addEventListener("click", ()=>{ Snd.unlock(); restartScene(); });

  const divB = document.getElementById("divB");
  const divA = document.getElementById("divA");
  function applyDiv(){
    const b = parseIntSafe(divB.value, 0, 60);
    const a = parseIntSafe(divA.value, 1, 24);
    if(b==null || a==null){
      const bad = {};
      if(b==null) bad.divB = divB.value;
      if(a==null) bad.divA = divA.value;
      rejectInputs(bad, T("Use b in 0…60 and a in 1…24.","b را در ۰…۶۰ و a را در ۱…۲۴ بگذارید."));
      return;
    }
    clearInvalid(); state.divB = b; state.divA = a; state.divTouched = true;
    pauseForParam();
    const keep = document.activeElement && document.activeElement.id;
    renderNotes();
    if(keep && document.getElementById(keep)) document.getElementById(keep).focus();
  }
  if(divB){ divB.addEventListener("change", applyDiv); divB.addEventListener("input", applyDiv); }
  if(divA){ divA.addEventListener("change", applyDiv); divA.addEventListener("input", applyDiv); }
  const chapterReset = document.getElementById("chapterReset");
  if(chapterReset) chapterReset.addEventListener("click", ()=>{
    state.divB = 12; state.divA = 3; state.divTouched = false; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });

  const facN = document.getElementById("facN");
  function applyFac(){
    const n = parseIntSafe(facN.value, 2, 360);
    if(n==null){
      rejectInputs({facN: facN.value}, T("Use an integer from 2 to 360.","عدد صحیح از ۲ تا ۳۶۰ وارد کنید."));
      return;
    }
    clearInvalid(); state.facN = n; state.facTouched = n !== 48; pauseForParam();
    const keep = document.activeElement && document.activeElement.id;
    renderNotes();
    if(keep && document.getElementById(keep)) document.getElementById(keep).focus();
  }
  if(facN){ facN.addEventListener("change", applyFac); facN.addEventListener("input", applyFac); }
  const factorReset = document.getElementById("factorReset");
  if(factorReset) factorReset.addEventListener("click", ()=>{
    clearInvalid(); state.facN = 48; state.facTouched = false; pauseForParam(); restartScene(); renderNotes();
  });

  const gcdA = document.getElementById("gcdA");
  const gcdB = document.getElementById("gcdB");
  function applyGcd(){
    const a = parseIntSafe(gcdA.value, 2, 360);
    const b = parseIntSafe(gcdB.value, 2, 360);
    if(a==null || b==null){
      const bad = {};
      if(a==null) bad.gcdA = gcdA.value;
      if(b==null) bad.gcdB = gcdB.value;
      rejectInputs(bad, T("Use integers from 2 to 360.","عدد صحیح از ۲ تا ۳۶۰ وارد کنید."));
      return;
    }
    clearInvalid(); state.gcdA = a; state.gcdB = b; pauseForParam();
    const keep = document.activeElement && document.activeElement.id;
    renderNotes();
    if(keep && document.getElementById(keep)) document.getElementById(keep).focus();
  }
  if(gcdA){ gcdA.addEventListener("change", applyGcd); gcdA.addEventListener("input", applyGcd); }
  if(gcdB){ gcdB.addEventListener("change", applyGcd); gcdB.addEventListener("input", applyGcd); }
  const gcdReset = document.getElementById("gcdReset");
  if(gcdReset) gcdReset.addEventListener("click", ()=>{
    clearInvalid(); state.gcdA = 48; state.gcdB = 18; pauseForParam(); restartScene(); renderNotes();
  });

  const sieveN = document.getElementById("sieveN");
  if(sieveN) sieveN.addEventListener("input", ()=>{
    state.sieveN = Number(sieveN.value);
    state.sieveStep = 0; state.sieveAuto = true;
    rebuildSieveTimeline();
    sceneTime = 0; prevTime = 0;
    document.getElementById("sieveNOut").textContent = N(state.sieveN);
    pauseForParam(); renderNotes();
  });
  const sievePrev = document.getElementById("sievePrev");
  const sieveNext = document.getElementById("sieveNext");
  const sieveReset = document.getElementById("sieveReset");
  if(sievePrev) sievePrev.addEventListener("click", ()=>{ state.sieveAuto=false; state.sieveStep=Math.max(0, state.sieveStep-1); pauseForParam(); renderParams(); });
  if(sieveNext) sieveNext.addEventListener("click", ()=>{
    const max = primesForSieve(state.sieveN).length;
    state.sieveAuto=false; state.sieveStep=Math.min(max, state.sieveStep+1); pauseForParam(); renderParams();
  });
  if(sieveReset) sieveReset.addEventListener("click", ()=>{
    clearInvalid(); state.sieveN=50; state.sieveAuto=true; state.sieveStep=0;
    rebuildSieveTimeline(); pauseForParam(); restartScene(); renderNotes();
  });

  const euA = document.getElementById("euA");
  const euB = document.getElementById("euB");
  function applyEu(){
    const a = parseIntSafe(euA.value, 0, 240);
    const b = parseIntSafe(euB.value, 0, 240);
    if(a==null || b==null){
      const bad = {};
      if(a==null) bad.euA = euA.value;
      if(b==null) bad.euB = euB.value;
      rejectInputs(bad, T("Use integers from 0 to 240.","عدد صحیح از ۰ تا ۲۴۰ وارد کنید."));
      return;
    }
    clearInvalid(); state.euA=a; state.euB=b; pauseForParam();
    const keep = document.activeElement && document.activeElement.id;
    renderNotes();
    if(keep && document.getElementById(keep)) document.getElementById(keep).focus();
  }
  if(euA){ euA.addEventListener("change", applyEu); euA.addEventListener("input", applyEu); }
  if(euB){ euB.addEventListener("change", applyEu); euB.addEventListener("input", applyEu); }
  paramsEl.querySelectorAll("[data-eu]").forEach(btn=> btn.addEventListener("click", ()=>{
    const p = btn.dataset.eu.split(",").map(Number); clearInvalid(); state.euA=p[0]; state.euB=p[1]; pauseForParam(); renderNotes();
  }));

  const bzA = document.getElementById("bzA");
  const bzB = document.getElementById("bzB");
  function applyBz(){
    const a = parseIntSafe(bzA.value, -240, 240);
    const b = parseIntSafe(bzB.value, -240, 240);
    if(a==null || b==null || (a===0 && b===0)){
      const bad = {};
      if(a==null || (a===0 && b===0)) bad.bzA = bzA.value;
      if(b==null || (a===0 && b===0)) bad.bzB = bzB.value;
      rejectInputs(bad, T("Use integers from −240 to 240, not both zero.","عدد صحیح از ۲۴۰− تا ۲۴۰، نه هر دو صفر."));
      return;
    }
    clearInvalid(); state.bzA=a; state.bzB=b; pauseForParam();
    const keep = document.activeElement && document.activeElement.id;
    renderNotes();
    if(keep && document.getElementById(keep)) document.getElementById(keep).focus();
  }
  if(bzA){ bzA.addEventListener("change", applyBz); bzA.addEventListener("input", applyBz); }
  if(bzB){ bzB.addEventListener("change", applyBz); bzB.addEventListener("input", applyBz); }
  paramsEl.querySelectorAll("[data-bz]").forEach(btn=> btn.addEventListener("click", ()=>{
    const p = btn.dataset.bz.split(",").map(Number); clearInvalid(); state.bzA=p[0]; state.bzB=p[1]; pauseForParam(); renderNotes();
  }));
}

function updatePlayBtn(){
  if(Player) Player.updatePlayBtn(playing);
}

function resize(){
  const wrap = canvas.parentElement;
  const rect = wrap.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  canvas._dpr = dpr; canvas._cssW = rect.width; canvas._cssH = rect.height;
  drawScene();
}

function paintStage(){ draw(sceneIndex, sceneTime); }

function drawScene(){
  const v = mEffectiveView();
  const dpr = canvas._dpr || 1;
  const cssW = canvas._cssW || canvas.clientWidth;
  const cssH = canvas._cssH || canvas.clientHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  if(v === "full"){
    const s = Math.min(cssW / W, cssH / H);
    const ox = (cssW - W*s)/2, oy = (cssH - H*s)/2;
    ctx.setTransform(dpr*s, 0, 0, dpr*s, dpr*ox, dpr*oy);
    paintStage();
  } else {
    const r = M_CROPS[sceneIndex][v];
    const s = Math.min(cssW / r[2], cssH / r[3]);
    const ox = (cssW - r[2]*s)/2 - r[0]*s;
    const oy = (cssH - r[3]*s)/2 - r[1]*s;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, cssW, cssH); ctx.clip();
    ctx.setTransform(dpr*s, 0, 0, dpr*s, dpr*ox, dpr*oy);
    ctx.beginPath(); ctx.rect(r[0], r[1], r[2], r[3]); ctx.clip();
    paintStage();
    ctx.restore();
  }
  const dur = scenes[sceneIndex].dur;
  prog.style.width = (clamp(sceneTime/dur,0,1)*100) + "%";
  const mm = (sec)=>{
    sec = Math.max(0, sec);
    return Math.floor(sec/60) + ":" + String(Math.floor(sec%60)).padStart(2,"0");
  };
  const tt = mm(sceneTime) + " / " + mm(dur);
  const slides = Player.strings(lang);
  timeLabel.textContent = isSlides() ? slides.slideOf(slideNumber(), totalSlides()) : ((lang==="fa" ? faNum(tt) : tt) + "  ·  " + U().sceneTag(sceneIndex+1));
  updateBeats();
}

function fireSounds(from, to){
  scenes[sceneIndex].beats.forEach((b,i)=>{
    if(b.at > from && b.at <= to){
      if(i===scenes[sceneIndex].beats.length-1) Snd.chime();
      else if(i%2===0) Snd.tick();
      else Snd.pluck(i);
    }
  });
}

function tick(ts){
  if(!loopOn || isSlides()){ loopOn = false; return; }
  if(!lastTs) lastTs = ts;
  let dt = (ts - lastTs)/1000;
  lastTs = ts;
  dt = clamp(dt, 0, 0.05) * speedMul();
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
  drawScene();
  rafId = requestAnimationFrame(tick);
}
function stopLoop(){ loopOn = false; if(rafId){ cancelAnimationFrame(rafId); rafId = 0; } }
function startLoop(){ if(loopOn || isSlides()) return; loopOn = true; lastTs = 0; rafId = requestAnimationFrame(tick); }

function goScene(i, autoplay){
  sceneIndex = (i + scenes.length) % scenes.length;
  sceneTime = 0; prevTime = 0; playing = !!autoplay;
  if(scenes[sceneIndex].id==="sieve"){ state.sieveAuto = true; rebuildSieveTimeline(); }
  renderNotes(); updatePlayBtn(); Snd.reveal(); drawScene();
}
function goSlide(si, bi){
  sceneIndex = clamp(si, 0, scenes.length-1);
  const maxBeat = scenes[sceneIndex].beats.length - 1;
  bi = clamp(bi, 0, maxBeat);
  sceneTime = keyframeTime(sceneIndex, bi);
  prevTime = sceneTime; playing = false;
  renderNotes(); updatePlayBtn(); drawScene();
}
function stepSlide(dir){
  let si = sceneIndex, bi = currentBeatIndex() + dir;
  if(bi >= scenes[si].beats.length){ if(si >= scenes.length-1) return; si += 1; bi = 0; }
  else if(bi < 0){ if(si <= 0) return; si -= 1; bi = scenes[si].beats.length - 1; }
  Snd.unlock(); goSlide(si, bi);
}
function stepBeat(dir){
  let si = sceneIndex, bi = currentBeatIndex() + dir;
  if(bi >= scenes[si].beats.length){ if(si >= scenes.length-1) return; si += 1; bi = 0; }
  else if(bi < 0){ if(si <= 0) return; si -= 1; bi = scenes[si].beats.length - 1; }
  Snd.unlock();
  if(isSlides()){ goSlide(si, bi); return; }
  if(si !== sceneIndex){
    sceneIndex = si;
    if(scenes[sceneIndex].id==="sieve"){ state.sieveAuto = true; rebuildSieveTimeline(); }
    renderNotes();
  }
  sceneTime = scenes[si].beats[bi].at;
  prevTime = sceneTime;
  playing = false;
  updatePlayBtn();
  drawScene();
}
function restartScene(){
  if(scenes[sceneIndex].id==="sieve"){ state.sieveAuto = true; state.sieveStep = 0; rebuildSieveTimeline(); }
  if(isSlides()){ sceneTime = keyframeTime(sceneIndex, currentBeatIndex()); playing = false; updatePlayBtn(); drawScene(); return; }
  sceneTime = 0; prevTime = 0; playing = true; updatePlayBtn();
}

function applyPageChrome(){
  const u = U();
  document.title = u.docTitle;
  document.querySelector(".eyebrow").textContent = u.eyebrow;
  document.querySelector("h1").textContent = u.h1;
  document.querySelector(".sub").textContent = u.sub;
  [...chapters.children].forEach((el,i)=>{
    el.querySelector(".num").textContent = lang==="fa" ? faNum(i+1) : String(i+1);
    el.querySelector(".pname").textContent = lang==="fa" ? FA_SHORT[i] : scenes[i].short;
    el.querySelector(".tag").textContent = u.groups[scenes[i].group];
  });
  mChrome();
}

function setLang(next){
  lang = next === "fa" ? "fa" : "en";
  applyPageChrome(); renderNotes(); drawScene();
}
function setViewMode(next){
  viewMode = next === "slides" ? "slides" : "animate";
  if(isSlides()){ playing = false; stopLoop(); goSlide(sceneIndex, currentBeatIndex()); }
  else { stopLoop(); sceneTime = 0; prevTime = 0; playing = false; renderNotes(); updatePlayBtn(); startLoop(); drawScene(); }
}

/* mobile chrome */
const mMQ = window.matchMedia("(max-width: 768px)");
const isMobile = ()=> mMQ.matches;
const M_TXT = {
  en:{full:"Full", anim:"Animation", graph:"Graph", notes:"Notes", controls:"Controls", expand:"Expand graphic", close:"Close", prevBeat:"Previous note", nextBeat:"Next note", views:"Graphic view"},
  fa:{full:"کامل", anim:"انیمیشن", graph:"نمودار", notes:"یادداشت", controls:"کنترل‌ها", expand:"بزرگ‌نمایی تصویر", close:"بستن", prevBeat:"یادداشت قبلی", nextBeat:"یادداشت بعدی", views:"نمای تصویر"}
};
const MT = ()=> M_TXT[lang] || M_TXT.en;
const M_CROPS = scenes.map(()=>null);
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
function mEffectiveView(){ return "full"; }
function mApplyView(){
  mViewbar.querySelectorAll(".m-views button").forEach(b=>{
    b.disabled = b.dataset.v !== "full";
    b.setAttribute("aria-pressed", b.dataset.v==="full" ? "true" : "false");
  });
  mViewbar.querySelector(".m-views").style.visibility = "hidden";
  resizeSoon();
}
function resizeSoon(){ /* resize called separately */ }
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
  const n = scenes[sceneIndex].beats.length;
  if(mDots.children.length !== n) mBuildDots();
  let latest = -1;
  for(let i=0;i<n;i++) if(sceneTime >= scenes[sceneIndex].beats[i].at) latest = i;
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
  mBeatShown = -2; mSyncCaption();
}
function mSetExpanded(on){
  mExpanded = !!on && isMobile();
  canvasCard.classList.toggle("m-expanded", mExpanded);
  requestAnimationFrame(()=>{ resize(); drawScene(); });
}
mViewbar.querySelector(".m-expand").addEventListener("click", ()=> mSetExpanded(true));
mClose.addEventListener("click", ()=> mSetExpanded(false));
mCapbar.querySelectorAll(".m-tabs button").forEach(b=> b.addEventListener("click", ()=>{ mTab = b.dataset.t; mApplyTab(); }));
mCapbar.querySelector(".m-bp").addEventListener("click", ()=>{ if(isSlides()) stepSlide(-1); else { mBeatManual = Math.max(0, (mCapbar._idx||0) - 1); mSyncCaption(); } });
mCapbar.querySelector(".m-bn").addEventListener("click", ()=>{ if(isSlides()) stepSlide(1); else { mBeatManual = Math.min(scenes[sceneIndex].beats.length-1, (mCapbar._idx||0) + 1); mSyncCaption(); } });
window.addEventListener("keydown", (e)=>{ if(e.key === "Escape" && mExpanded) mSetExpanded(false); });
if(mMQ.addEventListener) mMQ.addEventListener("change", ()=>{ if(!isMobile() && mExpanded) mSetExpanded(false); mApplyView(); mSyncCaption(); mScrollPill(); });
if(window.ResizeObserver){ new ResizeObserver(()=>{ resize(); }).observe(canvasWrap); }

scenes.forEach((s,i)=>{
  const b = document.createElement("button");
  b.className = "pill";
  b.style.setProperty("--pc", COLORS[i % COLORS.length]);
  b.innerHTML = '<span class="num">'+(i+1)+'</span><span class="pname">'+s.short+'</span><span class="tag">'+s.group+'</span>';
  b.addEventListener("click", ()=>{ Snd.unlock(); if(isSlides()) goSlide(i, 0); else goScene(i, false); });
  chapters.appendChild(b);
});

playBtn.addEventListener("click", ()=>{
  Snd.unlock();
  const dur = scenes[sceneIndex].dur;
  if(!playing && sceneTime >= dur - 0.01){
    if(autoAdvance && sceneIndex < scenes.length-1) goScene(sceneIndex+1, true);
    else { sceneTime = 0; prevTime = 0; playing = true; }
  } else playing = !playing;
  updatePlayBtn();
});
document.getElementById("replayBtn").addEventListener("click", ()=>{
  Snd.unlock();
  if(scenes[sceneIndex].id==="sieve"){ state.sieveAuto = true; state.sieveStep = 0; rebuildSieveTimeline(); }
  sceneTime = 0; prevTime = 0; playing = true; updatePlayBtn();
});
document.getElementById("prevBtn").addEventListener("click", ()=>{ Snd.unlock(); goScene(sceneIndex-1, false); });
document.getElementById("nextBtn").addEventListener("click", ()=>{ Snd.unlock(); goScene(sceneIndex+1, false); });
document.getElementById("autoAdv").addEventListener("change", (e)=>{ autoAdvance = e.target.checked; });
window.addEventListener("resize", resize);

Player.bindPage({
  sound: Snd,
  onLang: function(next){ setLang(next); },
  onMode: function(next){ setViewMode(next); },
  onSpeed: function(){ drawScene(); },
  onSound: function(){},
  onBeat: function(dir){ stepBeat(dir); }
});

window.__HESABAN_DIV = {
  state: state,
  scenes: scenes,
  divmod: divmod,
  sieveSnapshot: sieveSnapshot,
  sieveFrameAt: sieveFrameAt,
  sieveSlideFrame: sieveSlideFrame,
  sieveManualFrame: sieveManualFrame,
  buildSieveTimeline: buildSieveTimeline,
  primesForSieve: primesForSieve,
  euclidPack: euclidPack,
  bezoutPack: bezoutPack,
  get sceneIndex(){ return sceneIndex; },
  get sceneTime(){ return sceneTime; },
  seek: function(t){ sceneTime = Math.max(0, Number(t)||0); prevTime = sceneTime; playing = false; updatePlayBtn(); drawScene(); },
  controls: function(){ return paramsEl.innerHTML; }
};

lang = Player.lang;
viewMode = Player.mode;
rebuildSieveTimeline();
applyPageChrome();
renderNotes();
resize();
updatePlayBtn();
if(isSlides()) goSlide(sceneIndex, currentBeatIndex());
else { drawScene(); startLoop(); }
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>drawScene());
})();
