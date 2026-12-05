// Local-only receiver: the n8n page POSTs a DOM snapshot (HTML) here; saved next to this file.
import http from 'node:http'; import fs from 'node:fs';
http.createServer((q, r) => {
  const name = (q.url.split('/')[1] || 'snap').replace(/[^\w-]/g, '');
  const chunks = []; q.on('data', (c) => chunks.push(c));
  q.on('end', () => { fs.writeFileSync(new URL(`./${name}.html`, import.meta.url), Buffer.concat(chunks)); r.writeHead(200, { 'access-control-allow-origin': '*' }); r.end('ok'); });
}).listen(5700, '127.0.0.1');
