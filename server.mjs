import { createServer } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
const root = fileURLToPath(new URL('./public/', import.meta.url));
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.jpg':'image/jpeg', '.png':'image/png', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.mp4':'video/mp4', '.ico':'image/x-icon' };
const server = createServer(async (req, res) => {
  try {
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405, {Allow:'GET, HEAD'}); return res.end(); }
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) { res.writeHead(403); return res.end('Forbidden'); }
    const info = await stat(path);
    if (!info.isFile()) throw new Error('Not a file');
    // The sign and the festival briefly paint the same sky and screen
    // grille. Reuse the PNGs during that cut, even on a cold visit.
    const cache = extname(path) === '.png' ? 'private, max-age=5' : 'no-cache';
    const headers = {'Content-Type': mime[extname(path)] || 'application/octet-stream', 'Accept-Ranges':'bytes', 'Cache-Control':cache, 'X-Content-Type-Options':'nosniff'};
    const data = req.method === 'HEAD' ? null : await readFile(path);
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if (range) {
      const start = Number(range[1]), end = range[2] ? Math.min(Number(range[2]),info.size-1) : info.size-1;
      if (start > end || start >= info.size) {res.writeHead(416, {'Content-Range':`bytes */${info.size}`}); return res.end();}
      res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${info.size}`,'Content-Length':end-start+1});
      return res.end(data?.subarray(start,end+1));
    }
    res.writeHead(200,{...headers,'Content-Length':info.size}); res.end(data);
  } catch { res.writeHead(404, {'Content-Type':'text/plain; charset=utf-8'}); res.end('ページが見つかりません。'); }
});
server.listen(Number(process.env.PORT) || 3000, process.env.HOST || '127.0.0.1', () => console.log(`Kanya Festival: http://${process.env.HOST || 'localhost'}:${process.env.PORT || 3000}`));
