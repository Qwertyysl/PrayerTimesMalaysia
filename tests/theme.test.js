// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
require('../utils/theme.js');
const { resolve } = globalThis.AppTheme;

test('auto follows the Hijri month', () => {
  assert.strictEqual(resolve({ darkMode: false }, { month: 6 }).key, 'biasa-terang');
  assert.strictEqual(resolve({ appTheme: 'auto', darkMode: true }, { month: 9 }).key, 'ramadan-malam');
  assert.strictEqual(resolve({ appTheme: 'auto', darkMode: false }, { month: 10 }).key, 'raya-ketupat');
});

test('a chosen theme wins over the month; old "classic" means biasa', () => {
  assert.strictEqual(resolve({ appTheme: 'raya', darkMode: true }, { month: 1 }).key, 'raya-songket');
  assert.strictEqual(resolve({ appTheme: 'ramadhan', darkMode: false }, null).key, 'ramadan-siang');
  assert.strictEqual(resolve({ appTheme: 'classic', darkMode: true }, { month: 9 }).key, 'biasa-gelap');
});
