const test = require('node:test');
const assert = require('node:assert/strict');
const MT = require('./core.js');
const L = MT.lexicon;

test('lexicon is labelled as a demonstration, not complete', () => {
  assert.equal(L.META.kind, 'demonstration'); assert.equal(L.META.complete, false);
  assert.ok(L.META.chars > 400 && L.META.words > 50);
});

test('every dictionary character is a single Han grapheme (no stray Latin / multi-codepoint entries)', () => {
  for (const [syl, chars] of Object.entries(L.syllables)) for (const c of chars) {
    assert.equal(MT.graphemes(c).length, 1, syl + c); assert.ok(MT.isHan(c), syl + ' ' + c);
  }
  for (const w of L.words) { assert.equal(w.syl.length, MT.graphemes(w.s).length, w.key); assert.equal(MT.graphemes(w.s).length, MT.graphemes(w.t).length, w.key); }
});

test('unicode: graphemes, astral Han and rejection of non-blockable text', () => {
  assert.deepEqual(MT.graphemes('你好'), ['你', '好']);
  assert.deepEqual(MT.graphemes('𠮷野'), ['𠮷', '野']);          // U+20BB7 is one grapheme / one block
  assert.ok(MT.isHan('𠮷')); assert.ok(!MT.isHan('a')); assert.ok(!MT.isBlockable('😀')); assert.ok(MT.isBlockable('，')); assert.ok(MT.isBlockable('「'));
  assert.equal(MT.graphemes('é').length, 1);
});

test('IME composition: nothing is committed while composing; commit comes only from final text', () => {
  const mid = MT.ingest('ni', true); assert.deepEqual(mid.commit, []); assert.equal(mid.buffer, null);
  const done = MT.ingest('你好', false); assert.deepEqual(done.commit, ['你', '好']); assert.equal(done.buffer, '');
  // IME that commits raw Latin on Enter: letters become the built-in Pinyin buffer, never blocks
  const raw = MT.ingest('nihao', false); assert.deepEqual(raw.commit, []); assert.equal(raw.buffer, 'nihao');
  // mixed, and junk is rejected
  const mix = MT.ingest('你ha😀', false); assert.deepEqual(mix.commit, ['你']); assert.equal(mix.buffer, 'ha'); assert.deepEqual(mix.rejected, ['😀']);
});

test('pinyin segmentation: greedy, apostrophe boundary, v for ü', () => {
  assert.deepEqual(MT.segment('nihao').syl.map((s) => s.s), ['ni', 'hao']);
  assert.deepEqual(MT.segment("xi'an").syl.map((s) => s.s), ['xi', 'an']);
  assert.deepEqual(MT.segment('xian').syl.map((s) => s.s), ['xian']);
  assert.deepEqual(MT.segment('nvren').syl.map((s) => s.s), ['nv', 'ren']);
  assert.deepEqual(MT.segment('nüren').syl.map((s) => s.s), ['nv', 'ren']);
  assert.equal(MT.segment('nix').rest, 'x');
});

test('candidate selection: words before characters, letters consumed per candidate', () => {
  const c = MT.candidates('nihao', 's');
  assert.equal(c[0].text, '你好'); assert.equal(c[0].letters, 5); assert.equal(c[0].kind, 'word');
  const first = c.find((x) => x.kind === 'char'); assert.equal(first.text, '你'); assert.equal(first.letters, 2);
  // choosing 你 leaves "hao"
  assert.equal('nihao'.slice(first.letters), 'hao');
  assert.equal(MT.candidates('zzz', 's').length, 0);
  assert.ok(MT.candidates('zh', 's').length > 0);                  // prefix offers
  assert.ok(MT.candidates('zh', 's').every((x) => x.letters === 0 && x.kind === 'prefix'));
});

test('Simplified vs Traditional candidates are different characters, not font variants', () => {
  assert.equal(MT.candidates('guo', 's')[0].text, '国'); assert.equal(MT.candidates('guo', 't').find((c) => c.kind === 'char').text, '國'); assert.ok(MT.candidates('guo', 't').some((c) => c.text === '過'));
  assert.ok(MT.candidates('zhongguo', 't').some((c) => c.text === '中國')); assert.ok(MT.candidates('zhongguo', 's').some((c) => c.text === '中国'));
  assert.ok(MT.candidates('hanzi', 't').some((c) => c.text === '漢字'));
});

test('script mapping is one-to-many: 发 -> 發 | 髮, 后 -> 後 | 后, and many-to-one back', () => {
  assert.deepEqual(MT.forms('发', 't'), ['發', '髮']); assert.ok(MT.ambiguous('发')); assert.ok(!MT.ambiguous('国'));
  const fa = MT.candidates('fa', 't').map((c) => c.text); assert.ok(fa.includes('發') && fa.includes('髮'));
  assert.equal(MT.convertChar('髮', 's'), '发'); assert.equal(MT.convertChar('發', 's'), '发'); assert.equal(MT.convertChar('国', 't'), '國');
  assert.deepEqual(MT.variants('發').sort(), ['发', '髮'].sort());
  assert.equal(MT.convertChar('，', 't'), '，');                  // neutral punctuation untouched
  assert.equal(MT.convertChar('人', 't'), '人');                  // identical in both scripts
});

test('typesetting order: horizontal L->R, T->B; vertical T->B, columns R->L', () => {
  assert.deepEqual(MT.cellOf(0, 'h'), { row: 0, col: 0 }); assert.deepEqual(MT.cellOf(5, 'h'), { row: 0, col: 5 }); assert.deepEqual(MT.cellOf(6, 'h'), { row: 1, col: 0 });
  assert.deepEqual(MT.cellOf(0, 'v'), { row: 0, col: 5 }); assert.deepEqual(MT.cellOf(5, 'v'), { row: 5, col: 5 }); assert.deepEqual(MT.cellOf(6, 'v'), { row: 0, col: 4 });
  for (const dir of ['h', 'v']) for (let i = 0; i < MT.CAPACITY; i++) { const c = MT.cellOf(i, dir); assert.equal(MT.indexOf(c.row, c.col, dir), i); }
  const cells = new Set(MT.layout(MT.CAPACITY, 'v').map((c) => c.row + ',' + c.col)); assert.equal(cells.size, MT.CAPACITY);
});

test('mirrored printing blocks: the forme is the mirror image; every glyph is mirrored', () => {
  for (const dir of ['h', 'v']) {
    const read = MT.layout(8, dir), f = MT.forme(8, dir);
    f.forEach((c, i) => { assert.equal(c.mirrored, true); assert.equal(c.row, read[i].row); assert.equal(c.col, MT.SIDE - 1 - read[i].col); });
  }
  // first character of a horizontal line sits at the RIGHT of the forme
  assert.equal(MT.forme(1, 'h')[0].col, MT.SIDE - 1);
  // reading the horizontal forme left-to-right gives reversed text
  const text = ['甲', '乙', '丙'], f = MT.forme(3, 'h'); const byCol = f.map((c, i) => [c.col, text[i]]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('');
  assert.equal(byCol, '丙乙甲');
});

test('final print orientation: print(forme(x)) == reading layout, glyphs upright', () => {
  for (const dir of ['h', 'v']) {
    const read = MT.layout(MT.CAPACITY, dir), back = MT.forme(MT.CAPACITY, dir).map(MT.printCell);
    back.forEach((c, i) => { assert.equal(c.mirrored, false); assert.equal(c.row, read[i].row); assert.equal(c.col, read[i].col); });
  }
  const c = new MT.Composition(); c.insertMany(0, ['你', '好', '吗']);
  const p = MT.plan(c.blocks, 'h', [1, 1, 1], [1, 1, 1], 3); assert.deepEqual(p.map((x) => x.ch), ['你', '好', '吗']); assert.ok(p.every((x) => x.mirrored === false));
  assert.deepEqual(p.map((x) => x.col), [0, 1, 2]);
  const pv = MT.plan(c.blocks, 'v', [1, 1, 1], [1, 1, 1], 3); assert.deepEqual(pv.map((x) => [x.row, x.col]), [[0, 5], [1, 5], [2, 5]]);
});

test('print plan: deterministic, legible floor, imperfect transfer grows with low ink / pressure', () => {
  const c = new MT.Composition(); c.insertMany(0, ['木', '活', '字']);
  const a = MT.plan(c.blocks, 'h', [1, 0.2, 0], [1, 0.2, 0], 7), b = MT.plan(c.blocks, 'h', [1, 0.2, 0], [1, 0.2, 0], 7);
  assert.deepEqual(a, b);
  assert.ok(a.every((x) => x.density >= 0.42 && x.density <= 0.98));
  assert.ok(a[0].density > a[2].density); assert.ok(a[2].speck > a[0].speck);
});

test('composition editing: insert, quad spaces, replace, move, remove, undo, capacity', () => {
  const c = new MT.Composition(); c.insertMany(0, ['一', '二', '三']);
  assert.equal(c.text, '一二三'); c.insert(1, ''); assert.equal(c.text, '一　二三');
  c.replace(0, '壹'); assert.equal(c.text, '壹　二三'); c.move(0, 3); assert.equal(c.text, '　二三壹');
  c.remove(0); assert.equal(c.text, '二三壹');
  assert.ok(c.undo()); assert.equal(c.text, '　二三壹'); c.undo(); c.undo(); c.undo(); assert.equal(c.text, '一二三');
  assert.ok(c.undo()); assert.ok(c.undo()); assert.ok(c.undo()); assert.ok(!c.undo()); assert.equal(c.blocks.length, 0);
  for (let i = 0; i < 50; i++) c.insert(c.blocks.length, '字'); assert.equal(c.blocks.length, MT.CAPACITY); assert.equal(c.insert(0, '字'), null);
  assert.equal(c.remove(99), false);
});

test('script switch converts blocks and is undoable; direction is independent of content', () => {
  const c = new MT.Composition(); c.insertMany(0, ['汉', '字', '发']);
  c.setScript('t'); assert.equal(c.text, '漢字發'); c.setScript('s'); assert.equal(c.text, '汉字发');
  c.undo(); assert.equal(c.text, '漢字發'); c.setDir('v'); assert.equal(c.dir, 'v'); assert.equal(c.text, '漢字發');
});

test('persistence round-trips and survives corrupt / hostile data', () => {
  const c = new MT.Composition({ script: 't', dir: 'v' }); c.insertMany(0, ['漢', '字']); c.insert(1, '');
  const d = MT.deserialize(MT.serialize(c)); assert.equal(d.text, c.text); assert.equal(d.script, 't'); assert.equal(d.dir, 'v');
  for (const bad of [null, undefined, '', '{', '[]', '{"v":99,"blocks":[]}', '{"v":1,"blocks":"x"}', 'null']) { const e = MT.deserialize(bad); assert.equal(e.blocks.length, 0); assert.equal(e.script, 's'); }
  const hostile = MT.deserialize(JSON.stringify({ v: 1, script: 'x', dir: 'z', blocks: ['你', 'ab', 5, '<script>', '😀', '好', null] }));
  assert.equal(hostile.text, '你好'); assert.equal(hostile.script, 's'); assert.equal(hostile.dir, 'h');
  const big = MT.deserialize(JSON.stringify({ v: 1, blocks: Array(500).fill('字') })); assert.equal(big.blocks.length, MT.CAPACITY);
  const mem = {}; const st = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  assert.ok(MT.save(st, c)); assert.equal(MT.load(st).text, c.text);
  assert.equal(MT.save({ setItem() { throw new Error('quota'); } }, c), false); assert.equal(MT.load({ getItem() { throw new Error('x'); } }).blocks.length, 0);
});

test('vertical punctuation: direction toggle converts quotes, brackets, ellipsis, dash and stops cleanly', () => {
  const c = new MT.Composition({ script: 's', dir: 'h' });
  c.insertMany(0, ['“', '春', '风', '”', '，', '（', '一', '）', '…', '—', '。']);
  c.setDir('v');
  assert.equal(c.text, '﹁春风﹂︐︵一︶︙︱︒');
  c.setDir('h');
  assert.equal(c.text, '“春风”，（一）…—。');
  c.setScript('t');
  assert.equal(c.text, '「春風」，（一）…—。');
  c.setDir('v');
  assert.equal(c.text, '﹁春風﹂︐︵一︶︙︱︒');
  c.undo();
  assert.equal(c.dir, 'v'); // undo restores block array; script/dir conversions stay consistent
  assert.equal(MT.convertPunct('「', 'v', 't'), '﹁');
  assert.equal(MT.convertPunct('﹁', 'h', 't'), '「');
  assert.equal(MT.convertPunct('﹁', 'h', 's'), '“');
  assert.equal(MT.convertPunct('，', 'v', 's'), '︐');
  assert.equal(MT.convertPunct('…', 'v', 's'), '︙');
  assert.equal(MT.convertPunct('—', 'v', 's'), '︱');
});
