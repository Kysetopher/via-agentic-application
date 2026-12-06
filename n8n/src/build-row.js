// Turns the LLM reply (or any earlier failure) into ONE template row + API response.
// Printed figures are never corrected; arithmetic problems are flagged as "Needs review".
// Error text returned to callers is deliberately generic: raw provider errors can contain
// request ids or even partial API keys, so they stay in the n8n execution log only.
const cfg = $('Config').first().json;
const v = $('Validate file').first().json;
const REVIEW = 'Needs review';
const TOL = Number(cfg.tolerance);
const r2 = (n) => Math.round(n * 100) / 100;
const cap = (s, n = 200) => String(s).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);

const blank = (note) => ({
  vendor: null, invoice_number: null, invoice_date: null, currency: null, line_item_count: null,
  subtotal: null, tax: null, total: null, status: REVIEW, notes: note, source_file: v.filename,
});
// How the document reached the model: 'text' | 'pdf' | 'image' (null if it never got that far)
let mode = null;
let sourceText = '';
try { const r = $('Build LLM request').first().json; mode = r.mode; sourceText = r.sourceText || ''; } catch (e) { /* file error path */ }

// codes: machine-readable reasons, so an AI agent can branch without parsing prose
const finish = (row, invoice, codes) => [{
  json: { row, response: { status: row.status, notes: row.notes, reason_codes: codes, extraction_mode: mode, text_verified: mode === null ? null : mode === 'text', row, invoice } },
}];

if (v.fileError) return finish(blank(v.fileError), null, ['FILE_INVALID']);

// Real page count from the parser ("Within page limit?" routes over-long PDFs straight here, so no model call is made)
let pageCount = null;
try { pageCount = Number($('Extract PDF text').first().json.numpages); } catch (e) { /* not a PDF, or the parser gave no count */ }
if (pageCount > Number(cfg.max_pages)) return finish(blank(`PDF has too many pages (${pageCount}; limit ${cfg.max_pages})`), null, ['FILE_INVALID']);

// ---- LLM failure -> generic, actionable message (no provider text) ----
const classify = (e) => {
  const msg = typeof e === 'string' ? e : String(e?.message ?? '');
  const num = Number(e?.httpCode ?? e?.status ?? e?.code ?? (msg.match(/^\s*(\d{3})\b/) || [])[1]);
  if (/timeout|timed out|ETIMEDOUT|ESOCKETTIMEDOUT|ECONNABORTED/i.test(msg) || num === 408)
    return ['LLM_TIMEOUT', 'LLM request timed out'];
  if (/ENOTFOUND|ECONNREFUSED|ECONNRESET|EAI_AGAIN|EHOSTUNREACH/i.test(msg))
    return ['LLM_UNREACHABLE', 'LLM endpoint is unreachable (check llm_base_url in Config)'];
  if (num === 401 || num === 403) return ['LLM_AUTH', 'LLM authentication failed (check the API key credential on the Call LLM node)'];
  if (num === 402) return ['LLM_QUOTA', 'LLM provider reports insufficient credits or quota'];
  if (num === 404) return ['LLM_NOT_FOUND', 'LLM endpoint or model not found (check llm_base_url and llm_model in Config)'];
  if (num === 400 || num === 413 || num === 422)
    return ['LLM_REQUEST_REJECTED', `LLM provider rejected the request (HTTP ${num}); the model may not accept PDF input`];
  if (num === 429) return ['LLM_RATE_LIMIT', 'LLM provider rate limit reached; retry later'];
  if (num >= 500 && num < 600) return ['LLM_UNAVAILABLE', `LLM provider error (HTTP ${num}); retry later`];
  return ['LLM_ERROR', 'LLM call failed (unexpected error; see the n8n execution log)'];
};

const resp = $input.first().json;
if (resp.error) {
  const [code, note] = classify(resp.error);
  return finish(blank(note), null, [code]);
}
const choice = resp?.choices?.[0];
if (choice?.message?.refusal) return finish(blank('the model declined to process this document'), null, ['LLM_REFUSED']);
if (choice?.finish_reason === 'length') return finish(blank('the model output was cut off (too long); try a model with a larger output limit'), null, ['LLM_TRUNCATED']);
let raw = choice?.message?.content;
if (Array.isArray(raw)) raw = raw.map((p) => p.text || '').join('');
if (typeof raw !== 'string' || !raw.trim()) return finish(blank('LLM returned no content'), null, ['LLM_BAD_RESPONSE']);
raw = raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/, '$1');
let inv;
try { inv = JSON.parse(raw); } catch (e) { return finish(blank('model did not return valid JSON'), null, ['LLM_BAD_RESPONSE']); }
if (!inv || typeof inv !== 'object' || Array.isArray(inv)) return finish(blank('model returned JSON that is not an object'), null, ['LLM_BAD_RESPONSE']);

// ---- schema check (mirrors data/schema.json) ----
const isIsoDate = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]; // rejects 2026-02-31
};
// each problem says what is wrong: missing, or the offending value and why it is not acceptable
const bad = [];
const show = (v) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s === undefined ? '' : s.length > 40 ? s.slice(0, 40) + '...' : s; };
const absent = (x) => x === undefined || x === null || String(x).trim() === '';
const str = (k) => { if (absent(inv[k])) bad.push(`${k} is missing`); else inv[k] = cap(inv[k]); };
const money = (obj, k, label) => {
  const x = obj[k];
  const n = typeof x === 'number' ? x : (typeof x === 'string' && /^-?\d+(\.\d+)?$/.test(x.trim()) ? Number(x) : NaN);
  if (Number.isFinite(n)) obj[k] = n;
  else bad.push(absent(x) ? `${label} is missing` : `${label} "${show(x)}" is not a number`);
};
// Vendor is a company name: keep only the first line (real or a literal "\n" the model wrote out), and drop stray
// leading/trailing symbols such as the "{" a model sometimes leaves behind. Done before the checks so the grounding check sees the clean name.
if (typeof inv.vendor === 'string') {
  inv.vendor = inv.vendor.split(/\r?\n|\\n/)[0].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}.)]+$/gu, '').trim();
}
str('vendor'); str('invoice_number'); str('currency');
if (inv.currency && !/^[A-Za-z]{3}$/.test(inv.currency)) bad.push(`currency "${show(inv.currency)}" is not a 3-letter code`);
if (!isIsoDate(inv.invoice_date)) bad.push(absent(inv.invoice_date) ? 'invoice_date is missing' : `invoice_date "${show(inv.invoice_date)}" is not a valid YYYY-MM-DD date`);
money(inv, 'subtotal', 'subtotal'); money(inv, 'tax', 'tax'); money(inv, 'total', 'total');
if (!Array.isArray(inv.line_items)) bad.push('line_items is missing');
else if (inv.line_items.length > 500) bad.push(`line_items has ${inv.line_items.length} entries (limit 500)`);
else inv.line_items.forEach((li, i) => {
  if (!li || typeof li !== 'object') { bad.push(`line_items[${i}] is not an object`); return; }
  if (li.description === undefined || li.description === null) bad.push(`line_items[${i}].description is missing`);
  ['quantity', 'unit_price', 'line_total'].forEach((k) => money(li, k, `line_items[${i}].${k}`));
});
if (bad.length) return finish(blank('extraction incomplete or invalid: ' + [...new Set(bad)].slice(0, 8).join('; ') + (new Set(bad).size > 8 ? ` (+${new Set(bad).size - 8} more)` : '')), null, ['EXTRACTION_INVALID']);

// only whitelisted, validated fields leave this node (extra keys from the model are dropped)
const invoice = {
  vendor: inv.vendor, invoice_number: inv.invoice_number, invoice_date: inv.invoice_date,
  currency: inv.currency.toUpperCase(),
  line_items: inv.line_items.map((li) => ({
    description: cap(li.description, 300), quantity: li.quantity, unit_price: li.unit_price, line_total: li.line_total,
  })),
  subtotal: r2(inv.subtotal), tax: r2(inv.tax), total: r2(inv.total),
};

// ---- arithmetic (template rule) ----
const problems = [];
const codes = [];
if (!invoice.line_items.length) {
  problems.push('no line items extracted'); codes.push('NO_LINE_ITEMS');
} else {
  const sum = r2(invoice.line_items.reduce((a, li) => a + li.line_total, 0));
  if (Math.abs(sum - invoice.subtotal) > TOL) {
    problems.push(`line items sum to ${sum.toFixed(2)} but printed subtotal is ${invoice.subtotal.toFixed(2)}`);
    codes.push('SUBTOTAL_MISMATCH');
  }
}
const expected = r2(invoice.subtotal + invoice.tax);
if (Math.abs(expected - invoice.total) > TOL) {
  problems.push(`subtotal + tax = ${expected.toFixed(2)} but printed total is ${invoice.total.toFixed(2)}`);
  codes.push('TOTAL_MISMATCH');
}

// ---- grounding: when we have the document's own text, every key value must appear in it ----
// Catches values the model invented or misread. Skipped for scans/images (no text to compare with).
if (sourceText) {
  const flat = sourceText.toLowerCase().replace(/\s+/g, ' ');
  const squash = flat.replace(/ /g, '');
  // every number printed in the document, reduced to its digits ("1.399,80" and "1,399.80" both -> "139980")
  const printed = new Set();
  for (const tok of sourceText.match(/\d[\d.,]*/g) || []) {
    const t = tok.replace(/[.,]+$/, '');
    const d = t.replace(/\D/g, '');
    printed.add(d);
    if (!/[.,]\d{2}$/.test(t)) printed.add(d + '00'); // "168" printed without decimals == 168.00
  }
  const has = (n) => printed.has(Math.abs(n).toFixed(2).replace('.', ''));

  // every number printed in the document as an actual VALUE, under both readings of a separator
  // ("8,40" -> 8.4, "1.378,31" -> 1378.31, "1.399" -> 1399 and 1.399). Used for quantities and unit prices.
  const key = (x) => Math.round(Math.abs(x) * 10000) / 10000;
  const values = new Set();
  for (const tok of sourceText.match(/\d[\d.,]*/g) || []) {
    const t = tok.replace(/[.,]+$/, '');
    values.add(key(Number(t.replace(/\D/g, ''))));
    const m = /^(.*)[.,](\d{1,3})$/.exec(t);
    if (m) values.add(key(Number(m[1].replace(/\D/g, '') + '.' + m[2])));
  }
  const hasValue = (n) => values.has(key(n));

  // date: the ISO date must be printed in some common form (12 November 2026, 28.10.2026, 11/12/2026, 2026-11-12 ...).
  // Numeric day/month order cannot be told apart, so either order is accepted for dates like 05.11.2026.
  const dateGrounded = (iso) => {
    const [y, mo, d] = iso.split('-').map(Number);
    if (flat.includes(iso)) return true;
    const yy = String(y).slice(2);
    for (const m of flat.matchAll(/(?<!\d)(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)/g)) {
      const [a, b] = [Number(m[1]), Number(m[2])];
      if (((a === d && b === mo) || (a === mo && b === d)) && (m[3] === String(y) || m[3] === yy)) return true;
    }
    for (const m of flat.matchAll(/(?<!\d)(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?!\d)/g)) {
      if (Number(m[1]) === y && Number(m[2]) === mo && Number(m[3]) === d) return true;
    }
    const MONTHS = [
      ['jan', 'january', 'januar'], ['feb', 'february', 'februar'], ['mar', 'march', 'märz', 'maerz'], ['apr', 'april'],
      ['may', 'mai'], ['jun', 'june', 'juni'], ['jul', 'july', 'juli'], ['aug', 'august'], ['sep', 'sept', 'september'],
      ['oct', 'october', 'okt', 'oktober'], ['nov', 'november'], ['dec', 'december', 'dez', 'dezember'],
    ][mo - 1];
    const name = `(?:${MONTHS.join('|')})`;
    const day = `0?${d}(?:st|nd|rd|th)?`;
    return new RegExp(`(?<!\\d)${day}\\.?\\s+(?:of\\s+)?${name}\\.?,?\\s+${y}(?!\\d)`).test(flat)
      || new RegExp(`${name}\\.?\\s+${day},?\\s+${y}(?!\\d)`).test(flat);
  };

  // currency: the ISO code, or its symbol/name, appears in the document
  const SYMBOLS = {
    USD: ['$', 'dollar'], EUR: ['€', 'euro'], GBP: ['£', 'pound'], JPY: ['¥', 'yen'], CNY: ['¥', 'yuan', 'rmb'], INR: ['₹', 'rupee'],
    CAD: ['$'], AUD: ['$'], NZD: ['$'], MXN: ['$'], SGD: ['$'], HKD: ['$'], CHF: ['fr.'], SEK: ['kr'], NOK: ['kr'], DKK: ['kr'],
  };
  const currencyGrounded = (code) => {
    const c = code.toLowerCase();
    if (new RegExp(`(?<![a-z])${c}(?![a-z])`).test(flat)) return true;
    return (SYMBOLS[code] || []).some((s) => flat.includes(s));
  };

  // description: most of its words must appear in the document (hyphenation and spacing ignored; short words skipped)
  const letters = flat.replace(/[^\p{L}\p{N}]/gu, '');
  const descGrounded = (desc) => {
    const words = String(desc).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);
    if (!words.length) return true;
    return words.filter((w) => letters.includes(w)).length / words.length >= 0.8;
  };

  const missing = [];
  const miss = (label, v) => missing.push(`${label} = ${show(v)}`);
  if (!squash.includes(invoice.invoice_number.toLowerCase().replace(/\s/g, ''))) miss('invoice_number', invoice.invoice_number);
  if (!flat.includes(invoice.vendor.toLowerCase().replace(/\s+/g, ' '))) miss('vendor', invoice.vendor);
  if (!has(invoice.total)) miss('total', invoice.total);
  if (!has(invoice.subtotal)) miss('subtotal', invoice.subtotal);
  if (!has(invoice.tax)) miss('tax', invoice.tax);
  if (!dateGrounded(invoice.invoice_date)) miss('invoice_date', invoice.invoice_date);
  if (!currencyGrounded(invoice.currency)) miss('currency', invoice.currency);
  invoice.line_items.forEach((li, i) => {
    if (!has(li.line_total)) miss(`line_items[${i}].line_total`, li.line_total);
    if (!hasValue(li.quantity)) miss(`line_items[${i}].quantity`, li.quantity);
    if (!hasValue(li.unit_price)) miss(`line_items[${i}].unit_price`, li.unit_price);
    if (!descGrounded(li.description)) miss(`line_items[${i}].description`, li.description);
  });
  if (missing.length) {
    problems.push('the model returned values that are not in the document text (invented or misread): ' + missing.slice(0, 8).join('; ') + (missing.length > 8 ? ` (+${missing.length - 8} more)` : ''));
    codes.push('UNGROUNDED_VALUES');
  }
}

// A scan or photo has no text layer, so the grounding check above could not run. Say so on the row (status is unchanged:
// this is a heads-up for a human, not a failure).
const info = (mode === 'pdf' || mode === 'image') ? ['extracted from a scan or image; not text-verified'] : [];

const row = {
  vendor: invoice.vendor, invoice_number: invoice.invoice_number, invoice_date: invoice.invoice_date,
  currency: invoice.currency, line_item_count: invoice.line_items.length,
  subtotal: invoice.subtotal, tax: invoice.tax, total: invoice.total,
  status: problems.length ? REVIEW : 'OK',
  notes: [...problems, ...info].join('; '), // blank when OK and text-verified
  source_file: v.filename,
};
return finish(row, invoice, codes);
