import http from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import * as sim from '../src/sim/index.js';
import { PROTOCOL } from '../src/net/protocol.js';
import { createReferee } from './referee.js';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav'
};

async function serve(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  if (req.url === '/healthz') {
    return res.writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ afterwake: true, protocol: PROTOCOL }));
  }
  const path = req.url.split('?')[0];
  const asset = path === '/' ? 'index.html' : path.slice(1);
  if (/^[\w/-]+(?:\.[\w-]+)+$/.test(asset) && MIME[extname(asset)]) {
    try {
      const file = await realpath(join(DIST, asset));
      if (file.startsWith(resolve(DIST) + sep)) {
        const data = await readFile(file);
        return res.writeHead(200, { 'Content-Type': MIME[extname(file)] }).end(data);
      }
    } catch { /* unavailable or not built */ }
  }
  return res.writeHead(404).end('Not found. Build the client with npm run build.');
}

export function createAfterwakeServer({
  host = '127.0.0.1', port = 4173, origin, rules = sim, options = {}
} = {}) {
  if (origin && (new URL(origin).origin !== origin || !origin.startsWith('https://')))
    throw new Error('PUBLIC_ORIGIN must be the exact https:// origin, without a path.');
  const referee = createReferee(rules, options);
  const server = http.createServer({ headersTimeout: 5000, requestTimeout: 10_000 }, serve);
  const wss = new WebSocketServer({
    noServer: true, maxPayload: 1024,
    // Only frame packets opt in. Never compress credentials or echoed text.
    perMessageDeflate: { threshold: 512, clientNoContextTakeover: true, concurrencyLimit: 4 }
  });
  const attempts = new Map();
  let timer;
  server.on('upgrade', (req, socket, head) => {
    const reject = code => socket.end('HTTP/1.1 ' + code + ' Rejected\r\nConnection: close\r\n\r\n');
    const expected = req.headers.origin;
    const allowed = origin ? expected === origin :
      ['127.0.0.1', 'localhost', '[::1]'].some(h => {
        const authority = h + ':' + server.address().port;
        return req.headers.host === authority && expected === 'http://' + authority;
      });
    if (!allowed || req.url !== '/ws' || req.method !== 'GET') return reject(403);
    const ip = socket.remoteAddress;
    const t = Date.now();
    let bucket = attempts.get(ip);
    if (!bucket || bucket.until <= t) {
      if (!bucket && attempts.size >= 512) return reject(429);
      attempts.set(ip, bucket = { count: 0, until: t + 60_000 });
    }
    if (++bucket.count > 60 || wss.clients.size >= 64) return reject(429);
    wss.handleUpgrade(req, socket, head, ws => {
      ws.alive = true;
      ws.opened = t;
      let windowStart = t, received = 0, controls = 0;
      ws.on('error', () => ws.terminate());
      ws.on('close', () => referee.disconnected(ws));
      ws.on('pong', () => { ws.alive = true; });
      ws.on('message', (data, binary) => {
        if (ws.readyState !== 1) return;
        const time = Date.now();
        if (time - windowStart >= 1000) {
          windowStart = time;
          received = controls = 0;
        }
        if (binary || ++received > 100) return ws.close(1008);
        let m;
        try { m = JSON.parse(data.toString()); }
        catch { return ws.close(1007); }
        if (m?.type !== 'input' && ++controls > 20) return ws.close(1008);
        referee.message(ws, m);
      });
    });
  });

  async function listen() {
    await new Promise((accept, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => { server.off('error', reject); accept(); });
    });
    let time = performance.now(), debt = 0, heartbeat = time, lastCleanup = time;
    timer = setInterval(() => {
      const t = performance.now();
      debt = Math.min(debt + (t - time) * 60, 6000);
      time = t;
      if (t - lastCleanup >= 50) {
        referee.cleanup();
        lastCleanup = t;
      }
      while (debt >= 1000) {
        debt -= 1000;
        referee.tick();
      }
      if (t - heartbeat >= 5000) {
        heartbeat = t;
        const stamp = Date.now();
        for (const [ip, b] of attempts) if (b.until <= stamp) attempts.delete(ip);
        for (const ws of wss.clients) {
          if (!ws.alive || (!ws.seat && stamp - ws.opened >= 5000)) ws.terminate();
          else if (ws.readyState === 1) { ws.alive = false; ws.ping(); }
        }
      }
    }, 8);
    return server.address();
  }

  async function close() {
    clearInterval(timer);
    for (const ws of wss.clients) ws.terminate();
    wss.close();
    await new Promise(done => server.close(done));
  }
  return { listen, close, get roomCount() { return referee.size; } };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const host = process.env.HOST || '127.0.0.1';
  const app = createAfterwakeServer({
    host, port: Number(process.env.PORT || 4173), origin: process.env.PUBLIC_ORIGIN
  });
  const { port } = await app.listen();
  console.log('Afterwake listening on ' + host + ':' + port);
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => { void app.close(); });
}
