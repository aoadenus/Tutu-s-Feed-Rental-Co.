const test = require('node:test');
const assert = require('node:assert/strict');
const access = require('../services/access');
test('production fails closed without strong access credentials', () => {
  assert.throws(() => access({ NODE_ENV: 'production' }));
  assert.throws(() => access({ NODE_ENV: 'production', DEMO_USER: 'demo', DEMO_PASSWORD: 'short' }));
});
test('access blocks missing/wrong credentials and accepts the configured pair', () => {
  const guard = access({ NODE_ENV: 'production', DEMO_USER: 'demo', DEMO_PASSWORD: 'long-test-password' });
  for (const [header, expected] of [['', false], ['Basic ' + Buffer.from('demo:wrong').toString('base64'), false], ['Basic ' + Buffer.from('demo:long-test-password').toString('base64'), true]]) {
    let allowed = false;
    const res = { set() {}, status(code) { assert.equal(code, 401); return this; }, send() {} };
    guard({ get: () => header }, res, () => { allowed = true; });
    assert.equal(allowed, expected);
  }
});
