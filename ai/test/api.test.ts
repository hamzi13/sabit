import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createDevServer } from '../src/server/devServer.js';

describe('HTTP endpoint (POST /api/parse)', () => {
  const server = createDevServer();
  let baseUrl = '';

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  async function ensureListening(): Promise<string> {
    if (baseUrl) return baseUrl;
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
    return baseUrl;
  }

  it('parses "OGDC kal 5% upar jayega" over HTTP with CORS headers', async () => {
    const url = await ensureListening();
    const res = await fetch(`${url}/api/parse`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({ text: 'OGDC kal 5% upar jayega' }),
    });

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.stock, 'OGDC');
    assert.equal(body.direction, 'UP');
    assert.equal(body.targetPct, 5);
    assert.equal(body.source, 'rules');
  });

  it('rejects tips longer than 500 characters with 400', async () => {
    const url = await ensureListening();
    const res = await fetch(`${url}/api/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'A'.repeat(501) }),
    });

    assert.equal(res.status, 400);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(typeof body.error, 'string');
  });

  it('handles OPTIONS CORS preflight', async () => {
    const url = await ensureListening();
    const res = await fetch(`${url}/api/parse`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:5173' },
    });

    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  });
});
