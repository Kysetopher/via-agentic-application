import React from 'react';
import { AbsoluteFill, Freeze, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Canvas } from './Canvas';
import { C, ROWS } from './data';
import narration from './narration.json';

export const FPS = 30;
const s = (sec: number) => Math.round(sec * FPS);

// Order matters: this is the order of the video. Durations in seconds.
const SCENES = [
  { id: 'title', sec: 4 },
  { id: 'requirements', sec: 16 },
  { id: 'live', sec: 22 },
  { id: 'validation', sec: 19 },
  { id: 'errors', sec: 17.5 },
  { id: 'security', sec: 17.5 },
  { id: 'review', sec: 9 },
  { id: 'flag', sec: 11.5 },
  { id: 'scangap', sec: 7 },
  { id: 'results', sec: 5 },
  { id: 'testing', sec: 13 },
  { id: 'models', sec: 17.5 },
  { id: 'ai', sec: 10 },
];
export const TOTAL_FRAMES = SCENES.reduce((a, b) => a + s(b.sec), 0);

const font = 'Segoe UI, system-ui, sans-serif';
const mono = 'Cascadia Code, Consolas, monospace';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** fade/slide in at `at` SECONDS into the scene */
const Fade: React.FC<{ at?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at = 0, children, style }) => {
  const f = useCurrentFrame();
  const a = interpolate(f, [s(at), s(at) + 14], [0, 1], clamp);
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

const Badge: React.FC<{ ok: boolean }> = ({ ok }) => (
  <span style={{ background: ok ? 'rgba(62,207,142,.16)' : 'rgba(245,185,66,.18)', color: ok ? C.green : C.amber, padding: '4px 14px', borderRadius: 999, fontWeight: 700, fontSize: 22 }}>{ok ? 'OK' : 'Needs review'}</span>
);

const Chip: React.FC<{ color: string; children: React.ReactNode }> = ({ color, children }) => (
  <span style={{ border: `1.5px solid ${color}`, color, borderRadius: 999, padding: '3px 14px', fontSize: 20, fontWeight: 700, letterSpacing: 1 }}>{children}</span>
);

/** a card with a title, a plain sentence and (optionally) the exact text the workflow writes */
const Card: React.FC<{ at: number; tag: string; color: string; title: string; body: string; example?: string; w?: number; minH?: number }> = ({ at, tag, color, title, body, example, w, minH }) => (
  <Fade at={at} style={{ width: w, flex: w ? 'none' : 1, minHeight: minH, background: C.panel, border: `1px solid ${C.line}`, borderTop: `4px solid ${color}`, borderRadius: 14, padding: '26px 28px' }}>
    <div style={{ color, fontSize: 20, fontWeight: 800, letterSpacing: 3 }}>{tag}</div>
    <div style={{ fontSize: 42, fontWeight: 700, marginTop: 12, lineHeight: 1.2 }}>{title}</div>
    <div style={{ fontSize: 30, color: C.dim, marginTop: 16, lineHeight: 1.4 }}>{body}</div>
    {example && (
      <div style={{ marginTop: 22, fontFamily: mono, fontSize: 24, lineHeight: 1.45, color: C.amber, background: 'rgba(245,185,66,.08)', border: `1px solid rgba(245,185,66,.3)`, borderRadius: 8, padding: '12px 14px' }}>{example}</div>
    )}
  </Fade>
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
          <div style={{ fontSize: 96, fontWeight: 800, marginTop: 24, lineHeight: 1.05 }}>Invoice to Excel</div>
          <div style={{ fontSize: 44, color: C.amber, marginTop: 18 }}>and what happens when it's wrong</div>
        </div>
      </AbsoluteFill>
    </Frame>
  );
};

const Requirements: React.FC = () => {
  const rows: [string, string][] = [
    ['A webhook takes a supplier invoice', 'PDF, PNG or JPEG, as a file upload or JSON'],
    ['An LLM reads the fields', 'vendor, number, date, currency, line items, totals'],
    ['One row per invoice in an Excel file', 'appended each time, never overwritten'],
    ['Swap the model in one place', 'the Config node'],
    ['Bad files and bad totals go to "Needs review"', 'the next slides'],
    ['API keys stay out of the export', 'n8n credentials hold them'],
    ['Bonus: documented JSON in and out', 'in the README'],
  ];
  return (
    <Frame>
      <Heading kicker="The brief" title="Minimum requirements: all met" />
      <div style={{ position: 'absolute', left: 100, top: 190, right: 100 }}>
        {rows.map(([a, b], i) => (
          <Fade key={a} at={0.4 + i * 1.5} style={{ display: 'flex', alignItems: 'baseline', gap: 22, marginBottom: 40 }}>
            <div style={{ width: 40, height: 40, borderRadius: 20, background: C.green, color: '#04210f', fontWeight: 800, textAlign: 'center', lineHeight: '40px', fontSize: 26, flex: 'none' }}>✓</div>
            <div style={{ fontSize: 40, fontWeight: 600 }}>{a}</div>
            <div style={{ fontSize: 28, color: C.dim }}>{b}</div>
          </Fade>
        ))}
      </div>
    </Frame>
  );
};

const Tour: React.FC = () => {
  const f = useCurrentFrame();
  const shots = [
    { src: 'c-all.png', label: 'The workflow in n8n: 20 nodes, three stages', ox: 0.5, oy: 0.55, z1: 1.12 },
    { src: 'c-intake.png', label: 'Intake', ox: 0.3, oy: 0.5, z1: 1.1 },
    { src: 'c-extract.png', label: 'Extract', ox: 0.5, oy: 0.55, z1: 1.1 },
    { src: 'c-write.png', label: 'Write', ox: 0.5, oy: 0.55, z1: 1.1 },
  ];
  const per = s(2);
  const i = Math.min(shots.length - 1, Math.floor(f / per));
  const sh = shots[i];
  const a = interpolate(f - i * per, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <Frame>
      <Heading kicker="The workflow" title="Built in n8n" />
      <div style={{ position: 'absolute', left: 160, top: 140, opacity: a }}>
        <Shot key={i} src={sh.src} w={1600} z1={sh.z1} ox={sh.ox} oy={sh.oy} dur={per} />
        <div style={{ position: 'absolute', left: 24, bottom: 24, background: 'rgba(14,17,22,.88)', border: `1px solid ${C.orange}`, color: C.text, fontSize: 30, fontWeight: 700, padding: '8px 22px', borderRadius: 999 }}>{sh.label}</div>
      </div>
    </Frame>
  );
};

type Item = { title: string; body: string; nodes: string[]; at: number };

const Stage: React.FC<{ kicker: string; title: string; items: Item[] }> = ({ kicker, title, items }) => {
  const f = useCurrentFrame();
  const shown = items.filter((i) => f >= s(i.at));
  const current = shown[shown.length - 1];
  return (
    <Frame>
      <Heading kicker={kicker} title={title} />
      <div style={{ position: 'absolute', left: 0, top: 150 }}>
        <Canvas focus={current?.nodes} />
      </div>
      <div style={{ position: 'absolute', left: 80, right: 80, top: 780 }}>
        {items.map((it) => {
          const a = interpolate(f, [s(it.at), s(it.at) + 12], [0, 1], clamp);
          return (
            <div key={it.title} style={{ opacity: f >= s(it.at) ? (current === it ? 1 : 0.5) * a : 0, display: 'flex', gap: 18, alignItems: 'baseline', marginBottom: 14 }}>
              <div style={{ width: 10, height: 10, borderRadius: 5, background: current === it ? C.orange : C.line, flex: 'none', transform: 'translateY(-4px)' }} />
              <div style={{ fontSize: 34, fontWeight: 700, whiteSpace: 'nowrap' }}>{it.title}</div>
              <div style={{ fontSize: 28, color: C.dim }}>{it.body}</div>
            </div>
          );
        })}
      </div>
    </Frame>
  );
};

const Intake: React.FC = () => (
  <Stage kicker="Stage 1" title="Intake" items={[{ at: 0.3, title: 'Before any model call', body: 'the webhook, the Config node, and a file check', nodes: ['webhook', 'config', 'validate', 'fileok'] }]} />
);
const Extract: React.FC = () => (
  <Stage
    kicker="Stage 2"
    title="Extract"
    items={[
      { at: 0.3, title: 'Cheapest input that works', body: 'text PDFs send only the text; scans send the file', nodes: ['ispdf', 'pdfbin', 'pdftext', 'pages'] },
      { at: 3.4, title: 'Then the model, then the checks', body: 'one call, one try', nodes: ['req', 'llm', 'buildrow'] },
    ]}
  />
);
const Write: React.FC = () => (
  <Stage kicker="Stage 3" title="Write" items={[{ at: 0.3, title: 'Save only if it is safe', body: 'read the workbook, add the row, write it back', nodes: ['readwb', 'exists', 'existing', 'append', 'safe', 'makexlsx', 'write', 'final', 'respond'] }]} />
);

const Validation: React.FC = () => (
  <Frame>
    <Heading kicker="Validation" title="How it decides whether to trust the model" />
    <div style={{ position: 'absolute', left: 80, right: 80, top: 190, display: 'flex', gap: 28 }}>
      <Card at={0.5} tag="MATH" color={C.blue} minH={680} title="Do the numbers agree?" body="The lines must add up to the subtotal, and subtotal plus tax must equal the total." example="subtotal + tax = 576.61 but printed total is 579.61" />
      <Card at={7} tag="DOCUMENT" color={C.green} minH={680} title="Is every value in the document?" body="Text PDFs only: each number, date, currency and description must appear in the text." example="values not in the document text: total = 606.22" />
      <Card at={13.5} tag="FORMAT" color={C.orange} minH={680} title="Is it well-formed?" body="A real date, a three-letter currency, true numbers, and at least one line item." example={'invoice_date "12 Nov 2026" is not a valid YYYY-MM-DD date'} />
    </div>
  </Frame>
);

const Errors: React.FC = () => (
  <Frame>
    <Heading kicker="Error handling" title="Whatever goes wrong, there is still a row" />
    <div style={{ position: 'absolute', left: 80, right: 80, top: 190, display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: 360, gap: 28 }}>
      <Card at={0.5} tag="NEVER DROPPED" color={C.amber} title="A reason on every failure" body="A bad file, a model error or a broken reply each becomes a Needs review row with a reason and a code." example="LLM request timed out" />
      <Card at={6.5} tag="NO LEAKS" color={C.blue} title="Generic notes only" body="Provider messages, keys and request details never reach the caller." example="LLM authentication failed (check the API key credential)" />
      <Card at={12} tag="RETRY" color={C.green} title="Retry hints" body="Timeouts and rate limits say to try again later; the caller decides." example="LLM provider rate limit reached; retry later" />
      <Card at={12.3} tag="PROTECTED" color={C.orange} title="Workbook never overwritten" body="If the existing workbook cannot be read, nothing is written over it." example="reason code: WORKBOOK_READ_FAILED" />
    </div>
  </Frame>
);

const Tile: React.FC<{ at: number; big: string; small: string; color: string }> = ({ at, big, small, color }) => (
  <Fade at={at} style={{ background: C.panel, border: `1px solid ${C.line}`, borderLeft: `6px solid ${color}`, borderRadius: 12, padding: '22px 26px' }}>
    <div style={{ fontSize: 46, fontWeight: 800 }}>{big}</div>
    <div style={{ fontSize: 29, color: C.dim, marginTop: 10, lineHeight: 1.35 }}>{small}</div>
  </Fade>
);

const Security: React.FC = () => (
  <Frame>
    <Heading kicker="Security and anti-abuse" title="Keep the wrong files and the wrong callers out" />
    <div style={{ position: 'absolute', left: 80, right: 80, top: 190, display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: 235, gap: 24 }}>
      <Tile at={0.5} color={C.green} big="API key on the webhook" small="a wrong or missing key gets a 403" />
      <Tile at={0.9} color={C.green} big="Model key stays in n8n" small="stored encrypted; never in the export" />
      <Tile at={6.5} color={C.amber} big="15 MB · 10 pages · 20 MP" small="size, page and image caps reject costly files before any model call" />
      <Tile at={6.9} color={C.amber} big="File type from the bytes" small="the filename and the client's content type are ignored" />
      <Tile at={12} color={C.blue} big="Filenames cleaned" small="paths and control characters stripped before they reach Excel" />
      <Tile at={12.4} color={C.blue} big="Known fields only" small="anything extra in the model's reply is dropped" />
    </div>
  </Frame>
);

const Review: React.FC = () => {
  const f = useCurrentFrame();
  const a = (at: number) => interpolate(f, [s(at), s(at) + 14], [0, 1], clamp);
  const box = (x: number, y: number, w: number, h: number, color: string, title: string, sub: string, op: number) => (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, opacity: op, background: C.panel, border: `2px solid ${color}`, borderRadius: 16, padding: '22px 26px' }}>
      <div style={{ fontSize: 38, fontWeight: 800, color }}>{title}</div>
      <div style={{ fontSize: 25, color: C.dim, marginTop: 10, lineHeight: 1.4 }}>{sub}</div>
    </div>
  );
  return (
    <Frame>
      <Heading kicker="The review process" title="Every invoice ends one of two ways" />
      {box(80, 330, 360, 230, C.text, 'Invoice', 'any file someone sends', a(0.3))}
      <svg style={{ position: 'absolute', left: 0, top: 0 }} width={1920} height={1080}>
        <g stroke={C.dim} strokeWidth={3} fill="none" opacity={a(1.6)}>
          <path d="M440,445 L560,445" />
          <path d="M560,445 L546,435 M560,445 L546,455" />
        </g>
        <g stroke={C.green} strokeWidth={3} fill="none" opacity={a(3.2)}>
          <path d="M1100,400 C1180,400 1180,300 1260,300" />
        </g>
        <g stroke={C.amber} strokeWidth={3} fill="none" opacity={a(3.8)}>
          <path d="M1100,490 C1180,490 1180,640 1260,640" />
        </g>
      </svg>
      {box(560, 300, 540, 290, C.blue, 'The checks', 'file · model reply · math · document', a(1.2))}
      {box(1260, 190, 580, 220, C.green, 'OK', 'a clean row, notes left blank', a(3.2))}
      {box(1260, 520, 580, 300, C.amber, 'Needs review', 'the row is still written, with a plain reason and a reason code', a(3.8))}
      <Fade at={5} style={{ position: 'absolute', left: 80, right: 80, bottom: 70, fontSize: 40, fontWeight: 700 }}>Nothing is dropped. Nothing fails silently.</Fade>
    </Frame>
  );
};

const Flag: React.FC = () => {
  const f = useCurrentFrame();
  const a = (at: number) => interpolate(f, [at, at + 14], [0, 1], clamp);
  const W = 700;
  const k = W / 1105;
  return (
    <Frame>
      <Heading kicker="Review in practice" title="The Cedarfold scan: the total is wrong by 3.00" />
      <div style={{ position: 'absolute', left: 80, top: 130 }}>
        <Img src={staticFile('footage/inv-03.png')} style={{ width: W, borderRadius: 8, boxShadow: '0 12px 40px rgba(0,0,0,.5)' }} />
        <div style={{ position: 'absolute', left: 672 * k, top: 770 * k, width: 322 * k, height: 112 * k, border: `4px solid ${C.amber}`, borderRadius: 8, opacity: a(90) }} />
      </div>
      <div style={{ position: 'absolute', left: 900, top: 190, width: 940, fontSize: 36, lineHeight: 1.6 }}>
        <Fade at={0.5}>Line items: 170.00 + 110.00 + 73.60 + 91.50 + 88.80 = <b>533.90</b> <span style={{ color: C.green }}>✓ matches the subtotal</span></Fade>
        <Fade at={1.5}>Tax at 8%: <b>42.71</b> <span style={{ color: C.green }}>✓</span></Fade>
        <Fade at={2.5}>533.90 + 42.71 = <b style={{ color: C.text }}>576.61</b></Fade>
        <Fade at={3.5}>Printed total due: <b style={{ color: C.amber }}>579.61</b></Fade>
        <Fade at={5} style={{ marginTop: 18, fontSize: 40 }}><b style={{ color: C.amber }}>Difference 3.00 → Needs review</b></Fade>
        <Fade at={7} style={{ marginTop: 22, fontSize: 25, color: C.dim, lineHeight: 1.5 }}>The model read every number correctly, so the flag comes from the invoice itself. The note in the row says why: <span style={{ color: C.amber }}>subtotal + tax = 576.61 but printed total is 579.61</span></Fade>
      </div>
    </Frame>
  );
};

const ScanGap: React.FC = () => (
  <Frame>
    <Heading kicker="The honest gap" title="Scans can't be checked against text" />
    <div style={{ position: 'absolute', left: 80, top: 200, width: 1760, fontSize: 42, lineHeight: 1.55 }}>
      <Fade at={0.4} style={{ marginBottom: 18 }}>A scan or photo has no text layer, so the document check can't run. The math and format checks still do.</Fade>
      <Fade at={2.4} style={{ marginBottom: 26 }}>So the row says so, and keeps its status:</Fade>
      <Fade at={3.4} style={{ fontFamily: mono, fontSize: 38, color: C.amber, background: 'rgba(245,185,66,.08)', border: '1px solid rgba(245,185,66,.3)', borderRadius: 10, padding: '22px 28px', marginBottom: 36 }}>extracted from a scan or image; not text-verified</Fade>
      <Fade at={5} style={{ color: C.dim, fontSize: 34 }}>It's a heads-up, not a failure: a person knows where to look. The JSON reply carries <span style={{ fontFamily: mono, color: C.text }}>"text_verified": false</span> for programs.</Fade>
    </div>
  </Frame>
);

const Results: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Frame>
      <Heading kicker="Result" title="output-invoices.xlsx: the three samples" />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 190 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 27 }}>
          <thead>
            <tr style={{ background: '#1f6f43', color: '#fff' }}>
              {['Vendor', 'Invoice #', 'Date', 'Cur', 'Lines', 'Subtotal', 'Tax', 'Total', 'Status', 'Notes'].map((h) => (
                <th key={h} style={{ textAlign: 'left', padding: '12px 10px', fontWeight: 700 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((x, i) => {
              const ra = interpolate(f, [s(0.3) + i * 14, s(0.3) + i * 14 + 12], [0, 1], clamp);
              return (
                <tr key={x.no} style={{ opacity: ra, background: x.status === 'OK' ? C.panel : 'rgba(245,185,66,.12)', borderBottom: `1px solid ${C.line}` }}>
                  <td style={{ padding: '26px 10px' }}>{x.vendor}</td>
                  <td style={{ padding: '26px 10px', fontFamily: mono }}>{x.no}</td>
                  <td style={{ padding: '26px 10px' }}>{x.date}</td>
                  <td style={{ padding: '26px 10px' }}>{x.cur}</td>
                  <td style={{ padding: '26px 10px' }}>{x.items}</td>
                  <td style={{ padding: '26px 10px' }}>{x.sub.toFixed(2)}</td>
                  <td style={{ padding: '26px 10px' }}>{x.tax.toFixed(2)}</td>
                  <td style={{ padding: '26px 10px' }}>{x.total.toFixed(2)}</td>
                  <td style={{ padding: '26px 10px' }}><Badge ok={x.status === 'OK'} /></td>
                  <td style={{ padding: '26px 10px', color: C.dim, fontSize: 22 }}>{x.note}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Frame>
  );
};

const Testing: React.FC = () => (
  <Frame>
    <Heading kicker="How it was tested" title="Force the failures, then check the real thing" />
    <div style={{ position: 'absolute', left: 80, right: 80, top: 190, display: 'flex', gap: 28 }}>
      <Card at={0.5} tag="FAKE MODEL SERVER" color={C.blue} minH={680} title="Failures on demand" body="Provider errors (401, 429, 400, 500), a refusal, a cut-off reply, garbage, and numbers that add up but are not in the document." />
      <Card at={5} tag="HOSTILE INPUTS" color={C.amber} minH={680} title="Files that shouldn't pass" body="A junk file, no file, a 24-megapixel image, a 12-page PDF, and a filename full of path tricks." />
      <Card at={9.5} tag="REAL SAMPLES" color={C.green} minH={680} title="Checked by hand" body="All three run on a live model; every extracted value compared with the PDF. Tampered dates, prices and descriptions were all caught." />
    </div>
  </Frame>
);

const Models: React.FC = () => {
  const rows: { at: number; tag: string; color: string; title: string; body: string }[] = [
    { at: 0.5, tag: 'FOUND', color: C.green, title: 'Free Nemotron model: 3 of 3 samples right', body: 'nvidia/nemotron-3.5-super-vl:free via OpenRouter, strict JSON output, text and scans' },
    { at: 5, tag: 'FOUND', color: C.amber, title: 'Slow, and a little untidy', body: 'about 15 to 117 s per invoice; two odd vendor outputs led to a code cleanup' },
    { at: 9.5, tag: 'NOT TESTED', color: C.dim, title: 'Paid models', body: 'the account had no credits; the 402 came back as a clean "insufficient credits" note' },
    { at: 14, tag: 'RECOMMENDATION', color: C.blue, title: 'A small paid vision model with structured output', body: 'text PDFs send only text, so the cost stays low; swap it in the Config node, then rerun the samples to compare' },
  ];
  return (
    <Frame>
      <Heading kicker="Models" title="Findings and recommendation" />
      <div style={{ position: 'absolute', left: 80, right: 80, top: 190 }}>
        {rows.map((r) => (
          <Fade key={r.title} at={r.at} style={{ display: 'flex', gap: 28, alignItems: 'flex-start', marginBottom: 34, background: C.panel, border: `1px solid ${C.line}`, borderLeft: `6px solid ${r.color}`, borderRadius: 12, padding: '28px 30px' }}>
            <div style={{ width: 250, flex: 'none', paddingTop: 6 }}><Chip color={r.color}>{r.tag}</Chip></div>
            <div>
              <div style={{ fontSize: 40, fontWeight: 700 }}>{r.title}</div>
              <div style={{ fontSize: 28, color: C.dim, marginTop: 8, lineHeight: 1.4 }}>{r.body}</div>
            </div>
          </Fade>
        ))}
      </div>
    </Frame>
  );
};

const AI: React.FC = () => (
  <Frame>
    <Heading kicker="How I used AI tools" title="Claude Code built it with me; the design choices were mine" />
    <div style={{ position: 'absolute', left: 120, top: 220, right: 120, fontSize: 40, lineHeight: 1.55 }}>
      <Fade at={0.4} style={{ marginBottom: 22 }}><b style={{ color: C.orange }}>Claude Code</b> wrote the workflow generator, the node code, the test harness and the README, and ran every test against a live n8n.</Fade>
      <Fade at={5} style={{ marginBottom: 22 }}><b style={{ color: C.blue }}>An OpenRouter model</b> (free tier) does the extraction inside the workflow; the provider is swappable.</Fade>
      <Fade at={7} style={{ color: C.dim, fontSize: 32 }}>Known limits are in the README: no local OCR, one try per invoice, scans not text-verified.</Fade>
    </div>
  </Frame>
);


// ---- the live run: a REAL recording of one invoice going through n8n (video/footage/record-run.mjs) ----
// Source clip times (seconds). The model wait (S3) is sped up and labelled as such; everything else is real time.
const SEGS = [
  { from: 8.8, to: 12.6, rate: 1 },     // cursor to Execute, click, "waiting for the test call"
  { from: 12.6, to: 16.2, rate: 1 },    // invoice arrives, intake + extract nodes light up
  { from: 16.2, to: 32.0, rate: 3.76 }, // waiting for the model (sped up)
  { from: 32.0, to: 40.1, rate: 1 },    // model done, camera follows to the write stage, response
];
const SEG_FRAMES = SEGS.map((g) => Math.round(((g.to - g.from) / g.rate) * FPS));
const SEG_START = SEG_FRAMES.map((_, i) => SEG_FRAMES.slice(0, i).reduce((a, b) => a + b, 0));
const SW = 1834; // video shown at 0.716 scale; the top 60 source px (n8n header) are cropped off
const SH = Math.round((1440 * SW) / 2560);

const LiveRun: React.FC = () => {
  const f = useCurrentFrame();
  const sec = f / FPS;
  const inRange = (a: number, b: number) => sec >= a && sec < b;
  const stage = inRange(3.8, 7.4) ? ['1 · Intake', 'webhook, Config node, file check'] : inRange(7.4, 11.6) ? ['2 · Extract', 'text PDF → text only, then the model call'] : sec >= 11.6 ? ['3 · Write', 'add the row, save only if safe'] : null;
  const row = ROWS[0];
  const pop = (at: number) => interpolate(f, [s(at), s(at) + 12], [0, 1], clamp);
  const respAt = 15.45;
  return (
    <Frame>
      <Heading kicker="The workflow, live" title="One real invoice, start to finish" />
      <div style={{ position: 'absolute', left: 43, top: 120, width: SW, height: 960, overflow: 'hidden', borderRadius: 12, border: `1px solid ${C.line}`, background: '#000' }}>
        {SEGS.map((g, i) => (
          <Sequence key={i} from={SEG_START[i]} durationInFrames={SEG_FRAMES[i]}>
            <OffthreadVideo src={staticFile('run/run.mp4')} startFrom={Math.round(g.from * FPS)} endAt={Math.round(g.to * FPS)} playbackRate={g.rate} muted style={{ width: SW, height: SH, marginTop: -43 }} />
          </Sequence>
        ))}
        <Sequence from={SEG_START[3] + SEG_FRAMES[3]}>
          <Freeze frame={0}>
            <OffthreadVideo src={staticFile('run/run.mp4')} startFrom={1200} endAt={1203} muted style={{ width: SW, height: SH, marginTop: -43 }} />
          </Freeze>
        </Sequence>
      </div>
      {stage && (
        <div style={{ position: 'absolute', right: 60, top: 38, textAlign: 'right' }}>
          <div style={{ display: 'inline-block', background: 'rgba(14,17,22,.9)', border: `2px solid ${C.orange}`, borderRadius: 999, padding: '6px 24px', fontSize: 34, fontWeight: 800 }}>{stage[0]}</div>
          <div style={{ fontSize: 24, color: C.dim, marginTop: 6 }}>{stage[1]}</div>
        </div>
      )}
      {inRange(7.4, 11.6) && (
        <div style={{ position: 'absolute', left: 760, top: 470, background: 'rgba(14,17,22,.92)', border: `2px solid ${C.amber}`, color: C.amber, borderRadius: 999, padding: '8px 26px', fontSize: 30, fontWeight: 700 }}>model call, sped up about 4×</div>
      )}
      {sec >= 3.7 && (
        <div style={{ position: 'absolute', left: 70, top: 770, width: 780, height: 262, opacity: pop(3.7), background: 'rgba(14,17,22,.94)', border: `1px solid ${C.line}`, borderRadius: 12, padding: '16px 22px', fontFamily: mono, fontSize: 21, lineHeight: 1.45 }}>
          <div><span style={{ color: C.green }}>$</span> curl -X POST localhost:5678/webhook/invoices \</div>
          <div style={{ paddingLeft: 24 }}>-H "X-API-Key: ••••" -F "file=@invoice-01-clean.pdf"</div>
          {sec >= respAt && (
            <div style={{ marginTop: 12, opacity: pop(respAt), color: C.text }}>
              <div>{'{'} <span style={{ color: C.green }}>"status": "OK"</span>,</div>
              <div style={{ paddingLeft: 24 }}>"extraction_mode": "text", "text_verified": true {'}'}</div>
            </div>
          )}
        </div>
      )}
      {sec >= respAt && (
        <div style={{ position: 'absolute', left: 1070, top: 770, width: 780, height: 262, opacity: pop(respAt), background: 'rgba(14,17,22,.94)', border: `1px solid ${C.line}`, borderRadius: 12, overflow: 'hidden' }}>
          <div style={{ background: '#1f6f43', padding: '10px 20px', fontSize: 22, fontWeight: 700 }}>invoices.xlsx · new row</div>
          <div style={{ padding: '16px 20px', fontSize: 24, lineHeight: 1.7 }}>
            <div style={{ display: 'flex', color: C.dim, fontSize: 20, gap: 20 }}><div style={{ width: 300 }}>Vendor</div><div style={{ width: 190 }}>Invoice #</div><div style={{ width: 100 }}>Total</div><div>Status</div></div>
            <div style={{ display: 'flex', gap: 20, alignItems: 'center', background: 'rgba(62,207,142,.12)', borderRadius: 6, padding: '6px 0' }}>
              <div style={{ width: 300 }}>{row.vendor}</div><div style={{ width: 190, fontFamily: mono, fontSize: 21 }}>{row.no}</div><div style={{ width: 100 }}>{row.total.toFixed(2)}</div><Badge ok />
            </div>
            <div style={{ color: C.dim, fontSize: 21, marginTop: 10 }}>One row added at the end; existing rows untouched.</div>
          </div>
        </div>
      )}
    </Frame>
  );
};

const MAP: Record<string, React.FC> = {
  title: Title, requirements: Requirements, live: LiveRun,
  validation: Validation, errors: Errors, security: Security, review: Review, flag: Flag, scangap: ScanGap,
  results: Results, testing: Testing, models: Models, ai: AI,
};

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
