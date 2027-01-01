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
  c2a: 19, c2b: 8, c2c: 14, c2d: 3, c2n: 11, c2Touched: false,
  c3a: 7, c3n: 11, c3Touched: false,
  c4a: 7, c4b: 3, c4n: 11, c4Touched: false,
  c5clocks: 2, c5m: [3,5,7], c5r: [2,3,2], c5tick: 0, c5Touched: false,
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
  const count = state.c5clocks === 3 ? 3 : 2;
  return {
    mods: state.c5m.slice(0, count),
    rems: state.c5r.slice(0, count).map((r,i)=> MathNT.mod(r, state.c5m[i]))
  };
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
  return MathNT.mod(r - 1, n);
}
function residuePath(value, n){
  const r = MathNT.mod(value, n);
  const path = [0];
  for(let k=1;k<=r;k++) path.push(k);
  return path;
}
function mulPath(a, c, n){
  const step = MathNT.mod(a, n);
  const times = Math.max(1, MathNT.mod(c, n) || (c === 0 ? 0 : n));
  const path = [0];
  let x = 0;
  const hops = c === 0 ? 0 : (MathNT.mod(c, n) === 0 ? n : MathNT.mod(c, n));
  for(let k=0;k<hops;k++){
    x = MathNT.mod(x + step, n);
    path.push(x);
  }
  return path.length ? path : [0];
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
  const a = state.c1a;
  const n = state.c1n;
  const win = classRange(a, n);
  const pack = win.pack;
  const r = pack.r;
  const wrapU = live && (isSlides() || reduced()) ? 1 : classWrapU(t, live ? Math.max(b, t>=4.6 ? b : 0) : b);
  const wrapLive = live ? ((isSlides() || reduced()) ? 1 : (t < 0.4 ? 0 : D.progress(t, 0.5, Math.max(6, scenes[0].dur - 2)))) : wrapU;
  const uWrap = live ? wrapLive : wrapU;
  legend(c, [
    {color:COL.residue, label:T("current seat","جایگاه جاری")},
    {color:COL.target, label:T("same class","همان کلاس")},
    {color:COL.conflict, label:T("non-example","ناجوری")}
  ], 40, 50);

  const gold = [pack.neg, r, pack.pos];
  if(uWrap > 0.78) gold.push(pack.pos2);
  const miss = classNonExample(r, n);
  const showMiss = b>=3 || (live && uWrap > 0.92);
  const conflict = showMiss ? [miss] : [];
  const cx = 600, cy = 390, R = 156;
  const reachMax = Math.max(-win.min, win.max);
  const spacing = Math.min(30, 500 / Math.max(1, -win.min), 500 / Math.max(1, win.max));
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
    label: T("mod ","پیمانهٔ ") + N(n)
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

}

function drawArith(c, t){
  D.workshop(c, W, H);
  const b = beatIndex(t, 1);
  const a = state.c2a, bb = state.c2b, cc = state.c2c, d = state.c2d, n = state.c2n;
  const u = (isSlides() || reduced()) ? 1 : beatProgress(t, 1, b);
  const ra = MathNT.mod(a, n), rb = MathNT.mod(bb, n);
  const rc = MathNT.mod(cc, n), rd = MathNT.mod(d, n);
  let path = residuePath(a, n);
  let match = false;
  let highlight = [];
  if(b===0){
    path = residuePath(a, n);
    highlight = [ra, rb, rc, rd];
    match = ra===rb && rc===rd;
  } else if(b===1){
    path = residuePath(a + cc, n);
    highlight = [MathNT.mod(a+cc, n), MathNT.mod(bb+d, n), MathNT.mod(a-cc, n), MathNT.mod(bb-d, n)];
    match = MathNT.mod(a+cc, n)===MathNT.mod(bb+d, n);
  } else if(b===2){
    path = mulPath(a, cc, n);
    highlight = [MathNT.mod(a*cc, n), MathNT.mod(bb*d, n)];
    match = MathNT.mod(a*cc, n)===MathNT.mod(bb*d, n);
  } else {
    const g = MathNT.gcd(cc, n);
    if(g===1){
      path = mulPath(cc, 1, n);
      highlight = [MathNT.mod(cc, n)];
      match = true;
    } else {
      const y = n / g;
      path = mulPath(cc, y, n);
      highlight = [0, y];
      match = false;
    }
  }
  drawJumpClock(c, {
    n:n, cx:600, cy:360, r:200, path:path, u:u, t:t,
    showMiss: b===3 && MathNT.gcd(cc, n)>1, match: match && u>=1,
    label: T("mod ","پیمانهٔ ") + N(n)
  });
  highlight.forEach(seat=>{
    const p = D.clockPoint(600, 360, 200, seat, n);
    c.beginPath(); c.arc(p.x, p.y, 20, 0, Math.PI*2);
    c.strokeStyle = COL.target; c.lineWidth = 2.4; c.stroke();
  });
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
  const a = state.c3a;
  const n = state.c3n;
  const pack = inverseHopPack(a, n);
  const u = invJumpU(t, true, b);

  const st = hopProgress(pack.path, u);
  const landedOn1 = pack.ok && st.done;
  const shownRows = st.k;
  const hopCap = st.k <= 0 ? T("mod ","پیمانهٔ ") + N(n) : ("Jump " + st.k + " → seat " + (st.hopU>=0.999 ? st.to : st.from));

  drawJumpClock(c, {
    n:n, cx: 340, cy: 370, r: 188,
    path: pack.path, u:u, t:t,
    goal: 1, pulseGoal: landedOn1,
    showMiss: !pack.ok, match: landedOn1,
    label: hopCap
  });

  drawInvTable(c, 640, 90, 500, pack, Math.max(shownRows, (isSlides()||reduced()) ? pack.hops.length : shownRows), landedOn1, a, n);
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
  residueGrid(c, state.c4a, state.c4b, state.c4n, 220, 140, 70);
}

function drawCrt(c, t){
  D.workshop(c, W, H);
  const pack = ch5Pack();
  const mods = pack.mods, rems = pack.rems;
  const sol = MathNT.crtSystem(rems, mods);
  let tick = state.c5tick;
  if(!state.c5Touched){
    const span = sol.ok ? sol.N : Math.max.apply(null, mods) * 2;
    if(isSlides() || reduced()) tick = sol.ok ? sol.x : 0;
    else tick = Math.min(span, Math.floor(D.progress(t, 0.4, 16) * span));
  }
  tick = Math.max(0, tick|0);
  const count = mods.length;
  mods.forEach((n,i)=>{
    const cx = count===2 ? 340 + i*520 : 220 + i*380;
    const cur = MathNT.mod(tick, n);
    const hit = cur === rems[i];
    drawClock(c, {
      n:n, cx:cx, cy: 370, r: count===2 ? 168 : 140,
      current: cur, target: rems[i],
      match: hit, highlight: hit ? [rems[i]] : [],
      label: "mod " + N(n)
    });
  });
}

function drawBuild(c, t){
  D.workshop(c, W, H);
  const live = liveC6();
  const b = beatIndex(t, 5);

  if(!live.coprime){
    live.mods.forEach((n,i)=>{
      drawClock(c, {n:n, cx:220+i*380, cy:380, r:140, current:live.rems[i], target:live.rems[i], label:"mod "+N(n)});
    });
    return;
  }

  const rows = live.selectors.rows;
  const u = beatProgress(t, 5, b);
  rows.forEach((row,i)=>{
    const y = 80 + i*190;
    const show = b>0 || u > i/rows.length || isSlides() || reduced() || state.c6mods.join()!=="3,5,7";
    D.card(c, 180, y, 840, 168, 14, show ? "#fff9ee" : "#fff", "#e4dccb");
    D.text(c, "n = "+row.n+"    Nᵢ = "+row.Ni+"    uᵢ = "+row.ui+"    sᵢ = "+row.si, 210, y+48, {size:22, weight:"800", color:COL.ink});
    D.text(c, "(" + row.residues.join(", ") + ")", 210, y+100, {size:22, weight:"800", color:COL.match});
    D.text(c, live.rems[i] + " × " + row.si, 210, y+140, {size:20, weight:"700"});
  });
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
  const m = state.c7m, n = state.c7n, a = state.c7a, bb = state.c7b;
  const pair = MathNT.crtPair(a, m, bb, n);

  const max = 36;
  const y1 = 180, y2 = 320;
  drawNumberLine(c, 80, y1, 1040, 0, max, familyMarks(a,m,max).map(v=>({v:v, color:COL.residue})));
  D.text(c, "x ≡ " + N(a) + " (mod " + N(m) + ")", 80, y1-28, {size:16, weight:"800", color:COL.residue});
  drawNumberLine(c, 80, y2, 1040, 0, max, familyMarks(bb,n,max).map(v=>({v:v, color:COL.visit})));
  D.text(c, "x ≡ " + N(bb) + " (mod " + N(n) + ")", 80, y2-28, {size:16, weight:"800", color:COL.visit});

  const matches = [];
  if(pair.ok){
    for(let x=pair.x; x<=max; x+=pair.l) matches.push(x);
  }
  matches.forEach(v=>{
    const xx = 80 + (v / max) * 1040;
    c.beginPath(); c.arc(xx, 250, 11, 0, Math.PI*2);
    c.fillStyle = COL.match; c.fill();
    D.text(c, N(v), xx, 244, {size:12, weight:"800", align:"center", color:"#fff"});
  });

  drawClock(c, {n:m, cx:380, cy:540, r:120, current: pair.ok ? MathNT.mod(pair.x, m) : MathNT.mod(a,m), target: MathNT.mod(a,m), match:pair.ok, conflict:!pair.ok, label:"mod "+N(m)});
  drawClock(c, {n:n, cx:820, cy:540, r:120, current: pair.ok ? MathNT.mod(pair.x, n) : MathNT.mod(bb,n), target: MathNT.mod(bb,n), match:pair.ok, conflict:!pair.ok, label:"mod "+N(n)});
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

function workBlock(lines){
  if(!lines || !lines.length) return "";
  return '<div class="work" dir="ltr">' + lines.map(line => '<div class="math">'+line+'</div>').join("") + "</div>";
}
function liveBeat(i){
  const en = lang !== "fa";
  const H = (title, body)=> "<h3>"+title+"</h3><p>"+body+"</p>";
  if(sceneIndex===0){
    const a = state.c1a, n = state.c1n, pack = classPack(a, n), r = pack.r;
    const miss = classNonExample(r, n);
    if(i===0) return H(en?"Same remainder, same class":"باقی یکسان، کلاس یکسان", M("a ≡ b (mod n)")+(en?" when both leave the same remainder on the mod n clock.":" یعنی هر دو روی ساعت n یک باقی می‌گذارند."));
    if(i===1) return H(en?"Remainder versus congruence":"باقی در برابر همنهشتی", M(signed(a)+" mod "+n+" = "+r)+(en?" is a remainder. ":" یک باقی است. ")+M(signed(pack.neg)+" ≡ "+r+" ≡ "+signed(a)+" (mod "+n+")")+(en?" says they land together.":" یعنی با هم می‌نشینند."));
    if(i===2) return H(en?"Three names, one seat":"سه نام، یک جایگاه", M(signed(pack.neg)+" = (−1)·"+n+" + "+r)+", "+M(r+" = 0·"+n+" + "+r)+", "+M(signed(pack.pos)+" = 1·"+n+" + "+r)+". "+(en?"All three occupy seat ":"هر سه روی جایگاه ")+M(String(r))+ (en?".":" می‌نشینند."));
    return H(en?"The class and a non-example":"کلاس و یک ناجور", M(classChainText(r, n, 3))+". "+(en?"Nearby, ":"در کنارش ")+M(miss+" ≢ "+r+" (mod "+n+")")+".");
  }
  if(sceneIndex===1){
    const a=state.c2a, b=state.c2b, c=state.c2c, d=state.c2d, n=state.c2n;
    const ra=MathNT.mod(a,n), rb=MathNT.mod(b,n), rc=MathNT.mod(c,n), rd=MathNT.mod(d,n);
    const g=MathNT.gcd(c, n);
    if(i===0) return H(en?"Same remainders mod n":"باقی‌های یکسان به پیمانهٔ n", M(a+" ≡ "+ra)+", "+M(b+" ≡ "+rb)+", "+M(c+" ≡ "+rc)+", "+M(d+" ≡ "+rd)+" (mod "+n+"). "+(ra===rb && rc===rd ? (en?"The pairs share seats.":"جفت‌ها جایگاه مشترک دارند.") : (en?"The clock shows each actual residue.":"ساعت باقی واقعی هر عدد را نشان می‌دهد.")));
    if(i===1) return H(en?"Addition & Subtraction":"جمع و تفریق", M((a+c)+" ≡ "+MathNT.mod(a+c,n))+" and "+M((b+d)+" ≡ "+MathNT.mod(b+d,n))+" (mod "+n+"). "+M((a-c)+" ≡ "+MathNT.mod(a-c,n))+", "+M((b-d)+" ≡ "+MathNT.mod(b-d,n))+".");
    if(i===2) return H(en?"Multiplication":"ضرب", M(a+" · "+c+" = "+(a*c)+" ≡ "+MathNT.mod(a*c,n))+" and "+M(b+" · "+d+" = "+(b*d)+" ≡ "+MathNT.mod(b*d,n))+" (mod "+n+").");
    if(g===1) return H(en?"Conditional Cancellation":"حذف شرطی", M("gcd("+c+", "+n+") = 1")+(en?", so multiplying by ":"، پس ضرب در ")+M(String(c))+(en?" can be cancelled modulo ":" به پیمانهٔ ")+M(String(n))+(en?".":" حذف‌شدنی است."));
    const y = n / g;
    return H(en?"Conditional Cancellation":"حذف شرطی", M("gcd("+c+", "+n+") = "+g)+". "+M(c+"·0 ≡ "+c+"·"+y+" (mod "+n+")")+(en?" yet ":" ولی ")+M("0 ≢ "+y+" (mod "+n+")")+".");
  }
  if(sceneIndex===2){
    const a=state.c3a, n=state.c3n, pack=inverseHopPack(a, n), g=MathNT.gcd(a, n);
    if(i===0) return H(en?"Solve a·x ≡ 1 (mod n)":"حل a·x ≡ 1 (mod n)", M(a+"x ≡ 1 (mod "+n+")")+(en?" asks how many jumps of ":" می‌پرسد چند پرش ")+M(String(a))+(en?" land on seat 1.":" به جایگاه ۱ می‌رسد."));
    if(i===1) return H(en?"Count the jumps to seat 1":"پرش‌ها تا جایگاه ۱", pack.ok ? M(a+"×"+pack.inv+" ≡ 1")+(en?", so ":"، پس ")+M(a+"⁻¹ ≡ "+pack.inv+" (mod "+n+")")+"." : M("gcd("+a+", "+n+") = "+g)+(en?". The jumps return to 0 without landing on 1.":" . پرش‌ها بدون رسیدن به ۱ به ۰ برمی‌گردند."));
    if(i===2){
      if(!pack.ok) return H(en?"Extended Euclid needs gcd 1":"اقلیدس به ب‌م‌م ۱ نیاز دارد", M("gcd("+a+", "+n+") = "+g)+(en?", so there is no Bézout combination equal to 1.":"، پس ترکیب بزو برابر ۱ وجود ندارد."));
      const steps = MathNT.euclidSteps(n, a).steps.map(s=>M(s.a+" = "+s.q+"·"+s.b+" + "+s.r)).join(en?", ":"، ");
      return H(en?"Extended Euclid builds the inverse":"اقلیدس گسترش‌یافته وارون را می‌سازد", steps+". "+M(a+"⁻¹ ≡ "+pack.inv+" (mod "+n+")")+".");
    }
    return H(en?"Inverse exists only when gcd is 1":"وارون فقط وقتی ب‌م‌م ۱ است", pack.ok ? (en?"Multiplying by ":"ضرب در ")+M(String(a))+(en?" permutes the residues, and multiplying by ":" مانده‌ها را جابه‌جا می‌کند و ضرب در ")+M(String(pack.inv))+(en?" reverses that.":" آن را برمی‌گرداند.") : (en?"The +":"پرش‌های +")+M(String(a))+(en?" cycle skips seat 1, so no inverse exists.":" جایگاه ۱ را رد می‌کنند، پس وارون نیست."));
  }
  if(sceneIndex===3){
    const a=state.c4a, b=state.c4b, n=state.c4n, sol=MathNT.linearCongruence(a, b, n);
    if(i===0) return H(en?"Residues of a·x modulo n":"مانده‌های a·x به پیمانهٔ n", M(a+"x ≡ "+b+" (mod "+n+")")+(en?" — the grid marks every residue that works.":" — جدول هر ماندهٔ درست را نشان می‌دهد."));
    if(i===1) return H(en?"Divide out the gcd":"ب‌م‌م را بیرون بکشید", M("g = gcd("+a+", "+n+") = "+sol.d)+". "+(sol.ok ? (en?"g divides ":"g می‌شمارد ")+M(String(b))+"." : (en?"g does not divide ":"g نمی‌شمارد ")+M(String(b))+(en?", so there is no solution.":"، پس جواب نیست.")));
    if(i===2) return H(en?"All solutions of a·x ≡ b":"همهٔ جواب‌های a·x ≡ b", sol.ok ? M("x ≡ "+sol.sols.join(", ")+" (mod "+n+")")+"." : (en?"No residue satisfies the congruence.":"هیچ مانده‌ای همنهشتی را برقرار نمی‌کند."));
    return H(en?"How many residue solutions":"چند جواب مانده", sol.ok ? (en?"There are exactly ":"دقیقاً ")+M(String(sol.sols.length))+(en?" residue solutions.":" جواب مانده هست.") : (en?"There are no residue solutions.":"جواب مانده‌ای نیست."));
  }
  if(sceneIndex===4){
    const pack=ch5Pack(), sol=MathNT.crtSystem(pack.rems, pack.mods);
    const sys = pack.rems.map((r,k)=> "x ≡ "+r+" (mod "+pack.mods[k]+")").join(", ");
    if(i===0) return H(en?"Advance the clocks together":"ساعت‌ها را با هم جلو ببرید", M(sys)+". "+(sol.ok ? (en?"A shared hit is x = ":"برخورد مشترک ")+M(String(sol.x))+"." : (en?"These clocks are not yet compatible.":"این ساعت‌ها هنوز سازگار نیستند.")));
    if(i===1) return H(en?"Distinct seat combinations":"ترکیب‌های متمایز جایگاه", (en?"The clocks run through their seat pairs until the pattern repeats at the period.":"ساعت‌ها جفت جایگاه‌ها را تا تکرار در دوره می‌پیمایند."));
    if(i===2) return H(en?"One class modulo the period":"یک کلاس به پیمانهٔ دوره", sol.ok ? M("x ≡ "+sol.x+" (mod "+sol.N+")")+"." : (en?"The moduli are not compatible, so there is no common class.":"پیمانه‌ها سازگار نیستند، پس کلاس مشترک نیست."));
    return H(en?"Read the shared solution":"جواب مشترک را بخوانید", sol.ok ? M("x = "+sol.x+" + "+sol.N+"t")+"." : (en?"No shared tick exists for these remainders.":"برای این باقی‌ها تیک مشترکی نیست."));
  }
  if(sceneIndex===5){
    const live=liveC6();
    if(!live.coprime) return H(en?"Selectors need coprime moduli":"انتخاب‌گر به پیمانهٔ دوبه‌دو اول نیاز دارد", (en?"These moduli share a factor: ":"این پیمانه‌ها عامل مشترک دارند: ")+M(live.mods.join(", "))+". "+(en?"Use the last chapter for compatibility.":"برای سازگاری فصل آخر را ببینید."));
    const sels=live.selectors.rows.map(r=>r.si);
    const sum=live.selectors.rows.reduce((s,row,k)=> s+live.rems[k]*row.si, 0);
    const x=MathNT.mod(sum, live.selectors.N);
    if(i===0) return H(en?"Build a selector for each clock":"برای هر ساعت یک انتخاب‌گر", M("N = "+live.selectors.N)+". "+M("s = "+sels.join(", "))+". ");
    if(i===1) return H(en?"Identity residues":"مانده‌های همانی", live.selectors.rows.map(r=>M("("+r.residues.join(",")+")")).join(" ")+".");
    if(i===2) return H(en?"Weight the remainders":"باقی‌ها را وزن کنید", M(live.rems.map((r,k)=>r+"×"+sels[k]).join(" + ")+" = "+sum)+".");
    return H(en?"Check every remainder":"هر باقی را بیازمایید", M(sum+" ≡ "+x+" (mod "+live.selectors.N+")")+". "+live.mods.map((n,k)=>M(x+" ≡ "+live.rems[k]+" (mod "+n+")")).join(" ")+".");
  }
  const m=state.c7m, n=state.c7n, a=state.c7a, bb=state.c7b, pair=MathNT.crtPair(a, m, bb, n);
  if(i===0) return H(en?"Compatibility uses the gcd":"سازگاری با ب‌م‌م", M("g = gcd("+m+", "+n+") = "+pair.g)+(en?" must divide ":" باید بشمارد ")+M(a+" − "+bb)+". ");
  if(i===1) return H(en?"Compatible overlap":"هم‌پوشانی سازگار", pair.ok ? M("x ≡ "+a+" (mod "+m+")")+", "+M("x ≡ "+bb+" (mod "+n+")")+" → "+M("x ≡ "+pair.x+" (mod "+pair.l+")")+"." : (en?"These remainders are not compatible.":"این باقی‌ها سازگار نیستند."));
  if(i===2) return H(en?"When the families clash":"وقتی خانواده‌ها برخورد می‌کنند", pair.ok ? (en?"The families meet, so this pair is compatible.":"خانواده‌ها می‌رسند، پس این جفت سازگار است.") : M(a+" ≢ "+bb+" (mod "+pair.g+")")+(en?", so the families never meet.":"، پس خانواده‌ها هرگز نمی‌رسند."));
  return H(en?"The period is the LCM":"دوره همان ک‌م‌م است", M("lcm("+m+", "+n+") = "+pair.l)+". "+(pair.ok ? M("x ≡ "+pair.x+" (mod "+pair.l+")")+"." : (en?"No common solution.":"جواب مشترک نیست.")));
}
function beatWork(i){
  const lines = [];
  if(sceneIndex===0){
    const a = state.c1a;
    const n = state.c1n;
    const pack = classPack(a, n);
    const r = pack.r;
    const miss = classNonExample(r, n);
    if(i===0){
      lines.push("a ≡ b (mod n)");
      lines.push("n | (a − b)");
    } else if(i===1){
      lines.push(signed(a) + " = (" + signed(pack.q) + ") × " + n + " + " + r);
      lines.push(signed(pack.neg) + " ≡ " + r + " ≡ " + signed(pack.pos) + " (mod " + n + ")");
    } else if(i===2){
      lines.push(signed(pack.neg) + " = (−1) × " + n + " + " + r);
      lines.push(signed(r) + " = 0 × " + n + " + " + r);
      lines.push(signed(pack.pos) + " = 1 × " + n + " + " + r);
    } else {
      lines.push(signed(pack.neg) + " = (−1) × " + n + " + " + r);
      lines.push(signed(r) + " = 0 × " + n + " + " + r);
      lines.push(signed(pack.pos) + " = 1 × " + n + " + " + r);
      lines.push(signed(pack.pos2) + " = 2 × " + n + " + " + r);
      lines.push(classChainText(r, n, 3));
      lines.push("[" + r + "] = {…, " + pack.farNeg + ", " + pack.neg + ", " + r + ", " + pack.pos + ", " + pack.pos2 + ", …}");
      lines.push(miss + " ≢ " + r + " (mod " + n + ")");
    }
  } else if(sceneIndex===1){
    const a=state.c2a, b=state.c2b, c=state.c2c, d=state.c2d, n=state.c2n;
    if(i===0){
      lines.push(a + " ≡ " + MathNT.mod(a,n) + ",  " + b + " ≡ " + MathNT.mod(b,n) + " (mod " + n + ")");
      lines.push(c + " ≡ " + MathNT.mod(c,n) + ",  " + d + " ≡ " + MathNT.mod(d,n) + " (mod " + n + ")");
    } else if(i===1){
      lines.push(a + " + " + c + " = " + (a+c) + " ≡ " + MathNT.mod(a+c,n) + " (mod " + n + ")");
      lines.push(b + " + " + d + " = " + (b+d) + " ≡ " + MathNT.mod(b+d,n) + " (mod " + n + ")");
      lines.push(a + " − " + c + " = " + (a-c) + " ≡ " + MathNT.mod(a-c,n) + " (mod " + n + ")");
      lines.push(b + " − " + d + " = " + (b-d) + " ≡ " + MathNT.mod(b-d,n) + " (mod " + n + ")");
    } else if(i===2){
      lines.push(a + " · " + c + " = " + (a*c) + " ≡ " + MathNT.mod(a*c,n) + " (mod " + n + ")");
      lines.push(b + " · " + d + " = " + (b*d) + " ≡ " + MathNT.mod(b*d,n) + " (mod " + n + ")");
    } else {
      const g = MathNT.gcd(c, n);
      lines.push("gcd(" + c + ", " + n + ") = " + g);
      if(g===1) lines.push("cancellation by " + c + " is valid mod " + n);
      else {
        const y = n / g;
        lines.push(c + "·0 ≡ " + c + "·" + y + " ≡ 0 (mod " + n + ")");
        lines.push("0 ≢ " + y + " (mod " + n + ")");
      }
    }
  } else if(sceneIndex===2){
    const a = state.c3a;
    const n = state.c3n;
    const pack = inverseHopPack(a, n);
    const g = MathNT.gcd(a, n);
    lines.push(a + "x ≡ 1 (mod " + n + ")");
    lines.push("gcd(" + a + ", " + n + ") = " + g);
    if(i>=1 && pack.ok) lines.push(a + "⁻¹ ≡ " + pack.inv + " (mod " + n + ")");
    if(i>=1 && !pack.ok) lines.push("no inverse");
    if(i===2 && pack.ok){
      MathNT.euclidSteps(n, a).steps.forEach(s=> lines.push(s.a + " = " + s.q + "·" + s.b + " + " + s.r));
    }
  } else if(sceneIndex===3){
    const sol = MathNT.linearCongruence(state.c4a, state.c4b, state.c4n);
    lines.push(state.c4a + "x ≡ " + state.c4b + " (mod " + state.c4n + ")");
    lines.push("gcd(" + state.c4a + ", " + state.c4n + ") = " + sol.d);
    if(i>=1) lines.push(sol.d + (sol.ok ? " | " : " ∤ ") + state.c4b);
    if(i>=2) lines.push(sol.ok ? "x ≡ " + sol.sols.join(", ") + " (mod " + state.c4n + ")" : "no solution");
  } else if(sceneIndex===4){
    const pack = ch5Pack();
    const sol = MathNT.crtSystem(pack.rems, pack.mods);
    pack.rems.forEach((r,k)=> lines.push("x ≡ " + r + " (mod " + pack.mods[k] + ")"));
    lines.push(sol.ok ? "x ≡ " + sol.x + " (mod " + sol.N + ")" : "incompatible");
    if(sol.ok && i>=3) lines.push("x = " + sol.x + " + " + sol.N + "t");
  } else if(sceneIndex===5){
    const live = liveC6();
    if(!live.coprime){
      lines.push("moduli " + live.mods.join(", "));
      lines.push("not pairwise coprime");
    } else {
      const rows = live.selectors.rows;
      const sum = rows.reduce((s,row,k)=> s + live.rems[k]*row.si, 0);
      const x = MathNT.mod(sum, live.selectors.N);
      lines.push("N = " + live.selectors.N);
      lines.push("s = " + rows.map(r=>r.si).join(", "));
      if(i>=1) lines.push(rows.map(r=>"("+r.residues.join(",")+")").join("  "));
      if(i>=2) lines.push(live.rems.map((r,k)=> r+"×"+rows[k].si).join(" + ") + " = " + sum);
      if(i>=3){
        lines.push(sum + " ≡ " + x + " (mod " + live.selectors.N + ")");
        live.mods.forEach((n,k)=> lines.push(x + " ≡ " + live.rems[k] + " (mod " + n + ")"));
      }
    }
  } else {
    const m = state.c7m, n = state.c7n, a = state.c7a, bb = state.c7b;
    const pair = MathNT.crtPair(a, m, bb, n);
    lines.push("gcd(" + m + ", " + n + ") = " + pair.g);
    lines.push("a − b = " + (a - bb));
    lines.push(pair.ok ? "x ≡ " + pair.x + " (mod " + pair.l + ")" : "gcd ∤ (a − b)");
    if(pair.ok) lines.push("lcm = " + pair.l);
  }
  return workBlock(lines);
}
function beatHtml(i){
  return liveBeat(i) + beatWork(i);
}
function slideStepLabel(i, n){
  const f = (x)=> lang==="fa" ? faNum(x) : String(x);
  return f(i+1) + " / " + f(n);
}
function jumpToBeat(i){
  const n = scenes[sceneIndex].beats.length;
  i = clamp(i, 0, n-1);
  Snd.unlock();
  if(isSlides()){ goSlide(sceneIndex, i); return; }
  sceneTime = scenes[sceneIndex].beats[i].at;
  prevTime = sceneTime;
  playing = false;
  updatePlayBtn();
  drawScene();
}
function syncActiveBeat(force){
  const s = scenes[sceneIndex];
  const i = currentBeatIndex();
  const n = s.beats.length;
  const step = document.getElementById("beatStep");
  const dots = document.getElementById("beatDots");
  const key = sceneIndex + ":" + i + ":" + lang + ":" + JSON.stringify(state);
  if(step) step.textContent = slideStepLabel(i, n);
  if(dots && (dots.childElementCount !== n || dots.dataset.scene !== String(sceneIndex))){
    dots.dataset.scene = String(sceneIndex);
    dots.innerHTML = "";
    for(let k=0;k<n;k++){
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.i = String(k);
      b.setAttribute("aria-label", slideStepLabel(k, n));
      b.addEventListener("click", ()=> jumpToBeat(k));
      dots.appendChild(b);
    }
  }
  if(dots){
    [...dots.children].forEach((d,k)=>{
      d.classList.toggle("seen", k <= i);
      d.classList.toggle("cur", k === i);
      d.setAttribute("aria-current", k===i ? "true" : "false");
    });
  }
  if(force || beatsEl.dataset.key !== key){
    beatsEl.dataset.key = key;
    const cls = s.beats[i].cls || "";
    beatsEl.innerHTML = '<div class="beat on '+cls+'">'+beatHtml(i)+'</div>';
  }
}
function renderNotes(){
  const s = scenes[sceneIndex];
  document.documentElement.style.setProperty("--accent", COLORS[sceneIndex % COLORS.length]);
  document.getElementById("kicker").textContent = U().sceneOf(sceneIndex+1) + " · " + U().groups[s.group];
  document.getElementById("sceneTitle").textContent = lang==="fa" ? FA_TITLE[sceneIndex] : s.title;
  beatsEl.dataset.key = "";
  updateBeats();
  renderParams();
  [...chapters.children].forEach((el,i)=> el.setAttribute("aria-current", i===sceneIndex ? "true" : "false"));
  if(isMobile()){ mApplyView(); mSyncCaption(); mScrollPill(); }
}

function updateBeats(){
  syncActiveBeat();
  syncTransport();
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
function resetBtn(id){
  const label = T("Reset","بازنشانی");
  return '<button type="button" class="reset-ico" id="'+id+'" title="'+label+'" aria-label="'+label+'"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.2 7.2A6.6 6.6 0 1 1 5.8 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7.4 4.6v4.2H3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
}
function nextMatchBtn(){
  const label = T("Next match","تطبیق بعدی");
  return '<button type="button" class="next-ico" id="c5Next" title="'+label+'" aria-label="'+label+'"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 12h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M13 7.5 17.5 12 13 16.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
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
    html += '<div class="ctrl-bar"><div class="num-row">'+field("c1a", "a", state.c1a)+field("c1n", "n", state.c1n)+'</div>';
    html += '<div class="picks">'+resetBtn("c1Reset")+'</div></div>';
  } else if(sid==="arith"){
    html += '<div class="ctrl-bar"><div class="num-row">'+field("c2a", "a", state.c2a)+field("c2b", "b", state.c2b)+field("c2c", "c", state.c2c)+field("c2d", "d", state.c2d)+field("c2n", "n", state.c2n)+'</div>';
    html += '<div class="picks">'+resetBtn("c2Reset")+'</div></div>';
  } else if(sid==="inv"){
    html += '<div class="ctrl-bar"><div class="num-row">'+field("c3a", "a", state.c3a)+field("c3n", "n", state.c3n)+'</div>';
    html += '<div class="picks">'+resetBtn("c3Reset")+'</div></div>';
  } else if(sid==="lin"){
    html += '<div class="ctrl-bar"><div class="num-row three">'+field("c4a", "a", state.c4a)+field("c4b", "b", state.c4b)+field("c4n", "n", state.c4n)+'</div>';
    html += '<div class="picks">'+resetBtn("c4Reset")+'</div></div>';
  } else if(sid==="crt"){
    const pack = ch5Pack();
    const sys = MathNT.crtSystem(pack.rems, pack.mods);
    const maxTick = (sys.ok ? sys.N : 24) * 2;
    html += '<div class="picks"><button type="button" data-clocks="2" title="'+T("2 clocks","۲ ساعت")+'" aria-label="'+T("2 clocks","۲ ساعت")+'" aria-pressed="'+(state.c5clocks===2)+'">2</button><button type="button" data-clocks="3" title="'+T("3 clocks","۳ ساعت")+'" aria-label="'+T("3 clocks","۳ ساعت")+'" aria-pressed="'+(state.c5clocks===3)+'">3</button></div>';
    html += field("c5r0", "r₁", state.c5r[0])+field("c5m0", "m₁", state.c5m[0])+field("c5r1", "r₂", state.c5r[1])+field("c5m1", "m₂", state.c5m[1]);
    if(state.c5clocks===3) html += field("c5r2", "r₃", state.c5r[2])+field("c5m2", "m₃", state.c5m[2]);
    html += slider("c5tick", "x", 0, maxTick, Math.min(state.c5tick, maxTick));
    html += '<div class="picks">'+nextMatchBtn()+resetBtn("c5Reset")+'</div>';
  } else if(sid==="build"){
    html += field("c6m0", "m₁", state.c6mods[0])+field("c6r0", "r₁", state.c6rems[0]);
    html += field("c6m1", "m₂", state.c6mods[1])+field("c6r1", "r₂", state.c6rems[1]);
    html += field("c6m2", "m₃", state.c6mods[2])+field("c6r2", "r₃", state.c6rems[2]);
    html += '<div class="picks">'+resetBtn("c6Reset")+'</div>';
  } else {
    html += '<div class="num-row four">'+field("c7a", "r₁", state.c7a)+field("c7m", "m₁", state.c7m)+field("c7b", "r₂", state.c7b)+field("c7n", "m₂", state.c7n)+'</div>';
    html += '<div class="picks">'+resetBtn("c7Reset")+'</div>';
  }
  paramsEl.innerHTML = html;
  paramsEl.classList.toggle("is-empty", !html);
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
    const ids = ["c2a","c2b","c2c","c2d","c2n"];
    const vals = {};
    const bad = {};
    ids.forEach(id=>{
      const el = document.getElementById(id);
      const v = parseIntSafe(el.value, id==="c2n" ? 2 : -40, id==="c2n" ? 24 : 80);
      if(v==null) bad[id] = el.value;
      else vals[id] = v;
    });
    if(Object.keys(bad).length){
      rejectInputs(bad, T("Use a, b, c, d in −40…80 and n in 2…24.","a و b و c و d را در ۴۰−…۸۰ و n را در ۲…۲۴ بگذارید."));
      return;
    }
    clearInvalid();
    state.c2a = vals.c2a; state.c2b = vals.c2b; state.c2c = vals.c2c; state.c2d = vals.c2d; state.c2n = vals.c2n;
    state.c2Touched = true;
    pauseForParam(); keepFocusRender();
  }
  ["c2a","c2b","c2c","c2d","c2n"].forEach(id=> bindNumber(id, applyC2));
  const c2Reset = document.getElementById("c2Reset");
  if(c2Reset) c2Reset.addEventListener("click", ()=>{
    state.c2a = 19; state.c2b = 8; state.c2c = 14; state.c2d = 3; state.c2n = 11; state.c2Touched = false; clearInvalid();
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
  function applyC5(){
    const bad = {};
    for(let i=0;i<state.c5clocks;i++){
      const mEl = document.getElementById("c5m"+i), rEl = document.getElementById("c5r"+i);
      if(!mEl || !rEl) continue;
      const m = parseIntSafe(mEl.value, 2, 18);
      const r = parseIntSafe(rEl.value, 0, 36);
      if(m==null) bad["c5m"+i] = mEl.value;
      if(r==null) bad["c5r"+i] = rEl.value;
      if(m!=null) state.c5m[i] = m;
      if(r!=null) state.c5r[i] = r;
    }
    if(Object.keys(bad).length){
      rejectInputs(bad, T("Use moduli 2…18 and remainders 0…36.","پیمانه را در ۲…۱۸ و باقی را در ۰…۳۶ بگذارید."));
      return;
    }
    clearInvalid(); state.c5Touched = true;
    pauseForParam(); keepFocusRender();
  }
  for(let i=0;i<3;i++){ bindNumber("c5m"+i, applyC5); bindNumber("c5r"+i, applyC5); }
  const c5Reset = document.getElementById("c5Reset");
  if(c5Reset) c5Reset.addEventListener("click", ()=>{
    state.c5clocks = 2; state.c5m = [3,5,7]; state.c5r = [2,3,2]; state.c5tick = 0; state.c5Touched = false; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });

  function applyC6(){
    const bad = {};
    for(let i=0;i<3;i++){
      const mEl = document.getElementById("c6m"+i), rEl = document.getElementById("c6r"+i);
      const m = parseIntSafe(mEl.value, 2, 18);
      const r = parseIntSafe(rEl.value, 0, 36);
      if(m==null) bad["c6m"+i] = mEl.value;
      if(r==null) bad["c6r"+i] = rEl.value;
      if(m!=null) state.c6mods[i] = m;
      if(r!=null) state.c6rems[i] = r;
    }
    if(Object.keys(bad).length){
      rejectInputs(bad, T("Use moduli 2…18 and remainders 0…36.","پیمانه را در ۲…۱۸ و باقی را در ۰…۳۶ بگذارید."));
      return;
    }
    clearInvalid();
    pauseForParam(); keepFocusRender();
  }
  for(let i=0;i<3;i++){ bindNumber("c6m"+i, applyC6); bindNumber("c6r"+i, applyC6); }
  const c6Reset = document.getElementById("c6Reset");
  if(c6Reset) c6Reset.addEventListener("click", ()=>{
    state.c6mods = [3,5,7]; state.c6rems = [2,3,2]; clearInvalid();
    pauseForParam(); restartScene(); renderNotes();
  });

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

const REPLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.2 7.2A6.6 6.6 0 1 1 5.8 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7.4 4.6v4.2H3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function speedBadge(speed){
  if(speed==="slow") return "0.5×";
  if(speed==="fast") return "1.5×";
  return "1×";
}
function restoreTransportIcons(){
  const replay = document.getElementById("replayBtn");
  if(replay){
    replay.innerHTML = REPLAY_SVG;
    const replayLabel = T("Replay this scene","پخش دوبارهٔ این صحنه");
    replay.title = replayLabel;
    replay.setAttribute("aria-label", replayLabel);
  }
  const play = document.getElementById("playBtn");
  if(play){
    const playLabel = T("Play or pause","پخش یا توقف");
    play.title = playLabel;
    play.setAttribute("aria-label", playLabel);
  }
  const modeBtn = document.getElementById("modeBtn");
  if(modeBtn){
    const slides = isSlides();
    modeBtn.dataset.mode = slides ? "slides" : "animate";
    const modeLabel = slides ? T("Slides","اسلاید") : T("Animate","انیمیشن");
    modeBtn.title = modeLabel;
    modeBtn.setAttribute("aria-label", modeLabel);
    modeBtn.setAttribute("aria-pressed", slides ? "false" : "true");
  }
  const speed = Player ? Player.speed : "normal";
  const speedBtn = document.getElementById("speedBtn");
  if(speedBtn){
    const name = speed==="slow" ? T("Slow","آهسته") : speed==="fast" ? T("Fast","سریع") : T("Normal","عادی");
    const label = T("Speed: ","سرعت: ") + name;
    speedBtn.title = label;
    speedBtn.setAttribute("aria-label", label);
    const badge = speedBtn.querySelector(".speed-badge");
    if(badge) badge.textContent = speedBadge(speed);
  }
  const autoBtn = document.getElementById("autoAdvBtn");
  if(autoBtn){
    const autoLabel = T("Auto-advance","حرکت خودکار");
    autoBtn.title = autoLabel;
    autoBtn.setAttribute("aria-label", autoLabel);
    autoBtn.setAttribute("aria-pressed", autoAdvance ? "true" : "false");
  }
}
function updatePlayBtn(){
  if(Player) Player.updatePlayBtn(playing);
  restoreTransportIcons();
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
  beatsEl.dataset.key = "";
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
  stepBeat(dir);
}
function atFirstBeat(){ return sceneIndex===0 && currentBeatIndex()===0; }
function atLastBeat(){
  return sceneIndex===scenes.length-1 && currentBeatIndex()===scenes[sceneIndex].beats.length-1;
}
function syncTransport(){
  const prevScene = document.getElementById("prevSceneBtn");
  const nextScene = document.getElementById("nextSceneBtn");
  const prevBeat = document.getElementById("prevBeatBtn");
  const nextBeat = document.getElementById("nextBeatBtn");
  if(prevScene) prevScene.disabled = sceneIndex<=0;
  if(nextScene) nextScene.disabled = sceneIndex>=scenes.length-1;
  if(prevBeat) prevBeat.disabled = atFirstBeat();
  if(nextBeat) nextBeat.disabled = atLastBeat();
}
function jumpScene(dir){
  const next = sceneIndex + dir;
  if(next < 0 || next >= scenes.length) return;
  Snd.unlock();
  if(isSlides()) goSlide(next, 0);
  else goScene(next, false);
}
function stepBeat(dir){
  let si = sceneIndex, bi = currentBeatIndex() + dir;
  if(bi >= scenes[si].beats.length){
    if(si >= scenes.length-1) return;
    si += 1; bi = 0;
  } else if(bi < 0){
    if(si <= 0) return;
    si -= 1; bi = scenes[si].beats.length - 1;
  }
  Snd.unlock();
  if(isSlides()){ goSlide(si, bi); return; }
  if(si !== sceneIndex){
    sceneIndex = si;
    clearInvalid();
    beatsEl.dataset.key = "";
    renderNotes();
  }
  sceneTime = scenes[si].beats[bi].at;
  prevTime = sceneTime;
  playing = false;
  updatePlayBtn();
  drawScene();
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
  const labels = lang==="fa"
    ? {prevScene:"صحنهٔ قبلی", nextScene:"صحنهٔ بعدی", prevBeat:"زیر‌اسلاید قبلی", nextBeat:"زیر‌اسلاید بعدی"}
    : {prevScene:"Previous scene", nextScene:"Next scene", prevBeat:"Previous sub-slide", nextBeat:"Next sub-slide"};
  [["prevSceneBtn", labels.prevScene], ["nextSceneBtn", labels.nextScene], ["prevBeatBtn", labels.prevBeat], ["nextBeatBtn", labels.nextBeat]].forEach(([id, text])=>{
    const el = document.getElementById(id);
    if(!el) return;
    el.title = text;
    el.setAttribute("aria-label", text);
  });
  restoreTransportIcons();
  syncTransport();
}

function setLang(next){
  lang = next === "fa" ? "fa" : "en";
  applyPageChrome(); renderNotes(); drawScene();
}
function setViewMode(next){
  viewMode = next === "slides" ? "slides" : "animate";
  beatsEl.dataset.key = "";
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
window.addEventListener("keydown", (e)=>{
  if(e.key === "Escape" && mExpanded) mSetExpanded(false);
  const tag = e.target && e.target.tagName;
  if(tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
  if(e.code === "ArrowRight"){ e.preventDefault(); stepBeat(1); }
  else if(e.code === "ArrowLeft"){ e.preventDefault(); stepBeat(-1); }
  else if(e.code === "Space" && isSlides()){ e.preventDefault(); stepBeat(1); }
});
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
document.getElementById("prevSceneBtn").addEventListener("click", ()=> jumpScene(-1));
document.getElementById("nextSceneBtn").addEventListener("click", ()=> jumpScene(1));
document.getElementById("prevBeatBtn").addEventListener("click", ()=> stepBeat(-1));
document.getElementById("nextBeatBtn").addEventListener("click", ()=> stepBeat(1));
document.getElementById("autoAdv").addEventListener("change", (e)=>{ autoAdvance = e.target.checked; restoreTransportIcons(); });
document.getElementById("modeBtn").addEventListener("click", ()=>{
  if(Player) Player.setViewMode(isSlides() ? "animate" : "slides", true);
});
document.getElementById("speedBtn").addEventListener("click", ()=>{
  if(!Player) return;
  const order = ["slow","normal","fast"];
  const next = order[(order.indexOf(Player.speed) + 1) % order.length];
  Player.setAnimSpeed(next, true);
});
document.getElementById("autoAdvBtn").addEventListener("click", ()=>{
  autoAdvance = !autoAdvance;
  const box = document.getElementById("autoAdv");
  if(box) box.checked = autoAdvance;
  restoreTransportIcons();
});
window.addEventListener("resize", resize);

Player.bindPage({
  sound: Snd,
  onLang: function(next){ setLang(next); },
  onMode: function(next){ setViewMode(next); },
  onSpeed: function(){ restoreTransportIcons(); drawScene(); },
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
