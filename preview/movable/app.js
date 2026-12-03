/* Movable-type browser prototype (design validation; the product is native SwiftUI).
 * Loop: set type -> ink -> lay paper -> rub -> lift -> print. Pure logic lives in core.js; drawing in render.js; sound in audio.js.
 * Nothing here claims to be a complete Chinese input method: see lexicon.js META and docs/MOVABLE_TYPE.md. */
(function () {
  'use strict';
  const MT = window.MT, R = window.MTRender, Snd = window.MTSound;
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const app = $('#app'), bench = $('#bench'), wrap = $('#wrap'), frame = $('#frame'), bed = $('#bed'), cursorEl = $('#cursor'), brush = $('#brush'), sheet = $('#sheet'),
    ghostLayer = $('#ghost'), hint = $('#hint'), ime = $('#ime'), candsEl = $('#cands'), libEl = $('#lib'), groupsEl = $('#groups'), dragEl = $('#ghostDrag'),
    printCanvas = $('#printCanvas'), paperFront = $('#paperFront');
  const params = new URLSearchParams(location.search);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || params.get('instant') === '1';
  const dur = (ms) => (reduced ? 0 : ms);
  const sleep = (ms) => new Promise((r) => setTimeout(r, dur(ms)));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const STAGES = ['set', 'ink', 'press', 'print'];

  const comp = MT.load(window.localStorage);
  const S = { stage: 'set', tab: 'type', buffer: '', composing: false, cursor: comp.blocks.length, sel: -1, ink: [], pressure: [], cap: [], seed: Number(params.get('seed')) || 1,
    forme: false, busy: false, group: 'b', dragSlot: null };
  let G = { cell: 40, S: 260, pad: 9, W: 296 };
  const els = new Map(), fresh = new Set();

  // ---------- textures (procedural) ----------
  try {
    app.style.setProperty('--wood-block', `url(${R.woodTile([226, 196, 140], [190, 150, 96], 11)})`);
    app.style.setProperty('--wood-bench', `url(${R.woodTile([58, 42, 31], [38, 27, 20], 5)})`);
    app.style.setProperty('--wood-frame', `url(${R.woodTile([128, 88, 56], [96, 64, 40], 23)})`);
  } catch (e) { /* plain colours remain */ }

  // ---------- layout ----------
  function layout() {
    const vv = window.visualViewport;
    app.style.height = (vv ? vv.height : window.innerHeight) + 'px'; app.style.top = (vv ? vv.offsetTop : 0) + 'px';
    const avail = Math.min(bench.clientWidth - 16, bench.clientHeight - 24);
    const side = Math.max(150, Math.floor(avail / 1.14)), pad = Math.round(side * 0.035), cell = (side - 2 * pad) / MT.SIDE;
    G = { S: side, pad, cell, W: Math.round(side * 1.14) };
    const st = app.style; st.setProperty('--S', side + 'px'); st.setProperty('--W', G.W + 'px'); st.setProperty('--pad', pad + 'px'); st.setProperty('--cell', cell + 'px');
    placeAll(); buildGhost();
  }

  // ---------- blocks ----------
  const cellFor = (i) => { const c = MT.cellOf(i, comp.dir); return S.forme ? MT.formeCell(c) : c; };
  function makeBlock(b) {
    const el = document.createElement('div'); el.className = 'blk'; el.tabIndex = 0; el.setAttribute('role', 'button');
    el.innerHTML = '<div class="body"></div><div class="g"></div><div class="gi"></div>';
    el.addEventListener('keydown', (e) => blockKey(e, b.id));
    return el;
  }
  function placeAll() {
    comp.blocks.forEach((b, i) => { const el = els.get(b.id); if (!el) return; const c = cellFor(i); el.style.left = c.col * G.cell + 'px'; el.style.top = c.row * G.cell + 'px'; });
    placeCursor();
  }
  function placeCursor() {
    const slot = S.dragSlot != null ? S.dragSlot : S.cursor;
    if (S.stage !== 'set' || slot >= MT.CAPACITY) { cursorEl.classList.remove('on'); return; }
    const c = MT.cellOf(slot, comp.dir);
    if (comp.dir === 'v') { cursorEl.style.left = c.col * G.cell + 'px'; cursorEl.style.top = c.row * G.cell - 1 + 'px'; }
    else { cursorEl.style.left = c.col * G.cell - 1 + 'px'; cursorEl.style.top = c.row * G.cell + 'px'; }
    cursorEl.classList.add('on');
  }
  function render() {
    app.dataset.dir = comp.dir; app.dataset.stage = S.stage; app.classList.toggle('forme', S.forme);
    S.cursor = clamp(S.cursor, 0, comp.blocks.length); if (S.sel >= comp.blocks.length) S.sel = -1;
    const live = new Set();
    comp.blocks.forEach((b, i) => {
      live.add(b.id); let el = els.get(b.id);
      if (!el) { el = makeBlock(b); els.set(b.id, el); bed.appendChild(el); if (fresh.has(b.id)) { el.classList.add('drop'); el.addEventListener('animationend', () => el.classList.remove('drop'), { once: true }); } }
      if (el._ch !== b.ch) { el._ch = b.ch; el.children[1].textContent = b.ch; el.children[2].textContent = b.ch; el.lang = comp.script === 't' ? 'zh-Hant' : 'zh-Hans'; }
      el.setAttribute('aria-label', (b.ch || 'blank spacer') + ', position ' + (i + 1));
      el.classList.toggle('mir', S.forme); el.classList.toggle('sel', i === S.sel && S.stage === 'set');
      el.style.setProperty('--i', S.stage === 'set' ? 0 : (S.ink[i] || 0));
    });
    fresh.clear();
    els.forEach((el, id) => { if (!live.has(id)) { els.delete(id); el.classList.add('pull'); setTimeout(() => el.remove(), dur(230)); el.style.pointerEvents = 'none'; } });
    placeAll();
    $$('[data-script]').forEach((b) => b.classList.toggle('on', b.dataset.script === comp.script));
    $$('[data-dir]').forEach((b) => b.classList.toggle('on', b.dataset.dir === comp.dir));
    $('#undo').disabled = !comp.history.length || S.stage !== 'set'; $('#clear').disabled = !comp.blocks.length || S.stage !== 'set';
    $('#toInk').disabled = !comp.blocks.some((b) => b.ch);
    $$('#steps li').forEach((li) => { const k = STAGES.indexOf(li.dataset.s), c = STAGES.indexOf(S.stage); li.classList.toggle('on', k === c); li.classList.toggle('done', k < c); });
    $$('.p').forEach((p) => { p.hidden = p.dataset.p !== S.stage; });
    renderActions(); persist();
  }
  const persist = () => MT.save(window.localStorage, comp);
  const say = (t) => { hint.textContent = t; };

  // ---------- selection / actions ----------
  function select(i) {
    if (i === S.sel) { S.sel = -1; S.cursor = comp.blocks.length; } else { S.sel = i; S.cursor = i + 1; }
    Snd.pick(); render();
  }
  function renderActions() {
    const box = $('#actions'), has = S.sel >= 0 && S.stage === 'set';
    if (box.hidden === has) { box.hidden = !has; requestAnimationFrame(layout); }
    if (!has) return;
    const b = comp.blocks[S.sel], v = $('#variants'); v.textContent = '';
    if (b.ch) MT.variants(b.ch).forEach((ch) => { const c = document.createElement('button'); c.className = 'chip'; c.textContent = ch; c.dataset.variant = ch; c.setAttribute('aria-label', 'Replace with ' + ch); c.lang = MT.isHan(ch) ? 'zh' : ''; v.appendChild(c); });
    $('#aPrev').disabled = S.sel <= 0; $('#aNext').disabled = S.sel >= comp.blocks.length - 1; $('#aQuad').disabled = comp.full;
  }
  function moveSel(delta) { const to = S.sel + delta; if (comp.move(S.sel, to)) { S.sel = to; S.cursor = to + 1; Snd.tock(0.7); render(); } }
  function removeAt(i) { if (comp.remove(i)) { S.sel = -1; S.cursor = Math.min(i, comp.blocks.length); Snd.pick(); render(); refreshCands(); } }
  function blockKey(e, id) {
    const i = comp.blocks.findIndex((b) => b.id === id); if (i < 0 || S.stage !== 'set') return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(i); }
    else if (S.sel === i && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) { e.preventDefault(); moveSel(-1); els.get(id) && els.get(id).focus(); }
    else if (S.sel === i && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) { e.preventDefault(); moveSel(1); els.get(id) && els.get(id).focus(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeAt(i); }
  }
  $('#aPrev').onclick = () => moveSel(-1); $('#aNext').onclick = () => moveSel(1); $('#aDel').onclick = () => removeAt(S.sel);
  $('#aQuad').onclick = () => { const at = S.sel + 1; if (comp.insert(at, '')) { fresh.add(comp.blocks[at].id); S.sel = at; S.cursor = at + 1; Snd.tock(0.6); render(); } };
  $('#variants').addEventListener('click', (e) => { const b = e.target.closest('[data-variant]'); if (b && comp.replace(S.sel, b.dataset.variant)) { Snd.tock(0.8); render(); } });

  // ---------- inserting ----------
  function insertText(text, at) {
    const pos = at == null ? S.cursor : at;
    const chars = MT.graphemes(text).map((g) => (g ? MT.convertPunct(g, comp.dir, comp.script) : g));
    const made = comp.insertMany(pos, chars);
    if (!made.length) { say('The frame holds 36 blocks.'); setTimeout(() => say(''), 1800); return 0; }
    made.forEach((b) => fresh.add(b.id)); S.cursor = pos + made.length; S.sel = -1; Snd.tock(); render(); return made.length;
  }

  // ---------- input: system IME + built-in demo pinyin ----------
  function syncInput() {
    if (S.composing) return;
    const r = MT.ingest(ime.value, false);
    if (r.commit.length) insertText(r.commit.join(''));
    S.buffer = r.buffer; if (ime.value !== r.buffer) ime.value = r.buffer;
    refreshCands();
  }
  let cands = [];
  function refreshCands() {
    cands = S.buffer ? MT.candidates(S.buffer, comp.script) : [];
    candsEl.textContent = '';
    cands.forEach((c, i) => { const b = document.createElement('button'); b.className = 'chip' + (c.kind === 'prefix' ? ' pre' : ''); b.dataset.i = i; b.lang = comp.script === 't' ? 'zh-Hant' : 'zh-Hans';
      b.setAttribute('aria-label', 'Candidate ' + (i + 1) + ': ' + c.text); b.textContent = c.text; if (i < 9) { const s = document.createElement('small'); s.textContent = i + 1; b.appendChild(s); } candsEl.appendChild(b); });
    if (S.buffer && !cands.length) { const n = document.createElement('span'); n.className = 'note'; n.textContent = 'No match in the demo vocabulary. Use a Chinese keyboard for other characters.'; candsEl.appendChild(n); }
  }
  function pick(i) {
    const c = cands[i]; if (!c) return;
    const n = insertText(c.text); if (!n) return;
    const left = c.letters ? S.buffer.slice(c.letters).replace(/^'/, '') : '';
    S.buffer = left; ime.value = left; refreshCands();
  }
  ime.addEventListener('compositionstart', () => { S.composing = true; });
  ime.addEventListener('compositionend', () => { S.composing = false; setTimeout(syncInput, 0); });   // Safari fires the final input event AFTER compositionend
  ime.addEventListener('input', (e) => { if (!e.isComposing && !S.composing) syncInput(); });
  ime.addEventListener('keydown', (e) => {
    if (e.isComposing || S.composing || e.keyCode === 229) return;
    if (S.buffer) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (cands.length) pick(0); }
      else if (/^[1-9]$/.test(e.key) && cands[Number(e.key) - 1]) { e.preventDefault(); pick(Number(e.key) - 1); }
      else if (e.key === 'Escape') { S.buffer = ''; ime.value = ''; refreshCands(); }
    } else if (e.key === ' ') { e.preventDefault(); if (comp.insert(S.cursor, '')) { fresh.add(comp.blocks[S.cursor].id); S.cursor++; Snd.tock(0.6); render(); } }
    else if (e.key === 'Backspace' && !ime.value && S.cursor > 0) { e.preventDefault(); removeAt(S.cursor - 1); }
  });
  const keepFocus = (e) => { if (e.target.closest('.chip, .tab, #aPrev, #aNext, #aDel, #aQuad')) e.preventDefault(); };
  $('#panel').addEventListener('mousedown', keepFocus);
  candsEl.addEventListener('click', (e) => { if (justDragged()) return; const b = e.target.closest('.chip'); if (b) pick(Number(b.dataset.i)); });

  // ---------- library ----------
  const ORDER = ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's', 'y', 'w', '·'];
  const initialOf = (syl) => (/^(zh|ch|sh)/.test(syl) ? syl.slice(0, 2) : /^[aeo]/.test(syl) ? '·' : syl[0]);
  function groupChars(script) {
    const g = {}; ORDER.forEach((k) => { g[k] = []; });
    for (const [syl, chars] of Object.entries(MT.lexicon.syllables)) for (const ch of chars) for (const f of MT.forms(ch, script)) { const k = initialOf(syl); if (!g[k].includes(f)) g[k].push(f); }
    g['，。'] = Array.from((comp.dir === 'v' ? MT.lexicon.PUNCT_V : MT.lexicon.PUNCT_H)[script]); g['，。'].push('');
    return g;
  }
  function renderLibrary() {
    const g = groupChars(comp.script); if (!g[S.group]) S.group = 'b';
    groupsEl.textContent = '';
    Object.keys(g).forEach((k) => { const b = document.createElement('button'); b.textContent = k; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === S.group); b.className = k === S.group ? 'on' : ''; b.dataset.group = k;
      b.setAttribute('aria-label', k === '，。' ? 'Punctuation and blank spacer' : 'Group ' + k); groupsEl.appendChild(b); });
    libEl.textContent = '';
    g[S.group].forEach((ch) => { const b = document.createElement('button'); b.className = 'chip'; b.dataset.ch = ch; b.lang = comp.script === 't' ? 'zh-Hant' : 'zh-Hans'; b.textContent = ch || '空'; b.setAttribute('aria-label', ch ? 'Add ' + ch : 'Add blank spacer block'); if (!ch) b.style.fontSize = '16px'; libEl.appendChild(b); });
  }
  groupsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-group]'); if (b) { S.group = b.dataset.group; renderLibrary(); libEl.scrollLeft = 0; } });
  libEl.addEventListener('click', (e) => { if (justDragged()) return; const b = e.target.closest('.chip'); if (b) insertText(b.dataset.ch); });
  $$('.tab').forEach((t) => t.addEventListener('click', () => {
    S.tab = t.dataset.tab; $$('.tab').forEach((x) => x.classList.toggle('on', x === t)); $$('.tabpane').forEach((p) => { p.hidden = p.dataset.tab !== S.tab; });
    if (S.tab === 'lib') { ime.blur(); renderLibrary(); } else if (!matchMedia('(pointer: coarse)').matches) ime.focus();
    requestAnimationFrame(layout);
  }));

  // ---------- script / direction / undo / clear ----------
  $$('[data-script]').forEach((b) => b.addEventListener('click', () => { comp.setScript(b.dataset.script); S.sel = -1; Snd.pick(); render(); refreshCands(); renderLibrary(); }));
  $$('[data-dir]').forEach((b) => b.addEventListener('click', () => { comp.setDir(b.dataset.dir); Snd.pick(); render(); renderLibrary(); }));
  $('#undo').onclick = () => { if (comp.undo()) { S.sel = -1; S.cursor = comp.blocks.length; Snd.pick(); render(); } };
  $('#clear').onclick = () => { comp.clear(); S.sel = -1; S.cursor = 0; Snd.pick(); render(); };
  $('#snd').onclick = () => { const on = Snd.toggle(); $('#snd').setAttribute('aria-pressed', on); };
  $('#snd').setAttribute('aria-pressed', Snd.on);

  // ---------- drag & drop (tap-to-place alternatives exist for every drag) ----------
  let drag = null, lastDrag = 0;
  const justDragged = () => performance.now() - lastDrag < 350;
  function startDrag(e, kind, payload, from) { if (e.button > 0 || S.stage !== 'set' || S.busy) return; drag = { id: e.pointerId, kind, payload, from, fromTray: kind === 'new', x0: e.clientX, y0: e.clientY, active: false }; }
  function slotAt(x, y, move) {
    const r = bed.getBoundingClientRect(); if (x < r.left - 14 || x > r.right + 14 || y < r.top - 14 || y > r.bottom + 14) return null;
    const col = clamp(Math.floor((x - r.left) / G.cell), 0, MT.SIDE - 1), row = clamp(Math.floor((y - r.top) / G.cell), 0, MT.SIDE - 1), n = comp.blocks.length;
    const idx = MT.indexOf(row, col, comp.dir); return move ? Math.min(idx, Math.max(0, n - 1)) : Math.min(idx, n);
  }
  candsEl.addEventListener('pointerdown', (e) => { const b = e.target.closest('.chip'); if (b && cands[b.dataset.i]) startDrag(e, 'new', cands[b.dataset.i].text, -1); });
  libEl.addEventListener('pointerdown', (e) => { const b = e.target.closest('.chip'); if (b) startDrag(e, 'new', b.dataset.ch, -1); });
  bed.addEventListener('pointerdown', (e) => { const el = e.target.closest('.blk'); if (!el) return; const i = comp.blocks.findIndex((b) => els.get(b.id) === el); if (i >= 0) { startDrag(e, 'block', comp.blocks[i].ch, i); if (drag) drag.el = el; } });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.active) {
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (drag.fromTray && (dy > 6 || (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.15))) { drag = null; return; }
      if (Math.hypot(dx, dy) < 8) return;
      drag.active = true; dragEl.textContent = drag.payload || '空'; dragEl.classList.toggle('multi', MT.graphemes(drag.payload).length > 1); dragEl.style.display = 'block'; if (drag.el) drag.el.classList.add('drag'); Snd.pick();
    }
    e.preventDefault(); dragEl.style.transform = `translate(${e.clientX}px,${e.clientY}px) scale(1.1) rotate(-3deg)`;
    const s = slotAt(e.clientX, e.clientY, drag.kind === 'block'); if (s !== S.dragSlot) { S.dragSlot = s; placeCursor(); }
  }, { passive: false });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
    dragEl.style.display = 'none'; S.dragSlot = null; if (d.el) d.el.classList.remove('drag');
    if (!d.active) { if (d.kind === 'block' && e.type === 'pointerup') select(d.from); return; }
    lastDrag = performance.now();
    if (e.type === 'pointercancel') { placeCursor(); return; }
    const move = d.kind === 'block', slot = slotAt(e.clientX, e.clientY, move);
    if (slot != null) {
      if (move) { if (comp.move(d.from, slot)) { S.sel = slot; S.cursor = slot + 1; Snd.tock(0.8); } }
      else insertText(d.payload, slot);
      render();
    } else if (move && e.clientY > $('#panel').getBoundingClientRect().top) removeAt(d.from);   // dropped back on the tray = return the block
    else placeCursor();
  };
  window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);

  // ---------- stage machinery ----------
  async function turnOver(mid) {
    if (reduced) { mid(); return; }
    await frame.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)' }], { duration: 190, easing: 'ease-in', fill: 'forwards' }).finished;
    app.classList.add('notrans'); mid(); void frame.offsetWidth; app.classList.remove('notrans');
    frame.getAnimations().forEach((a) => a.cancel());
    await frame.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0)' }], { duration: 260, easing: 'ease-out' }).finished;
  }
  const guard = (fn) => async () => { if (S.busy) return; S.busy = true; try { await fn(); } finally { S.busy = false; } };
  const glyphIdx = () => comp.blocks.map((b, i) => (b.ch ? i : -1)).filter((i) => i >= 0);

  function resetPrintState() {
    S.ink = comp.blocks.map(() => 0); S.pressure = comp.blocks.map(() => 0);
    S.cap = comp.blocks.map((b, i) => 0.84 + 0.16 * MT.hash(S.seed * 13 + i * 7));
  }
  function meters() {
    const idx = glyphIdx(); if (!idx.length) return;
    const stat = (a) => ({ avg: idx.reduce((s, i) => s + a[i], 0) / idx.length, min: Math.min(...idx.map((i) => a[i])) });
    const k = stat(S.ink), p = stat(S.pressure);
    $('#inkMeter').style.width = clamp(k.avg / 0.8, 0, 1) * 100 + '%'; $('#pressMeter').style.width = clamp(p.avg / 0.75, 0, 1) * 100 + '%';
    $('#toPaper').disabled = !(k.min >= 0.55); $('#toLift').disabled = !(p.min >= 0.4 && p.avg >= 0.6);
  }

  $('#toInk').onclick = guard(async () => {
    if (!comp.blocks.some((b) => b.ch)) return; ime.blur(); S.seed = Number(params.get('seed')) || (Date.now() % 99991) + 1; resetPrintState(); Snd.pick();
    await turnOver(() => { S.forme = true; S.stage = 'ink'; S.sel = -1; render(); layout(); }); say('Brush ink across the type'); meters();
  });
  async function backToSet() {
    hideSheet(); await turnOver(() => { S.forme = false; S.stage = 'set'; S.ink = []; S.pressure = []; render(); layout(); }); say('');
  }
  $$('[data-back]').forEach((b) => { b.onclick = guard(async () => { if (S.stage === 'ink') await backToSet(); else if (S.stage === 'press') await removePaper(); }); });
  $('#edit').onclick = guard(async () => { await slideAway(); await backToSet(); });
  $('#again').onclick = guard(async () => { await slideAway(); resetPrintState(); S.seed += 1; S.stage = 'ink'; render(); say('Brush ink across the type'); meters(); });

  function hideSheet() { sheet.classList.remove('show', 'flipped'); sheet.getAnimations().forEach((a) => a.cancel()); ghostLayer.textContent = ''; brush.classList.remove('on'); }
  async function slideAway() {
    Snd.pick(); if (!reduced) await sheet.animate([{ transform: sheet.classList.contains('flipped') ? 'rotateY(180deg)' : 'none', opacity: 1 }, { transform: (sheet.classList.contains('flipped') ? 'rotateY(180deg) ' : '') + 'translateY(-130%) rotate(2deg)', opacity: 0 }], { duration: 420, easing: 'ease-in' }).finished;
    hideSheet();
  }
  async function removePaper() { await slideAway(); S.stage = 'ink'; S.pressure = comp.blocks.map(() => 0); render(); say('Brush ink across the type'); meters(); }

  function buildGhost() {
    ghostLayer.textContent = ''; if (S.stage !== 'press' && S.stage !== 'print') return;
    const off = (G.W - G.S) / 2 + G.pad;
    comp.blocks.forEach((b, i) => { if (!b.ch) return; const c = MT.formeCell(MT.cellOf(i, comp.dir)), g = document.createElement('div'); g.className = 'gg'; g.textContent = b.ch; g.dataset.i = i; g.lang = comp.script === 't' ? 'zh-Hant' : 'zh-Hans';
      g.style.cssText = `left:${off + c.col * G.cell}px;top:${off + c.row * G.cell}px;width:${G.cell}px;height:${G.cell}px;font-size:${G.cell * 0.7}px;opacity:${Math.min(0.6, S.ink[i] * S.pressure[i] * 0.6)}`; ghostLayer.appendChild(g); });
  }
  function paintPaperFront() { paperFront.width = paperFront.height = 600; R.paperSurface(paperFront.getContext('2d'), 600, 600, S.seed); }

  $('#toPaper').onclick = guard(async () => {
    S.stage = 'press'; render(); paintPaperFront(); buildGhost(); sheet.classList.remove('flipped'); sheet.classList.add('show'); Snd.lay(); say('');
    if (!reduced) await sheet.animate([{ transform: 'translateY(-130%) rotate(-2deg)', opacity: 0 }, { transform: 'translateY(-5%) rotate(.8deg)', opacity: 1, offset: .62 }, { transform: 'none', opacity: 1 }], { duration: 820, easing: 'cubic-bezier(.25,.7,.3,1)' }).finished;
    say('Rub the paper to take the impression'); meters();
  });
  $('#toLift').onclick = guard(async () => {
    brush.classList.remove('on'); Snd.peel();
    printCanvas.width = printCanvas.height = 1200;
    R.drawPrint(printCanvas, MT.plan(comp.blocks, comp.dir, S.ink, S.pressure, S.seed), { script: comp.script, dir: comp.dir, seed: S.seed });
    S.stage = 'print'; render();
    if (!reduced) await sheet.animate([{ transform: 'none' }, { transform: 'translateY(-3%) rotateX(-9deg) scale(1.03)', offset: .3 }, { transform: 'translateY(-1%) rotateY(180deg) scale(1.02)', offset: .8 }, { transform: 'rotateY(180deg)' }], { duration: 1150, easing: 'ease-in-out' }).finished;
    sheet.classList.add('flipped'); Snd.done(); archiveCurrent(true); say('Fresh from the press'); $('#share').hidden = !(navigator.canShare && typeof File === 'function');
  });

  // ---------- brush interaction (ink + press) ----------
  let tool = null, lastT = 0;
  const bedPoint = (e) => { const r = bed.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function showBrush(x, y) {
    const r = wrap.getBoundingClientRect(); brush.className = (S.stage === 'ink' ? 'ink' : 'rub') + ' on';
    brush.style.transform = `translate(${x - r.left}px,${y - r.top}px) rotate(${S.stage === 'ink' ? -2 : 0}deg)`;
  }
  /** apply a stroke segment of length `dist` at bed coords (x,y); speed in cells/s for sound */
  function stroke(x, y, dist, speed) {
    const idx = glyphIdx(), cell = G.cell;
    if (S.stage === 'ink') {
      const hx = cell * 1.4, hy = cell * 0.78;
      idx.forEach((i) => { const c = MT.formeCell(MT.cellOf(i, comp.dir)); if (Math.abs((c.col + 0.5) * cell - x) < hx && Math.abs((c.row + 0.5) * cell - y) < hy) {
        S.ink[i] = Math.min(S.cap[i], S.ink[i] + (dist / cell) * 0.5 + 0.02); const el = els.get(comp.blocks[i].id); if (el) el.style.setProperty('--i', S.ink[i]); } });
      Snd.ink(speed);
    } else if (S.stage === 'press') {
      const rad = cell * 0.85;
      idx.forEach((i) => { const c = MT.formeCell(MT.cellOf(i, comp.dir)); if (Math.hypot((c.col + 0.5) * cell - x, (c.row + 0.5) * cell - y) < rad) {
        S.pressure[i] = Math.min(S.cap[i], S.pressure[i] + (dist / cell) * 0.4 + 0.015); const g = ghostLayer.querySelector(`[data-i="${i}"]`); if (g) g.style.opacity = Math.min(0.6, S.ink[i] * S.pressure[i] * 0.6); } });
      Snd.rub(speed);
    }
    meters();
  }
  /** a fast swipe must not skip blocks: walk the segment in steps of at most 0.4 cell */
  function strokeSeg(x0, y0, x1, y1, speed) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / (G.cell * 0.4)));
    for (let k = 1; k <= n; k++) stroke(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, d / n, speed);
  }
  wrap.addEventListener('pointerdown', (e) => {
    if (S.busy || (S.stage !== 'ink' && S.stage !== 'press')) return; if (S.stage === 'press' && !e.target.closest('#sheet')) return;
    wrap.setPointerCapture(e.pointerId); tool = { x: e.clientX, y: e.clientY }; lastT = performance.now(); showBrush(e.clientX, e.clientY); const p = bedPoint(e); stroke(p.x, p.y, 0, 0);
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!tool) return; const now = performance.now(), r = bed.getBoundingClientRect(), d = Math.hypot(e.clientX - tool.x, e.clientY - tool.y);
    const speed = d / G.cell / Math.max(0.016, (now - lastT) / 1000); showBrush(e.clientX, e.clientY);
    strokeSeg(tool.x - r.left, tool.y - r.top, e.clientX - r.left, e.clientY - r.top, speed); tool.x = e.clientX; tool.y = e.clientY; lastT = now;
  });
  const lift = () => { tool = null; if (!S.busy) brush.classList.remove('on'); };
  wrap.addEventListener('pointerup', lift); wrap.addEventListener('pointercancel', lift);

  /** accessible / lazy alternative: the brush works the whole forme in rows */
  async function auto(which) {
    if (S.busy || S.stage !== which) return; S.busy = true;
    const rows = MT.SIDE, total = which === 'ink' ? 1500 : 2000, rect = bed.getBoundingClientRect(), t0 = performance.now(); let px = null, py = null;
    await new Promise((resolve) => {
      const step = (now) => {
        const t = reduced ? 1 : clamp((now - t0) / total, 0, 1), f = t * rows, row = Math.min(rows - 1, Math.floor(f)), u = f - row;
        const x = (row % 2 ? 1 - u : u) * rect.width, y = (row + 0.5) * G.cell;
        if (reduced) { for (let r = 0; r < rows; r++) { strokeSeg(0, (r + 0.5) * G.cell, rect.width, (r + 0.5) * G.cell, 6); strokeSeg(rect.width, (r + 0.5) * G.cell, 0, (r + 0.5) * G.cell, 6); } }
        else if (px != null && Math.abs(y - py) < 1) strokeSeg(px, py, x, y, 6); else stroke(x, y, 0, 0);
        px = x; py = y; showBrush(rect.left + x, rect.top + y);
        if (t < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
    brush.classList.remove('on'); S.busy = false; meters();
  }
  $('#autoInk').onclick = () => auto('ink'); $('#autoPress').onclick = () => auto('press');

  // ---------- local composition archive ----------
  const ARCHIVE_KEY = 'typewriter.movable.archive.v1';
  function loadArchive() {
    try {
      const list = JSON.parse(localStorage.getItem(ARCHIVE_KEY) || '[]');
      return Array.isArray(list) ? list.filter((x) => x && Array.isArray(x.blocks) && x.blocks.length) : [];
    } catch (e) { return []; }
  }
  function saveArchive(list) { try { localStorage.setItem(ARCHIVE_KEY, JSON.stringify(list.slice(0, 30))); } catch (e) { /* ignore */ } }
  function archiveCurrent(silent) {
    if (!comp.blocks.some((b) => b.ch)) { if (!silent) say('Set at least one block first'); return false; }
    const list = loadArchive(), sig = comp.script + ':' + comp.dir + ':' + comp.text;
    const filtered = list.filter((x) => (x.script + ':' + x.dir + ':' + MT.reading(x.blocks)) !== sig);
    filtered.unshift({
      id: 'm_' + Date.now().toString(36),
      text: comp.text,
      script: comp.script,
      dir: comp.dir,
      blocks: comp.blocks.map((b) => ({ ch: b.ch })),
      seed: S.seed,
      updatedAt: Date.now(),
    });
    saveArchive(filtered);
    if (!silent) { Snd.pick(); say('Saved to archive'); setTimeout(() => say(''), 1600); }
    return true;
  }
  function fmtTime(ts) {
    try { return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' · ' + new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function renderArchive() {
    const list = loadArchive(), el = $('#archList');
    el.textContent = '';
    $('#archSave').disabled = !comp.blocks.some((b) => b.ch);
    if (!list.length) {
      const emp = document.createElement('div'); emp.className = 'arch-empty';
      emp.textContent = 'No archived compositions yet.\nSave your frame or complete a print to store it here.';
      el.appendChild(emp); return;
    }
    list.forEach((item) => {
      const row = document.createElement('div'); row.className = 'arch-item';
      const open = document.createElement('button'); open.type = 'button'; open.className = 'arch-open';
      const txt = document.createElement('div'); txt.className = 'arch-text'; txt.lang = item.script === 't' ? 'zh-Hant' : 'zh-Hans';
      txt.textContent = (item.text || MT.reading(item.blocks)).replace(/　/g, ' ');
      const meta = document.createElement('div'); meta.className = 'arch-meta';
      const tag = document.createElement('span'); tag.className = 'arch-tag';
      tag.textContent = (item.script === 't' ? '繁' : '简') + '·' + (item.dir === 'v' ? '竖' : '横');
      const info = document.createElement('span'); info.textContent = `${item.blocks.length} blocks · ${fmtTime(item.updatedAt)}`;
      meta.append(tag, info); open.append(txt, meta);
      open.onclick = () => {
        if (comp.blocks.length) comp.snap();
        const loaded = MT.deserialize(JSON.stringify({ v: 1, script: item.script, dir: item.dir, blocks: item.blocks.map((b) => b.ch) }));
        comp.script = loaded.script; comp.dir = loaded.dir; comp.blocks = loaded.blocks;
        S.sel = -1; S.cursor = comp.blocks.length; if (item.seed) S.seed = item.seed;
        $('#archive').hidden = true; Snd.pick(); render(); renderLibrary(); refreshCands();
      };
      const del = document.createElement('button'); del.type = 'button'; del.className = 'arch-del'; del.innerHTML = '&times;'; del.setAttribute('aria-label', 'Delete composition');
      del.onclick = () => { saveArchive(loadArchive().filter((x) => x.id !== item.id)); renderArchive(); };
      row.append(open, del); el.appendChild(row);
    });
  }
  $('#archiveBtn').onclick = () => { renderArchive(); $('#archive').hidden = false; };
  $('#archClose').onclick = () => { $('#archive').hidden = true; };
  $('#archSave').onclick = () => { if (archiveCurrent(false)) renderArchive(); };

  // ---------- export ----------
  const fileName = () => 'movable-type-' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '') + '.png';
  const toBlob = () => new Promise((res) => printCanvas.toBlob(res, 'image/png'));
  $('#save').onclick = async () => {
    const blob = await toBlob(); if (!blob) return; const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = fileName(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    say('PNG saved'); setTimeout(() => say(''), 1500);
  };
  $('#copyText').onclick = async () => {
    try { await navigator.clipboard.writeText(comp.text); say('Copied text'); setTimeout(() => say(''), 1500); } catch (e) { say('Copy unavailable'); }
  };
  $('#share').onclick = async () => {
    try { const blob = await toBlob(), f = new File([blob], fileName(), { type: 'image/png' }); if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); } catch (e) { /* user cancelled */ }
  };

  // ---------- boot ----------
  ['pointerdown', 'touchend', 'keydown'].forEach((ev) => window.addEventListener(ev, () => Snd.unlock(), { passive: true }));
  window.addEventListener('resize', layout); if (window.visualViewport) { window.visualViewport.addEventListener('resize', layout); window.visualViewport.addEventListener('scroll', layout); }
  if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(bench);
  layout(); render(); renderLibrary(); refreshCands();
  if (params.get('archive') === '1') { renderArchive(); $('#archive').hidden = false; }
  if (!matchMedia('(pointer: coarse)').matches && params.get('focus') !== '0') ime.focus();
  window.__mt = { S, comp, get cell() { return G.cell; }, lexicon: MT.lexicon.META, inkPixels: () => R.inkPixels(printCanvas), archiveCurrent };   // test hooks (read-only use)
})();
