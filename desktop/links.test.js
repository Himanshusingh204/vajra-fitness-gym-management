const test = require('node:test');
const assert = require('node:assert');
const { SITE, isInApp, isExternal } = require('./links');

test('only the site and Razorpay open inside the app', () => {
  assert.ok(isInApp(`${SITE}/owner`));
  assert.ok(isInApp('https://api.razorpay.com/v1/checkout'));
  assert.ok(!isInApp(`${SITE}.evil.com/owner`));
  assert.ok(!isInApp('https://notrazorpay.com'));
  assert.ok(!isInApp('http://api.razorpay.com'));
  assert.ok(!isInApp('file:///C:/Windows'));
  assert.ok(!isInApp('not a url'));
});

test('only web, mail and phone links reach the system', () => {
  assert.ok(isExternal('https://maps.google.com'));
  assert.ok(isExternal('mailto:a@b.in'));
  for (const url of ['file:///C:/x.exe', 'ms-settings:', 'javascript:alert(1)', '']) assert.ok(!isExternal(url));
});
