import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { once } from 'node:events';
import app from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (!server) return;
  server.closeAllConnections();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('health endpoint returns an operational status envelope', async () => {
  const response = await fetch(`${baseUrl}/health`);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.equal(typeof payload.data.uptimeSeconds, 'number');
  assert.ok(
    ['disconnected', 'connected', 'connecting', 'disconnecting'].includes(
      payload.data.database
    )
  );
});

test('API root identifies the current API version', async () => {
  const response = await fetch(`${baseUrl}/api/v1`);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.equal(payload.data.version, 'v1');
});

test('portfolio endpoint returns its static overview', async () => {
  const response = await fetch(`${baseUrl}/api/v1/portfolio`);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.ok(payload.data);
});

test('contact endpoint rejects invalid input without attempting email delivery', async () => {
  const response = await fetch(`${baseUrl}/api/v1/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const payload = await response.json();

  assert.equal(response.status, 422);
  assert.equal(payload.success, false);
  assert.ok(payload.errors.length > 0);
});
