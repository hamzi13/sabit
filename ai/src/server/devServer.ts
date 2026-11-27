import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import parseHandler from '../../api/parse.js';

export const DEFAULT_PORT = 8787;

export function createDevServer() {
  return createServer(async (req, res) => {
    const pathname = (req.url ?? '/').split('?')[0];

    if (pathname === '/api/parse') {
      await parseHandler(req, res);
      return;
    }

    if (pathname === '/health' && req.method === 'GET') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Not found. Use POST /api/parse.' }));
  });
}

const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const port = Number(process.env.PORT) || DEFAULT_PORT;
  const server = createDevServer();
  server.listen(port, '127.0.0.1', () => {
    const mode = process.env.GEMINI_API_KEY ? 'gemini (+ rules fallback)' : 'rules only (no GEMINI_API_KEY)';
    console.log(`Sabit AI parser listening on http://localhost:${port}/api/parse [${mode}]`);
  });
}
