(function(){
"use strict";
const MathNT = window.NTMath;
const D = window.NTDraw;
const W = 1200, H = 720;
const M = (s)=>"<span class='math' dir='ltr'>"+s+"</span>";
const MP = (s)=>"<p class='math' dir='ltr'>"+s+"</p>";

const state = {
  sieveLimit: 100,
  tap: 36,
  factorMode: "tree",
  panelW: 252,
  panelH: 105,
  dioT: 0,
  dioMode: false
};

function uiCommon(count){
  return {
    en: {
      docTitle:"Divisibility & the Euclidean Algorithm — Hesaban",
      eyebrow:"Number theory · clockmaker workshop",
      h1:"Divisibility & the Euclidean Algorithm",
      sub:"Factor gears, sieve a tray of blanks, and tile a wooden panel until the last square is the GCD.",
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
      groups:{Foundations:"Foundations", Euclid:"Euclid"},
      sceneOf:(i)=>"Scene " + i + " of " + count,
      sceneTag:(i)=>"scene " + i + "/" + count
    },
    fa: {
      docTitle:"بخش‌پذیری و الگوریتم اقلیدس — حسابان",
      eyebrow:"نظریه اعداد · کارگاه ساعت‌ساز",
      h1:"بخش‌پذیری و الگوریتم اقلیدس",
      sub:"چرخ‌دنده‌ها را تجزیه کنید، سینی قطعه‌ها را غربال کنید، و تخته را تا آخرین مربعِ ب‌م‌م کاشی کنید.",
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
      groups:{Foundations:"مبانی", Euclid:"اقلیدس"},
      sceneOf:(i)=>"صحنهٔ " + D.faNum(i) + " از " + D.faNum(count),
      sceneTag:(i)=>"صحنهٔ " + D.faNum(i) + "/" + D.faNum(count)
    }
  };
}

const scenes = [
  {id:"factor", short:"Factors", group:"Foundations", dur:18, title:"Unique Factorization",
    beats:[
      {at:0, html:"<h3>One workshop number</h3><p>A gear blank marked <span class='math'>360</span> can be split in more than one way, yet every complete split ends with the same primes.</p><ul class='calc'><li><span class='math'>360 = 2³ × 3² × 5</span></li><li><span class='math'>252 = 2² × 3² × 7</span></li></ul>"},
      {at:4.2, html:"<h3>Two trees, one pile</h3><p>Split <span class='math'>360 = 24 × 15</span> or <span class='math'>360 = 8 × 45</span>. Both trees collapse into three 2s, two 3s and one 5.</p>"},
      {at:9.0, cls:"formula", html:"<h3>Unique factorization</h3><p>Every integer greater than 1 is a product of primes in exactly one way, apart from order. That pile is the fingerprint of the number.</p>"},
      {at:13.4, cls:"example", html:"<h3>Multiplying is the easy direction</h3><p><span class='math'>313 × 353 = 110,489</span>. Recovering those primes from the product is the harder search RSA later relies on. Also, <span class='math'>1</span> is neither prime nor composite.</p>"}
    ]},
  {id:"sieve", short:"Sieve", group:"Foundations", dur:18, title:"Sieve of Eratosthenes",
    beats:[
      {at:0, html:"<h3>A tray from 1 to 100</h3><p>Set <span class='math'>1</span> aside: it is not prime. Keep <span class='math'>2</span>, then fade every later multiple of 2, starting at <span class='math'>4 = 2²</span>.</p>"},
      {at:4.4, html:"<h3>Then 3, 5 and 7</h3><p>The next survivors start crossing out at their squares: <span class='math'>9</span>, <span class='math'>25</span> and <span class='math'>49</span>.</p>"},
      {at:9.2, cls:"formula", html:"<h3>Stop after 7</h3><p>The sieve up to 100 stops after 7 because <span class='math'>11² = 121</span> is already past the tray. Trial division of a number only needs primes up to its square root.</p>"},
      {at:13.6, cls:"example", html:"<h3>Twenty-five primes remain</h3><p>The tray keeps <span class='math'>π(100) = 25</span> primes. Tap any blank in the sandbox to read its factor pairs.</p>"}
    ]},
  {id:"gcdlcm", short:"GCD · LCM", group:"Foundations", dur:14, title:"GCD and LCM from Exponents",
    beats:[
      {at:0, html:"<h3>Read the exponents</h3><p>Write both fingerprints side by side. Shared primes take the smaller exponent for the GCD and the larger exponent for the LCM.</p>"},
      {at:4.4, cls:"formula", html:"<h3>GCD takes the minima</h3><p class='math'>gcd(360, 252) = 2² × 3² = 36</p><p>The 5 and the 7 are not shared, so they stay out of the GCD.</p>"},
      {at:9.2, cls:"example", html:"<h3>LCM takes the maxima</h3><p class='math'>lcm(360, 252) = 2³ × 3² × 5 × 7 = 2520</p><p>The number of divisors of 360 is <span class='math'>(3+1)(2+1)(1+1) = 24</span>.</p>"}
    ]},
  {id:"density", short:"Density", group:"Foundations", dur:14, title:"How Primes Thin Out",
    beats:[
      {at:0, html:"<h3>The survivors as a density</h3><p>Plot how many primes appear up to each mark. The staircase still rises, but the steps grow farther apart.</p>"},
      {at:4.4, cls:"formula", html:"<h3>A first comparison</h3><p class='math'>π(100) = 25</p><p>The rough estimate <span class='math'>100 / ln(100) ≈ 21.7</span> is already in the same neighbourhood.</p>"},
      {at:9.2, cls:"example", html:"<h3>A million blanks</h3><p class='math'>π(1,000,000) = 78,498</p><p>compared with <span class='math'>1,000,000 / ln(1,000,000) ≈ 72,382</span>. Primes thin out, yet they never stop.</p>"}
    ]},
  {id:"tiles", short:"Tiles", group:"Euclid", dur:18, title:"Square Tiling",
    beats:[
      {at:0, html:"<h3>A 252 × 105 panel</h3><p>The clockmaker fills a wooden panel with the largest possible squares. Two 105-squares fit, and a 42-wide strip remains.</p>"},
      {at:4.4, html:"<h3>Tile the leftover strip</h3><p>The strip is <span class='math'>105 × 42</span>. Two 42-squares fit, leaving a 21-wide strip.</p><p class='math'>252 = 2 × 105 + 42</p>"},
      {at:9.2, html:"<h3>The last square fills exactly</h3><p class='math'>105 = 2 × 42 + 21</p><p class='math'>42 = 2 × 21 + 0</p><p>The final square has side 21, and it fills the last strip with no remainder.</p>"},
      {at:13.6, cls:"formula", html:"<h3>That side is the GCD</h3><p>The last nonzero remainder is <span class='math'>gcd(252, 105) = 21</span>. The final zero only says the tiling is finished.</p>"}
    ]},
  {id:"bezout", short:"Bézout", group:"Euclid", dur:18, title:"Extended Euclidean Algorithm",
    beats:[
      {at:0, html:"<h3>Read the divisions backwards</h3><p>Each remainder can be rewritten from the line above it. Start from <span class='math'>21 = 105 − 2 × 42</span>.</p>"},
      {at:4.4, html:"<h3>Replace 42</h3><p class='math'>42 = 252 − 2 × 105</p><p>Substitute that strip into the previous line.</p>"},
      {at:9.0, cls:"formula", html:"<h3>Bézout’s identity</h3><p class='math'>21 = 105 − 2 × (252 − 2 × 105)</p><p class='math'>252 × (−2) + 105 × 5 = 21</p>"},
      {at:13.6, cls:"example", html:"<h3>The quotients as a continued fraction</h3><p>The three quotients 2, 2, 2 give <span class='math'>252/105 = [2; 2, 2]</span>. Every integer combination of 252 and 105 is a multiple of 21.</p>"}
    ]},
  {id:"dio", short:"Equations", group:"Euclid", dur:14, title:"Linear Diophantine Equations",
    beats:[
      {at:0, html:"<h3>When integer solutions exist</h3><p><span class='math'>ax + by = c</span> has integer solutions exactly when <span class='math'>gcd(a, b)</span> divides <span class='math'>c</span>.</p>"},
      {at:4.4, cls:"formula", html:"<h3>A solvable line</h3><p class='math'>252x + 105y = 63</p><p>Because 21 divides 63, one solution is <span class='math'>x = −1</span>, <span class='math'>y = 3</span>, and every solution is <span class='math'>x = −1 + 5t</span>, <span class='math'>y = 3 − 12t</span>.</p>"},
      {at:9.2, cls:"example", html:"<h3>A blocked line</h3><p class='math'>252x + 105y = 10</p><p>has no integer solution, because 21 does not divide 10. Slide <span class='math'>t</span> in the sandbox to walk the lattice of the solvable equation.</p>"}
    ]}
];

const FA_SHORT = ["عامل‌ها","غربال","ب‌م‌م","چگالی","کاشی","بزو","معادله"];
const FA_TITLE = ["تجزیهٔ یکتا","غربال اراتستن","ب‌م‌م و ک‌م‌م از نماها","کم‌شدن اعداد اول","کاشی‌کاری مربعی","الگوریتم گسترش‌یافتهٔ اقلیدس","معادله‌های خطی دیوفانتی"];
const FA_BEATS = [
  [
    "<h3>یک عدد کارگاهی</h3><p>قطعهٔ چرخ‌دنده با نشان "+M("360")+" را می‌توان به چند شکل شکست، اما هر شکست کامل به همان عددهای اول می‌رسد.</p><ul class='calc'><li>"+M("360 = 2³ × 3² × 5")+"</li><li>"+M("252 = 2² × 3² × 7")+"</li></ul>",
    "<h3>دو درخت، یک توده</h3><p>"+M("360 = 24 × 15")+" یا "+M("360 = 8 × 45")+". هر دو درخت به سه ۲، دو ۳ و یک ۵ فرو می‌ریزند.</p>",
    "<h3>تجزیهٔ یکتا</h3><p>هر عدد صحیح بزرگ‌تر از ۱، صرف‌نظر از ترتیب، دقیقاً به یک شکل حاصل‌ضرب عددهای اول است. آن توده اثر انگشت عدد است.</p>",
    "<h3>ضرب جهت آسان است</h3><p>"+M("313 × 353 = 110,489")+". بازپس‌گیری آن عددهای اول از حاصل‌ضرب جستجوی سخت‌تری است که RSA بعداً به آن تکیه می‌کند. همچنین "+M("1")+" نه اول است و نه مرکب.</p>"
  ],
  [
    "<h3>سینی از ۱ تا ۱۰۰</h3><p>"+M("1")+" را کنار بگذارید: اول نیست. "+M("2")+" را نگه دارید، سپس هر مضرب بعدی ۲ را از "+M("4 = 2²")+" کم‌رنگ کنید.</p>",
    "<h3>سپس ۳، ۵ و ۷</h3><p>بازماندگان بعدی از مربع خود خط می‌خورند: "+M("9")+"، "+M("25")+" و "+M("49")+".</p>",
    "<h3>پس از ۷ بایستید</h3><p>غربال تا ۱۰۰ پس از ۷ می‌ایستد چون "+M("11² = 121")+" از سینی گذشته است. تقسیم آزمایشی یک عدد فقط به عددهای اول تا جذرش نیاز دارد.</p>",
    "<h3>بیست‌وپنج عدد اول می‌ماند</h3><p>سینی "+M("π(100) = 25")+" عدد اول نگه می‌دارد. در آزمایشگاه روی هر خانه بزنید تا جفت‌عامل‌هایش را ببینید.</p>"
  ],
  [
    "<h3>نماها را بخوانید</h3><p>هر دو اثر انگشت را کنار هم بنویسید. برای ب‌م‌م نمای کوچک‌تر و برای ک‌م‌م نمای بزرگ‌ترِ عامل‌های مشترک را برمی‌دارید.</p>",
    "<h3>ب‌م‌م کمینه‌ها را می‌گیرد</h3>"+MP("gcd(360, 252) = 2² × 3² = 36")+"<p>۵ و ۷ مشترک نیستند، پس وارد ب‌م‌م نمی‌شوند.</p>",
    "<h3>ک‌م‌م بیشینه‌ها را می‌گیرد</h3>"+MP("lcm(360, 252) = 2³ × 3² × 5 × 7 = 2520")+"<p>شمار مقسوم‌علیه‌های ۳۶۰ برابر "+M("(3+1)(2+1)(1+1) = 24")+" است.</p>"
  ],
  [
    "<h3>بازماندگان به‌صورت چگالی</h3><p>ببینید تا هر نشانه چند عدد اول آمده است. پلکان هنوز بالا می‌رود، اما پله‌ها از هم دورتر می‌شوند.</p>",
    "<h3>یک مقایسهٔ نخست</h3>"+MP("π(100) = 25")+"<p>برآورد تقریبی "+M("100 / ln(100) ≈ 21.7")+" همین حالا در همان همسایگی است.</p>",
    "<h3>یک میلیون قطعه</h3>"+MP("π(1,000,000) = 78,498")+"<p>در مقایسه با "+M("1,000,000 / ln(1,000,000) ≈ 72,382")+". عددهای اول کم‌پشت می‌شوند، اما تمام نمی‌شوند.</p>"
  ],
  [
    "<h3>تختهٔ ۲۵۲ × ۱۰۵</h3><p>ساعت‌ساز تخته را با بزرگ‌ترین مربع‌های ممکن پر می‌کند. دو مربع ۱۰۵ جا می‌شود و نواری به پهنای ۴۲ می‌ماند.</p>",
    "<h3>نوار باقی را کاشی کنید</h3><p>نوار "+M("105 × 42")+" است. دو مربع ۴۲ جا می‌شود و نواری به پهنای ۲۱ می‌ماند.</p>"+MP("252 = 2 × 105 + 42"),
    "<h3>آخرین مربع دقیقاً پر می‌کند</h3>"+MP("105 = 2 × 42 + 21")+MP("42 = 2 × 21 + 0")+"<p>مربع پایانی ضلع ۲۱ دارد و نوار آخر را بی‌باقی پر می‌کند.</p>",
    "<h3>آن ضلع همان ب‌م‌م است</h3><p>آخرین باقی ناصفر "+M("gcd(252, 105) = 21")+" است. صفر پایانی فقط می‌گوید کاشی‌کاری تمام شده است.</p>"
  ],
  [
    "<h3>تقسیم‌ها را از عقب بخوانید</h3><p>هر باقی را می‌توان از خط بالایش بازنویسی کرد. از "+M("21 = 105 − 2 × 42")+" آغاز کنید.</p>",
    "<h3>۴۲ را عوض کنید</h3>"+MP("42 = 252 − 2 × 105")+"<p>آن نوار را در خط قبلی جایگزین کنید.</p>",
    "<h3>اتحاد بزو</h3>"+MP("21 = 105 − 2 × (252 − 2 × 105)")+MP("252 × (−2) + 105 × 5 = 21"),
    "<h3>خارج‌قسمت‌ها به‌صورت کسر مسلسل</h3><p>سه خارج‌قسمت ۲، ۲، ۲ می‌دهند "+M("252/105 = [2; 2, 2]")+". هر ترکیب صحیح ۲۵۲ و ۱۰۵ مضربی از ۲۱ است.</p>"
  ],
  [
    "<h3>کی جواب صحیح هست</h3><p>"+M("ax + by = c")+" دقیقاً وقتی جواب صحیح دارد که "+M("gcd(a, b)")+" عدد "+M("c")+" را بشمارد.</p>",
    "<h3>یک خط حل‌شدنی</h3>"+MP("252x + 105y = 63")+"<p>چون ۲۱ عدد ۶۳ را می‌شمارد، یک جواب "+M("x = −1")+" و "+M("y = 3")+" است و همهٔ جواب‌ها "+M("x = −1 + 5t")+" و "+M("y = 3 − 12t")+" هستند.</p>",
    "<h3>یک خط بسته‌شده</h3>"+MP("252x + 105y = 10")+"<p>جواب صحیح ندارد، چون ۲۱ عدد ۱۰ را نمی‌شمارد. در آزمایشگاه "+M("t")+" را جابه‌جا کنید تا روی شبکهٔ معادلهٔ حل‌شدنی راه بروید.</p>"
  ]
];

function beat(t, scene){
  const s = scenes[scene];
  let i = 0;
  for(let k=0;k<s.beats.length;k++) if(t >= s.beats[k].at) i = k;
  return i;
}

function drawFactor(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 0);
  D.text(c, api.T("Clockmaker’s gear 360", "چرخ‌دندهٔ ۳۶۰ ساعت‌ساز"), 48, 48, {size:22, weight:"800", color:"#123056"});
  const collapse = D.progress(t, 8.2, 12.4);
  function tree(x, y, left, right, leaves, show){
    D.card(c, x, y, 150, 54, 12, "#fff", "#1d4e89");
    D.text(c, D.N(360), x+75, y+36, {size:24, weight:"800", align:"center", color:"#123056"});
    if(!show) return;
    D.arrow(c, x+40, y+54, x-10, y+110, "#1d4e89");
    D.arrow(c, x+110, y+54, x+160, y+110, "#1d4e89");
    D.card(c, x-50, y+110, 90, 44, 10, "#fff9ee", "#f0b429");
    D.card(c, x+120, y+110, 90, 44, 10, "#fff9ee", "#f0b429");
    D.text(c, D.N(left), x-5, y+140, {size:20, weight:"800", align:"center"});
    D.text(c, D.N(right), x+165, y+140, {size:20, weight:"800", align:"center"});
    leaves.forEach((lab, i)=>{
      const lx = x - 70 + i*58;
      D.card(c, lx, y+190, 50, 40, 10, "#eaf3fb", "#1d4e89");
      D.text(c, lab, lx+25, y+216, {size:16, weight:"800", align:"center", color:"#123056"});
    });
  }
  if(state.factorMode === "trial"){
    D.card(c, 60, 90, 1080, 540, 18, "#fffdf8", "#e4dccb");
    D.text(c, "110,489 = 313 × 353", 90, 150, {size:28, weight:"800", color:"#123056"});
    D.text(c, api.T("Trial division only needs primes up to √110,489 ≈ 332.", "تقسیم آزمایشی فقط به عددهای اول تا √۱۱۰٬۴۸۹ ≈ ۳۳۲ نیاز دارد."), 90, 200, {size:20, weight:"700"});
    const primes = MathNT.primesUpTo(332).slice(0, 18);
    primes.forEach((p,i)=>{
      const x = 90 + (i%9)*115, y = 250 + Math.floor(i/9)*90;
      const hit = 110489 % p === 0;
      D.card(c, x, y, 100, 70, 12, hit ? "#f5b82e" : "#fff", hit ? "#b8860b" : "#e4dccb");
      D.text(c, D.N(p), x+50, y+44, {size:22, weight:"800", align:"center"});
    });
    D.formulaBar(c, 90, 470, 700, ["313 × 353 = 110,489", api.T("313 and 353 are both prime", "۳۱۳ و ۳۵۳ هر دو اول‌اند")]);
    return;
  }
  tree(180, 90, 24, 15, ["2","2","2","3","3","5"], t>2.4 || b>=1);
  tree(720, 90, 8, 45, ["2","2","2","3","3","5"], t>3.6 || b>=1);
  if(b>=2 || collapse>0){
    const y = 430;
    D.card(c, 80, y, 1040, 230, 18, "#fffdf8", "#e4dccb");
    D.text(c, api.T("Same prime pile", "همان تودهٔ اول"), 110, y+40, {size:20, weight:"800", color:"#123056"});
    D.pile(c, 140, y+100, ["2","2","2","3","3","5"], "#1d4e89");
    D.formulaBar(c, 520, y+50, 560, ["360 = 2³ × 3² × 5", "1 is neither prime nor composite"]);
  } else {
    D.formulaBar(c, 80, 560, 700, ["360 = 2³ × 3² × 5", "252 = 2² × 3² × 7"]);
  }
}

function sieveState(limit, t, sceneBeat){
  const marked = {};
  marked[1] = "one";
  const cap = sceneBeat <= 0 ? 2 : sceneBeat === 1 ? 7 : Math.floor(Math.sqrt(limit));
  MathNT.primesUpTo(Math.max(2, cap)).forEach(function(p){
    if(p > cap) return;
    for(let m = p*p; m<=limit; m+=p) marked[m] = marked[m] || "comp";
  });
  return marked;
}

function drawSieve(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 1);
  const limit = state.sieveLimit;
  const cols = limit > 100 ? 20 : 10;
  const cell = limit > 100 ? 28 : 48;
  const marked = sieveState(limit, t, b);
  D.text(c, api.T("Sieve tray", "سینی غربال") + "  1–" + D.N(limit), 48, 46, {size:22, weight:"800", color:"#123056"});
  D.drawGrid(c, {
    cols: cols, rows: Math.ceil(limit/cols), x: 36, y: 70, cell: cell, start: 1,
    paint: function(n){
      if(n>limit) return {fill:"transparent", stroke:"transparent", text:""};
      if(n===1) return {fill:"#efe7d8", color:"#8a5a00", text:D.N(1)};
      if(marked[n]==="comp") return {fill:"#f3eee4", color:"#b0a48e", text:D.N(n)};
      if(MathNT.isPrime(n) && (b>=2 || n<= (b===0?2:7))) return {fill:"#1d4e89", color:"#fff", text:D.N(n)};
      if(n===state.tap) return {fill:"#f5b82e", color:"#3a2a05", text:D.N(n)};
      return {fill:"#fffdf8", text:D.N(n)};
    }
  });
  const pairs = [];
  const tap = Math.min(state.tap, limit);
  for(let d=1; d*d<=tap; d++) if(tap%d===0) pairs.push(d + "×" + (tap/d));
  const infoX = limit > 100 ? 620 : 560;
  D.card(c, infoX, 80, 1200-infoX-40, 560, 18, "#fffdf8", "#e4dccb");
  D.formulaBar(c, infoX+24, 110, 1200-infoX-88, [
    "π(100) = 25",
    api.T("1 is set aside", "۱ کنار گذاشته می‌شود"),
    api.T("Stop after 7, because 11² = 121", "پس از ۷ بایستید، چون ۱۱² = ۱۲۱")
  ]);
  D.text(c, api.T("Factor pairs of ", "جفت‌عامل‌های ") + D.N(tap), infoX+24, 280, {size:20, weight:"800", color:"#123056"});
  D.text(c, pairs.join("   "), infoX+24, 320, {size:18, weight:"700"});
  D.text(c, MathNT.factorString(tap), infoX+24, 360, {size:20, weight:"800", color:"#1d4e89"});
}

function drawGcdLcm(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 2);
  D.text(c, api.T("Exponent table", "جدول نماها"), 48, 50, {size:22, weight:"800", color:"#123056"});
  const rows = [
    ["", "2", "3", "5", "7"],
    ["360", "3", "2", "1", "0"],
    ["252", "2", "2", "0", "1"],
    ["gcd", "2", "2", "0", "0"],
    ["lcm", "3", "2", "1", "1"]
  ];
  rows.forEach((row, r)=>{
    row.forEach((cell, k)=>{
      const x = 80 + k*140, y = 90 + r*70;
      const hot = (r===3 && b>=1) || (r===4 && b>=2);
      D.card(c, x, y, 124, 56, 12, r===0||k===0 ? "#123056" : hot ? "#f5b82e" : "#fff", "#e4dccb");
      D.text(c, cell, x+62, y+36, {size:22, weight:"800", align:"center", color: r===0||k===0 ? "#fff" : "#123056"});
    });
  });
  const lines = ["360 = 2³ × 3² × 5", "252 = 2² × 3² × 7"];
  if(b>=1) lines.push("gcd = 2² × 3² = 36");
  if(b>=2) lines.push("lcm = 2³ × 3² × 5 × 7 = 2520", "τ(360) = 24");
  D.formulaBar(c, 80, 470, 900, lines);
}

function drawDensity(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 3);
  D.text(c, api.T("Prime counting staircase", "پلکان شمارش عددهای اول"), 48, 48, {size:22, weight:"800", color:"#123056"});
  const primes = MathNT.primesUpTo(100);
  D.card(c, 60, 80, 700, 420, 16, "#fff", "#e4dccb");
  c.save();
  c.strokeStyle = "#1d4e89"; c.lineWidth = 3; c.beginPath();
  let count = 0;
  for(let n=1;n<=100;n++){
    if(MathNT.isPrime(n)) count++;
    const x = 90 + n*6.2, y = 460 - count*14;
    if(n===1) c.moveTo(x,y); else c.lineTo(x,y);
  }
  c.stroke(); c.restore();
  D.text(c, "n", 700, 490, {size:16, weight:"800"});
  D.text(c, "π(n)", 70, 110, {size:16, weight:"800"});
  const lines = ["π(100) = 25"];
  if(b>=1) lines.push("100 / ln(100) ≈ 21.7");
  if(b>=2) lines.push("π(1,000,000) = 78,498", "1,000,000 / ln(1,000,000) ≈ 72,382");
  D.formulaBar(c, 790, 90, 360, lines);
  D.card(c, 790, 280, 360, 220, 16, "#fff9ee", "#f0b429");
  D.text(c, api.T("25 primes survive on the tray.", "۲۵ عدد اول روی سینی می‌مانند."), 810, 330, {size:18, weight:"800"});
  D.text(c, primes.slice(0,10).map(D.N).join("  "), 810, 380, {size:16, weight:"700"});
  D.text(c, primes.slice(10,20).map(D.N).join("  "), 810, 410, {size:16, weight:"700"});
  D.text(c, primes.slice(20).map(D.N).join("  "), 810, 440, {size:16, weight:"700"});
}

function drawTiles(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 4);
  let w = state.panelW, h = state.panelH;
  if(h>w){ const tmp=w; w=h; h=tmp; }
  const layers = MathNT.squareTiles(w, h);
  const show = Math.min(layers.length, b+1);
  D.text(c, api.T("Tiling ", "کاشی‌کاری ") + D.N(w) + " × " + D.N(h), 48, 46, {size:22, weight:"800", color:"#123056"});
  const scale = Math.min(520 / w, 420 / h);
  const ox = 70, oy = 90;
  D.card(c, ox-10, oy-10, w*scale+20, h*scale+20, 12, "#f4efe6", "#c9b89a");
  let x=0, y=0, rw=w, rh=h;
  const colors = ["#1d4e89","#2b6cb0","#0e8a86","#d06a1c","#6a3fa0"];
  for(let i=0;i<show;i++){
    const layer = layers[i];
    for(let k=0;k<layer.count;k++){
      const sx = ox + (rw>=rh ? (x + k*rh)*scale : x*scale);
      const sy = oy + (rw>=rh ? y*scale : (y + k*rw)*scale);
      const side = layer.side * scale;
      D.rr(c, sx+2, sy+2, side-4, side-4, 6);
      c.fillStyle = colors[i % colors.length]; c.globalAlpha = 0.88; c.fill(); c.globalAlpha = 1;
      D.text(c, D.N(layer.side), sx+side/2, sy+side/2+6, {size: Math.max(12, side*0.22), weight:"800", align:"center", color:"#fff"});
    }
    if(rw>=rh){ x += layer.count*rh; rw = layer.remain; }
    else { y += layer.count*rw; rh = layer.remain; }
    if(rw>0 && rh>0){
      D.rr(c, ox + x*scale + 2, oy + y*scale + 2, rw*scale - 4, rh*scale - 4, 6);
      c.fillStyle = "rgba(245,184,46,.28)"; c.fill();
    }
  }
  const g = MathNT.gcd(w,h);
  const lines = layers.slice(0, show).map(L => L.w + " = " + L.count + " × " + L.h + " + " + L.remain);
  if(b>=3) lines.push("gcd(" + w + ", " + h + ") = " + g);
  D.formulaBar(c, 680, 90, 470, lines.length ? lines : [w + " × " + h]);
}

function drawBezout(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 5);
  D.text(c, api.T("Back-substitution", "جایگذاری بازگشتی"), 48, 48, {size:22, weight:"800", color:"#123056"});
  const lines = [
    "252 = 2 × 105 + 42",
    "105 = 2 × 42 + 21",
    "42 = 2 × 21 + 0"
  ];
  lines.forEach((line,i)=>{
    D.card(c, 70, 90+i*80, 520, 64, 14, i===Math.min(b,2) ? "#fff9ee" : "#fff", "#e4dccb");
    D.text(c, line, 96, 132+i*80, {size:24, weight:"800", color:"#123056"});
  });
  const right = [];
  if(b>=0) right.push("21 = 105 − 2 × 42");
  if(b>=1) right.push("42 = 252 − 2 × 105");
  if(b>=2) right.push("21 = 105 − 2 × (252 − 2 × 105)", "252 × (−2) + 105 × 5 = 21");
  if(b>=3) right.push("252/105 = [2; 2, 2]");
  D.formulaBar(c, 630, 90, 520, right);
}

function drawDio(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 6);
  D.text(c, api.T("Lattice line of solutions", "خط شبکه‌ای جواب‌ها"), 48, 48, {size:22, weight:"800", color:"#123056"});
  D.card(c, 60, 80, 700, 560, 16, "#fff", "#e4dccb");
  const ox=120, oy=560, sc=28;
  c.strokeStyle="#d9e6f5";
  for(let i=-8;i<=12;i++){
    c.beginPath(); c.moveTo(ox+i*sc, 110); c.lineTo(ox+i*sc, 610); c.stroke();
    c.beginPath(); c.moveTo(90, oy-i*sc); c.lineTo(720, oy-i*sc); c.stroke();
  }
  c.strokeStyle="#1d4e89"; c.lineWidth=2;
  c.beginPath(); c.moveTo(ox-8*sc, oy); c.lineTo(ox+12*sc, oy); c.stroke();
  c.beginPath(); c.moveTo(ox, oy+6*sc); c.lineTo(ox, 110); c.stroke();
  for(let tt=-3; tt<=4; tt++){
    const x = -1 + 5*tt, y = 3 - 12*tt;
    const px = ox + x*sc, py = oy - y*sc;
    if(px<90||px>720||py<110||py>620) continue;
    c.beginPath(); c.arc(px, py, tt===state.dioT ? 10 : 6, 0, Math.PI*2);
    c.fillStyle = tt===state.dioT ? "#f5b82e" : "#1d4e89"; c.fill();
    D.text(c, "("+D.N(x)+","+D.N(y)+")", px+12, py-8, {size:13, weight:"800"});
  }
  const x = -1 + 5*state.dioT, y = 3 - 12*state.dioT;
  const lines = ["gcd(252, 105) = 21"];
  if(b>=1) lines.push("252x + 105y = 63", "x = " + x + ", y = " + y, "252×(" + x + ") + 105×(" + y + ") = 63");
  if(b>=2) lines.push("252x + 105y = 10  has no integer solution");
  D.formulaBar(c, 790, 90, 360, lines);
}

function draw(c, scene, t, api){
  if(scene===0) drawFactor(c,t,api);
  else if(scene===1) drawSieve(c,t,api);
  else if(scene===2) drawGcdLcm(c,t,api);
  else if(scene===3) drawDensity(c,t,api);
  else if(scene===4) drawTiles(c,t,api);
  else if(scene===5) drawBezout(c,t,api);
  else drawDio(c,t,api);
}

window.HesabanLesson.start({
  ui: uiCommon(7),
  scenes: scenes,
  faBeats: FA_BEATS,
  faShort: FA_SHORT,
  faTitle: FA_TITLE,
  lessons: {
    prev: {href:"../index.html", en:"Number theory", fa:"نظریه اعداد"},
    next: {href:"../congruences/index.html", en:"Next lesson", fa:"درس بعد"}
  },
  draw: draw,
  soundCues: function(i){
    return [{t:1.2, kind:"tick"}, {t:4.4, kind:"pluck", n:i+1}, {t:9.0, kind:"reveal"}, {t:13.4, kind:"chime"}];
  },
  renderParams: function(api){
    let html = "";
    if(api.sceneIndex<=3){
      html += api.slider("sieveLimit", api.T("Sieve limit","حد غربال"), 20, 200, 1, state.sieveLimit, api.N(state.sieveLimit));
      html += api.slider("tapN", api.T("Tap number","عدد انتخابی"), 1, state.sieveLimit, 1, Math.min(state.tap, state.sieveLimit), api.N(state.tap));
      html += '<div class="e-picks"><button type="button" data-mode="tree" aria-pressed="'+(state.factorMode==="tree"?"true":"false")+'">'+api.T("Factor 360","تجزیهٔ ۳۶۰")+'</button>';
      html += '<button type="button" data-mode="trial" aria-pressed="'+(state.factorMode==="trial"?"true":"false")+'">'+api.T("Trial 110,489","آزمایش ۱۱۰٬۴۸۹")+'</button></div>';
    } else {
      html += api.slider("panelW", api.T("Width","پهنا"), 6, 252, 1, state.panelW, api.N(state.panelW));
      html += api.slider("panelH", api.T("Height","ارتفاع"), 6, 252, 1, state.panelH, api.N(state.panelH));
      html += '<div class="e-picks"><button type="button" data-preset="252,105">252 × 105</button><button type="button" data-preset="48,18">48 × 18</button><button type="button" data-preset="21,21">21 × 21</button></div>';
      if(api.sceneIndex===6) html += api.slider("dioT", "t", -3, 4, 1, state.dioT, api.N(state.dioT));
    }
    return html;
  },
  bindParams: function(api){
    const sieve = document.getElementById("sieveLimit");
    if(sieve) sieve.addEventListener("input", ()=>{
      state.sieveLimit = Number(sieve.value);
      document.getElementById("sieveLimitOut").textContent = api.N(state.sieveLimit);
      api.pauseForParam(); api.draw();
    });
    const tap = document.getElementById("tapN");
    if(tap) tap.addEventListener("input", ()=>{
      state.tap = Number(tap.value);
      document.getElementById("tapNOut").textContent = api.N(state.tap);
      api.pauseForParam(); api.draw();
    });
    document.querySelectorAll("[data-mode]").forEach(btn=> btn.addEventListener("click", ()=>{
      state.factorMode = btn.dataset.mode; api.pauseForParam(); api.renderNotes(); api.draw();
    }));
    const pw = document.getElementById("panelW");
    const ph = document.getElementById("panelH");
    if(pw) pw.addEventListener("input", ()=>{ state.panelW = Number(pw.value); document.getElementById("panelWOut").textContent = api.N(state.panelW); api.pauseForParam(); api.draw(); });
    if(ph) ph.addEventListener("input", ()=>{ state.panelH = Number(ph.value); document.getElementById("panelHOut").textContent = api.N(state.panelH); api.pauseForParam(); api.draw(); });
    document.querySelectorAll("[data-preset]").forEach(btn=> btn.addEventListener("click", ()=>{
      const p = btn.dataset.preset.split(",").map(Number);
      state.panelW = p[0]; state.panelH = p[1]; api.pauseForParam(); api.renderNotes(); api.draw();
    }));
    const dio = document.getElementById("dioT");
    if(dio) dio.addEventListener("input", ()=>{
      state.dioT = Number(dio.value);
      document.getElementById("dioTOut").textContent = api.N(state.dioT);
      api.pauseForParam(); api.draw();
    });
  }
});
})();
