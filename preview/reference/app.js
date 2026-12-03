/* Reference-fidelity browser preview. Development / design-validation tool only; the product is native SwiftUI.
 * Measurements: docs/REFERENCE_VIDEO_INDEX.md. Items marked PROVISIONAL are not visible in the footage. */
(function () {
  'use strict';
  const M = window.RefModel;
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const screen = $('#screen'), paper = $('#paper'), feed = $('#feed'), glyphs = $('#glyphs'), rail = $('#rail'), carriage = $('#carriage'),
    head = $('#head'), toolbar = $('#toolbar'), kb = $('#kb'), pop = $('#pop'), header = $('#header'), heart = $('#heart'), light = $('#light');
  const params = new URLSearchParams(location.search);
  const instant = params.get('instant') === '1';
  // Native mode = real mobile text input (hidden textarea drives the OS keyboard); the drawn keyboard is desktop-only.
  const NATIVE = params.get('input') ? params.get('input') === 'native' : window.matchMedia('(pointer: coarse)').matches;
  const SOUND_BASE = window.SOUND_BASE || 'sounds/';
  // Safe-area probe (env() is only readable through computed style)
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom) 0';
  document.body.appendChild(probe);
  const safe = () => { const c = getComputedStyle(probe); return { top: parseFloat(c.paddingTop) || 0, bottom: parseFloat(c.paddingBottom) || 0 }; };

  // ---------- state ----------
  const ARCHIVE_KEY = 'typewriter.reference.archive.v1';
  const STOCKS = ['#dcb0d0', '#efe2c3', '#f1eee8'];          // PROVISIONAL: "flower" tool cycles paper colour
  const STOCK_NAMES = ['Blush paper', 'Cream paper', 'Ivory paper'];
  const S = { items: [], seed: 5, pageId: null, view: params.get('view') === 'editor' ? 'editor' : 'home', kb: params.get('kb') !== '0', dark: params.get('mode') === 'dark',
    numeric: false, shift: null, stock: 0, lastLine: 0, lastCol: 0, find: '' };
  let G = {};                                                 // geometry (px)
  let els = [], caretEl = null, toastTimer = 0;

  function showToast(msg) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 1500);
  }

  // Deterministic procedural cotton-paper grain tile (replaces repetitive CSS dot grids)
  (function initPaperGrain() {
    try {
      const sz = 192, c = document.createElement('canvas'); c.width = c.height = sz;
      const g = c.getContext('2d'), img = g.createImageData(sz, sz), d = img.data;
      for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) {
        const n = M.noise(x * 131 + y * 977 + 19), i = (y * sz + x) * 4;
        if (n > 0.86) { d[i] = 52; d[i + 1] = 24; d[i + 2] = 40; d[i + 3] = Math.round((n - 0.86) * 260); }
        else if (n < 0.14) { d[i] = 255; d[i + 1] = 248; d[i + 2] = 252; d[i + 3] = Math.round((0.14 - n) * 240); }
      }
      g.putImageData(img, 0, 0);
      g.lineWidth = 0.6;
      for (let i = 0; i < 42; i++) {
        const x = M.noise(i * 41 + 3) * sz, y = M.noise(i * 67 + 9) * sz, a = M.noise(i * 89 + 5) * Math.PI, l = 4 + M.noise(i * 23) * 10;
        g.strokeStyle = i % 2 ? 'rgba(60,20,40,0.08)' : 'rgba(255,250,252,0.16)';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
      document.documentElement.style.setProperty('--paper-grain', `url(${c.toDataURL('image/png')})`);
    } catch (e) { /* CSS gradient fallback stays active */ }
  })();

  // ---------- layout ----------
  function viewport() {
    const vv = window.visualViewport;
    // In native mode the visible area above the OS keyboard is visualViewport.height (iOS does not shrink innerHeight).
    return { W: Math.min(window.innerWidth, 520), H: Math.round(NATIVE && vv ? vv.height : window.innerHeight), top: NATIVE && vv ? vv.offsetTop : 0 };
  }
  function geometry() {
    const vp = viewport(), W = vp.W, H = vp.H, u = W / 393, env = safe();
    const kbH = NATIVE ? 0 : Math.max(250 * u, 0.74 * W);               // the native keyboard is outside the page
    const safeTop = NATIVE ? env.top : 59 * u;
    const editor = S.view === 'editor', withKb = editor && S.kb;
    const kbTop = withKb ? H - kbH : H;
    // Reference proportions need 561 u above the keyboard; a phone browser with the OS keyboard has ~340-380 pt,
    // so vertical gaps compress (never below 0.6) while text size and horizontal proportions stay exact.
    const c = NATIVE && withKb ? Math.max(0.6, Math.min(1, kbTop / (561 * u))) : 1;
    let railY, paperTop, tbBottom;
    if (withKb) { tbBottom = kbTop - (NATIVE ? 8 : 12) * u; railY = tbBottom - 40 * u - 117 * u * c; paperTop = NATIVE ? safeTop + 56 * u : Math.max(safeTop + 70 * u, railY - 213 * u * c); }   // phone browser: paper starts right under the header (space is scarce above the OS keyboard)
    else { tbBottom = H - Math.max(28 * u, env.bottom + 12 * u); railY = H * (editor ? 0.60 : 0.62); paperTop = 0; }
    const cw = 10.45 * u;
    return { W, H, top: vp.top, u, kbH, kbTop, railY, paperTop, tbTop: tbBottom - 40 * u, tbH: 40 * u, tbBottom, cw, fs: 17.4 * u, pitch: 19 * u, safeTop, c,
      left: (W - M.MAX_COLS * cw) / 2, activeY: railY - 52 * u * (c < 1 ? Math.max(c, 0.8) : 1) - paperTop, withKb, editor };
  }

  function layout() {
    G = geometry(); const u = G.u;
    document.documentElement.style.setProperty('--u', u + 'px');
    screen.style.width = G.W + 'px'; screen.style.height = G.H + 'px'; screen.style.left = (window.innerWidth - G.W) / 2 + 'px'; screen.style.top = G.top + 'px';
    kb.style.display = NATIVE ? 'none' : '';
    screen.classList.toggle('home', S.view === 'home'); screen.classList.toggle('dark', S.dark);
    screen.classList.toggle('typed', S.items.length > 0);
    paper.style.top = G.paperTop + 'px'; paper.style.height = (G.withKb ? G.kbTop : G.H) - G.paperTop + 'px';
    if (G.editor && !G.withKb) paper.style.borderRadius = '0';
    else if (G.editor) paper.style.borderRadius = ''; else paper.style.borderRadius = '';
    rail.style.top = G.railY + 'px'; carriage.style.top = G.railY + 'px';
    toolbar.style.top = G.tbTop + 'px'; toolbar.style.height = G.tbH + 'px'; toolbar.style.left = 16 * u + 'px'; toolbar.style.right = 16 * u + 'px';
    kb.style.top = G.kbTop + 'px'; kb.style.height = G.kbH + 'px'; kb.className = S.dark ? 'dark' : 'light';
    header.style.top = G.safeTop + 13 * u + 'px'; header.style.padding = `0 ${38 * u}px`; header.style.height = 48 * u + 'px'; header.style.marginTop = -4 * u + 'px';
    // home furniture
    $('#homeTitle').style.cssText = `left:${34 * u}px;top:${118 * u}px`; $('#homeSub').style.cssText = `left:${34 * u}px;top:${136 * u}px`;
    $('#plus').style.cssText = `left:${G.W / 2}px;top:${G.railY - 66 * u}px`;
    const cont = $('#continue');
    if (cont) cont.style.cssText = `left:${G.W / 2}px;top:${G.railY + 72 * u}px`;
    const shareMenu = $('#sharemenu');
    if (shareMenu) shareMenu.style.top = G.safeTop + 56 * u + 'px';
    const findBar = $('#findbar');
    if (findBar) findBar.style.top = G.tbTop - 48 * u + 'px';
    const ph = $('#placeholder'); ph.style.top = '0';
    ph.querySelector('small').style.cssText = `left:${G.W / 2 - 38 * u}px;top:${G.railY - G.paperTop - 96 * u}px`;
    ph.querySelector('span').style.cssText = `left:${G.W / 2 - 42 * u}px;top:${G.railY - G.paperTop - 62 * u}px`;
    // lamp cone
    light.setAttribute('viewBox', `0 0 ${G.W} ${(G.withKb ? G.kbTop : G.H) - G.paperTop}`);
    document.getElementById('lg').setAttribute('r', 230 * u);
    heart.setAttribute('d', conePath(u, G.railY - G.paperTop));
    feed.style.top = '0'; paper.style.setProperty('--ink', '#1d141a');
    paper.style.backgroundColor = S.view === 'home' || S.dark ? '' : STOCKS[S.stock];
    buildKeyboard(); renderText(true); placeCarriage(true); counter();
  }

  /** Lamp light: a V-shaped cone with its apex on the print head; half-width = 12.4*sqrt(h) (measured, in px at u=1). */
  function conePath(u, apexY) {
    const top = apexY + 12 * u, pts = [];
    for (let h = 0; h <= top; h += Math.max(6 * u, top / 40)) { const t = h / top, lobe = t > 0.78 ? 1 - 0.42 * Math.pow((t - 0.78) / 0.22, 1.6) : 1; pts.push([-12.4 * Math.sqrt(h / u) * u * lobe, -h]); }
    const L = pts.map((p) => p.join(',')).join(' L'), R = pts.slice().reverse().map((p) => [-p[0], p[1]].join(',')).join(' L');
    return `M0,-2 L${L} L${R} Z`;
  }

  // ---------- text ----------
  function findMatchMask() {
    const q = (S.find || '').trim().toLowerCase();
    const mask = new Uint8Array(S.items.length);
    if (!q) return { mask, count: 0 };
    const text = S.items.map((g) => g.toLowerCase());
    const qg = M.graphemes(q);
    if (!qg.length || qg.length > text.length) return { mask, count: 0 };
    let count = 0;
    for (let i = 0; i <= text.length - qg.length; i++) {
      let ok = true;
      for (let j = 0; j < qg.length; j++) if (text[i + j] !== qg[j]) { ok = false; break; }
      if (ok) { count++; for (let j = 0; j < qg.length; j++) mask[i + j] = 1; }
    }
    return { mask, count };
  }

  function renderText(force) {
    const L = M.layout(S.items), pitch = G.pitch;
    const { mask, count } = findMatchMask();
    const fc = $('#findCount'); if (fc) fc.textContent = S.find ? `${count} ${count === 1 ? 'hit' : 'hits'}` : '0';
    let word = 0;
    while (els.length > S.items.length) els.pop().remove();
    for (let i = 0; i < S.items.length; i++) {
      const g = S.items[i], c = L.cells[i];
      if (g === ' ' || g === '\n') { word++; if (els[i]) { els[i].style.display = 'none'; els[i].classList.remove('hit'); } else { els[i] = document.createElement('div'); els[i].className = 'g'; els[i].style.display = 'none'; glyphs.appendChild(els[i]); } continue; }
      let e = els[i];
      if (!e) { e = els[i] = document.createElement('div'); e.className = 'g'; glyphs.appendChild(e); e.dataset.fresh = '1'; }
      if (e.textContent !== g) e.textContent = g;
      e.classList.toggle('hit', mask[i] === 1);
      const k = M.ink(S.seed, word, i);
      e.style.display = ''; e.style.fontSize = G.fs + 'px'; e.style.lineHeight = pitch + 'px'; e.style.height = pitch + 'px'; e.style.width = c.w * G.cw + 'px';
      e.style.left = G.left + c.col * G.cw + k.dx * G.u + 'px'; e.style.top = c.line * pitch - pitch / 2 + k.dy * G.u + 'px';
      e.style.transform = `rotate(${k.rot}deg)`; e.style.textShadow = `${0.5 * G.u}px ${0.3 * G.u}px 0 rgba(29,20,26,${k.density * 0.3})`;
      if (e.dataset.fresh && !force && !instant) { e.style.opacity = 0; setTimeout(() => { e.style.opacity = k.density; }, 40); } else e.style.opacity = k.density;
      delete e.dataset.fresh;
    }
    // caret = underscore after the last glyph (observed)
    if (!caretEl) { caretEl = document.createElement('div'); caretEl.className = 'g caret'; caretEl.textContent = '_'; glyphs.appendChild(caretEl); }
    caretEl.style.fontSize = G.fs + 'px'; caretEl.style.lineHeight = pitch + 'px'; caretEl.style.height = pitch + 'px'; caretEl.style.width = G.cw + 'px';
    caretEl.style.left = G.left + L.caret.col * G.cw + 'px'; caretEl.style.top = L.caret.line * pitch - pitch / 2 + 'px';
    caretEl.style.display = S.view === 'editor' && S.items.length ? '' : 'none';
    const lineChanged = L.caret.line !== S.lastLine;
    feed.style.transitionDuration = instant || force ? '0s' : '.2s';        // paper feed: ~0.2 s ease-in-out (estimated)
    feed.style.transform = `translateY(${G.activeY - L.caret.line * pitch}px)`;
    S.caret = L.caret; S.lineChanged = lineChanged; S.lastLine = L.caret.line;
    screen.classList.toggle('typed', S.items.length > 0);
  }

  function placeCarriage(force, kind) {
    // Empty page / home: the carriage rests centred (observed at 1.0-3.5 s); it moves to the margin once typing starts.
    const x = S.items.length === 0 ? G.W / 2 : G.left + (S.caret.col + 0.5) * G.cw;
    const dur = instant || force ? 0 : kind === 'return' ? 260 : 90;                 // step ~0.09 s (measured), return ~0.26 s (estimated)
    carriage.style.transition = `top .38s cubic-bezier(.3,0,.2,1), transform ${dur}ms cubic-bezier(.2,.8,.3,1)`;
    carriage.style.transform = `translateX(${x}px)`;
    heart.style.transition = `transform ${dur}ms cubic-bezier(.2,.8,.3,1)`;
    heart.style.transform = `translate(${x}px, ${G.railY - G.paperTop - 5 * G.u}px)`;
  }

  function counter() { $('#counter').textContent = `${S.items.length.toLocaleString('en-US')} / ${M.LIMIT.toLocaleString('en-US')}`; }

  // Print-head hop: rises ~18u toward the text line, prints at the apex, returns. ~0.12 s total (measured: 4 frames @ 30 fps).
  function hop() {
    if (instant) return;
    head.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-18 * G.u}px)`, offset: .34 }, { transform: `translateY(${-18 * G.u}px)`, offset: .56 }, { transform: 'translateY(0)' }],
      { duration: 120, easing: 'cubic-bezier(.3,.7,.4,1)' });
    const d = $('.dot.d1'); d.classList.add('hit'); setTimeout(() => d.classList.remove('hit'), 220);   // dot colour change: PROVISIONAL meaning
  }

  // ---------- input ----------
  function autoShift() {
    if (S.shift !== null) return S.shift;
    const t = S.items; if (!t.length) return true;
    const last = t[t.length - 1]; if (last === '\n') return true;
    if (last === ' ') { let k = t.length - 2; while (k >= 0 && t[k] === ' ') k--; return k >= 0 && '.!?'.includes(t[k]); }
    return false;
  }
  function insert(g, kind) {
    if (S.view !== 'editor') return;
    if (S.items.length >= M.LIMIT) return;
    const before = S.lastLine;
    S.items.push(g); renderText(false);
    if (g !== ' ' && g !== '\n') hop();
    Snd.play(g === ' ' ? 'space' : g === '\n' ? 'tick' : 'key');
    placeCarriage(false, S.caret.line !== before ? 'return' : kind);
    S.shift = null; counter(); keyboardLabels(); save();
  }
  function backspace() {
    if (S.view !== 'editor' || !S.items.length) return;
    S.items.pop(); Snd.play('tick'); renderText(false); placeCarriage(false); S.shift = null; counter(); keyboardLabels(); save();
  }
  window.addEventListener('keydown', (e) => {
    if (NATIVE || e.metaKey || e.ctrlKey || e.altKey || S.view !== 'editor') return;
    if (e.target && (e.target.id === 'findInput' || e.target.id === 'ti')) return;
    if (!$('#archive').hidden) { if (e.key === 'Escape') { closeArchive(); e.preventDefault(); } return; }
    if (e.key === 'Enter') insert('\n'); else if (e.key === 'Backspace') backspace();
    else if (e.key === 'Escape') { S.kb = !S.kb; layout(); }
    else if (e.key.length === 1 || [...e.key].length === 1) M.graphemes(e.key).forEach((g) => insert(g));
    else return; e.preventDefault();
  });

  // ---------- keyboard (approximation of the iOS system keyboard; preview only) ----------
  const ALPHA = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], NUM = ['1234567890', '-/:;()$&@"', '.,?!\''];
  function buildKeyboard() {
    kb.innerHTML = ''; const u = G.u, W = G.W, gap = 5.5 * u, kh = 42 * u, rowGap = 11 * u, top = 12 * u;
    const rows = S.numeric ? NUM : ALPHA, kw = (W - 7 * u - 9 * gap) / 10;
    const add = (label, x, y, w, cls, fn, svg) => {
      const k = document.createElement('div'); k.className = 'key ' + (cls || ''); k.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:kh`.replace('kh', kh + 'px');
      if (svg) k.innerHTML = svg; else k.textContent = label; k.dataset.label = label;
      k.addEventListener('pointerdown', (ev) => { ev.preventDefault(); k.classList.add('down'); showPop(k, label, cls); fn(); });
      const up = () => { k.classList.remove('down'); pop.style.display = 'none'; }; k.addEventListener('pointerup', up); k.addEventListener('pointerleave', up); kb.appendChild(k); return k;
    };
    const rowX = (n) => (W - (n * kw + (n - 1) * gap)) / 2;
    rows.forEach((r, ri) => {
      const n = r.length, y = top + ri * (kh + rowGap);
      if (ri === 2) { // shift/delete flank the third row
        const sw = 46 * u, x0 = (W - (7 * kw + 6 * gap)) / 2 - sw - gap - 3 * u;
        if (!S.numeric) add('shift', 3.5 * u, y, sw, 'sp sm', () => { S.shift = !autoShift(); keyboardLabels(); }, '<svg viewBox="0 0 24 24"><path d="M12 4l8 9h-5v6H9v-6H4z"/></svg>');
        else add('#+=', 3.5 * u, y, sw, 'sp sm', () => {});
        const cnt = r.length, tw = cnt * kw + (cnt - 1) * gap, sx = (W - tw) / 2;
        [...r].forEach((c, i) => add(c, sx + i * (kw + gap), y, kw, '', () => typeKey(c)));
        add('delete', W - 3.5 * u - sw, y, sw, 'sp', () => backspace(), '<svg viewBox="0 0 24 24"><path d="M9 6h11v12H9l-6-6z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>');
      } else [...r].forEach((c, i) => add(c, rowX(n) + i * (kw + gap), y, kw, '', () => typeKey(c)));
    });
    const y4 = top + 3 * (kh + rowGap), sm = 44 * u, retW = 88 * u, spW = W - 7 * u - sm - retW - gap * 2;
    add(S.numeric ? 'ABC' : '123', 3.5 * u, y4, sm, 'sp sm', () => { S.numeric = !S.numeric; buildKeyboard(); });
    add('space', 3.5 * u + sm + gap, y4, spW, '', () => insert(' '));
    add('return', W - 3.5 * u - retW, y4, retW, 'sp sm', () => insert('\n'));
    keyboardLabels();
  }
  function typeKey(c) { insert(/[a-z]/.test(c) && autoShift() ? c.toUpperCase() : c); }
  function keyboardLabels() {
    const up = autoShift();
    kb.querySelectorAll('.key').forEach((k) => { const l = k.dataset.label; if (l && /^[a-z]$/.test(l)) k.textContent = up ? l.toUpperCase() : l; });
  }
  function showPop(k, label, cls) {
    if (!/^[a-z0-9.,?!'"\-\/:;()$&@]$/.test(label)) return; const r = k.getBoundingClientRect(), s = screen.getBoundingClientRect(), u = G.u;
    pop.textContent = autoShift() && /[a-z]/.test(label) ? label.toUpperCase() : label; pop.className = S.dark ? 'dark' : '';
    pop.style.cssText = `display:block;width:${r.width + 18 * u}px;height:${r.height * 1.35}px;line-height:${r.height * 1.2}px;left:${r.left - s.left - 9 * u}px;top:${r.top - s.top - r.height * 1.25}px`;
    pop.style.fontSize = 32 * u + 'px';
  }

  // ---------- local pages archive ----------
  function makeId() { return 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6); }
  function loadArchive() {
    let data = { activeId: null, pages: [] };
    try {
      const raw = JSON.parse(localStorage.getItem(ARCHIVE_KEY) || 'null');
      if (raw && Array.isArray(raw.pages)) data = { activeId: raw.activeId || null, pages: raw.pages.filter((p) => p && typeof p.text === 'string') };
    } catch (e) { /* ignore */ }
    if (!data.pages.length) {
      try {
        const legacy = localStorage.getItem('ref-text') || '';
        if (legacy) {
          const id = makeId();
          data = { activeId: id, pages: [{ id, text: legacy, stock: 0, dark: false, seed: 5, updatedAt: Date.now() }] };
          localStorage.setItem(ARCHIVE_KEY, JSON.stringify(data));
        }
      } catch (e) { /* ignore */ }
    }
    return data;
  }
  function saveArchive(data) {
    try { localStorage.setItem(ARCHIVE_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  }
  function syncHomeArchive() {
    const data = loadArchive();
    const n = data.pages.filter((p) => p.text.length > 0).length;
    const sub = $('#homeSub'), cont = $('#continue');
    if (sub) sub.textContent = n ? `${n} saved ${n === 1 ? 'page' : 'pages'}.` : 'nothing written yet.';
    if (cont) cont.hidden = n === 0;
  }
  function save() {
    const text = S.items.join('');
    try { localStorage.setItem('ref-text', text); } catch (e) { /* ignore */ }
    const data = loadArchive();
    if (!S.pageId) {
      if (!text) { syncHomeArchive(); return; }
      S.pageId = makeId();
    }
    const idx = data.pages.findIndex((p) => p.id === S.pageId);
    const entry = { id: S.pageId, text, stock: S.stock, dark: S.dark, seed: S.seed, updatedAt: Date.now() };
    if (!text) {
      if (idx >= 0) data.pages.splice(idx, 1);
      data.activeId = data.pages[0] ? data.pages[0].id : null;
    } else if (idx >= 0) {
      data.pages[idx] = entry; data.activeId = S.pageId;
    } else {
      data.pages.unshift(entry); data.activeId = S.pageId;
    }
    if (data.pages.length > 40) data.pages.length = 40;
    saveArchive(data); syncHomeArchive();
  }
  function fmtTime(ts) {
    try { return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' · ' + new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function openArchive() {
    const list = $('#archList'), data = loadArchive();
    list.textContent = '';
    const pages = data.pages.filter((p) => p.text.length > 0).sort((a, b) => b.updatedAt - a.updatedAt);
    if (!pages.length) {
      const empty = document.createElement('div'); empty.className = 'arch-empty';
      empty.textContent = 'No saved pages yet.\nType on a sheet to archive it locally.'; list.appendChild(empty);
    } else {
      pages.forEach((p) => {
        const row = document.createElement('div'); row.className = 'arch-item' + (p.id === S.pageId ? ' cur' : '');
        const openBtn = document.createElement('button'); openBtn.type = 'button'; openBtn.className = 'arch-open';
        const snip = document.createElement('div'); snip.className = 'arch-snip'; snip.textContent = p.text.replace(/\s+/g, ' ').trim() || '(blank)';
        const meta = document.createElement('div'); meta.className = 'arch-meta';
        const sw = document.createElement('i'); sw.className = 'arch-swatch'; sw.style.background = STOCKS[p.stock || 0] || STOCKS[0];
        const info = document.createElement('span'); info.textContent = `${M.graphemes(p.text).length} chars · ${fmtTime(p.updatedAt)}`;
        meta.append(sw, info); openBtn.append(snip, meta);
        openBtn.onclick = () => { closeArchive(); loadPageIntoEditor(p); };
        const del = document.createElement('button'); del.type = 'button'; del.className = 'arch-del'; del.innerHTML = '&times;'; del.setAttribute('aria-label', 'Delete page');
        del.onclick = () => {
          const d = loadArchive(); d.pages = d.pages.filter((x) => x.id !== p.id);
          if (S.pageId === p.id) S.pageId = null;
          saveArchive(d); openArchive(); syncHomeArchive();
        };
        row.append(openBtn, del); list.appendChild(row);
      });
    }
    $('#archive').hidden = false;
  }
  function closeArchive() { $('#archive').hidden = true; }
  function loadPageIntoEditor(p) {
    S.pageId = p.id; S.seed = p.seed || 5; S.stock = p.stock || 0; S.dark = !!p.dark;
    S.items = M.graphemes(p.text).slice(0, M.LIMIT); S.lastLine = 0; S.find = '';
    if ($('#findbar')) $('#findbar').hidden = true;
    ta.value = S.items.join(''); S.view = 'editor';
    if (NATIVE) { S.kb = true; ta.focus({ preventScroll: true }); layout(); }
    else { S.kb = true; layout(); }
  }

  // ---------- PNG export ----------
  function renderExportCanvas() {
    const W = 786, H = 1120, u = 2;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = S.dark ? '#4b3a46' : STOCKS[S.stock];
    g.fillRect(0, 0, W, H);
    if (S.dark) {
      const grad = g.createRadialGradient(W * 0.5, H * 0.85, 10, W * 0.5, H * 0.48, 520);
      grad.addColorStop(0, 'rgba(255,185,182,0.88)'); grad.addColorStop(0.55, 'rgba(240,163,173,0.45)'); grad.addColorStop(1, 'rgba(75,58,70,0)');
      g.fillStyle = grad; g.fillRect(0, 0, W, H);
    }
    for (let i = 0; i < 1800; i++) {
      const x = M.noise(i * 17 + S.seed) * W, y = M.noise(i * 31 + S.seed) * H;
      g.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${S.dark ? 0.08 : 0.2})` : `rgba(60,20,40,${S.dark ? 0.14 : 0.1})`;
      g.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    const L = M.layout(S.items);
    const cw = 10.45 * u, fs = 17.4 * u, pitch = 19 * u, left = (W - M.MAX_COLS * cw) / 2;
    const topMargin = Math.max(76, Math.min(180, (H - L.lineCount * pitch) / 2));
    g.font = `400 ${fs}px "Courier Prime","Special Elite","American Typewriter","Courier New",Courier,monospace`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let word = 0;
    for (let i = 0; i < S.items.length; i++) {
      const ch = S.items[i], cell = L.cells[i];
      if (ch === ' ' || ch === '\n') { word++; continue; }
      const y = topMargin + cell.line * pitch;
      if (y > H - 48) break;
      const k = M.ink(S.seed, word, i);
      const x = left + (cell.col + cell.w * 0.5) * cw + k.dx * u;
      g.save(); g.translate(x, y + k.dy * u); g.rotate((k.rot * Math.PI) / 180);
      g.fillStyle = S.dark ? `rgba(30,18,25,${k.density * 0.35})` : `rgba(29,20,26,${k.density * 0.3})`;
      g.fillText(ch, 0.5 * u, 0.3 * u);
      g.fillStyle = S.dark ? `rgba(30,18,25,${k.density})` : `rgba(42,27,35,${k.density})`;
      g.fillText(ch, 0, 0); g.restore();
    }
    return c;
  }
  function exportPng(shareMode) {
    const c = renderExportCanvas(), name = 'typewriter-' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '') + '.png';
    c.toBlob(async (blob) => {
      if (!blob) return;
      if (shareMode && navigator.canShare && typeof File === 'function') {
        try { const f = new File([blob], name, { type: 'image/png' }); if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } }
        catch (e) { return; }
      }
      const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('PNG saved');
    }, 'image/png');
  }

  // ---------- toolbar / header / home ----------
  function go(view) { S.view = view; if ($('#sharemenu')) $('#sharemenu').hidden = true; if ($('#findbar')) $('#findbar').hidden = true; S.find = ''; if (view === 'home') { S.kb = true; ta.blur(); syncHomeArchive(); } layout(); }
  function openEditor() {
    if (S.items.length) save();
    S.pageId = null; S.seed = Math.floor(Math.random() * 900) + 1;
    S.items = []; S.lastLine = 0; S.find = ''; ta.value = ''; renderText(true); S.view = 'editor';
    if (NATIVE) { S.kb = true; ta.focus({ preventScroll: true }); layout(); }          // focus must happen inside the tap for iOS to show the keyboard
    else { S.kb = false; layout(); setTimeout(() => { S.kb = true; layout(); }, instant ? 0 : 420); }   // desktop: keyboard rises ~0.4 s after opening
  }
  $('#plus').addEventListener('click', openEditor);
  if ($('#continue')) $('#continue').addEventListener('click', () => {
    const pages = loadArchive().pages.filter((p) => p.text.length > 0).sort((a, b) => b.updatedAt - a.updatedAt);
    if (pages.length) loadPageIntoEditor(pages[0]); else openEditor();
  });
  $('#back').addEventListener('click', () => go('home'));
  $('#share').addEventListener('click', (e) => {
    e.stopPropagation();
    const menu = $('#sharemenu');
    const nat = menu.querySelector('[data-export="native"]');
    if (nat) nat.hidden = !(navigator.share);
    menu.hidden = !menu.hidden;
  });
  $('#sharemenu').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-export]'); if (!btn) return;
    $('#sharemenu').hidden = true;
    const text = S.items.join('');
    switch (btn.dataset.export) {
      case 'png': exportPng(false); break;
      case 'txt': {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = 'page.txt'; a.click();
        showToast('Text saved'); break;
      }
      case 'copy':
        try { await navigator.clipboard.writeText(text); showToast('Copied'); } catch (err) { showToast('Copy unavailable'); }
        break;
      case 'native': exportPng(true); break;
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#sharemenu, #share')) $('#sharemenu').hidden = true; });
  toolbar.addEventListener('click', (e) => {
    const b = e.target.closest('.t'); if (!b) return;
    switch (b.dataset.id) {
      case 'lamp': S.dark = !S.dark; layout(); save(); break;                             // PROVISIONAL mapping: lamp toggles the dark/light mode
      case 'collapse': S.kb = !S.kb; if (NATIVE) { if (S.kb) ta.focus({ preventScroll: true }); else ta.blur(); } layout(); break;   // PROVISIONAL
      case 'paper': S.stock = (S.stock + 1) % STOCKS.length; layout(); save(); showToast(STOCK_NAMES[S.stock]); break;            // PROVISIONAL
      case 'new': if (S.items.length) { save(); showToast('Saved to archive'); } S.pageId = null; S.seed = Math.floor(Math.random() * 900) + 1; S.items = []; S.lastLine = 0; ta.value = ''; renderText(true); placeCarriage(true); counter(); break; // PROVISIONAL
      case 'box': openArchive(); break;                                                  // PROVISIONAL
      case 'find': {
        const fb = $('#findbar'); fb.hidden = !fb.hidden;
        if (!fb.hidden) { $('#findInput').focus(); } else { S.find = ''; renderText(true); }
        break;
      }
      case 'knob': Snd.toggle(); b.classList.toggle('muted', !Snd.on); break;            // PROVISIONAL: sound on/off (function not visible in footage)
      default: break;
    }
  });
  $('#findInput').addEventListener('input', (e) => { S.find = e.target.value; renderText(true); });
  $('#findClose').addEventListener('click', () => { $('#findbar').hidden = true; S.find = ''; $('#findInput').value = ''; renderText(true); });
  $('#archClose').addEventListener('click', closeArchive);
  $('#archNew').addEventListener('click', () => { closeArchive(); openEditor(); });
  $$('#tabs .tab').forEach((t) => t.addEventListener('click', () => {
    if (t.dataset.tab === 'pages') openArchive();
    else if (t.dataset.tab === 'studio') { const m = $('#modes'); if (m) m.click(); else showToast('Digital Writing Studio'); }
  }));
  paper.addEventListener('click', () => { if (NATIVE && S.view === 'editor' && !S.kb) { S.kb = true; ta.focus({ preventScroll: true }); layout(); } });

  // ---------- native mobile text input (hidden textarea; OS keyboard, IME, autocapitalisation) ----------
  const ta = document.createElement('textarea');
  ta.id = 'ti'; ta.setAttribute('autocapitalize', 'sentences'); ta.setAttribute('autocorrect', 'off'); ta.setAttribute('autocomplete', 'off');
  ta.setAttribute('spellcheck', 'false'); ta.setAttribute('enterkeyhint', 'enter'); ta.setAttribute('aria-label', 'Writing area'); ta.rows = 1;
  document.body.appendChild(ta);
  ta.addEventListener('input', () => {
    let g = M.graphemes(ta.value);
    if (g.length > M.LIMIT) { g = g.slice(0, M.LIMIT); ta.value = g.join(''); }        // 3,000 grapheme limit, never splits a cluster
    const before = S.items.length, beforeLine = S.lastLine;
    S.items = g; renderText(false);
    const added = g.length > before, last = g[g.length - 1];
    if (added && last !== ' ' && last !== '\n') hop();
    Snd.play(!added ? 'tick' : last === ' ' ? 'space' : last === '\n' ? 'tick' : 'key');
    placeCarriage(false, S.caret.line !== beforeLine ? 'return' : undefined); counter(); save();
    if (ta.selectionStart !== ta.value.length) ta.setSelectionRange(ta.value.length, ta.value.length);   // caret is always at the end in this preview
  });
  ta.addEventListener('focus', () => ta.setSelectionRange(ta.value.length, ta.value.length));
  ta.addEventListener('blur', () => setTimeout(() => {                                                              // keyboard dismissed by the OS
    if (NATIVE && S.view === 'editor' && S.kb && document.activeElement !== ta) { S.kb = false; layout(); }
  }, 80));
  // Tapping toolbar/header buttons must not steal focus from the text input (that would close the keyboard).
  ['mousedown', 'pointerdown'].forEach((t) => [toolbar, header].forEach((el) => el.addEventListener(t, (e) => { if (NATIVE && S.kb) e.preventDefault(); })));

  // ---------- audio: Safari only starts an AudioContext after a user gesture ----------
  const Snd = {
    ctx: null, buf: {}, on: (function () { try { return localStorage.getItem('ref-sound') !== '0'; } catch (e) { return true; } })(), last: -1, unlocked: false,
    unlock() {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC || instant) return;
      if (!this.ctx) {
        this.ctx = new AC({ latencyHint: 'interactive' });
        ['key1', 'key2', 'key3', 'key4', 'tick', 'space'].forEach((n) => fetch(SOUND_BASE + n + '.wav').then((r) => r.arrayBuffer())
          .then((b) => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then((d) => { this.buf[n] = d; }).catch(() => {}));
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      if (!this.unlocked) { const b = this.ctx.createBuffer(1, 1, 22050), src = this.ctx.createBufferSource(); src.buffer = b; src.connect(this.ctx.destination); src.start(0); this.unlocked = true; }
    },
    play(kind) {
      if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
      let name = kind;
      if (kind === 'key') { let v = Math.floor(Math.random() * 4); if (v === this.last) v = (v + 1) % 4; this.last = v; name = 'key' + (v + 1); }
      const buf = this.buf[name]; if (!buf) return;
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = buf;
      src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.08; g.gain.value = 0.35;
      src.connect(g).connect(this.ctx.destination); src.start();
    },
    toggle() { this.on = !this.on; try { localStorage.setItem('ref-sound', this.on ? '1' : '0'); } catch (e) { /* ignore */ } },
  };
  document.querySelector('.t[data-id="knob"]').classList.toggle('muted', !Snd.on);
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach((t) => document.addEventListener(t, () => Snd.unlock(), { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Snd.ctx && Snd.ctx.state !== 'running') Snd.ctx.resume().catch(() => {}); });

  // ---------- keep the page still: no pinch/double-tap zoom, no rubber-banding, no context menu ----------
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault()));
  document.addEventListener('touchmove', (e) => { if (!e.target.closest('#archList')) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  let raf = 0;
  const relayout = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { window.scrollTo(0, 0); layout(); }); };
  window.addEventListener('resize', relayout); window.addEventListener('orientationchange', relayout);
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', relayout); window.visualViewport.addEventListener('scroll', relayout); }

  // ---------- test / demo API ----------
  window.__ref = {
    state: S, geometry: () => G, native: NATIVE, sound: Snd, ta,
    type(text) { M.graphemes(text).forEach((g) => (g === '\n' ? insert('\n') : insert(g))); },
    set(o) { Object.assign(S, o); layout(); },
    exportPng, openArchive,
  };
  syncHomeArchive();
  layout();
  if (params.get('archive') === '1') openArchive();
  const demo = params.get('demo'); if (demo) { S.view = 'editor'; layout(); window.__ref.type(demo); }
})();
