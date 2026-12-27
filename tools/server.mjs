// Liten lokal server för att provspela: node tools/server.mjs
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, normalize, extname } from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' }, root = process.cwd();
createServer(async (q, r) => { try { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^\/$/, '/index.html'); const b = await readFile(join(root, p)); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(process.env.PORT || 4173, '127.0.0.1');
