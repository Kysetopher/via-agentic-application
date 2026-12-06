// Assembles n8n/invoice-extraction.workflow.json from the Code-node sources in n8n/src.
// Run: node n8n/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(join(here, 'src', f), 'utf8').replace(/\r\n/g, '\n');
// Strict structured-output form of data/schema.json: every property required, no extra properties,
// and keywords that strict mode rejects removed (format/min/max length/examples/meta). Descriptions are kept:
// they are how the model learns what each field means.
const STRIP = new Set(['$schema', '$id', 'title', 'format', 'minLength', 'maxLength', 'examples']);
function strictify(s) {
  const o = {};
  for (const [k, v] of Object.entries(s)) {
    if (STRIP.has(k) || k === 'required' || k === 'additionalProperties') continue;
    if (k === 'properties') o.properties = Object.fromEntries(Object.entries(v).map(([n, sub]) => [n, strictify(sub)]));
    else if (k === 'items') o.items = strictify(v);
    else o[k] = v;
  }
  if (s.type === 'object') { o.required = Object.keys(o.properties); o.additionalProperties = false; }
  return o;
}
const schema = JSON.stringify(strictify(JSON.parse(readFileSync(join(here, '..', 'data', 'schema.json'), 'utf8'))));

const CRED_WEBHOOK = { httpHeaderAuth: { id: 'invoice-webhook-key', name: 'Invoice webhook key' } };
const CRED_LLM = { httpHeaderAuth: { id: 'llm-api-key', name: 'LLM API key' } };

const config = (name, value, type = 'string') => ({ id: `cfg-${name}`, name, value, type });

const nodes = [
  {
    id: 'n-webhook', name: 'Invoice webhook', type: 'n8n-nodes-base.webhook', typeVersion: 2,
    position: [0, 300], webhookId: 'a3f1c2de-5b7a-4c1e-9d3f-invoice0001',
    parameters: { httpMethod: 'POST', path: 'invoices', authentication: 'headerAuth', responseMode: 'responseNode', options: {} },
    credentials: CRED_WEBHOOK,
  },
  {
    id: 'n-config', name: 'Config', type: 'n8n-nodes-base.set', typeVersion: 3.4, position: [220, 300],
    notes: 'THE ONE CONFIG SPOT. Change llm_base_url / llm_model here to swap the AI. The API key is NOT here: it lives in the credential on the Call LLM node.',
    notesInFlow: true,
    parameters: {
      assignments: {
        assignments: [
          config('llm_base_url', 'https://openrouter.ai/api/v1'),
          config('llm_model', 'nvidia/nemotron-3.5-super-vl:free'),
          config('llm_timeout_seconds', 150, 'number'),
          config('reasoning_effort', ''),
          config('pdf_engine', ''),
          config('text_first', true, 'boolean'),
          config('min_text_chars', 200, 'number'),
          config('xlsx_path', '/home/node/.n8n-files/invoices.xlsx'),
          config('max_pdf_mb', 15, 'number'),
          config('max_pages', 10, 'number'),
          config('max_image_megapixels', 20, 'number'),
          config('tolerance', 0.011, 'number'),
        ],
      },
      includeOtherFields: true,
      options: {},
    },
  },
  {
    id: 'n-validate', name: 'Validate file', type: 'n8n-nodes-base.code', typeVersion: 2, position: [440, 300],
    parameters: { jsCode: src('validate-file.js') },
  },
  {
    id: 'n-ok', name: 'File OK?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [660, 300],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ id: 'c-ok', leftValue: '={{ !$json.fileError }}', rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
      },
      options: {},
    },
  },
  {
    id: 'n-ispdf', name: 'Is PDF?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [880, 200],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ id: 'c-pdf', leftValue: "={{ $json.kind === 'pdf' }}", rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
      },
      options: {},
    },
  },
  {
    id: 'n-tobin', name: 'PDF to binary', type: 'n8n-nodes-base.convertToFile', typeVersion: 1.1, position: [1100, 100],
    parameters: { operation: 'toBinary', sourceProperty: 'fileBase64', binaryPropertyName: 'data', options: { fileName: 'invoice.pdf', mimeType: 'application/pdf' } },
  },
  {
    id: 'n-pdftext', name: 'Extract PDF text', type: 'n8n-nodes-base.extractFromFile', typeVersion: 1, position: [1320, 100],
    alwaysOutputData: true, onError: 'continueRegularOutput', // no text / unreadable text layer => fall back to sending the PDF itself
    // joinPages:false => one text per page, so repeated letterheads/footers can be dropped without touching real rows
    parameters: { operation: 'pdf', binaryPropertyName: 'data', options: { joinPages: false } },
  },
  {
    id: 'n-pages', name: 'Within page limit?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [1540, 100],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        // numpages is missing when the parser failed: let it through (the model/size limits still apply)
        conditions: [{ id: 'c-pages', leftValue: "={{ !($json.numpages > Number($('Config').first().json.max_pages)) }}", rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
      },
      options: {},
    },
  },
  {
    id: 'n-req', name: 'Build LLM request', type: 'n8n-nodes-base.code', typeVersion: 2, position: [880, 200],
    parameters: { jsCode: src('build-llm-request.js').replace('__SCHEMA_JSON__', schema) },
  },
  {
    id: 'n-llm', name: 'Call LLM', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [1100, 200],
    // One try only: retrying a 401/400 can never succeed, and retries multiply the wait. Callers retry on the
    // LLM_RATE_LIMIT / LLM_TIMEOUT / LLM_UNAVAILABLE reason codes instead.
    onError: 'continueRegularOutput',
    parameters: {
      method: 'POST', url: '={{ $json.url }}',
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth',
      sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.requestBody) }}',
      options: { timeout: "={{ Number($('Config').first().json.llm_timeout_seconds) * 1000 }}" },
    },
    credentials: CRED_LLM,
  },
  {
    id: 'n-row', name: 'Build row', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1320, 300],
    parameters: { jsCode: src('build-row.js') },
  },
  {
    id: 'n-read', name: 'Read workbook', type: 'n8n-nodes-base.readWriteFile', typeVersion: 1, position: [1540, 300],
    onError: 'continueRegularOutput', alwaysOutputData: true, // missing workbook => empty item, not "no items"
    parameters: { fileSelector: "={{ $('Config').first().json.xlsx_path }}", options: {} },
  },
  {
    id: 'n-exists', name: 'Workbook exists?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [1760, 300],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ id: 'c-ex', leftValue: '={{ !!($binary && $binary.data) }}', rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
      },
      options: {},
    },
  },
  {
    id: 'n-extract', name: 'Read existing rows', type: 'n8n-nodes-base.extractFromFile', typeVersion: 1, position: [1980, 200],
    alwaysOutputData: true, onError: 'continueRegularOutput', // a corrupt workbook must reach "Append row" as an error item, not crash the run
    parameters: { operation: 'xlsx', binaryPropertyName: 'data', options: { sheetName: 'Invoices' } },
  },
  {
    id: 'n-append', name: 'Append row', type: 'n8n-nodes-base.code', typeVersion: 2, position: [2200, 300],
    parameters: { jsCode: src('append-row.js') },
  },
  {
    id: 'n-safe', name: 'Safe to write?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [2420, 300],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ id: 'c-safe', leftValue: '={{ !$json.abort }}', rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
      },
      options: {},
    },
  },
  {
    id: 'n-convert', name: 'Make xlsx', type: 'n8n-nodes-base.convertToFile', typeVersion: 1.1, position: [2640, 200],
    parameters: { operation: 'xlsx', binaryPropertyName: 'data', options: { fileName: 'invoices.xlsx', sheetName: 'Invoices', headerRow: true } },
  },
  {
    id: 'n-write', name: 'Write workbook', type: 'n8n-nodes-base.readWriteFile', typeVersion: 1, position: [2860, 200],
    onError: 'continueRegularOutput',
    parameters: { operation: 'write', fileName: "={{ $('Config').first().json.xlsx_path }}", dataPropertyName: 'data', options: {} },
  },
  {
    id: 'n-final', name: 'Finalize response', type: 'n8n-nodes-base.code', typeVersion: 2, position: [3080, 300],
    parameters: { jsCode: src('finalize.js') },
  },
  {
    id: 'n-respond', name: 'Respond', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.4, position: [3300, 300],
    parameters: { respondWith: 'json', responseBody: '={{ $json }}', options: {} },
  },
  {
    id: 'n-note1', name: 'Note: config', type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position: [180, 80],
    parameters: { width: 300, height: 180, content: '## Swap the AI here\nEdit **llm_base_url** and **llm_model** in the Config node (any OpenAI-compatible endpoint that accepts PDFs). The key is in the credential on the **Call LLM** node, never in this file.' },
  },
  {
    id: 'n-note2', name: 'Note: review', type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position: [1260, 80],
    parameters: { width: 300, height: 160, content: '## Needs review\nBad file, LLM error, bad JSON, or totals that do not add up all land here as a row with status **Needs review** and a reason in **notes**. Nothing fails silently.' },
  },
];

// make room for the three new nodes in the editor layout
const SHIFT = new Set(['Build LLM request', 'Call LLM', 'Build row', 'Read workbook', 'Workbook exists?', 'Read existing rows',
  'Append row', 'Safe to write?', 'Make xlsx', 'Write workbook', 'Finalize response', 'Respond', 'Note: review']);
for (const n of nodes) if (SHIFT.has(n.name)) n.position[0] += 880;

const link = (to) => [{ node: to, type: 'main', index: 0 }];
const connections = {
  'Invoice webhook': { main: [link('Config')] },
  Config: { main: [link('Validate file')] },
  'Validate file': { main: [link('File OK?')] },
  'File OK?': { main: [link('Is PDF?'), link('Build row')] },
  'Is PDF?': { main: [link('PDF to binary'), link('Build LLM request')] },
  'PDF to binary': { main: [link('Extract PDF text')] },
  'Extract PDF text': { main: [link('Within page limit?')] },
  'Within page limit?': { main: [link('Build LLM request'), link('Build row')] },
  'Build LLM request': { main: [link('Call LLM')] },
  'Call LLM': { main: [link('Build row')] },
  'Build row': { main: [link('Read workbook')] },
  'Read workbook': { main: [link('Workbook exists?')] },
  'Workbook exists?': { main: [link('Read existing rows'), link('Append row')] },
  'Read existing rows': { main: [link('Append row')] },
  'Append row': { main: [link('Safe to write?')] },
  'Safe to write?': { main: [link('Make xlsx'), link('Finalize response')] },
  'Make xlsx': { main: [link('Write workbook')] },
  'Write workbook': { main: [link('Finalize response')] },
  'Finalize response': { main: [link('Respond')] },
};

const workflow = {
  id: 'invoiceExtract01',
  name: 'Invoice PDF -> Excel (Via Agentic Stage 2)',
  nodes, connections, pinData: {}, active: false,
  settings: { executionOrder: 'v1' },
  meta: { templateCredsSetupCompleted: false },
};

const out = join(here, 'invoice-extraction.workflow.json');
writeFileSync(out, JSON.stringify(workflow, null, 2) + '\n');
console.log('wrote', out);
