// Everything on screen comes from the real project: node names/types from n8n/invoice-extraction.workflow.json,
// rows from output-invoices.xlsx, the response from a live webhook run.

export type NodeKind = 'trigger' | 'config' | 'code' | 'if' | 'file' | 'llm' | 'respond';

export type FlowNode = { id: string; label: string; kind: NodeKind; row: number; col: number };

export const NODES: FlowNode[] = [
  // Intake
  { id: 'webhook', label: 'Invoice webhook', kind: 'trigger', row: 0, col: 0 },
  { id: 'config', label: 'Config', kind: 'config', row: 0, col: 1 },
  { id: 'validate', label: 'Validate file', kind: 'code', row: 0, col: 2 },
  { id: 'fileok', label: 'File OK?', kind: 'if', row: 0, col: 3 },
  // Extract
  { id: 'ispdf', label: 'Is PDF?', kind: 'if', row: 1, col: 0 },
  { id: 'pdfbin', label: 'PDF to binary', kind: 'file', row: 1, col: 1 },
  { id: 'pdftext', label: 'Extract PDF text', kind: 'file', row: 1, col: 2 },
  { id: 'pages', label: 'Within page limit?', kind: 'if', row: 1, col: 3 },
  { id: 'req', label: 'Build LLM request', kind: 'code', row: 1, col: 4 },
  { id: 'llm', label: 'Call LLM', kind: 'llm', row: 1, col: 5 },
  { id: 'buildrow', label: 'Build row', kind: 'code', row: 1, col: 6 },
  // Write
  { id: 'readwb', label: 'Read workbook', kind: 'file', row: 2, col: 0 },
  { id: 'exists', label: 'Workbook exists?', kind: 'if', row: 2, col: 1 },
  { id: 'existing', label: 'Read existing rows', kind: 'file', row: 2, col: 2 },
  { id: 'append', label: 'Append row', kind: 'code', row: 2, col: 3 },
  { id: 'safe', label: 'Safe to write?', kind: 'if', row: 2, col: 4 },
  { id: 'makexlsx', label: 'Make xlsx', kind: 'file', row: 2, col: 5 },
  { id: 'write', label: 'Write workbook', kind: 'file', row: 2, col: 6 },
  { id: 'final', label: 'Finalize response', kind: 'code', row: 2, col: 7 },
  { id: 'respond', label: 'Respond', kind: 'respond', row: 2, col: 8 },
];

// [from, to, kind]: "no" = the false output of an IF (the Needs review / skip path)
export const EDGES: [string, string, 'main' | 'no'][] = [
  ['webhook', 'config', 'main'],
  ['config', 'validate', 'main'],
  ['validate', 'fileok', 'main'],
  ['fileok', 'ispdf', 'main'],
  ['fileok', 'buildrow', 'no'],
  ['ispdf', 'pdfbin', 'main'],
  ['ispdf', 'req', 'no'],
  ['pdfbin', 'pdftext', 'main'],
  ['pdftext', 'pages', 'main'],
  ['pages', 'req', 'main'],
  ['pages', 'buildrow', 'no'],
  ['req', 'llm', 'main'],
  ['llm', 'buildrow', 'main'],
  ['buildrow', 'readwb', 'main'],
  ['readwb', 'exists', 'main'],
  ['exists', 'existing', 'main'],
  ['exists', 'append', 'no'],
  ['existing', 'append', 'main'],
  ['append', 'safe', 'main'],
  ['safe', 'makexlsx', 'main'],
  ['safe', 'final', 'no'],
  ['makexlsx', 'write', 'main'],
  ['write', 'final', 'main'],
  ['final', 'respond', 'main'],
];

export const ROWS = [
  { vendor: 'Fennwick Office Goods LLC', no: 'FOG-2026-01482', date: '2026-11-12', cur: 'USD', items: 4, sub: 557.25, tax: 45.97, total: 603.22, status: 'OK', note: '', code: '', file: 'invoice-01-clean.pdf', mode: 'text' },
  { vendor: 'Weisshorn Komponenten GmbH', no: 'WH-2026-7781', date: '2026-10-28', cur: 'EUR', items: 12, sub: 1378.31, tax: 261.88, total: 1640.19, status: 'OK', note: '', code: '', file: 'invoice-02-multipage.pdf', mode: 'text' },
  { vendor: 'Cedarfold Packaging Co.', no: 'CFP-26-3904', date: '2026-11-03', cur: 'USD', items: 5, sub: 533.9, tax: 42.71, total: 579.61, status: 'Needs review', note: 'subtotal + tax = 576.61 but printed total is 579.61; extracted from a scan or image; not text-verified', code: 'TOTAL_MISMATCH', file: 'invoice-03-scan.pdf', mode: 'pdf' },
];

export const C = {
  bg: '#0e1116',
  panel: '#161b22',
  panel2: '#1d242e',
  line: '#2b3440',
  text: '#e8edf3',
  dim: '#8b98a8',
  orange: '#ff6d5a',
  green: '#3ecf8e',
  amber: '#f5b942',
  blue: '#5aa9ff',
  red: '#ff5d6c',
};

export const KIND_COLOR: Record<NodeKind, string> = {
  trigger: '#ff6d5a',
  config: '#f5b942',
  code: '#5aa9ff',
  if: '#a78bfa',
  file: '#3ecf8e',
  llm: '#ff9f43',
  respond: '#ff6d5a',
};
