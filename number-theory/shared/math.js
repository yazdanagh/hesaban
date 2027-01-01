/* Integer number-theory helpers for Hesaban Phase 1. */
(function (global) {
  "use strict";

  function gcd(a, b) {
    a = Math.abs(a | 0); b = Math.abs(b | 0);
    while (b) { const t = b; b = a % b; a = t; }
    return a;
  }
  function lcm(a, b) {
    a = Math.abs(a | 0); b = Math.abs(b | 0);
    if (!a || !b) return 0;
    return (a / gcd(a, b)) * b;
  }
  function mod(a, n) {
    n = Math.abs(n | 0);
    return ((a % n) + n) % n;
  }
  function egcd(a, b) {
    a = a | 0; b = b | 0;
    if (b === 0) return { g: Math.abs(a), x: a < 0 ? -1 : 1, y: 0 };
    const r = egcd(b, a % b);
    return { g: r.g, x: r.y, y: r.x - Math.trunc(a / b) * r.y };
  }
  function modInv(a, m) {
    const r = egcd(mod(a, m), m);
    if (r.g !== 1) return null;
    return mod(r.x, m);
  }
  function modPow(base, exp, modn) {
    let b = BigInt(base);
    let e = BigInt(exp);
    const m = BigInt(modn);
    if (m === 1n) return 0;
    b = ((b % m) + m) % m;
    let r = 1n;
    while (e > 0n) {
      if (e & 1n) r = (r * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return Number(r);
  }
  function isPrime(n) {
    n = n | 0;
    if (n < 2) return false;
    if (n % 2 === 0) return n === 2;
    for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return false;
    return true;
  }
  function primesUpTo(n) {
    n = n | 0;
    const s = new Array(n + 1).fill(true);
    if (n >= 0) s[0] = false;
    if (n >= 1) s[1] = false;
    for (let i = 2; i * i <= n; i++) {
      if (!s[i]) continue;
      for (let j = i * i; j <= n; j += i) s[j] = false;
    }
    const out = [];
    for (let i = 2; i <= n; i++) if (s[i]) out.push(i);
    return out;
  }
  function factorize(n) {
    n = Math.abs(n | 0);
    const f = [];
    if (n < 2) return f;
    let x = n;
    for (let p = 2; p * p <= x; p += p === 2 ? 1 : 2) {
      if (x % p) continue;
      let e = 0;
      while (x % p === 0) { x /= p; e++; }
      f.push({ p: p, e: e });
    }
    if (x > 1) f.push({ p: x, e: 1 });
    return f;
  }
  function factorString(n) {
    const f = factorize(n);
    if (!f.length) return String(n);
    return f.map(function (t) { return t.e === 1 ? String(t.p) : t.p + "^" + t.e; }).join(" × ");
  }
  function divisorCount(n) {
    return factorize(n).reduce(function (acc, t) { return acc * (t.e + 1); }, 1);
  }
  function phi(n) {
    n = Math.abs(n | 0);
    if (n === 0) return 0;
    let r = n, x = n;
    for (let p = 2; p * p <= x; p += p === 2 ? 1 : 2) {
      if (x % p) continue;
      while (x % p === 0) x /= p;
      r -= r / p;
    }
    if (x > 1) r -= r / x;
    return r;
  }
  function euclidSteps(a, b) {
    a = Math.abs(a | 0); b = Math.abs(b | 0);
    if (b > a) { const t = a; a = b; b = t; }
    const steps = [];
    while (b) {
      const q = Math.floor(a / b);
      const r = a - q * b;
      steps.push({ a: a, b: b, q: q, r: r });
      a = b; b = r;
    }
    return { g: a, steps: steps };
  }
  function squareTiles(w, h) {
    w = Math.abs(w | 0); h = Math.abs(h | 0);
    if (h > w) { const t = w; w = h; h = t; }
    const layers = [];
    while (h) {
      const q = Math.floor(w / h);
      layers.push({ side: h, count: q, remain: w - q * h, w: w, h: h });
      const nw = h, nh = w - q * h;
      w = nw; h = nh;
    }
    return layers;
  }
  function crtPair(a, m, b, n) {
    const g = gcd(m, n);
    if (mod(a - b, g) !== 0) return { ok: false, g: g, l: lcm(m, n) };
    const m1 = m / g, n1 = n / g;
    const inv = modInv(m1, n1);
    const t = mod(((b - a) / g) * inv, n1);
    const x = a + m * t;
    const L = lcm(m, n);
    return { ok: true, g: g, l: L, x: mod(x, L) };
  }
  function crt3(r, mods) {
    const N = mods[0] * mods[1] * mods[2];
    const rows = mods.map(function (n, i) {
      const Ni = N / n;
      const yi = modInv(Ni, n);
      const sel = yi == null ? null : Ni * yi;
      return { n: n, N: Ni, y: yi, selector: sel, term: sel == null ? null : r[i] * sel, rem: r[i] };
    });
    const ok = rows.every(function (row) { return row.selector != null; });
    const sum = ok ? rows.reduce(function (s, row) { return s + row.term; }, 0) : null;
    return { N: N, rows: rows, sum: sum, x: ok ? mod(sum, N) : null, ok: ok };
  }
  function lcmAll(mods) {
    return (mods || []).reduce(function (acc, n) { return lcm(acc, n); }, 1);
  }
  function pairwiseCoprime(mods) {
    for (let i = 0; i < mods.length; i++) {
      for (let j = i + 1; j < mods.length; j++) {
        if (gcd(mods[i], mods[j]) !== 1) return false;
      }
    }
    return true;
  }
  function jumpCount(step, n) {
    n = Math.abs(n | 0);
    if (!n) return 0;
    return n / gcd(step, n);
  }
  function jumpSeats(step, n) {
    const count = jumpCount(step, n);
    const seats = [];
    let x = 0;
    for (let i = 0; i < count; i++) {
      seats.push(x);
      x = mod(x + step, n);
    }
    return seats;
  }
  function crtSelectors(mods) {
    if (!pairwiseCoprime(mods)) return { ok: false, N: lcmAll(mods), rows: [] };
    const N = mods.reduce(function (p, n) { return p * n; }, 1);
    const rows = mods.map(function (n, i) {
      const Ni = N / n;
      const ui = modInv(Ni, n);
      const si = Ni * ui;
      return {
        i: i, n: n, Ni: Ni, ui: ui, si: si,
        residues: mods.map(function (m) { return mod(si, m); })
      };
    });
    return { ok: true, N: N, rows: rows };
  }
  function crtSystem(rems, mods) {
    if (!mods || !mods.length) return { ok: false };
    let a = mod(rems[0], mods[0]);
    let m = Math.abs(mods[0] | 0);
    for (let i = 1; i < mods.length; i++) {
      const pair = crtPair(a, m, rems[i], mods[i]);
      if (!pair.ok) {
        return { ok: false, g: pair.g, l: lcmAll(mods), conflict: i };
      }
      a = pair.x;
      m = pair.l;
    }
    const L = lcmAll(mods);
    return { ok: true, x: mod(a, L), N: L, lcm: L, product: mods.reduce(function (p, n) { return p * n; }, 1) };
  }
  function linearCongruence(a, b, n) {
    a = mod(a, n); b = mod(b, n);
    const d = gcd(a, n);
    if (b % d !== 0) return { d: d, ok: false, sols: [] };
    const a1 = a / d, b1 = b / d, n1 = n / d;
    const inv = modInv(a1, n1);
    const x0 = mod(b1 * inv, n1);
    const sols = [];
    for (let k = 0; k < d; k++) sols.push(mod(x0 + k * n1, n));
    sols.sort(function (x, y) { return x - y; });
    return { d: d, ok: true, sols: sols, n1: n1, x0: x0 };
  }
  function binaryBits(n) {
    n = n | 0;
    if (n === 0) return [0];
    const bits = [];
    while (n) { bits.push(n & 1); n >>= 1; }
    return bits.reverse();
  }
  function squareChain(base, exp, modn) {
    const bits = binaryBits(exp);
    const rows = [];
    let cur = mod(base, modn);
    rows.push({ exp: 1, val: cur, bit: bits[bits.length - 1] });
    let e = 1;
    for (let i = bits.length - 2; i >= 0; i--) {
      cur = mod(cur * cur, modn);
      e *= 2;
      rows.push({ exp: e, val: cur, bit: bits[i], square: true });
    }
    return { bits: bits, rows: rows, result: modPow(base, exp, modn) };
  }

  global.NTMath = {
    gcd: gcd, lcm: lcm, mod: mod, egcd: egcd, modInv: modInv, modPow: modPow,
    isPrime: isPrime, primesUpTo: primesUpTo, factorize: factorize, factorString: factorString,
    divisorCount: divisorCount, phi: phi, euclidSteps: euclidSteps, squareTiles: squareTiles,
    crtPair: crtPair, crt3: crt3, linearCongruence: linearCongruence,
    lcmAll: lcmAll, pairwiseCoprime: pairwiseCoprime, jumpCount: jumpCount, jumpSeats: jumpSeats,
    crtSelectors: crtSelectors, crtSystem: crtSystem,
    binaryBits: binaryBits, squareChain: squareChain
  };
})(window);
