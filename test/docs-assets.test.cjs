const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { webExtBin } = require('../scripts/sign-firefox.cjs');

const root = path.resolve(__dirname, '..');

test('the docs asset generator covers every committed image', () => {
  const source = require('node:fs').readFileSync(
    path.join(root, 'scripts/docs-assets.cjs'),
    'utf8',
  );
  assert.ok(source.includes("dir: 'docs/images'"));
  assert.ok(source.includes("dir: 'docs/store'"));
  assert.ok(source.includes("path.join(out, 'icon-128.png')"));
  assert.ok(source.includes('watchlater-plus.ico'));
  assert.ok(existsSync(path.join(root, 'docs/store/icon.svg')));
});

test('web-ext resolves through its package entry, not a hardcoded path', () => {
  const bin = webExtBin();
  assert.match(bin, /web-ext[\\/]+bin[\\/]+web-ext\.js$/);
  assert.equal(existsSync(bin), true);
});
