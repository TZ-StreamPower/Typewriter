/* Browser preview shell: DOM rendering + WebAudio, driven by the same event timeline as the native app. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const stage = $('#stage'), paper = $('#paper'), lines = $('#lines'), carriage = $('#carriage'), typebar = $('#typebar'),
    rail = $('#rail'), shade = $('#shade'), kb = $('#kb');

  // ---------- state ----------
  let engine = new TW.Engine(new TW.PaperDocument(TW.standardPage()));
  let shift = false, carriageCol = engine.document.col, feedRow = engine.document.row;
  let geo = { cw: 8, lh: 20, fs: 13, w: 400, h: 400, railY: 0, base: 0 };

  function layout() {
    const r = stage.getBoundingClientRect(), p = paper.getBoundingClientRect();
    geo.w = p.width; geo.h = r.height; geo.cw = geo.w / engine.document.page.columns;
    geo.fs = geo.cw / 0.6; geo.lh = geo.fs * 1.55; geo.railY = geo.h - 46; geo.base = geo.railY - 22;
    paper.style.setProperty('--cw', geo.cw + 'px'); paper.style.setProperty('--lh', geo.lh + 'px');
    rail.style.top = geo.railY - 8 + 'px'; shade.style.top = geo.railY - 30 + 'px';
    carriage.style.top = geo.railY - 13 + 'px'; typebar.style.top = geo.railY - 41 + 'px';
    renderAll(); place(0);
  }

  // ---------- paper ----------
  let rendered = new Map(); // key -> element
  function glyphKey(r, s) { return r + ':' + s.col + ':' + s.text + ':' + s.i; }
  function renderAll() { lines.innerHTML = ''; rendered.clear(); engine.document.lines.forEach((l, r) => l.forEach((s, i) => addGlyph(r, s, i))); positionLines(); }
  function addGlyph(r, s, i) {
    const d = engine.document, j = TW.jitter(d.seed, r, s.col, s.text), el = document.createElement('div');
    el.className = 'g'; el.textContent = s.text; el.style.fontSize = geo.fs + 'px';
    el.style.width = geo.cw * s.width + 'px';
    el.style.left = (s.col + j.dx) * geo.cw + 'px';
    el.style.top = geo.base + r * geo.lh - geo.fs * 0.9 + j.dy * geo.lh + 'px';
    el.style.opacity = j.density; el.style.transform = `rotate(${j.rotation}deg)`;
    el.style.textShadow = `0.5px 0.4px 0 rgba(33,26,33,${j.density * 0.28})`;
    lines.appendChild(el); rendered.set(glyphKey(r, { col: s.col, text: s.text, i }), el);
  }
  function positionLines() { lines.style.transform = `translateY(${-feedRow * geo.lh}px)`; }
  function place(strike) {
    const cx = 14 + (carriageCol + 0.5) * geo.cw;
    carriage.style.left = cx - 29 + 'px'; typebar.style.left = cx - 7 + 'px';
    typebar.style.transform = `translateY(${-strike * 4}px)`;
  }

  // ---------- animation (simple rAF tweens mirroring MachineState) ----------
  const tweens = [];
  function tween(get, set, to, ms, ease) {
    const from = get(), t0 = performance.now();
    tweens.push({ get, set, from, to, t0, ms: Math.max(ms, 1), ease });
  }
  const easeOut = (t) => 1 - Math.pow(1 - t, 3), easeIO = (t) => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function frame(now) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const w = tweens[i], t = Math.min(1, (now - w.t0) / w.ms);
      w.set(w.from + (w.to - w.from) * w.ease(t)); if (t >= 1) tweens.splice(i, 1);
    }
    place(strikePulse); positionLines(); requestAnimationFrame(frame);
  }
  let strikePulse = 0;

  // ---------- audio ----------
  const AC = window.AudioContext || window.webkitAudioContext; let ctx, buffers = {};
  const names = ['key1', 'key2', 'key3', 'key4', 'space', 'tick', 'lever', 'slide', 'paper', 'bell', 'jam'];
  function initAudio() {
    if (ctx || !AC) return; ctx = new AC({ latencyHint: 'interactive' });
    names.forEach((n) => fetch(`../Typewriter/Resources/Sounds/${n}.wav`).then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b)).then((d) => { buffers[n] = d; }).catch(() => {}));
  }
  function play(cue, variant) {
    if (!ctx || !$('#snd').checked) return;
    const name = cue === 'key' ? 'key' + (variant + 1) : cue, buf = buffers[name]; if (!buf) return;
    const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf;
    src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.1; g.gain.value = 0.7 + Math.random() * 0.1;
    src.connect(g).connect(ctx.destination); src.start();
  }

  // ---------- event dispatch ----------
  const keyEls = {};
  function handle(e) {
    switch (e.type) {
      case 'keyDown': keyEls[e.id] && keyEls[e.id].classList.add('down'); break;
      case 'keyUp': keyEls[e.id] && keyEls[e.id].classList.remove('down'); break;
      case 'typebarStrike': {
        const d = engine.document, l = d.lines[e.row] || [], i = l.length - 1; // last strike on that row
        addGlyphFromEvent(e);
        strikePulse = 1; tween(() => strikePulse, (v) => { strikePulse = v; }, 0, 140, easeOut); break;
      }
      case 'carriageMoved': tween(() => carriageCol, (v) => { carriageCol = v; }, e.toCol, 60, easeOut); break;
      case 'carriageReturn': tween(() => carriageCol, (v) => { carriageCol = v; }, e.toCol, e.duration * 1000, easeOut); break;
      case 'lineFeed': tween(() => feedRow, (v) => { feedRow = v; }, e.toRow, e.duration * 1000, easeIO); break;
      case 'bellRung': carriage.classList.add('bell'); setTimeout(() => carriage.classList.remove('bell'), 350); break;
      case 'blocked': paper.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }], 120); break;
      case 'sound': play(e.cue, e.variant); break;
      case 'haptic': if (navigator.vibrate && e.cue !== 'key') navigator.vibrate(e.cue === 'lever' ? 25 : 8); break;
    }
  }
  function addGlyphFromEvent(e) {
    const d = engine.document, l = d.lines[e.row]; if (!l) return;
    for (let i = l.length - 1; i >= 0; i--) if (l[i].col === e.col && l[i].text === e.text && !rendered.has(glyphKey(e.row, { col: e.col, text: e.text, i }))) { addGlyph(e.row, l[i], i); return; }
  }
  function press(input) {
    initAudio();
    if (input.type === 'character' && shift) { input = { type: 'character', text: input.text.toUpperCase() }; shift = false; keyEls.shift && keyEls.shift.classList.remove('down'); }
    engine.document.page.marginBehavior = $('#lock').checked ? 'lock' : 'autoReturn';
    const events = engine.process(input);
    events.forEach((x) => (x.at <= 0 ? handle(x.event) : setTimeout(() => handle(x.event), x.at * 1000)));
    if (input.type === 'backspace') setTimeout(renderAll, 20);   // lift ink: rebuild glyphs from the document
    window.__lastEvents = events; // inspectable from devtools
  }

  // ---------- keyboard UI ----------
  const rows = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], offs = [0, 10, 20, 0];
  function cap(id, label, onPress, wide, width) {
    const k = document.createElement('div'); k.className = 'key' + (wide ? ' wide' : ''); if (width) k.style.width = width + 'px';
    k.innerHTML = `<span style="${width ? 'width:' + (width - 6) + 'px' : ''}">${label}</span>`;
    k.addEventListener('pointerdown', (e) => { e.preventDefault(); onPress(); }); keyEls[id] = k; return k;
  }
  rows.forEach((r, ri) => {
    const row = document.createElement('div'); row.className = 'row'; row.style.marginLeft = offs[ri] + 'px';
    if (ri === 3) row.appendChild(cap('shift', '&#8679;', () => { shift = !shift; keyEls.shift.classList.toggle('down', shift); }, true, 52));
    [...r].forEach((c) => row.appendChild(cap(c, c, () => press({ type: 'character', text: c.toLowerCase() }))));
    if (ri === 3) row.appendChild(cap('back', '&#9003;', () => press({ type: 'backspace' }), true, 52));
    kb.appendChild(row);
  });
  const pr = document.createElement('div'); pr.className = 'row';
  [',', '.', '-', "'", '?'].forEach((c) => pr.appendChild(cap(c, c, () => press({ type: 'character', text: c }))));
  kb.appendChild(pr);
  const br = document.createElement('div'); br.className = 'row';
  br.appendChild(cap('space', '', () => press({ type: 'space' }), true, 200));
  br.appendChild(cap('return', 'RETURN', () => press({ type: 'carriageReturn' }), true, 84));
  kb.appendChild(br);

  // physical keyboard
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; initAudio();
    if (e.key === 'Enter') press({ type: 'carriageReturn' });
    else if (e.key === 'Backspace') press({ type: 'backspace' });
    else if (e.key === 'ArrowLeft') press({ type: 'moveLeft' });
    else if (e.key === 'ArrowRight') press({ type: 'moveRight' });
    else if (e.key === 'Tab') press({ type: 'space' }) || [1, 2, 3].forEach(() => press({ type: 'space' }));
    else if (e.key.length >= 1 && !e.repeat) TW.sequence(e.key).forEach(press);
    else return; e.preventDefault();
  });

  // ---------- toolbar ----------
  $('#new').onclick = () => {
    initAudio(); play('paper'); paper.style.transform = `translateY(-110%)`;
    setTimeout(() => { engine = new TW.Engine(new TW.PaperDocument(TW.standardPage())); carriageCol = engine.document.col; feedRow = 0;
      paper.style.transition = 'none'; paper.style.transform = 'translateY(110%)'; void paper.offsetHeight; renderAll();
      paper.style.transition = 'transform .45s ease-out'; paper.style.transform = 'none'; play('paper');
      setTimeout(() => { paper.style.transition = 'transform .35s ease-in'; }, 500); }, 360);
  };
  const download = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); };
  $('#txt').onclick = () => download('paper.txt', new Blob([engine.document.plainText()], { type: 'text/plain' }));
  $('#png').onclick = () => {
    const d = engine.document, W = 612, g = { cw: W / d.page.columns }; g.fs = g.cw / 0.6; g.lh = g.fs * 1.55;
    const c = document.createElement('canvas'); c.width = W * 2; c.height = Math.max(d.lines.length + 4, 12) * g.lh * 2;
    const x = c.getContext('2d'); x.scale(2, 2); x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--paper'); x.fillRect(0, 0, W, c.height);
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `${g.fs}px "American Typewriter","Courier New",monospace`;
    d.lines.forEach((l, r) => l.forEach((s) => { const j = TW.jitter(d.seed, r, s.col, s.text); x.save();
      x.translate((s.col + s.width / 2 + j.dx) * g.cw, g.lh * 2.5 + r * g.lh - g.fs * 0.3 + j.dy * g.lh); x.rotate(j.rotation * Math.PI / 180);
      x.fillStyle = `rgba(33,26,33,${j.density})`; x.fillText(s.text, 0, g.fs * 0.3); x.restore(); }));
    c.toBlob((b) => download('paper.png', b));
  };

  window.addEventListener('resize', layout); layout(); requestAnimationFrame(frame);

  // ?demo=text  -> types the text on load (used for headless screenshots; no audio)
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo) { let t = 0; TW.sequence(demo).forEach((i) => { setTimeout(() => press(i), (t += 30)); }); }
})();
