/* Canvas helpers for the number-theory workshop scenes. */
(function (global) {
  "use strict";

  const FA_FONT = "Vazirmatn, Vazir, IRANSans, 'Noto Sans Arabic', 'Geeza Pro', 'Segoe UI', Tahoma, sans-serif";
  const HAS_FA = /[\u0600-\u06FF]/;

  function lang() {
    return document.documentElement.lang === "fa" ? "fa" : "en";
  }
  function faNum(x) { return String(x).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function N(x) { return lang() === "fa" ? faNum(x) : String(x); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function progress(t, a, b) { return easeInOut((t - a) / Math.max(0.001, b - a)); }

  function rr(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }
  function card(c, x, y, w, h, r, fill, stroke) {
    c.save();
    c.shadowColor = "rgba(30,40,55,.10)"; c.shadowBlur = 16; c.shadowOffsetY = 6;
    rr(c, x, y, w, h, r); c.fillStyle = fill || "#fffdf8"; c.fill();
    c.shadowColor = "transparent";
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); }
    c.restore();
  }
  function text(c, str, x, y, opt) {
    opt = opt || {};
    str = String(str);
    c.save();
    const baseFont = opt.font || "Nunito, Segoe UI, sans-serif";
    c.font = (opt.weight || "700") + " " + (opt.size || 18) + "px " + (lang() === "fa" ? FA_FONT + ", " + baseFont : baseFont);
    if (c.direction !== undefined) c.direction = HAS_FA.test(str) ? "rtl" : "ltr";
    c.fillStyle = opt.color || "#1d2733";
    c.textAlign = opt.align || "left";
    c.textBaseline = opt.base || "alphabetic";
    c.fillText(str, x, y);
    c.restore();
  }
  function workshop(c, W, H) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#eaf3fb");
    g.addColorStop(1, "#f7f1e4");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(18,54,99,.04)";
    for (let x = 40; x < W; x += 80) c.fillRect(x, 0, 1, H);
  }
  function formulaBar(c, x, y, w, lines) {
    const h = 28 + lines.length * 26;
    card(c, x, y, w, h, 14, "#fffdf8", "#e4dccb");
    lines.forEach(function (line, i) {
      text(c, line, x + 16, y + 28 + i * 26, { size: 18, weight: "800", color: "#123056" });
    });
    return h;
  }
  function clockPoint(cx, cy, r, k, n) {
    const a = -Math.PI / 2 + (2 * Math.PI * k) / n;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }
  function drawClock(c, opt) {
    const n = opt.n, cx = opt.cx, cy = opt.cy, r = opt.r;
    const current = opt.current;
    const target = opt.target;
    const highlight = opt.highlight || [];
    c.save();
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2);
    c.strokeStyle = opt.ring || "#1d4e89"; c.lineWidth = 3; c.stroke();
    if (typeof current === "number") {
      const p = clockPoint(cx, cy, r * 0.62, current, n);
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(p.x, p.y);
      c.strokeStyle = "#5d6b7a"; c.lineWidth = 2.4; c.stroke();
      c.beginPath(); c.arc(cx, cy, 4, 0, Math.PI * 2); c.fillStyle = "#5d6b7a"; c.fill();
    }
    if (typeof target === "number") {
      const t = clockPoint(cx, cy, r, target, n);
      c.beginPath(); c.arc(t.x, t.y, Math.max(16, r * 0.22), 0, Math.PI * 2);
      c.strokeStyle = "#f5b82e"; c.lineWidth = 3; c.stroke();
    }
    const seatR = Math.max(11, Math.min(18, r * 0.18));
    for (let k = 0; k < n; k++) {
      const p = clockPoint(cx, cy, r, k, n);
      const on = k === current;
      const hi = highlight.indexOf(k) !== -1;
      c.beginPath(); c.arc(p.x, p.y, seatR, 0, Math.PI * 2);
      c.fillStyle = on ? "#1d4e89" : hi ? "#f5b82e" : "#fffdf8";
      c.fill();
      c.strokeStyle = on ? "#123056" : "#c9b89a"; c.lineWidth = 1.4; c.stroke();
      text(c, N(k), p.x, p.y + 5, { size: Math.max(11, seatR - 2), weight: "800", align: "center", color: on ? "#fff" : "#1d2733" });
    }
    if (opt.label) text(c, opt.label, cx, cy + r + 28, { size: 16, weight: "800", align: "center", color: "#123056" });
    c.restore();
  }
  function drawGrid(c, opt) {
    const cols = opt.cols, rows = opt.rows, x = opt.x, y = opt.y, cell = opt.cell;
    const paint = opt.paint;
    for (let i = 0; i < rows * cols; i++) {
      const n = (opt.start || 1) + i;
      const col = i % cols, row = Math.floor(i / cols);
      const px = x + col * cell, py = y + row * cell;
      const st = paint(n, i) || {};
      rr(c, px + 1, py + 1, cell - 2, cell - 2, 5);
      c.fillStyle = st.fill || "#fffdf8"; c.fill();
      c.strokeStyle = st.stroke || "#e4dccb"; c.lineWidth = st.lw || 1; c.stroke();
      if (st.label !== false) {
        text(c, st.text || N(n), px + cell / 2, py + cell / 2 + 4, {
          size: st.size || Math.max(10, cell * 0.38), weight: "800", align: "center",
          color: st.color || "#1d2733"
        });
      }
    }
  }
  function pile(c, x, y, items, color) {
    items.forEach(function (lab, i) {
      const px = x + (i % 6) * 46;
      const py = y + Math.floor(i / 6) * 46;
      c.beginPath(); c.arc(px, py, 18, 0, Math.PI * 2);
      c.fillStyle = color || "#1d4e89"; c.fill();
      text(c, lab, px, py + 5, { size: 14, weight: "800", align: "center", color: "#fff" });
    });
  }
  function arrow(c, x1, y1, x2, y2, color) {
    c.save();
    c.strokeStyle = color || "#1d4e89"; c.fillStyle = color || "#1d4e89"; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    c.beginPath();
    c.moveTo(x2, y2);
    c.lineTo(x2 - 10 * Math.cos(a - 0.4), y2 - 10 * Math.sin(a - 0.4));
    c.lineTo(x2 - 10 * Math.cos(a + 0.4), y2 - 10 * Math.sin(a + 0.4));
    c.closePath(); c.fill();
    c.restore();
  }

  global.NTDraw = {
    lang: lang, faNum: faNum, N: N, clamp: clamp, lerp: lerp,
    easeOut: easeOut, easeInOut: easeInOut, progress: progress,
    rr: rr, card: card, text: text, workshop: workshop, formulaBar: formulaBar,
    clockPoint: clockPoint, drawClock: drawClock, drawGrid: drawGrid, pile: pile, arrow: arrow
  };
})(window);
