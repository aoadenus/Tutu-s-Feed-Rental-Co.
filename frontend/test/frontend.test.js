const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createApp } = require('../app');
const { createApi } = require('../services/api');
const { removeEquipmentImages } = require('../services/resources');

function mockApi() {
  const calls = [];
  const customer = { id: 1, firstname: 'Avery', lastname: 'Farmer', email: 'avery@example.com' };
  const category = { id: 1, categoryname: 'Farm tools', description: 'Tools' };
  const equipment = { id: 1, equipmentname: 'Compact Tractor (25 HP)', categoryid: 1, categoryname: 'Farm tools', dailyrate: '55.00', quantityavailable: 0 };
  const rental = { id: 1, date: '2026-12-01T10:00:00', customerid: 1, customername: 'Avery Farmer', equipmentid: 1, equipmentname: equipment.equipmentname, quantity: 2 };
  const returned = { ...rental, quantity: 2 };
  const data = {
    '/customers': [customer], '/customers/1': customer,
    '/categories': [category], '/categories/1': category,
    '/equipment': [equipment], '/equipment/1': equipment,
    '/inventory': [equipment], '/rentals': [rental], '/rentals/1': rental,
    '/returns': [returned], '/returns/1': returned,
    '/customers/1/rentals': { customer, active_rentals: [], rental_history: [rental] }
  };
  return {
    calls,
    data,
    async get(path) {
      if (!(path in data)) throw { response: { status: 404, data: { error: 'Not found' } } };
      return { data: data[path] };
    },
    async post(path, body) { calls.push(['post', path, body]); return { data: { id: 2 } }; },
    async put(path, body) { calls.push(['put', path, body]); return { data: {} }; },
    async delete(path) { calls.push(['delete', path]); return { data: {} }; }
  };
}

async function setup(t, api = mockApi()) {
  const app = createApp({ api, csrfSecret: 'test-secret-with-more-than-32-characters' });
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function form(path) {
    const response = await fetch(base + path);
    const html = await response.text();
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const match = html.match(/name="_csrf" value="([^"]+)"/);
    assert.ok(match, `CSRF token missing on ${path}`);
    return { html, cookie, token: match[1] };
  }
  return { base, api, form };
}

test('all pages render simple headings without visible primary-key columns', async t => {
  const { base } = await setup(t);
  const pages = [
    ['/', "Welcome to Tutu's Feed &amp; Rental Co."],
    ['/customers', 'Customers'], ['/customers/new', 'Add Customer'], ['/customers/1', 'Customer Details'],
    ['/customers/1/edit', 'Edit Customer'], ['/customers/1/rentals', 'Customer Rental History'],
    ['/categories', 'Categories'], ['/categories/new', 'Add Category'], ['/categories/1', 'Category Details'],
    ['/categories/1/edit', 'Edit Category'], ['/equipment', 'Equipment'], ['/equipment/new', 'Add Equipment'],
    ['/equipment/1', 'Equipment Details'], ['/equipment/1/edit', 'Edit Equipment'], ['/rentals', 'Rentals'],
    ['/rentals/new', 'New Rental'], ['/rentals/1', 'Rental Details'], ['/rentals/1/edit', 'Edit Rental'],
    ['/returns', 'Returns'], ['/returns/new', 'New Return'], ['/returns/1', 'Return Details'],
    ['/returns/1/edit', 'Edit Return'], ['/inventory', 'Inventory']
  ];
  for (const [path, heading] of pages) {
    const response = await fetch(base + path);
    const html = await response.text();
    assert.equal(response.status, 200, `${path}: ${html}`);
    assert.ok(html.includes(`<h1>${heading}</h1>`), `${path}: missing ${heading}`);
    assert.equal((html.match(/<h1(?:\s[^>]*)?>/g) || []).length, 1, path);
    assert.doesNotMatch(html, /eyebrow|Rooted in agriculture|Manage your business/);
    assert.doesNotMatch(html, /<th[^>]*>\s*(?:id|primary key)\s*<\/th>/i);
  }
  const inventory = await (await fetch(base + '/inventory')).text();
  assert.match(inventory, /Out of Stock/);
  assert.equal((await fetch(base + '/credits')).status, 404);
});

test('forms enforce schema lengths and reject requests without CSRF tokens', async t => {
  const { base, form, api } = await setup(t);
  const customer = await form('/customers/new');
  assert.match(customer.html, /name="firstname"[^>]*maxlength="50"/);
  assert.match(customer.html, /name="email"[^>]*maxlength="100"/);
  const category = await form('/categories/new');
  assert.match(category.html, /name="categoryname"[^>]*maxlength="50"/);
  assert.match(category.html, /name="description"[^>]*maxlength="255"/);
  const equipment = await form('/equipment/new');
  assert.match(equipment.html, /name="equipmentname"[^>]*maxlength="100"/);
  assert.match(equipment.html, /name="dailyrate"[^>]*max="99999999\.99" step="0\.01"/);
  assert.match(equipment.html, /name="quantityavailable"[^>]*max="4294967295" step="1"/);
  assert.match(equipment.html, /enctype="multipart\/form-data"/);
  assert.match(equipment.html, /name="image" type="file" accept="image\/jpeg,image\/png,image\/webp/);
  const rental = await form('/rentals/new');
  assert.match(rental.html, /name="quantity" type="number" min="1" max="4294967295" step="1"/);
  const response = await fetch(base + '/customers', { method: 'POST', body: new URLSearchParams({ firstname: 'A' }), redirect: 'manual' });
  assert.equal(response.status, 403);
  assert.equal(api.calls.length, 0);
});

test('inventory shows available, low stock and out of stock labels', async t => {
  const api = mockApi();
  const get = api.get;
  api.get = async path => path === '/inventory' ? { data: [0, 1, 3].map(quantityavailable => ({
    equipmentname: 'Sample', categoryname: 'Tools', dailyrate: '1.00', quantityavailable
  })) } : get(path);
  const { base } = await setup(t, api);
  const html = await (await fetch(base + '/inventory')).text();
  for (const status of ['Out of Stock', 'Low Stock', 'Available']) {
    assert.match(html, new RegExp(`>${status}</span>`));
  }
});

test('equipment edit forwards stock precondition and all required fields', async t => {
  const { base, form, api } = await setup(t);
  const { cookie, token, html } = await form('/equipment/1/edit');
  assert.match(html, /name="expectedquantityavailable" value="0"/);
  const body = new URLSearchParams({
    _csrf: token, equipmentname: 'Compact Tractor (25 HP)', categoryid: '1',
    dailyrate: '55.00', quantityavailable: '3', expectedquantityavailable: '0'
  });
  const response = await fetch(base + '/equipment/1/update', { method: 'POST', headers: { cookie }, body, redirect: 'manual' });
  assert.equal(response.status, 303);
  assert.deepEqual(api.calls[0], ['put', '/equipment/1', {
    equipmentname: 'Compact Tractor (25 HP)', categoryid: '1', dailyrate: '55.00',
    quantityavailable: '3', expectedquantityavailable: '0'
  }]);
});

test('return edit permits original item even with zero outstanding', async t => {
  const { form } = await setup(t);
  const { html } = await form('/returns/1/edit');
  assert.match(html, /Compact Tractor \(25 HP\) — 2 returnable/);
  assert.match(html, /value="1" selected/);
  assert.match(html, /Show rented items/);
  assert.ok(html.indexOf('Show rented items') < html.indexOf('for="equipmentid"'));
});

test('validation failure preserves entered fields and does not expose backend IDs', async t => {
  const api = mockApi();
  api.post = async () => { throw { response: { status: 400, data: { error: 'Insufficient equipment stock: 123 has 0' } } }; };
  const { base, form } = await setup(t, api);
  const { cookie, token } = await form('/rentals/new');
  const response = await fetch(base + '/rentals', {
    method: 'POST', headers: { cookie }, redirect: 'manual',
    body: new URLSearchParams({ _csrf: token, customerid: '1', equipmentid: '1', quantity: '3' })
  });
  const html = await response.text();
  assert.equal(response.status, 400);
  assert.match(html, /not enough equipment available/);
  assert.match(html, /name="quantity"[^>]*value="3"/);
  assert.doesNotMatch(html, /stock: 123/);
});

test('API failure is an unavailable state rather than a zero dashboard', async t => {
  const api = mockApi();
  api.get = async () => { throw new Error('offline'); };
  const { base } = await setup(t, api);
  const response = await fetch(base + '/');
  assert.equal(response.status, 503);
  assert.match(await response.text(), /service is unavailable/i);
});

test('resource forms translate create, update and delete to the expected API methods', async t => {
  const { base, form, api } = await setup(t);
  const cases = [
    { path: '/customers/new', target: '/customers', expected: 'post', values: { firstname: 'Avery', lastname: 'Farmer', email: 'avery@example.com' } },
    { path: '/categories/1/edit', target: '/categories/1/update', expected: 'put', values: { categoryname: 'Farm tools', description: 'Tools' } },
    { path: '/equipment/1', target: '/equipment/1/delete', expected: 'delete', values: {} }
  ];
  for (const item of cases) {
    const { cookie, token } = await form(item.path);
    const response = await fetch(base + item.target, {
      method: 'POST', headers: { cookie }, redirect: 'manual',
      body: new URLSearchParams({ _csrf: token, ...item.values })
    });
    assert.equal(response.status, 303, item.target);
    assert.equal(api.calls.at(-1)[0], item.expected);
  }
});

test('rental and return forms forward the three transaction fields', async t => {
  const { base, form, api } = await setup(t);
  for (const [page, action, method] of [
    ['/rentals/new', '/rentals', 'post'],
    ['/returns/1/edit', '/returns/1/update', 'put']
  ]) {
    const { cookie, token } = await form(page);
    const response = await fetch(base + action, {
      method: 'POST', headers: { cookie }, redirect: 'manual',
      body: new URLSearchParams({ _csrf: token, customerid: '1', equipmentid: '1', quantity: '2' })
    });
    assert.equal(response.status, 303);
    assert.deepEqual(api.calls.at(-1), [method, method === 'put' ? '/returns/1' : action, { customerid: '1', equipmentid: '1', quantity: '2' }]);
  }
});

test('stale equipment response prompts reload without echoing internal identifiers', async t => {
  const api = mockApi();
  api.put = async () => { throw { response: { status: 409, data: { error: 'Equipment 123 changed' } } }; };
  const { base, form } = await setup(t, api);
  const { cookie, token } = await form('/equipment/1/edit');
  const response = await fetch(base + '/equipment/1/update', {
    method: 'POST', headers: { cookie }, redirect: 'manual',
    body: new URLSearchParams({ _csrf: token, equipmentname: 'Tractor', categoryid: '1', dailyrate: '55', quantityavailable: '3', expectedquantityavailable: '0' })
  });
  const html = await response.text();
  assert.equal(response.status, 409);
  assert.match(html, /Stock changed since this form was opened/);
  assert.match(html, /name="quantityavailable"[^>]*value="3"/);
  assert.match(html, /name="expectedquantityavailable" value="0"/);
  assert.doesNotMatch(html, /Equipment 123/);
});

test('templates escape API data and local assets are served', async t => {
  const api = mockApi();
  const get = api.get;
  api.get = async path => path === '/customers' ? { data: [{ id: 1, firstname: '<script>', lastname: 'Farmer', email: 'x@example.com' }] } : get(path);
  const { base } = await setup(t, api);
  const html = await (await fetch(base + '/customers')).text();
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  const equipment = await (await fetch(base + '/equipment')).text();
  assert.match(equipment, /src="\/images\/compact-tractor-25hp\.jpg"/);
  assert.doesNotMatch(equipment, /illustrative image|actual item may differ/i);
  const { imageFor } = require('../services/resources');
  assert.equal(imageFor('Unknown equipment'), '/images/equipment-default.svg');
  for (const [name, path] of [
    ['Steel Garden Rake', '/images/steel-garden-rake.jpg'],
    ['Portable Fence Panel', '/images/portable-fence-panel.jpg'],
    ['Balanced Fertilizer, 20 lb Bag', '/images/balanced-fertilizer-20lb.jpg']
  ]) {
    assert.equal(imageFor(name), path);
    assert.equal((await fetch(base + path)).status, 200);
  }
  const dashboard = await (await fetch(base + '/')).text();
  assert.match(dashboard, /src="\/images\/dashboard-farm-team\.png" alt="Farm team with a tractor and produce"/);
  for (const path of ['/css/style.css', '/images/dashboard-farm-team.png', '/images/equipment-default.svg', '/images/compact-tractor-25hp.jpg', '/images/garden-hose-100ft.webp']) {
    assert.equal((await fetch(base + path)).status, 200, path);
  }
});

test('equipment image upload is validated, saved by equipment ID, served and preserved on edit', async t => {
  const api = mockApi();
  const { base, form } = await setup(t, api);
  t.after(() => removeEquipmentImages(2));
  const imageBytes = fs.readFileSync(path.join(__dirname, '..', 'public', 'images', 'compact-tractor-25hp.jpg'));
  const { cookie, token } = await form('/equipment/new');
  const create = new FormData();
  for (const [key, value] of Object.entries({
    _csrf: token, equipmentname: 'Chicken Electrolytes', categoryid: '1',
    dailyrate: '37.36', quantityavailable: '5'
  })) create.set(key, value);
  create.set('image', new Blob([imageBytes], { type: 'image/jpeg' }), 'friendly-name.jpg');
  const created = await fetch(base + '/equipment', {
    method: 'POST', headers: { cookie }, body: create, redirect: 'manual'
  });
  assert.equal(created.status, 303);
  assert.deepEqual(api.calls[0], ['post', '/equipment', {
    equipmentname: 'Chicken Electrolytes', categoryid: '1', dailyrate: '37.36', quantityavailable: '5'
  }]);

  const { imageFor } = require('../services/resources');
  const imageUrl = imageFor('Chicken Electrolytes', 2);
  assert.match(imageUrl, /^\/images\/equipment\/equipment-2\.jpg$/);
  const served = await fetch(base + imageUrl);
  assert.equal(served.status, 200);
  assert.match(served.headers.get('content-type'), /image\/jpeg/);
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), imageBytes);

  api.data['/equipment/2'] = {
    id: 2, equipmentname: 'Chicken Electrolytes', categoryid: 1, categoryname: 'Farm tools',
    dailyrate: '37.36', quantityavailable: 5
  };
  const edit = await form('/equipment/2/edit');
  const update = new URLSearchParams({
    _csrf: edit.token, equipmentname: 'Chicken Electrolytes', categoryid: '1',
    dailyrate: '37.36', quantityavailable: '5', expectedquantityavailable: '5'
  });
  const updated = await fetch(base + '/equipment/2/update', {
    method: 'POST', headers: { cookie: edit.cookie }, body: update, redirect: 'manual'
  });
  assert.equal(updated.status, 303);

  const replacementBytes = fs.readFileSync(path.join(__dirname, '..', 'public', 'images', 'dashboard-farm-team.png'));
  const replacementForm = await form('/equipment/2/edit');
  const replacement = new FormData();
  for (const [key, value] of Object.entries({
    _csrf: replacementForm.token, equipmentname: 'Chicken Electrolytes', categoryid: '1',
    dailyrate: '37.36', quantityavailable: '5', expectedquantityavailable: '5'
  })) replacement.set(key, value);
  replacement.set('image', new Blob([replacementBytes], { type: 'image/png' }), 'replacement.png');
  const replaced = await fetch(base + '/equipment/2/update', {
    method: 'POST', headers: { cookie: replacementForm.cookie }, body: replacement, redirect: 'manual'
  });
  assert.equal(replaced.status, 303);

  delete require.cache[require.resolve('../services/resources')];
  const { imageFor: imageAfterReload } = require('../services/resources');
  const replacementUrl = imageAfterReload('Chicken Electrolytes', 2);
  assert.match(replacementUrl, /^\/images\/equipment\/equipment-2\.png$/);
  const persisted = await fetch(base + replacementUrl);
  assert.equal(persisted.status, 200);
  assert.match(persisted.headers.get('content-type'), /image\/png/);
  assert.deepEqual(Buffer.from(await persisted.arrayBuffer()), replacementBytes);
  assert.notEqual(replacementUrl, imageUrl);
  const modulePath = JSON.stringify(path.join(__dirname, '..', 'services', 'resources.js'));
  const restartedProcess = spawnSync(process.execPath, [
    '-e', `const { imageFor } = require(${modulePath}); process.stdout.write(imageFor('Chicken Electrolytes', 2));`
  ], { encoding: 'utf8' });
  assert.equal(restartedProcess.status, 0, restartedProcess.stderr);
  assert.equal(restartedProcess.stdout, replacementUrl);
});

test('equipment image uploads reject unsupported content and files over 5 MB', async t => {
  const api = mockApi();
  const { base, form } = await setup(t, api);
  const { cookie, token } = await form('/equipment/new');
  const noCsrf = new FormData();
  noCsrf.set('equipmentname', 'Missing CSRF');
  noCsrf.set('image', new Blob([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' }), 'image.png');
  const rejectedCsrf = await fetch(base + '/equipment', { method: 'POST', headers: { cookie }, body: noCsrf });
  assert.equal(rejectedCsrf.status, 403);

  async function submitImage(bytes, type, filename) {
    const body = new FormData();
    body.set('_csrf', token);
    body.set('equipmentname', 'Invalid upload');
    body.set('categoryid', '1');
    body.set('dailyrate', '1.00');
    body.set('quantityavailable', '1');
    body.set('image', new Blob([bytes], { type }), filename);
    return fetch(base + '/equipment', { method: 'POST', headers: { cookie }, body });
  }
  const unsupported = await submitImage(Buffer.from('not an image'), 'image/gif', 'image.gif');
  assert.equal(unsupported.status, 400);
  assert.match(await unsupported.text(), /JPEG, PNG, or WebP/);
  const badSignature = await submitImage(Buffer.from('not a PNG'), 'image/png', 'image.png');
  assert.equal(badSignature.status, 400);
  assert.match(await badSignature.text(), /valid JPEG, PNG, or WebP/);

  const oversized = Buffer.alloc(5 * 1024 * 1024 + 1);
  oversized.set([0xff, 0xd8, 0xff]);
  const tooLarge = await submitImage(oversized, 'image/jpeg', 'large.jpg');
  assert.equal(tooLarge.status, 400);
  assert.match(await tooLarge.text(), /5 MB or smaller/);
  assert.equal(api.calls.length, 0);
});

test('linked-record warning appears only after the backend rejects deletion', async t => {
  const api = mockApi();
  const { base, form } = await setup(t, api);
  const { html, cookie, token } = await form('/customers/1');
  assert.doesNotMatch(html, /linked records may prevent deletion/i);
  api.delete = async () => { throw { response: { status: 400, data: { error: 'Foreign key relationship prevents deletion' } } }; };
  const response = await fetch(base + '/customers/1/delete', {
    method: 'POST', headers: { cookie }, body: new URLSearchParams({ _csrf: token }), redirect: 'manual'
  });
  const failed = await response.text();
  assert.equal(response.status, 400);
  assert.match(failed, /linked to other records and cannot be changed or deleted/i);
});

test('production Express startup requires the Flask API key', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalApiKey = process.env.FLASK_API_KEY;
  process.env.NODE_ENV = 'production';
  delete process.env.FLASK_API_KEY;
  try {
    assert.throws(() => createApp({ api: mockApi() }), /FLASK_API_KEY is required in production/);
  } finally {
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalApiKey === undefined) delete process.env.FLASK_API_KEY;
    else process.env.FLASK_API_KEY = originalApiKey;
  }
});

test('HTTP API client sends the expected JSON through Express to an isolated mock server', async t => {
  const calls = [];
  const backend = http.createServer((request, response) => {
    let body = '';
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      calls.push({ method: request.method, url: request.url, body, apiKey: request.headers['x-api-key'] });
      response.writeHead(201, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ message: 'Customer created', id: 2 }));
    });
  });
  await new Promise(resolve => backend.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => backend.close(resolve)));
  const api = createApi(`http://127.0.0.1:${backend.address().port}/api`, 'test-flask-api-key');
  const { base, form } = await setup(t, api);
  const { cookie, token } = await form('/customers/new');
  const response = await fetch(base + '/customers', {
    method: 'POST', headers: { cookie }, redirect: 'manual',
    body: new URLSearchParams({ _csrf: token, firstname: 'Avery', lastname: 'Farmer', email: 'avery@example.com' })
  });
  assert.equal(response.status, 303);
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].url, '/api/customers');
  assert.equal(calls[0].apiKey, 'test-flask-api-key');
  assert.deepEqual(JSON.parse(calls[0].body), { firstname: 'Avery', lastname: 'Farmer', email: 'avery@example.com' });

  const localApi = createApi(`http://127.0.0.1:${backend.address().port}/api`);
  await localApi.get('/health');
  assert.equal(calls[1].apiKey, undefined);
});
