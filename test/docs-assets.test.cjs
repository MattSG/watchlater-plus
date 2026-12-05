const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync, readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');
const { webExtBin } = require('../scripts/sign-firefox.cjs');

const root = path.resolve(__dirname, '..');

test('the docs asset generator writes every committed image', () => {
  const source = readFileSync(
    path.join(root, 'scripts/docs-assets.cjs'),
    'utf8',
  );
  const committed = ['docs/images', 'docs/store'].flatMap((dir) =>
    readdirSync(path.join(root, dir)).filter(
      (name) => name !== 'icon.svg' && !name.endsWith('.md'),
    ),
  );
  assert.ok(committed.length > 0);
  for (const name of committed)
    assert.ok(source.includes(`'${name}'`), `${name} has no generator`);
});

test('web-ext resolves through its package entry, not a hardcoded path', () => {
  const bin = webExtBin();
  const pkg = path.dirname(require.resolve('web-ext', { paths: [root] }));
  assert.ok(path.resolve(bin).startsWith(path.resolve(pkg, '..')));
  assert.equal(existsSync(bin), true);
});
