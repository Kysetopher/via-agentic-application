import React from 'react';
import { AbsoluteFill, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Canvas } from './Canvas';
import { C, ROWS } from './data';
import narration from './narration.json';

export const FPS = 30;
const s = (sec: number) => Math.round(sec * FPS);

const SCENES = [
  { id: 'title', sec: 3 },
  { id: 'brief', sec: 9 },
  { id: 'overview', sec: 6 },
  { id: 'tour', sec: 14 },
  { id: 'intake', sec: 16 },
  { id: 'extract', sec: 30 },
  { id: 'write', sec: 16 },
  { id: 'config', sec: 20 },
  { id: 'results', sec: 26 },
  { id: 'flag', sec: 9 },
  { id: 'runs', sec: 7 },
  { id: 'limits', sec: 8 },
  { id: 'ai', sec: 9 },
];
export const TOTAL_FRAMES = s(SCENES.reduce((a, b) => a + b.sec, 0));

const font = 'Segoe UI, system-ui, sans-serif';
const mono = 'Cascadia Code, Consolas, monospace';

const useIn = (at = 0, dur = 14) => {
  const f = useCurrentFrame();
  return interpolate(f, [at, at + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
};

const Fade: React.FC<{ at?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at = 0, children, style }) => {
  const a = useIn(at);
  return <div style={{ opacity: a, transform: `translateY(${(1 - a) * 14}px)`, ...style }}>{children}</div>;
};

const Heading: React.FC<{ kicker: string; title: string }> = ({ kicker, title }) => (
  <div style={{ position: 'absolute', left: 80, top: 36 }}>
    <div style={{ color: C.orange, fontSize: 20, letterSpacing: 4, fontWeight: 700 }}>{kicker.toUpperCase()}</div>
    <div style={{ color: C.text, fontSize: 44, fontWeight: 700, marginTop: 4 }}>{title}</div>
  </div>
);

const Frame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: C.bg, fontFamily: font, color: C.text }}>{children}</AbsoluteFill>
);

// ---------- scenes ----------

const Title: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = spring({ frame: f, fps, config: { damping: 200 } });
  return (
    <Frame>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
        <div style={{ opacity: k, transform: `scale(${0.96 + 0.04 * k})` }}>
          <div style={{ color: C.orange, fontSize: 26, letterSpacing: 8, fontWeight: 700 }}>VIA AGENTIC · STAGE 2 TAKE-HOME</div>
          <div style={{ fontSize: 104, fontWeight: 800, marginTop: 24, lineHeight: 1.05 }}>Invoice PDF → Excel</div>
          <div style={{ fontSize: 40, color: C.dim, marginTop: 20 }}>one n8n workflow · LLM extraction · "Needs review" instead of silent errors</div>
        </div>
      </AbsoluteFill>
    </Frame>
  );
};

const Brief: React.FC = () => {
  const items = [
    ['Webhook takes a supplier invoice', 'PDF, PNG or JPEG'],
    ['LLM extracts the fields', 'vendor, number, date, currency, line items, totals'],
    ['One row per invoice in an .xlsx', 'appended, never overwritten'],
    ['Swap model/provider in one place', 'the Config node'],
    ['"Needs review" for bad files and totals that don\'t add up', 'never a crash, never a wrong "OK"'],
    ['API keys outside the exported workflow', 'n8n credentials only'],
    ['Bonus: webhook with documented JSON in and out', 'done: status, notes, row, invoice, extraction_mode'],
  ];
  return (
    <Frame>
      <Heading kicker="The brief" title="What it has to do, and how I covered each point" />
      <div style={{ position: 'absolute', left: 120, top: 190, right: 120 }}>
        {items.map(([a, b], i) => (
          <Fade key={a} at={8 + i * 28} style={{ display: 'flex', alignItems: 'baseline', gap: 22, marginBottom: 26 }}>
            <div style={{ width: 34, height: 34, borderRadius: 17, background: C.green, color: '#04210f', fontWeight: 800, textAlign: 'center', lineHeight: '34px', fontSize: 22 }}>✓</div>
            <div style={{ fontSize: 34, fontWeight: 600 }}>{a}</div>
            <div style={{ fontSize: 26, color: C.dim }}>{b}</div>
          </Fade>
        ))}
      </div>
    </Frame>
  );
};

const Overview: React.FC = () => (
  <Frame>
    <Heading kicker="The workflow" title="20 nodes, three stages" />
    <div style={{ position: 'absolute', left: 0, top: 170 }}>
      <Canvas rowStart={[6, 40, 74]} />
    </div>
    <Fade at={120} style={{ position: 'absolute', left: 80, right: 80, bottom: 60, fontSize: 30, color: C.dim }}>
      Amber dashed lines are the <span style={{ color: C.amber }}>"no" branches</span>: a rejected or failed invoice skips ahead to <b style={{ color: C.text }}>Build row</b> and is written as a Needs review row.
    </Fade>
  </Frame>
);

type Item = { title: string; body: string; nodes: string[]; at: number };

const Stage: React.FC<{ kicker: string; title: string; items: Item[] }> = ({ kicker, title, items }) => {
  const f = useCurrentFrame();
  const shown = items.filter((i) => f >= s(i.at));
  const current = shown[shown.length - 1];
  return (
    <Frame>
      <Heading kicker={kicker} title={title} />
      <div style={{ position: 'absolute', left: 0, top: 130, transform: 'scale(0.95)', transformOrigin: 'top left' }}>
        <Canvas focus={current?.nodes} />
      </div>
      <div style={{ position: 'absolute', left: 80, right: 80, top: 715 }}>
        {items.map((it, i) => {
          const visible = f >= s(it.at);
          const isCur = current === it;
          const a = interpolate(f, [s(it.at), s(it.at) + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return (
            <div key={it.title} style={{ opacity: visible ? (isCur ? 1 : 0.5) * a + (isCur ? 0 : 0) : 0, transform: `translateX(${(1 - a) * -20}px)`, display: 'flex', gap: 18, alignItems: 'baseline', marginBottom: items.length > 5 ? 12 : 18 }}>
              <div style={{ width: 10, height: 10, borderRadius: 5, background: isCur ? C.orange : C.line, flex: 'none', transform: 'translateY(-4px)' }} />
              <div style={{ fontSize: items.length > 5 ? 28 : 31, fontWeight: 700, whiteSpace: 'nowrap' }}>{it.title}</div>
              <div style={{ fontSize: items.length > 5 ? 23 : 26, color: C.dim }}>{it.body}</div>
            </div>
          );
        })}
      </div>
    </Frame>
  );
};

const Intake: React.FC = () => (
  <Stage
    kicker="Stage 1 · Intake"
    title="Nothing reaches the model until the file is trusted"
    items={[
      { at: 1, title: 'Webhook + API key', body: 'POST /webhook/invoices needs an X-API-Key header; the key is an n8n credential', nodes: ['webhook'] },
      { at: 4.5, title: 'One Config node', body: 'model, base URL, timeout and every limit live here; nothing else hard-codes them', nodes: ['config'] },
      { at: 8, title: 'File type from the bytes', body: 'sniffed from the file header, never the filename; size, page and image-size caps checked', nodes: ['validate'] },
      { at: 12, title: 'Bad file → Needs review', body: 'the "no" branch skips the model and still writes a row, so nothing is lost', nodes: ['fileok', 'buildrow'] },
    ]}
  />
);

const Extract: React.FC = () => (
  <Stage
    kicker="Stage 2 · Extract"
    title="Send the cheapest input that works, then don't trust the answer"
    items={[
      { at: 1, title: 'Text layer first', body: 'a PDF with real text goes to the model as plain text (mode "text"): cheapest, no vision needed', nodes: ['ispdf', 'pdfbin', 'pdftext'] },
      { at: 5, title: 'Scans and images', body: 'no text layer → send the PDF itself (mode "pdf") or the image (mode "image")', nodes: ['ispdf', 'req'] },
      { at: 9, title: 'Page cap', body: 'more than 10 pages is rejected before any model call: the abuse guard', nodes: ['pages', 'buildrow'] },
      { at: 13, title: 'One call, strict JSON schema', body: 'any OpenAI-compatible endpoint; structured output; one try, 150 s timeout', nodes: ['req', 'llm'] },
      { at: 17, title: 'Arithmetic check', body: 'line items must sum to the subtotal; subtotal + tax must equal the total', nodes: ['buildrow'] },
      { at: 21, title: 'Grounding check', body: 'text mode: every number, date, currency and description must appear in the document; scans get a "not text-verified" note', nodes: ['buildrow'] },
      { at: 25, title: 'Failures are reason codes', body: 'LLM_QUOTA, LLM_TIMEOUT, TOTAL_MISMATCH…: short generic notes, no provider text leaks', nodes: ['llm', 'buildrow'] },
    ]}
  />
);

const Write: React.FC = () => (
  <Stage
    kicker="Stage 3 · Write"
    title="Append one row, never clobber the workbook"
    items={[
      { at: 1, title: 'Read, then append', body: 'existing rows are read back and the new row is added at the end', nodes: ['readwb', 'exists', 'existing', 'append'] },
      { at: 4.5, title: 'Safe to write?', body: 'if an existing workbook could not be read, it is never overwritten (WORKBOOK_READ_FAILED)', nodes: ['safe', 'final'] },
      { at: 8, title: 'Make and write the .xlsx', body: 'one sheet, one row per invoice, with status and notes columns', nodes: ['makexlsx', 'write'] },
      { at: 12, title: 'Documented JSON back', body: 'status, notes, row, invoice, extraction_mode: the bonus', nodes: ['final', 'respond'] },
    ]}
  />
);

const Config: React.FC = () => {
  const f = useCurrentFrame();
  const second = f >= s(10);
  return (
    <Frame>
      <Heading kicker="Swapping the model" title="One spot to change, one place for the key" />
      <div style={{ position: 'absolute', left: 80, top: 170 }}>
        {!second ? (
          <Shot src="ndv-config.png" w={1040} z0={1} z1={1.45} ox={0.5} oy={0.3} dur={s(10)} />
        ) : (
          <Shot src="ndv-llm.png" w={1040} z0={1} z1={1.9} ox={0.5} oy={0.44} dur={s(10)} />
        )}
        <div style={{ color: C.dim, fontSize: 22, marginTop: 14 }}>{second ? 'Call LLM: the key is picked by credential name, nothing is typed in the node' : 'Config node: llm_base_url and llm_model are the only two fields to change'}</div>
      </div>
      <Fade at={s(2)} style={{ position: 'absolute', left: 1180, top: 170, width: 660, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: 28 }}>
        <div style={{ color: C.green, fontWeight: 700, letterSpacing: 2, fontSize: 18, marginBottom: 14 }}>CREDENTIAL (n8n, encrypted)</div>
        <div style={{ fontFamily: mono, fontSize: 24, lineHeight: 1.7 }}>
          <div><span style={{ color: C.dim }}>type </span>Header Auth</div>
          <div><span style={{ color: C.dim }}>name </span>Authorization</div>
          <div><span style={{ color: C.dim }}>value </span>Bearer ••••••••••••</div>
        </div>
        <div style={{ color: C.dim, fontSize: 24, marginTop: 18, lineHeight: 1.4 }}>The exported workflow JSON holds credential <b style={{ color: C.text }}>names</b>, never values.</div>
      </Fade>
      <Fade at={s(11)} style={{ position: 'absolute', left: 1180, top: 560, width: 660, fontSize: 30, lineHeight: 1.45 }}>
        <div>To move to OpenAI: change <b style={{ color: C.green }}>two fields</b> in Config and put the OpenAI key in the same credential.</div>
        <div style={{ color: C.dim, fontSize: 24, marginTop: 14 }}>No other node changes. The default is a free OpenRouter model, so it runs at no cost.</div>
      </Fade>
    </Frame>
  );
};

const Badge: React.FC<{ ok: boolean }> = ({ ok }) => (
  <span style={{ background: ok ? 'rgba(62,207,142,.16)' : 'rgba(245,185,66,.18)', color: ok ? C.green : C.amber, padding: '4px 14px', borderRadius: 999, fontWeight: 700, fontSize: 22 }}>{ok ? 'OK' : 'Needs review'}</span>
);

const Results: React.FC = () => {
  const f = useCurrentFrame();
  const per = s(6.5);
  const tableAt = per * 3;
  const idx = Math.min(2, Math.floor(f / per));
  const r = ROWS[idx];
  const local = f - idx * per;
  const resp = {
    status: r.status,
    notes: r.note,
    row: { vendor: r.vendor, invoice_number: r.no, invoice_date: r.date, currency: r.cur, subtotal: r.sub, tax: r.tax, total: r.total },
    reason_codes: r.code ? [r.code] : [],
    extraction_mode: r.mode,
    text_verified: r.mode === 'text',
  };
  const json = JSON.stringify(resp, null, 2);
  const chars = Math.floor(interpolate(local, [s(1.6), s(5.4)], [0, json.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const a = interpolate(f, [tableAt, tableAt + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (f >= tableAt) {
    return (
      <Frame>
        <Heading kicker="Result" title="output-invoices.xlsx: one row per invoice" />
        <div style={{ position: 'absolute', left: 60, right: 60, top: 190, opacity: a }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 23 }}>
            <thead>
              <tr style={{ background: '#1f6f43', color: '#fff' }}>
                {['Vendor', 'Invoice #', 'Date', 'Cur', 'Lines', 'Subtotal', 'Tax', 'Total', 'Status', 'Notes'].map((h) => (
                  <th key={h} style={{ textAlign: 'left', padding: '12px 10px', fontWeight: 700 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((x, i) => {
                const ra = interpolate(f, [tableAt + 20 + i * 25, tableAt + 34 + i * 25], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
                return (
                  <tr key={x.no} style={{ opacity: ra, background: x.status === 'OK' ? C.panel : 'rgba(245,185,66,.12)', borderBottom: `1px solid ${C.line}` }}>
                    <td style={{ padding: '14px 10px' }}>{x.vendor}</td>
                    <td style={{ padding: '14px 10px', fontFamily: mono }}>{x.no}</td>
                    <td style={{ padding: '14px 10px' }}>{x.date}</td>
                    <td style={{ padding: '14px 10px' }}>{x.cur}</td>
                    <td style={{ padding: '14px 10px' }}>{x.items}</td>
                    <td style={{ padding: '14px 10px' }}>{x.sub.toFixed(2)}</td>
                    <td style={{ padding: '14px 10px' }}>{x.tax.toFixed(2)}</td>
                    <td style={{ padding: '14px 10px' }}>{x.total.toFixed(2)}</td>
                    <td style={{ padding: '14px 10px' }}><Badge ok={x.status === 'OK'} /></td>
                    <td style={{ padding: '14px 10px', color: C.dim, fontSize: 20 }}>{x.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Fade at={s(2.5) + 60} style={{ marginTop: 40, fontSize: 30, color: C.dim, lineHeight: 1.5 }}>
            The scanned invoice is flagged because its printed total (579.61) is <b style={{ color: C.amber }}>3.00 more</b> than subtotal + tax (576.61). The flow kept the printed numbers and wrote the reason into <b style={{ color: C.text }}>Notes</b>, plus a heads-up that scans are not text-verified.
          </Fade>
        </div>
      </Frame>
    );
  }
  return (
    <Frame>
      <Heading kicker={`Live run ${idx + 1} of 3`} title={r.file} />
      <Fade key={idx} style={{ position: 'absolute', left: 80, top: 170, width: 1760 }}>
        <div style={{ fontFamily: mono, fontSize: 26, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 12, padding: '20px 26px', color: C.text }}>
          <span style={{ color: C.green }}>$</span> curl -X POST http://localhost:5678/webhook/invoices -H "X-API-Key: ••••" -F "file=@{r.file}"
        </div>
      </Fade>
      <div style={{ position: 'absolute', left: 80, top: 290, width: 1100, height: 700 }}>
        <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: mono, fontSize: 25, lineHeight: 1.45, color: C.text, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 12, padding: 26, height: 640, overflow: 'hidden', opacity: local > s(1.2) ? 1 : 0 }}>
          {json.slice(0, chars)}
        </pre>
      </div>
      <Fade key={'th' + idx} at={s(0.4)} style={{ position: 'absolute', left: 1240, top: 290 }}>
        <Img src={staticFile(`footage/inv-0${idx + 1}.png`)} style={{ width: 420, borderRadius: 8, border: `1px solid ${C.line}`, boxShadow: '0 12px 40px rgba(0,0,0,.5)' }} />
        <div style={{ color: C.dim, fontSize: 20, marginTop: 10 }}>{r.file}</div>
      </Fade>
      <Fade key={'b' + idx} at={s(5)} style={{ position: 'absolute', left: 1690, top: 290, width: 200 }}>
        <Badge ok={r.status === 'OK'} />
        <div style={{ fontSize: 24, marginTop: 18, lineHeight: 1.4 }}>mode <b style={{ color: C.blue }}>{r.mode}</b></div>
        <div style={{ fontSize: 20, marginTop: 6, color: C.dim, lineHeight: 1.35 }}>{r.mode === 'text' ? 'text layer only' : 'whole PDF sent'}</div>
        <div style={{ fontSize: 20, marginTop: 16, color: r.mode === 'text' ? C.green : C.amber, lineHeight: 1.35 }}>{r.mode === 'text' ? 'text-verified' : 'not text-verified'}</div>
      </Fade>
      <div style={{ position: 'absolute', left: 80, top: 948, width: 1000, fontSize: 21, color: C.dim }}>Free model, 15 to 117 s per invoice in my runs.</div>
    </Frame>
  );
};

const Limits: React.FC = () => (
  <Frame>
    <Heading kicker="Limits" title="What it guards against, and what it can't do" />
    <div style={{ position: 'absolute', left: 80, top: 190, width: 820 }}>
      <div style={{ color: C.green, fontWeight: 700, letterSpacing: 2, fontSize: 20, marginBottom: 18 }}>ABUSE LIMITS (SET IN CONFIG)</div>
      {[['15 MB', 'largest upload'], ['10 pages', 'longest PDF'], ['20 MP', 'largest image'], ['API key', 'on the webhook']].map(([a, b], i) => (
        <Fade key={a} at={10 + i * 20} style={{ display: 'flex', gap: 24, alignItems: 'baseline', marginBottom: 22 }}>
          <div style={{ fontSize: 44, fontWeight: 800, width: 230 }}>{a}</div>
          <div style={{ fontSize: 28, color: C.dim }}>{b}</div>
        </Fade>
      ))}
    </div>
    <div style={{ position: 'absolute', left: 980, top: 190, width: 860 }}>
      <div style={{ color: C.amber, fontWeight: 700, letterSpacing: 2, fontSize: 20, marginBottom: 18 }}>KNOWN LIMITS</div>
      {[
        'Scans and photos can\'t be text-verified (no text layer), so those rows carry a "not text-verified" note',
        'Free model is slower and weaker on scans; a paid model is one Config change',
        'No local OCR built in (mistral-ocr or a sidecar would add it)',
        'One try per invoice: callers retry on rate limit or timeout',
      ].map((t, i) => (
        <Fade key={t} at={24 + i * 22} style={{ fontSize: 28, lineHeight: 1.4, marginBottom: 20 }}>• {t}</Fade>
      ))}
    </div>
  </Frame>
);

const AI: React.FC = () => (
  <Frame>
    <Heading kicker="How I used AI tools" title="Claude Code built it with me; I made the decisions" />
    <div style={{ position: 'absolute', left: 120, top: 200, right: 120, fontSize: 32, lineHeight: 1.55 }}>
      <Fade at={10} style={{ marginBottom: 22 }}><b style={{ color: C.orange }}>Claude Code</b> wrote the workflow generator, the node code, the test harness and the README, and ran every test against a live n8n.</Fade>
      <Fade at={50} style={{ marginBottom: 22 }}><b style={{ color: C.blue }}>An OpenRouter model</b> (free tier) does the extraction inside the workflow; the provider is swappable.</Fade>
      <Fade at={90} style={{ marginBottom: 22 }}>The choices (text-first input, grounding checks, Needs review over errors, abuse limits, keys in credentials) were mine; each was tested before it stayed.</Fade>
      <Fade at={150} style={{ color: C.dim, fontSize: 28 }}>Repo: workflow JSON · output-invoices.xlsx · README · sample invoices</Fade>
    </div>
  </Frame>
);

const Shot: React.FC<{ src: string; w: number; z0?: number; z1?: number; ox?: number; oy?: number; dur: number }> = ({ src, w, z0 = 1, z1 = 1.06, ox = 0.5, oy = 0.5, dur }) => {
  const f = useCurrentFrame();
  const z = interpolate(f % Math.max(1, dur), [0, dur], [z0, z1], { extrapolateRight: 'clamp' });
  const h = (w * 1080) / 1920;
  return (
    <div style={{ width: w, height: h, overflow: 'hidden', borderRadius: 14, border: `1px solid ${C.line}`, boxShadow: '0 20px 60px rgba(0,0,0,.45)', background: '#000' }}>
      <Img src={staticFile('footage/' + src)} style={{ width: w, height: h, transform: `scale(${z})`, transformOrigin: `${ox * 100}% ${oy * 100}%` }} />
    </div>
  );
};

const Tour: React.FC = () => {
  const f = useCurrentFrame();
  const shots = [
    { src: 'c-all.png', label: 'The 20-node workflow, live in n8n', ox: 0.5, oy: 0.55, z1: 1.12 },
    { src: 'c-intake.png', label: 'Intake', ox: 0.3, oy: 0.5, z1: 1.1 },
    { src: 'c-extract.png', label: 'Extract', ox: 0.5, oy: 0.55, z1: 1.1 },
    { src: 'c-write.png', label: 'Write', ox: 0.5, oy: 0.55, z1: 1.1 },
  ];
  const per = s(3.5);
  const i = Math.min(shots.length - 1, Math.floor(f / per));
  const sh = shots[i];
  const local = f - i * per;
  const a = interpolate(local, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <Frame>
      <Heading kicker="In n8n" title="The real workflow, node by node" />
      <div style={{ position: 'absolute', left: 160, top: 140, opacity: a }}>
        <Shot key={i} src={sh.src} w={1600} z1={sh.z1} ox={sh.ox} oy={sh.oy} dur={per} />
        <div style={{ position: 'absolute', left: 24, bottom: 24, background: 'rgba(14,17,22,.88)', border: `1px solid ${C.orange}`, color: C.text, fontSize: 30, fontWeight: 700, padding: '8px 22px', borderRadius: 999 }}>{sh.label}</div>
      </div>
    </Frame>
  );
};

const Runs: React.FC = () => (
  <Frame>
    <Heading kicker="In n8n" title="Every run is logged: green means the node succeeded" />
    <div style={{ position: 'absolute', left: 160, top: 140 }}>
      <Shot src="exec-zoom.png" w={1600} z0={1} z1={1.08} ox={0.6} oy={0.6} dur={s(8)} />
      <Fade at={20} style={{ position: 'absolute', right: 24, bottom: 24, background: 'rgba(14,17,22,.88)', border: `1px solid ${C.green}`, color: C.text, fontSize: 28, fontWeight: 700, padding: '8px 22px', borderRadius: 12 }}>Sample 3 (scan, PDF mode): succeeded in 19 s</Fade>
    </div>
  </Frame>
);

const Flag: React.FC = () => {
  const f = useCurrentFrame();
  const a = (at: number) => interpolate(f, [at, at + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const W = 700;
  const k = W / 1105;
  return (
    <Frame>
      <Heading kicker="Why Cedarfold is flagged" title="The invoice's own total is wrong by 3.00" />
      <div style={{ position: 'absolute', left: 80, top: 130 }}>
        <Img src={staticFile('footage/inv-03.png')} style={{ width: W, borderRadius: 8, boxShadow: '0 12px 40px rgba(0,0,0,.5)' }} />
        <div style={{ position: 'absolute', left: 672 * k, top: 770 * k, width: 322 * k, height: 112 * k, border: `4px solid ${C.amber}`, borderRadius: 8, opacity: a(30) }} />
      </div>
      <div style={{ position: 'absolute', left: 900, top: 190, width: 940, fontSize: 36, lineHeight: 1.6 }}>
        <Fade at={20}>Line items: 170.00 + 110.00 + 73.60 + 91.50 + 88.80 = <b>533.90</b> <span style={{ color: C.green }}>✓ matches the subtotal</span></Fade>
        <Fade at={50}>Tax at 8%: <b>42.71</b> <span style={{ color: C.green }}>✓</span></Fade>
        <Fade at={80}>533.90 + 42.71 = <b style={{ color: C.text }}>576.61</b></Fade>
        <Fade at={110}>Printed total due: <b style={{ color: C.amber }}>579.61</b></Fade>
        <Fade at={140} style={{ marginTop: 18, fontSize: 40 }}><b style={{ color: C.amber }}>Difference 3.00 → Needs review</b></Fade>
        <Fade at={175} style={{ marginTop: 22, fontSize: 25, color: C.dim, lineHeight: 1.5 }}>The model read every number correctly, so the flag comes from the invoice, not a misread. The workflow kept the printed numbers and wrote the reason into Notes.</Fade>
      </div>
    </Frame>
  );
};

const MAP: Record<string, React.FC> = { title: Title, brief: Brief, overview: Overview, intake: Intake, extract: Extract, write: Write, config: Config, results: Results, flag: Flag, tour: Tour, runs: Runs, limits: Limits, ai: AI };

const CaptionBar: React.FC<{ lines: [number, string][] }> = ({ lines }) => {
  const f = useCurrentFrame();
  let cur = -1;
  lines.forEach(([at], i) => { if (f >= s(at)) cur = i; });
  if (cur < 0) return null;
  const a = interpolate(f - s(lines[cur][0]), [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 150, background: '#0a0d11', borderTop: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 120px' }}>
      <div style={{ opacity: a, fontSize: 38, lineHeight: 1.35, textAlign: 'center', color: C.text, fontFamily: font, maxWidth: 1600 }}>{lines[cur][1]}</div>
    </div>
  );
};

export const Walkthrough: React.FC<{ captions?: boolean }> = ({ captions = false }) => {
  let from = 0;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {SCENES.map((sc) => {
        const C2 = MAP[sc.id];
        const lines = (narration as unknown as Record<string, [number, string][]>)[sc.id] || [];
        const el = (
          <Sequence key={sc.id} from={from} durationInFrames={s(sc.sec)}>
            {captions ? (
              <>
                <AbsoluteFill style={{ transform: 'scale(0.86)', transformOrigin: '50% 0' }}>
                  <C2 />
                </AbsoluteFill>
                <CaptionBar lines={lines} />
              </>
            ) : (
              <C2 />
            )}
          </Sequence>
        );
        from += s(sc.sec);
        return el;
      })}
    </AbsoluteFill>
  );
};
