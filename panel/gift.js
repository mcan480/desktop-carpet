/* A wrapped present, torn open with the mouse (Desktop Carpet panel, 1.33.0). Inside are rugs that come out one per
   click, show themselves with their name, and fly to where they live in the panel (opts.target). Its styles are in
   panel.css. Ways to show people what to do: 'ghost' (a hand shows the gesture, used now), 'breath' (it breathes
   gently) and 'tab' (a pull strip to rip across it). window.DCGift.create(opts) / DCGift.snow(host). */
(function () {
  'use strict';
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));



  // ---------------- drawing ----------------
  // the box, in units of its own width W and height H (H = 1.1 W)
  const G = {
    body: [0.10, 0.50, 0.90, 0.97],        // x0 y0 x1 y1 of the front of the box
    lid: [0.05, 0.355, 0.95, 0.52],        // front of the lid
    lidTop: [0.05, 0.355, 0.95, 0.355, 0.86, 0.255, 0.14, 0.255],  // the lid's top face (front-left, front-right, back-right, back-left)
    hole: [0.10, 0.50, 0.90, 0.50, 0.83, 0.41, 0.17, 0.41],        // the open top of the box
  };
  function poly(ctx, pts, W, H) {
    ctx.beginPath(); ctx.moveTo(pts[0] * W, pts[1] * H);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i] * W, pts[i + 1] * H);
    ctx.closePath();
  }
  function rectPath(ctx, r, W, H) { ctx.rect(r[0] * W, r[1] * H, (r[2] - r[0]) * W, (r[3] - r[1]) * H); }
  function wrapPath(ctx, W, H) {
    ctx.beginPath(); rectPath(ctx, G.body, W, H); rectPath(ctx, G.lid, W, H);
    const t = G.lidTop; ctx.moveTo(t[0] * W, t[1] * H); for (let i = 2; i < 8; i += 2) ctx.lineTo(t[i] * W, t[i + 1] * H); ctx.closePath();
  }

  function star(ctx, x, y, r, n = 5) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  }
  function flake(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.28, -r * 0.78); ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.28, -r * 0.78); ctx.stroke();
    }
    ctx.restore();
  }

  // wrapping paper: madder red with ivory snowflakes and gold stars and a gold ribbon. The box is painted first and the
  // lid over it, so where they meet there is one clean edge (the lid's), with the lid's soft shadow under it.
  function paintPaper(ctx, W, H, opts) {
    const b = G.body, l = G.lid, rw = 0.065, s = W / 10, lw = Math.max(1, W / 180), edge = 'rgba(40,8,8,.6)';
    const pattern = (dx, dy) => {
      const g = ctx.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, '#b52a2c'); g.addColorStop(1, '#8a1a1d');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let row = -1, y = dy; y < H + s; row++, y += s * 0.9) {
        for (let x = dx + (row % 2 ? s / 2 : 0) - s; x < W + s; x += s) {
          if ((row + Math.round((x - dx) / s)) % 2) { ctx.strokeStyle = 'rgba(246,236,214,.85)'; ctx.lineWidth = Math.max(1, W / 220); flake(ctx, x, y, s * 0.26); }
          else { ctx.fillStyle = '#e6b04a'; star(ctx, x, y, s * 0.16); ctx.fill(); }
        }
      }
    };
    // a ribbon band with a shine down its middle; only its long sides get a line, so where two pieces meet there's no seam
    const rib = (path, sides) => {
      ctx.save(); path(); ctx.fillStyle = '#dfa437'; ctx.fill(); ctx.clip();
      const gr = ctx.createLinearGradient(0, 0, W, 0); gr.addColorStop(0.45, 'rgba(255,250,220,0)'); gr.addColorStop(0.5, 'rgba(255,250,220,.45)'); gr.addColorStop(0.55, 'rgba(255,250,220,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.restore();
      ctx.strokeStyle = '#9c6418'; ctx.lineWidth = Math.max(1, W / 200);
      if (sides) { ctx.beginPath(); for (const [x0, y0, x1, y1] of sides) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); } ctx.stroke(); } else { path(); ctx.stroke(); }
    };
    const vRib = (y0, y1) => { const x0 = (0.5 - rw) * W, x1 = (0.5 + rw) * W; rib(() => { ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); }, [[x0, y0, x0, y1], [x1, y0, x1, y1]]); };

    // 1. the box
    ctx.save(); ctx.beginPath(); rectPath(ctx, b, W, H); ctx.clip();
    pattern(0, 0);
    const gb = ctx.createLinearGradient(0, l[3] * H, 0, b[3] * H);
    gb.addColorStop(0, 'rgba(0,0,0,.34)'); gb.addColorStop(0.1, 'rgba(0,0,0,.08)'); gb.addColorStop(1, 'rgba(0,0,0,.22)');
    ctx.fillStyle = gb; ctx.fillRect(0, b[1] * H, W, (b[3] - b[1]) * H);
    if (!opts.noFrontRibbon) {
      vRib(b[1] * H, b[3] * H);
      const sh = ctx.createLinearGradient(0, l[3] * H, 0, (l[3] + 0.05) * H); sh.addColorStop(0, 'rgba(0,0,0,.32)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh; ctx.fillRect(0, l[3] * H, W, 0.05 * H);   // the lid's shadow falls on the ribbon too
    }
    if (opts.strip) {   // the pull strip: ivory with red dashes, across the front
      const y = opts.strip * H, h = 0.06 * H;
      ctx.fillStyle = '#f3e7cc'; ctx.fillRect(b[0] * W, y - h / 2, (b[2] - b[0]) * W, h);
      ctx.fillStyle = '#b52a2c'; for (let x = b[0] * W + 4; x < b[2] * W; x += h * 1.1) ctx.fillRect(x, y - h * 0.1, h * 0.55, h * 0.2);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(b[0] * W, y + h / 2, (b[2] - b[0]) * W, Math.max(1, H * 0.006));
    }
    ctx.restore();
    ctx.save(); ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.lineJoin = 'round';   // the box's sides and bottom; its top is under the lid
    ctx.beginPath(); ctx.moveTo(b[0] * W, l[3] * H); ctx.lineTo(b[0] * W, b[3] * H); ctx.lineTo(b[2] * W, b[3] * H); ctx.lineTo(b[2] * W, l[3] * H); ctx.stroke(); ctx.restore();

    // 2. the lid, in front of it
    ctx.save(); ctx.beginPath(); rectPath(ctx, l, W, H); const t = G.lidTop; ctx.moveTo(t[0] * W, t[1] * H); for (let i = 2; i < 8; i += 2) ctx.lineTo(t[i] * W, t[i + 1] * H); ctx.closePath(); ctx.clip();
    pattern(s * 0.5, s * 0.35);
    poly(ctx, G.lidTop, W, H); ctx.fillStyle = 'rgba(255,240,220,.16)'; ctx.fill();   // the top is lit
    const gl = ctx.createLinearGradient(0, l[1] * H, 0, l[3] * H); gl.addColorStop(0, 'rgba(255,235,210,.10)'); gl.addColorStop(1, 'rgba(0,0,0,.10)');
    ctx.fillStyle = gl; ctx.fillRect(0, l[1] * H, W, (l[3] - l[1]) * H);
    if (!opts.noFrontRibbon) vRib(l[1] * H, l[3] * H);
    rib(() => { ctx.beginPath(); ctx.moveTo((0.5 - rw) * W, t[1] * H); ctx.lineTo((0.5 + rw) * W, t[1] * H); ctx.lineTo((0.5 + rw * 0.8) * W, t[5] * H); ctx.lineTo((0.5 - rw * 0.8) * W, t[5] * H); ctx.closePath(); },
      [[(0.5 - rw) * W, t[1] * H, (0.5 - rw * 0.8) * W, t[5] * H], [(0.5 + rw) * W, t[1] * H, (0.5 + rw * 0.8) * W, t[5] * H]]);
    rib(() => { ctx.beginPath(); ctx.moveTo(0.072 * W, 0.344 * H); ctx.lineTo(0.928 * W, 0.344 * H); ctx.lineTo(0.9 * W, 0.288 * H); ctx.lineTo(0.1 * W, 0.288 * H); ctx.closePath(); },
      [[0.072 * W, 0.344 * H, 0.928 * W, 0.344 * H], [0.1 * W, 0.288 * H, 0.9 * W, 0.288 * H]]);
    ctx.restore();
    ctx.save(); ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.lineJoin = 'round';
    ctx.beginPath(); rectPath(ctx, l, W, H); ctx.stroke(); poly(ctx, G.lidTop, W, H); ctx.stroke();
    ctx.restore();
  }

  function kraft(ctx, x, y, w, h, light) {
    const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, light ? '#cf9c62' : '#b37c45'); g.addColorStop(1, light ? '#be8a52' : '#93612f');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.08; ctx.fillStyle = '#3a2210';
    for (let i = 0; i < w; i += 3) ctx.fillRect(x + i, y, 1, h);
    ctx.globalAlpha = 1;
  }
  // under the paper: a kraft box, its lid on a separate canvas so it can pop off
  function paintBox(ctx, W, H) {
    const b = G.body;
    // the open top (seen once the lid is gone): dark inside, ivory tissue paper
    poly(ctx, G.hole, W, H); ctx.fillStyle = '#3b2415'; ctx.fill();
    ctx.save(); poly(ctx, G.hole, W, H); ctx.clip();
    ctx.fillStyle = '#5c3a20'; ctx.fillRect(0, G.hole[5] * H, W, 0.035 * H);
    for (let i = 0; i < 7; i++) {
      const x = (0.16 + i * 0.115) * W, top = (0.425 + (i % 2) * 0.02) * H;
      ctx.beginPath(); ctx.moveTo(x - 0.09 * W, 0.5 * H); ctx.quadraticCurveTo(x - 0.02 * W, top - 0.03 * H, x, top);
      ctx.quadraticCurveTo(x + 0.03 * W, top - 0.02 * H, x + 0.1 * W, 0.5 * H); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#efe3c7' : '#f8efda'; ctx.fill(); ctx.strokeStyle = 'rgba(120,90,50,.35)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
    kraft(ctx, b[0] * W, b[1] * H, (b[2] - b[0]) * W, (b[3] - b[1]) * H, false);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(b[0] * W, b[1] * H, (b[2] - b[0]) * W, 0.012 * H);
    // a strip of tape down the front
    ctx.fillStyle = 'rgba(214,180,120,.55)'; ctx.fillRect(0.45 * W, b[1] * H, 0.1 * W, (b[3] - b[1]) * H);
    ctx.strokeStyle = 'rgba(50,25,10,.55)'; ctx.lineWidth = Math.max(1, W / 180); ctx.strokeRect(b[0] * W, b[1] * H, (b[2] - b[0]) * W, (b[3] - b[1]) * H);
  }
  function paintLid(ctx, W, H) {
    const l = G.lid;
    poly(ctx, G.lidTop, W, H); ctx.save(); ctx.clip(); kraft(ctx, 0, G.lidTop[5] * H, W, (G.lidTop[1] - G.lidTop[5]) * H, true); ctx.restore();
    kraft(ctx, l[0] * W, l[1] * H, (l[2] - l[0]) * W, (l[3] - l[1]) * H, false);
    ctx.fillStyle = 'rgba(214,180,120,.55)'; ctx.fillRect(0.45 * W, l[1] * H, 0.1 * W, (l[3] - l[1]) * H);
    ctx.strokeStyle = 'rgba(50,25,10,.55)'; ctx.lineWidth = Math.max(1, W / 180);
    ctx.strokeRect(l[0] * W, l[1] * H, (l[2] - l[0]) * W, (l[3] - l[1]) * H); poly(ctx, G.lidTop, W, H); ctx.stroke();
  }
  function paintBow(ctx, W, H) {
    const cx = 0.5 * W, cy = 0.3 * H, gold = '#e2a83a', dark = '#9c6418';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.2, W / 150);
    const loop = (dir) => {
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.bezierCurveTo(cx + dir * 0.06 * W, cy - 0.17 * H, cx + dir * 0.27 * W, cy - 0.15 * H, cx + dir * 0.2 * W, cy - 0.02 * H);
      ctx.bezierCurveTo(cx + dir * 0.16 * W, cy + 0.03 * H, cx + dir * 0.06 * W, cy + 0.01 * H, cx, cy); ctx.closePath();
      ctx.fillStyle = gold; ctx.fill(); ctx.strokeStyle = dark; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + dir * 0.03 * W, cy - 0.02 * H); ctx.quadraticCurveTo(cx + dir * 0.12 * W, cy - 0.11 * H, cx + dir * 0.17 * W, cy - 0.04 * H);
      ctx.strokeStyle = 'rgba(255,248,215,.7)'; ctx.stroke();
    };
    const tail = (dir) => {
      ctx.beginPath(); ctx.moveTo(cx - 0.02 * W * dir, cy); ctx.lineTo(cx + dir * 0.13 * W, cy + 0.12 * H); ctx.lineTo(cx + dir * 0.09 * W, cy + 0.1 * H);
      ctx.lineTo(cx + dir * 0.08 * W, cy + 0.14 * H); ctx.lineTo(cx + dir * 0.02 * W, cy + 0.02 * H); ctx.closePath();
      ctx.fillStyle = '#c98f2a'; ctx.fill(); ctx.strokeStyle = dark; ctx.stroke();
    };
    tail(-1); tail(1); loop(-1); loop(1);
    ctx.beginPath(); ctx.ellipse(cx, cy, 0.045 * W, 0.035 * H, 0, 0, Math.PI * 2); ctx.fillStyle = '#d0962c'; ctx.fill(); ctx.strokeStyle = dark; ctx.stroke();
  }

  // a ragged blob: the bit of paper one tug takes away
  function ragged(n, r, seedAngle) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = seedAngle + (i / n) * Math.PI * 2; pts.push([Math.cos(a), Math.sin(a), r * rnd(0.55, 1.12)]); }
    return pts;
  }
  function blobPath(ctx, x, y, pts, k) {
    ctx.beginPath(); pts.forEach(([c, s, r], i) => { const px = x + c * r * k, py = y + s * r * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath();
  }

  // ---------------- the gift ----------------
  function create(o) {
    const W = o.size, H = Math.round(o.size * 1.1);
    const el = document.createElement('div'); el.className = 'gift g-closed'; el.style.width = W + 'px'; el.style.height = H + 'px';
    el.setAttribute('role', 'button'); el.tabIndex = 0; if (o.label) el.setAttribute('aria-label', o.label);
    el.innerHTML = '<div class="g-glow"></div><div class="g-floor"></div><div class="g-body"></div>';
    const body = el.querySelector('.g-body');
    const mk = (cls) => { const c = document.createElement('canvas'); c.className = cls; c.width = W * DPR; c.height = H * DPR; body.appendChild(c); const x = c.getContext('2d'); x.scale(DPR, DPR); return [c, x]; };
    const [boxC, boxX] = mk('g-box'), [lidC, lidX] = mk('g-lid'), [papC, papX] = mk('g-paper'), [bowC, bowX] = mk('g-bow');
    const stripY = o.hint === 'tab' ? 0.73 : 0;
    paintBox(boxX, W, H); paintLid(lidX, W, H); paintPaper(papX, W, H, { strip: stripY, noFrontRibbon: !!stripY }); paintBow(bowX, W, H);
    // the fx canvas reaches past the box, for scraps and the peeling strip
    const fx = document.createElement('canvas'); fx.className = 'g-fx'; const FX = 2.2;
    Object.assign(fx.style, { left: (-(FX - 1) / 2 * 100) + '%', top: (-(FX - 1) / 2 * 100) + '%', width: FX * 100 + '%', height: FX * 100 + '%' });
    fx.width = W * FX * DPR; fx.height = H * FX * DPR; el.appendChild(fx); const fxX = fx.getContext('2d'); fxX.scale(DPR, DPR);
    const ox = (FX - 1) / 2 * W, oy = (FX - 1) / 2 * H;   // box origin inside the fx canvas
    [[0.08, 0.2, 0], [0.94, 0.42, 0.9], [0.18, 0.86, 1.7], [0.86, 0.9, 2.4]].forEach(([x, y, d]) => {
      const s = document.createElement('i'); s.className = 'g-spark'; s.style.left = x * 100 + '%'; s.style.top = y * 100 + '%'; s.style.animationDelay = d + 's'; el.appendChild(s);
    });

    let state = 'closed', full = 0, scraps = [], raf = 0, idx = 0, current = null, hintTimer = 0, ghostOn = false;
    const area = () => { const d = papX.getImageData(0, 0, papC.width, papC.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 20) n++; return n; };
    full = area();

    // ---- scraps of paper that fly off and fall ----
    function scrap(x, y, vx, vy) {
      scraps.push({ x, y, vx: vx + rnd(-60, 60), vy: vy + rnd(-140, -40), r: rnd(0, 6.28), vr: rnd(-8, 8), s: rnd(4, 9) * W / 160, life: 1, w: Math.random() < 0.6 });
      if (!raf) raf = requestAnimationFrame(tick);
    }
    let last = 0;
    function tick(t) {
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
      fxX.clearRect(0, 0, W * FX, H * FX);
      scraps = scraps.filter((p) => p.life > 0);
      for (const p of scraps) {
        p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.life -= dt * 0.9;
        fxX.save(); fxX.translate(ox + p.x, oy + p.y); fxX.rotate(p.r); fxX.scale(1, Math.abs(Math.cos(p.r * 1.7)) * 0.8 + 0.2); fxX.globalAlpha = clamp(p.life * 1.6, 0, 1);
        fxX.fillStyle = '#a5232a'; fxX.beginPath(); fxX.moveTo(-p.s, -p.s * 0.6); fxX.lineTo(p.s * 0.9, -p.s * 0.8); fxX.lineTo(p.s, p.s * 0.5); fxX.lineTo(-p.s * 0.7, p.s * 0.7); fxX.closePath(); fxX.fill();
        if (p.w) { fxX.strokeStyle = '#f6efe0'; fxX.lineWidth = 1.5; fxX.beginPath(); fxX.moveTo(p.s * 0.9, -p.s * 0.8); fxX.lineTo(p.s, p.s * 0.5); fxX.stroke(); }
        fxX.restore();
      }
      if (peel) drawPeel();
      if (ghostOn) drawGhostTrail();
      if (scraps.length || peel || ghostOn) raf = requestAnimationFrame(tick); else { raf = 0; last = 0; fxX.clearRect(0, 0, W * FX, H * FX); }
    }

    // ---- free tearing: each tug rips a ragged hole with a white torn edge ----
    const R = W * 0.085;
    function tug(x, y, ang) {
      const pts = ragged(11, R, ang);
      papX.save(); papX.globalCompositeOperation = 'source-atop';
      blobPath(papX, x + 1.5, y + 2, pts, 1.32); papX.fillStyle = 'rgba(0,0,0,.25)'; papX.fill();
      blobPath(papX, x, y, pts, 1.3); papX.fillStyle = '#f7f0e2'; papX.fill();
      papX.globalCompositeOperation = 'destination-out'; blobPath(papX, x, y, pts, 1); papX.fill(); papX.restore();
    }
    let drag = null, moves = 0;
    function local(e) { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
    function startTear(e) {
      if (state !== 'closed' || o.hint === 'tab') return;
      e.preventDefault(); el.setPointerCapture(e.pointerId); stopHint(); el.classList.add('g-tearing');
      const [x, y] = local(e); drag = { x, y }; o.onTearStart && o.onTearStart();
    }
    function moveTear(e) {
      if (!drag || state !== 'closed') return;
      const [x, y] = local(e), dx = x - drag.x, dy = y - drag.y, d = Math.hypot(dx, dy), step = R * 0.55;
      if (d < step) return;
      const n = Math.floor(d / step), ang = Math.atan2(dy, dx);
      for (let i = 1; i <= n; i++) {
        const px = drag.x + dx * i / n, py = drag.y + dy * i / n; tug(px, py, ang);
        if (Math.random() < 0.7) scrap(px, py, dx / d * 160, dy / d * 60);
      }
      drag = { x, y };
      if (++moves % 4 === 0 && area() / full < 0.62) burst();
    }
    function endTear() { if (!drag) return; drag = null; el.classList.remove('g-tearing'); if (state === 'closed' && area() / full < 0.72) burst(); }
    el.addEventListener('pointerdown', (e) => { if (state === 'open') { e.preventDefault(); next(); } else startTear(e); });
    el.addEventListener('pointermove', moveTear);
    el.addEventListener('pointerup', endTear); el.addEventListener('pointercancel', endTear);
    el.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (state === 'closed') { stopHint(); burst(); } else if (state === 'open') next(); });

    // ---- the pull strip ----
    let peel = null, tabEl = null, arrow = null, rip = 0;
    const sx0 = G.body[0] * W, sx1 = G.body[2] * W, sy = stripY * H, sh = 0.06 * H;
    const edgeT = [], edgeB = [];
    if (o.hint === 'tab') {
      for (let x = 0; x <= W; x += 3) { edgeT.push(sy - sh / 2 - rnd(1, 4) * W / 200); edgeB.push(sy + sh / 2 + rnd(1, 4) * W / 200); }
      tabEl = document.createElement('div'); tabEl.className = 'g-tab';
      tabEl.innerHTML = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 7h9M7.5 3.5 11 7l-3.5 3.5" fill="none" stroke="#8f1b1d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      tabEl.style.left = (sx0 - 38) + 'px'; tabEl.style.top = sy + 'px'; el.appendChild(tabEl);
      arrow = document.createElement('i'); arrow.className = 'g-arrow';
      Object.assign(arrow.style, { left: sx0 + 6 + 'px', top: sy - 1.5 + 'px', width: (sx1 - sx0) * 0.35 + 'px' }); arrow.style.setProperty('--run', (sx1 - sx0) * 0.6 + 'px'); el.appendChild(arrow);
      tabEl.addEventListener('pointerdown', (e) => {
        if (state !== 'closed') return; e.preventDefault(); e.stopPropagation(); tabEl.setPointerCapture(e.pointerId); stopHint();
        tabEl.classList.add('dragging'); el.classList.add('g-tearing'); o.onTearStart && o.onTearStart();
        const [x, y] = local(e); peel = { x, y }; if (!raf) raf = requestAnimationFrame(tick);
      });
      tabEl.addEventListener('pointermove', (e) => {
        if (!peel) return; const [x, y] = local(e); peel = { x, y };
        const nx = clamp(x, sx0, sx1); if (nx > sx0 + rip) { ripTo(nx - sx0); }
        if (rip > (sx1 - sx0) * 0.9) { peel = null; ripTo(sx1 - sx0 + 4); split(); }
      });
      const up = () => { if (!peel) return; peel = null; tabEl.classList.remove('dragging'); el.classList.remove('g-tearing'); tabEl.style.left = (sx0 + rip - 38) + 'px'; startHint(true); };
      tabEl.addEventListener('pointerup', up); tabEl.addEventListener('pointercancel', up);
    }
    function ripTo(len) {
      const a = rip, b = Math.min(len, sx1 - sx0 + 4); if (b <= a) return; rip = b;
      const x0 = sx0 + a - 2, x1 = sx0 + b;
      const path = (k) => {
        papX.beginPath(); const i0 = Math.max(0, Math.floor(x0 / 3)), i1 = Math.min(edgeT.length - 1, Math.ceil(x1 / 3));
        papX.moveTo(i0 * 3, sy + (edgeT[i0] - sy) * k); for (let i = i0; i <= i1; i++) papX.lineTo(i * 3, sy + (edgeT[i] - sy) * k);
        for (let i = i1; i >= i0; i--) papX.lineTo(i * 3, sy + (edgeB[i] - sy) * k); papX.closePath();
      };
      papX.save(); papX.globalCompositeOperation = 'source-atop'; path(1.45); papX.fillStyle = '#f7f0e2'; papX.fill();
      papX.globalCompositeOperation = 'destination-out'; path(1); papX.fill(); papX.restore();
      if (Math.random() < 0.5) scrap(x1, sy, 120, -40);
    }
    function drawPeel() {   // the torn-off strip, from where the tear has got to, to the hand
      if (!peel) return;
      const x0 = ox + sx0 + rip, y0 = oy + sy, x1 = ox + peel.x, y1 = oy + peel.y;
      fxX.save(); fxX.lineCap = 'butt';
      fxX.beginPath(); fxX.moveTo(x0, y0); fxX.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 26, x1, y1);
      fxX.strokeStyle = 'rgba(0,0,0,.25)'; fxX.lineWidth = sh + 2; fxX.stroke();
      fxX.strokeStyle = '#f3e7cc'; fxX.lineWidth = sh; fxX.stroke();
      fxX.setLineDash([sh * 0.55, sh * 0.55]); fxX.strokeStyle = '#b52a2c'; fxX.lineWidth = sh * 0.2; fxX.stroke();
      fxX.setLineDash([]);
      fxX.translate(x1, y1); fxX.fillStyle = '#f7efdd'; fxX.strokeStyle = 'rgba(0,0,0,.3)'; fxX.lineWidth = 1;
      fxX.beginPath(); fxX.roundRect ? fxX.roundRect(-20, -13, 40, 26, 5) : fxX.rect(-20, -13, 40, 26); fxX.fill(); fxX.stroke();
      fxX.restore();
    }

    // ---- the ghost hand that shows the gesture ----
    let ghost = null, gTrail = [], gT0 = 0;
    const gPath = [[-0.22, 0.62], [0.2, 0.6], [0.42, 0.44], [0.34, 0.78], [0.62, 0.52], [0.58, 0.86], [0.84, 0.64], [1.12, 0.6]];
    function drawGhostTrail() {
      const t = performance.now() - gT0, T = 3600;
      if (!ghost) return;
      let p = (t % (T + 1600)) / T;
      let x, y, down = false, alpha = 1;
      if (p > 1) { ghost.style.opacity = 0; gTrail = []; return; }
      const seg = gPath.length - 1, f = p * seg, i = Math.min(seg - 1, Math.floor(f)), u = f - i;
      const e = u * u * (3 - 2 * u);
      x = gPath[i][0] + (gPath[i + 1][0] - gPath[i][0]) * e; y = gPath[i][1] + (gPath[i + 1][1] - gPath[i][1]) * e;
      down = i >= 1 && i < seg - 1; alpha = p < 0.06 ? p / 0.06 : p > 0.92 ? (1 - p) / 0.08 : 1;
      ghost.style.opacity = alpha; ghost.style.left = (x * W - 8) + 'px'; ghost.style.top = (y * H - 4) + 'px';
      ghost.style.transform = down ? 'scale(.9) rotate(-8deg)' : 'scale(1)';
      if (down) gTrail.push([x * W, y * H, performance.now()]);
      const now = performance.now(); gTrail = gTrail.filter((q) => now - q[2] < 600);
      fxX.save(); fxX.setLineDash([2, 7]); fxX.lineCap = 'round'; fxX.lineWidth = 3;
      for (let k = 1; k < gTrail.length; k++) {
        const a = 1 - (now - gTrail[k][2]) / 600; fxX.strokeStyle = `rgba(255,248,220,${(a * 0.9).toFixed(3)})`;
        fxX.beginPath(); fxX.moveTo(ox + gTrail[k - 1][0], oy + gTrail[k - 1][1]); fxX.lineTo(ox + gTrail[k][0], oy + gTrail[k][1]); fxX.stroke();
      }
      fxX.restore();
    }

    // ---- hints ----
    function startHint(again) {
      if (RM) return;
      if (o.hint === 'breath') el.classList.add('g-breath');
      if (o.hint === 'tab') el.classList.add('g-hinting');
      if (o.hint === 'ghost') {
        if (!ghost) {
          ghost = document.createElement('div'); ghost.className = 'g-ghost';
          ghost.innerHTML = '<svg viewBox="0 0 24 28" width="34" height="40"><path d="M9 2.5c1 0 1.8.8 1.8 1.8V12l1-.2V9.6c0-1 .8-1.7 1.7-1.7s1.7.8 1.7 1.7v2.6l.9-.1v-1.4c0-.9.8-1.6 1.7-1.6s1.6.7 1.6 1.6v1.8l.6-.1c.9 0 1.6.7 1.6 1.6v5.6c0 3.9-3.1 7-7 7h-1.4c-2.2 0-4.2-1-5.5-2.8L3 17.3c-.6-.8-.4-1.9.4-2.4.7-.5 1.7-.4 2.3.3l1.5 1.7V4.3C7.2 3.3 8 2.5 9 2.5z" fill="#fff" stroke="#22130c" stroke-width="1.4" stroke-linejoin="round"/></svg>';
          el.appendChild(ghost);
        }
        ghostOn = true; gT0 = performance.now() - (again ? 0 : 0); if (!raf) raf = requestAnimationFrame(tick);
      }
    }
    function stopHint() {
      el.classList.remove('g-breath', 'g-hinting'); ghostOn = false; if (ghost) ghost.style.opacity = 0; gTrail = []; clearTimeout(hintTimer);
    }

    // ---- the paper comes off: in pieces, or in two halves along the strip ----
    function flyPiece(canvas, vx, vy, vr, delay) {
      const r = el.getBoundingClientRect(); const c = canvas; c.className = 'g-piece';
      Object.assign(c.style, { width: r.width + 'px', height: r.height + 'px', transform: `translate(${r.left}px,${r.top}px)` });
      document.body.appendChild(c);
      const kf = []; for (let i = 0; i <= 12; i++) { const t = i / 12, tt = t * 0.9; kf.push({ transform: `translate(${r.left + vx * tt}px,${r.top + vy * tt + 620 * tt * tt}px) rotate(${vr * tt}deg)`, opacity: t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4 }); }
      c.animate(kf, { duration: 950, delay, easing: 'linear', fill: 'forwards' }).onfinish = () => c.remove();
    }
    function piece(clip) {
      const c = document.createElement('canvas'); c.width = papC.width; c.height = papC.height; const x = c.getContext('2d');
      x.save(); x.scale(DPR, DPR); clip(x); x.clip(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(papC, 0, 0); x.restore(); return c;
    }
    function burst() {
      if (state !== 'closed') return; state = 'bursting'; stopHint(); el.classList.remove('g-closed', 'g-tearing');
      if (RM) { papC.style.opacity = 0; bowC.style.opacity = 0; return popLid(); }
      // a jittered 3 x 3 grid of pieces
      const xs = [0, 0.36, 0.64, 1].map((v, i) => v * W), ys = [0.2, 0.48, 0.72, 1].map((v) => v * H);
      const J = (i, n, v, s) => (i === 0 || i === n) ? v : v + rnd(-s, s);
      const grid = ys.map((y, j) => xs.map((x, i) => [J(i, 3, x, W * 0.08), J(j, 3, y, H * 0.06)]));
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
        const c = piece((x) => { x.beginPath(); q.forEach((p, k) => k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); });
        const cx = (q[0][0] + q[2][0]) / 2 - W / 2;
        flyPiece(c, cx * 3.2 + rnd(-30, 30), rnd(-260, -120), rnd(-70, 70), j * 30 + rnd(0, 60));
      }
      for (let k = 0; k < 18; k++) scrap(rnd(0.1, 0.9) * W, rnd(0.3, 0.9) * H, rnd(-200, 200), rnd(-250, -50));
      papC.style.opacity = 0;
      const bw = document.createElement('canvas'); bw.width = bowC.width; bw.height = bowC.height; bw.getContext('2d').drawImage(bowC, 0, 0); bowC.style.opacity = 0;
      flyPiece(bw, rnd(60, 120), -300, 150, 0);
      setTimeout(popLid, 420);
    }
    function split() {
      state = 'bursting'; stopHint(); el.classList.remove('g-closed', 'g-tearing'); if (tabEl) tabEl.remove(); if (arrow) arrow.remove();
      const top = piece((x) => { x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); for (let i = edgeT.length - 1; i >= 0; i--) x.lineTo(i * 3, edgeT[i]); x.closePath(); });
      const bot = piece((x) => { x.beginPath(); x.moveTo(0, H); x.lineTo(W, H); for (let i = edgeB.length - 1; i >= 0; i--) x.lineTo(i * 3, edgeB[i]); x.closePath(); });
      papC.style.opacity = 0;
      const bw = document.createElement('canvas'); bw.width = bowC.width; bw.height = bowC.height; bw.getContext('2d').drawImage(bowC, 0, 0); bowC.style.opacity = 0;
      flyPiece(top, -150, -330, -55, 0); flyPiece(bw, -110, -380, -120, 0); flyPiece(bot, 140, -60, 35, 60);
      for (let k = 0; k < 12; k++) scrap(rnd(0.1, 0.9) * W, sy + rnd(-10, 10), rnd(-200, 200), rnd(-250, -50));
      setTimeout(popLid, 420);
    }
    function popLid() {
      const r = el.getBoundingClientRect();
      if (!RM) lidC.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${W * 0.05}px,${-H * 0.32}px) rotate(-14deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${W * 0.75}px,${H * 0.25}px) rotate(48deg)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' });
      else lidC.style.opacity = 0;
      setTimeout(() => {
        state = 'open'; el.classList.add('g-open', 'g-ready'); o.onOpen && o.onOpen();
        sparkleBurst(r.left + W / 2, r.top + 0.45 * H);
        if (o.autoFirst !== false) setTimeout(next, 250);
      }, RM ? 0 : 520);
    }
    function sparkleBurst(x, y) {
      if (RM) return;
      for (let i = 0; i < 14; i++) {
        const s = document.createElement('i'); s.className = 'g-spark'; s.style.position = 'fixed'; s.style.zIndex = 52; s.style.left = x + 'px'; s.style.top = y + 'px'; s.style.opacity = 1;
        document.body.appendChild(s); const a = rnd(-Math.PI, 0), d = rnd(40, 110);
        s.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(1.3)`, opacity: 0 }], { duration: rnd(600, 1000), easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => s.remove();
      }
    }

    // ---- the rugs come out, one per click ----
    function mouth() { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 0.46 * r.height }; }
    let loading = false;
    function next() {
      if (state !== 'open' || loading) return;
      if (current) { send(current); current = null; }
      if (idx >= o.rugs.length) return;
      const rug = o.rugs[idx], i = idx++; el.classList.remove('g-ready');
      const img = new Image(); img.className = 'g-fly'; img.alt = ''; img.src = rug.src;
      // its proportions come from the picture itself, so wait until it's decoded (it was loaded ahead, so this is quick)
      const show = () => {
        loading = false;
        const ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : (rug.ratio || 1);
        const sc = o.showcase(i, rug), w = Math.min(sc.w, sc.h ? sc.h * ratio : 1e9), h = w / ratio;
        img.style.width = w + 'px'; img.style.height = h + 'px'; document.body.appendChild(img);
        const m = mouth(), from = `translate(${m.x - w / 2}px,${m.y - h / 2}px) scale(.12) rotate(-12deg)`, to = `translate(${sc.x - w / 2}px,${sc.y - h / 2}px) scale(1) rotate(0deg)`;
        const label = document.createElement('div'); label.className = 'g-label';
        label.innerHTML = `${rug.name}<small>${i + 1} / ${o.rugs.length}</small>`;
        label.style.transform = `translate(${sc.x}px,${sc.y + h / 2 + 12}px) translate(-50%,0)`; document.body.appendChild(label);
        const anim = RM ? null : img.animate([{ transform: from, opacity: 0 }, { transform: from, opacity: 1, offset: 0.1 }, { transform: to }], { duration: 720, easing: 'cubic-bezier(.2,.95,.3,1.18)', fill: 'forwards' });
        if (RM) img.style.transform = to;
        setTimeout(() => label.classList.add('on'), RM ? 0 : 380);
        o.onShow && o.onShow(i, rug);
        current = { img, label, rug, i, w, h, sc, timer: setTimeout(() => { if (current && current.i === i) { send(current); current = null; } }, (anim ? 720 : 0) + (o.hold || 1300)) };
      };
      if (img.complete && img.naturalWidth) show();
      else { loading = true; (img.decode ? img.decode() : Promise.reject()).then(show, () => img.complete ? show() : (img.onload = img.onerror = show)); }
    }
    function send(c) {
      clearTimeout(c.timer); c.label.classList.remove('on'); setTimeout(() => c.label.remove(), 300);
      const t = o.target(c.i, c.rug); if (!t) { c.img.remove(); return; }
      const tw = t.width, th = t.height, k = Math.min(tw / c.w, th / c.h);
      const x0 = c.sc.x, y0 = c.sc.y, x1 = t.left + tw / 2, y1 = t.top + th / 2;
      const cx = (x0 + x1) / 2 + (x1 > x0 ? -1 : 1) * 40, cy = Math.min(y0, y1) - 120;
      const kf = [];
      for (let s = 0; s <= 16; s++) {
        const u = s / 16, e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const x = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * cx + e * e * x1, y = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * cy + e * e * y1;
        const sc = 1 + (k - 1) * e, rot = Math.sin(e * Math.PI) * -10;
        kf.push({ transform: `translate(${x - c.w / 2}px,${y - c.h / 2}px) scale(${sc}) rotate(${rot}deg)` });
      }
      const done = () => { c.img.remove(); o.onLand && o.onLand(c.i, c.rug); if (c.i === o.rugs.length - 1) setTimeout(() => finish(), 350); };
      if (RM) return done();
      c.img.animate(kf, { duration: 760, easing: 'linear', fill: 'forwards' }).onfinish = done;
      if (idx < o.rugs.length) setTimeout(() => { if (state === 'open' && !current) { el.classList.add('g-ready'); o.onReady && o.onReady(idx); } }, 300);
    }
    function finish() {
      state = 'done'; el.classList.remove('g-open', 'g-ready');
      if (!RM) el.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.3 }, { transform: 'scale(.2) translateY(30%)', opacity: 0 }], { duration: 600, easing: 'ease-in', fill: 'forwards' });
      const r = el.getBoundingClientRect(); sparkleBurst(r.left + r.width / 2, r.top + r.height / 2);
      setTimeout(() => o.onDone && o.onDone(), RM ? 0 : 450);
    }

    o.host.appendChild(el);
    hintTimer = setTimeout(() => startHint(), o.hintDelay ?? 600);
    return { el, burst, next, get state() { return state; } };
  }

  // light snowfall on a canvas over an element (for the closing message)
  function snow(host, opts = {}) {
    const c = document.createElement('canvas'); c.className = 'g-snow'; Object.assign(c.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' });
    host.insertBefore(c, host.firstChild); const x = c.getContext('2d');
    let w = 0, h = 0, flakes = [], on = true, t0 = 0;
    const size = () => { const r = host.getBoundingClientRect(); w = r.width; h = r.height; c.width = w * DPR; c.height = h * DPR; x.setTransform(DPR, 0, 0, DPR, 0, 0); };
    size();
    const n = opts.count || Math.round(w * h / 2600);
    for (let i = 0; i < n; i++) flakes.push({ x: Math.random() * w, y: Math.random() * h - h, r: rnd(1, 2.8), v: rnd(18, 46), s: rnd(0, 6.28) });
    const tick = (t) => {
      if (!on) return; const dt = Math.min(0.05, t0 ? (t - t0) / 1000 : 0.016); t0 = t;
      x.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.v * dt; f.s += dt; f.x += Math.sin(f.s) * 10 * dt; if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.29); x.fillStyle = `rgba(255,252,244,${(0.5 + f.r / 6).toFixed(2)})`; x.fill();
      }
      requestAnimationFrame(tick);
    };
    if (!RM) requestAnimationFrame(tick);
    return { stop() { on = false; c.remove(); } };
  }

  window.DCGift = { create, snow };
})();
