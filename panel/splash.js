// Update splash: ?mode=installing (the rug is woven column by column, never quite finishing, while the update goes in)
// or ?mode=done (the last columns go in, the rug gets its fringe and a saffron seal), or ?mode=c500 (a rug with 500
// woven into it, then little rugs flying up like confetti, for the 500th rug). &v=version &lang=language
(() => {
  const q = new URLSearchParams(location.search);
  const mode = ['done', 'c500'].includes(q.get('mode')) ? q.get('mode') : 'installing', v = q.get('v') || '';
  if (mode === 'c500') return c500(q);
  const I18N = window.DC_I18N, T = I18N.strings(I18N.LANGS[q.get('lang')] ? q.get('lang') : 'en');
  document.documentElement.lang = q.get('lang') || 'en';
  document.documentElement.dir = document.documentElement.lang === 'ar' ? 'rtl' : 'ltr';
  document.getElementById('title').textContent = mode === 'done' ? T.updDone : T.updInstalling;
  document.getElementById('sub').textContent = mode === 'done' ? T.updDoneTo(v) : T.updInstallingTo(v);
  if (mode === 'done') document.getElementById('card').classList.add('done');

  // The rug: the same one as the app's mark, a madder field with an ink and ivory diamond, an ivory border.
  const COLS = 28, ROWS = 16, K = 12, FR = 14;   // knots across and down, knot size, fringe length (canvas pixels)
  const C = { ink: '#22130c', ivory: '#f2e6cc', ivory2: '#e3d2ad', madder: '#8f1b1d', madder2: '#7a1618', saffron: '#d89a2e', indigo: '#26325e' };
  function knot(c, r) {
    if (c < 2 || r < 2 || c >= COLS - 2 || r >= ROWS - 2) return (c + r) % 2 ? C.ivory : C.ivory2;
    if (c === 2 || r === 2 || c === COLS - 3 || r === ROWS - 3) return C.ink;
    const d = Math.abs(c - (COLS - 1) / 2) / 1.75 + Math.abs(r - (ROWS - 1) / 2);
    if (d < 1.2) return C.saffron;
    if (d < 2.6) return C.ivory;
    if (d < 4.4) return C.ink;
    if (d < 5.2) return C.indigo;
    return (c + r) % 2 ? C.madder : C.madder2;
  }
  const cv = document.getElementById('loom'), x = cv.getContext('2d');
  const W = COLS * K, H = ROWS * K, ox = (cv.width - W) / 2, oy = (cv.height - H) / 2;
  function draw(cols, shuttle, sealed) {
    x.clearRect(0, 0, cv.width, cv.height);
    // the warp: ivory threads waiting to be woven
    x.strokeStyle = 'rgba(242,230,204,.28)'; x.lineWidth = 1.5;
    for (let r = 0; r < ROWS; r++) { const y = oy + r * K + K / 2; x.beginPath(); x.moveTo(ox - FR, y); x.lineTo(ox + W + FR, y); x.stroke(); }
    // the knots woven so far
    const full = Math.floor(cols), part = cols - full;
    for (let c = 0; c < Math.min(COLS, Math.ceil(cols)); c++) {
      const rows = c < full ? ROWS : Math.floor(part * ROWS);
      for (let r = 0; r < rows; r++) {
        x.fillStyle = knot(c, r);
        x.beginPath(); x.roundRect(ox + c * K + 0.6, oy + r * K + 0.6, K - 1.2, K - 1.2, 3.5); x.fill();
        x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(ox + c * K + 1.5, oy + r * K + K - 3, K - 3, 1.6);
      }
    }
    // the shuttle running along the column being woven
    if (shuttle && cols < COLS) {
      const sx = ox + Math.floor(cols) * K + K / 2, sy = oy + (part * ROWS) * K;
      x.fillStyle = C.saffron; x.beginPath(); x.roundRect(sx - 3, sy - 7, 6, 14, 3); x.fill();
    }
    // fringe once it's finished
    if (cols >= COLS) {
      x.strokeStyle = C.ivory2; x.lineWidth = 1.6;
      for (let r = 0; r < ROWS; r++) { const y = oy + r * K + K / 2; x.beginPath(); x.moveTo(ox - FR + 3, y); x.lineTo(ox, y); x.moveTo(ox + W, y); x.lineTo(ox + W + FR - 3, y); x.stroke(); }
    }
    if (sealed > 0) {
      const s = sealed, cx = ox + W - 6, cy = oy + 8;
      x.save(); x.translate(cx, cy); x.scale(s, s);
      x.fillStyle = C.saffron; x.beginPath(); x.arc(0, 0, 15, 0, Math.PI * 2); x.fill();
      x.strokeStyle = C.ink; x.lineWidth = 3.4; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(-6.5, 0.5); x.lineTo(-1.8, 5.2); x.lineTo(7, -5); x.stroke();
      x.restore();
    }
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  function frame(now) {
    const t = (now - t0) / 1000;
    if (mode === 'installing') {
      // quick at first, then slower and slower: it never pretends to be finished
      draw(still ? COLS * 0.7 : (COLS - 1.5) * (1 - Math.exp(-t / 2.4)), !still, 0);
      if (!still) requestAnimationFrame(frame);
    } else {
      const k = still ? 1 : Math.min(1, t / 0.6), cols = COLS * (0.8 + 0.2 * (1 - (1 - k) ** 2));
      const seal = still ? 1 : t < 0.65 ? 0 : Math.min(1, (t - 0.65) / 0.25), bounce = seal < 1 ? seal * 1.15 : 1;
      draw(cols, k < 1, bounce);
      if (!still && t < 1.2) requestAnimationFrame(frame);
    }
  }
  requestAnimationFrame(frame);

  // ---- 500 rugs: "500" woven in saffron into a madder rug, column by column, then a burst of little rugs ----
  function c500(q) {
    const I18N = window.DC_I18N, lang = I18N.LANGS[q.get('lang')] ? q.get('lang') : 'en', T = I18N.strings(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('card').classList.add('c500');
    document.getElementById('title').textContent = T.c500Title;
    document.getElementById('sub').textContent = T.c500Sub;
    const C = { ink: '#22130c', ivory: '#f2e6cc', ivory2: '#e3d2ad', madder: '#8f1b1d', madder2: '#7a1618', saffron: '#e7ad3c', saffron2: '#c98a22', indigo: '#26325e' };
    // the digits, five knots wide and nine high
    const GLYPH = {
      5: ['#####', '#....', '#....', '####.', '....#', '....#', '....#', '#...#', '.###.'],
      0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    };
    const COLS = 33, ROWS = 17, K = 12, FR = 13;
    const word = [5, 0, 0], gw = 5, gap = 2, tw = word.length * gw + (word.length - 1) * gap;
    const dx = Math.floor((COLS - tw) / 2), dy = Math.floor((ROWS - 9) / 2);
    function digitAt(c, r) {
      const gc = c - dx, gr = r - dy;
      if (gr < 0 || gr >= 9 || gc < 0 || gc >= tw) return false;
      const i = Math.floor(gc / (gw + gap)), off = gc - i * (gw + gap);
      return off < gw && GLYPH[word[i]][gr][off] === '#';
    }
    function knot(c, r) {
      if (c < 2 || r < 2 || c >= COLS - 2 || r >= ROWS - 2) return (c + r) % 2 ? C.ivory : C.ivory2;
      if (c === 2 || r === 2 || c === COLS - 3 || r === ROWS - 3) return C.ink;
      if (digitAt(c, r)) return (c + r) % 2 ? C.saffron : C.saffron2;
      if (digitAt(c - 1, r - 1)) return C.ink;   // a shadow under the digits
      if ((c === 4 || c === COLS - 5) && r % 3 === 1) return C.indigo;
      return (c + r) % 2 ? C.madder : C.madder2;
    }
    const cv = document.getElementById('loom');
    cv.width = 440; cv.height = 240;
    const x = cv.getContext('2d');
    const W = COLS * K, H = ROWS * K, ox = (cv.width - W) / 2, oy = 18;
    // the confetti: little rugs in the app's colours, each with a stripe and fringe
    const PAL = [['#8f1b1d', '#f2e6cc'], ['#26325e', '#e7ad3c'], ['#2f6b4f', '#f2e6cc'], ['#e7ad3c', '#8f1b1d'], ['#2f9e9a', '#211a1f'], ['#b0566a', '#f1e6d2'], ['#f2e6cc', '#26325e']];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const bits = Array.from({ length: 46 }, (_, i) => {
      const side = i % 2 ? 1 : -1, a = (-Math.PI / 2) + side * (0.25 + rnd() * 0.9);
      const sp = 260 + rnd() * 260;
      return { x0: cv.width / 2 + side * (40 + rnd() * 120), y0: oy + H * 0.55, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        w: 14 + rnd() * 10, h: 9 + rnd() * 5, rot: rnd() * 6, vr: (rnd() - 0.5) * 9, pal: PAL[i % PAL.length], delay: rnd() * 0.25 };
    });
    function drawRug(cols) {
      x.strokeStyle = 'rgba(242,230,204,.28)'; x.lineWidth = 1.5;
      for (let r = 0; r < ROWS; r++) { const y = oy + r * K + K / 2; x.beginPath(); x.moveTo(ox - FR, y); x.lineTo(ox + W + FR, y); x.stroke(); }
      const full = Math.floor(cols), part = cols - full;
      for (let c = 0; c < Math.min(COLS, Math.ceil(cols)); c++) {
        const rows = c < full ? ROWS : Math.floor(part * ROWS);
        for (let r = 0; r < rows; r++) {
          x.fillStyle = knot(c, r);
          x.beginPath(); x.roundRect(ox + c * K + 0.6, oy + r * K + 0.6, K - 1.2, K - 1.2, 3.5); x.fill();
          x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(ox + c * K + 1.5, oy + r * K + K - 3, K - 3, 1.6);
        }
      }
      if (cols >= COLS) {
        x.strokeStyle = C.ivory2; x.lineWidth = 1.6;
        for (let r = 0; r < ROWS; r++) { const y = oy + r * K + K / 2; x.beginPath(); x.moveTo(ox - FR + 3, y); x.lineTo(ox, y); x.moveTo(ox + W, y); x.lineTo(ox + W + FR - 3, y); x.stroke(); }
      }
    }
    function drawBits(t) {
      for (const b of bits) {
        const s = t - b.delay; if (s <= 0) continue;
        const px = b.x0 + b.vx * s, py = b.y0 + b.vy * s + 520 * s * s, o = Math.max(0, Math.min(1, 3.2 - s));
        if (o <= 0 || py > cv.height + 30) continue;
        x.save(); x.globalAlpha = o; x.translate(px, py); x.rotate(b.rot + b.vr * s);
        x.fillStyle = b.pal[0]; x.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        x.fillStyle = b.pal[1]; x.fillRect(-b.w / 2 + 2.5, -b.h / 2 + 2.5, b.w - 5, b.h - 5);
        x.fillStyle = b.pal[0]; x.fillRect(-b.w / 2 + 4.5, -b.h / 2 + 4.5, b.w - 9, b.h - 9);
        x.strokeStyle = 'rgba(242,230,204,.85)'; x.lineWidth = 1;
        for (let k = 0; k < 3; k++) { const yy = -b.h / 2 + 2 + k * (b.h - 4) / 2; x.beginPath(); x.moveTo(-b.w / 2 - 3, yy); x.lineTo(-b.w / 2, yy); x.moveTo(b.w / 2, yy); x.lineTo(b.w / 2 + 3, yy); x.stroke(); }
        x.restore();
      }
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const WEAVE = 1.3, t0 = performance.now();
    function frame(now) {
      const t = (now - t0) / 1000;
      x.clearRect(0, 0, cv.width, cv.height);
      if (still) { drawRug(COLS); return; }
      const k = Math.min(1, t / WEAVE), cols = COLS * (1 - (1 - k) ** 2);
      drawRug(cols);
      if (t > WEAVE) drawBits(t - WEAVE);
      if (t < WEAVE + 3.6) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
})();
