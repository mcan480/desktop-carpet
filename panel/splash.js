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

  // ---- 500 rugs: a knotted counter runs from 0 to 500 while rugs fly out of the card; at 500 the card bursts:
  // light rays behind it, fireworks of knots, two confetti cannons at the bottom corners of the screen firing real
  // rugs from the app, then a slow rain of rugs. The window covers the whole screen and lets every click through.
  function c500(q) {
    const I18N = window.DC_I18N, lang = I18N.LANGS[q.get('lang')] ? q.get('lang') : 'en', T = I18N.strings(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.body.classList.add('party');
    const card = document.getElementById('card');
    card.classList.add('c500');
    document.getElementById('title').textContent = T.c500Title;
    document.getElementById('sub').textContent = T.c500Sub;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const C = { ink: '#22130c', ivory: '#f2e6cc', ivory2: '#e3d2ad', madder: '#8f1b1d', madder2: '#7a1618', ghost: '#9b2a29', saffron: '#e7ad3c', saffron2: '#c98a22', indigo: '#26325e' };
    // the digits, five knots wide and nine high
    const GLYPH = {
      0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
      1: ['..#..', '.##..', '#.#..', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
      2: ['.###.', '#...#', '....#', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
      3: ['.###.', '#...#', '....#', '....#', '..##.', '....#', '....#', '#...#', '.###.'],
      4: ['...#.', '..##.', '.#.#.', '#..#.', '#..#.', '#####', '...#.', '...#.', '...#.'],
      5: ['#####', '#....', '#....', '####.', '....#', '....#', '....#', '#...#', '.###.'],
      6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#', '.###.'],
      7: ['#####', '....#', '....#', '...#.', '..#..', '..#..', '.#...', '.#...', '.#...'],
      8: ['.###.', '#...#', '#...#', '#...#', '.###.', '#...#', '#...#', '#...#', '.###.'],
      9: ['.###.', '#...#', '#...#', '#...#', '.####', '....#', '....#', '....#', '.###.'],
    };
    const COLS = 33, ROWS = 17, K = 12, FR = 13, gw = 5, gap = 2, tw = 3 * gw + 2 * gap;
    const dx = Math.floor((COLS - tw) / 2), dy = Math.floor((ROWS - 9) / 2);
    let count = still ? 500 : 0;
    // 0 = no knot of a digit here, 1 = a lit digit, 2 = a leading zero, woven faintly like an odometer's
    function digitAt(c, r) {
      const gc = c - dx, gr = r - dy;
      if (gr < 0 || gr >= 9 || gc < 0 || gc >= tw) return 0;
      const i = Math.floor(gc / (gw + gap)), off = gc - i * (gw + gap);
      if (off >= gw) return 0;
      const s = String(count).padStart(3, '0'), lead = 3 - String(count).length;
      return GLYPH[s[i]][gr][off] === '#' ? (i < lead ? 2 : 1) : 0;
    }
    function knot(c, r) {
      if (c < 2 || r < 2 || c >= COLS - 2 || r >= ROWS - 2) return (c + r) % 2 ? C.ivory : C.ivory2;
      if (c === 2 || r === 2 || c === COLS - 3 || r === ROWS - 3) return C.ink;
      const d = digitAt(c, r);
      if (d === 1) return (c + r) % 2 ? C.saffron : C.saffron2;
      if (d === 2) return C.ghost;
      if (digitAt(c - 1, r - 1) === 1) return C.ink;   // a shadow under the digits
      if ((c === 4 || c === COLS - 5) && r % 3 === 1) return C.indigo;
      return (c + r) % 2 ? C.madder : C.madder2;
    }
    const cv = document.getElementById('loom');
    cv.width = 440; cv.height = 232;
    const x = cv.getContext('2d');
    const W = COLS * K, H = ROWS * K, ox = (cv.width - W) / 2, oy = 14;
    function drawRug(cols) {
      x.clearRect(0, 0, cv.width, cv.height);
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
    if (still) { drawRug(COLS); card.classList.add('boom'); return; }

    // two canvases over the whole screen: the light rays behind the card, everything that flies in front of it
    const back = document.createElement('canvas'), front = document.createElement('canvas');
    back.className = 'fx back'; front.className = 'fx front';
    document.body.insertBefore(back, card); document.body.appendChild(front);
    // Light mode for slower computers: half the rugs, knots and sparks, and the flying things drawn at 1x. It starts
    // light on a computer with 2 cores or 4 GB or less, and switches to it if the first second runs below ~40 fps.
    let lite = (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 8) <= 4, Q = lite ? 0.5 : 1;
    let dpr = lite ? 1 : Math.min(1.25, window.devicePixelRatio || 1);
    let SW = 0, SH = 0;
    function fit() {
      SW = innerWidth; SH = innerHeight;
      // the rays are soft light, so their canvas is half resolution: a quarter of the pixels to fill, no visible loss
      for (const [c, r] of [[back, 0.5], [front, dpr]]) { c.width = Math.round(SW * r); c.height = Math.round(SH * r); c.getContext('2d').setTransform(r, 0, 0, r, 0, 0); }
    }
    fit(); addEventListener('resize', fit);
    function goLite() {   // also drops half of what's already flying, so it eases at once
      if (lite) return; lite = true; Q = 0.5; dpr = 1; fit(); document.body.classList.add('lite');
      for (const a of [parts, sparks]) { const keep = a.filter((_, i) => i % 2 === 0); a.length = 0; a.push(...keep); }
    }
    if (lite) document.body.classList.add('lite');
    const bx = back.getContext('2d'), fx = front.getContext('2d');

    // the app's own rugs (the main process picks them at random) for the confetti; little rugs drawn by hand until they load
    // decoded off the main thread before they're drawn, so the first burst doesn't stall; the rest only if not light
    const imgs = [], keys = (q.get('rugs') || '').split(',').filter((k) => /^[a-z0-9]+$/.test(k));
    const load = (ks) => { for (const k of ks) { const im = new Image(); im.src = `./thumbs/${k}.webp`; im.decode().then(() => { im.ok = true; }, () => {}); imgs.push(im); } };
    load(keys.slice(0, 50));
    setTimeout(() => { if (!lite) load(keys.slice(50)); }, 1100);
    const PAL = [['#8f1b1d', '#f2e6cc'], ['#26325e', '#e7ad3c'], ['#2f6b4f', '#f2e6cc'], ['#e7ad3c', '#8f1b1d'], ['#2f9e9a', '#211a1f'], ['#b0566a', '#f1e6d2'], ['#f2e6cc', '#26325e']];
    const BURST = ['#f6c443', '#ff5a4e', '#f6d98e', '#3fd0c4', '#ff8fb1', '#ffffff'];
    const KNOTS = ['#e7ad3c', '#f6d98e', '#8f1b1d', '#c0393b', '#26325e', '#3d5aa8', '#f2e6cc', '#2f9e9a', '#2f6b4f', '#b0566a'];
    let seed = 500; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let ri = 0; const nextImg = () => imgs.length ? imgs[ri++ % imgs.length] : null;
    const parts = [];   // rugs and knots that fly: position, speed, spin, flutter
    function rug(px, py, vx, vy, size, born, extra = {}) {
      parts.push({ kind: 'rug', x: px, y: py, vx, vy, w: size, h: size * 0.633, rot: (rnd() - 0.5) * 1.2, vr: (rnd() - 0.5) * 5,
        flip: rnd() * 6, vf: 4 + rnd() * 6, img: nextImg(), pal: PAL[Math.floor(rnd() * PAL.length)], born, drag: 0.35, g: 1, ...extra });
    }
    function bit(px, py, vx, vy, born, extra = {}) {
      parts.push({ kind: 'knot', x: px, y: py, vx, vy, s: 5 + rnd() * 5, rot: rnd() * 6, vr: (rnd() - 0.5) * 12, flip: rnd() * 6, vf: 6 + rnd() * 10,
        col: KNOTS[Math.floor(rnd() * KNOTS.length)], born, drag: 0.9, g: 1, ...extra });
    }
    const sparks = [];   // the fireworks: knots thrown out in a ring, with a short trail
    function firework(px, py, born) {
      const n = Math.round(70 * Q), col = BURST[Math.floor(rnd() * BURST.length)], sp = SH * (0.2 + rnd() * 0.08);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.08, v = sp * (0.75 + rnd() * 0.3);
        sparks.push({ x0: px, y0: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col: i % 4 === 0 ? '#fff4d6' : col, born, r: 2.2 + rnd() * 1.6 });
      }
    }
    const rings = [];   // the shock ring when the counter hits 500

    // the timeline (seconds)
    const WEAVE = 0.45, COUNT0 = 0.55, COUNT = 2.1, BOOM = COUNT0 + COUNT;
    let lastEmit = 0, boomed = false, pulse = 0, lastHundred = 0;
    const cardBox = () => { const r = card.getBoundingClientRect(); return { cx: r.left + r.width / 2, top: r.top + 10, w: r.width, cy: r.top + r.height / 2 }; };
    function boom(t) {
      boomed = true; card.classList.add('boom'); pulse = 1;
      const b = cardBox(), G = SH * 1.5;
      rings.push({ x: b.cx, y: b.cy, born: t });
      // the cannons in the bottom corners
      for (const side of [-1, 1]) {
        const cx0 = side < 0 ? -10 : SW + 10, cy0 = SH + 10;
        for (let i = 0; i < 46 * Q; i++) {
          const a = -Math.PI / 2 - side * (0.06 + rnd() * 0.36), v = Math.sqrt(2 * G * SH * (0.6 + rnd() * 0.5)) * 1.3;   // up their own side of the screen, clear of the card
          rug(cx0, cy0, Math.cos(a) * v, Math.sin(a) * v, 46 + rnd() * 50, t + rnd() * 0.35);
        }
        for (let i = 0; i < 90 * Q; i++) {
          const a = -Math.PI / 2 - side * (0.05 + rnd() * 0.42), v = Math.sqrt(2 * G * SH * (0.55 + rnd() * 0.5)) * 1.25;
          bit(cx0, cy0, Math.cos(a) * v, Math.sin(a) * v, t + rnd() * 0.35);
        }
      }
      // a ring of rugs and knots thrown outwards from the card's edge (never across its words)
      const edge = (a) => { const hw = b.w / 2 + 16, hh = (cardBox().cy - b.top) + 16, c = Math.cos(a), sn = Math.sin(a), m = 1 / Math.max(Math.abs(c) / hw, Math.abs(sn) / hh); return [b.cx + c * m, b.cy + sn * m]; };
      for (let i = 0; i < 28 * Q; i++) { const a = rnd() * Math.PI * 2, v = SH * (0.7 + rnd() * 0.6), [ex, ey] = edge(a); rug(ex, ey, Math.cos(a) * v * 1.2, Math.sin(a) * v, 40 + rnd() * 34, t); }
      for (let i = 0; i < 70 * Q; i++) { const a = rnd() * Math.PI * 2, v = SH * (0.6 + rnd() * 0.8), [ex, ey] = edge(a); bit(ex, ey, Math.cos(a) * v * 1.2, Math.sin(a) * v, t); }
      // fireworks above and around the card
      [[0.18, 0.2, 0.15], [0.82, 0.18, 0.45], [0.5, 0.1, 0.8], [0.12, 0.55, 1.2], [0.88, 0.52, 1.55], [0.3, 0.14, 1.95], [0.7, 0.12, 2.3], [0.2, 0.78, 2.7], [0.8, 0.8, 3.0]]
        .forEach(([fxp, fyp, d]) => firework(SW * fxp, SH * fyp, t + d));
      // then a slow rain of rugs from the top
      for (let i = 0; i < 40 * Q; i++) {
        rug(rnd() * SW, -60 - rnd() * 80, (rnd() - 0.5) * 40, SH * (0.12 + rnd() * 0.1), 38 + rnd() * 40, t + 1.3 + rnd() * 3.2, { g: 0, drag: 0, sway: 30 + rnd() * 50, sw: 1.2 + rnd() * 1.6 });
      }
    }

    function drawPart(p, t, fade) {
      const s = t - p.born; if (s < 0) return true;
      // speed: drag slows it, gravity pulls it down
      const G = SH * 1.5, k = p.drag ? (1 - Math.exp(-p.drag * s)) / p.drag : s;
      const px = p.x + p.vx * k + (p.sway ? Math.sin(s * p.sw + p.flip) * p.sway : 0);
      const py = p.y + p.vy * k + 0.5 * G * p.g * s * s;
      if (py > SH + 120 || px < -200 || px > SW + 200) return s < 0.5;   // gone (but not if it just left the cannon)
      const life = Math.min(1, s / 0.12) * fade;
      fx.save(); fx.globalAlpha = life; fx.translate(px, py); fx.rotate(p.rot + p.vr * s);
      const fl = Math.cos(p.flip + p.vf * s);   // a flutter: the rug turns over as it flies
      if (p.kind === 'knot') {
        fx.scale(1, Math.max(0.15, Math.abs(fl)));
        fx.fillStyle = p.col; fx.beginPath(); fx.roundRect(-p.s / 2, -p.s / 2, p.s, p.s, p.s * 0.3); fx.fill();
      } else {
        fx.scale(1, fl < 0 ? Math.min(-0.12, fl) : Math.max(0.12, fl));
        const w = p.w, h = p.h;
        fx.fillStyle = 'rgba(0,0,0,.28)'; fx.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
        if (p.img && p.img.ok) {
          fx.drawImage(p.img, -w / 2, -h / 2, w, h);
          if (fl < 0) { fx.fillStyle = 'rgba(20,10,6,.3)'; fx.fillRect(-w / 2, -h / 2, w, h); }   // the back, a shade darker
        } else {   // a hand-drawn rug until the picture loads
          fx.fillStyle = p.pal[0]; fx.fillRect(-w / 2, -h / 2, w, h);
          fx.fillStyle = p.pal[1]; fx.fillRect(-w / 2 + w * 0.12, -h / 2 + h * 0.16, w * 0.76, h * 0.68);
          fx.fillStyle = p.pal[0]; fx.fillRect(-w / 2 + w * 0.22, -h / 2 + h * 0.32, w * 0.56, h * 0.36);
        }
        fx.strokeStyle = 'rgba(242,230,204,.9)'; fx.lineWidth = 1.2;   // the fringe on the short ends
        const n = Math.max(4, Math.round(h / 5));
        fx.beginPath();
        for (let i = 0; i <= n; i++) { const yy = -h / 2 + 1 + (i / n) * (h - 2); fx.moveTo(-w / 2 - 5, yy); fx.lineTo(-w / 2, yy); fx.moveTo(w / 2, yy); fx.lineTo(w / 2 + 5, yy); }
        fx.stroke();
      }
      fx.restore();
      return true;
    }
    function drawSparks(t, fade) {
      for (const s of sparks) {
        const a = t - s.born; if (a < 0 || a > 1.7) continue;
        const k = (1 - Math.exp(-2.2 * a)) / 2.2, g = 0.5 * SH * 0.35 * a * a;
        const px = s.x0 + s.vx * k, py = s.y0 + s.vy * k + g;
        const a2 = Math.max(0, a - 0.09), k2 = (1 - Math.exp(-2.2 * a2)) / 2.2;
        const o = Math.min(1, (1.7 - a) / 0.6) * fade;
        fx.globalAlpha = o * 0.5; fx.strokeStyle = s.col; fx.lineWidth = s.r * 0.9;
        fx.beginPath(); fx.moveTo(s.x0 + s.vx * k2, s.y0 + s.vy * k2 + 0.5 * SH * 0.35 * a2 * a2); fx.lineTo(px, py); fx.stroke();
        fx.globalAlpha = o * (a > 1.1 ? (Math.sin(a * 40) > 0 ? 1 : 0.35) : 1);   // they twinkle as they die
        fx.fillStyle = s.col; fx.beginPath(); fx.arc(px, py, s.r, 0, Math.PI * 2); fx.fill();
      }
      fx.globalAlpha = 1;
    }
    function drawRays(t, fade) {
      bx.clearRect(0, 0, SW, SH);
      if (!boomed) return;
      const s = t - BOOM, o = Math.min(1, s / 0.4) * fade;
      const b = cardBox(), R = Math.hypot(SW, SH) * 0.55, n = 18, rot = s * 0.22;
      const grad = bx.createRadialGradient(b.cx, b.cy, 40, b.cx, b.cy, R);
      grad.addColorStop(0, 'rgba(246,217,142,.55)'); grad.addColorStop(0.45, 'rgba(231,173,60,.18)'); grad.addColorStop(1, 'rgba(231,173,60,0)');
      bx.globalAlpha = o; bx.fillStyle = grad;
      bx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = rot + (i / n) * Math.PI * 2, w = Math.PI / n * 0.55;
        bx.moveTo(b.cx, b.cy); bx.arc(b.cx, b.cy, R, a - w, a + w); bx.closePath();
      }
      bx.fill();
      // a warm glow right behind the card
      const glow = bx.createRadialGradient(b.cx, b.cy, 60, b.cx, b.cy, b.w * 0.9);
      glow.addColorStop(0, 'rgba(246,217,142,.45)'); glow.addColorStop(1, 'rgba(246,217,142,0)');
      bx.fillStyle = glow; bx.fillRect(0, 0, SW, SH);
      bx.globalAlpha = 1;
    }
    function drawRings(t, fade) {
      for (const r of rings) {
        const s = t - r.born; if (s < 0 || s > 0.9) continue;
        const e = 1 - (1 - s / 0.9) ** 3;
        fx.globalAlpha = (1 - s / 0.9) * fade; fx.strokeStyle = '#f6d98e'; fx.lineWidth = 10 * (1 - e) + 1.5;
        fx.beginPath(); fx.arc(r.x, r.y, 60 + e * SH * 0.55, 0, Math.PI * 2); fx.stroke();
      }
      fx.globalAlpha = 1;
    }

    const END = 9.1, t0 = performance.now(), gaps = [];
    let prev = 0, rugKey = '';
    function frame(now) {
      const t = (now - t0) / 1000;
      // how fast this computer draws it: if the last dozen frames ran below ~36 fps, go light
      if (prev && t > 0.3 && !lite) {
        gaps.push(now - prev); if (gaps.length > 12) gaps.shift();
        if (gaps.length === 12 && [...gaps].sort((a, b) => a - b)[6] > 28) goLite();
      }
      prev = now;
      const ff = Math.max(0, Math.min(1, (END - t) / 1.0));   // everything fades out over the last second
      // the counter, quick at first and slowing towards 500, with rugs thrown out of the card as it runs
      if (t >= COUNT0 && !boomed) {
        const k = Math.min(1, (t - COUNT0) / COUNT), n = Math.round(500 * (1 - (1 - k) ** 2));
        if (Math.floor(n / 100) > lastHundred) { lastHundred = Math.floor(n / 100); pulse = 0.6; }
        count = n;
        if (t - lastEmit > 0.035 / Q) {
          lastEmit = t; const b = cardBox();
          const side = rnd() < 0.5 ? -1 : 1;   // out of the top of the card and off to one side, so they land clear of it
          rug(b.cx + side * rnd() * b.w * 0.4, b.top, side * SH * (0.45 + rnd() * 0.7), -SH * (0.75 + rnd() * 0.55), 34 + rnd() * 30, t);
          bit(b.cx + side * rnd() * b.w * 0.45, b.top, side * SH * (0.35 + rnd() * 0.7), -SH * (0.65 + rnd() * 0.6), t);
        }
        if (k >= 1) boom(t);
      }
      const cols = COLS * Math.min(1, 1 - (1 - Math.min(1, t / WEAVE)) ** 2), key = cols.toFixed(2) + '/' + count;
      if (key !== rugKey) { rugKey = key; drawRug(cols); }   // only when a knot changes
      pulse *= 0.86;
      cv.style.transform = `scale(${1 + pulse * 0.07})`;
      drawRays(t, ff);
      fx.clearRect(0, 0, SW, SH);
      for (let i = parts.length - 1; i >= 0; i--) if (!drawPart(parts[i], t, ff)) parts.splice(i, 1);
      drawSparks(t, ff); drawRings(t, ff);
      if (t < END) requestAnimationFrame(frame);
      else { bx.clearRect(0, 0, SW, SH); fx.clearRect(0, 0, SW, SH); }
    }
    requestAnimationFrame(frame);
  }
})();
