/* Reference-fidelity text model (browser mirror of Typewriter/Core/Printing/WrappedText.swift).
 * Pure functions; no DOM. Behaviour is measured from the reference footage:
 *  - ~21 characters per line (the reference wraps "ways!" at 22 chars and "notes in" at 23),
 *  - word-level soft wrap (a word that no longer fits jumps to the next line as a whole),
 *  - trailing spaces hang past the right edge instead of wrapping,
 *  - hard newline starts a new line,
 *  - counter counts extended grapheme clusters, limit 3,000.
 */
(function (root) {
  'use strict';
  const MAX_COLS = 21;
  const LIMIT = 3000;

  const segmenter = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  const graphemes = (s) => segmenter ? [...segmenter.segment(s)].map((x) => x.segment) : [...s];

  function isWide(g) {
    const v = g.codePointAt(0);
    return (v >= 0x1100 && v <= 0x115F) || (v >= 0x2E80 && v <= 0xA4CF) || (v >= 0xAC00 && v <= 0xD7A3) ||
      (v >= 0xF900 && v <= 0xFAFF) || (v >= 0xFE30 && v <= 0xFE6F) || (v >= 0xFF00 && v <= 0xFF60) ||
      (v >= 0xFFE0 && v <= 0xFFE6) || (v >= 0x1F300 && v <= 0x1FAFF) || (v >= 0x20000 && v <= 0x3FFFD);
  }
  const width = (g) => (isWide(g) ? 2 : 1);

  /** items: array of graphemes. Returns { cells:[{line,col,w}], lineCount, caret:{line,col} } */
  function layout(items, maxCols) {
    maxCols = maxCols || MAX_COLS;
    const cells = new Array(items.length);
    let line = 0, col = 0, wordStart = -1, lineStart = 0;
    for (let i = 0; i < items.length; i++) {
      const g = items[i];
      if (g === '\n' || g === '\r\n' || g === '\r') {
        cells[i] = { line, col, w: 0 };
        line++; col = 0; wordStart = -1; lineStart = i + 1; continue;
      }
      if (g === ' ' || g === '\t') {            // spaces hang; never wrap
        cells[i] = { line, col, w: 1 }; col += 1; wordStart = -1; continue;
      }
      const w = width(g);
      if (wordStart < 0) wordStart = i;
      if (col + w > maxCols) {
        if (wordStart > lineStart) {            // move the whole word down
          line++; col = 0; lineStart = wordStart;
          for (let k = wordStart; k < i; k++) { const cw = width(items[k]); cells[k] = { line, col, w: cw }; col += cw; }
        } else {                                 // single over-long word: hard break
          line++; col = 0; lineStart = i; wordStart = i;
        }
      }
      cells[i] = { line, col, w }; col += w;
    }
    return { cells, lineCount: line + 1, caret: { line, col } };
  }

  /** Deterministic 0..1 noise from an integer (mirrors InkJitter's role; exact stream not shared with Swift). */
  function noise(n) {
    let s = (n * 2654435761) >>> 0; s ^= s >>> 15; s = Math.imul(s, 2246822519) >>> 0; s ^= s >>> 13;
    s = Math.imul(s, 3266489917) >>> 0; s ^= s >>> 16; return (s >>> 0) / 4294967296;
  }

  /** Ink for one printed glyph. Word-level variation (whole words are lighter/darker in the footage) + per-glyph jitter. */
  function ink(seed, wordIndex, charIndex) {
    const word = noise(seed * 977 + wordIndex * 131 + 7);
    const glyph = noise(seed * 1013 + charIndex * 17 + 3);
    return {
      density: Math.max(0.36, Math.min(0.97, 0.95 - 0.55 * word * word * word + (glyph - 0.5) * 0.12)),
      dy: (glyph - 0.5) * 1.6,          // px at u = 1
      dx: (noise(charIndex * 31 + seed) - 0.5) * 0.9,
      rot: (noise(charIndex * 53 + seed) - 0.5) * 2.2,
    };
  }

  const api = { MAX_COLS, LIMIT, graphemes, width, layout, noise, ink };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RefModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
