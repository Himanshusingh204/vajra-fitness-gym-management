const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { APP, isApp, isExternal, fileFor, isStoreKey, isSavable } = require('./rules');

test('only the bundled app counts as the app', () => {
  assert.ok(isApp(`${APP}/partner`));
  for (const url of ['app://evil/partner', 'https://kavach/partner', 'file:///C:/Windows', 'not a url']) assert.ok(!isApp(url));
});

test('only web, mail and phone links reach the system', () => {
  assert.ok(isExternal('https://maps.google.com'));
  assert.ok(isExternal('tel:9999999999'));
  for (const url of ['file:///C:/x.exe', 'ms-settings:', 'javascript:alert(1)', '']) assert.ok(!isExternal(url));
});

test('files outside the app folder are refused', () => {
  const root = path.resolve('app');
  assert.equal(fileFor(root, '/_expo/a.js'), path.join(root, '_expo', 'a.js'));
  for (const p of ['/../main.js', '/%2e%2e/main.js', '/..%5cmain.js', '/%', '/../app-other/x']) assert.equal(fileFor(root, p), null);
});

test('storage keys and file names are limited', () => {
  assert.ok(isStoreKey('vf.refreshToken'));
  assert.ok(isStoreKey('tasks.6f4408eb-986e-4884-919f-2d6002907afb'));
  assert.ok(isStoreKey('vf.copies'));
  assert.ok(isStoreKey('outbox.6f4408eb-986e-4884-919f-2d6002907afb'));
  assert.ok(!isStoreKey('__proto__'));
  assert.ok(isSavable('members-2026-12-24.csv'));
  for (const name of ['a.exe', '..\\a.pdf', 'C:\\a.pdf', 'a.pdf.exe', '']) assert.ok(!isSavable(name));
});
