/* Desktop Carpet control panel. Talks to the main process through window.dc (panel-preload.cjs). */
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const dc = window.dc;

  const I18N = window.DC_I18N;
  I18N.setPlatform(dc.platform);
  if (dc.platform === 'darwin') document.documentElement.classList.add('mac');
  $('#findKey').textContent = dc.platform === 'darwin' ? '⌘F' : 'Ctrl F';

  let T = I18N.strings('en'), lang = 'en', st = null, busy = false;

  function applyStrings() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-t]').forEach((el) => { const v = T[el.dataset.t]; if (typeof v === 'string') el.textContent = v; });
    $$('[data-tp]').forEach((el) => { const v = T[el.dataset.tp]; if (typeof v === 'string') el.placeholder = v; });
    $('#findInput').placeholder = T.searchPh(RUG_COUNT);
    $('#partySub').textContent = T.partySub(RUG_COUNT);
    wn?.texts();
    $$('.coll[data-coll]').forEach((c) => { if (c.querySelector('.pack-count')) c.querySelector('.pack-count').textContent = T.found(new Set([...c.querySelectorAll('[data-style]')].map((b) => b.dataset.style)).size); });
    $$('#swatches .grid button[data-style]').forEach((b) => {
      const from = T['o_' + b.dataset.style] || '';
      let el = b.querySelector('.tile-from');
      if (!from) { el?.remove(); return; }
      if (!el) { el = document.createElement('small'); el.className = 'tile-from'; b.append(el); }
      el.textContent = from;
    });
    index = null;
    if ($('#findInput').value.trim()) runSearch();
  }

  const fmtDate = (iso) => {
    try { return new Date(iso).toLocaleDateString((I18N.LANGS[lang] || I18N.LANGS.en).locale, { year: 'numeric', month: 'long', day: 'numeric' }); } catch { return iso; }
  };
  const maskKey = (k) => (k ? k.replace(/^(DC-[A-Z0-9]{4})-[A-Z0-9]{4}-[A-Z0-9]{4}-([A-Z0-9]{4})$/i, '$1-••••-••••-$2') : '');

  function showView(name) {
    $$('#license [data-view]').forEach((v) => { v.hidden = v.dataset.view !== name; });
  }

  function buildLangSelect() {
    const sel = $('#langSel');
    sel.textContent = '';
    const auto = document.createElement('option'); auto.value = 'auto'; auto.textContent = T.langAuto; sel.append(auto);
    for (const [code, info] of Object.entries(I18N.LANGS)) {
      const o = document.createElement('option'); o.value = code; o.textContent = info.name; sel.append(o);
    }
    sel.value = st?.settings?.langSetting || 'auto';
  }

  // bytes as megabytes in the panel's language, e.g. "3.4 MB", "3,4 MB"
  function mb(n) {
    const v = n / 1e6;
    try { return new Intl.NumberFormat((I18N.LANGS[lang] || I18N.LANGS.en).locale, { style: 'unit', unit: 'megabyte', maximumFractionDigits: v < 10 ? 1 : 0 }).format(v); } catch { return v.toFixed(1) + ' MB'; }
  }

  function pct(n) {
    try { return new Intl.NumberFormat((I18N.LANGS[lang] || I18N.LANGS.en).locale, { style: 'percent' }).format(n / 100); } catch { return n + '%'; }
  }

  function render() {
    if (!st) return;
    // Update card: the download found at launch shows its progress (and how many MB), then turns into
    // "Restart and update" (saying how long that takes); after the click it keeps weaving until the app restarts.
    const U = st.update || {}, getting = U.state === 'downloading', ready = U.state === 'ready', inst = U.state === 'installing';
    const bar = $('#updBar');
    bar.hidden = !(getting || ready || inst);
    bar.classList.toggle('getting', getting);
    bar.classList.toggle('installing', inst);
    bar.style.setProperty('--p', `${getting ? U.progress || 0 : 100}%`);
    const updText = inst ? T.updInstalling : ready ? T.updReady(U.version) : getting ? T.updGetting(U.version) : '';
    if ($('#updText').textContent !== updText) $('#updText').textContent = updText;
    $('#updPct').textContent = getting ? pct(U.progress || 0) : '';
    const sub = getting ? (U.total ? T.updOf(mb(U.got || 0), mb(U.total)) : '')
      : ready ? (U.kind === 'app' || U.platform === 'darwin' ? T.updQuick : T.updSlow) : inst ? T.updInstallingTo(U.version) : '';
    if ($('#updSub').textContent !== sub) $('#updSub').textContent = sub;
    $('#updBtn').hidden = !ready;
    $('#updBtn').disabled = false;
    if (document.activeElement !== $('#langSel')) $('#langSel').value = st.settings?.langSetting || 'auto';
    const L = st.license || { state: 'checking' };
    const view = { active: 'active', offline: 'active', expired: 'expired', device_limit: 'device_limit', error: 'error', checking: 'checking' }[L.state] || 'none';
    showView(view);

    $('#licEyebrow').textContent = T.license + (L.plan ? ` · ${T[L.plan] || L.plan}` : '');
    // Simply active (nothing running out): the license folds into a small tag under the rug.
    const soon = Number.isFinite(L.daysLeft) && L.daysLeft <= 3;
    $('.side').classList.toggle('lic-quiet', view === 'active' && !soon);
    const open = $('#license').classList.contains('open');
    $('#licMore').setAttribute('aria-expanded', String(open));
    $('#licMore span').textContent = open ? T.hideDetails : T.details;

    if (view === 'active') {
      $('#keyShown').textContent = maskKey(L.key) || 'DC-••••';
      $('#keyState').innerHTML = '';
      const dot = document.createElement('span'); dot.textContent = '● ' + (L.state === 'offline' ? T.offline : T.active);
      $('#keyState').append(dot);
      $('#keyDays').textContent = Number.isFinite(L.daysLeft) ? (L.plan === 'trial' ? T.trialLeft(L.daysLeft) : T.daysLeft(L.daysLeft)) : '';
      $('#factPlan').textContent = T[L.plan] || L.plan || '—';
      $('#factUntil').textContent = L.expiresAt ? fmtDate(L.expiresAt) : '—';
      $('#factDevices').textContent = L.maxDevices ? `${L.devices ?? 1} / ${L.maxDevices}` : '—';
      $('#soonWarn').hidden = !soon;
      if (soon) $('#soonWarn').textContent = L.plan === 'trial' ? T.trialSoon(L.daysLeft) : T.soon(L.daysLeft);
      $('#extendBtn').textContent = L.plan === 'trial' ? T.choosePlan : T.extend;
    }
    if (view === 'expired') {
      const trial = L.plan === 'trial', d = L.expiresAt ? fmtDate(L.expiresAt) : '—';
      $('#expiredTitle').textContent = trial ? T.trialExpiredTitle : T.expiredTitle;
      $('#expiredLead').textContent = trial ? T.trialExpiredLead(d) : T.expiredLead(d);
      $('#renewBtn').textContent = trial ? T.choosePlan : T.renew;
    }
    if (view === 'device_limit') {
      $('#limitLead').textContent = T.limitLead(L.maxDevices ?? '?');
      const ul = $('#deviceList'); ul.textContent = '';
      (L.devices || []).forEach((d) => {
        const li = document.createElement('li'); const n = document.createElement('span'); n.textContent = d.name || 'Computer';
        const s = document.createElement('small'); s.textContent = d.lastSeen ? fmtDate(d.lastSeen) : '';
        li.append(n, s); ul.append(li);
      });
    }
    if (view === 'none' && L.reason && L.reason !== 'none') {
      setMsg($('#keyMsg'), T.reasons[L.reason] || T.reasons.unknown, 'bad');
    }

    // Rug controls
    const expiredPaid = L.state === 'expired' && L.plan !== 'trial';
    const unlocked = ['active', 'offline'].includes(L.state) || expiredPaid;
    $('#controls').classList.toggle('locked', !unlocked);
    $('#lockNote').hidden = unlocked || L.state === 'checking';
    const r = st.rug || {};
    // An expired paid key keeps Madder Red (the rest can't be picked); a key on the free plan keeps its four rugs, and the
    // others stay in view with a lock that leads to the plans.
    free = Array.isArray(st.free) ? new Set(st.free) : null;
    const allowed = (k) => (expiredPaid ? k === 'klasik' : free ? free.has(k) : true);
    const mark = (b, k) => {
      b.disabled = expiredPaid && k !== 'klasik';
      const lock = !!free && !free.has(k);
      b.classList.toggle('locked', lock);
      if (lock) b.title = T.lockedTip; else if (b.title === T.lockedTip) b.removeAttribute('title');
    };
    $$('.gallery button[data-style]').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.style === r.style)); mark(b, b.dataset.style); });
    $$('#wnStrip button').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.k === r.style)); mark(b, b.dataset.k); });
    $('#planBand').hidden = !free;
    if (free) $('#planBandText').textContent = T.planBand(RUG_COUNT);
    if (r.style !== shownStyle) {
      const first = shownStyle === null;
      shownStyle = r.style;
      const btn = $(`#swatches [data-style="${r.style}"]`);
      const coll = btn?.closest('.coll'), home = btn?.closest('.country');
      if (coll) showColl(coll.dataset.coll);
      if (home) showCountry(home.dataset.country);
      // A new pack gets the gallery once: the first time the panel opens after it arrives, it opens on that pack.
      if (featured && !featuredSeen) { featuredSeen = true; showColl(featured); try { localStorage.setItem('dc-featured', featured); } catch {} }
      // bring the rug in use into view (below the tabs, which stay on top)
      else if (btn && !btn.closest('[hidden]') && !$('.gallery').classList.contains('searching')) {
        const g = $('.gallery'), top = btn.getBoundingClientRect().top - g.getBoundingClientRect().top, tabs = $('.shelves').offsetHeight;
        if (top < tabs + 8 || top + btn.offsetHeight > g.clientHeight - 8) g.scrollTo({ top: g.scrollTop + top - tabs - 70, behavior: first ? 'auto' : 'smooth' });
      }
      if (btn) remember(r.style);
    }
    // Your rug: the two looks appear once there's a picture; their previews come from the rug window
    const own = st.own || {};
    ownThumbs = own.thumbs || null;
    $('#ownGrid').hidden = !own.has;
    $('#ownActions').hidden = !own.has;
    $('#ownPick').textContent = own.has ? T.ownAgain : T.ownPick;
    $$('#ownGrid button[data-style]').forEach((b) => { const u = thumbOf(b.dataset.style); if (b.firstElementChild.getAttribute('src') !== u) b.firstElementChild.src = u; });
    if (ownBusy && ownThumbs) { ownBusy = false; $('#ownMsg').hidden = true; }
    $('#ownDrop').classList.toggle('locked', !unlocked || expiredPaid);
    $('#ownDrop').classList.toggle('plan-lock', unlocked && !!free);   // still clickable: it leads to the plans
    $('#ownFile').disabled = !unlocked || expiredPaid || !!free;
    // On your desktop
    if (r.style && $('#nowImg').getAttribute('src') !== thumbOf(r.style)) { $('#nowImg').src = thumbOf(r.style); setShape($('#nowImg').parentElement, r.style); }
    $('#nowName').textContent = r.style ? nameOf(r.style) : '';
    $('#nowOrigin').textContent = r.style ? whereFrom(r.style) : '';
    $('#surpriseBtn').disabled = !unlocked || expiredPaid;
    const rec = recent.filter((k) => k !== r.style).slice(0, 5);
    $('#recentRow').hidden = !rec.length;
    const list = $('#recentList');
    const recKeys = rec.join(',') + '|' + lang + '|' + (ownThumbs ? ownThumbs.kendi.length : 0);
    if (list.dataset.keys !== recKeys) {
      list.dataset.keys = recKeys;
      list.replaceChildren(...rec.map((k) => {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.title = nameOf(k); b.setAttribute('aria-label', nameOf(k));
        const img = document.createElement('img'); img.src = thumbOf(k); img.alt = '';
        b.append(img); b.addEventListener('click', () => pick(k));
        return b;
      }));
    }
    list.querySelectorAll('button').forEach((b) => { b.disabled = !unlocked || (expiredPaid && b.dataset.k !== 'klasik'); b.classList.toggle('locked', !allowed(b.dataset.k)); });
    $('#patternNote').hidden = !expiredPaid;
    $$('#sizeSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === r.size)));
    $$('#weightSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === r.weight)));
    $('#tShow').checked = !r.hidden;
    $('#tTop').checked = !!st.settings?.onTop;
    $('#tLogin').checked = !!st.settings?.openAtLogin;
    $('#tStats').checked = st.settings?.stats !== false;
    $('#version').textContent = 'v' + (st.version || '1.0.0');
  }

  function setMsg(el, text, kind) {
    el.textContent = text; el.className = 'msg ' + (kind || ''); el.hidden = !text;
  }

  // ---- license actions ----
  const keyInput = $('#keyInput');
  keyInput.addEventListener('input', () => {
    // Normalise as the user types/pastes: uppercase, strip spaces.
    const pos = keyInput.selectionStart;
    keyInput.value = keyInput.value.toUpperCase().replace(/\s+/g, '');
    keyInput.setSelectionRange(pos, pos);
    keyInput.removeAttribute('aria-invalid');
    $('#keyMsg').hidden = true;
  });

  $('#keyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const key = keyInput.value.trim();
    if (!/^DC-?[A-Z0-9]{4}-?[A-Z0-9]{4}-?[A-Z0-9]{4}-?[A-Z0-9]{4}$/i.test(key)) {
      keyInput.setAttribute('aria-invalid', 'true');
      setMsg($('#keyMsg'), T.reasons.bad_key, 'bad');
      return;
    }
    busy = true;
    const go = $('#keyGo'); go.disabled = true; go.textContent = T.activating;
    try {
      const s = await dc.activate(key);
      if (s.state === 'invalid' || s.state === 'error') {
        if (s.reason !== 'trial_used') keyInput.setAttribute('aria-invalid', 'true');
        setMsg($('#keyMsg'), T.reasons[s.reason] || T.reasons.unknown, 'bad');
      }
    } finally {
      busy = false; go.disabled = false; go.textContent = T.activate;
    }
  });

  $('#lostBtn').addEventListener('click', () => { const f = $('#lostForm'); f.hidden = !f.hidden; if (!f.hidden) $('#lostEmail').focus(); });
  $('#lostForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await dc.recover($('#lostEmail').value.trim());
    if (r?.reason === 'email_disabled') setMsg($('#lostMsg'), T.lostOff, 'bad');
    else if (r?.ok) setMsg($('#lostMsg'), T.lostSent, 'good');
    else setMsg($('#lostMsg'), T.reasons[r?.reason] || T.reasons.unknown, 'bad');
  });

  $('#removeBtn').addEventListener('click', async () => { if (confirm(T.removeAsk)) await dc.deactivate(); });
  $('#recheckBtn').addEventListener('click', () => dc.recheck());
  $('#retryBtn').addEventListener('click', () => dc.recheck());
  $('#limitBack').addEventListener('click', () => dc.forget());

  // ---- rug controls ----
  $$('#swatches button[data-style]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.style)));
  // The gallery shows one collection at a time; it opens on the collection of the rug in use.
  let shownStyle = null;
  function showColl(c) {
    $$('.shelves [data-coll]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.coll === c)));
    $$('.coll[data-coll]').forEach((p) => { p.hidden = p.dataset.coll !== c; });
  }
  $$('.shelves [data-coll]').forEach((t) => t.addEventListener('click', () => { showColl(t.dataset.coll); $('.gallery').scrollTop = 0; }));
  // The newest pack (its tab says NEW).
  const featured = $('.shelves [data-new]')?.dataset.coll;
  let featuredSeen = true;
  try { featuredSeen = localStorage.getItem('dc-featured') === featured; } catch {}
  // Packs with countries (Americas, East Asia, Mediterranean): one country at a time, each pack keeping its own choice.
  function showCountry(c) {
    const scope = $(`.country-tabs [data-country="${c}"]`)?.closest('.coll');
    if (!scope) return;
    scope.querySelectorAll('.country-tabs [data-country]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.country === c)));
    scope.querySelectorAll('.country[data-country]').forEach((p) => { p.hidden = p.dataset.country !== c; });
  }
  $$('.country-tabs [data-country]').forEach((t) => t.addEventListener('click', () => showCountry(t.dataset.country)));
  $$('#sizeSeg button').forEach((b) => b.addEventListener('click', () => dc.rug('size', b.dataset.v)));
  $$('#weightSeg button').forEach((b) => b.addEventListener('click', () => dc.rug('weight', b.dataset.v)));
  $('#tShow').addEventListener('change', (e) => dc.rug(e.target.checked ? 'show' : 'hide'));
  $('#tTop').addEventListener('change', (e) => dc.setting('onTop', e.target.checked));
  $('#tLogin').addEventListener('change', (e) => dc.setting('openAtLogin', e.target.checked));
  $('#tStats').addEventListener('change', (e) => dc.setting('stats', e.target.checked));
  $('#flattenBtn').addEventListener('click', () => dc.rug('flatten'));
  $('#centerBtn').addEventListener('click', () => dc.rug('center'));
  $$('[data-url]').forEach((b) => b.addEventListener('click', () => dc.open(b.dataset.url)));
  $('#quitBtn').addEventListener('click', () => dc.quit());
  $('#langSel').addEventListener('change', (e) => dc.setting('lang', e.target.value));
  $('#updBtn').addEventListener('click', (e) => { e.target.disabled = true; dc.installUpdate(); });

  $('#licMore').addEventListener('click', () => { $('#license').classList.toggle('open'); render(); });

  // ---- what a rug is called and where it comes from ("Amalfi Lemons", "Italy · Mediterranean") ----
  const RUG_COUNT = new Set($$('#swatches [data-style]:not([data-own])').map((b) => b.dataset.style)).size;
  function nameOf(k, S = T) { return S['s_' + k] || $(`#swatches [data-style="${k}"] span`)?.textContent || k; }
  function whereFrom(k, S = T) {
    return [...new Set(placesOf(k, S))].slice(0, 2).join(' · ');
  }
  // the town (if known), the country (in packs with countries), the pack
  function placesOf(k, S = T) {
    const b = $(`#swatches [data-style="${k}"]`);
    if (!b) return [];
    const country = b.closest('.country')?.dataset.country;
    return [S['o_' + k], country && S[country], S[$(`.shelves [data-coll="${b.closest('.coll')?.dataset.coll}"] [data-t]`)?.dataset.t]].filter(Boolean).map((p) => p.replace(/\u00ad/g, '')); // soft hyphens are only for the narrow tabs
  }

  // ---- the last few rugs used, to go back to one in a click (kept on this computer) ----
  let recent = [];
  let free = null;   // the free plan's rugs while this key is limited to them (from the app), else null
  // 500 rugs: a band above the tabs, until it's closed; a small knotted rug with 500 in saffron knots
  (() => {
    const band = $('#party');
    let gone = false;
    try { gone = localStorage.getItem('dc-party500') === '1'; } catch {}
    if (gone) return;
    band.hidden = false;
    $('#partyX').addEventListener('click', () => { band.hidden = true; try { localStorage.setItem('dc-party500', '1'); } catch {} });
    const G = { 5: ['#####', '#....', '#....', '####.', '....#', '....#', '....#', '#...#', '.###.'], 0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'] };
    const cv = $('#partyRug'), x = cv.getContext('2d'), C = 33, R = 17, K = 6, ox = (cv.width - C * K) / 2, oy = (cv.height - R * K) / 2;
    const lit = (c, r) => { const gc = c - 7, gr = r - 4; if (gr < 0 || gr > 8 || gc < 0 || gc > 18) return false; const i = Math.floor(gc / 7), o = gc - i * 7; return o < 5 && G['500'[i]][gr][o] === '#'; };
    x.strokeStyle = '#e3d2ad'; x.lineWidth = 1.5;
    for (let r = 0; r < R; r++) { const y = oy + r * K + K / 2; x.beginPath(); x.moveTo(1, y); x.lineTo(ox, y); x.moveTo(ox + C * K, y); x.lineTo(cv.width - 1, y); x.stroke(); }
    for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) {
      const edge = c < 2 || r < 2 || c >= C - 2 || r >= R - 2, line = c === 2 || r === 2 || c === C - 3 || r === R - 3;
      x.fillStyle = edge ? ((c + r) % 2 ? '#f2e6cc' : '#e3d2ad') : line ? '#22130c' : lit(c, r) ? ((c + r) % 2 ? '#e7ad3c' : '#c98a22')
        : lit(c - 1, r - 1) ? '#22130c' : (c === 4 || c === C - 5) && r % 3 === 1 ? '#26325e' : (c + r) % 2 ? '#8f1b1d' : '#7a1618';
      x.beginPath(); x.roundRect(ox + c * K + 0.5, oy + r * K + 0.5, K - 1, K - 1, 2); x.fill();
    }
  })();
  // A rug that isn't a rectangle (round, oval, a half-moon, a runner, a tree…): its button in the gallery says which
  // shape, and every other picture of it (search results, the band, "On your desktop") says the same, so it's shown
  // as the rug alone on a clear ground instead of filling a rectangle.
  function setShape(el, k) { const s = $(`#swatches [data-style="${k}"]`)?.dataset.shape; if (s) el.dataset.shape = s; else delete el.dataset.shape; }

  // What's new: the rugs the last update brought, in a band above the tabs until it's closed (it comes back with the
  // next update that brings rugs), and "+12" on their pack's tab until that pack is opened
  const wn = (() => {
    const band = $('#whatsNew'), ver = band.dataset.version, pack = band.dataset.pack, keys = band.dataset.rugs.split(/\s+/).filter((k) => $(`#swatches [data-style="${k}"]`));
    let closed = false, opened = false;
    try { closed = localStorage.getItem('dc-wn') === ver; opened = localStorage.getItem('dc-wn-open') === ver; } catch {}
    const tab = $(`.shelves [data-coll="${pack}"]`);
    if (!opened && tab && keys.length) { const pill = document.createElement('i'); pill.className = 'badge plus'; pill.dir = 'ltr'; pill.textContent = '+' + keys.length; tab.append(pill); }
    tab?.addEventListener('click', () => { tab.querySelector('.badge.plus')?.remove(); try { localStorage.setItem('dc-wn-open', ver); } catch {} });
    if (closed || !keys.length) return { keys, pack, texts() {} };
    band.hidden = false; $('#party').hidden = true;
    const strip = $('#wnStrip');
    for (const k of keys) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'radio'); setShape(b, k);
      const img = document.createElement('img'); img.alt = ''; img.src = $(`#swatches [data-style="${k}"] img`).getAttribute('src');
      b.append(img, document.createElement('span'));
      b.addEventListener('click', () => pick(k));
      strip.append(b);
    }
    $('#wnX').addEventListener('click', () => { band.hidden = true; try { localStorage.setItem('dc-wn', ver); } catch {} });
    $('#wnSee').addEventListener('click', () => {
      showColl(pack); tab?.click();
      const first = $(`.coll[data-coll="${pack}"] [data-style="${keys[0]}"]`);
      const country = first?.closest('.country')?.dataset.country; if (country) showCountry(country);   // e.g. USA inside Americas
      first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    // the letter to Russian speakers: a thank-you, and "how did you find us?", answered into the contact inbox
    let ruSent = false;
    try { ruSent = localStorage.getItem('dc-ru-sent') === '1'; } catch {}
    const ruText = $('#ruText'), ruEmail = $('#ruEmail'), ruMsg = $('#ruMsg');
    try { ruEmail.value = localStorage.getItem('dc-report-email') || ''; } catch {}
    $('#ruOpen').addEventListener('click', () => { $('#ruForm').hidden = false; $('#ruOpen').hidden = true; ruText.focus(); });
    let ruBusy = false, ruOpened = Date.now();
    $('#ruForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (ruBusy) return;
      const text = ruText.value.trim(), email = ruEmail.value.trim();
      if (text.length < 3) { setMsg(ruMsg, T.reportEmpty, 'bad'); ruText.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setMsg(ruMsg, T.reportBadEmail, 'bad'); ruEmail.focus(); return; }
      ruBusy = true; $('#ruGo').disabled = true; $('#ruGo').textContent = T.reportSending; ruMsg.hidden = true;
      let r;
      try { r = await dc.report({ email, message: `[Nereden geldiniz? · RU] ${text}`, t: Date.now() - ruOpened }); } catch { r = { ok: false, error: 'network' }; }
      ruBusy = false; $('#ruGo').disabled = false; $('#ruGo').textContent = T.ruSend;
      if (r?.ok) {
        ruText.hidden = true; $('#ruForm .row').hidden = true; setMsg(ruMsg, T.ruThanks, 'good');
        try { localStorage.setItem('dc-ru-sent', '1'); localStorage.setItem('dc-report-email', email); } catch {}
        return;
      }
      setMsg(ruMsg, T[{ bad_email: 'reportBadEmail', rate_limited: 'reportRate' }[r?.error] || 'reportFail'], 'bad');
    });
    return { keys, pack, texts() {
      $('#wnLetter').hidden = lang !== 'ru' || (ruSent && $('#ruForm').hidden);
      const packName = T[pack] || pack;
      $('#wnSub').textContent = T.wnSub(keys.length, packName);
      $('#wnSee').textContent = T.wnSee(packName);
      strip.querySelectorAll('button').forEach((b) => { b.querySelector('span').textContent = nameOf(b.dataset.k); b.title = nameOf(b.dataset.k); });
    } };
  })();
  try { recent = JSON.parse(localStorage.getItem('dc-recent') || '[]').filter((k) => typeof k === 'string'); } catch {}
  function remember(k) {
    recent = [k, ...recent.filter((x) => x !== k)].filter((x) => $(`#swatches [data-style="${x}"]`)).slice(0, 6);
    try { localStorage.setItem('dc-recent', JSON.stringify(recent)); } catch {}
  }

  // ---- Surprise me: any rug you can use but the one that's down now (and not Invisible) ----
  $('#surpriseBtn').addEventListener('click', () => {
    const cur = st?.rug?.style;
    const pool = [...new Set($$('#swatches button[data-style]:not([data-own])').filter((b) => !b.disabled && !b.classList.contains('locked')).map((b) => b.dataset.style))].filter((k) => k !== cur && k !== 'gorunmez');
    if (!pool.length) return;
    const btn = $('#surpriseBtn');
    btn.classList.remove('rolling'); void btn.offsetWidth; btn.classList.add('rolling');
    dc.rug('style', pool[Math.floor(Math.random() * pool.length)]);
  });

  // ---- search: by name, place, country or pack, in the panel's language or in English ----
  const findInput = $('#findInput');
  let index = null;
  const fold = (x) => String(x || '').toLocaleLowerCase(lang).normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/\u00ad/g, '');
  function buildIndex() {
    const EN = I18N.strings('en'), seen = new Set();
    index = [];
    $$('#swatches [data-style]:not([data-own])').forEach((b) => {
      const k = b.dataset.style;
      if (seen.has(k)) return;
      seen.add(k);
      const name = nameOf(k), from = whereFrom(k);
      index.push({ k, name, from, fname: fold(name), hay: fold([name, ...placesOf(k), nameOf(k, EN), ...placesOf(k, EN)].join(' | ')) });
    });
  }
  function nameWithMark(it, words) {
    const el = document.createElement('span');
    const at = it.fname.length === it.name.length ? it.fname.indexOf(words[0]) : -1;
    if (at < 0) { el.textContent = it.name; return el; }
    const m = document.createElement('mark'); m.textContent = it.name.slice(at, at + words[0].length);
    el.append(it.name.slice(0, at), m, it.name.slice(at + words[0].length));
    return el;
  }
  function runSearch() {
    const q = findInput.value.trim();
    $('.find').classList.toggle('has-q', !!q);
    $('#findClear').hidden = !q;
    $('.gallery').classList.toggle('searching', !!q);
    $('#results').hidden = !q;
    if (!q) return;
    if (!index) buildIndex();
    const words = fold(q).split(/\s+/).filter(Boolean);
    const rank = (it) => (it.fname.startsWith(words[0]) ? 0 : words.every((w) => it.fname.includes(w)) ? 1 : 2);
    const hits = index.filter((it) => words.every((w) => it.hay.includes(w))).map((it, i) => [rank(it), i, it]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
    $('#resultsHead').textContent = hits.length ? T.found(hits.length) : T.noMatch;
    $('#resultsGrid').replaceChildren(...hits.map((it) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.style = it.k; setShape(b, it.k);
      const img = document.createElement('img'); img.src = `./thumbs/${it.k}.webp`; img.alt = '';
      const small = document.createElement('small'); small.className = 'tile-from'; small.textContent = it.from;
      b.append(img, nameWithMark(it, words), small);
      b.addEventListener('click', () => pick(it.k));
      return b;
    }));
    $('.gallery').scrollTop = 0;
    render();
  }
  findInput.addEventListener('input', runSearch);
  findInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (findInput.value) { findInput.value = ''; runSearch(); } else findInput.blur(); }
    else if (e.key === 'Enter') { e.preventDefault(); $('#resultsGrid button:not(:disabled)')?.click(); }
    else if (e.key === 'ArrowDown') { const f = $('#resultsGrid button:not(:disabled)'); if (f) { e.preventDefault(); f.focus(); } }
  });
  $('#findClear').addEventListener('click', () => { findInput.value = ''; runSearch(); findInput.focus(); });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); findInput.focus(); findInput.select(); }
  });

  // ---- report a problem: goes to the contact inbox on desktopcarpet.com ----
  const rep = $('#report'), repText = $('#reportText'), repEmail = $('#reportEmail'), repGo = $('#reportGo'), repMsg = $('#reportMsg');
  let repOpened = 0, repBusy = false;
  rep.addEventListener('toggle', () => { if (rep.open && !repOpened) repOpened = Date.now(); });
  try { repEmail.value = localStorage.getItem('dc-report-email') || ''; } catch {}
  $('#reportForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (repBusy) return;
    const message = repText.value.trim(), email = repEmail.value.trim();
    $('#reportWeb').hidden = true;
    if (message.length < 5) { setMsg(repMsg, T.reportEmpty, 'bad'); repText.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setMsg(repMsg, T.reportBadEmail, 'bad'); repEmail.focus(); return; }
    repBusy = true; repGo.disabled = true; repGo.textContent = T.reportSending; repMsg.hidden = true;
    let r;
    try { r = await dc.report({ email, message, t: Date.now() - (repOpened || 0) }); } catch { r = { ok: false, error: 'network' }; }
    repBusy = false; repGo.disabled = false; repGo.textContent = T.reportSend;
    if (r?.ok) {
      setMsg(repMsg, T.reportSent, 'good'); repText.value = '';
      try { localStorage.setItem('dc-report-email', email); } catch {}
      return;
    }
    const why = { bad_email: 'reportBadEmail', empty: 'reportEmpty', rate_limited: 'reportRate' }[r?.error] || 'reportFail';
    setMsg(repMsg, T[why], 'bad');
    if (why === 'reportFail' || why === 'reportRate') $('#reportWeb').hidden = false;
  });
  dc.onOpenReport?.(() => { rep.open = true; rep.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => repText.focus(), 250); });

  // ---- Your rug: choose (or drop) a picture; it's shrunk here and sent to the app as a JPEG ----
  let ownThumbs = null, ownBusy = false;
  function thumbOf(k) { return (ownThumbs && ownThumbs[k]) || `./thumbs/${k}.webp`; }
  async function ownTake(file) {
    if (!file) return;
    const msg = $('#ownMsg');
    let bytes = null;
    try {
      const bmp = await createImageBitmap(file);
      const f = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * f)); c.height = Math.max(1, Math.round(bmp.height * f));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);   // transparent parts woven white
      x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
      bytes = new Uint8Array(await blob.arrayBuffer());
    } catch {}
    if (!bytes || !(await dc.ownSet(bytes))) { ownBusy = false; setMsg(msg, T.ownBad, 'bad'); return; }
    ownBusy = true; setMsg(msg, T.ownWeaving, 'good');
    showColl('kendi');
  }
  $('#ownFile').addEventListener('change', (e) => { ownTake(e.target.files[0]); e.target.value = ''; });
  $('#ownDrop').addEventListener('click', () => { if (free) plans('kendi'); });
  $('#ownRemove').addEventListener('click', () => { $('#ownMsg').hidden = true; dc.ownClear(); });
  // dropping a picture anywhere on the panel uses it (and a dropped file never replaces the panel)
  const dropImage = (e) => [...(e.dataTransfer?.files || [])].find((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
  document.addEventListener('dragover', (e) => { e.preventDefault(); $('#ownDrop').classList.toggle('over', !!e.target.closest?.('#ownDrop')); });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('#ownDrop').classList.remove('over'); });
  document.addEventListener('drop', (e) => { e.preventDefault(); $('#ownDrop').classList.remove('over'); const f = dropImage(e); if (f && free) plans('kendi'); else if (f && !$('#ownDrop').classList.contains('locked')) ownTake(f); });
  dc.onOpenOwn?.(() => { showColl('kendi'); const g = $('.gallery'); g.scrollTop = 0; g.scrollIntoView({ behavior: 'smooth', block: 'start' }); });

  // The New Year present (1.33.0): the shaped rugs come wrapped. The first time the panel opens after the update a
  // present covers it, and a hand shows how to tear its paper; torn open, the New Year pack opens behind it at the new
  // shelf, a light falls on that shelf, and each click sends one rug from the present to its slot there. "Open later"
  // leaves the present waiting on the shelf. Once opened it doesn't come back.
  const GIFT_VER = '1.33.0';
  const gift = (() => {
    const shelf = $('#shapedShelf');
    let opened = true;
    try { opened = localStorage.getItem('dc-gift') === GIFT_VER; } catch {}
    if (!shelf || !window.DCGift || opened) return { show() {}, unwrap() {} };
    const slots = [...shelf.querySelectorAll('button[data-style]')];
    slots.forEach((b) => b.classList.add('g-slot'));
    const card = document.createElement('button'); card.type = 'button'; card.className = 'gift-card';
    card.innerHTML = '<svg viewBox="0 0 64 70" aria-hidden="true"><rect x="7" y="30" width="50" height="37" rx="2" fill="#a8232a"/><rect x="4" y="21" width="56" height="12" rx="2" fill="#b9282e"/><rect x="28" y="21" width="8" height="46" fill="#e2a83a"/><path d="M32 21c-6-12-20-12-17-3 2 5 11 4 17 3zm0 0c6-12 20-12 17-3-2 5-11 4-17 3z" fill="#e2a83a" stroke="#9c6418" stroke-width="1.5"/><circle cx="16" cy="45" r="2" fill="#f2e6cc"/><circle cx="46" cy="52" r="2" fill="#f2e6cc"/><circle cx="20" cy="60" r="1.6" fill="#e6b04a"/><circle cx="44" cy="39" r="1.6" fill="#e6b04a"/></svg><span class="gc-t"><b data-t="giftOpen"></b><span data-t="giftWaits"></span></span>';
    shelf.append(card);
    card.addEventListener('click', () => show());
    const pics = slots.map((b) => ({ k: b.dataset.style, b, src: `./gift/${b.dataset.style}.webp` }));
    pics.forEach((r) => { new Image().src = r.src; });   // loaded ahead, so they're ready when they come out
    let stage = null;
    const narrow = () => matchMedia('(max-width:860px)').matches;
    const text = (root) => root.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t] || ''; });
    function show() {
      if (stage) return;
      shelf.classList.remove('wrapped');
      stage = document.createElement('div'); stage.className = 'gstage';
      stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-modal', 'true'); stage.setAttribute('aria-labelledby', 'giftH');
      stage.innerHTML = '<div class="gdim"></div><div class="gspot"></div><div class="gift-host"></div><div class="gcard"><h2 id="giftH" data-t="giftTitle"></h2><p data-t="giftHow"></p>'
        + '<button type="button" class="later" data-t="giftLater"></button></div><p class="gnext" data-t="giftNext"></p>';
      text(stage); document.body.append(stage);
      const host = $('.gstage .gift-host'), spot = $('.gstage .gspot'), dim = $('.gstage .gdim'), next = $('.gstage .gnext'), side = () => $('.side').getBoundingClientRect();
      let lit = false;
      const later = () => { if (g.state !== 'closed') return; stage.remove(); stage = null; shelf.classList.add('wrapped'); removeEventListener('resize', place); };
      $('.gstage .later').addEventListener('click', later);
      stage.addEventListener('keydown', (e) => { if (e.key === 'Escape') later(); });
      // where things go once it's open: the present and the rug on show in the left column (or, in a narrow window,
      // the rug on show above the shelf and the present in the corner), the light on the shelf
      function spots() {
        if (narrow()) { const band = (innerHeight - 40) * 0.38; return { box: [Math.min(90, innerWidth * 0.16), 40 + band * 0.45, 0.5], show: { x: innerWidth * 0.6, y: 40 + band * 0.42, w: Math.min(250, innerWidth * 0.5), h: band * 0.6 } }; }
        const r = side();
        return { box: [r.left + r.width / 2, r.top + r.height * 0.8, 0.72], show: { x: r.left + r.width / 2, y: r.top + r.height * 0.32, w: Math.min(300, r.width - 30), h: Math.min(210, r.height * 0.36) } };
      }
      function place() {
        if (!lit) return;
        const sr = stage.getBoundingClientRect(), gr = shelf.getBoundingClientRect();
        const x = gr.left - sr.left - 10, y = gr.top - sr.top - 10, w = gr.width + 20, h = gr.height + 20, c = 10;
        Object.assign(spot.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
        dim.style.clipPath = `path(evenodd, "M0 0H${sr.width}V${sr.height}H0Z M${x + c} ${y}H${x + w - c}A${c} ${c} 0 0 1 ${x + w} ${y + c}V${y + h - c}A${c} ${c} 0 0 1 ${x + w - c} ${y + h}H${x + c}A${c} ${c} 0 0 1 ${x} ${y + h - c}V${y + c}A${c} ${c} 0 0 1 ${x + c} ${y}Z")`;
        const [bx, by, k] = spots().box;
        host.style.transform = `translate(${bx - innerWidth / 2}px,${by - innerHeight * 0.44}px) scale(${k})`;
        next.style.left = bx + 'px'; next.style.top = by + 253 * k / 2 + 12 + 'px';   // under the present
      }
      addEventListener('resize', place);
      // bring the new shelf into view, just under the pack tabs
      function toShelf() {
        showColl('yilbasi'); $('.gallery').scrollTop = 0;
        const h = shelf.previousElementSibling;
        if (narrow()) { const l = $('.layout'); l.scrollTop += shelf.getBoundingClientRect().top - (40 + (innerHeight - 40) * 0.38 + 24); }
        else { const g = $('.gallery'), sticky = $('.shelves').getBoundingClientRect().height; g.scrollTop = h.offsetTop - sticky - 18; }
      }
      const g = DCGift.create({
        host, size: 230, hint: 'ghost', label: T.giftLabel, autoFirst: false, hold: 1200,
        rugs: pics.map((r) => ({ ...r, name: nameOf(r.k) })),   // (gift.js reads each rug's proportions from its picture)
        onTearStart: () => $('.gstage .gcard')?.classList.add('dim'),
        showcase: () => spots().show,
        target: (i, r) => r.b.querySelector('img').getBoundingClientRect(),
        onOpen: () => {
          try { localStorage.setItem('dc-gift', GIFT_VER); } catch {}
          $('.gstage .gcard')?.remove();
          toShelf(); stage.classList.add('lit'); lit = true; place(); spot.classList.add('on'); dim.classList.add('on');
          setTimeout(() => { place(); next.classList.add('on'); g.next(); }, 850);
        },
        onShow: () => next.classList.remove('on'),
        onReady: () => next.classList.add('on'),
        onLand: (i, r) => { r.b.classList.remove('g-slot'); r.b.classList.add('g-pop'); },
        onDone: () => {
          next.remove();
          DCGift.snow(stage, { count: 140 });
          const end = document.createElement('div'); end.className = 'gend';
          const at = narrow() ? { x: innerWidth / 2, y: 40 + (innerHeight - 40) * 0.19 } : (() => { const r = side(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.42 }; })();
          end.style.left = at.x + 'px'; end.style.top = at.y + 'px';
          end.innerHTML = '<h2 data-t="giftMerry"></h2><p data-t="giftAdded"></p><button type="button" class="wn-see" data-t="giftSee"></button>';
          text(end); stage.append(end);
          const close = () => { if (!stage) return; const s0 = stage; stage = null; s0.classList.add('closing'); setTimeout(() => s0.remove(), 520); removeEventListener('resize', place); };
          end.querySelector('button').addEventListener('click', close);
          stage.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
        },
      });
      g.el.focus({ preventScroll: true });
    }
    // (a key on the free plan doesn't get the present: the shelf is simply there, its rugs locked like the others)
    const unwrap = () => { slots.forEach((b) => b.classList.remove('g-slot')); shelf.classList.remove('wrapped'); card.remove(); };
    return { show, unwrap };
  })();

  // ---- The plans: a locked rug, "Your Rug" or the free plan's band open them; once, a key that has just been limited
  // to the free plan (after using the other rugs) is told what changed. After a purchase the same key moves to the plan,
  // so the license is checked again when the panel comes back into focus.
  function pick(k) { if (free && !free.has(k)) return plans(k); dc.rug('style', k); }
  function plans(k, change) {
    const own = k === 'kendi' || k === 'kendih', rug = k && !own ? k : null;
    $('#plansRug').hidden = !rug;
    if (rug) { $('#plansImg').src = thumbOf(rug); setShape($('#plansRug'), rug); $('#plansName').textContent = nameOf(rug); }
    $('#plansH').textContent = change ? T.changeTitle : rug ? T.plansTitleRug : own ? T.plansTitleOwn : T.plansTitle;
    const names = (Intl.ListFormat ? new Intl.ListFormat(lang, { type: 'conjunction' }).format([...(free || [])].map(nameOf)) : [...(free || [])].map(nameOf).join(', '));
    $('#plansLead').hidden = !change;
    if (change) $('#plansLead').textContent = T.changeLead(names, RUG_COUNT - (free ? free.size : 4));
    $('#plansB1').textContent = T.plansB1(RUG_COUNT);
    $('#plansLater').textContent = change ? T.changeOk : T.plansLater;
    $('#plans').hidden = false;
    $('#plansSee').focus({ preventScroll: true, focusVisible: false });
  }
  const plansClose = () => { $('#plans').hidden = true; };
  $('#plansSee').addEventListener('click', () => { dc.open('pricing'); plansClose(); });
  $('#plansLater').addEventListener('click', plansClose);
  $('#plansCheck').addEventListener('click', () => { dc.recheck(); plansClose(); });
  $('#plans').addEventListener('click', (e) => { if (e.target === e.currentTarget) plansClose(); });
  $('#plans').addEventListener('keydown', (e) => { if (e.key === 'Escape') plansClose(); });
  $('#planBandBtn').addEventListener('click', () => plans(null));
  function plansNews() {
    let seen = false; try { seen = localStorage.getItem('dc-plans-news') === '1'; } catch {}
    if (seen || !free) return;
    try { localStorage.setItem('dc-plans-news', '1'); } catch {}
    if (recent.some((k) => !free.has(k))) plans(null, true);   // only for someone who had been using the other rugs
  }
  let recheckAt = 0;
  addEventListener('focus', () => { if (free && Date.now() - recheckAt > 30000) { recheckAt = Date.now(); dc.recheck(); } });

  dc.onState((s) => {
    const first = !st;
    st = s;
    if (first || s.lang !== lang) { lang = I18N.LANGS[s.lang] ? s.lang : 'en'; T = I18N.strings(lang); applyStrings(); buildLangSelect(); window.__t_trial_used = T.reasons.trial_used; }
    render();
    if (first) { if (free) gift.unwrap(); else gift.show(); }
    if (free) plansNews();
  });
  dc.ready();
})();
