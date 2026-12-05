// node shot.mjs <name> [out] [cx,cy,zoom]  -> renders footage/<name>.html (a DOM snapshot of the n8n page) at 1920x1080, dark.
// cx,cy,zoom re-centres the canvas on a flow coordinate (workflow node positions) at that zoom.
import { createRequire } from 'node:module';
const require = createRequire('D:/GitHub/next-supabase-template/package.json');
const { chromium } = require('playwright');
const [name, out = name, view] = process.argv.slice(2);
const dir = new URL('.', import.meta.url).pathname.replace(/^\//, '');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
await p.goto('file:///' + dir + name + '.html');
await p.waitForTimeout(2000);
await p.evaluate((v) => {
  document.querySelectorAll('[role=dialog], .el-overlay').forEach((e) => e.remove());
  if (v) {
    const [cx, cy, z] = v.split(',').map(Number);
    const tp = document.querySelector('.vue-flow__transformationpane');
    const r = document.querySelector('.vue-flow').getBoundingClientRect();
    tp.style.transform = `translate(${r.width / 2 - cx * z}px, ${r.height / 2 - cy * z}px) scale(${z})`;
  }
}, view || '');
await p.waitForTimeout(500);
await p.screenshot({ path: dir + out + '.png' });
await b.close();
