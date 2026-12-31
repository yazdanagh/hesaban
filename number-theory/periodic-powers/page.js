(function(){
"use strict";
const MathNT = window.NTMath;
const D = window.NTDraw;
const W = 1200, H = 720;
const M = (s)=>"<span class='math' dir='ltr'>"+s+"</span>";
const MP = (s)=>"<p class='math' dir='ltr'>"+s+"</p>";

const state = {
  base: 3, exp: 13, mod: 17,
  primeLab: 11,
  n: 10, a: 3, tap: 9
};

function uiCommon(count){
  return {
    en: {
      docTitle:"Fermat & Euler — Hesaban",
      eyebrow:"Number theory · prime clocks and totients",
      h1:"Fermat & Euler",
      sub:"Shuffle a prime clock, square repeatedly, count coprime residues, and watch Euler’s cycle return to 1.",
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
      groups:{Fermat:"Fermat", Euler:"Euler"},
      sceneOf:(i)=>"Scene " + i + " of " + count,
      sceneTag:(i)=>"scene " + i + "/" + count
    },
    fa: {
      docTitle:"قضیه‌های فرما و اویلر — حسابان",
      eyebrow:"نظریه اعداد · ساعت‌های اول و تابع فی",
      h1:"قضیه‌های فرما و اویلر",
      sub:"ساعت اول را جابه‌جا کنید، پیاپی مربع کنید، مانده‌های اول نسبت به پیمانه را بشمارید، و بازگشت چرخهٔ اویلر به ۱ را ببینید.",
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
      groups:{Fermat:"فرما", Euler:"اویلر"},
      sceneOf:(i)=>"صحنهٔ " + D.faNum(i) + " از " + D.faNum(count),
      sceneTag:(i)=>"صحنهٔ " + D.faNum(i) + "/" + D.faNum(count)
    }
  };
}

const scenes = [
  {id:"fermat", short:"Fermat", group:"Fermat", dur:18, title:"Prime Clocks and Fermat’s Theorem",
    beats:[
      {at:0, html:"<h3>A prime clock with 11 seats</h3><p>On a prime clock, multiplying every nonzero seat by the same coprime step shuffles the seats and never collides.</p>"},
      {at:4.2, html:"<h3>Multiply by 2</h3><p>The seats <span class='math'>1 … 10</span> move to <span class='math'>2, 4, 6, 8, 10, 1, 3, 5, 7, 9</span>. Every nonzero seat is still occupied.</p>"},
      {at:9.0, cls:"formula", html:"<h3>Fermat’s little theorem</h3><p class='math'>2¹⁰ = 1024 = 93 × 11 + 1</p><p>so <span class='math'>2¹⁰ ≡ 1 (mod 11)</span>. In general <span class='math'>a^{p−1} ≡ 1 (mod p)</span> when the prime <span class='math'>p</span> does not divide <span class='math'>a</span>.</p>"},
      {at:13.6, cls:"example", html:"<h3>An inverse from a power</h3><p class='math'>2⁻¹ ≡ 2⁹ ≡ 6 (mod 11)</p><p>The broader form <span class='math'>a^p ≡ a (mod p)</span> holds for every integer <span class='math'>a</span>.</p>"}
    ]},
  {id:"square", short:"Squaring", group:"Fermat", dur:22, title:"Repeated Squaring",
    beats:[
      {at:0, html:"<h3>Write the exponent in binary</h3><p class='math'>13 = 8 + 4 + 1 = (1101)₂</p><p>Repeated squaring builds the needed powers by doubling, then multiplies only the powers marked by binary 1s.</p>"},
      {at:4.2, html:"<h3>Square up from 3</h3><p class='math'>3¹ ≡ 3, &nbsp; 3² ≡ 9, &nbsp; 3⁴ ≡ 13, &nbsp; 3⁸ ≡ 16 ≡ −1 (mod 17)</p>"},
      {at:8.8, html:"<h3>Keep the marked bits</h3><p>Binary 1101 keeps <span class='math'>3⁸</span>, <span class='math'>3⁴</span> and <span class='math'>3¹</span>, and skips <span class='math'>3²</span>.</p>"},
      {at:13.2, cls:"formula", html:"<h3>Combine</h3><p class='math'>3¹³ ≡ 3⁸ × 3⁴ × 3¹ ≡ 16 × 13 × 3 ≡ 12 (mod 17)</p>"},
      {at:17.6, cls:"example", html:"<h3>Count the multiplications</h3><p>For <span class='math'>3¹³</span>, repeated squaring uses 3 squarings and 2 combining multiplications, versus 12 naive multiplications. The sandbox compares the two counts live.</p>"}
    ]},
  {id:"prime", short:"Tests", group:"Fermat", dur:18, title:"Primality Tests and Carmichael Numbers",
    beats:[
      {at:0, html:"<h3>A Fermat test</h3><p>If <span class='math'>a^{n−1} ≢ 1 (mod n)</span> for some base coprime to <span class='math'>n</span>, then <span class='math'>n</span> is composite. Passing the test does not prove primality.</p>"},
      {at:4.4, html:"<h3>A true prime</h3><p>Modulo 11, every base not divisible by 11 returns to 1 after 10 steps. The clock passes.</p>"},
      {at:9.0, cls:"formula", html:"<h3>The composite 341</h3><p class='math'>341 = 11 × 31</p><p>Yet <span class='math'>2³⁴⁰ ≡ 1 (mod 341)</span>, while <span class='math'>3³⁴⁰ ≡ 56 (mod 341)</span>. Base 3 exposes the composite.</p>"},
      {at:13.6, cls:"example", html:"<h3>The Carmichael number 561</h3><p class='math'>561 = 3 × 11 × 17</p><p><span class='math'>a⁵⁶⁰ ≡ 1 (mod 561)</span> whenever <span class='math'>gcd(a, 561) = 1</span>. Bases that share a factor with 561, such as 3, still fail.</p>"}
    ]},
  {id:"totient", short:"φ(n)", group:"Euler", dur:18, title:"Counting Coprime Residues",
    beats:[
      {at:0, html:"<h3>A grid from 0 to n − 1</h3><p>Euler’s totient <span class='math'>φ(n)</span> counts the residues that share no prime factor with <span class='math'>n</span>.</p>"},
      {at:4.2, html:"<h3>Fade the shared factors</h3><p>On the 10-clock, fade 0, 2, 4, 5, 6 and 8. The survivors are 1, 3, 7 and 9.</p>"},
      {at:9.0, cls:"formula", html:"<h3>Four survivors</h3><p class='math'>φ(10) = 4</p><p>From the prime factors, <span class='math'>φ(36) = 36 × (1 − 1/2) × (1 − 1/3) = 12</span>.</p>"},
      {at:13.6, cls:"example", html:"<h3>Tap a cell</h3><p>The sandbox reports <span class='math'>gcd(k, n)</span> for the tapped residue. Fermat’s little theorem is the special case in which <span class='math'>n</span> is prime, so <span class='math'>φ(p) = p − 1</span>.</p>"}
    ]},
  {id:"mult", short:"Product", group:"Euler", dur:14, title:"Multiplicativity through CRT",
    beats:[
      {at:0, html:"<h3>A 3 by 5 board</h3><p>The Chinese Remainder Theorem rearranges 0–14 into a grid whose coordinates are residues modulo 3 and modulo 5.</p>"},
      {at:4.4, cls:"formula", html:"<h3>Coprime factors multiply</h3><p class='math'>φ(15) = φ(3) × φ(5) = 2 × 4 = 8</p><p>A residue is coprime to 15 exactly when it is coprime to both 3 and 5.</p>"},
      {at:9.2, cls:"example", html:"<h3>The hypothesis matters</h3><p class='math'>φ(24) = 8 ≠ φ(4) × φ(6) = 2 × 2 = 4</p><p>because 4 and 6 share the factor 2. Multiplicativity needs coprime factors.</p>"}
    ]},
  {id:"euler", short:"Theorem", group:"Euler", dur:18, title:"Euler’s Theorem and Its Proof",
    beats:[
      {at:0, html:"<h3>Permute the coprime residues</h3><p>If <span class='math'>gcd(a, n) = 1</span>, multiplication by <span class='math'>a</span> merely rearranges the <span class='math'>φ(n)</span> coprime residues.</p>"},
      {at:4.4, html:"<h3>Times 3 modulo 10</h3><p class='math'>{1, 3, 7, 9} × 3 (mod 10) → {3, 9, 1, 7}</p>"},
      {at:9.0, cls:"formula", html:"<h3>The two products match</h3><p>The product of the residues equals the product after multiplication, so <span class='math'>a^{φ(n)} ≡ 1 (mod n)</span>. Here <span class='math'>3⁴ ≡ 1 (mod 10)</span>.</p>"},
      {at:13.6, cls:"example", html:"<h3>The hypothesis can fail</h3><p class='math'>2⁴ ≡ 6 (mod 10)</p><p>because 2 shares the factor 2 with 10. Also, <span class='math'>φ(n)</span> is a guaranteed return interval, not always the smallest: <span class='math'>9² ≡ 1 (mod 10)</span>.</p>"}
    ]},
  {id:"cycles", short:"Cycles", group:"Euler", dur:14, title:"Cycles Beyond Cryptography",
    beats:[
      {at:0, html:"<h3>Last digits are a clock of 10</h3><p>The last digit of a power is the residue modulo 10. Successive powers of 3 end in 3, 9, 7, 1, and then repeat.</p>"},
      {at:4.4, cls:"formula", html:"<h3>Reduce a large exponent</h3><p class='math'>2026 = 4 × 506 + 2</p><p>so <span class='math'>3²⁰²⁶ ≡ 3² ≡ 9 (mod 10)</span>, because <span class='math'>φ(10) = 4</span> and 3 is coprime to 10.</p>"},
      {at:9.2, cls:"example", html:"<h3>The road into RSA</h3><p>RSA uses the classroom product <span class='math'>313 × 353 = 110,489</span> with <span class='math'>φ(n) = 312 × 352 = 109,824</span>. Euler’s theorem, completed by the Chinese Remainder Theorem, is why decryption returns the message. Continue to the RSA lesson.</p>"}
    ]}
];

const FA_SHORT = ["فرما","مربع","آزمون","φ(n)","ضرب","قضیه","چرخه"];
const FA_TITLE = ["ساعت‌های اول و قضیه فرما","مربع‌سازی پیاپی","آزمون اول بودن و عددهای کارمایکل","شمردن مانده‌های اول نسبت به n","ضرب‌پذیری از راه قضیه باقی چینی","قضیه اویلر و اثبات آن","چرخه‌ها فراتر از رمزنگاری"];
const FA_BEATS = [
  [
    "<h3>ساعت اول با ۱۱ جایگاه</h3><p>روی ساعت اول، ضرب همهٔ جایگاه‌های ناصفر در یک گام اول نسبت به پیمانه، جایگاه‌ها را جابه‌جا می‌کند و برخوردی پیش نمی‌آید.</p>",
    "<h3>ضرب در ۲</h3><p>جایگاه‌های "+M("1 … 10")+" به "+M("2, 4, 6, 8, 10, 1, 3, 5, 7, 9")+" می‌روند. هر جایگاه ناصفر هنوز اشغال است.</p>",
    "<h3>قضیه کوچک فرما</h3>"+MP("2¹⁰ = 1024 = 93 × 11 + 1")+"<p>پس "+M("2¹⁰ ≡ 1 (mod 11)")+". در حالت کلی "+M("a^{p−1} ≡ 1 (mod p)")+" وقتی عدد اول "+M("p")+" عدد "+M("a")+" را نشمارد.</p>",
    "<h3>وارون از یک توان</h3>"+MP("2⁻¹ ≡ 2⁹ ≡ 6 (mod 11)")+"<p>صورت کلی‌تر "+M("a^p ≡ a (mod p)")+" برای هر عدد صحیح "+M("a")+" برقرار است.</p>"
  ],
  [
    "<h3>نما را در مبنای دو بنویسید</h3>"+MP("13 = 8 + 4 + 1 = (1101)₂")+"<p>مربع‌سازی پیاپی توان‌های لازم را با دو برابر کردن می‌سازد و فقط توان‌هایی را ضرب می‌کند که بیت ۱ دارند.</p>",
    "<h3>از ۳ مربع کنید</h3>"+MP("3¹ ≡ 3,   3² ≡ 9,   3⁴ ≡ 13,   3⁸ ≡ 16 ≡ −1 (mod 17)"),
    "<h3>بیت‌های نشان‌دار را نگه دارید</h3><p>عدد دودویی ۱۱۰۱ توان‌های "+M("3⁸")+"، "+M("3⁴")+" و "+M("3¹")+" را نگه می‌دارد و "+M("3²")+" را رد می‌کند.</p>",
    "<h3>ترکیب کنید</h3>"+MP("3¹³ ≡ 3⁸ × 3⁴ × 3¹ ≡ 16 × 13 × 3 ≡ 12 (mod 17)"),
    "<h3>ضرب‌ها را بشمارید</h3><p>برای "+M("3¹³")+" مربع‌سازی پیاپی ۳ مربع و ۲ ضرب ترکیبی به کار می‌برد، در برابر ۱۲ ضرب ساده. آزمایشگاه این دو شمار را زنده مقایسه می‌کند.</p>"
  ],
  [
    "<h3>یک آزمون فرما</h3><p>اگر "+M("a^{n−1} ≢ 1 (mod n)")+" برای پایه‌ای اول نسبت به "+M("n")+"، آنگاه "+M("n")+" مرکب است. قبول شدن در آزمون اول بودن را ثابت نمی‌کند.</p>",
    "<h3>یک عدد اول واقعی</h3><p>به پیمانهٔ ۱۱، هر پایه که بر ۱۱ بخش‌پذیر نباشد پس از ۱۰ گام به ۱ برمی‌گردد. ساعت قبول می‌شود.</p>",
    "<h3>مرکب ۳۴۱</h3>"+MP("341 = 11 × 31")+"<p>با این حال "+M("2³⁴⁰ ≡ 1 (mod 341)")+"، در حالی که "+M("3³⁴⁰ ≡ 56 (mod 341)")+". پایهٔ ۳ مرکب بودن را آشکار می‌کند.</p>",
    "<h3>عدد کارمایکل ۵۶۱</h3>"+MP("561 = 3 × 11 × 17")+"<p>"+M("a⁵⁶⁰ ≡ 1 (mod 561)")+" هرگاه "+M("gcd(a, 561) = 1")+". پایه‌هایی که با ۵۶۱ عامل مشترک دارند، مثل ۳، هنوز رد می‌شوند.</p>"
  ],
  [
    "<h3>شبکه‌ای از ۰ تا n − ۱</h3><p>تابع فی اویلر "+M("φ(n)")+" مانده‌هایی را می‌شمارد که با "+M("n")+" عامل اول مشترک ندارند.</p>",
    "<h3>عامل‌های مشترک را کم‌رنگ کنید</h3><p>روی ساعت ۱۰، ۰، ۲، ۴، ۵، ۶ و ۸ را کم‌رنگ کنید. بازماندگان ۱، ۳، ۷ و ۹ هستند.</p>",
    "<h3>چهار بازمانده</h3>"+MP("φ(10) = 4")+"<p>از عامل‌های اول، "+M("φ(36) = 36 × (1 − 1/2) × (1 − 1/3) = 12")+".</p>",
    "<h3>روی یک خانه بزنید</h3><p>آزمایشگاه "+M("gcd(k, n)")+" را برای ماندهٔ انتخاب‌شده گزارش می‌کند. قضیه کوچک فرما حالت خاصی است که "+M("n")+" اول باشد، پس "+M("φ(p) = p − 1")+".</p>"
  ],
  [
    "<h3>تختهٔ ۳ در ۵</h3><p>قضیه باقی‌مانده چینی عددهای ۰ تا ۱۴ را در شبکه‌ای می‌چیند که مختصاتش باقی‌مانده به پیمانهٔ ۳ و ۵ است.</p>",
    "<h3>عامل‌های اول نسبت به هم ضرب می‌شوند</h3>"+MP("φ(15) = φ(3) × φ(5) = 2 × 4 = 8")+"<p>یک مانده دقیقاً وقتی نسبت به ۱۵ اول است که نسبت به ۳ و ۵ هر دو اول باشد.</p>",
    "<h3>فرض مهم است</h3>"+MP("φ(24) = 8 ≠ φ(4) × φ(6) = 2 × 2 = 4")+"<p>چون ۴ و ۶ عامل ۲ را شریک‌اند. ضرب‌پذیری به عامل‌های اول نسبت به هم نیاز دارد.</p>"
  ],
  [
    "<h3>مانده‌های اول نسبت به n را جابه‌جا کنید</h3><p>اگر "+M("gcd(a, n) = 1")+"، ضرب در "+M("a")+" فقط "+M("φ(n)")+" ماندهٔ اول نسبت به n را بازمی‌چیند.</p>",
    "<h3>ضرب در ۳ به پیمانهٔ ۱۰</h3>"+MP("{1, 3, 7, 9} × 3 (mod 10) → {3, 9, 1, 7}"),
    "<h3>دو حاصل‌ضرب یکی می‌شوند</h3><p>حاصل‌ضرب مانده‌ها با حاصل‌ضرب پس از ضرب برابر است، پس "+M("a^{φ(n)} ≡ 1 (mod n)")+". اینجا "+M("3⁴ ≡ 1 (mod 10)")+".</p>",
    "<h3>فرض می‌تواند بشکند</h3>"+MP("2⁴ ≡ 6 (mod 10)")+"<p>چون ۲ با ۱۰ عامل ۲ را شریک است. همچنین "+M("φ(n)")+" یک دورهٔ بازگشت تضمینی است، نه همیشه کوچک‌ترین: "+M("9² ≡ 1 (mod 10)")+".</p>"
  ],
  [
    "<h3>رقم آخر ساعتی به پیمانهٔ ۱۰ است</h3><p>رقم آخر یک توان همان باقی به پیمانهٔ ۱۰ است. توان‌های پیاپی ۳ به ۳، ۹، ۷، ۱ ختم می‌شوند و سپس تکرار می‌گردند.</p>",
    "<h3>نمای بزرگ را کاهش دهید</h3>"+MP("2026 = 4 × 506 + 2")+"<p>پس "+M("3²⁰²⁶ ≡ 3² ≡ 9 (mod 10)")+"، چون "+M("φ(10) = 4")+" و ۳ نسبت به ۱۰ اول است.</p>",
    "<h3>راه ورود به RSA</h3><p>RSA حاصل‌ضرب کلاسی "+M("313 × 353 = 110,489")+" را با "+M("φ(n) = 312 × 352 = 109,824")+" به کار می‌برد. قضیه اویلر، کامل‌شده با قضیه باقی‌مانده چینی، دلیل بازگشت پیام در رمزگشایی است. به درس RSA بروید.</p>"
  ]
];

function beat(t, scene){
  const s = scenes[scene];
  let i = 0;
  for(let k=0;k<s.beats.length;k++) if(t >= s.beats[k].at) i = k;
  return i;
}

function drawFermat(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 0);
  const n = 11;
  D.drawClock(c, {n:n, cx: 320, cy: 360, r: 180, current: b>=1 ? 2 : 1, highlight: b>=1 ? [2,4,6,8,10,1,3,5,7,9] : [], label: api.T("×2 on the 11-clock", "ضرب در ۲ روی ساعت ۱۱")});
  const seats = [];
  for(let k=1;k<n;k++) seats.push(k + "→" + MathNT.mod(2*k, n));
  D.card(c, 620, 90, 520, 280, 16, "#fff", "#e4dccb");
  D.text(c, seats.slice(0,5).join("   "), 650, 150, {size:20, weight:"800"});
  D.text(c, seats.slice(5).join("   "), 650, 200, {size:20, weight:"800"});
  const lines = ["2¹⁰ = 1024 = 93 × 11 + 1", "2¹⁰ ≡ 1 (mod 11)"];
  if(b>=3) lines.push("2⁻¹ ≡ 2⁹ ≡ 6 (mod 11)");
  D.formulaBar(c, 620, 400, 520, lines);
}

function naiveMuls(exp){ return Math.max(0, exp-1); }
function squareMuls(exp){
  const bits = MathNT.binaryBits(exp);
  const squares = Math.max(0, bits.length-1);
  const combines = bits.filter(Boolean).length - 1;
  return {squares: squares, combines: Math.max(0, combines), total: squares + Math.max(0, combines)};
}

function drawSquare(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 1);
  const base = state.base, exp = state.exp, modn = state.mod;
  const chain = MathNT.squareChain(base, exp, modn);
  D.text(c, api.T("Repeated squaring", "مربع‌سازی پیاپی"), 48, 46, {size:22, weight:"800", color:"#123056"});
  D.formulaBar(c, 60, 70, 500, [exp + " = (" + chain.bits.join("") + ")₂"]);
  chain.rows.forEach((row,i)=>{
    const y = 180 + i*70;
    const keep = row.bit===1;
    D.card(c, 60, y, 520, 58, 12, keep && b>=2 ? "#fff9ee" : "#fff", keep ? "#f0b429" : "#e4dccb");
    const tag = b>=2 ? (keep ? "   keep" : "   skip") : "";
    D.text(c, base + "^" + row.exp + " ≡ " + row.val + " (mod " + modn + ")" + tag, 84, y+38, {size:20, weight:"800", color:"#123056"});
  });
  const sm = squareMuls(exp);
  const lines = [exp + " = (" + chain.bits.join("") + ")₂"];
  if(b>=3) lines.push(base + "^" + exp + " ≡ " + chain.result + " (mod " + modn + ")");
  if(b>=3 && base===3 && exp===13 && modn===17) lines.push("3¹³ ≡ 16 × 13 × 3 ≡ 12 (mod 17)");
  if(b>=4) lines.push("square+combine = " + sm.total, "naive multiplications = " + naiveMuls(exp));
  D.formulaBar(c, 640, 180, 500, lines);
}

function drawPrime(c, t, api){
  D.workshop(c, W, H);
  const n = state.primeLab;
  const tests = [
    {n:11, rows:[["2", MathNT.modPow(2,10,11)], ["3", MathNT.modPow(3,10,11)]]},
    {n:341, rows:[["2", MathNT.modPow(2,340,341)], ["3", MathNT.modPow(3,340,341)]]},
    {n:561, rows:[["2", MathNT.modPow(2,560,561)], ["3", MathNT.modPow(3,560,561)], ["5", MathNT.modPow(5,560,561)]]}
  ];
  const pick = tests.find(x=>x.n===n) || tests[0];
  D.text(c, api.T("Fermat laboratory for n = ", "آزمایشگاه فرما برای n = ") + D.N(pick.n), 48, 48, {size:22, weight:"800", color:"#123056"});
  pick.rows.forEach((row,i)=>{
    const pass = row[1]===1;
    D.card(c, 80, 100+i*120, 700, 100, 16, pass ? "#e7f6ee" : "#fdecec", pass ? "#1f9d55" : "#d64545");
    D.text(c, row[0] + "^" + (pick.n-1) + " ≡ " + row[1] + " (mod " + pick.n + ")", 110, 160+i*120, {size:24, weight:"800", color:"#123056"});
  });
  const lines = [];
  if(pick.n===11) lines.push("11 is prime", "a^{10} ≡ 1 (mod 11) for gcd(a,11)=1");
  if(pick.n===341) lines.push("341 = 11 × 31", "2^340 ≡ 1 (mod 341)", "3^340 ≡ 56 (mod 341)");
  if(pick.n===561) lines.push("561 = 3 × 11 × 17", "Carmichael: coprime bases pass", "base 3 shares a factor and fails");
  D.formulaBar(c, 820, 120, 330, lines);
}

function drawTotient(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 3);
  const n = state.n;
  const cols = Math.ceil(Math.sqrt(n));
  const cell = Math.min(52, Math.floor(520/cols));
  D.drawGrid(c, {
    cols: cols, rows: Math.ceil(n/cols), x: 60, y: 80, cell: cell, start: 0,
    paint: function(k){
      if(k>=n) return {fill:"transparent", stroke:"transparent", text:""};
      const cop = MathNT.gcd(k,n)===1;
      if(k===state.tap) return {fill:"#f5b82e", text:D.N(k)};
      if(b>=1 && !cop) return {fill:"#efe7d8", color:"#b0a48e", text:D.N(k)};
      if(cop) return {fill:"#1d4e89", color:"#fff", text:D.N(k)};
      return {text:D.N(k)};
    }
  });
  const lines = ["φ(" + n + ") = " + MathNT.phi(n), "gcd(" + state.tap + ", " + n + ") = " + MathNT.gcd(state.tap, n)];
  if(n===10) lines.push("survivors: 1, 3, 7, 9");
  lines.push("φ(36) = 36 × (1 − 1/2) × (1 − 1/3) = 12");
  D.formulaBar(c, 680, 100, 460, lines);
}

function drawMult(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 4);
  D.text(c, api.T("CRT board for 15", "تختهٔ باقی چینی برای ۱۵"), 48, 46, {size:22, weight:"800", color:"#123056"});
  for(let r=0;r<3;r++){
    for(let col=0; col<5; col++){
      let val = 0;
      for(let k=0;k<15;k++) if(k%3===r && k%5===col) val = k;
      const cop = MathNT.gcd(val,15)===1;
      const x = 80 + col*110, y = 90 + r*110;
      D.card(c, x, y, 96, 96, 14, cop && b>=1 ? "#1d4e89" : "#fff", "#e4dccb");
      D.text(c, D.N(val), x+48, y+58, {size:26, weight:"800", align:"center", color: cop && b>=1 ? "#fff" : "#123056"});
    }
  }
  const lines = ["φ(15) = φ(3) × φ(5) = 2 × 4 = 8"];
  if(b>=2) lines.push("φ(24) = 8 ≠ φ(4) × φ(6) = 4");
  D.formulaBar(c, 680, 140, 460, lines);
}

function drawEuler(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 5);
  const n = 10, a = state.a;
  const cop = [];
  for(let k=0;k<n;k++) if(MathNT.gcd(k,n)===1) cop.push(k);
  cop.forEach((k,i)=>{
    const x = 80 + i*140;
    D.card(c, x, 120, 110, 70, 14, "#1d4e89", "#123056");
    D.text(c, D.N(k), x+55, 166, {size:26, weight:"800", align:"center", color:"#fff"});
    if(b>=1){
      D.arrow(c, x+55, 200, x+55, 250, "#d06a1c");
      D.card(c, x, 260, 110, 70, 14, "#f5b82e", "#b8860b");
      D.text(c, D.N(MathNT.mod(k*a, n)), x+55, 306, {size:26, weight:"800", align:"center", color:"#3a2a05"});
    }
  });
  const lines = ["φ(10) = 4"];
  if(b>=1) lines.push("{1,3,7,9} × " + a + " (mod 10)");
  if(b>=2) lines.push(a + "^4 ≡ " + MathNT.modPow(a,4,10) + " (mod 10)");
  if(b>=3) lines.push("2^4 ≡ 6 (mod 10)", "9^2 ≡ 1 (mod 10)");
  D.formulaBar(c, 80, 400, 1040, lines);
}

function drawCycles(c, t, api){
  D.workshop(c, W, H);
  const b = beat(t, 6);
  const digits = [3,9,7,1];
  digits.forEach((d,i)=>{
    const x = 80 + i*160;
    D.card(c, x, 120, 130, 90, 16, i===1 && b>=1 ? "#f5b82e" : "#1d4e89", "#123056");
    D.text(c, "3^" + D.N(i+1), x+65, 156, {size:16, weight:"800", align:"center", color: i===1 && b>=1 ? "#3a2a05" : "#fff"});
    D.text(c, D.N(d), x+65, 190, {size:28, weight:"800", align:"center", color: i===1 && b>=1 ? "#3a2a05" : "#fff"});
  });
  const lines = ["last digits of powers of 3: 3, 9, 7, 1, …"];
  if(b>=1) lines.push("2026 = 4 × 506 + 2", "3^2026 ≡ 3² ≡ 9 (mod 10)");
  if(b>=2) lines.push("313 × 353 = 110,489", "φ(n) = 312 × 352 = 109,824", "e = 5,  d = 21,965");
  D.formulaBar(c, 80, 280, 1040, lines);
}

function draw(c, scene, t, api){
  if(scene===0) drawFermat(c,t,api);
  else if(scene===1) drawSquare(c,t,api);
  else if(scene===2) drawPrime(c,t,api);
  else if(scene===3) drawTotient(c,t,api);
  else if(scene===4) drawMult(c,t,api);
  else if(scene===5) drawEuler(c,t,api);
  else drawCycles(c,t,api);
}

window.HesabanLesson.start({
  ui: uiCommon(7),
  scenes: scenes,
  faBeats: FA_BEATS,
  faShort: FA_SHORT,
  faTitle: FA_TITLE,
  lessons: {
    prev: {href:"../congruences/index.html", en:"Previous lesson", fa:"درس قبل"},
    next: {href:"../../rsa/index.html", en:"Next lesson: RSA", fa:"درس بعد: RSA"}
  },
  draw: draw,
  soundCues: function(i){
    return [{t:1.2, kind:"tick"}, {t:4.4, kind:"pluck", n:i+3}, {t:9.0, kind:"reveal"}, {t:13.6, kind:"chime"}];
  },
  renderParams: function(api){
    let html = "";
    if(api.sceneIndex===1){
      html += api.slider("base", api.T("Base","پایه"), 2, 16, 1, state.base, api.N(state.base));
      html += api.slider("exp", api.T("Exponent","نما"), 1, 32, 1, state.exp, api.N(state.exp));
      html += api.slider("mod", api.T("Modulus","پیمانه"), 5, 40, 1, state.mod, api.N(state.mod));
    } else if(api.sceneIndex===2){
      html += '<div class="e-picks"><button type="button" data-lab="11" aria-pressed="'+(state.primeLab===11?"true":"false")+'">11</button><button type="button" data-lab="341" aria-pressed="'+(state.primeLab===341?"true":"false")+'">341</button><button type="button" data-lab="561" aria-pressed="'+(state.primeLab===561?"true":"false")+'">561</button></div>';
    } else if(api.sceneIndex>=3){
      html += api.slider("nn", api.T("Modulus","پیمانه"), 2, 60, 1, state.n, api.N(state.n));
      html += api.slider("aa", api.T("Base","پایه"), 1, 20, 1, state.a, api.N(state.a));
      html += api.slider("tap", api.T("Cell","خانه"), 0, state.n-1, 1, Math.min(state.tap, state.n-1), api.N(Math.min(state.tap, state.n-1)));
    }
    return html;
  },
  bindParams: function(api){
    function bind(id, key){
      const el = document.getElementById(id);
      if(!el) return;
      el.addEventListener("input", ()=>{
        state[key] = Number(el.value);
        const o = document.getElementById(id+"Out");
        if(o) o.textContent = api.N(state[key]);
        api.pauseForParam(); api.draw();
      });
    }
    bind("base","base"); bind("exp","exp"); bind("mod","mod");
    bind("nn","n"); bind("aa","a"); bind("tap","tap");
    document.querySelectorAll("[data-lab]").forEach(btn=> btn.addEventListener("click", ()=>{
      state.primeLab = Number(btn.dataset.lab);
      api.pauseForParam(); api.renderNotes(); api.draw();
    }));
  }
});
})();
