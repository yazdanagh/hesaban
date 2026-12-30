(function(){
"use strict";
const MathNT = window.NTMath;
const D = window.NTDraw;
const W = 1200, H = 720;
const M = (s)=>"<span class='math' dir='ltr'>"+s+"</span>";
const MP = (s)=>"<p class='math' dir='ltr'>"+s+"</p>";

const state = {
  a: 7, b: 3, n: 11,
  tick: 0,
  mods: [3,5,7],
  rems: [2,3,2],
  pairM: 6, pairN: 4, pairA: 1, pairB: 3
};

function uiCommon(count){
  return {
    en: {
      docTitle:"Congruences & the Chinese Remainder Theorem — Hesaban",
      eyebrow:"Number theory · synchronized clocks",
      h1:"Congruences & the Chinese Remainder Theorem",
      sub:"Wrap a number line into a clock, undo multiplication, and rebuild a tick from three remainders.",
      soundOn:"Sound On", soundOff:"Sound Off", soundTitle:"Toggle sound (M)",
      scenes:"Scenes", stage:"Animation stage",
      prev:"Previous", play:"Play", pause:"Pause", replay:"Replay", next:"Next", auto:"Auto-advance",
      prevTitle:"Previous scene (Left arrow)", playTitle:"Play or pause (Space)", replayTitle:"Replay this scene", nextTitle:"Next scene (Right arrow)",
      hint:"Space play/pause · ← → scenes · M mute",
      hintSlides:"← → slides · M mute",
      animate:"Animate", slides:"Slides", modeLabel:"View mode",
      slideOf:(i,n)=>"Slide " + i + " / " + n,
      prevSlide:"Previous slide (Left arrow)", nextSlide:"Next slide (Right arrow)",
      sim:"Replay this scene", langTitle:"Switch language / تغییر زبان",
      groups:{Clocks:"Clocks", CRT:"CRT"},
      sceneOf:(i)=>"Scene " + i + " of " + count,
      sceneTag:(i)=>"scene " + i + "/" + count
    },
    fa: {
      docTitle:"همنهشتی و قضیه باقی‌مانده چینی — حسابان",
      eyebrow:"نظریه اعداد · ساعت‌های هم‌زمان",
      h1:"همنهشتی و قضیه باقی‌مانده چینی",
      sub:"خط عدد را به ساعت بپیچید، ضرب را وارون کنید، و یک تیک را از سه باقی بازسازی کنید.",
      soundOn:"صدا روشن", soundOff:"صدا خاموش", soundTitle:"روشن یا خاموش کردن صدا (M)",
      scenes:"صحنه‌ها", stage:"صحنهٔ انیمیشن",
      prev:"قبلی", play:"پخش", pause:"توقف", replay:"پخش مجدد", next:"بعدی", auto:"حرکت خودکار",
      prevTitle:"صحنهٔ قبلی (فلش چپ)", playTitle:"پخش یا توقف (فاصله)", replayTitle:"پخش دوبارهٔ این صحنه", nextTitle:"صحنهٔ بعدی (فلش راست)",
      hint:"فاصله: پخش/توقف · ← → صحنه‌ها · M صدا",
      hintSlides:"← → اسلایدها · M صدا",
      animate:"انیمیشن", slides:"اسلاید", modeLabel:"حالت نمایش",
      slideOf:(i,n)=>"اسلاید " + D.faNum(i) + " از " + D.faNum(n),
      prevSlide:"اسلاید قبلی (فلش چپ)", nextSlide:"اسلاید بعدی (فلش راست)",
      sim:"پخش دوبارهٔ این صحنه", langTitle:"تغییر زبان / Switch language",
      groups:{Clocks:"ساعت‌ها", CRT:"باقی چینی"},
      sceneOf:(i)=>"صحنهٔ " + D.faNum(i) + " از " + D.faNum(count),
      sceneTag:(i)=>"صحنهٔ " + D.faNum(i) + "/" + D.faNum(count)
    }
  };
}

const scenes = [
  {id:"wrap", short:"Wrap", group:"Clocks", dur:18, title:"Wrapping Around the Clock",
    beats:[
      {at:0, html:"<h3>Congruence is a clock seat</h3><p>Two integers are congruent modulo <span class='math'>n</span> when they land on the same seat after the line is wrapped. Here the workshop clock has 11 seats.</p>"},
      {at:4.2, html:"<h3>Negative ticks land too</h3><p class='math'>−3 ≡ 8 (mod 11)</p><p>Walking three seats backward from 0 is the same as walking eight seats forward.</p>"},
      {at:9.0, html:"<h3>Jumps of size 7</h3><p>Repeated jumps of 7 around the 11-seat clock visit every seat, because <span class='math'>gcd(7, 11) = 1</span>.</p>"},
      {at:13.6, cls:"example", html:"<h3>Jumps of size 4 on 10 seats</h3><p>On a 10-seat clock, jumps of 4 reach only the even seats. The step and the clock share the factor 2.</p>"}
    ]},
  {id:"inverse", short:"Inverse", group:"Clocks", dur:18, title:"Modular Inverses",
    beats:[
      {at:0, html:"<h3>Undo a multiplication</h3><p>A modular inverse of <span class='math'>a</span> modulo <span class='math'>n</span> is a seat <span class='math'>x</span> with <span class='math'>a x ≡ 1 (mod n)</span>.</p>"},
      {at:4.2, cls:"formula", html:"<h3>The pair 7 and 8</h3><p class='math'>7 × 8 = 56 ≡ 1 (mod 11)</p><p>So 8 is the inverse of 7 on the 11-clock.</p>"},
      {at:9.0, html:"<h3>Solve by multiplying</h3><p class='math'>7x ≡ 3 (mod 11)</p><p>Multiply both sides by 8: <span class='math'>x ≡ 8 × 3 = 24 ≡ 2 (mod 11)</span>.</p>"},
      {at:13.6, cls:"example", html:"<h3>When the inverse exists</h3><p><span class='math'>a</span> has an inverse modulo <span class='math'>n</span> exactly when <span class='math'>gcd(a, n) = 1</span>. The sandbox traces the extended Euclidean algorithm when that happens.</p>"}
    ]},
  {id:"linear", short:"ax ≡ b", group:"Clocks", dur:18, title:"Solving Linear Congruences",
    beats:[
      {at:0, html:"<h3>One solution</h3><p><span class='math'>7x ≡ 3 (mod 11)</span> has exactly one solution, <span class='math'>x ≡ 2 (mod 11)</span>, because 7 and 11 are coprime.</p>"},
      {at:4.4, html:"<h3>Several solutions</h3><p class='math'>4x ≡ 6 (mod 10)</p><p>Here <span class='math'>gcd(4, 10) = 2</span> divides 6, so there are two solutions: <span class='math'>x ≡ 4</span> or <span class='math'>x ≡ 9 (mod 10)</span>.</p>"},
      {at:9.2, cls:"formula", html:"<h3>No solution</h3><p class='math'>4x ≡ 3 (mod 10)</p><p>Now 2 does not divide 3, so no seat works. In general, <span class='math'>ax ≡ b (mod n)</span> is solvable exactly when <span class='math'>d = gcd(a, n)</span> divides <span class='math'>b</span>, and then there are exactly <span class='math'>d</span> solutions.</p>"},
      {at:13.6, cls:"example", html:"<h3>Zero divisors</h3><p class='math'>2 × 3 ≡ 0 (mod 6)</p><p>A product can land on 0 even when neither factor is 0 on the clock. That is why cancellation needs a coprime factor.</p>"}
    ]},
  {id:"remain", short:"Remainders", group:"CRT", dur:14, title:"Division and Simultaneous Remainders",
    beats:[
      {at:0, html:"<h3>One remainder after division</h3><p>Dividing an integer by <span class='math'>n</span> leaves one remainder between 0 and <span class='math'>n − 1</span>. For example <span class='math'>23 = 3 × 7 + 2</span>.</p>"},
      {at:4.4, html:"<h3>The same idea for polynomials</h3><p>Dividing <span class='math'>f(x)</span> by <span class='math'>x − c</span> leaves the constant <span class='math'>f(c)</span>. With <span class='math'>f(x) = x³ − 2x + 5</span> one has <span class='math'>f(2) = 9</span>.</p>"},
      {at:9.2, cls:"example", html:"<h3>Several clocks at once</h3><p>The Chinese Remainder Theorem asks for one tick that shows three remainders together:</p><p class='math'>x ≡ 2 (mod 3), &nbsp; x ≡ 3 (mod 5), &nbsp; x ≡ 2 (mod 7)</p>"}
    ]},
  {id:"sync", short:"Gears", group:"CRT", dur:14, title:"Synchronized Clocks and Gears",
    beats:[
      {at:0, html:"<h3>Three marked wheels</h3><p>A 3-clock, a 5-clock and a 7-clock advance together, one seat per tick. A wheel flashes when it reaches its gold target.</p>"},
      {at:4.4, cls:"formula", html:"<h3>The first full match</h3><p>The first tick at which all three targets match is <span class='math'>x = 23</span>. The next is <span class='math'>128 = 23 + 105</span>.</p>"},
      {at:9.2, cls:"example", html:"<h3>Search meets construction</h3><p>Trying ticks one by one and building the answer with selectors both stop at 23. The period is <span class='math'>N = 3 × 5 × 7 = 105</span>.</p>"}
    ]},
  {id:"build", short:"Build", group:"CRT", dur:22, title:"Constructing the Solution",
    beats:[
      {at:0, html:"<h3>Selectors</h3><p>A selector for one clock must be 1 on that clock and 0 on the others. Here <span class='math'>70</span> is divisible by 5 and 7, <span class='math'>21</span> by 3 and 7, and <span class='math'>15</span> by 3 and 5.</p>"},
      {at:4.2, html:"<h3>Each selector is 1 on its own clock</h3><p class='math'>70 ≡ 1 (mod 3), &nbsp; 21 ≡ 1 (mod 5), &nbsp; 15 ≡ 1 (mod 7)</p>"},
      {at:8.6, html:"<h3>Weight the remainders</h3><p class='math'>x ≡ 2 × 70 + 3 × 21 + 2 × 15 = 140 + 63 + 30 = 233 (mod 105)</p>"},
      {at:13.2, cls:"formula", html:"<h3>Reduce the sum</h3><p class='math'>233 − 2 × 105 = 23</p><p>so <span class='math'>x = 23 + 105t</span> for any integer <span class='math'>t</span>.</p>"},
      {at:17.6, cls:"example", html:"<h3>Check every selector</h3><p>70 leaves remainders 1, 0, 0; 21 leaves 0, 1, 0; 15 leaves 0, 0, 1. The weighted sum therefore shows exactly the three requested remainders.</p>"}
    ]},
  {id:"share", short:"Shared", group:"CRT", dur:12, title:"Moduli That Share Factors",
    beats:[
      {at:0, html:"<h3>Compatibility test</h3><p>The pair <span class='math'>x ≡ a (mod m)</span> and <span class='math'>x ≡ b (mod n)</span> is compatible exactly when <span class='math'>gcd(m, n)</span> divides <span class='math'>a − b</span>. The solution is then unique modulo <span class='math'>lcm(m, n)</span>.</p>"},
      {at:5.0, cls:"example", html:"<h3>A shared factor of 2</h3><p class='math'>x ≡ 1 (mod 6), &nbsp; x ≡ 3 (mod 4)</p><p>Here <span class='math'>gcd(6, 4) = 2</span> divides <span class='math'>1 − 3</span>, and the solution is <span class='math'>x ≡ 7 (mod 12)</span>. If the remainders fail that test, the sandbox names the conflicting pair.</p>"}
    ]}
];

const FA_SHORT = ["پیچش","وارون","ax≡b","باقی","چرخ‌دنده","ساخت","مشترک"];
const FA_TITLE = ["پیچیدن دور ساعت","وارون پیمانه‌ای","حل همنهشتی خطی","تقسیم و باقی‌های هم‌زمان","ساعت‌ها و چرخ‌دنده‌های هم‌زمان","ساختن جواب","پیمانه‌هایی با عامل مشترک"];
const FA_BEATS = [
  [
    "<h3>همنهشتی یعنی جایگاه ساعت</h3><p>دو عدد صحیح به پیمانهٔ "+M("n")+" همنهشت‌اند وقتی پس از پیچیدن خط روی یک جایگاه بنشینند. اینجا ساعت کارگاه ۱۱ جایگاه دارد.</p>",
    "<h3>تیک منفی هم می‌نشیند</h3>"+MP("−3 ≡ 8 (mod 11)")+"<p>سه جایگاه عقب از ۰ همان هشت جایگاه جلو است.</p>",
    "<h3>پرش‌های اندازهٔ ۷</h3><p>پرش‌های پیاپی ۷ روی ساعت ۱۱جایگاهی همهٔ جایگاه‌ها را می‌بینند، چون "+M("gcd(7, 11) = 1")+".</p>",
    "<h3>پرش‌های اندازهٔ ۴ روی ۱۰ جایگاه</h3><p>روی ساعت ۱۰جایگاهی، پرش ۴ فقط جایگاه‌های زوج را می‌رسد. گام و ساعت عامل ۲ را شریک‌اند.</p>"
  ],
  [
    "<h3>ضرب را خنثی کنید</h3><p>وارون پیمانه‌ای "+M("a")+" به پیمانهٔ "+M("n")+" جایگاهی "+M("x")+" است با "+M("a x ≡ 1 (mod n)")+".</p>",
    "<h3>جفت ۷ و ۸</h3>"+MP("7 × 8 = 56 ≡ 1 (mod 11)")+"<p>پس ۸ وارون ۷ روی ساعت ۱۱ است.</p>",
    "<h3>با ضرب حل کنید</h3>"+MP("7x ≡ 3 (mod 11)")+"<p>دو طرف را در ۸ ضرب کنید: "+M("x ≡ 8 × 3 = 24 ≡ 2 (mod 11)")+".</p>",
    "<h3>کی وارون هست</h3><p>"+M("a")+" دقیقاً وقتی به پیمانهٔ "+M("n")+" وارون دارد که "+M("gcd(a, n) = 1")+". آزمایشگاه وقتی چنین باشد الگوریتم گسترش‌یافتهٔ اقلیدس را نشان می‌دهد.</p>"
  ],
  [
    "<h3>یک جواب</h3><p>"+M("7x ≡ 3 (mod 11)")+" دقیقاً یک جواب دارد، "+M("x ≡ 2 (mod 11)")+"، چون ۷ و ۱۱ نسبت به هم اول‌اند.</p>",
    "<h3>چند جواب</h3>"+MP("4x ≡ 6 (mod 10)")+"<p>اینجا "+M("gcd(4, 10) = 2")+" عدد ۶ را می‌شمارد، پس دو جواب هست: "+M("x ≡ 4")+" یا "+M("x ≡ 9 (mod 10)")+".</p>",
    "<h3>بی‌جواب</h3>"+MP("4x ≡ 3 (mod 10)")+"<p>اکنون ۲ عدد ۳ را نمی‌شمارد، پس هیچ جایگاهی کار نمی‌کند. در حالت کلی "+M("ax ≡ b (mod n)")+" دقیقاً وقتی حل می‌شود که "+M("d = gcd(a, n)")+" عدد "+M("b")+" را بشمارد، و آنگاه دقیقاً "+M("d")+" جواب دارد.</p>",
    "<h3>مقسوم‌علیه‌های صفر</h3>"+MP("2 × 3 ≡ 0 (mod 6)")+"<p>حاصل‌ضرب می‌تواند روی صفر بنشیند حتی اگر هیچ عاملی روی ساعت صفر نباشد. برای همین حذف کردن به عامل اول نسبت به پیمانه نیاز دارد.</p>"
  ],
  [
    "<h3>یک باقی پس از تقسیم</h3><p>تقسیم یک عدد صحیح بر "+M("n")+" یک باقی میان ۰ و "+M("n − 1")+" می‌گذارد. مثلاً "+M("23 = 3 × 7 + 2")+".</p>",
    "<h3>همان ایده برای چندجمله‌ای</h3><p>تقسیم "+M("f(x)")+" بر "+M("x − c")+" ثابت "+M("f(c)")+" را می‌گذارد. با "+M("f(x) = x³ − 2x + 5")+" داریم "+M("f(2) = 9")+".</p>",
    "<h3>چند ساعت با هم</h3><p>قضیه باقی‌مانده چینی یک تیک می‌خواهد که سه باقی را با هم نشان دهد:</p>"+MP("x ≡ 2 (mod 3),   x ≡ 3 (mod 5),   x ≡ 2 (mod 7)")
  ],
  [
    "<h3>سه چرخ نشان‌دار</h3><p>ساعت ۳، ساعت ۵ و ساعت ۷ با هم جلو می‌روند، یک جایگاه در هر تیک. وقتی چرخ به هدف طلایی برسد چشمک می‌زند.</p>",
    "<h3>نخستین تطبیق کامل</h3><p>نخستین تیکی که هر سه هدف را جور می‌کند "+M("x = 23")+" است. بعدی "+M("128 = 23 + 105")+" است.</p>",
    "<h3>جستجو به ساخت می‌رسد</h3><p>آزمودن تیک‌ها یکی‌یکی و ساختن جواب با انتخاب‌گرها هر دو روی ۲۳ می‌ایستند. دوره "+M("N = 3 × 5 × 7 = 105")+" است.</p>"
  ],
  [
    "<h3>انتخاب‌گرها</h3><p>انتخاب‌گر یک ساعت باید روی آن ساعت ۱ و روی بقیه ۰ باشد. اینجا "+M("70")+" بر ۵ و ۷ بخش‌پذیر است، "+M("21")+" بر ۳ و ۷، و "+M("15")+" بر ۳ و ۵.</p>",
    "<h3>هر انتخاب‌گر روی ساعت خودش ۱ است</h3>"+MP("70 ≡ 1 (mod 3),   21 ≡ 1 (mod 5),   15 ≡ 1 (mod 7)"),
    "<h3>باقی‌ها را وزن کنید</h3>"+MP("x ≡ 2 × 70 + 3 × 21 + 2 × 15 = 140 + 63 + 30 = 233 (mod 105)"),
    "<h3>مجموع را کاهش دهید</h3>"+MP("233 − 2 × 105 = 23")+"<p>پس "+M("x = 23 + 105t")+" برای هر عدد صحیح "+M("t")+".</p>",
    "<h3>هر انتخاب‌گر را بیازمایید</h3><p>۷۰ باقی‌های ۱، ۰، ۰ می‌گذارد؛ ۲۱ باقی‌های ۰، ۱، ۰؛ ۱۵ باقی‌های ۰، ۰، ۱. پس مجموع وزن‌دار دقیقاً همان سه باقی خواسته‌شده را نشان می‌دهد.</p>"
  ],
  [
    "<h3>آزمون سازگاری</h3><p>جفت "+M("x ≡ a (mod m)")+" و "+M("x ≡ b (mod n)")+" دقیقاً وقتی سازگار است که "+M("gcd(m, n)")+" عدد "+M("a − b")+" را بشمارد. آنگاه جواب به پیمانهٔ "+M("lcm(m, n)")+" یکتاست.</p>",
    "<h3>عامل مشترک ۲</h3>"+MP("x ≡ 1 (mod 6),   x ≡ 3 (mod 4)")+"<p>اینجا "+M("gcd(6, 4) = 2")+" عدد "+M("1 − 3")+" را می‌شمارد و جواب "+M("x ≡ 7 (mod 12)")+" است. اگر باقی‌ها از این آزمون رد نشوند، آزمایشگاه جفت ناسازگار را نام می‌برد.</p>"
  ]
];

function beat(t, scene){
  const s = scenes[scene];
  let i = 0;
  for(let k=0;k<s.beats.length;k++) if(t >= s.beats[k].at) i = k;
  return i;
}

function drawWrap(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 0);
  D.text(c, api.T("Wrap the number line", "خط عدد را بپیچید"), 48, 46, {size:22, weight:"800", color:"#123056"});
  c.strokeStyle = "#1d4e89"; c.lineWidth = 3;
  c.beginPath(); c.moveTo(60, 140); c.lineTo(1140, 140); c.stroke();
  for(let k=-3;k<=14;k++){
    const x = 80 + (k+3)*48;
    c.beginPath(); c.moveTo(x, 130); c.lineTo(x, 150); c.stroke();
    D.text(c, D.N(k), x, 176, {size:14, weight:"800", align:"center", color: k===-3||k===8 ? "#b8860b" : "#123056"});
  }
  const n = b>=3 ? 10 : 11;
  const step = b>=3 ? 4 : 7;
  const jumps = [];
  if(b>=2){
    let pos = 0;
    for(let i=0;i<n;i++){ jumps.push(pos); pos = MathNT.mod(pos+step, n); if(pos===0) break; }
  }
  D.drawClock(c, {n:n, cx: 340, cy: 430, r: 150, current: b>=1 ? (b>=3?4:8) : 0, highlight: jumps, label: api.T("mod ","پیمانهٔ ") + D.N(n)});
  const lines = ["−3 ≡ 8 (mod 11)"];
  if(b>=2) lines.push("jumps of 7 visit every seat of 11");
  if(b>=3) lines.push("jumps of 4 on 10 seats reach only even seats");
  D.formulaBar(c, 620, 280, 520, lines);
}

function drawInverse(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 1);
  const a = state.a, n = state.n, bb = state.b;
  const inv = MathNT.modInv(a, n);
  D.drawClock(c, {n:n, cx: 320, cy: 360, r: 170, current: inv==null ? 0 : MathNT.mod(a*(b>=2?bb:inv), n), target: 1, highlight: inv==null?[]:[inv], label: D.N(a)+" · x  (mod "+D.N(n)+")"});
  const lines = [a + " × ? ≡ 1 (mod " + n + ")"];
  if(inv==null) lines.push("gcd(" + a + ", " + n + ") = " + MathNT.gcd(a,n) + "  →  no inverse");
  else {
    lines.push(a + " × " + inv + " ≡ 1 (mod " + n + ")");
    if(b>=2) lines.push(a + "x ≡ " + bb + "  ⇒  x ≡ " + MathNT.mod(inv*bb, n) + " (mod " + n + ")");
  }
  if(a===7 && n===11) lines.push("7 × 8 = 56 ≡ 1 (mod 11)", "7x ≡ 3  ⇒  x ≡ 2 (mod 11)");
  D.formulaBar(c, 620, 160, 520, lines);
}

function drawLinear(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 2);
  let a=7, bb=3, n=11;
  if(b===1){ a=4; bb=6; n=10; }
  if(b>=2){ a=4; bb=3; n=10; }
  if(state.n){ a=state.a; bb=state.b; n=state.n; }
  const sol = MathNT.linearCongruence(a, bb, n);
  D.drawClock(c, {n:n, cx: 330, cy: 370, r: 175, current: sol.sols[0], highlight: sol.sols, label: D.N(a)+"x ≡ "+D.N(bb)+" (mod "+D.N(n)+")"});
  const lines = ["gcd(" + a + ", " + n + ") = " + sol.d];
  if(!sol.ok) lines.push("no solution, because " + sol.d + " does not divide " + MathNT.mod(bb,n));
  else lines.push(sol.sols.length + " solution(s): " + sol.sols.join(", "));
  if(b>=3) lines.push("2 × 3 ≡ 0 (mod 6)");
  D.formulaBar(c, 640, 180, 500, lines);
}

function drawRemain(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 3);
  D.formulaBar(c, 70, 70, 1060, [
    "23 = 3 × 7 + 2",
    b>=1 ? "f(x) = x³ − 2x + 5,   f(2) = 9" : "division leaves one remainder",
    b>=2 ? "x ≡ 2 (mod 3),   x ≡ 3 (mod 5),   x ≡ 2 (mod 7)" : "one clock at a time"
  ]);
  D.drawClock(c, {n:3, cx:220, cy:430, r:110, current:2, target:2, label:"mod 3"});
  D.drawClock(c, {n:5, cx:600, cy:430, r:120, current: b>=2?3:0, target:3, label:"mod 5"});
  D.drawClock(c, {n:7, cx:980, cy:430, r:130, current: b>=2?2:0, target:2, label:"mod 7"});
}

function currentTick(t, scene){
  if(state.tick) return state.tick;
  if(scene===4) return Math.min(23, Math.floor(D.progress(t, 1.0, 10.5)*23));
  return 23;
}

function drawSync(c, t, api){
  D.workshop(c, W, H);
  const tick = currentTick(t, 4);
  const mods = state.mods, rems = state.rems;
  D.text(c, api.T("Tick x = ", "تیک x = ") + D.N(tick), 48, 46, {size:22, weight:"800", color:"#123056"});
  mods.forEach((n,i)=>{
    const cx = 220 + i*380;
    const cur = MathNT.mod(tick, n);
    D.drawClock(c, {n:n, cx:cx, cy:340, r:120, current:cur, target: rems[i] % n, label: "mod "+D.N(n)+(cur===(rems[i]%n)?"  ✓":"")});
  });
  const match = mods.every((n,i)=> MathNT.mod(tick,n)===(rems[i]%n));
  const built = mods[0]===3 && mods[1]===5 && mods[2]===7 ? MathNT.crt3(rems, mods) : null;
  const lines = ["N = " + (mods[0]*mods[1]*mods[2]), match ? "all clocks match at x = " + tick : "partial match at x = " + tick];
  if(built) lines.push("constructed x ≡ " + built.x + " (mod " + built.N + ")");
  D.formulaBar(c, 80, 560, 1040, lines);
}

function drawBuild(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 5);
  const built = MathNT.crt3([2,3,2], [3,5,7]);
  D.text(c, api.T("Selector motions", "حرکت انتخاب‌گرها"), 48, 46, {size:22, weight:"800", color:"#123056"});
  built.rows.forEach((row,i)=>{
    const y = 80 + i*140;
    D.card(c, 60, y, 700, 124, 14, b===i || b>=3 ? "#fff9ee" : "#fff", "#e4dccb");
    D.text(c, "mod " + row.n + ":  N/n = " + row.N + ",  inverse " + row.y + ",  selector " + row.selector, 84, y+40, {size:20, weight:"800", color:"#123056"});
    D.text(c, row.selector + " ≡ " + (row.selector%3) + " (mod 3),  " + (row.selector%5) + " (mod 5),  " + (row.selector%7) + " (mod 7)", 84, y+84, {size:18, weight:"700"});
  });
  const lines = ["70, 21, 15"];
  if(b>=2) lines.push("2×70 + 3×21 + 2×15 = 233");
  if(b>=3) lines.push("233 ≡ 23 (mod 105)", "x = 23 + 105t");
  D.formulaBar(c, 790, 90, 360, lines);
}

function drawShare(c, t, api){
  D.workshop(c, W, H);
  const res = MathNT.crtPair(state.pairA, state.pairM, state.pairB, state.pairN);
  D.drawClock(c, {n:state.pairM, cx:280, cy:340, r:140, current: res.ok ? MathNT.mod(res.x, state.pairM) : state.pairA, target: state.pairA, label:"mod "+D.N(state.pairM)});
  D.drawClock(c, {n:state.pairN, cx:700, cy:340, r:140, current: res.ok ? MathNT.mod(res.x, state.pairN) : state.pairB, target: state.pairB, label:"mod "+D.N(state.pairN)});
  const lines = [
    "x ≡ " + state.pairA + " (mod " + state.pairM + ")",
    "x ≡ " + state.pairB + " (mod " + state.pairN + ")",
    "gcd = " + res.g + ",  lcm = " + res.l
  ];
  if(res.ok) lines.push("x ≡ " + res.x + " (mod " + res.l + ")");
  else lines.push("incompatible: gcd does not divide the remainder difference");
  if(res.ok && state.pairM===6 && state.pairN===4 && state.pairA===1 && state.pairB===3) lines.push("x ≡ 7 (mod 12)");
  D.formulaBar(c, 80, 560, 1040, lines);
}

function draw(c, scene, t, api){
  if(scene===0) drawWrap(c,t,api);
  else if(scene===1) drawInverse(c,t,api);
  else if(scene===2) drawLinear(c,t,api);
  else if(scene===3) drawRemain(c,t,api);
  else if(scene===4) drawSync(c,t,api);
  else if(scene===5) drawBuild(c,t,api);
  else drawShare(c,t,api);
}

window.HesabanLesson.start({
  ui: uiCommon(7),
  scenes: scenes,
  faBeats: FA_BEATS,
  faShort: FA_SHORT,
  faTitle: FA_TITLE,
  lessons: {
    prev: {href:"../divisibility/index.html", en:"Previous lesson", fa:"درس قبل"},
    next: {href:"../periodic-powers/index.html", en:"Next lesson", fa:"درس بعد"}
  },
  draw: draw,
  soundCues: function(i){
    return [{t:1.1, kind:"tick"}, {t:4.4, kind:"pluck", n:i+2}, {t:9.2, kind:"reveal"}, {t:13.5, kind:"chime"}];
  },
  renderParams: function(api){
    let html = "";
    if(api.sceneIndex<=2){
      html += api.slider("sa", "a", 1, 20, 1, state.a, api.N(state.a));
      html += api.slider("sb", "b", 0, 20, 1, state.b, api.N(state.b));
      html += api.slider("sn", "n", 2, 24, 1, state.n, api.N(state.n));
    } else if(api.sceneIndex<=5){
      html += '<div class="e-picks"><button type="button" data-mods="3,5,7">3, 5, 7</button><button type="button" data-mods="4,5,7">4, 5, 7</button><button type="button" data-mods="4,6,9">4, 6, 9</button></div>';
      html += api.slider("r0", api.T("rem 1","باقی ۱"), 0, state.mods[0]-1, 1, state.rems[0] % state.mods[0], api.N(state.rems[0] % state.mods[0]));
      html += api.slider("r1", api.T("rem 2","باقی ۲"), 0, state.mods[1]-1, 1, state.rems[1] % state.mods[1], api.N(state.rems[1] % state.mods[1]));
      html += api.slider("r2", api.T("rem 3","باقی ۳"), 0, state.mods[2]-1, 1, state.rems[2] % state.mods[2], api.N(state.rems[2] % state.mods[2]));
      html += api.slider("tick", api.T("Tick","تیک"), 0, 210, 1, state.tick, api.N(state.tick));
    } else {
      html += api.slider("pairM", "m", 2, 16, 1, state.pairM, api.N(state.pairM));
      html += api.slider("pairN", "n", 2, 16, 1, state.pairN, api.N(state.pairN));
      html += api.slider("pairA", "a", 0, state.pairM-1, 1, state.pairA, api.N(state.pairA));
      html += api.slider("pairB", "b", 0, state.pairN-1, 1, state.pairB, api.N(state.pairB));
    }
    return html;
  },
  bindParams: function(api){
    function bind(id, key, out){
      const el = document.getElementById(id);
      if(!el) return;
      el.addEventListener("input", ()=>{
        state[key] = Number(el.value);
        const o = document.getElementById(id+"Out");
        if(o) o.textContent = api.N(state[key]);
        api.pauseForParam(); api.draw();
      });
    }
    bind("sa","a"); bind("sb","b"); bind("sn","n");
    bind("tick","tick");
    bind("pairM","pairM"); bind("pairN","pairN"); bind("pairA","pairA"); bind("pairB","pairB");
    ["r0","r1","r2"].forEach((id,i)=>{
      const el = document.getElementById(id);
      if(!el) return;
      el.addEventListener("input", ()=>{
        state.rems[i] = Number(el.value);
        document.getElementById(id+"Out").textContent = api.N(state.rems[i]);
        api.pauseForParam(); api.draw();
      });
    });
    document.querySelectorAll("[data-mods]").forEach(btn=> btn.addEventListener("click", ()=>{
      state.mods = btn.dataset.mods.split(",").map(Number);
      state.rems = state.rems.map((r,i)=> r % state.mods[i]);
      api.pauseForParam(); api.renderNotes(); api.draw();
    }));
  }
});
})();
