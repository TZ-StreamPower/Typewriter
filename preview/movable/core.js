/* Movable-type core. Pure functions, no DOM. Four separate concerns (kept apart on purpose, see docs/MOVABLE_TYPE.md):
 *   1. Input       — IME ingestion + built-in demo Pinyin (never prints partial phonetics)
 *   2. Script      — Simplified / Traditional conversion (one-to-many, NOT font variants)
 *   3. Typesetting — reading order -> frame cells (horizontal / vertical), forme mirroring, print orientation
 *   4. Persistence — versioned, validated storage
 * Printing mechanics (ink / pressure / transfer) are produced as data by plan(); drawing is in render.js. */
(function (root) {
  'use strict';
  const L = (typeof module !== 'undefined' && module.exports) ? require('./lexicon.js') : root.MTLexicon;
  const SIDE = 6, CAPACITY = SIDE * SIDE, VERSION = 1;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- 0. Unicode ----------
  const seg = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;
  const graphemes = (s) => seg ? Array.from(seg.segment(s), (x) => x.segment) : Array.from(s);
  const isHan = (g) => /^\p{Script=Han}$/u.test(g);
  /** Characters a block may carry: Han, CJK punctuation / fullwidth forms, vertical presentation forms, ellipsis, dash, curly quotes. */
  const isBlockable = (g) => isHan(g) || /^[　-〿︐-︟︰-﹏！-／：-＠～·—…‘’“”]$/u.test(g);

  // ---------- 1. Input ----------
  const SYLS = new Set(Object.keys(L.syllables));
  const norm = (b) => b.toLowerCase().replace(/ü/g, 'v');                // same length as the input (offsets stay valid)

  /** Greedy longest-match Pinyin segmentation. An apostrophe forces a boundary (xi'an). syl[i].end = offset in `buffer` after syllable i. */
  function segment(buffer) {
    const b = norm(buffer), syl = []; let i = 0;
    while (i < b.length) {
      if (b[i] === "'") { i++; continue; }
      let hit = null;
      for (let n = Math.min(6, b.length - i); n >= 1; n--) {
        const c = b.slice(i, i + n);
        if (c.includes("'")) continue;
        if (SYLS.has(c)) { hit = c; break; }
      }
      if (!hit) break;
      i += hit.length;
      syl.push({ s: hit, end: i });
    }
    return { syl, rest: b.slice(i).replace(/'/g, ''), restStart: i };
  }

  /** Candidates for a Pinyin buffer. [{text, letters, kind}] — `letters` = how much of the buffer choosing it consumes.
   *  DEMONSTRATION vocabulary only (see lexicon.js META); the system IME is the full-coverage path. */
  function candidates(buffer, script) {
    const { syl, rest } = segment(buffer);
    const out = [], seen = new Set();
    const add = (text, letters, kind) => { if (!seen.has(text)) { seen.add(text); out.push({ text, letters, kind }); } };
    for (let k = syl.length; k >= 1; k--) {
      const key = syl.slice(0, k).map((x) => x.s).join(' ');
      for (const w of L.words) if (w.key === key) add(script === 't' ? w.t : w.s, syl[k - 1].end, 'word');
      if (k === 1) for (const c of (L.syllables[key] || [])) for (const f of forms(c, script)) add(f, syl[0].end, 'char');
    }
    if (!syl.length && rest) {                          // no complete syllable yet: offer first-syllable prefix matches
      let n = 0;
      for (const s of SYLS) if (s.startsWith(rest) && n++ < 14) for (const f of forms(L.syllables[s][0], script)) add(f, 0, 'prefix');
    }
    return out;
  }

  /** Split raw input-field text into committed block characters and a Pinyin buffer. All input paths go through this,
   *  so partial phonetics (Latin letters, bopomofo, in-progress composition) are never printed. */
  function ingest(value, composing) {
    if (composing) return { commit: [], buffer: null, rejected: [] };        // system IME owns the field mid-composition
    const commit = [], rejected = []; let buffer = '';
    for (const g of graphemes(value)) {
      if (isBlockable(g)) commit.push(g);
      else if (/^[A-Za-z'üÜ]$/.test(g)) buffer += g;
      else if (!/^\s$/.test(g)) rejected.push(g);
    }
    return { commit, buffer, rejected };
  }

  // ---------- 2. Script & Punctuation Orientation ----------
  const H2V = {
    '，': '︐', '。': '︒', '、': '︑', '！': '︕', '？': '︖', '：': '︓', '；': '︔',
    '“': '﹁', '”': '﹂', '‘': '﹃', '’': '﹄',
    '「': '﹁', '」': '﹂', '『': '﹃', '』': '﹄',
    '（': '︵', '）': '︶', '《': '︽', '》': '︾', '〈': '︿', '〉': '﹀', '【': '︻', '】': '︼',
    '…': '︙', '—': '︱',
  };
  const V2H_BASE = {
    '︐': '，', '︒': '。', '︑': '、', '︕': '！', '︖': '？', '︓': '：', '︔': '；',
    '︵': '（', '︶': '）', '︽': '《', '︾': '》', '︿': '〈', '﹀': '〉', '︻': '【', '︼': '】',
    '︙': '…', '︱': '—',
  };
  const V2H_Q = {
    s: { '﹁': '“', '﹂': '”', '﹃': '‘', '﹄': '’' },
    t: { '﹁': '「', '﹂': '」', '﹃': '『', '﹄': '』' },
  };
  const QH_S2T = { '“': '「', '”': '」', '‘': '『', '’': '』' };
  const QH_T2S = { '「': '“', '」': '”', '『': '‘', '』': '’' };
  const isPunct = (ch) => !!ch && !isHan(ch) && isBlockable(ch);

  /** Convert punctuation for reading direction ('h' | 'v') and script ('s' | 't'). Han characters pass through unchanged. */
  function convertPunct(ch, dir, script) {
    if (!ch || isHan(ch)) return ch;
    const sc = script === 't' ? 't' : 's';
    if (dir === 'v') return H2V[ch] || ch;
    if (V2H_BASE[ch]) return V2H_BASE[ch];
    if (V2H_Q[sc][ch]) return V2H_Q[sc][ch];
    return sc === 't' ? (QH_S2T[ch] || ch) : (QH_T2S[ch] || ch);
  }

  /** Display forms of a character in a script. 't' returns every Traditional form (first = default); neutral chars map to themselves. */
  function forms(ch, script) {
    if (script === 't') return (L.s2t[ch] || [ch]).slice();
    return [L.t2s[ch] || ch];
  }
  /** Alternatives for swapping a block: all forms of the same underlying character in both scripts, minus the current one. */
  function variants(ch) {
    if (ch && !isHan(ch)) {
      const group = [ch, H2V[ch], V2H_BASE[ch], V2H_Q.s[ch], V2H_Q.t[ch], QH_S2T[ch], QH_T2S[ch]].filter(Boolean);
      const set = new Set();
      group.forEach((x) => {
        set.add(x);
        if (V2H_Q.s[x]) set.add(V2H_Q.s[x]);
        if (V2H_Q.t[x]) set.add(V2H_Q.t[x]);
        if (H2V[x]) set.add(H2V[x]);
      });
      set.delete(ch);
      return Array.from(set);
    }
    const s = L.t2s[ch] || ch;
    const set = new Set([s, ...(L.s2t[s] || [])]); set.delete(ch);
    return Array.from(set);
  }
  /** S->T takes the default form (lossy for 发/干/后; the UI offers variants()). T->S is many-to-one and safe. */
  const convertChar = (ch, to) => to === 't' ? forms(ch, 't')[0] : forms(ch, 's')[0];
  const ambiguous = (ch) => (L.s2t[ch] || []).length > 1;

  // ---------- 3. Typesetting ----------
  /** Reading-order index -> cell. H: left->right, top->bottom. V (traditional): top->bottom, columns right->left. */
  function cellOf(i, dir) {
    if (dir === 'v') return { row: i % SIDE, col: SIDE - 1 - Math.floor(i / SIDE) };
    return { row: Math.floor(i / SIDE), col: i % SIDE };
  }
  const indexOf = (row, col, dir) => dir === 'v' ? (SIDE - 1 - col) * SIDE + row : row * SIDE + col;
  const layout = (n, dir) => Array.from({ length: n }, (_, i) => cellOf(i, dir));
  /** The forme (what is physically on the bed) is the mirror image of the reading layout: columns reverse and every glyph is mirrored. */
  const formeCell = (c) => ({ row: c.row, col: SIDE - 1 - c.col, mirrored: true });
  const forme = (n, dir) => layout(n, dir).map(formeCell);
  /** Paper side: reversing the mirror restores the reading layout with un-mirrored glyphs. */
  const printCell = (f) => ({ row: f.row, col: SIDE - 1 - f.col, mirrored: false });
  /** What the print says. Quads (blank spacer blocks) read as ideographic space. */
  const reading = (blocks) => blocks.map((b) => b.ch || '　').join('');

  // ---------- Composition (document model; independent of ink / pressure) ----------
  let uid = 1;
  class Composition {
    constructor(init) {
      this.blocks = ((init && init.blocks) || []).map((b) => ({ id: uid++, ch: b.ch }));
      this.script = init && init.script === 't' ? 't' : 's';
      this.dir = init && init.dir === 'v' ? 'v' : 'h';
      this.history = [];
    }
    snap() { this.history.push(this.blocks.map((b) => ({ id: b.id, ch: b.ch }))); if (this.history.length > 60) this.history.shift(); }
    get full() { return this.blocks.length >= CAPACITY; }
    get text() { return reading(this.blocks); }
    insert(index, ch) { if (this.full) return null; this.snap(); const b = { id: uid++, ch }; this.blocks.splice(clamp(index, 0, this.blocks.length), 0, b); return b; }
    insertMany(index, chars) { const out = []; for (const ch of chars) { const b = this.insert(index + out.length, ch); if (!b) break; out.push(b); } return out; }
    remove(i) { if (i < 0 || i >= this.blocks.length) return false; this.snap(); this.blocks.splice(i, 1); return true; }
    replace(i, ch) { if (i < 0 || i >= this.blocks.length) return false; this.snap(); this.blocks[i].ch = ch; return true; }
    move(from, to) {
      const n = this.blocks.length; if (from < 0 || from >= n) return false;
      to = clamp(to, 0, n - 1); if (to === from) return false;
      this.snap(); const [b] = this.blocks.splice(from, 1); this.blocks.splice(to, 0, b); return true;
    }
    clear() { if (!this.blocks.length) return; this.snap(); this.blocks = []; }
    undo() { const h = this.history.pop(); if (!h) return false; this.blocks = h; return true; }
    setScript(s) {
      if (s === this.script) return;
      this.snap(); this.script = s;
      this.blocks.forEach((b) => {
        if (!b.ch) return;
        b.ch = isHan(b.ch) ? convertChar(b.ch, s) : convertPunct(b.ch, this.dir, s);
      });
    }
    setDir(d) {
      const next = d === 'v' ? 'v' : 'h';
      if (next === this.dir) return;
      const mapped = this.blocks.map((b) => (b.ch ? convertPunct(b.ch, next, this.script) : b.ch));
      if (mapped.some((ch, i) => ch !== this.blocks[i].ch)) this.snap();
      this.dir = next;
      this.blocks.forEach((b, i) => { if (b.ch) b.ch = mapped[i]; });
    }
  }

  // ---------- Printing plan (deterministic material variation) ----------
  function hash(n) { let s = (n * 2654435761) >>> 0; s ^= s >>> 15; s = Math.imul(s, 2246822519) >>> 0; s ^= s >>> 13; s = Math.imul(s, 3266489917) >>> 0; s ^= s >>> 16; return (s >>> 0) / 4294967296; }
  /** Per-block print data in READING layout (mirrored:false). ink / pressure are 0..1 arrays aligned with blocks. The density floor keeps prints legible. */
  function plan(blocks, dir, ink, pressure, seed) {
    seed = seed | 0;
    return blocks.map((b, i) => {
      const c = cellOf(i, dir), inkL = ink ? ink[i] : 1, pr = pressure ? pressure[i] : 1;
      const transfer = clamp(inkL * (0.55 + 0.45 * pr), 0, 1);
      const r = (k) => hash(seed * 7919 + b.id * 131 + i * 17 + k);
      return { ch: b.ch, row: c.row, col: c.col, mirrored: false,
        density: clamp(0.5 + 0.5 * transfer - 0.1 * r(1), 0.42, 0.98),
        dx: (r(2) - 0.5) * 0.05, dy: (r(3) - 0.5) * 0.05, rot: (r(4) - 0.5) * 0.03,     // cell fractions / radians
        speck: clamp(1 - transfer, 0, 1) * 0.8 + r(5) * 0.15 };
    });
  }

  // ---------- 4. Persistence ----------
  const KEY = 'typewriter.movable.v1';
  const serialize = (c) => JSON.stringify({ v: VERSION, script: c.script, dir: c.dir, blocks: c.blocks.map((b) => b.ch) });
  /** Never throws: corrupt / foreign / future-version data degrades to an empty composition. Enforces one-grapheme + capacity invariants. */
  function deserialize(json) {
    const fresh = () => new Composition({ blocks: [], script: 's', dir: 'h' });
    let o; try { o = JSON.parse(json); } catch (e) { return fresh(); }
    if (!o || typeof o !== 'object' || o.v !== VERSION || !Array.isArray(o.blocks)) return fresh();
    const blocks = [];
    for (const x of o.blocks) {
      if (typeof x !== 'string') continue;
      const g = graphemes(x);
      if (g.length === 0) blocks.push({ ch: '' });
      else if (g.length === 1 && isBlockable(g[0])) blocks.push({ ch: g[0] });
      if (blocks.length >= CAPACITY) break;
    }
    return new Composition({ blocks, script: o.script, dir: o.dir });
  }
  const load = (storage) => { try { return deserialize(storage.getItem(KEY)); } catch (e) { return deserialize(null); } };
  const save = (storage, c) => { try { storage.setItem(KEY, serialize(c)); return true; } catch (e) { return false; } };

  const api = { SIDE, CAPACITY, KEY, graphemes, isHan, isPunct, isBlockable, segment, candidates, ingest, forms, variants, convertChar, convertPunct, ambiguous,
    cellOf, indexOf, layout, forme, formeCell, printCell, reading, Composition, plan, hash, serialize, deserialize, load, save, lexicon: L };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MT = api;
})(typeof window !== 'undefined' ? window : globalThis);
