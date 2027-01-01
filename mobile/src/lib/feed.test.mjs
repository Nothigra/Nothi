// node --test src/lib/feed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFeed } from './feed.js';

const P = (id, seller_id, x = {}) => ({ id, seller_id, sales_count: 10, rating: 4, software: ['CapCut'], ...x });
const many = Array.from({ length: 30 }, (_, i) => P(`p${i}`, `s${i % 5}`, { sales_count: (i % 5) * 50 }));

test('keeps every product once', () => {
  const r = buildFeed(many);
  assert.equal(new Set(r.map((p) => p.id)).size, 30);
});
test('never the same creator twice in a row when it can be avoided', () => {
  for (let seed = 1; seed < 40; seed += 1) {
    const r = buildFeed([P('a1', 'a'), P('a2', 'a'), P('a3', 'a'), P('b', 'b'), P('c', 'c')], { seed });
    for (let i = 1; i < r.length; i += 1) assert.notEqual(r[i].seller_id, r[i - 1].seller_id, `seed ${seed}: ${r.map((p) => p.id)}`);
  }
});
test('a single creator still works', () => assert.equal(buildFeed([P('a', 'a'), P('b', 'a')]).length, 2));
test('seen goes last, the one seen longest ago first', () => {
  const r = buildFeed(many, { seen: ['p3', 'p7'] }).map((p) => p.id);
  assert.deepEqual(r.slice(-2), ['p7', 'p3']);
});
test('excluded never shows, the wrong software comes after the right one', () => {
  const r = buildFeed([P('b', 'b', { software: ['Blender'], sales_count: 999 }), P('a', 'a'), P('c', 'c')], { exclude: ['c'], works: (p) => p.software.includes('CapCut') });
  assert.deepEqual(r.map((p) => p.id), ['a', 'b']);
});
test('small shops appear in the first eight', () => {
  const r = buildFeed(many, { seed: 3 }).slice(0, 8);
  assert.ok(r.some((p) => p.sales_count < 100));
});
test('empty', () => assert.deepEqual(buildFeed([]), []));
