// Tiny zero-dependency static server for DraftLab MLBB.
// Usage: node tools/serve.mjs [port]
// Access from other devices on the same Wi-Fi/LAN: open the "Network" URL printed on startup.
// Set HOST=127.0.0.1 to restrict access to this computer only.
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] || 5173);
const host = process.env.HOST || '0.0.0.0';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp',
};

createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let rel = normalize(urlPath).replace(/^([/\\])+/, '');
    let file = resolve(join(root, rel));
    if (!file.startsWith(root)) { res.writeHead(403).end('Forbidden'); return; }
    let info = await stat(file).catch(() => null);
    if (info && info.isDirectory()) { file = join(file, 'index.html'); info = await stat(file).catch(() => null); }
    if (!info) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
    const buf = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/plain' }).end('Server error');
  }
}).listen(port, host, () => {
  console.log(`DraftLab MLBB running:`);
  console.log(`  Local:   http://127.0.0.1:${port}/`);
  if (host === '0.0.0.0' || host === '::') {
    const lan = [];
    for (const list of Object.values(networkInterfaces())) {
      for (const n of list || []) {
        if (n.family === 'IPv4' && !n.internal) lan.push(n.address);
      }
    }
    if (lan.length) {
      for (const ip of lan) console.log(`  Network: http://${ip}:${port}/   (buka di HP/device lain di Wi-Fi yang sama)`);
    } else {
      console.log(`  Network: tidak ada interface LAN terdeteksi`);
    }
  }
  console.log(`  Mode lokal saja: HOST=127.0.0.1 node tools/serve.mjs ${port}`);
}).on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`Port ${port} sudah dipakai proses lain. Coba port lain: node tools/serve.mjs ${port + 1}`);
  else console.error('Server error:', e.message);
  process.exit(1);
});
