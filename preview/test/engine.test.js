// Run: node --test preview/test
// Executes the same scenarios as Tests/TypewriterTests/*.swift against the JS mirror.
// This verifies the *logic design*, not the Swift implementation.
const test = require('node:test');
const assert = require('node:assert/strict');
const TW = require('../engine.js');

const mk = (over = {}, seed = 1) => new TW.Engine(new TW.PaperDocument(Object.assign(TW.standardPage(), over), seed));
const type = (e, s) => TW.sequence(s).forEach((i) => e.process(i));
const isStrike = (x) => x.event.type === 'typebarStrike';

test('typing advances carriage and prints', () => {
  const e = mk(); type(e, 'ab');
  assert.equal(e.document.plainText(), 'ab');
  assert.equal(e.document.col, e.document.page.leftMargin + 2);
});

test('space advances without ink', () => {
  const e = mk(); type(e, 'a b');
  assert.equal(e.document.plainText(), 'a b');
  assert.equal(e.document.strikeCount, 2);
});

test('return advances line and resets carriage', () => {
  const e = mk(); type(e, 'a\nb');
  assert.equal(e.document.plainText(), 'a\nb');
  assert.equal(e.document.row, 1);
});

test('backspace lifts ink and stops at left margin', () => {
  const e = mk(); type(e, 'a'); e.process({ type: 'backspace' });
  assert.equal(e.document.plainText(), '');
  assert.ok(e.process({ type: 'backspace' }).some((x) => x.event.type === 'blocked'));
});

test('auto-return wraps at right margin', () => {
  const e = mk({ columns: 30, leftMargin: 2, rightMargin: 2 });
  type(e, 'x'.repeat(26)); assert.equal(e.document.row, 0);
  type(e, 'y'); assert.equal(e.document.row, 1);
  assert.ok(e.document.plainText().endsWith('\ny'));
});

test('lock mode jams at right margin', () => {
  const e = mk({ columns: 30, leftMargin: 2, rightMargin: 2, marginBehavior: 'lock' });
  type(e, 'x'.repeat(26));
  assert.ok(e.process({ type: 'character', text: 'y' }).some((x) => x.event.type === 'blocked'));
  assert.equal(e.document.row, 0); assert.equal(e.document.strikeCount, 26);
});

test('bell rings exactly once when crossing the bell column', () => {
  const e = mk(); let bells = 0;
  for (let i = 0; i < 36; i++) bells += e.process({ type: 'character', text: 'x' }).filter((x) => x.event.type === 'bellRung').length;
  assert.equal(bells, 1);
});

test('events sorted; keyDown < strike < keyUp', () => {
  const e = mk(); const ev = e.process({ type: 'character', text: 'q' });
  const ats = ev.map((x) => x.at); assert.deepEqual(ats, [...ats].sort((a, b) => a - b));
  const i = (f) => ev.findIndex(f);
  const down = i((x) => x.event.type === 'keyDown'), strike = i(isStrike), up = i((x) => x.event.type === 'keyUp');
  assert.ok(down < strike && strike < up);
});

test('sound, haptic and strike share one timestamp', () => {
  const e = mk(); const ev = e.process({ type: 'character', text: 'a' });
  const s = ev.find((x) => x.event.type === 'sound').at, h = ev.find((x) => x.event.type === 'haptic').at, t = ev.find(isStrike).at;
  assert.equal(s, h); assert.equal(s, t);
});

test('key sound variant never repeats consecutively', () => {
  const e = mk(); let last = -1;
  for (let n = 0; n < 200; n++) {
    for (const x of e.process({ type: 'character', text: 'a' })) {
      if (x.event.type === 'sound' && x.event.cue === 'key') { assert.notEqual(x.event.variant, last); last = x.event.variant; }
    }
  }
});

test('control characters are ignored', () => {
  const e = mk(); assert.deepEqual(e.process({ type: 'character', text: '\u001B' }), []);
  assert.ok(e.document.isEmpty);
});

test('unicode: graphemes, wide characters, backspace rewinds a wide glyph', () => {
  assert.equal(TW.cellWidth('汉'), 2); assert.equal(TW.cellWidth('é'), 1);
  const fam = '👨‍👩‍👧', combo = 'é';
  assert.equal(TW.graphemes(fam).length, 1); assert.equal(TW.graphemes(combo).length, 1);
  const e = mk(); const start = e.document.col;
  e.process({ type: 'character', text: '汉' }); assert.equal(e.document.col, start + 2);
  e.process({ type: 'backspace' }); assert.equal(e.document.col, start); assert.ok(e.document.isEmpty);
  e.process({ type: 'character', text: fam }); e.process({ type: 'character', text: combo });
  assert.equal(e.document.strikeCount, 2);
});

test('sequence handles paste, tabs and control characters', () => {
  assert.deepEqual(TW.sequence('a b\nc\t\u001B').map((x) => x.type + (x.text || '')),
    ['charactera', 'space', 'characterb', 'carriageReturn', 'characterc', 'space', 'space', 'space', 'space']);
});

test('plainText drops margin and trims trailing space', () => {
  const e = mk(); type(e, 'hi  \nthere');
  assert.equal(e.document.plainText(), 'hi\nthere');
});

test('page validation clamps', () => {
  const v = TW.validated({ columns: 5, leftMargin: 99, rightMargin: -3, bellWarning: 7, marginBehavior: 'lock' });
  assert.equal(v.columns, 24); assert.ok(v.leftMargin <= 8); assert.ok(v.rightMargin >= 0);
});

test('ink jitter is deterministic and bounded', () => {
  const a = TW.jitter(9, 3, 7, 'k'), b = TW.jitter(9, 3, 7, 'k');
  assert.deepEqual(a, b);
  assert.ok(a.density >= 0.72 && a.density <= 0.95); assert.ok(Math.abs(a.rotation) <= 1.2);
});

test('JSON round trip preserves the document', () => {
  const e = mk({}, 5); type(e, 'héllo 世界\nsecond');
  const copy = JSON.parse(JSON.stringify(e.document));
  assert.deepEqual(copy.lines, e.document.lines); assert.equal(copy.seed, 5);
});
