/* JavaScript mirror of Typewriter/Core/Printing (PageSetup, PaperDocument, TypewriterEngine).
 * Development/design-validation only. The native Swift code is the product.
 * Keep behaviour and timing constants identical to the Swift sources. */
(function (root) {
  'use strict';

  const Timing = {
    strike: 0.010, advance: 0.014, bell: 0.060, keyUp: 0.085, leverKeyUp: 0.150, lineFeed: 0.200,
    carriageReturnDuration: (cols) => Math.min(0.55, 0.22 + 0.008 * Math.max(cols, 0)),
  };

  function standardPage() {
    return { columns: 46, leftMargin: 4, rightMargin: 4, bellWarning: 7, marginBehavior: 'autoReturn' };
  }
  const rightLimit = (p) => p.columns - p.rightMargin;
  const bellColumn = (p) => Math.max(p.leftMargin, rightLimit(p) - p.bellWarning);
  function validated(p) {
    const q = Object.assign({}, p);
    const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
    q.columns = clamp(q.columns, 24, 80);
    q.leftMargin = clamp(q.leftMargin, 0, Math.floor(q.columns / 3));
    q.rightMargin = clamp(q.rightMargin, 0, Math.floor(q.columns / 3));
    q.bellWarning = clamp(q.bellWarning, 0, Math.max(0, q.columns - q.leftMargin - q.rightMargin - 1));
    return q;
  }

  function cellWidth(text) {
    const v = [...text][0] ? [...text][0].codePointAt(0) : 0;
    const wide = [[0x1100, 0x115F], [0x2E80, 0xA4CF], [0xAC00, 0xD7A3], [0xF900, 0xFAFF],
      [0xFE30, 0xFE6F], [0xFF00, 0xFF60], [0xFFE0, 0xFFE6], [0x1F300, 0x1FAFF], [0x20000, 0x3FFFD]];
    return wide.some(([a, b]) => v >= a && v <= b) ? 2 : 1;
  }
  function isPrintable(text) {
    return text.length > 0 && !/^[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/u.test(text);
  }
  const graphemes = (s) => (typeof Intl !== 'undefined' && Intl.Segmenter)
    ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map((x) => x.segment)
    : [...s];

  // FNV-1a over UTF-8, mirrors GlyphMetrics.stableHash
  function stableHash(text) {
    let h = 2166136261 >>> 0;
    for (const b of new TextEncoder().encode(text)) { h = (Math.imul(h ^ b, 16777619)) >>> 0; }
    return h;
  }
  // Deterministic jitter (same ranges as Swift InkJitter; exact PRNG stream not mirrored).
  function jitter(seed, row, col, text) {
    let s = (seed ^ Math.imul(row, 0x9E3779B1) ^ Math.imul(col, 0x85EBCA6B) ^ stableHash(text)) >>> 0;
    const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { dx: (next() - 0.5) * 0.10, dy: (next() - 0.5) * 0.09, rotation: (next() - 0.5) * 2.4, density: 0.72 + next() * 0.23 };
  }

  class PaperDocument {
    constructor(page, seed) {
      this.page = validated(page || standardPage());
      this.seed = seed || (Math.floor(Math.random() * 0xFFFFFFFE) + 1);
      this.lines = [[]]; this.row = 0; this.col = this.page.leftMargin;
    }
    get isEmpty() { return this.lines.every((l) => l.length === 0); }
    get strikeCount() { return this.lines.reduce((n, l) => n + l.length, 0); }
    ensureRow() { while (this.lines.length <= this.row) this.lines.push([]); }
    strike(text, width) {
      if (this.col + width > rightLimit(this.page)) return false;
      this.ensureRow(); this.lines[this.row].push({ col: this.col, text, width }); this.col += width; return true;
    }
    space() { if (this.col >= rightLimit(this.page)) return false; this.col += 1; return true; }
    backspace() {
      if (this.col <= this.page.leftMargin) return false;
      this.ensureRow();
      const target = this.col - 1; let newCol = target;
      const hit = (s) => s.col <= target && target < s.col + s.width;
      for (const s of this.lines[this.row]) if (hit(s)) newCol = Math.min(newCol, s.col);
      this.lines[this.row] = this.lines[this.row].filter((s) => !hit(s));
      this.col = newCol; return true;
    }
    moveCarriage(delta) {
      const n = Math.min(Math.max(this.col + delta, this.page.leftMargin), rightLimit(this.page));
      if (n === this.col) return false; this.col = n; return true;
    }
    carriageReturn() { this.row += 1; this.col = this.page.leftMargin; this.ensureRow(); }
    plainText() {
      const out = [];
      for (const line of this.lines) {
        const cells = [];
        for (const s of line) {
          const c = s.col - this.page.leftMargin; if (c < 0) continue;
          while (cells.length < c + s.width) cells.push(null);
          cells[c] = s.text; for (let k = 1; k < s.width; k++) cells[c + k] = '';
        }
        out.push(cells.map((x) => (x === null ? ' ' : x)).join('').replace(/ +$/, ''));
      }
      while (out.length && out[out.length - 1] === '') out.pop();
      return out.join('\n');
    }
  }

  const keyID = (i) => ({ character: () => i.text.toUpperCase(), space: () => 'space', carriageReturn: () => 'return',
    backspace: () => 'back', moveLeft: () => 'left', moveRight: () => 'right' })[i.type]();

  function sequence(text) {
    const out = [];
    for (const ch of graphemes(text)) {
      if (ch === '\n' || ch === '\r' || ch === '\r\n') out.push({ type: 'carriageReturn' });
      else if (ch === ' ') out.push({ type: 'space' });
      else if (ch === '\t') for (let i = 0; i < 4; i++) out.push({ type: 'space' });
      else if (ch === '\u007F' || ch === '\u0008') out.push({ type: 'backspace' });
      else if (isPrintable(ch)) out.push({ type: 'character', text: ch });
    }
    return out;
  }

  class Engine {
    constructor(doc) { this.document = doc || new PaperDocument(); this.lastVariant = -1; this.n = this.document.seed >>> 0; }
    rand() { this.n = (Math.imul(this.n, 1664525) + 1013904223) >>> 0; return this.n; }
    nextVariant() { let v = this.rand() % 4; if (v === this.lastVariant) v = (v + 1) % 4; this.lastVariant = v; return v; }
    process(input) {
      switch (input.type) {
        case 'character': return this.typeCharacter(input);
        case 'space': return this.typeSpace(input);
        case 'carriageReturn': return this.returnCarriage(input);
        case 'backspace': return this.backspace(input);
        case 'moveLeft': return this.move(-1);
        case 'moveRight': return this.move(1);
      }
      return [];
    }
    ev(at, event) { return { at, event }; }
    sorted(list) { return list.map((e, i) => [e, i]).sort((a, b) => a[0].at - b[0].at || a[1] - b[1]).map((x) => x[0]); }
    typeCharacter(input) {
      const text = input.text;
      if (graphemes(text).length !== 1 || !isPrintable(text)) return [];
      const width = cellWidth(text); const d = this.document;
      if (d.col + width > rightLimit(d.page)) {
        if (d.page.marginBehavior === 'lock') return this.jam(input);
        const ret = this.returnCarriage(input);
        const typed = this.typeNow(text, width, input).map((e) => ({ at: e.at + Timing.leverKeyUp + 0.02, event: e.event }));
        return this.sorted(ret.concat(typed));
      }
      return this.typeNow(text, width, input);
    }
    typeNow(text, width, input) {
      const d = this.document, oldCol = d.col, row = d.row;
      if (!d.strike(text, width)) return this.jam(input);
      const id = keyID(input);
      const e = [
        this.ev(0, { type: 'keyDown', id }),
        this.ev(Timing.strike, { type: 'sound', cue: 'key', variant: this.nextVariant() }),
        this.ev(Timing.strike, { type: 'haptic', cue: 'key' }),
        this.ev(Timing.strike, { type: 'typebarStrike', row, col: oldCol, text }),
        this.ev(Timing.advance, { type: 'carriageMoved', toCol: d.col }),
        this.ev(Timing.keyUp, { type: 'keyUp', id }),
      ].concat(this.bellEvents(oldCol, d.col));
      return this.sorted(e);
    }
    typeSpace(input) {
      const d = this.document;
      if (d.col >= rightLimit(d.page)) return d.page.marginBehavior === 'lock' ? this.jam(input) : this.returnCarriage(input);
      const oldCol = d.col; d.space();
      const e = [
        this.ev(0, { type: 'keyDown', id: 'space' }),
        this.ev(Timing.strike, { type: 'sound', cue: 'space' }),
        this.ev(Timing.strike, { type: 'haptic', cue: 'space' }),
        this.ev(Timing.advance, { type: 'carriageMoved', toCol: d.col }),
        this.ev(Timing.keyUp, { type: 'keyUp', id: 'space' }),
      ].concat(this.bellEvents(oldCol, d.col));
      return this.sorted(e);
    }
    returnCarriage() {
      const d = this.document, from = d.col; d.carriageReturn();
      const dur = Timing.carriageReturnDuration(from - d.page.leftMargin);
      return this.sorted([
        this.ev(0, { type: 'keyDown', id: 'return' }),
        this.ev(0, { type: 'sound', cue: 'lever' }),
        this.ev(0, { type: 'haptic', cue: 'lever' }),
        this.ev(0.02, { type: 'lineFeed', toRow: d.row, duration: Timing.lineFeed }),
        this.ev(0.03, { type: 'sound', cue: 'paper' }),
        this.ev(0.05, { type: 'carriageReturn', fromCol: from, toCol: d.col, duration: dur }),
        this.ev(0.05, { type: 'sound', cue: 'slide' }),
        this.ev(0.05 + dur, { type: 'haptic', cue: 'carriageStop' }),
        this.ev(Timing.leverKeyUp, { type: 'keyUp', id: 'return' }),
      ]);
    }
    backspace(input) {
      const d = this.document; if (!d.backspace()) return this.jam(input);
      return [
        this.ev(0, { type: 'keyDown', id: 'back' }),
        this.ev(Timing.strike, { type: 'sound', cue: 'tick' }),
        this.ev(Timing.strike, { type: 'haptic', cue: 'key' }),
        this.ev(Timing.advance, { type: 'carriageMoved', toCol: d.col }),
        this.ev(Timing.keyUp, { type: 'keyUp', id: 'back' }),
      ];
    }
    move(delta) {
      const d = this.document;
      if (!d.moveCarriage(delta)) return this.jam({ type: delta < 0 ? 'moveLeft' : 'moveRight' });
      return [this.ev(0, { type: 'sound', cue: 'tick' }), this.ev(0, { type: 'carriageMoved', toCol: d.col })];
    }
    jam(input) {
      const id = keyID(input);
      return [
        this.ev(0, { type: 'keyDown', id }), this.ev(0.004, { type: 'blocked' }),
        this.ev(0.004, { type: 'sound', cue: 'jam' }), this.ev(0.004, { type: 'haptic', cue: 'jam' }),
        this.ev(Timing.keyUp, { type: 'keyUp', id }),
      ];
    }
    bellEvents(oldCol, newCol) {
      const b = bellColumn(this.document.page);
      if (!(oldCol < b && newCol >= b)) return [];
      return [this.ev(Timing.bell, { type: 'bellRung' }), this.ev(Timing.bell, { type: 'sound', cue: 'bell' }),
        this.ev(Timing.bell, { type: 'haptic', cue: 'bell' })];
    }
  }

  const api = { Timing, standardPage, validated, rightLimit, bellColumn, cellWidth, isPrintable, graphemes,
    stableHash, jitter, PaperDocument, Engine, sequence, keyID };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TW = api;
})(typeof window !== 'undefined' ? window : globalThis);
