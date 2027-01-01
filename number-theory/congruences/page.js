(function(){
"use strict";

const MathNT = window.NTMath;
const D = window.NTDraw;
const Player = window.HesabanPlayer;
const W = 1200, H = 720;
const COLORS = ["#1d4e89","#0e8a86","#6a3fa0","#d06a1c","#2e7d46","#1f6aa5","#b45309"];
const COL = {
  residue:"#1d4e89", current:"#123056", target:"#f5b82e", match:"#1f9d55",
  conflict:"#d64545", visit:"#0e8a86", ink:"#123056", paper:"#fffdf8", gold:"#b8860b"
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
  c1a: 19, c1n: 11, c1Touched: false,
  c2a: 7, c2n: 11, c2Touched: false,
  c3a: 7, c3n: 11, c3Touched: false,
  c4a: 7, c4b: 3, c4n: 11, c4Touched: false,
  c5clocks: 2, c5tick: 0, c5Touched: false,
  c6mods: [3,5,7], c6rems: [2,3,2],
  c7m: 6, c7n: 4, c7a: 1, c7b: 3, c7Touched: false,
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
function parseIntSafe(v, min, max){
  const n = Number(v);
  if(!Number.isFinite(n)) return null;
  const i = Math.trunc(n);
  if(i < min || i > max) return null;
  return i;
}
function signed(n){ return n < 0 ? "−"+Math.abs(n) : String(n); }
function signedN(n){ return lang==="fa" ? faNum(signed(n)) : signed(n); }

function U(){
  return lang==="fa" ? {
    docTitle:"همنهشتی و قضیه باقی‌مانده چینی — حسابان",
    eyebrow:"نظریه اعداد · ساعت، وارون و باقی چینی",
    h1:"همنهشتی و قضیه باقی‌مانده چینی",
    sub:"خط عدد را روی ساعت بپیچید، با مانده‌ها حساب کنید، ضرب را وارون کنید، و یک تیک را از چند باقی بازسازی کنید.",
    sceneOf:(i)=>"صحنهٔ "+faNum(i)+" از "+faNum(7),
    sceneTag:(i)=>"صحنهٔ "+faNum(i)+"/"+faNum(7),
    groups:{Class:"کلاس", Arith:"حساب", Inv:"وارون", Lin:"خطی", Crt:"باقی چینی", Build:"ساخت", Share:"مشترک"},
    prevLesson:"→ بخش‌پذیری", nextLesson:"فرما و اویلر ←",
    nextHandoff:"درس بعد: فرما و اویلر",
    nextHandoffNote:"توان‌های دوره‌ای در درس فرما و اویلر می‌آیند.",
    replay:"پخش دوبارهٔ این صحنه"
  } : {
    docTitle:"Congruences & the Chinese Remainder Theorem — Hesaban",
    eyebrow:"Number theory · clocks, inverses, and CRT",
    h1:"Congruences & the Chinese Remainder Theorem",
    sub:"Wrap a number line onto a clock, compute with residues, invert multiplication, and rebuild a tick from several remainders.",
    sceneOf:(i)=>"Scene "+i+" of 7",
    sceneTag:(i)=>"scene "+i+"/7",
    groups:{Class:"Classes", Arith:"Arithmetic", Inv:"Inverses", Lin:"Linear", Crt:"CRT", Build:"Build", Share:"Shared"},
    prevLesson:"← Divisibility", nextLesson:"Fermat & Euler →",
    nextHandoff:"Next lesson: Fermat & Euler",
    nextHandoffNote:"Periodic powers continue in Fermat & Euler.",
    replay:"Replay this scene"
  };
}

function divmodSigned(a, n){
  n = Math.abs(n|0);
  const r = MathNT.mod(a, n);
  const q = (a - r) / n;
  return {a:a, n:n, q:q, r:r};
}

function congruent(a, b, n){
  return MathNT.mod(a - b, n) === 0;
}

function ch5Pack(){
  if(state.c5clocks === 3) return {mods:[3,5,7], rems:[2,3,2]};
  return {mods:[3,5], rems:[2,3]};
}

function nextMatchAfter(tick, rems, mods){
  const sol = MathNT.crtSystem(rems, mods);
  if(!sol.ok) return null;
  const N = sol.N;
  let x = sol.x;
  if(x <= tick) x += N * Math.ceil((tick + 1 - x) / N);
  return x;
}

function liveC6(){
  const mods = state.c6mods.slice();
  const rems = state.c6rems.map((r,i)=> MathNT.mod(r, mods[i]));
  const coprime = MathNT.pairwiseCoprime(mods);
  const selectors = MathNT.crtSelectors(mods);
  const system = MathNT.crtSystem(rems, mods);
  return {mods:mods, rems:rems, coprime:coprime, selectors:selectors, system:system};
}

const scenes = [
  {id:"class", short:"Class", group:"Class", dur:20, title:"Congruence & Equivalence Classes",
    beats:[
      {at:0, html:"<h3>Same remainder, same class</h3><p>"+M("a ≡ b (mod n)")+" iff "+M("a")+" and "+M("b")+" share the least nonnegative remainder, iff "+M("n | (a − b)")+", iff "+M("a − b = kn")+".</p>"},
      {at:4.6, html:"<h3>Calculation versus relation</h3><p>"+M("19 mod 11 = 8")+" is a remainder. "+M("−3 ≡ 8 ≡ 19 (mod 11)")+" says these integers land together.</p>"},
      {at:9.4, html:"<h3>Three names, one seat</h3><p>"+M("−3 = (−1)·11 + 8")+", "+M("8 = 0·11 + 8")+", "+M("19 = 1·11 + 8")+". Wrap the line: all three occupy seat "+M("8")+".</p>"},
      {at:14.6, cls:"example", html:"<h3>The class and a non-example</h3><p>"+M("… ≡ −3 ≡ 8 ≡ 19 ≡ 30 ≡ … (mod 11)")+". Nearby, "+M("7 ≢ 8 (mod 11)")+".</p>"}
    ]},
  {id:"arith", short:"Arith", group:"Arith", dur:22, title:"Modular Arithmetic",
    beats:[
      {at:0, html:"<h3>Add, subtract, multiply, power</h3><p>If "+M("a ≡ b")+" and "+M("c ≡ d (mod n)")+", then sums, differences, products and nonnegative powers stay congruent. Division is conditional.</p>"},
      {at:5.0, html:"<h3>Reduce first, then multiply</h3><p>"+M("17 ≡ 2")+" and "+M("23 ≡ 3 (mod 5)")+", so "+M("17 × 23 ≡ 2 × 3 = 6 ≡ 1")+". Directly, "+M("391 mod 5 = 1")+".</p>"},
      {at:10.4, html:"<h3>Jumps visit n / gcd seats</h3><p>Step "+M("7")+" on an 11-clock visits all "+M("11")+" seats. Step "+M("4")+" on a 10-clock visits "+M("5")+" seats: "+M("0, 4, 8, 2, 6")+".</p>"},
      {at:16.0, cls:"example", html:"<h3>Cancellation can fail</h3><p>"+M("2·1 ≡ 2·4 (mod 6)")+" yet "+M("1 ≢ 4")+". Also "+M("2·3 ≡ 0 (mod 6)")+". Shared factors block free cancellation.</p>"}
    ]},
  {id:"inv", short:"Inverse", group:"Inv", dur:22, title:"Modular Inverses",
    beats:[
      {at:0, html:"<h3>Undo multiplication on a clock</h3><p>Ordinary "+M("7x = 1")+" gives "+M("x = 1/7")+". Modular "+M("7x ≡ 1 (mod 11)")+" asks how many jumps of "+M("7")+" land on seat "+M("1")+".</p>"},
      {at:4.8, html:"<h3>Existence and uniqueness</h3><p>Count the jumps: "+M("7×8 ≡ 1")+", so "+M("7⁻¹ ≡ 8 (mod 11)")+". An inverse exists iff "+M("gcd(a, n) = 1")+".</p>"},
      {at:9.8, cls:"formula", html:"<h3>Extended Euclid builds it</h3><p>"+M("11 = 1·7 + 4")+", "+M("7 = 1·4 + 3")+", "+M("4 = 1·3 + 1")+", so "+M("7(−3) + 11(2) = 1")+". Reduce: "+M("7⁻¹ ≡ −3 ≡ 8 (mod 11)")+".</p>"},
      {at:15.6, cls:"example", html:"<h3>Permute, reverse, then solve</h3><p>Multiplying by "+M("7")+" permutes the 11-clock; multiplying by "+M("8")+" reverses it. "+M("4")+" has no inverse mod "+M("10")+". And "+M("7x ≡ 3")+" gives "+M("x ≡ 8·3 ≡ 2")+".</p>"}
    ]},
  {id:"lin", short:"ax≡b", group:"Lin", dur:22, title:"Solving Linear Congruences",
    beats:[
      {at:0, html:"<h3>Three residue pictures</h3><p>"+M("7x ≡ 3 (mod 11)")+" has one solution. "+M("4x ≡ 6 (mod 10)")+" has two. "+M("4x ≡ 3 (mod 10)")+" has none.</p>"},
      {at:5.2, html:"<h3>Divide out the gcd</h3><p>"+M("4x ≡ 6 (mod 10)")+" becomes "+M("2x ≡ 3 (mod 5)")+", so "+M("x₀ = 4")+". Lift by "+M("n/d = 5")+" to get "+M("4")+" and "+M("9")+".</p>"},
      {at:10.6, cls:"formula", html:"<h3>d classes, infinitely many integers</h3><p>If "+M("d = gcd(a, n)")+" divides "+M("b")+", there are exactly "+M("d")+" residue solutions, hence infinitely many integers.</p>"},
      {at:16.0, cls:"example", html:"<h3>The zero coefficient</h3><p>"+M("0x ≡ 0 (mod n)")+" holds for every residue. "+M("0x ≡ 1 (mod n)")+" holds for none.</p>"}
    ]},
  {id:"crt", short:"CRT", group:"Crt", dur:24, title:"Chinese Remainder Theorem",
    beats:[
      {at:0, html:"<h3>Two clocks first</h3><p>Advance "+M("x ≡ 2 (mod 3)")+" and "+M("x ≡ 3 (mod 5)")+" together. Shared hits appear at "+M("x = 8")+" and "+M("x = 23")+".</p>"},
      {at:6.0, html:"<h3>Fifteen distinct pairs</h3><p>The pair of seats runs through all "+M("15")+" combinations before repeating, so the solution is unique mod "+M("15")+".</p>"},
      {at:12.0, cls:"formula", html:"<h3>Formal CRT</h3><p>If "+M("n₁, …, nₖ")+" are pairwise coprime, the system has one class mod "+M("N = ∏ nᵢ")+". Moduli need not be prime: "+M("4, 5, 7")+" work.</p>"},
      {at:17.6, cls:"example", html:"<h3>Three clocks</h3><p>"+M("x ≡ 2 (mod 3)")+", "+M("x ≡ 3 (mod 5)")+", "+M("x ≡ 2 (mod 7)")+" meet first at "+M("x = 23")+", then "+M("128")+". So "+M("x = 23 + 105t")+".</p>"}
    ]},
  {id:"build", short:"Build", group:"Build", dur:22, title:"Constructing CRT Solutions",
    beats:[
      {at:0, html:"<h3>Build a selector for each clock</h3><p>Set "+M("Nᵢ = N / nᵢ")+", invert "+M("Nᵢ")+" mod "+M("nᵢ")+", and form "+M("sᵢ = Nᵢ · uᵢ")+". For "+M("(3, 5, 7)")+" this yields the live selectors below.</p>"},
      {at:5.2, html:"<h3>Identity residues</h3><p>Each selector is "+M("1")+" on its own clock and "+M("0")+" on the others: "+M("(1,0,0)")+", "+M("(0,1,0)")+", "+M("(0,0,1)")+".</p>"},
      {at:10.6, html:"<h3>Weight the requested remainders</h3><p>Multiply each selector by its remainder and add. Reduce the sum modulo "+M("N")+".</p>"},
      {at:16.0, cls:"example", html:"<h3>Check every remainder</h3><p>The reduced tick must show exactly the live remainders. If the moduli share a factor, skip selectors and use Chapter 7.</p>"}
    ]},
  {id:"share", short:"Share", group:"Share", dur:20, title:"Non-Coprime Moduli",
    beats:[
      {at:0, html:"<h3>Compatibility uses the gcd</h3><p>"+M("d = gcd(m, n)")+" must divide "+M("a − b")+".</p>"},
      {at:4.8, html:"<h3>Compatible overlap</h3><p>"+M("x ≡ 1 (mod 6)")+", "+M("x ≡ 3 (mod 4)")+" → "+M("x ≡ 7 (mod 12)")+".</p>"},
      {at:10.0, cls:"example", html:"<h3>Odd versus even clash</h3><p>"+M("x ≡ 1 (mod 6)")+" and "+M("x ≡ 2 (mod 4)")+" never meet.</p>"},
      {at:15.0, cls:"formula", html:"<h3>LCM period, then Fermat</h3><p>Every pair must be compatible. The period is the LCM.</p>"}
    ]}
];

const FA_SHORT = ["کلاس","حساب","وارون","ax≡b","باقی چینی","ساخت","مشترک"];
const FA_TITLE = ["همنهشتی و کلاس‌های هم‌ارزی","حساب پیمانه‌ای","وارون پیمانه‌ای","حل همنهشتی خطی","قضیه باقی‌مانده چینی","ساختن جواب باقی چینی","پیمانه‌های نااول نسبت به هم"];
const FA_BEATS = [
  [
    "<h3>باقی یکسان، کلاس یکسان</h3><p>"+M("a ≡ b (mod n)")+" یعنی "+M("a")+" و "+M("b")+" کوچک‌ترین باقی نامنفی مشترک دارند، یعنی "+M("n | (a − b)")+"، یعنی "+M("a − b = kn")+".</p>",
    "<h3>محاسبه در برابر رابطه</h3><p>"+M("19 mod 11 = 8")+" یک باقی است. "+M("−3 ≡ 8 ≡ 19 (mod 11)")+" می‌گوید این عددها با هم می‌نشینند.</p>",
    "<h3>سه نام، یک جایگاه</h3><p>"+M("−3 = (−1)·11 + 8")+"، "+M("8 = 0·11 + 8")+"، "+M("19 = 1·11 + 8")+". خط را بپیچید: هر سه روی جایگاه "+M("8")+" می‌نشینند.</p>",
    "<h3>کلاس و یک ناجور</h3><p>"+M("… ≡ −3 ≡ 8 ≡ 19 ≡ 30 ≡ … (mod 11)")+". در کنارش "+M("7 ≢ 8 (mod 11)")+".</p>"
  ],
  [
    "<h3>جمع، تفریق، ضرب، توان</h3><p>اگر "+M("a ≡ b")+" و "+M("c ≡ d (mod n)")+"، جمع، تفاضل، حاصل‌ضرب و توان نامنفی همنهشت می‌مانند. تقسیم شرطی است.</p>",
    "<h3>اول کاهش، بعد ضرب</h3><p>"+M("17 ≡ 2")+" و "+M("23 ≡ 3 (mod 5)")+"، پس "+M("17 × 23 ≡ 2 × 3 = 6 ≡ 1")+". مستقیم: "+M("391 mod 5 = 1")+".</p>",
    "<h3>پرش‌ها n / ب‌م‌م جایگاه می‌بینند</h3><p>گام "+M("7")+" روی ساعت ۱۱ همهٔ "+M("11")+" جایگاه را می‌بیند. گام "+M("4")+" روی ساعت ۱۰ فقط "+M("5")+" جایگاه: "+M("0, 4, 8, 2, 6")+".</p>",
    "<h3>حذف همیشه آزاد نیست</h3><p>"+M("2·1 ≡ 2·4 (mod 6)")+" ولی "+M("1 ≢ 4")+". همچنین "+M("2·3 ≡ 0 (mod 6)")+". عامل مشترک حذف آزاد را می‌بندد.</p>"
  ],
  [
    "<h3>ضرب را روی ساعت خنثی کنید</h3><p>در حساب عادی "+M("7x = 1")+" می‌دهد "+M("x = 1/7")+". پیمانه‌ای "+M("7x ≡ 1 (mod 11)")+" می‌پرسد چند پرش "+M("7")+" به جایگاه "+M("1")+" می‌رسد.</p>",
    "<h3>وجود و یکتایی</h3><p>پرش‌ها را بشمارید: "+M("7×8 ≡ 1")+"، پس "+M("7⁻¹ ≡ 8 (mod 11)")+". وارون دقیقاً وقتی هست که "+M("gcd(a, n) = 1")+".</p>",
    "<h3>اقلیدس گسترش‌یافته آن را می‌سازد</h3><p>"+M("11 = 1·7 + 4")+"، "+M("7 = 1·4 + 3")+"، "+M("4 = 1·3 + 1")+"، پس "+M("7(−3) + 11(2) = 1")+". کاهش: "+M("7⁻¹ ≡ −3 ≡ 8 (mod 11)")+".</p>",
    "<h3>جابه‌جایی، بازگشت، سپس حل</h3><p>ضرب در "+M("7")+" ساعت ۱۱ را جابه‌جا می‌کند؛ ضرب در "+M("8")+" آن را برمی‌گرداند. "+M("4")+" به پیمانهٔ "+M("10")+" وارون ندارد. و "+M("7x ≡ 3")+" می‌دهد "+M("x ≡ 8·3 ≡ 2")+".</p>"
  ],
  [
    "<h3>سه تصویر مانده</h3><p>"+M("7x ≡ 3 (mod 11)")+" یک جواب دارد. "+M("4x ≡ 6 (mod 10)")+" دو جواب. "+M("4x ≡ 3 (mod 10)")+" هیچ.</p>",
    "<h3>ب‌م‌م را بیرون بکشید</h3><p>"+M("4x ≡ 6 (mod 10)")+" می‌شود "+M("2x ≡ 3 (mod 5)")+"، پس "+M("x₀ = 4")+". با "+M("n/d = 5")+" به "+M("4")+" و "+M("9")+" می‌رسید.</p>",
    "<h3>d کلاس، بی‌نهایت عدد صحیح</h3><p>اگر "+M("d = gcd(a, n)")+" عدد "+M("b")+" را بشمارد، دقیقاً "+M("d")+" جواب مانده هست، پس بی‌نهایت عدد صحیح.</p>",
    "<h3>ضریب صفر</h3><p>"+M("0x ≡ 0 (mod n)")+" برای هر مانده برقرار است. "+M("0x ≡ 1 (mod n)")+" برای هیچ.</p>"
  ],
  [
    "<h3>اول دو ساعت</h3><p>"+M("x ≡ 2 (mod 3)")+" و "+M("x ≡ 3 (mod 5)")+" را با هم جلو ببرید. برخورد مشترک در "+M("x = 8")+" و "+M("x = 23")+" است.</p>",
    "<h3>پانزده جفت متمایز</h3><p>جفت جایگاه‌ها هر "+M("15")+" ترکیب را پیش از تکرار می‌بیند، پس جواب به پیمانهٔ "+M("15")+" یکتاست.</p>",
    "<h3>صورت رسمی قضیه</h3><p>اگر "+M("n₁, …, nₖ")+" دوبه‌دو نسبت به هم اول باشند، دستگاه یک کلاس به پیمانهٔ "+M("N = ∏ nᵢ")+" دارد. پیمانه‌ها لازم نیست اول باشند: "+M("4, 5, 7")+" کار می‌کنند.</p>",
    "<h3>سه ساعت</h3><p>"+M("x ≡ 2 (mod 3)")+"، "+M("x ≡ 3 (mod 5)")+"، "+M("x ≡ 2 (mod 7)")+" اول در "+M("x = 23")+" و بعد "+M("128")+" می‌رسند. پس "+M("x = 23 + 105t")+".</p>"
  ],
  [
    "<h3>برای هر ساعت یک انتخاب‌گر</h3><p>"+M("Nᵢ = N / nᵢ")+" را بگذارید، "+M("Nᵢ")+" را به پیمانهٔ "+M("nᵢ")+" وارون کنید، و "+M("sᵢ = Nᵢ · uᵢ")+" بسازید. برای "+M("(3, 5, 7)")+" انتخاب‌گرهای زنده پایین می‌آیند.</p>",
    "<h3>مانده‌های همانی</h3><p>هر انتخاب‌گر روی ساعت خودش "+M("1")+" و روی بقیه "+M("0")+" است: "+M("(1,0,0)")+"، "+M("(0,1,0)")+"، "+M("(0,0,1)")+".</p>",
    "<h3>باقی‌های خواسته‌شده را وزن کنید</h3><p>هر انتخاب‌گر را در باقی‌اش ضرب کنید و جمع بزنید. مجموع را به پیمانهٔ "+M("N")+" کاهش دهید.</p>",
    "<h3>هر باقی را بیازمایید</h3><p>تیک کاهش‌یافته باید دقیقاً باقی‌های زنده را نشان دهد. اگر پیمانه‌ها عامل مشترک داشته باشند، انتخاب‌گر را کنار بگذارید و فصل ۷ را ببینید.</p>"
  ],
  [
    "<h3>سازگاری با ب‌م‌م</h3><p>"+M("d = gcd(m, n)")+" باید "+M("a − b")+" را بشمارد.</p>",
    "<h3>هم‌پوشانی سازگار</h3><p>"+M("x ≡ 1 (mod 6)")+"، "+M("x ≡ 3 (mod 4)")+" ← "+M("x ≡ 7 (mod 12)")+".</p>",
    "<h3>برخورد فرد و زوج</h3><p>"+M("x ≡ 1 (mod 6)")+" و "+M("x ≡ 2 (mod 4)")+" هرگز نمی‌رسند.</p>",
    "<h3>دورهٔ ک‌م‌م، سپس فرما</h3><p>هر جفت باید سازگار باشد. دوره ک‌م‌م است.</p>"
  ]
];

function beatIndex(t, scene){
  const s = scenes[scene];
  let i = 0;
  for(let k=0;k<s.beats.length;k++) if(t >= s.beats[k].at) i = k;
  return i;
}
function beatProgress(t, scene, bi){
  if(isSlides() || reduced()) return 1;
  const s = scenes[scene];
  const start = s.beats[bi].at;
  const end = bi + 1 < s.beats.length ? s.beats[bi+1].at : s.dur;
  return D.progress(t, start, Math.max(start + 0.4, end - 0.15));
}

function drawClock(c, opt){
  const n = opt.n, cx = opt.cx, cy = opt.cy, r = opt.r;
  const current = opt.current;
  const target = opt.target;
  const highlight = opt.highlight || [];
  const visited = opt.visited || [];
  const match = !!opt.match;
  const conflict = !!opt.conflict;
  c.save();
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2);
  c.strokeStyle = conflict ? COL.conflict : match ? COL.match : (opt.ring || "#1d4e89");
  c.lineWidth = match || conflict ? 4 : 3; c.stroke();
  if(typeof current === "number"){
    const p = D.clockPoint(cx, cy, r * 0.62, ((current % n) + n) % n, n);
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(p.x, p.y);
    c.strokeStyle = match ? COL.match : "#5d6b7a"; c.lineWidth = 2.4; c.stroke();
    c.beginPath(); c.arc(cx, cy, 4, 0, Math.PI * 2); c.fillStyle = "#5d6b7a"; c.fill();
  }
  if(typeof target === "number"){
    const t = D.clockPoint(cx, cy, r, ((target % n) + n) % n, n);
    c.beginPath(); c.arc(t.x, t.y, Math.max(16, r * 0.22), 0, Math.PI * 2);
    c.strokeStyle = COL.target; c.lineWidth = 3; c.stroke();
  }
  const seatR = Math.max(10, Math.min(18, r * 0.18));
  for(let k=0;k<n;k++){
    const p = D.clockPoint(cx, cy, r, k, n);
    const on = k === current;
    const hi = highlight.indexOf(k) !== -1;
    const vis = visited.indexOf(k) !== -1;
    c.beginPath(); c.arc(p.x, p.y, seatR, 0, Math.PI * 2);
    c.fillStyle = on ? (match ? COL.match : COL.residue) : hi ? COL.target : vis ? "#d7f3ef" : "#fffdf8";
    c.fill();
    c.strokeStyle = on ? "#123056" : hi ? "#b8860b" : "#c9b89a"; c.lineWidth = 1.4; c.stroke();
    D.text(c, D.N(k), p.x, p.y + 5, {size: Math.max(11, seatR - 2), weight:"800", align:"center", color: on ? "#fff" : "#1d2733"});
  }
  if(opt.label) D.text(c, opt.label, cx, cy + r + 26, {size:15, weight:"800", align:"center", color:COL.ink});
  if(opt.sub) D.text(c, opt.sub, cx, cy + r + 46, {size:13, weight:"700", align:"center", color:"#5d6b7a"});
  c.restore();
}

function drawNumberLine(c, x, y, w, min, max, marks){
  c.save();
  c.strokeStyle = "#1d4e89"; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke();
  const span = Math.max(1, max - min);
  function px(v){ return x + ((v - min) / span) * w; }
  const step = span > 28 ? 4 : span > 18 ? 2 : 1;
  for(let k=min;k<=max;k+=step){
    const xx = px(k);
    c.beginPath(); c.moveTo(xx, y-8); c.lineTo(xx, y+8); c.stroke();
    D.text(c, signedN(k), xx, y+26, {size:12, weight:"800", align:"center", color:"#5d6b7a"});
  }
  (marks || []).forEach(m=>{
    const xx = px(m.v);
    c.beginPath(); c.arc(xx, y, m.r || 8, 0, Math.PI*2);
    c.fillStyle = m.color || COL.gold; c.fill();
    if(m.label) D.text(c, m.label, xx, y - 18, {size:14, weight:"800", align:"center", color:m.color || COL.ink});
  });
  c.restore();
  return px;
}

function wrapCanvasLines(c, line, maxW, size){
  c.save();
  c.font = "800 " + size + "px Nunito, Segoe UI, sans-serif";
  if(c.measureText(String(line)).width <= maxW){ c.restore(); return [String(line)]; }
  const words = String(line).split(" ");
  const out = [];
  let cur = "";
  words.forEach(word=>{
    const next = cur ? cur + " " + word : word;
    if(c.measureText(next).width <= maxW) cur = next;
    else { if(cur) out.push(cur); cur = word; }
  });
  if(cur) out.push(cur);
  c.restore();
  return out.length ? out : [String(line)];
}
function formulaCard(c, x, y, w, lines, fill, size){
  size = size || 16;
  const lh = size + 8;
  const wrapped = [];
  lines.forEach(line=> wrapCanvasLines(c, line, w - 32, size).forEach(part=> wrapped.push(part)));
  const h = 18 + wrapped.length * lh;
  D.card(c, x, y, w, h, 14, fill || "#fffdf8", "#e4dccb");
  wrapped.forEach((line,i)=> D.text(c, line, x+16, y+22+i*lh, {size:size, weight:"800", color:COL.ink}));
  return h;
}

function classPack(a, n){
  const p = divmodSigned(a, n);
  return {a:a, n:n, r:p.r, q:p.q, neg:p.r - n, pos:p.r + n, pos2:p.r + 2*n, farNeg:p.r - 2*n};
}
function classRange(a, n){
  const pack = classPack(a, n);
  let min = pack.neg;
  let max = pack.pos2;
  if(a < min && min - a <= 8) min = a;
  if(a > max && a - max <= 8) max = a;
  return {min:min, max:max, pack:pack};
}
function classChainText(r, n, stage){
  const bits = ["…"];
  if(stage >= 1){ bits.push(signed(r - n)); bits.push(signed(r)); }
  if(stage >= 2) bits.push(signed(r + n));
  if(stage >= 3){ bits.push(signed(r + 2*n)); bits.push("…"); }
  else bits.push("…");
  return bits.join(" ≡ ") + " (mod " + n + ")";
}
function classNonExample(r, n){
  let x = MathNT.mod(r + 1, n);
  if(x === r) x = MathNT.mod(r + 2, n);
  return x;
}
function lerpPt(a, b, u){ return {x: a.x + (b.x - a.x)*u, y: a.y + (b.y - a.y)*u}; }
function coilRadius(k, n, R){
  if(k >= n) return R + 18 * Math.floor(k / n);
  if(k < 0){
    const laps = Math.floor((-k - 1) / n);
    return laps > 0 ? Math.max(R * 0.62, R - 14 * laps) : R;
  }
  return R;
}
function coilPoint(k, n, cx, cy, R){
  return D.clockPoint(cx, cy, coilRadius(k, n, R) + 26, MathNT.mod(k, n), n);
}
function localWrap(k, wrapU, reachMax){
  if(wrapU <= 0) return 0;
  if(wrapU >= 1) return 1;
  const reach = wrapU * (reachMax + 1.15);
  return D.easeInOut(clamp(reach - Math.abs(k) + 0.45, 0, 1));
}
function polarOf(p, cx, cy){
  const dx = p.x - cx, dy = p.y - cy;
  return {r: Math.hypot(dx, dy), a: Math.atan2(dy, dx)};
}
function fromPolar(cx, cy, r, a){
  return {x: cx + r * Math.cos(a), y: cy + r * Math.sin(a)};
}
function wrapFront(wrapU, layout){
  return clamp(wrapU, 0, 1) * layout.reachMax;
}
function coilTangent(k, layout){
  const a = -Math.PI/2 + 2*Math.PI * k / layout.n;
  return {x: -Math.sin(a), y: Math.cos(a)};
}
function ribbonPoint(k, wrapU, layout){
  const coiled = coilPoint(k, layout.n, layout.cx, layout.cy, layout.R);
  if(wrapU >= 1) return coiled;
  const front = wrapFront(wrapU, layout);
  if(Math.abs(k) <= front + 1e-6) return coiled;
  const sign = k >= 0 ? 1 : -1;
  const frontK = sign * Math.min(front, layout.reachMax);
  const anchor = coilPoint(frontK, layout.n, layout.cx, layout.cy, layout.R);
  const tang = coilTangent(frontK, layout);
  const remain = (Math.abs(k) - Math.abs(frontK)) * layout.spacing;
  return {x: anchor.x + sign * tang.x * remain, y: anchor.y + sign * tang.y * remain};
}
function drawPulseRing(c, x, y, rad, t, color){
  const pulse = reduced() || isSlides() ? 0.35 : (0.45 + 0.55 * Math.abs(Math.sin(t * 5.2)));
  c.save();
  c.beginPath(); c.arc(x, y, rad + 7 + pulse * 6, 0, Math.PI*2);
  c.strokeStyle = color || COL.target; c.globalAlpha = 0.35 + 0.45 * pulse; c.lineWidth = 3.2; c.stroke();
  c.restore();
}
function drawBadge(c, text, x, y, fill, ink){
  c.save();
  c.font = "800 13px Nunito, Segoe UI, sans-serif";
  const w = Math.max(28, c.measureText(text).width + 14);
  D.rr(c, x - w/2, y - 11, w, 22, 8);
  c.fillStyle = fill || COL.target; c.fill();
  c.strokeStyle = "#b8860b"; c.lineWidth = 1.2; c.stroke();
  D.text(c, text, x, y + 4, {size:13, weight:"800", align:"center", color: ink || "#3a2a05"});
  c.restore();
  return w;
}
function drawWrapRibbon(c, layout, wrapU, marks){
  const min = layout.min, max = layout.max;
  c.save();
  c.lineJoin = "round"; c.lineCap = "round";
  c.beginPath();
  const steps = Math.max(24, (max - min) * 4);
  for(let i=0;i<=steps;i++){
    const k = min + (max - min) * (i / steps);
    const p = ribbonPoint(k, wrapU, layout);
    if(i===0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
  }
  c.strokeStyle = "#1d4e89"; c.lineWidth = 3.2; c.stroke();
  const span = max - min;
  const tickStep = span > 36 ? 3 : span > 24 ? 2 : 1;
  for(let k=min;k<=max;k++){
    const p = ribbonPoint(k, wrapU, layout);
    const wrapped = Math.abs(k) <= wrapFront(wrapU, layout) + 1e-6 ? 1 : 0;
    const gold = marks.gold.indexOf(k) !== -1;
    const bad = marks.conflict.indexOf(k) !== -1;
    if(k % tickStep === 0 || gold || bad || k===0){
      const nrm = wrapped > 0.55
        ? (function(){
            const seat = D.clockPoint(layout.cx, layout.cy, 1, MathNT.mod(k, layout.n), layout.n);
            const dx = seat.x - layout.cx, dy = seat.y - layout.cy;
            const L = Math.hypot(dx, dy) || 1;
            return {x: dx/L, y: dy/L};
          })()
        : {x:0, y:1};
      c.beginPath();
      c.moveTo(p.x - nrm.x*7, p.y - nrm.y*7);
      c.lineTo(p.x + nrm.x*7, p.y + nrm.y*7);
      c.strokeStyle = gold ? COL.gold : bad ? COL.conflict : "#1d4e89";
      c.lineWidth = gold || bad ? 2.4 : 1.6;
      c.stroke();
      const showLab = wrapU > 0.82 ? (gold || bad || k===0) : (span <= 34 || gold || bad || k % (tickStep*2) === 0);
      if(showLab){
        const lx = p.x + nrm.x * (wrapped > 0.55 ? 20 : 0);
        const ly = p.y + (wrapped > 0.55 ? nrm.y * 20 : 22);
        D.text(c, signedN(k), lx, ly + (wrapped > 0.55 ? 4 : 0), {
          size: gold ? 13 : 11, weight:"800", align:"center",
          color: gold ? COL.gold : bad ? COL.conflict : "#5d6b7a"
        });
      }
    }
    if(gold || bad){
      c.beginPath(); c.arc(p.x, p.y, gold ? 7.5 : 6.5, 0, Math.PI*2);
      c.fillStyle = gold ? COL.target : COL.conflict; c.fill();
      c.strokeStyle = gold ? "#b8860b" : "#8f1d1d"; c.lineWidth = 1.4; c.stroke();
    }
  }
  c.restore();
}

function hopCurve(cx, cy, r, n, from, to){
  const p0 = D.clockPoint(cx, cy, r * 0.70, from, n);
  const p1 = D.clockPoint(cx, cy, r * 0.70, to, n);
  const mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2;
  const qx = mx + (cx - mx) * 0.28, qy = my + (cy - my) * 0.28;
  return {p0:p0, p1:p1, qx:qx, qy:qy};
}
function quadPoint(p0, qx, qy, p1, u){
  const a = (1-u)*(1-u), b = 2*(1-u)*u, d = u*u;
  return {x: a*p0.x + b*qx + d*p1.x, y: a*p0.y + b*qy + d*p1.y};
}
function drawPartialHop(c, curve, u, color){
  const steps = Math.max(8, Math.round(18 * u));
  c.save();
  c.beginPath();
  for(let i=0;i<=steps;i++){
    const p = quadPoint(curve.p0, curve.qx, curve.qy, curve.p1, (i/steps) * u);
    if(i===0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
  }
  c.strokeStyle = color || COL.visit; c.lineWidth = 2.6; c.stroke();
  const tip = quadPoint(curve.p0, curve.qx, curve.qy, curve.p1, u);
  c.beginPath(); c.arc(tip.x, tip.y, 6.5, 0, Math.PI*2);
  c.fillStyle = COL.target; c.fill();
  c.strokeStyle = "#123056"; c.lineWidth = 1.3; c.stroke();
  c.restore();
  return tip;
}
function hopProgress(path, u){
  const hops = Math.max(0, path.length - 1);
  if(hops === 0) return {from:path[0]||0, to:path[0]||0, hopU:1, hopIndex:0, landed:[path[0]||0], done:true, current:path[0]||0, k:0};
  const x = clamp(u, 0, 1) * hops;
  let hopIndex = Math.min(hops - 1, Math.floor(x + 1e-9));
  let hopU = u >= 1 ? 1 : clamp(x - hopIndex, 0, 1);
  if(u >= 1){ hopIndex = hops - 1; hopU = 1; }
  const from = path[hopIndex];
  const to = path[hopIndex + 1];
  const landed = path.slice(0, hopU >= 0.999 ? hopIndex + 2 : hopIndex + 1);
  return {
    from: from, to: to, hopU: hopU, hopIndex: hopIndex,
    landed: landed, done: u >= 1,
    current: hopU >= 0.999 ? to : from,
    k: hopU >= 0.999 ? hopIndex + 1 : hopIndex
  };
}
function uniqueSeats(list){
  const out = [];
  list.forEach(v=>{ if(out.indexOf(v) === -1) out.push(v); });
  return out;
}
function drawJumpClock(c, opt){
  const n = opt.n, cx = opt.cx, cy = opt.cy, r = opt.r;
  const path = opt.path;
  const st = hopProgress(path, opt.u);
  const visited = uniqueSeats(st.landed);
  const showMiss = !!opt.showMiss && st.done;
  const goal = opt.goal;
  c.save();
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI*2);
  c.strokeStyle = st.done && opt.match ? COL.match : "#1d4e89";
  c.lineWidth = 3; c.stroke();
  for(let i=0;i<st.hopIndex;i++){
    const curve = hopCurve(cx, cy, r, n, path[i], path[i+1]);
    c.beginPath();
    c.moveTo(curve.p0.x, curve.p0.y);
    c.quadraticCurveTo(curve.qx, curve.qy, curve.p1.x, curve.p1.y);
    c.strokeStyle = "rgba(14,138,134,.55)"; c.lineWidth = 2.1; c.stroke();
  }
  if(!st.done || st.hopU < 1){
    if(opt.u > 0){
      const curve = hopCurve(cx, cy, r, n, st.from, st.to);
      drawPartialHop(c, curve, Math.max(0.04, st.hopU), COL.visit);
    }
  } else if(st.done){
    const curve = hopCurve(cx, cy, r, n, st.from, st.to);
    c.beginPath();
    c.moveTo(curve.p0.x, curve.p0.y);
    c.quadraticCurveTo(curve.qx, curve.qy, curve.p1.x, curve.p1.y);
    c.strokeStyle = "rgba(14,138,134,.55)"; c.lineWidth = 2.1; c.stroke();
  }
  if(typeof goal === "number"){
    const g = D.clockPoint(cx, cy, r, goal, n);
    c.beginPath(); c.arc(g.x, g.y, Math.max(16, r*0.22), 0, Math.PI*2);
    c.strokeStyle = COL.target; c.lineWidth = 3; c.stroke();
    if(opt.pulseGoal) drawPulseRing(c, g.x, g.y, Math.max(16, r*0.18), opt.t || 0, COL.target);
  }
  const seatR = Math.max(10, Math.min(18, r * 0.18));
  for(let k=0;k<n;k++){
    const p = D.clockPoint(cx, cy, r, k, n);
    const on = k === st.current;
    const vis = visited.indexOf(k) !== -1;
    const miss = showMiss && !vis;
    const isGoal = typeof goal === "number" && k === goal;
    c.beginPath(); c.arc(p.x, p.y, seatR, 0, Math.PI*2);
    c.fillStyle = on ? COL.residue : vis ? "#d7f3ef" : miss ? "#fdecec" : "#fffdf8";
    c.fill();
    c.strokeStyle = on ? "#123056" : isGoal ? "#b8860b" : miss ? COL.conflict : vis ? "#0e8a86" : "#c9b89a";
    c.lineWidth = isGoal || on ? 2 : 1.4; c.stroke();
    D.text(c, D.N(k), p.x, p.y + 5, {size: Math.max(11, seatR - 2), weight:"800", align:"center", color: on ? "#fff" : miss ? COL.conflict : "#1d2733"});
  }
  if(opt.label) D.text(c, opt.label, cx, cy + r + 26, {size:15, weight:"800", align:"center", color:COL.ink});
  if(opt.sub) D.text(c, opt.sub, cx, cy + r + 46, {size:13, weight:"700", align:"center", color:"#5d6b7a"});
  c.restore();
  return {state:st, visited:visited};
}
function jumpPath(step, n, close){
  const seats = MathNT.jumpSeats(step, n);
  return close ? seats.concat([0]) : seats;
}
function inverseHopPack(a, n){
  const hops = [];
  let x = 0;
  const path = [0];
  for(let k=1;k<=n;k++){
    x = MathNT.mod(x + a, n);
    hops.push({k:k, seat:x});
    path.push(x);
    if(x === 1) return {hops:hops, path:path, inv:k, ok:true};
    if(x === 0) return {hops:hops, path:path, inv:null, ok:false};
  }
  return {hops:hops, path:path, inv:null, ok:false};
}
function drawInvTable(c, x, y, w, pack, shown, hitInv, a, n){
  const rows = pack.hops.length;
  const cols = rows > 10 ? 2 : 1;
  const rowH = rows > 16 ? 16 : rows > 10 ? 18 : rows > 8 ? 20 : 24;
  const visRows = Math.ceil(Math.max(1, rows) / cols);
  const h = 36 + visRows * rowH + 8;
  D.card(c, x, y, w, h, 14, "#fffdf8", "#e4dccb");
  D.text(c, T("Jump table", "جدول پرش‌ها"), x+14, y+22, {size:14, weight:"800", color:COL.ink});
  const use = Math.min(shown, rows);
  const colW = (w - 20) / cols;
  for(let i=0;i<use;i++){
    const row = pack.hops[i];
    const col = cols === 1 ? 0 : Math.floor(i / visRows);
    const rr = cols === 1 ? i : i % visRows;
    const xx = x + 8 + col * colW;
    const yy = y + 36 + rr * rowH;
    const gold = hitInv && pack.ok && row.k === pack.inv;
    if(gold){
      D.rr(c, xx, yy-14, colW-8, rowH-2, 7);
      c.fillStyle = "#fff3cc"; c.fill();
    }
    const line = row.k + " → " + a + "×" + row.k + " ≡ " + row.seat + (gold ? T(" ← inv", " ← وارون") : "");
    D.text(c, line, xx+8, yy, {size: rowH > 20 ? 14 : 12, weight:"800", color: gold ? "#7a4b00" : COL.ink});
  }
  return h;
}

function legend(c, items, x, y){
  items.forEach((it,i)=>{
    const px = x + i * 168;
    D.rr(c, px, y, 14, 14, 3); c.fillStyle = it.color; c.fill();
    D.text(c, it.label, px+20, y+12, {size:13, weight:"800", color:COL.ink});
  });
}

function classWrapU(t, b){
  if(isSlides() || reduced()){
    if(b <= 0) return 0;
    if(b === 1) return 0.58;
    return 1;
  }
  if(t < 4.6) return 0;
  return D.progress(t, 4.8, 14.4);
}
function drawClass(c, t){
  D.workshop(c, W, H);
  const b = beatIndex(t, 0);
  const live = state.c1Touched;
  const a = live ? state.c1a : 19;
  const n = live ? state.c1n : 11;
  const win = classRange(a, n);
  const pack = win.pack;
  const r = pack.r;
  const wrapU = live && (isSlides() || reduced()) ? 1 : classWrapU(t, live ? Math.max(b, t>=4.6 ? b : 0) : b);
  const wrapLive = live ? ((isSlides() || reduced()) ? 1 : (t < 0.4 ? 0 : D.progress(t, 0.5, Math.max(6, scenes[0].dur - 2)))) : wrapU;
  const uWrap = live ? wrapLive : wrapU;
  D.text(c, T("Wrap the number line onto a clock", "خط عدد را روی ساعت بپیچید"), 40, 36, {size:22, weight:"800", color:COL.ink});
  legend(c, [
    {color:COL.residue, label:T("current seat","جایگاه جاری")},
    {color:COL.target, label:T("same class","همان کلاس")},
    {color:COL.conflict, label:T("non-example","ناجوری")}
  ], 40, 50);

  const gold = [pack.neg, r, pack.pos];
  if(uWrap > 0.78) gold.push(pack.pos2);
  const miss = (!live && n===11 && r===8) ? 7 : classNonExample(r, n);
  const showMiss = (!live && b>=3) || (live && uWrap > 0.92);
  const conflict = showMiss ? [miss] : [];
  const cx = 360, cy = 400, R = 124;
  const reachMax = Math.max(-win.min, win.max);
  const spacing = Math.min(28, 300 / Math.max(1, -win.min), 780 / Math.max(1, win.max));
  const layout = {
    min: win.min, max: win.max, n:n, cx:cx, cy:cy, R:R,
    spacing: spacing,
    reachMax: reachMax
  };

  const frontNow = wrapFront(uWrap, layout);
  const landedNeg = Math.abs(pack.neg) <= frontNow + 0.05;
  const landedR = Math.abs(r) <= frontNow + 0.05;
  const landedPos = Math.abs(pack.pos) <= frontNow + 0.05;
  const landedPos2 = Math.abs(pack.pos2) <= frontNow + 0.05;
  const chips = [];
  if(landedNeg) chips.push(pack.neg);
  if(landedR) chips.push(r);
  if(landedPos) chips.push(pack.pos);
  if(landedPos2 && gold.indexOf(pack.pos2)!==-1) chips.push(pack.pos2);

  let current = 0;
  if(uWrap <= 0) current = 0;
  else if(uWrap < 1){
    current = MathNT.mod(Math.round(frontNow), n);
  } else current = r;

  drawClock(c, {
    n:n, cx:cx, cy:cy, r:R,
    current: current,
    target: r,
    highlight: [r],
    match: chips.length >= 2,
    conflict: showMiss,
    label: T("mod ","پیمانهٔ ") + N(n),
    sub: T("seat ", "جایگاه ") + N(current)
  });
  if(chips.length){
    const seat = D.clockPoint(cx, cy, R, r, n);
    drawPulseRing(c, seat.x, seat.y, 18, t, COL.target);
  }

  drawWrapRibbon(c, layout, uWrap, {gold:gold, conflict:conflict});

  if(chips.length){
    const seat = D.clockPoint(cx, cy, R, r, n);
    const outward = {x: seat.x - cx, y: seat.y - cy};
    const L = Math.hypot(outward.x, outward.y) || 1;
    const bx = seat.x + (outward.x / L) * 58;
    const by = seat.y + (outward.y / L) * 18;
    chips.forEach((v,i)=> drawBadge(c, signedN(v), bx, by - ((chips.length-1)*13) + i*26, COL.target, "#3a2a05"));
  }

  const stage = uWrap <= 0 ? 0 : (!landedNeg && !landedR) ? 0 : (!landedPos ? 1 : (!landedPos2 ? 2 : 3));
  const lines = [];
  if(uWrap <= 0 && !live){
    lines.push("a ≡ b (mod n)  ⇔  same remainder  ⇔  n | (a − b)");
    lines.push(T("Gold marks share one seat after wrapping.","علامت‌های طلایی پس از پیچیدن یک جایگاه دارند."));
  }
  if(stage >= 1 || landedNeg){
    lines.push(signed(pack.neg) + " = (−1) × " + n + " + " + r);
    lines.push(classChainText(r, n, Math.max(1, stage)));
  }
  if(stage >= 2 || landedR){
    lines.push(signed(r) + " = 0 × " + n + " + " + r);
    lines.push(signed(pack.pos) + " = 1 × " + n + " + " + r);
  }
  if(stage >= 3 || landedPos2){
    lines.push(signed(pack.pos2) + " = 2 × " + n + " + " + r);
    lines.push("[" + r + "] = {…, " + pack.farNeg + ", " + pack.neg + ", " + r + ", " + pack.pos + ", " + pack.pos2 + ", …}");
  }
  if(showMiss) lines.push(miss + " ≢ " + r + " (mod " + n + ")");
  if(live && stage < 1){
    lines.push(signed(a) + " = (" + signed(pack.q) + ") × " + n + " + " + r);
  }
  if(!lines.length) lines.push(classChainText(r, n, 1));
  formulaCard(c, 700, 318, 460, lines, "#fffdf8", 14);
}

function arithJumpU(t, live){
  if(isSlides() || reduced()) return 1;
  if(live) return D.progress(t, 0.25, Math.max(4, scenes[1].dur - 1.2));
  return beatProgress(t, 1, 2);
}
function drawArith(c, t){
  D.workshop(c, W, H);
  const b = beatIndex(t, 1);
  const live = state.c2Touched;
  D.text(c, T("Compute with residues, then watch the jumps", "با مانده‌ها حساب کنید، سپس پرش‌ها را ببینید"), 40, 40, {size:22, weight:"800", color:COL.ink});

  if(live){
    const a = state.c2a, n = state.c2n;
    const path = jumpPath(a, n, true);
    const u = arithJumpU(t, true);
    const g = MathNT.gcd(a, n);
    const drawn = drawJumpClock(c, {
      n:n, cx:320, cy:360, r:168, step:a, path:path, u:u, t:t,
      showMiss: g>1, match: u>=1 && g===1,
      label: T("step ","گام ")+N(a)+T(" on "," روی ")+N(n),
      sub: N(uniqueSeats(hopProgress(path,u).landed).filter(s=>s!==0 || hopProgress(path,u).landed.length===1).length) + " / " + N(MathNT.jumpCount(a,n)) + T(" seats"," جایگاه")
    });
    const vis = uniqueSeats(drawn.state.landed.filter((s,i,arr)=> !(s===0 && i===arr.length-1 && drawn.state.done)));
    const count = drawn.state.done ? MathNT.jumpCount(a,n) : vis.length;
    D.text(c, N(count) + " / " + N(MathNT.jumpCount(a,n)) + T(" seats visited"," جایگاه دیده‌شده"), 320, 560, {size:15, weight:"800", align:"center", color:COL.ink});
    const hopLabel = drawn.state.k <= 0
      ? T("Start at 0", "شروع از ۰")
      : T("Jump ","پرش ") + drawn.state.k + ": " + drawn.state.from + " → " + drawn.state.to;
    formulaCard(c, 620, 180, 520, [
      "gcd(" + a + ", " + n + ") = " + g,
      "seats visited = n / gcd = " + MathNT.jumpCount(a,n),
      hopLabel,
      "path: " + MathNT.jumpSeats(a,n).join(" → ") + " → 0"
    ]);
    return;
  }

  if(b<=0){
    formulaCard(c, 70, 90, 1060, [
      "a ≡ b,  c ≡ d (mod n)",
      "a+c ≡ b+d,   a−c ≡ b−d,   ac ≡ bd,   a^k ≡ b^k",
      "division / cancellation needs gcd(k, n) = 1"
    ]);
    drawClock(c, {n:5, cx:300, cy:430, r:130, current:1, target:1, highlight:[1], match:true, label:"mod 5"});
    drawClock(c, {n:6, cx:780, cy:430, r:130, current:2, highlight:[2], label:"mod 6"});
    return;
  }

  if(b===1){
    const u = beatProgress(t, 1, 1);
    const left = u < 0.33 ? 17 : 2;
    const right = u < 0.55 ? 23 : 3;
    const prod = u < 0.78 ? (left*right) : 6;
    const red = u < 0.9 ? prod : 1;
    D.card(c, 70, 90, 500, 220, 16, "#fff", "#e4dccb");
    D.text(c, "17 × 23  mod 5", 96, 130, {size:22, weight:"800", color:COL.ink});
    D.text(c, left + "  ×  " + right + "  =  " + prod, 96, 180, {size:28, weight:"800", color:COL.residue});
    D.text(c, "reduce →  " + red + "  (mod 5)", 96, 230, {size:22, weight:"800", color:COL.match});
    D.card(c, 620, 90, 510, 220, 16, "#fff9ee", "#f0e0c2");
    D.text(c, "direct check", 646, 130, {size:20, weight:"800", color:COL.ink});
    D.text(c, "17 × 23 = 391", 646, 180, {size:24, weight:"800"});
    D.text(c, "391 = 78 × 5 + 1", 646, 224, {size:22, weight:"800", color:COL.match});
    D.text(c, "391 mod 5 = 1", 646, 268, {size:22, weight:"800", color:COL.match});
    drawClock(c, {n:5, cx:320, cy:500, r:110, current: u>0.9 ? 1 : MathNT.mod(prod,5), target:1, match:u>0.9, label:"mod 5"});
    drawClock(c, {n:5, cx:820, cy:500, r:110, current:1, target:1, match:true, label:"391 mod 5"});
    return;
  }

  if(b===2){
    const u = arithJumpU(t, false);
    const path11 = jumpPath(7, 11, true);
    const path10 = jumpPath(4, 10, true);
    const d11 = drawJumpClock(c, {
      n:11, cx:300, cy:360, r:150, path:path11, u:u, t:t, match:u>=1,
      label:T("step 7 on 11","گام ۷ روی ۱۱"),
      sub: uniqueSeats(hopProgress(path11,u).landed).length + " / 11"
    });
    const d10 = drawJumpClock(c, {
      n:10, cx:860, cy:360, r:150, path:path10, u:u, t:t, showMiss:true,
      label:T("step 4 on 10","گام ۴ روی ۱۰"),
      sub: uniqueSeats(hopProgress(path10,u).landed.filter((s,i,arr)=> !(s===0 && i===arr.length-1 && u>=1))).length + " / 5"
    });
    const h11 = d11.state.k<=0 ? "0" : (d11.state.from + " → " + d11.state.to);
    const h10 = d10.state.k<=0 ? "0" : (d10.state.from + " → " + d10.state.to);
    formulaCard(c, 400, 600, 400, ["n / gcd(a, n)", "7: " + h11 + "    4: " + h10], "#fffdf8", 15);
    return;
  }

  drawClock(c, {n:6, cx:280, cy:390, r:150, current:2, highlight:[1,4], conflict:true, label:"2·1 ≡ 2·4 (mod 6)", sub:"1 ≢ 4"});
  drawClock(c, {n:6, cx:860, cy:390, r:150, current:0, highlight:[2,3], match:false, conflict:true, label:"2 × 3 ≡ 0 (mod 6)", sub:"zero divisors"});
  formulaCard(c, 430, 600, 360, ["cancellation needs a coprime factor"]);
}

function invJumpU(t, live, b){
  if(isSlides() || reduced()) return 1;
  if(live) return D.progress(t, 0.3, Math.max(5, scenes[2].dur - 2));
  if(b <= 0) return D.progress(t, 0.4, 4.5) * 0.45;
  if(b === 1) return 0.45 + 0.55 * beatProgress(t, 2, 1);
  return 1;
}
function drawInv(c, t){
  D.workshop(c, W, H);
  const b = beatIndex(t, 2);
  const live = state.c3Touched;
  const storyFail = !live && b>=3;
  const a = live ? state.c3a : 7;
  const n = live ? state.c3n : 11;
  const g = MathNT.gcd(a, n);
  const pack = inverseHopPack(a, n);
  const u = storyFail ? 1 : invJumpU(t, live, b);
  D.text(c, T("An inverse undoes multiplication modulo n", "وارون، ضرب به پیمانهٔ n را خنثی می‌کند"), 40, 36, {size:22, weight:"800", color:COL.ink});

  const st = hopProgress(pack.path, u);
  const landedOn1 = pack.ok && st.done;
  const shownRows = st.k;
  const hopText = st.k <= 0
    ? T("Start at 0", "شروع از ۰")
    : T("Jump ","پرش ") + st.k + ": " + a + "×" + st.k + " ≡ " + (st.hopU>=0.999 ? st.to : st.from);

  drawJumpClock(c, {
    n:n, cx: 286, cy: 400, r: 148,
    path: pack.path, u:u, t:t,
    goal: 1, pulseGoal: landedOn1,
    showMiss: !pack.ok, match: landedOn1,
    label: N(a) + " · x ≡ 1 (mod " + N(n) + ")",
    sub: landedOn1 ? T("Goal: 1  ·  landed","هدف: ۱  ·  رسید") : T("Goal: 1","هدف: ۱")
  });
  D.text(c, hopText, 286, 590, {size:15, weight:"800", align:"center", color:COL.ink});

  const tableH = drawInvTable(c, 560, 70, 600, pack, Math.max(shownRows, (isSlides()||reduced()) ? pack.hops.length : shownRows), landedOn1, a, n);

  const lines = [
    a + "x ≡ 1 (mod " + n + ")",
    "gcd(" + a + ", " + n + ") = " + g
  ];
  if(landedOn1){
    lines.push(pack.inv + T(" jumps of "," پرش از ") + a + T(" land on 1"," به ۱ می‌رسند"));
    lines.push(a + "⁻¹ ≡ " + pack.inv + " (mod " + n + ")");
  } else if(!pack.ok && st.done){
    lines.push(T("cycled back to 0 without hitting 1","بدون رسیدن به ۱ به ۰ برگشت"));
    lines.push(T("no inverse, because gcd ≠ 1","وارون ندارد، چون ب‌م‌م ≠ ۱"));
  } else {
    lines.push(T("Watch the jumps land, then read k.","فرود پرش‌ها را ببینید، سپس k را بخوانید."));
  }
  let cardY = 70 + tableH + 10;
  if(!live && b===2){
    const steps = MathNT.euclidSteps(11, 7).steps;
    const eu = beatProgress(t, 2, 2);
    const shown = Math.max(1, Math.round(eu * (steps.length + 2)));
    const elines = [];
    steps.forEach((s,i)=>{ if(shown>i) elines.push(s.a + " = " + s.q + "·" + s.b + " + " + s.r); });
    if(shown>steps.length) elines.push("1 = 2·4 − 1·7");
    if(shown>steps.length+1) elines.push("7(−3) + 11(2) = 1");
    cardY += formulaCard(c, 560, cardY, 600, elines, "#f8fbff", 13) + 8;
  }
  formulaCard(c, 560, cardY, 600, lines, landedOn1 ? "#eefaf1" : (!pack.ok && st.done ? "#fdecec" : "#fffdf8"), 14);

  if(!live && b>=3){
    const fail = inverseHopPack(4, 10);
    const fu = (isSlides() || reduced()) ? 1 : beatProgress(t, 2, 3);
    drawJumpClock(c, {
      n:10, cx: 980, cy: 560, r: 78,
      path: fail.path, u: fu, t:t,
      goal: 1, showMiss: true, match: false,
      label: T("4 mod 10: skips 1","۴ پیمانهٔ ۱۰: از ۱ می‌گذرد")
    });
    D.text(c, T("×7 permutes seats; ×8 reverses. 7x ≡ 3 ⇒ x ≡ 2", "×۷ جایگاه‌ها را جابه‌جا می‌کند؛ ×۸ برمی‌گرداند. ۷x ≡ ۳ ⇒ x ≡ ۲"), 40, 668, {size:14, weight:"800", color:COL.ink});
  }
}

function residueGrid(c, a, b, n, x, y, cell){
  const sol = MathNT.linearCongruence(a, b, n);
  const cols = Math.min(n, 11);
  for(let r=0;r<n;r++){
    const col = r % cols, row = Math.floor(r / cols);
    const px = x + col * cell, py = y + row * (cell + 8);
    const val = MathNT.mod(a * r, n);
    const hit = sol.ok && sol.sols.indexOf(r) !== -1;
    D.rr(c, px, py, cell-3, cell-3, 6);
    c.fillStyle = hit ? "#d9f5e3" : "#fff"; c.fill();
    c.strokeStyle = hit ? COL.match : "#e4dccb"; c.lineWidth = hit ? 2.2 : 1; c.stroke();
    D.text(c, D.N(r)+"→"+D.N(val), px + (cell-3)/2, py + (cell-3)/2 + 4, {size: Math.max(10, cell*0.28), weight:"800", align:"center", color: hit ? COL.match : COL.ink});
  }
  return sol;
}

function drawLin(c, t){
  D.workshop(c, W, H);
  const bix = beatIndex(t, 3);
  const live = state.c4Touched;
  D.text(c, T("Solve ax ≡ b by testing residues", "ax ≡ b را با آزمودن مانده‌ها حل کنید"), 40, 40, {size:22, weight:"800", color:COL.ink});

  if(live){
    const sol = residueGrid(c, state.c4a, state.c4b, state.c4n, 60, 90, 52);
    const lines = [
      state.c4a + "x ≡ " + state.c4b + " (mod " + state.c4n + ")",
      "gcd = " + sol.d
    ];
    if(!sol.ok) lines.push("no solution");
    else lines.push(sol.sols.length + " solution(s): " + sol.sols.join(", "));
    if(MathNT.mod(state.c4a, state.c4n)===0){
      lines.push(MathNT.mod(state.c4b, state.c4n)===0 ? "0x ≡ 0: every residue works" : "0x ≡ b ≠ 0: no residue works");
    }
    formulaCard(c, 700, 120, 440, lines, sol.ok ? "#eefaf1" : "#fdecec");
    return;
  }

  const cases = [
    {a:7,b:3,n:11, title:"7x ≡ 3 (mod 11)"},
    {a:4,b:6,n:10, title:"4x ≡ 6 (mod 10)"},
    {a:4,b:3,n:10, title:"4x ≡ 3 (mod 10)"}
  ];
  cases.forEach((cs,i)=>{
    const x = 40 + i*390;
    D.card(c, x, 70, 370, 400, 16, "#fff", "#e4dccb");
    D.text(c, cs.title, x+16, 100, {size:18, weight:"800", color:COL.ink});
    const sol = residueGrid(c, cs.a, cs.b, cs.n, x+16, 120, 32);
    const msg = !sol.ok ? "d = "+sol.d+" does not divide "+cs.b : sol.sols.length+" solution(s): "+sol.sols.join(", ");
    D.text(c, "d = "+sol.d+"   "+msg, x+16, 200, {size:14, weight:"800", color: sol.ok ? COL.match : COL.conflict});
  });

  if(bix>=1){
    formulaCard(c, 40, 490, 1120, [
      bix>=1 ? "4x ≡ 6 (mod 10)  →  2x ≡ 3 (mod 5)  →  x0 = 4  →  4 + j·5  →  4, 9" : "",
      bix>=2 ? "d solutions mod n, infinitely many integers in those d classes" : "",
      bix>=3 ? "0x ≡ 0 (mod 6): all 6 residues;   0x ≡ 1 (mod 6): none" : ""
    ].filter(Boolean));
  }
}

function drawCrt(c, t){
  D.workshop(c, W, H);
  const pack = ch5Pack();
  const mods = pack.mods, rems = pack.rems;
  const sol = MathNT.crtSystem(rems, mods);
  const period = sol.N;
  let tick = state.c5tick;
  if(!state.c5Touched){
    const b = beatIndex(t, 4);
    if(isSlides() || reduced()){
      tick = state.c5clocks===3 ? (b>=3 ? 23 : 0) : (b>=1 ? 8 : 0);
    } else if(state.c5clocks===2){
      tick = Math.min(15, Math.floor(D.progress(t, 0.4, 11.5) * 15));
    } else {
      tick = Math.min(23, Math.floor(D.progress(t, 0.4, 16) * 23));
    }
  }
  tick = Math.max(0, tick|0);
  D.text(c, T("Tick x = ", "تیک x = ") + N(tick), 40, 40, {size:22, weight:"800", color:COL.ink});
  const count = mods.length;
  mods.forEach((n,i)=>{
    const cx = count===2 ? 320 + i*520 : 220 + i*380;
    const cur = MathNT.mod(tick, n);
    const hit = cur === rems[i];
    drawClock(c, {
      n:n, cx:cx, cy: 280, r: count===2 ? 130 : 112,
      current: cur, target: rems[i],
      match: hit, highlight: hit ? [rems[i]] : [],
      label: "x ≡ " + N(rems[i]) + " (mod " + N(n) + ")",
      sub: hit ? T("target hit", "هدف خورده") : T("seat ", "جایگاه ") + N(cur)
    });
  });
  const all = mods.every((n,i)=> MathNT.mod(tick, n)===rems[i]);
  const lines = [
    "clocks = " + mods.join(", "),
    all ? "shared match at x = " + tick : "partial: not every target is hit",
    sol.ok ? "x ≡ " + sol.x + " (mod " + sol.N + ")" : "incompatible"
  ];
  if(state.c5clocks===2){
    const pairs = [];
    for(let x=0;x<15;x++) pairs.push("(" + MathNT.mod(x,3) + "," + MathNT.mod(x,5) + ")");
    lines.push("pairs 0..14: " + pairs.slice(0, 8).join(" "));
    lines.push(pairs.slice(8).join(" ") + "  then repeats");
  } else {
    lines.push("first match 23, next 128 = 23 + 105");
  }
  formulaCard(c, 50, 500, 1100, lines, all ? "#eefaf1" : "#fffdf8");
}

function drawBuild(c, t){
  D.workshop(c, W, H);
  const live = liveC6();
  const b = beatIndex(t, 5);
  D.text(c, T("Live selectors from the current moduli", "انتخاب‌گرهای زنده از پیمانه‌های جاری"), 40, 40, {size:22, weight:"800", color:COL.ink});

  if(!live.coprime){
    formulaCard(c, 80, 120, 1040, [
      "moduli " + live.mods.join(", ") + " are not pairwise coprime",
      "selector construction is disabled",
      "open Chapter 7 for compatibility and LCM"
    ], "#fff9ee");
    live.mods.forEach((n,i)=>{
      drawClock(c, {n:n, cx:220+i*380, cy:430, r:110, current:live.rems[i], target:live.rems[i], label:"mod "+N(n)});
    });
    return;
  }

  const rows = live.selectors.rows;
  const u = beatProgress(t, 5, b);
  rows.forEach((row,i)=>{
    const y = 70 + i*130;
    const show = b>0 || u > i/rows.length || isSlides() || reduced() || state.c6mods.join()!=="3,5,7";
    D.card(c, 40, y, 720, 118, 14, show ? "#fff9ee" : "#fff", "#e4dccb");
    D.text(c, "n = "+row.n+"    Nᵢ = "+row.Ni+"    uᵢ = "+row.ui+"    sᵢ = "+row.si, 60, y+36, {size:18, weight:"800", color:COL.ink});
    D.text(c, "residues (" + row.residues.join(", ") + ")", 60, y+74, {size:18, weight:"800", color:COL.match});
    D.text(c, "want " + live.rems[i] + "  →  term " + (live.rems[i]*row.si), 60, y+102, {size:16, weight:"700"});
  });

  const sum = rows.reduce((s,row,i)=> s + live.rems[i]*row.si, 0);
  const x = MathNT.mod(sum, live.selectors.N);
  const lines = [
    "N = " + live.selectors.N,
    "selectors: " + rows.map(r=>r.si).join(", ")
  ];
  if(b>=1) lines.push("identity: " + rows.map(r=>"("+r.residues.join(",")+")").join("  "));
  if(b>=2) lines.push(live.rems.map((r,i)=> r+"×"+rows[i].si).join(" + ") + " = " + sum);
  if(b>=3 || b>=2) {
    lines.push(sum + " ≡ " + x + " (mod " + live.selectors.N + ")");
    lines.push("check: " + live.mods.map((n,i)=> x + " mod " + n + " = " + MathNT.mod(x,n)).join(" · "));
  }
  formulaCard(c, 790, 90, 370, lines, "#eefaf1");
}

function familyMarks(a, m, max){
  const out = [];
  const r = MathNT.mod(a, m);
  for(let x=r; x<=max; x+=m) out.push(x);
  if(r-m >= 0) { /* keep nonnegative window */ }
  return out;
}

function drawShare(c, t){
  D.workshop(c, W, H);
  const b = beatIndex(t, 6);
  let m = state.c7m, n = state.c7n, a = state.c7a, bb = state.c7b;
  if(!state.c7Touched){
    if(b>=2 && b<3){ a=1; bb=2; m=6; n=4; }
    else { a=1; bb=3; m=6; n=4; }
  }
  const pair = MathNT.crtPair(a, m, bb, n);
  D.text(c, T("Overlap two arithmetic progressions", "دو تصاعد حسابی را هم‌پوشانی کنید"), 40, 40, {size:22, weight:"800", color:COL.ink});

  const max = 36;
  const y1 = 160, y2 = 280;
  drawNumberLine(c, 60, y1, 1080, 0, max, familyMarks(a,m,max).map(v=>({v:v, color:COL.residue, label: v%12===MathNT.mod(a,m) || true ? "" : ""})));
  D.text(c, "x ≡ " + N(a) + " (mod " + N(m) + ")", 60, y1-28, {size:16, weight:"800", color:COL.residue});
  drawNumberLine(c, 60, y2, 1080, 0, max, familyMarks(bb,n,max).map(v=>({v:v, color:COL.visit})));
  D.text(c, "x ≡ " + N(bb) + " (mod " + N(n) + ")", 60, y2-28, {size:16, weight:"800", color:COL.visit});

  const matches = [];
  if(pair.ok){
    for(let x=pair.x; x<=max; x+=pair.l) matches.push(x);
  }
  matches.forEach(v=>{
    const xx = 60 + (v / max) * 1080;
    c.beginPath(); c.arc(xx, 220, 11, 0, Math.PI*2);
    c.fillStyle = COL.match; c.fill();
    D.text(c, N(v), xx, 214, {size:12, weight:"800", align:"center", color:"#fff"});
  });
  if(!pair.ok){
    D.text(c, T("families never meet", "خانواده‌ها هرگز نمی‌رسند"), 600, 220, {size:20, weight:"800", align:"center", color:COL.conflict});
  }

  drawClock(c, {n:m, cx:260, cy:500, r:100, current: pair.ok ? MathNT.mod(pair.x, m) : MathNT.mod(a,m), target: MathNT.mod(a,m), match:pair.ok, conflict:!pair.ok, label:"mod "+N(m)});
  drawClock(c, {n:n, cx:560, cy:500, r:100, current: pair.ok ? MathNT.mod(pair.x, n) : MathNT.mod(bb,n), target: MathNT.mod(bb,n), match:pair.ok, conflict:!pair.ok, label:"mod "+N(n)});

  const lines = [
    "gcd(" + m + ", " + n + ") = " + pair.g,
    "a − b = " + (a - bb),
    pair.ok ? "x ≡ " + pair.x + " (mod " + pair.l + ")" : "incompatible: gcd does not divide a − b"
  ];
  if(pair.ok) lines.push("period is lcm = " + pair.l + ", not " + (m*n));
  formulaCard(c, 760, 400, 390, lines, pair.ok ? "#eefaf1" : "#fdecec");
}

function draw(scene, t){
  if(scene===0) drawClass(ctx, t);
  else if(scene===1) drawArith(ctx, t);
  else if(scene===2) drawInv(ctx, t);
  else if(scene===3) drawLin(ctx, t);
  else if(scene===4) drawCrt(ctx, t);
  else if(scene===5) drawBuild(ctx, t);
  else drawShare(ctx, t);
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

function liveBuildBeat(html, i){
  if(sceneIndex !== 5) return html;
  const live = liveC6();
  if(!live.coprime){
    return "<h3>"+T("Selectors need coprime moduli","انتخاب‌گر به پیمانهٔ دوبه‌دو اول نیاز دارد")+"</h3><p>"+T("These moduli share a factor. Chapter 7 tests compatibility.","این پیمانه‌ها عامل مشترک دارند. فصل ۷ سازگاری را می‌سنجد.")+"</p>";
  }
  const sels = live.selectors.rows.map(r=>r.si);
  const sum = live.selectors.rows.reduce((s,row,k)=> s + live.rems[k]*row.si, 0);
  const x = MathNT.mod(sum, live.selectors.N);
  if(i===0){
    return "<h3>"+T("Build a selector for each clock","برای هر ساعت یک انتخاب‌گر")+"</h3><p>"+M("N = "+live.selectors.N)+". "+T("Live selectors","انتخاب‌گرهای زنده")+": "+M(sels.join(", "))+".</p>";
  }
  if(i===1){
    return "<h3>"+T("Identity residues","مانده‌های همانی")+"</h3><p>"+live.selectors.rows.map(r=>M("("+r.residues.join(",")+")")).join(" ")+".</p>";
  }
  if(i===2){
    return "<h3>"+T("Weight the requested remainders","باقی‌های خواسته‌شده را وزن کنید")+"</h3><p>"+M(live.rems.map((r,k)=>r+"×"+sels[k]).join(" + ")+" = "+sum)+".</p>";
  }
  if(i===3){
    return "<h3>"+T("Check every remainder","هر باقی را بیازمایید")+"</h3><p>"+M(sum+" ≡ "+x+" (mod "+live.selectors.N+")")+". "+live.mods.map((n,k)=>M(x+" ≡ "+live.rems[k]+" (mod "+n+")")).join(" ")+".</p>";
  }
  return html;
}

function stageFirstOn(){
  return !isMobile() && !isSlides();
}
function beatHtml(i){
  const s = scenes[sceneIndex];
  let html = lang==="fa" ? FA_BEATS[sceneIndex][i] : isolateEn(s.beats[i].html);
  if(sceneIndex===5) html = liveBuildBeat(html, i);
  return html;
}
function syncStageCaption(){
  const cap = document.getElementById("stageCap");
  const body = document.getElementById("stageCapBody");
  if(!cap || !body) return;
  const on = stageFirstOn();
  document.body.classList.toggle("stage-first", on);
  cap.hidden = !on;
  if(!on) return;
  const i = currentBeatIndex();
  const key = sceneIndex + ":" + i + ":" + lang;
  if(cap.dataset.key !== key){
    cap.dataset.key = key;
    body.innerHTML = beatHtml(i);
    cap.classList.remove("in");
    void cap.offsetWidth;
    cap.classList.add("in");
  }
}
function renderNotes(){
  const s = scenes[sceneIndex];
  document.documentElement.style.setProperty("--accent", COLORS[sceneIndex % COLORS.length]);
  document.getElementById("kicker").textContent = U().sceneOf(sceneIndex+1) + " · " + U().groups[s.group];
  document.getElementById("sceneTitle").textContent = lang==="fa" ? FA_TITLE[sceneIndex] : s.title;
  beatsEl.innerHTML = s.beats.map((b,i)=>{
    return '<div class="beat '+(b.cls||"")+'" data-i="'+i+'">'+beatHtml(i)+'</div>';
  }).join("");
  updateBeats();
  renderParams();
  [...chapters.children].forEach((el,i)=> el.setAttribute("aria-current", i===sceneIndex ? "true" : "false"));
  if(isMobile()){ mBuildDots(); mApplyView(); mSyncCaption(); mScrollPill(); }
}

function updateBeats(){
  const s = scenes[sceneIndex];
  const stage = stageFirstOn();
  const cur = currentBeatIndex();
  let latest = null;
  let loggedCount = 0;
  beatsEl.querySelectorAll(".beat").forEach((node,i)=>{
    if(stage){
      const logged = i < cur;
      node.classList.toggle("on", logged);
      node.classList.toggle("logged", logged);
      node.classList.toggle("stage-hidden", !logged);
      if(logged){
        loggedCount += 1;
        latest = node;
        if(node.dataset.logged !== "1"){
          node.dataset.logged = "1";
          node.classList.remove("just-logged");
          void node.offsetWidth;
          node.classList.add("just-logged");
        }
      }
    } else {
      node.classList.remove("stage-hidden", "logged", "just-logged");
      const on = sceneTime >= s.beats[i].at;
      node.classList.toggle("on", on);
      if(on) latest = node;
    }
  });
  let empty = document.getElementById("recapEmpty");
  if(stage && loggedCount === 0){
    if(!empty){
      empty = document.createElement("p");
      empty.id = "recapEmpty";
      empty.className = "recap-empty";
      beatsEl.appendChild(empty);
    }
    empty.textContent = T("Earlier notes settle here as the stage advances.", "با پیشروی صحنه، یادداشت‌های قبلی اینجا جمع می‌شوند.");
  } else if(empty){
    empty.remove();
  }
  if(latest && latest.dataset.seen !== "1"){
    latest.dataset.seen = "1";
    if(!isMobile()) latest.scrollIntoView({block:"nearest"});
  }
  syncStageCaption();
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
function slider(id, label, min, max, value){
  return '<label class="param"><span>'+label+'</span><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="1" value="'+value+'"><output id="'+id+'Out">'+N(value)+'</output></label>';
}
function clearInvalid(){ state.err = ""; state.invalid = {}; }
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
      paramsEl.appendChild(box);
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
  if(sid==="class"){
    html += '<div class="legend-mini"><span><i class="sw" style="background:'+COL.residue+'"></i>'+T("current","جاری")+'</span><span><i class="sw" style="background:'+COL.target+'"></i>'+T("class","کلاس")+'</span></div>';
    html += '<div class="ctrl-bar"><div class="num-row">'+field("c1a", T("Integer a","عدد صحیح a"), state.c1a)+field("c1n", T("Modulus n","پیمانه n"), state.c1n)+'</div>';
    html += '<div class="picks"><button type="button" id="c1Reset">'+T("Reset","بازنشانی")+'</button></div></div>';
    const p = divmodSigned(state.c1a, state.c1n);
    html += '<p class="live math" dir="ltr">'+classChainText(p.r, state.c1n, 3)+'</p>';
  } else if(sid==="arith"){
    html += '<div class="ctrl-bar"><div class="num-row">'+field("c2a", T("Step a","گام a"), state.c2a)+field("c2n", T("Modulus n","پیمانه n"), state.c2n)+'</div>';
    html += '<div class="picks"><button type="button" id="c2Reset">'+T("Reset","بازنشانی")+'</button></div></div>';
    html += '<p class="live math" dir="ltr">'+MathNT.jumpCount(state.c2a, state.c2n)+' seats · gcd = '+MathNT.gcd(state.c2a, state.c2n)+'</p>';
  } else if(sid==="inv"){
    html += '<div class="ctrl-bar"><div class="num-row">'+field("c3a", T("Coefficient a","ضریب a"), state.c3a)+field("c3n", T("Modulus n","پیمانه n"), state.c3n)+'</div>';
    html += '<div class="picks"><button type="button" id="c3Reset">'+T("Reset","بازنشانی")+'</button></div></div>';
    const inv = MathNT.modInv(state.c3a, state.c3n);
    html += '<p class="live math" dir="ltr">'+(inv==null ? "no inverse" : state.c3a+"⁻¹ ≡ "+inv+" (mod "+state.c3n+")")+'</p>';
  } else if(sid==="lin"){
    html += '<div class="ctrl-bar"><div class="num-row three">'+field("c4a", T("Coefficient a","ضریب a"), state.c4a)+field("c4b", T("Target remainder b","باقی هدف b"), state.c4b)+field("c4n", T("Modulus n","پیمانه n"), state.c4n)+'</div>';
    html += '<div class="picks"><button type="button" id="c4Reset">'+T("Reset","بازنشانی")+'</button></div></div>';
    const sol = MathNT.linearCongruence(state.c4a, state.c4b, state.c4n);
    html += '<p class="live math" dir="ltr">'+(sol.ok ? "x ≡ "+sol.sols.join(", ") : "no solution")+' (mod '+state.c4n+')</p>';
  } else if(sid==="crt"){
    const pack = ch5Pack();
    const maxTick = MathNT.crtSystem(pack.rems, pack.mods).N * 2;
    html += '<div class="picks"><button type="button" data-clocks="2" aria-pressed="'+(state.c5clocks===2)+'">'+T("2 clocks","۲ ساعت")+'</button><button type="button" data-clocks="3" aria-pressed="'+(state.c5clocks===3)+'">'+T("3 clocks","۳ ساعت")+'</button></div>';
    html += slider("c5tick", T("Shared tick x","تیک مشترک x"), 0, maxTick, Math.min(state.c5tick, maxTick));
    html += '<div class="picks"><button type="button" id="c5Next">'+T("Next match","تطبیق بعدی")+'</button><button type="button" id="c5Reset">'+T("Reset","بازنشانی")+'</button></div>';
  } else if(sid==="build"){
    const live = liveC6();
    html += '<div class="picks"><button type="button" data-c6="3,5,7" aria-pressed="'+(state.c6mods.join()==="3,5,7")+'">3, 5, 7</button><button type="button" data-c6="4,5,7" aria-pressed="'+(state.c6mods.join()==="4,5,7")+'">4, 5, 7</button><button type="button" data-c6="4,6,9" aria-pressed="'+(state.c6mods.join()==="4,6,9")+'">4, 6, 9</button></div>';
    live.mods.forEach((n,i)=>{
      html += slider("c6r"+i, T("Remainder ","باقی ")+N(i+1)+" (mod "+N(n)+")", 0, n-1, live.rems[i]);
    });
    html += '<div class="picks"><button type="button" id="c6Reset">'+T("Reset","بازنشانی")+'</button></div>';
    if(!live.coprime){
      html += '<p class="note-warn">'+T("Selector construction is off. These moduli share a factor — continue in Chapter 7.","ساخت انتخاب‌گر خاموش است. این پیمانه‌ها عامل مشترک دارند — در فصل ۷ ادامه دهید.")+'</p>';
    } else {
      html += '<p class="live math" dir="ltr" id="c6Live">s = '+live.selectors.rows.map(r=>r.si).join(", ")+' · x ≡ '+live.system.x+' (mod '+live.system.N+')</p>';
    }
  } else {
    html += '<div class="picks"><button type="button" data-c7="ok" aria-pressed="'+(state.c7a===1&&state.c7b===3)+'">'+T("Compatible","سازگار")+'</button><button type="button" data-c7="bad" aria-pressed="'+(state.c7a===1&&state.c7b===2)+'">'+T("Clash","برخورد")+'</button><button type="button" id="c7Reset">'+T("Reset","بازنشانی")+'</button></div>';
    html += '<div class="num-row four">'+field("c7m", "m", state.c7m)+field("c7n", "n", state.c7n)+field("c7a", "a", state.c7a)+field("c7b", "b", state.c7b)+'</div>';
    const pair = MathNT.crtPair(state.c7a, state.c7m, state.c7b, state.c7n);
    html += '<p class="live math" dir="ltr">'+(pair.ok ? "x ≡ "+pair.x+" (mod "+pair.l+")" : "incompatible")+'</p>';
    const nextHref = (window.HesabanNav && HesabanNav.withLang) ? HesabanNav.withLang("../periodic-powers/index.html", lang) : "../periodic-powers/index.html?lang="+lang;
    html += '<div class="ctrl-bar handoff"><p>'+U().nextHandoffNote+'</p><a class="btn small solid" id="nextLessonBtn" href="'+nextHref+'">'+U().nextLesson+'</a></div>';
  }
  html += '<div class="side-actions"><button class="btn small solid" id="simBtn" type="button">'+U().replay+'</button></div>';
  paramsEl.innerHTML = html;
  bindParams();
  applyInvalidChrome(false);
}

function keepFocusRender(){
  const keep = document.activeElement && document.activeElement.id;
  renderNotes();
  if(keep && document.getElementById(keep)) document.getElementById(keep).focus();
}

function bindNumber(id, apply){
  const el = document.getElementById(id);
  if(!el) return;
  el.addEventListener("change", apply);
  el.addEventListener("input", apply);
}

function bindParams(){
  const sim = document.getElementById("simBtn");
  if(sim) sim.addEventListener("click", ()=>{ Snd.unlock(); restartScene(); });

  function applyC1(){
    const aEl = document.getElementById("c1a"), nEl = document.getElementById("c1n");
    const a = parseIntSafe(aEl.value, -80, 80);
    const n = parseIntSafe(nEl.value, 2, 24);
    if(a==null || n==null){
      const bad = {};
      if(a==null) bad.c1a = aEl.value;
      if(n==null) bad.c1n = nEl.value;
      rejectInputs(bad, T("Use a in −80…80 and n in 2…24.","a را در ۸۰−…۸۰ و n را در ۲…۲۴ بگذارید."));
      return;
    }
    clearInvalid(); state.c1a = a; state.c1n = n; state.c1Touched = true;
    pauseForParam(); keepFocusRender();
  }
  bindNumber("c1a", applyC1); bindNumber("c1n", applyC1);
  const c1Reset = document.getElementById("c1Reset");
  if(c1Reset) c1Reset.addEventListener("click", ()=>{
    state.c1a = 19; state.c1n = 11; state.c1Touched = false; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });

  function applyC2(){
    const aEl = document.getElementById("c2a"), nEl = document.getElementById("c2n");
    const a = parseIntSafe(aEl.value, 1, 24);
    const n = parseIntSafe(nEl.value, 2, 24);
    if(a==null || n==null){
      const bad = {};
      if(a==null) bad.c2a = aEl.value;
      if(n==null) bad.c2n = nEl.value;
      rejectInputs(bad, T("Use step a in 1…24 and n in 2…24.","گام a را در ۱…۲۴ و n را در ۲…۲۴ بگذارید."));
      return;
    }
    clearInvalid(); state.c2a = a; state.c2n = n; state.c2Touched = true;
    pauseForParam(); keepFocusRender();
  }
  bindNumber("c2a", applyC2); bindNumber("c2n", applyC2);
  const c2Reset = document.getElementById("c2Reset");
  if(c2Reset) c2Reset.addEventListener("click", ()=>{
    state.c2a = 7; state.c2n = 11; state.c2Touched = false; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });

  function applyC3(){
    const aEl = document.getElementById("c3a"), nEl = document.getElementById("c3n");
    const a = parseIntSafe(aEl.value, 0, 40);
    const n = parseIntSafe(nEl.value, 2, 24);
    if(a==null || n==null){
      const bad = {};
      if(a==null) bad.c3a = aEl.value;
      if(n==null) bad.c3n = nEl.value;
      rejectInputs(bad, T("Use a in 0…40 and n in 2…24.","a را در ۰…۴۰ و n را در ۲…۲۴ بگذارید."));
      return;
    }
    clearInvalid(); state.c3a = a; state.c3n = n; state.c3Touched = true;
    pauseForParam(); keepFocusRender();
  }
  bindNumber("c3a", applyC3); bindNumber("c3n", applyC3);
  const c3Reset = document.getElementById("c3Reset");
  if(c3Reset) c3Reset.addEventListener("click", ()=>{
    state.c3a = 7; state.c3n = 11; state.c3Touched = false; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });

  function applyC4(){
    const aEl = document.getElementById("c4a"), bEl = document.getElementById("c4b"), nEl = document.getElementById("c4n");
    const a = parseIntSafe(aEl.value, 0, 40);
    const b = parseIntSafe(bEl.value, 0, 40);
    const n = parseIntSafe(nEl.value, 2, 18);
    if(a==null || b==null || n==null){
      const bad = {};
      if(a==null) bad.c4a = aEl.value;
      if(b==null) bad.c4b = bEl.value;
      if(n==null) bad.c4n = nEl.value;
      rejectInputs(bad, T("Use a,b in 0…40 and n in 2…18.","a و b را در ۰…۴۰ و n را در ۲…۱۸ بگذارید."));
      return;
    }
    clearInvalid(); state.c4a = a; state.c4b = b; state.c4n = n; state.c4Touched = true;
    pauseForParam(); keepFocusRender();
  }
  bindNumber("c4a", applyC4); bindNumber("c4b", applyC4); bindNumber("c4n", applyC4);
  const c4Reset = document.getElementById("c4Reset");
  if(c4Reset) c4Reset.addEventListener("click", ()=>{
    state.c4a = 7; state.c4b = 3; state.c4n = 11; state.c4Touched = false; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });

  document.querySelectorAll("[data-clocks]").forEach(btn=> btn.addEventListener("click", ()=>{
    state.c5clocks = Number(btn.dataset.clocks);
    state.c5tick = 0; state.c5Touched = true; clearInvalid();
    pauseForParam(); renderNotes();
  }));
  const c5tick = document.getElementById("c5tick");
  if(c5tick) c5tick.addEventListener("input", ()=>{
    state.c5tick = Number(c5tick.value); state.c5Touched = true;
    const o = document.getElementById("c5tickOut"); if(o) o.textContent = N(state.c5tick);
    pauseForParam();
  });
  const c5Next = document.getElementById("c5Next");
  if(c5Next) c5Next.addEventListener("click", ()=>{
    const pack = ch5Pack();
    const nxt = nextMatchAfter(state.c5tick, pack.rems, pack.mods);
    if(nxt!=null) state.c5tick = nxt;
    state.c5Touched = true; pauseForParam(); renderNotes();
  });
  const c5Reset = document.getElementById("c5Reset");
  if(c5Reset) c5Reset.addEventListener("click", ()=>{
    state.c5clocks = 2; state.c5tick = 0; state.c5Touched = false; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });

  document.querySelectorAll("[data-c6]").forEach(btn=> btn.addEventListener("click", ()=>{
    state.c6mods = btn.dataset.c6.split(",").map(Number);
    state.c6rems = state.c6mods.map((n,i)=> MathNT.mod(state.c6rems[i] == null ? 0 : state.c6rems[i], n));
    if(btn.dataset.c6==="3,5,7") state.c6rems = [2,3,2];
    if(btn.dataset.c6==="4,5,7") state.c6rems = [2,3,2];
    if(btn.dataset.c6==="4,6,9") state.c6rems = [2,2,2];
    clearInvalid(); pauseForParam(); renderNotes();
  }));
  [0,1,2].forEach(i=>{
    const el = document.getElementById("c6r"+i);
    if(!el) return;
    el.addEventListener("input", ()=>{
      state.c6rems[i] = Number(el.value);
      const o = document.getElementById("c6r"+i+"Out"); if(o) o.textContent = N(state.c6rems[i]);
      pauseForParam();
      const live = liveC6();
      const box = document.getElementById("c6Live");
      if(box && live.coprime) box.textContent = "s = "+live.selectors.rows.map(r=>r.si).join(", ")+" · x ≡ "+live.system.x+" (mod "+live.system.N+")";
      beatsEl.querySelectorAll(".beat").forEach((node, bi)=>{ node.innerHTML = liveBuildBeat("", bi); });
    });
  });
  const c6Reset = document.getElementById("c6Reset");
  if(c6Reset) c6Reset.addEventListener("click", ()=>{
    state.c6mods = [3,5,7]; state.c6rems = [2,3,2]; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });

  document.querySelectorAll("[data-c7]").forEach(btn=> btn.addEventListener("click", ()=>{
    state.c7m = 6; state.c7n = 4; state.c7a = 1;
    state.c7b = btn.dataset.c7==="bad" ? 2 : 3;
    state.c7Touched = true; clearInvalid(); pauseForParam(); renderNotes();
  }));
  function applyC7(){
    const mEl = document.getElementById("c7m"), nEl = document.getElementById("c7n");
    const aEl = document.getElementById("c7a"), bEl = document.getElementById("c7b");
    const m = parseIntSafe(mEl.value, 2, 18);
    const n = parseIntSafe(nEl.value, 2, 18);
    const a = parseIntSafe(aEl.value, 0, 36);
    const b = parseIntSafe(bEl.value, 0, 36);
    if(m==null || n==null || a==null || b==null){
      const bad = {};
      if(m==null) bad.c7m = mEl.value;
      if(n==null) bad.c7n = nEl.value;
      if(a==null) bad.c7a = aEl.value;
      if(b==null) bad.c7b = bEl.value;
      rejectInputs(bad, T("Use moduli 2…18 and remainders 0…36.","پیمانه را در ۲…۱۸ و باقی را در ۰…۳۶ بگذارید."));
      return;
    }
    clearInvalid();
    state.c7m = m; state.c7n = n; state.c7a = a; state.c7b = b; state.c7Touched = true;
    pauseForParam(); keepFocusRender();
  }
  bindNumber("c7m", applyC7); bindNumber("c7n", applyC7); bindNumber("c7a", applyC7); bindNumber("c7b", applyC7);
  const c7Reset = document.getElementById("c7Reset");
  if(c7Reset) c7Reset.addEventListener("click", ()=>{
    state.c7m = 6; state.c7n = 4; state.c7a = 1; state.c7b = 3; state.c7Touched = false; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });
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
  syncStageCaption();
  const cap = document.getElementById("stageCap");
  const capH = (stageFirstOn() && cap && !cap.hidden) ? Math.ceil(cap.getBoundingClientRect().height) + 18 : 0;
  const availH = Math.max(120, cssH - capH);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  if(v === "full"){
    const s = Math.min(cssW / W, availH / H);
    const ox = (cssW - W*s)/2, oy = (availH - H*s)/2;
    ctx.setTransform(dpr*s, 0, 0, dpr*s, dpr*ox, dpr*oy);
    paintStage();
  } else {
    paintStage();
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
  clearInvalid();
  const cap = document.getElementById("stageCap");
  if(cap) cap.dataset.key = "";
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
function restartScene(){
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
  const cap = document.getElementById("stageCap");
  if(cap) cap.dataset.key = "";
  if(isSlides()){ playing = false; stopLoop(); goSlide(sceneIndex, currentBeatIndex()); }
  else { stopLoop(); sceneTime = 0; prevTime = 0; playing = false; renderNotes(); updatePlayBtn(); startLoop(); drawScene(); }
}

const mMQ = window.matchMedia("(max-width: 768px)");
const isMobile = ()=> mMQ.matches;
const M_TXT = {
  en:{full:"Full", anim:"Animation", graph:"Graph", notes:"Notes", controls:"Controls", expand:"Expand graphic", close:"Close", prevBeat:"Previous note", nextBeat:"Next note", views:"Graphic view"},
  fa:{full:"کامل", anim:"انیمیشن", graph:"نمودار", notes:"یادداشت", controls:"کنترل‌ها", expand:"بزرگ‌نمایی تصویر", close:"بستن", prevBeat:"یادداشت قبلی", nextBeat:"یادداشت بعدی", views:"نمای تصویر"}
};
const MT = ()=> M_TXT[lang] || M_TXT.en;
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
  sceneTime = 0; prevTime = 0; playing = true; updatePlayBtn();
});
document.getElementById("prevBtn").addEventListener("click", ()=>{ Snd.unlock(); if(isSlides()) stepSlide(-1); else goScene(sceneIndex-1, false); });
document.getElementById("nextBtn").addEventListener("click", ()=>{ Snd.unlock(); if(isSlides()) stepSlide(1); else goScene(sceneIndex+1, false); });
document.getElementById("autoAdv").addEventListener("change", (e)=>{ autoAdvance = e.target.checked; });
window.addEventListener("resize", resize);

Player.bindPage({
  sound: Snd,
  onLang: function(next){ setLang(next); },
  onMode: function(next){ setViewMode(next); },
  onSpeed: function(){ drawScene(); },
  onSound: function(){}
});

window.__HESABAN_CONG = {
  state: state,
  scenes: scenes,
  liveC6: liveC6,
  ch5Pack: ch5Pack,
  nextMatchAfter: nextMatchAfter,
  divmodSigned: divmodSigned,
  congruent: congruent,
  get sceneIndex(){ return sceneIndex; },
  get sceneTime(){ return sceneTime; },
  goScene: function(i){ goScene(i, false); },
  seek: function(t){ sceneTime = Math.max(0, Number(t)||0); prevTime = sceneTime; playing = false; updatePlayBtn(); drawScene(); },
  controls: function(){ return paramsEl.innerHTML; },
  notesBox: function(){
    const notes = document.getElementById("notes");
    return {scrollHeight: notes.scrollHeight, clientHeight: notes.clientHeight, beatsSH: beatsEl.scrollHeight, beatsCH: beatsEl.clientHeight, paramsSH: paramsEl.scrollHeight, paramsCH: paramsEl.clientHeight};
  }
};

lang = Player.lang;
viewMode = Player.mode;
applyPageChrome();
renderNotes();
resize();
updatePlayBtn();
if(isSlides()) goSlide(sceneIndex, currentBeatIndex());
else { drawScene(); startLoop(); }
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>drawScene());
})();
