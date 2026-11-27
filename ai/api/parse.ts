import type { IncomingMessage, ServerResponse } from 'node:http';
import { parseTip } from '../src/server/gemini.js';

export const MAX_TIP_LENGTH = 500;
const MAX_BODY_BYTES = 16 * 1024;

type NodeRequest = IncomingMessage & { body?: unknown };

function isAllowedOrigin(origin: string): boolean {
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return true;
  }
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
    return true;
  }
  const configured = process.env.FRONTEND_ORIGIN;
  if (configured) {
    const allowed = configured
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (allowed.includes(origin)) {
      return true;
    }
  }
  return false;
}

function applyCors(req: NodeRequest, res: ServerResponse): void {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(body);
}

async function readJsonBody(req: NodeRequest): Promise<Record<string, unknown>> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      const parsed = JSON.parse(req.body) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Request body must be a JSON object.');
      }
      return parsed as Record<string, unknown>;
    }
    if (typeof req.body === 'object' && req.body !== null && !Array.isArray(req.body)) {
      return req.body as Record<string, unknown>;
    }
    throw new Error('Request body must be a JSON object.');
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    throw new Error('Empty request body.');
  }

  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Request body must be a JSON object.');
  }
  return parsed as Record<string, unknown>;
}

/**
 * Vercel serverless function (and shared handler for local devServer):
 * POST /api/parse with JSON body { text: string } -> parser result JSON.
 */
export default async function handler(req: NodeRequest, res: ServerResponse): Promise<void> {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Request payload is too large.' });
      return;
    }
    sendJson(res, 400, { error: 'Invalid JSON body. Expected {"text": "..."}.' });
    return;
  }

  const text = body.text;
  if (typeof text !== 'string') {
    sendJson(res, 400, { error: 'Missing required string field "text".', missing: ['stock', 'direction'] });
    return;
  }

  if (text.length > MAX_TIP_LENGTH) {
    sendJson(res, 400, {
      error: `Input exceeds maximum length of ${MAX_TIP_LENGTH} characters.`,
      missing: [],
    });
    return;
  }

  const result = await parseTip(text, new Date());
  sendJson(res, 200, result);
}
