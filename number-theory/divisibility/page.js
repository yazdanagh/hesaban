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
  facN: 48, facM: 18, facMode: "pair",
  sieveN: 50, sieveStep: 0, sieveAuto: true,
  euA: 48, euB: 18,
  bzA: 48, bzB: 18,
  invA: 7, invM: 26,
  predDiv: "", predDivDone: false,
  predSieve: "", predSieveDone: false,
  predEu: "", predEuDone: false,
  checkBz: "", checkBzDone: false,
  err: ""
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
    groups:{Div:"بخش‌پذیری", Prime:"اول", Sieve:"غربال", Euclid:"اقلیدس", Bezout:"بزو", Bridge:"وارون"},
    prevLesson:"→ نظریه اعداد", nextLesson:"همنهشتی ←",
    replay:"پخش دوبارهٔ این صحنه"
  } : {
    docTitle:"Divisibility & the Euclidean Algorithm — Hesaban",
    eyebrow:"Number theory · remainders, primes, and gcd",
    h1:"Divisibility & the Euclidean Algorithm",
    sub:"Group 12 into equal piles, factor 48 and 18, sieve primes, then tile a rectangle down to the gcd.",
    sceneOf:(i)=>"Scene "+i+" of 6",
    sceneTag:(i)=>"scene "+i+"/6",
    groups:{Div:"Divisibility", Prime:"Primes", Sieve:"Sieve", Euclid:"Euclid", Bezout:"Bézout", Bridge:"Inverses"},
    prevLesson:"← Number theory", nextLesson:"Congruences →",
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
      {at:14.0, cls:"formula", html:"<h3>Definition and division algorithm</h3><p>"+M("a | b")+" means "+M("b = a·k")+" for some integer "+M("k")+", with "+M("a ≠ 0")+". For a positive divisor, "+M("b = q·a + r")+" with "+M("0 ≤ r &lt; a")+".</p>"},
      {at:17.2, cls:"example", html:"<h3>Try your own pair</h3><p>Edit "+M("(b, a)")+" in this chapter. The piles and the equation update together. Predict the remainder before you reveal it.</p>"}
    ]},
  {id:"factor", short:"Factor", group:"Prime", dur:22, title:"Primes & Unique Factorization",
    beats:[
      {at:0, html:"<h3>Prime and composite</h3><p>A prime is an integer "+M("p &gt; 1")+" with exactly two positive divisors: "+M("1")+" and "+M("p")+". The integer "+M("1")+" is neither prime nor composite.</p>"},
      {at:4.0, html:"<h3>Factor tree of 48</h3><p>Split composite nodes until every leaf is prime. The tree collapses to "+M("48 = 2⁴ × 3")+".</p>"},
      {at:9.0, html:"<h3>Factor tree of 18</h3><p>The same process gives "+M("18 = 2 × 3²")+". Order of splitting can change; the prime pile cannot.</p>"},
      {at:13.6, cls:"formula", html:"<h3>Shared primes make the gcd</h3><p>Pair the shared prime powers: "+M("gcd(48, 18) = 2^min(4,1) × 3^min(1,2) = 2 × 3 = 6")+".</p>"},
      {at:18.4, cls:"example", html:"<h3>Fundamental theorem</h3><p>Every integer greater than 1 factors into primes in exactly one way, apart from order. Change the number or pair in this chapter to watch another tree.</p>"}
    ]},
  {id:"sieve", short:"Sieve", group:"Sieve", dur:22, title:"Sieve of Eratosthenes",
    beats:[
      {at:0, html:"<h3>List every prime up to N</h3><p>The sieve is an efficient way to list <em>all primes up to N</em>. It is not a gcd algorithm. Default "+M("N = 50")+".</p>"},
      {at:4.0, html:"<h3>Keep 2, cross its multiples</h3><p>Highlight the prime "+M("2")+", then cross out "+M("4, 6, 8, …")+". The first newly crossed multiple is "+M("2² = 4")+".</p>"},
      {at:8.4, html:"<h3>Then 3, 5 and 7</h3><p>The next surviving prime starts at its square: "+M("9")+", "+M("25")+", and "+M("49")+" when those values are still ≤ N.</p>"},
      {at:13.6, cls:"formula", html:"<h3>Stop at √N</h3><p>Every composite "+M("n ≤ N")+" has a prime factor "+M("≤ √n ≤ √N")+". After primes "+M("p ≤ √N")+" have acted, every remaining unmarked integer is prime.</p>"},
      {at:18.2, cls:"example", html:"<h3>The surviving list</h3><p>For "+M("N = 50")+" the primes are "+M("2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47")+". Use the N slider and step control in this chapter.</p>"}
    ]},
  {id:"euclid", short:"Euclid", group:"Euclid", dur:22, title:"GCD & Euclidean Algorithm",
    beats:[
      {at:0, html:"<h3>Greatest common divisor</h3><p>"+M("gcd(a, b)")+" is the largest positive integer that divides both, for integers not both zero. Reuse "+M("(48, 18)")+" from the factor trees.</p>"},
      {at:4.2, html:"<h3>First tiling</h3><p>Two 18-squares fit in a 48 × 18 rectangle, leaving a 12-wide strip: "+M("48 = 2·18 + 12")+".</p>"},
      {at:8.6, html:"<h3>Tile the leftover</h3><p>The strip is 18 × 12. One 12-square fits, remainder 6: "+M("18 = 1·12 + 6")+".</p>"},
      {at:12.8, html:"<h3>Last square fills exactly</h3><p>"+M("12 = 2·6 + 0")+". The last nonzero remainder is "+M("gcd(48, 18) = 6")+".</p>"},
      {at:17.0, cls:"formula", html:"<h3>The invariant</h3><p>"+M("gcd(a, b) = gcd(b, a mod b)")+" for "+M("b &gt; 0")+". If "+M("a = qb + r")+", every common divisor of "+M("a")+" and "+M("b")+" also divides "+M("r = a − qb")+", and conversely. Also "+M("gcd(a, 0) = |a|")+" for "+M("a ≠ 0")+". "+M("gcd(0, 0)")+" is left undefined.</p>"}
    ]},
  {id:"bezout", short:"Bézout", group:"Bezout", dur:20, title:"Bézout & Extended Euclid",
    beats:[
      {at:0, html:"<h3>Continue Euclid backwards</h3><p>Bézout’s identity says there exist integers "+M("x, y")+" with "+M("ax + by = gcd(a, b)")+". Start from the same "+M("(48, 18)")+" divisions.</p>"},
      {at:4.0, html:"<h3>Rewrite the last remainder</h3><p>"+M("6 = 18 − 1·12")+". The remainder 12 is still written in terms of 48 and 18.</p>"},
      {at:8.2, html:"<h3>Substitute 12</h3><p>"+M("12 = 48 − 2·18")+", so "+M("6 = 18 − (48 − 2·18) = 3·18 − 48")+".</p>"},
      {at:12.6, cls:"formula", html:"<h3>One valid pair</h3><p>"+M("18·3 + 48·(−1) = 6")+". The gcd is the smallest positive integer of the form "+M("ax + by")+". Other pairs exist: "+M("(x, y)")+" is not unique.</p>"},
      {at:16.8, cls:"example", html:"<h3>Check a pair yourself</h3><p>Edit "+M("(a, b)")+" in this chapter. The page shows one pair "+M("(x, y)")+" and the live value of "+M("ax + by")+".</p>"}
    ]},
  {id:"bridge", short:"Inverse", group:"Bridge", dur:18, title:"Inverses & the RSA Bridge",
    beats:[
      {at:0, html:"<h3>When an inverse exists</h3><p>For "+M("m &gt; 1")+", "+M("a")+" has a multiplicative inverse modulo "+M("m")+" exactly when "+M("gcd(a, m) = 1")+".</p>"},
      {at:3.8, html:"<h3>7 modulo 26</h3><p>Bézout gives "+M("7·15 + 26·(−4) = 1")+". Reducing modulo 26, "+M("7·15 ≡ 1")+", so "+M("7⁻¹ ≡ 15 (mod 26)")+".</p>"},
      {at:8.4, html:"<h3>6 modulo 26 fails</h3><p>"+M("gcd(6, 26) = 2")+". No integer "+M("x")+" satisfies "+M("6x ≡ 1 (mod 26)")+", because every combination of 6 and 26 is a multiple of 2.</p>"},
      {at:12.6, cls:"formula", html:"<h3>RSA needs that inverse</h3><p>RSA chooses "+M("e")+" coprime to "+M("φ(n)")+" and sets the private exponent "+M("d = e⁻¹ mod φ(n)")+". Without Bézout, that private key cannot be built.</p>"},
      {at:15.6, cls:"example", html:"<h3>Next lessons</h3><p>Congruences continue this story on the clock. RSA uses the inverse as a private key. Open <a href='../congruences/index.html'>Congruences</a> or <a href='../../rsa/index.html'>RSA</a>.</p>"}
    ]}
];

const FA_SHORT = ["تقسیم","تجزیه","غربال","اقلیدس","بزو","وارون"];
const FA_TITLE = ["بخش‌پذیری و باقی‌مانده","عددهای اول و تجزیهٔ یکتا","غربال اراتستن","ب‌م‌م و الگوریتم اقلیدس","اتحاد بزو و اقلیدس گسترش‌یافته","وارون و پل RSA"];
const FA_BEATS = [
  [
    "<h3>دوازده مهره</h3><p>با "+M("b = 12")+" مهره آغاز کنید. مقسوم‌علیه مثبت "+M("a")+" می‌کوشد آن‌ها را در دسته‌های هم‌اندازهٔ "+M("a")+" بچیند.</p>",
    "<h3>دسته‌های ۳تایی</h3><p>چهار دستهٔ کامل ساخته می‌شود و چیزی نمی‌ماند: "+M("12 = 3 × 4")+". باقی "+M("0")+" است، پس "+M("3 | 12")+".</p>",
    "<h3>دسته‌های ۵تایی</h3><p>دو دستهٔ ۵تایی جا می‌شود و "+M("2")+" مهره می‌ماند: "+M("12 = 5 × 2 + 2")+". باقی صفر نیست، پس "+M("5 ∤ 12")+".</p>",
    "<h3>تعریف و الگوریتم تقسیم</h3><p>"+M("a | b")+" یعنی "+M("b = a·k")+" برای عدد صحیحی مثل "+M("k")+"، با "+M("a ≠ 0")+". برای مقسوم‌علیه مثبت، "+M("b = q·a + r")+" با "+M("0 ≤ r &lt; a")+".</p>",
    "<h3>جفت خودتان را بیازمایید</h3><p>در همین فصل "+M("(b, a)")+" را عوض کنید. دسته‌ها و معادله با هم به‌روز می‌شوند. پیش از آشکار شدن، باقی را پیش‌بینی کنید.</p>"
  ],
  [
    "<h3>اول و مرکب</h3><p>عدد اول عدد صحیحی "+M("p &gt; 1")+" است با دقیقاً دو مقسوم‌علیه مثبت: "+M("1")+" و "+M("p")+". عدد "+M("1")+" نه اول است و نه مرکب.</p>",
    "<h3>درخت تجزیهٔ ۴۸</h3><p>گره‌های مرکب را بشکنید تا هر برگ اول شود. درخت به "+M("48 = 2⁴ × 3")+" می‌رسد.</p>",
    "<h3>درخت تجزیهٔ ۱۸</h3><p>همان کار "+M("18 = 2 × 3²")+" می‌دهد. ترتیب شکستن ممکن است عوض شود؛ تودهٔ اول عوض نمی‌شود.</p>",
    "<h3>عامل‌های مشترک ب‌م‌م را می‌سازند</h3><p>توان‌های اول مشترک را جفت کنید: "+M("gcd(48, 18) = 2^min(4,1) × 3^min(1,2) = 2 × 3 = 6")+".</p>",
    "<h3>قضیهٔ بنیادی</h3><p>هر عدد صحیح بزرگ‌تر از ۱، صرف‌نظر از ترتیب، دقیقاً به یک شکل حاصل‌ضرب عددهای اول است. عدد یا جفت را در همین فصل عوض کنید.</p>"
  ],
  [
    "<h3>همهٔ عددهای اول تا N</h3><p>غربال روشی کارآمد برای فهرست کردن <em>همهٔ عددهای اول تا N</em> است، نه الگوریتم ب‌م‌م. پیش‌فرض "+M("N = 50")+".</p>",
    "<h3>۲ را نگه دارید، مضرب‌هایش را خط بزنید</h3><p>عدد اول "+M("2")+" را برجسته کنید، سپس "+M("4, 6, 8, …")+" را خط بزنید. نخستین مضرب تازه‌خط‌خورده "+M("2² = 4")+" است.</p>",
    "<h3>سپس ۳، ۵ و ۷</h3><p>عدد اول بازماندهٔ بعدی از مربع خودش آغاز می‌کند: "+M("9")+"، "+M("25")+" و "+M("49")+" اگر هنوز ≤ N باشند.</p>",
    "<h3>در √N بایستید</h3><p>هر عدد مرکب "+M("n ≤ N")+" عامل اولی "+M("≤ √n ≤ √N")+" دارد. پس از اثر عددهای اول "+M("p ≤ √N")+"، هر عدد علامت‌نخوردهٔ باقی‌مانده اول است.</p>",
    "<h3>فهرست بازماندگان</h3><p>برای "+M("N = 50")+" عددهای اول "+M("2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47")+" هستند. لغزندهٔ N و گام در همین فصل است.</p>"
  ],
  [
    "<h3>بزرگ‌ترین مقسوم‌علیه مشترک</h3><p>"+M("gcd(a, b)")+" بزرگ‌ترین عدد صحیح مثبتی است که هر دو را می‌شمارد، برای دو عدد که هر دو صفر نیستند. همان "+M("(48, 18)")+" درخت‌ها را دوباره به کار ببرید.</p>",
    "<h3>کاشی نخست</h3><p>دو مربع ۱۸ در مستطیل ۴۸ × ۱۸ جا می‌شود و نواری به پهنای ۱۲ می‌ماند: "+M("48 = 2·18 + 12")+".</p>",
    "<h3>نوار باقی را کاشی کنید</h3><p>نوار ۱۸ × ۱۲ است. یک مربع ۱۲ جا می‌شود و باقی ۶ است: "+M("18 = 1·12 + 6")+".</p>",
    "<h3>آخرین مربع دقیقاً پر می‌کند</h3><p>"+M("12 = 2·6 + 0")+". آخرین باقی ناصفر "+M("gcd(48, 18) = 6")+" است.</p>",
    "<h3>ناوردا</h3><p>"+M("gcd(a, b) = gcd(b, a mod b)")+" برای "+M("b &gt; 0")+". اگر "+M("a = qb + r")+"، هر مقسوم‌علیه مشترک "+M("a")+" و "+M("b")+" باقی "+M("r = a − qb")+" را هم می‌شمارد و برعکس. همچنین "+M("gcd(a, 0) = |a|")+" برای "+M("a ≠ 0")+". مقدار "+M("gcd(0, 0)")+" تعریف‌نشده می‌ماند.</p>"
  ],
  [
    "<h3>اقلیدس را از عقب ادامه دهید</h3><p>اتحاد بزو می‌گوید عددهای صحیحی "+M("x, y")+" هستند که "+M("ax + by = gcd(a, b)")+". از همان تقسیم‌های "+M("(48, 18)")+" آغاز کنید.</p>",
    "<h3>آخرین باقی را بازنویسی کنید</h3><p>"+M("6 = 18 − 1·12")+". باقی ۱۲ هنوز برحسب ۴۸ و ۱۸ نوشته می‌شود.</p>",
    "<h3>۱۲ را جایگزین کنید</h3><p>"+M("12 = 48 − 2·18")+"، پس "+M("6 = 18 − (48 − 2·18) = 3·18 − 48")+".</p>",
    "<h3>یک جفت معتبر</h3><p>"+M("18·3 + 48·(−1) = 6")+". ب‌م‌م کوچک‌ترین عدد صحیح مثبت به‌شکل "+M("ax + by")+" است. جفت‌های دیگری هم هست: "+M("(x, y)")+" یکتا نیست.</p>",
    "<h3>خودتان یک جفت را بیازمایید</h3><p>در همین فصل "+M("(a, b)")+" را عوض کنید. صفحه یک جفت "+M("(x, y)")+" و مقدار زندهٔ "+M("ax + by")+" را نشان می‌دهد.</p>"
  ],
  [
    "<h3>کی وارون هست</h3><p>برای "+M("m &gt; 1")+"، عدد "+M("a")+" دقیقاً وقتی وارون ضربی به پیمانهٔ "+M("m")+" دارد که "+M("gcd(a, m) = 1")+".</p>",
    "<h3>۷ به پیمانهٔ ۲۶</h3><p>بزو می‌دهد "+M("7·15 + 26·(−4) = 1")+". به پیمانهٔ ۲۶، "+M("7·15 ≡ 1")+"، پس "+M("7⁻¹ ≡ 15 (mod 26)")+".</p>",
    "<h3>۶ به پیمانهٔ ۲۶ شکست می‌خورد</h3><p>"+M("gcd(6, 26) = 2")+". هیچ عدد صحیح "+M("x")+" در "+M("6x ≡ 1 (mod 26)")+" صدق نمی‌کند، چون هر ترکیب ۶ و ۲۶ مضرب ۲ است.</p>",
    "<h3>RSA به آن وارون نیاز دارد</h3><p>RSA عدد "+M("e")+" را نسبت به "+M("φ(n)")+" اول انتخاب می‌کند و نمای خصوصی را "+M("d = e⁻¹ mod φ(n)")+" می‌گذارد. بدون بزو آن کلید خصوصی ساخته نمی‌شود.</p>",
    "<h3>درس‌های بعد</h3><p>همنهشتی همین داستان را روی ساعت ادامه می‌دهد. RSA وارون را کلید خصوصی می‌کند. <a href='../congruences/index.html'>همنهشتی</a> یا <a href='../../rsa/index.html'>RSA</a> را باز کنید.</p>"
  ]
];

function beatIndex(t, scene){
  const s = scenes[scene];
  let i = 0;
  for(let k=0;k<s.beats.length;k++) if(t >= s.beats[k].at) i = k;
  return i;
}

function liveDivBeat(html, i){
  if(i < 4) return html;
  const d = divmod(state.divB, state.divA);
  return html + "<p class='math' dir='ltr'>"+d.b+" = "+d.a+" × "+d.q+" + "+d.r+"</p>";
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

function drawFactor(c, t){
  D.workshop(c, W, H);
  const bix = beatIndex(t, 1);
  const n = state.facN, m = state.facM;
  D.text(c, T("Prime factorization", "تجزیه به عامل‌های اول"), 48, 44, {size:24, weight:"800", color:COL.ink});
  drawLegend(c, [
    {color:COL.prime, label:T("prime","اول")},
    {color:"#d9c7a4", label:T("1: neither","۱: هیچ‌کدام")},
    {color:COL.gcd, label:T("shared gcd","ب‌م‌م مشترک")}
  ], 48, 60);

  if(state.facMode === "one"){
    const tree = factorTree(n);
    const depth = treeDepth(tree);
    const reveal = (isSlides()||reduced()) ? 1 : D.progress(t, 1.0, 8.5);
    drawTree(c, tree, 360, 110, 520, Math.max(reveal, bix>=1?0.35:0.1), 0, depth);
    D.formulaBar(c, 740, 120, 400, [
      N(n) + " = " + factorPretty(n),
      MathNT.isPrime(n) ? T("prime","اول") : (n===1 ? T("neither","هیچ‌کدام") : T("composite","مرکب")),
      T("unique up to order","یکتا صرف‌نظر از ترتیب")
    ]);
    return;
  }

  const leftReveal = (isSlides()||reduced()) ? 1 : (bix>=1 ? D.progress(t, 4.0, 8.4) : D.progress(t, 0.6, 3.4)*0.35);
  const rightReveal = (isSlides()||reduced()) ? 1 : (bix>=2 ? D.progress(t, 9.0, 13.0) : 0);
  const pairP = (isSlides()||reduced()) ? 1 : (bix>=3 ? D.progress(t, 13.6, 17.4) : 0);
  const tL = factorTree(n), tR = factorTree(m);
  D.text(c, N(n), 250, 108, {size:18, weight:"800", align:"center", color:COL.ink});
  D.text(c, N(m), 700, 108, {size:18, weight:"800", align:"center", color:COL.ink});
  drawTree(c, tL, 250, 118, 400, Math.max(leftReveal, 0.12), 0, treeDepth(tL));
  if(rightReveal>0) drawTree(c, tR, 700, 118, 400, rightReveal, 0, treeDepth(tR));

  const g = gcdFromFactors(n, m);
  const y = 500;
  D.card(c, 48, y, 1104, 184, 18, COL.paper, "#e4dccb");
  D.text(c, N(n)+" = "+factorPretty(n), 76, y+42, {size:22, weight:"800", color:COL.ink});
  D.text(c, N(m)+" = "+factorPretty(m), 76, y+78, {size:22, weight:"800", color:COL.ink});
  if(pairP>0.15 || bix>=3){
    D.text(c, "gcd("+N(n)+", "+N(m)+") = "+(g.parts.join(" × ")||"1")+" = "+N(g.g), 76, y+128, {size:24, weight:"800", color:COL.gcd});
    const leavesL = collectLeaves(tL, []);
    const leavesR = collectLeaves(tR, []).slice();
    let px = 76;
    leavesL.forEach(p=>{
      const idx = leavesR.indexOf(p);
      const shared = idx !== -1 && pairP > 0.4;
      if(idx !== -1) leavesR.splice(idx,1);
      D.rr(c, px, y+150, 44, 40, 10);
      c.fillStyle = shared ? COL.gcd : COL.prime; c.fill();
      D.text(c, N(p), px+22, y+176, {size:16, weight:"800", align:"center", color:"#fff"});
      px += 52;
    });
  }
}

function drawSieve(c, t){
  D.workshop(c, W, H);
  const limit = state.sieveN;
  let step = state.sieveStep;
  if(state.sieveAuto && !isSlides() && !reduced()){
    const primes = primesForSieve(limit);
    const bix = beatIndex(t, 2);
    if(bix<=0) step = 0;
    else if(bix===1) step = Math.min(1, primes.length);
    else if(bix===2) step = Math.min(4, primes.length);
    else step = primes.length;
  } else if(isSlides() || reduced()){
    const bix = beatIndex(t, 2);
    const primes = primesForSieve(limit);
    if(state.sieveAuto){
      if(bix<=0) step = 0;
      else if(bix===1) step = Math.min(1, primes.length);
      else if(bix===2) step = Math.min(4, primes.length);
      else step = primes.length;
    }
  }
  const snap = sieveSnapshot(limit, step);
  const nums = [];
  for(let n=2;n<=limit;n++) nums.push(n);
  const cols = limit <= 30 ? 6 : limit <= 60 ? 7 : 10;
  const rows = Math.ceil(nums.length / cols);
  const cell = Math.min(46, Math.floor(560 / cols), Math.floor(540 / rows));
  D.text(c, T("Primes up to ","عددهای اول تا ")+N(limit), 40, 42, {size:24, weight:"800", color:COL.ink});
  D.text(c, T("√N ≈ ","√N ≈ ")+N(Math.sqrt(limit).toFixed(2))+"   ·   "+T("stop after primes ≤ √N","پس از اول‌های ≤ √N بایستید"), 40, 70, {size:16, weight:"800", color:"#5d6b7a"});

  nums.forEach((n,i)=>{
    const col = i % cols, row = Math.floor(i / cols);
    const x = 40 + col * cell, y = 90 + row * cell;
    let fill = "#fffdf8", color = COL.ink, stroke = "#e4dccb", label = N(n);
    const isP = MathNT.isPrime(n);
    if(snap.crossed[n]){ fill = "#f4efe6"; color = "#6b5e4e"; }
    else if(snap.current === n){ fill = "#f5b82e"; color = "#3a2a05"; }
    else if(snap.selected[n] || (snap.done && isP)){ fill = COL.prime; color = "#fff"; }
    D.rr(c, x+2, y+2, cell-4, cell-4, 8);
    c.fillStyle = fill; c.fill();
    c.strokeStyle = stroke; c.lineWidth = 1.4; c.stroke();
    D.text(c, label, x+cell/2, y+cell/2+5, {size: Math.max(11, cell*0.34), weight:"800", align:"center", color:color});
    if(snap.crossed[n]){
      c.save(); c.strokeStyle = "#d64545"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x+8, y+cell-8); c.lineTo(x+cell-8, y+8); c.stroke();
      c.restore();
    }
  });

  const infoX = 56 + cols*cell + 28;
  const lines = [
    T("N = ","N = ")+N(limit),
    T("step ","گام ")+N(snap.step)+" / "+N(snap.maxStep)
  ];
  if(snap.current) lines.push(T("current prime ","اول جاری ")+N(snap.current), T("cross multiples from ","مضرب‌ها از ")+N(snap.current*snap.current));
  else lines.push(T("sieve complete","غربال تمام شد"));
  const primes = MathNT.primesUpTo(limit);
  if(snap.done) lines.push("π("+N(limit)+") = "+N(primes.length));
  D.formulaBar(c, infoX, 90, Math.max(280, 1160-infoX), lines);
  drawLegend(c, [
    {color:"#f5b82e", label:T("prime selected","اول انتخاب‌شده")},
    {color:"#efe7d8", label:T("composite crossed","مرکب خط‌خورده")},
    {color:COL.prime, label:T("prime kept","اول مانده")}
  ], infoX, 280);
  if(snap.done){
    D.card(c, infoX, 330, Math.max(280, 1160-infoX), 300, 16, COL.paper, "#e4dccb");
    D.text(c, T("Primes ≤ N", "عددهای اول ≤ N"), infoX+18, 364, {size:18, weight:"800", color:COL.ink});
    const chunk = 8;
    for(let i=0;i<primes.length;i+=chunk){
      D.text(c, primes.slice(i,i+chunk).map(N).join("  "), infoX+18, 400 + Math.floor(i/chunk)*32, {size:18, weight:"800", color:COL.prime});
    }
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
  const bix = beatIndex(t, 3);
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
  const bix = beatIndex(t, 4);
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

function drawBridge(c, t){
  D.workshop(c, W, H);
  const a = state.invA, m = state.invM;
  const g = MathNT.gcd(a, m);
  const inv = MathNT.modInv(a, m);
  const bix = beatIndex(t, 5);
  D.text(c, T("Modular inverses", "وارون‌های پیمانه‌ای"), 48, 44, {size:24, weight:"800", color:COL.ink});
  const leftHot = state.invA===7;
  D.card(c, 50, 90, 540, 560, 18, leftHot ? "#f4fff8" : "#fff", leftHot ? COL.gcd : "#e4dccb");
  D.card(c, 620, 90, 530, 560, 18, !leftHot ? "#fff5f5" : "#fff", !leftHot ? COL.remainder : "#e4dccb");
  D.text(c, T("Coprime: inverse exists", "نسبت به هم اول: وارون هست"), 74, 130, {size:20, weight:"800", color:COL.gcd});
  D.text(c, T("Shared factor: no inverse", "عامل مشترک: وارون نیست"), 644, 130, {size:20, weight:"800", color:COL.remainder});

  const p1 = (isSlides()||reduced()) ? 1 : D.progress(t, 3.8, 7.6);
  D.text(c, "gcd(7, 26) = 1", 74, 180, {size:24, weight:"800", color:COL.ink});
  if(p1>0.2 || bix>=1){
    D.text(c, "7·15 + 26·(−4) = 1", 74, 230, {size:24, weight:"800", color:COL.ink});
    D.text(c, "7·15 = 105 = 4·26 + 1", 74, 274, {size:20, weight:"800", color:"#334155"});
    D.text(c, "7⁻¹ ≡ 15 (mod 26)", 74, 324, {size:26, weight:"800", color:COL.gcd});
  }
  const p2 = (isSlides()||reduced()) ? 1 : D.progress(t, 8.4, 11.8);
  D.text(c, "gcd(6, 26) = 2", 644, 180, {size:24, weight:"800", color:COL.ink});
  if(p2>0.2 || bix>=2){
    D.text(c, T("2 divides every 6x + 26y", "۲ هر ۶x + ۲۶y را می‌شمارد"), 644, 230, {size:20, weight:"800"});
    D.text(c, T("so 6x ≢ 1 (mod 26)", "پس ۶x ≢ ۱ (mod ۲۶)"), 644, 274, {size:22, weight:"800", color:COL.remainder});
    D.text(c, T("no inverse", "وارون ندارد"), 644, 324, {size:26, weight:"800", color:COL.remainder});
  }
  D.formulaBar(c, 74, 380, 490, [
    T("current pair","جفت جاری"),
    "gcd("+N(a)+", "+N(m)+") = "+N(g),
    inv==null ? T("inverse does not exist","وارون وجود ندارد") : (N(a)+"⁻¹ ≡ "+N(inv)+" (mod "+N(m)+")")
  ]);
  if(bix>=3){
    D.card(c, 644, 380, 480, 230, 16, "#fff9ee", "#f0b429");
    D.text(c, "d = e⁻¹ mod φ(n)", 668, 430, {size:24, weight:"800", color:COL.ink});
    D.text(c, T("RSA private exponent", "نمای خصوصی RSA"), 668, 470, {size:18, weight:"800"});
    D.text(c, T("Needs gcd(e, φ(n)) = 1", "نیاز دارد gcd(e, φ(n)) = 1"), 668, 510, {size:18, weight:"800", color:COL.gcd});
    D.text(c, T("Then ed ≡ 1 (mod φ(n))", "سپس ed ≡ ۱ (mod φ(n))"), 668, 548, {size:18, weight:"800"});
  }
}

function draw(scene, t){
  if(scene===0) drawDiv(ctx, t);
  else if(scene===1) drawFactor(ctx, t);
  else if(scene===2) drawSieve(ctx, t);
  else if(scene===3) drawEuclid(ctx, t);
  else if(scene===4) drawBezout(ctx, t);
  else drawBridge(ctx, t);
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
  return '<label class="num-field"><span>'+label+'</span><input id="'+id+'" type="number" inputmode="numeric" value="'+value+'"></label>';
}

function renderParams(){
  const sid = scenes[sceneIndex].id;
  let html = "";
  state.err = state.err || "";
  if(sid==="div"){
    html += '<div class="legend-mini"><span><i class="sw" style="background:'+COL.divisor+'"></i>'+T("divisor","مقسوم‌علیه")+'</span><span><i class="sw" style="background:'+COL.remainder+'"></i>'+T("remainder","باقی")+'</span></div>';
    html += '<div class="num-row">'+field("divB", T("Dividend b","مقسوم b"), state.divB)+field("divA", T("Divisor a","مقسوم‌علیه a"), state.divA)+'</div>';
    html += '<div class="picks" data-scope="div"><button type="button" data-div="12,3" aria-pressed="'+(state.divB===12&&state.divA===3)+'">12 ÷ 3</button><button type="button" data-div="12,5" aria-pressed="'+(state.divB===12&&state.divA===5)+'">12 ÷ 5</button></div>';
    html += '<div class="check" data-scope="div"><h3>'+T("Predict the remainder","باقی را پیش‌بینی کنید")+'</h3><p>'+T("What is "+state.divB+" mod "+state.divA+"?","باقی "+N(state.divB)+" بر "+N(state.divA)+" چیست؟")+'</p><div class="row"><input id="predDiv" type="number" value="'+state.predDiv+'"><button class="btn small solid" id="predDivBtn" type="button">'+T("Check","بررسی")+'</button></div>'+(state.predDivDone?'<p class="'+(Number(state.predDiv)===divmod(state.divB,state.divA).r?"ok":"bad")+'">'+(Number(state.predDiv)===divmod(state.divB,state.divA).r?T("Correct.","درست است.") : T("The remainder is ","باقی برابر است با ")+N(divmod(state.divB,state.divA).r))+'</p>':'')+'</div>';
  } else if(sid==="factor"){
    html += '<div class="picks" data-scope="factor"><button type="button" data-facmode="pair" aria-pressed="'+(state.facMode==="pair")+'">'+T("Pair 48 & 18","جفت ۴۸ و ۱۸")+'</button><button type="button" data-facmode="one" aria-pressed="'+(state.facMode==="one")+'">'+T("One number","یک عدد")+'</button></div>';
    html += '<div class="num-row">'+field("facN", T("First n","عدد نخست n"), state.facN)+(state.facMode==="pair"?field("facM", T("Second m","عدد دوم m"), state.facM):"")+'</div>';
    html += '<div class="picks" data-scope="factor"><button type="button" data-fac="48,18">48 &amp; 18</button><button type="button" data-facn="48">48</button><button type="button" data-facn="18">18</button><button type="button" data-facn="17">17</button></div>';
  } else if(sid==="sieve"){
    html += '<label class="param"><span>'+T("Limit N","حد N")+'</span><input type="range" id="sieveN" min="20" max="100" step="1" value="'+state.sieveN+'"><output id="sieveNOut">'+N(state.sieveN)+'</output></label>';
    html += '<div class="picks" data-scope="sieve"><button type="button" id="sievePrev" >'+T("Prev step","گام قبل")+'</button><button type="button" id="sieveNext">'+T("Next step","گام بعد")+'</button><button type="button" id="sieveReset">'+T("Reset","بازنشانی")+'</button></div>';
    const snap = sieveSnapshot(state.sieveN, state.sieveStep);
    const ask = snap.current ? (snap.current*snap.current) : "";
    html += '<div class="check" data-scope="sieve"><h3>'+T("Predict before crossing","پیش از خط زدن پیش‌بینی کنید")+'</h3><p>'+(snap.current ? T("Will "+ask+" be crossed when we process "+snap.current+"?","آیا با پردازش "+N(snap.current)+" عدد "+N(ask)+" خط می‌خورد؟") : T("The sieve is complete.","غربال تمام شده است."))+'</p><div class="row"><button class="btn small" data-spred="yes" type="button">'+T("Yes","بله")+'</button><button class="btn small" data-spred="no" type="button">'+T("No","خیر")+'</button></div>'+(state.predSieveDone?'<p class="ok">'+T("Checked. Multiples start at p².","بررسی شد. مضرب‌ها از p² آغاز می‌شوند.")+'</p>':'')+'</div>';
  } else if(sid==="euclid"){
    html += '<div class="num-row">'+field("euA", "a", state.euA)+field("euB", "b", state.euB)+'</div>';
    html += '<div class="picks" data-scope="euclid"><button type="button" data-eu="48,18">48, 18</button><button type="button" data-eu="18,0">18, 0</button><button type="button" data-eu="0,0">0, 0</button></div>';
    const pack = euclidPack(state.euA, state.euB);
    const nextR = pack.ok && pack.steps.length ? pack.steps[0].r : "";
    html += '<div class="check" data-scope="euclid"><h3>'+T("Predict next remainder","باقی بعدی را پیش‌بینی کنید")+'</h3><p>'+T("What is "+state.euA+" mod "+(state.euB||1)+"?","باقی "+N(state.euA)+" بر "+N(state.euB||1)+"؟")+'</p><div class="row"><input id="predEu" type="number" value="'+state.predEu+'"><button class="btn small solid" id="predEuBtn" type="button">'+T("Check","بررسی")+'</button></div>'+(state.predEuDone?'<p>'+T("First remainder: ","باقی نخست: ")+N(nextR)+'</p>':'')+'</div>';
  } else if(sid==="bezout"){
    html += '<div class="num-row">'+field("bzA", "a", state.bzA)+field("bzB", "b", state.bzB)+'</div>';
    html += '<div class="picks" data-scope="bezout"><button type="button" data-bz="48,18">48, 18</button><button type="button" data-bz="18,48">18, 48</button><button type="button" data-bz="7,26">7, 26</button></div>';
    const pack = bezoutPack(state.bzA, state.bzB);
    if(pack.ok){
      html += '<p class="math" dir="ltr">x = '+pack.x+', y = '+pack.y+'</p>';
      html += '<p class="math" dir="ltr">'+pack.b+'·('+pack.y+') + '+pack.a+'·('+pack.x+') = '+pack.check+'</p>';
      html += '<p class="math" dir="ltr">'+pack.a+'·('+pack.x+') + '+pack.b+'·('+pack.y+') = '+pack.check+'</p>';
    }
    html += '<div class="check" data-scope="bezout"><h3>'+T("Self-check","خودآزمایی")+'</h3><p>'+T("Does your pair satisfy ax + by = gcd? Enter ax+by.","آیا جفت شما ax + by = gcd را می‌سازد؟ مقدار ax+by را وارد کنید.")+'</p><div class="row"><input id="checkBz" type="number" value="'+state.checkBz+'"><button class="btn small solid" id="checkBzBtn" type="button">'+T("Check","بررسی")+'</button></div>'+(state.checkBzDone?'<p class="'+(Number(state.checkBz)=== (pack.ok?pack.g:NaN)?"ok":"bad")+'">'+(Number(state.checkBz)===(pack.ok?pack.g:NaN)?T("Yes, that equals the gcd.","بله، برابر ب‌م‌م است.") : T("That is not the gcd.","این مقدار ب‌م‌م نیست."))+'</p>':'')+'</div>';
  } else if(sid==="bridge"){
    html += '<div class="picks" data-scope="bridge"><button type="button" data-inv="7,26" aria-pressed="'+(state.invA===7)+'">7 mod 26</button><button type="button" data-inv="6,26" aria-pressed="'+(state.invA===6)+'">6 mod 26</button></div>';
    const inv = MathNT.modInv(state.invA, state.invM);
    html += '<p class="math" dir="ltr">gcd('+state.invA+', '+state.invM+') = '+MathNT.gcd(state.invA, state.invM)+'</p>';
    html += '<p class="math" dir="ltr">'+(inv==null ? T("no inverse","وارون ندارد") : (state.invA+"⁻¹ ≡ "+inv+" (mod "+state.invM+")"))+'</p>';
  }
  if(state.err) html += '<p class="err">'+state.err+'</p>';
  html += '<div class="side-actions"><button class="btn small solid" id="simBtn" type="button">'+U().replay+'</button></div>';
  paramsEl.innerHTML = html;
  bindParams();
}

function setErr(msg){ state.err = msg || ""; }

function bindParams(){
  const sim = document.getElementById("simBtn");
  if(sim) sim.addEventListener("click", ()=>{ Snd.unlock(); restartScene(); });

  const divB = document.getElementById("divB");
  const divA = document.getElementById("divA");
  function applyDiv(){
    const b = parseIntSafe(divB.value, 0, 60);
    const a = parseIntSafe(divA.value, 1, 24);
    if(b==null || a==null){ setErr(T("Use b in 0…60 and a in 1…24.","b را در ۰…۶۰ و a را در ۱…۲۴ بگذارید.")); renderParams(); drawScene(); return; }
    setErr(""); state.divB = b; state.divA = a; state.divTouched = true; state.predDivDone = false;
    pauseForParam(); renderNotes();
  }
  if(divB) divB.addEventListener("change", applyDiv);
  if(divA) divA.addEventListener("change", applyDiv);
  paramsEl.querySelectorAll("[data-div]").forEach(btn=> btn.addEventListener("click", ()=>{
    const p = btn.dataset.div.split(",").map(Number);
    state.divB = p[0]; state.divA = p[1]; state.divTouched = true; state.predDivDone = false; setErr("");
    pauseForParam(); renderNotes();
  }));
  const predDivBtn = document.getElementById("predDivBtn");
  if(predDivBtn) predDivBtn.addEventListener("click", ()=>{
    state.predDiv = document.getElementById("predDiv").value;
    state.predDivDone = true; renderParams();
  });

  paramsEl.querySelectorAll("[data-facmode]").forEach(btn=> btn.addEventListener("click", ()=>{
    state.facMode = btn.dataset.facmode; pauseForParam(); renderNotes();
  }));
  const facN = document.getElementById("facN");
  const facM = document.getElementById("facM");
  function applyFac(){
    const n = parseIntSafe(facN.value, 2, 360);
    const m = facM ? parseIntSafe(facM.value, 2, 360) : state.facM;
    if(n==null || m==null){ setErr(T("Use integers from 2 to 360.","عدد صحیح از ۲ تا ۳۶۰ وارد کنید.")); renderParams(); return; }
    setErr(""); state.facN = n; state.facM = m; pauseForParam(); renderNotes();
  }
  if(facN) facN.addEventListener("change", applyFac);
  if(facM) facM.addEventListener("change", applyFac);
  paramsEl.querySelectorAll("[data-fac]").forEach(btn=> btn.addEventListener("click", ()=>{
    state.facMode = "pair"; state.facN = 48; state.facM = 18; pauseForParam(); renderNotes();
  }));
  paramsEl.querySelectorAll("[data-facn]").forEach(btn=> btn.addEventListener("click", ()=>{
    state.facMode = "one"; state.facN = Number(btn.dataset.facn); pauseForParam(); renderNotes();
  }));

  const sieveN = document.getElementById("sieveN");
  if(sieveN) sieveN.addEventListener("input", ()=>{
    state.sieveN = Number(sieveN.value);
    state.sieveStep = 0; state.sieveAuto = false; state.predSieveDone = false;
    document.getElementById("sieveNOut").textContent = N(state.sieveN);
    pauseForParam(); renderParams();
  });
  const sievePrev = document.getElementById("sievePrev");
  const sieveNext = document.getElementById("sieveNext");
  const sieveReset = document.getElementById("sieveReset");
  if(sievePrev) sievePrev.addEventListener("click", ()=>{ state.sieveAuto=false; state.sieveStep=Math.max(0, state.sieveStep-1); pauseForParam(); renderParams(); });
  if(sieveNext) sieveNext.addEventListener("click", ()=>{
    const max = primesForSieve(state.sieveN).length;
    state.sieveAuto=false; state.sieveStep=Math.min(max, state.sieveStep+1); state.predSieveDone=false; pauseForParam(); renderParams();
  });
  if(sieveReset) sieveReset.addEventListener("click", ()=>{ state.sieveAuto=true; state.sieveStep=0; pauseForParam(); renderNotes(); });
  paramsEl.querySelectorAll("[data-spred]").forEach(btn=> btn.addEventListener("click", ()=>{
    state.predSieve = btn.dataset.spred; state.predSieveDone = true; renderParams();
  }));

  const euA = document.getElementById("euA");
  const euB = document.getElementById("euB");
  function applyEu(){
    const a = parseIntSafe(euA.value, 0, 240);
    const b = parseIntSafe(euB.value, 0, 240);
    if(a==null || b==null){ setErr(T("Use integers from 0 to 240.","عدد صحیح از ۰ تا ۲۴۰ وارد کنید.")); renderParams(); return; }
    setErr(""); state.euA=a; state.euB=b; state.predEuDone=false; pauseForParam(); renderNotes();
  }
  if(euA) euA.addEventListener("change", applyEu);
  if(euB) euB.addEventListener("change", applyEu);
  paramsEl.querySelectorAll("[data-eu]").forEach(btn=> btn.addEventListener("click", ()=>{
    const p = btn.dataset.eu.split(",").map(Number); state.euA=p[0]; state.euB=p[1]; setErr(""); pauseForParam(); renderNotes();
  }));
  const predEuBtn = document.getElementById("predEuBtn");
  if(predEuBtn) predEuBtn.addEventListener("click", ()=>{
    state.predEu = document.getElementById("predEu").value; state.predEuDone = true; renderParams();
  });

  const bzA = document.getElementById("bzA");
  const bzB = document.getElementById("bzB");
  function applyBz(){
    const a = parseIntSafe(bzA.value, -240, 240);
    const b = parseIntSafe(bzB.value, -240, 240);
    if(a==null || b==null || (a===0 && b===0)){ setErr(T("Use integers from −240 to 240, not both zero.","عدد صحیح از ۲۴۰− تا ۲۴۰، نه هر دو صفر.")); renderParams(); return; }
    setErr(""); state.bzA=a; state.bzB=b; state.checkBzDone=false; pauseForParam(); renderNotes();
  }
  if(bzA) bzA.addEventListener("change", applyBz);
  if(bzB) bzB.addEventListener("change", applyBz);
  paramsEl.querySelectorAll("[data-bz]").forEach(btn=> btn.addEventListener("click", ()=>{
    const p = btn.dataset.bz.split(",").map(Number); state.bzA=p[0]; state.bzB=p[1]; setErr(""); pauseForParam(); renderNotes();
  }));
  const checkBzBtn = document.getElementById("checkBzBtn");
  if(checkBzBtn) checkBzBtn.addEventListener("click", ()=>{
    state.checkBz = document.getElementById("checkBz").value; state.checkBzDone = true; renderParams();
  });

  paramsEl.querySelectorAll("[data-inv]").forEach(btn=> btn.addEventListener("click", ()=>{
    const p = btn.dataset.inv.split(",").map(Number); state.invA=p[0]; state.invM=p[1]; pauseForParam(); renderNotes();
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
  if(scenes[sceneIndex].id==="sieve"){ state.sieveAuto = true; }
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
  const prev = document.getElementById("prevLesson");
  const next = document.getElementById("nextLesson");
  const withLang = (href)=> (window.HesabanNav && HesabanNav.withLang) ? HesabanNav.withLang(href, lang) : href.split("?")[0] + "?lang=" + lang;
  if(prev){ prev.href = withLang("../index.html"); prev.textContent = u.prevLesson; }
  if(next){ next.href = withLang("../congruences/index.html"); next.textContent = u.nextLesson; }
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
document.getElementById("replayBtn").addEventListener("click", ()=>{ Snd.unlock(); sceneTime = 0; prevTime = 0; playing = true; updatePlayBtn(); });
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

window.__HESABAN_DIV = {
  state: state,
  scenes: scenes,
  divmod: divmod,
  sieveSnapshot: sieveSnapshot,
  euclidPack: euclidPack,
  bezoutPack: bezoutPack,
  get sceneIndex(){ return sceneIndex; },
  controls: function(){ return paramsEl.innerHTML; }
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
