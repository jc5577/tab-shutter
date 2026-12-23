import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expandPattern, validatePattern } from '../src/lib/pattern.js';
import { DEFAULTS } from '../src/lib/settings.js';

const context = {
  date: new Date(2026, 0, 2, 3, 4, 5),
  num: 7,
  title: 'Order 42 | Example: Store',
  url: 'http://localhost:4200/orders/42?x=1',
};
const expand = (pattern, overrides) => expandPattern(pattern, { ...context, ...overrides });

test('date, time and counter are zero-padded; MM and mm differ', () => {
  assert.equal(expand('${YYYY}-${MM}-${DD} ${hh}.${mm}.${ss} ${NUM}'), '2026-01-02 03.04.05 000007');
});

test('page values are path-safe and space-free', () => {
  assert.equal(expand('${title}_${host}_${path}'), 'Order-42-Example-Store_localhost-4200_orders-42');
});

test('a hostile title cannot create folders or escape Downloads', () => {
  assert.equal(expand('shots/${title}', { title: '../../etc/passwd' }), 'shots/etc-passwd');
});

test('empty page values fall back', () => {
  assert.equal(expand('${title}_${path}', { title: '', url: 'https://a.com/' }), 'untitled_root');
});

test('browser pages without title or URL fall back', () => {
  assert.equal(expand('${title}_${host}_${path}', { title: undefined, url: undefined }), 'untitled_local_root');
});

test('random length matches the number of Rs', () => {
  assert.match(expand('${RRRRRR}'), /^[a-z0-9]{6}$/);
});

test('both slashes separate folders', () => {
  assert.equal(expand('a\\b/c'), 'a/b/c');
});

test('validation', () => {
  assert.equal(validatePattern(DEFAULTS.pattern), null);
  assert.equal(validatePattern('${R}${RRRRRRRR}'), null);
  for (const bad of ['', '/abs/x', '~/x', 'C:\\x', 'folder/', 'a/../b', '${user}', '${yyyy}']) {
    assert.ok(validatePattern(bad), `expected "${bad}" to be rejected`);
  }
});
