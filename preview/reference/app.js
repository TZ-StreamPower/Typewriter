/* Reference-fidelity browser preview. Development / design-validation tool only; the product is native SwiftUI.
 * Measurements: docs/REFERENCE_VIDEO_INDEX.md. Items marked PROVISIONAL are not visible in the footage. */
(function () {
  'use strict';
  const M = window.RefModel;
  const $ = (s) => document.querySelector(s);
  const screen = $('#screen'), paper = $('#paper'), feed = $('#feed'), glyphs = $('#glyphs'), rail = $('#rail'), carriage = $('#carriage'),
    head = $('#head'), toolbar = $('#toolbar'), kb = $('#kb'), pop = $('#pop'), header = $('#header'), heart = $('#heart'), light = $('#light');
  const params = new URLSearchParams(location.search);
  const instant = params.get('instant') === '1';

  // ---------- state ----------
  const S = { items: [], seed: 5, view: params.get('view') === 'editor' ? 'editor' : 'home', kb: params.get('kb') !== '0', dark: params.get('mode') === 'dark',
    numeric: false, shift: null, stock: 0, lastLine: 0, lastCol: 0 };
  const STOCKS = ['#dcb0d0', '#efe2c3', '#f1eee8'];          // PROVISIONAL: "flower" tool cycles paper colour
  let G = {};                                                 // geometry (px)
  let els = [], caretEl = null;

  // ---------- layout ----------
  function geometry() {
    const W = Math.min(window.innerWidth, 520), H = window.innerHeight, u = W / 393;
    const kbH = Math.max(250 * u, 0.74 * W), safeTop = 59 * u;
    const editor = S.view === 'editor', withKb = editor && S.kb;
    const kbTop = withKb ? H - kbH : H;
    let railY, paperTop, tbBottom;
    if (withKb) { tbBottom = kbTop - 12 * u; railY = tbBottom - 40 * u - 117 * u; paperTop = Math.max(safeTop + 70 * u, railY - 213 * u); }
    else { tbBottom = H - 28 * u; railY = H * (editor ? 0.60 : 0.62); paperTop = 0; }
    const cw = 10.45 * u;
    return { W, H, u, kbH, kbTop, railY, paperTop, tbTop: tbBottom - 40 * u, tbH: 40 * u, tbBottom, cw, fs: 17.4 * u, pitch: 19 * u,
      left: (W - M.MAX_COLS * cw) / 2, activeY: railY - 52 * u - paperTop, withKb, editor };
  }

  function layout() {
    G = geometry(); const u = G.u;
    document.documentElement.style.setProperty('--u', u + 'px');
    screen.style.width = G.W + 'px'; screen.style.height = G.H + 'px';
    screen.classList.toggle('home', S.view === 'home'); screen.classList.toggle('dark', S.dark);
    screen.classList.toggle('typed', S.items.length > 0);
    paper.style.top = G.paperTop + 'px'; paper.style.height = (G.withKb ? G.kbTop : G.H) - G.paperTop + 'px';
    if (G.editor && !G.withKb) paper.style.borderRadius = '0';
    else if (G.editor) paper.style.borderRadius = ''; else paper.style.borderRadius = '';
    rail.style.top = G.railY + 'px'; carriage.style.top = G.railY + 'px';
    toolbar.style.top = G.tbTop + 'px'; toolbar.style.height = G.tbH + 'px'; toolbar.style.left = 16 * u + 'px'; toolbar.style.right = 16 * u + 'px';
    kb.style.top = G.kbTop + 'px'; kb.style.height = G.kbH + 'px'; kb.className = S.dark ? 'dark' : 'light';
    header.style.top = 68 * u + 'px'; header.style.padding = `0 ${38 * u}px`; header.style.height = 48 * u + 'px'; header.style.marginTop = -4 * u + 'px';
    // home furniture
    $('#homeTitle').style.cssText = `left:${34 * u}px;top:${118 * u}px`; $('#homeSub').style.cssText = `left:${34 * u}px;top:${136 * u}px`;
    $('#plus').style.cssText = `left:${G.W / 2}px;top:${G.railY - 66 * u}px`;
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
  function renderText(force) {
    const L = M.layout(S.items), pitch = G.pitch;
    let word = 0;
    while (els.length > S.items.length) els.pop().remove();
    for (let i = 0; i < S.items.length; i++) {
      const g = S.items[i], c = L.cells[i];
      if (g === ' ' || g === '\n') { word++; if (els[i]) els[i].style.display = 'none'; else { els[i] = document.createElement('div'); els[i].className = 'g'; els[i].style.display = 'none'; glyphs.appendChild(els[i]); } continue; }
      let e = els[i];
      if (!e) { e = els[i] = document.createElement('div'); e.className = 'g'; e.textContent = g; glyphs.appendChild(e); e.dataset.fresh = '1'; }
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
    placeCarriage(false, S.caret.line !== before ? 'return' : kind);
    S.shift = null; counter(); keyboardLabels(); save();
  }
  function backspace() {
    if (S.view !== 'editor' || !S.items.length) return;
    S.items.pop(); renderText(false); placeCarriage(false); S.shift = null; counter(); keyboardLabels(); save();
  }
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || S.view !== 'editor') return;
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
    const y4 = top + 3 * (kh + rowGap), sm = 44 * u;
    add(S.numeric ? 'ABC' : '123', 3.5 * u, y4, sm, 'sp sm', () => { S.numeric = !S.numeric; buildKeyboard(); });
    add('space', 3.5 * u + sm + gap, y4, W - 7 * u - sm * 2 - gap * 2 - 44 * u, '', () => insert(' '));
    add('return', W - 3.5 * u - 88 * u + 0, y4, 88 * u, 'sp sm', () => insert('\n'));
    kb.lastChild.style.width = 88 * u + 'px'; kb.children[kb.children.length - 2].style.width = W - 7 * u - sm - 88 * u - gap * 2 + 'px';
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

  // ---------- toolbar / header / home ----------
  function go(view) { S.view = view; if (view === 'home') S.kb = true; layout(); }
  $('#plus').onclick = () => { S.items = []; S.lastLine = 0; renderText(true); S.view = 'editor'; S.kb = false; layout();
    setTimeout(() => { S.kb = true; layout(); }, instant ? 0 : 420); };           // keyboard rises ~0.4 s after the page opens (footage: ~3.0 s -> ~4.0 s)
  $('#back').onclick = () => go('home');
  $('#share').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([S.items.join('')], { type: 'text/plain' })); a.download = 'page.txt'; a.click(); };
  toolbar.addEventListener('click', (e) => {
    const b = e.target.closest('.t'); if (!b) return;
    switch (b.dataset.id) {
      case 'lamp': S.dark = !S.dark; layout(); break;                                   // PROVISIONAL mapping: lamp toggles the dark/light mode
      case 'collapse': S.kb = !S.kb; layout(); break;                                    // PROVISIONAL
      case 'paper': S.stock = (S.stock + 1) % STOCKS.length; layout(); break;            // PROVISIONAL
      case 'new': S.items = []; S.lastLine = 0; renderText(true); placeCarriage(true); counter(); save(); break; // PROVISIONAL
      case 'box': go('home'); break;                                                     // PROVISIONAL
      default: break;                                                                    // find / knob: behaviour unknown
    }
  });
  function save() { try { localStorage.setItem('ref-text', S.items.join('')); } catch (e) { /* ignore */ } }

  // ---------- test / demo API ----------
  window.__ref = {
    state: S, geometry: () => G,
    type(text) { M.graphemes(text).forEach((g) => (g === '\n' ? insert('\n') : insert(g))); },
    set(o) { Object.assign(S, o); layout(); },
  };
  const demo = params.get('demo'); if (demo) { S.view = 'editor'; layout(); window.__ref.type(demo); }
  window.addEventListener('resize', layout); layout();
})();
