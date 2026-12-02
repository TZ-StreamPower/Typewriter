// node --test preview/reference/model.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('./model.js');

const lines = (s) => {
  const items = M.graphemes(s), L = M.layout(items), out = [];
  items.forEach((g, i) => { const c = L.cells[i]; if (g === '\n') return; (out[c.line] = out[c.line] || []).push(g); });
  return out.map((l) => (l || []).join(''));
};

test('wraps like the reference footage (21 columns, word-level)', () => {
  // Measured wrap points in the reference: "...cool!" / "...notes" / "in best possible" / "ways!"
  assert.deepEqual(lines('This App is so cool! Write and save notes in best possible ways!').map((s) => s.trimEnd()),
    ['This App is so cool!', 'Write and save notes', 'in best possible', 'ways!']);
});

test('a word that stops fitting moves down as a whole', () => {
  const l = lines('abcdefghij klmnopqrstuvwxyz'.slice(0, 22));   // 10 + space + 11 = 22 chars
  assert.deepEqual(l.map((s) => s.trimEnd()), ['abcdefghij', 'klmnopqrstu']);
});

test('trailing spaces hang and do not wrap', () => {
  const items = M.graphemes('x'.repeat(21) + '   ');
  const L = M.layout(items);
  assert.equal(L.lineCount, 1); assert.equal(L.caret.col, 24);
});

test('over-long word breaks hard at the column limit', () => {
  const l = lines('a'.repeat(50));
  assert.deepEqual(l.map((s) => s.length), [21, 21, 8]);
});

test('newline starts a new line and caret follows', () => {
  const L = M.layout(M.graphemes('ab\ncd\n'));
  assert.equal(L.lineCount, 3); assert.deepEqual(L.caret, { line: 2, col: 0 });
});

test('graphemes: emoji family and combining marks count once; wide glyphs take 2 cells', () => {
  assert.equal(M.graphemes('👨‍👩‍👧').length, 1); assert.equal(M.graphemes('é').length, 1);
  assert.equal(M.width('汉'), 2);
  const L = M.layout(M.graphemes('汉'.repeat(11)));         // 22 cells > 21 -> wraps
  assert.equal(L.lineCount, 2);
});

test('ink is deterministic and bounded', () => {
  const a = M.ink(5, 2, 9), b = M.ink(5, 2, 9);
  assert.deepEqual(a, b); assert.ok(a.density >= 0.41 && a.density <= 1);
  const ds = Array.from({ length: 200 }, (_, i) => M.ink(5, i, i).density);
  assert.ok(Math.max(...ds) - Math.min(...ds) > 0.3, 'words should differ visibly in darkness');
});
