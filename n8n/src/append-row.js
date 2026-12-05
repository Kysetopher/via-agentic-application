// Existing workbook rows (if any) + the new row -> items for "Make xlsx".
// Column order and names are the template's, exactly.
// SAFETY: if the existing workbook could not be read or parsed, we must NOT write, because
// "Make xlsx" would replace the whole file with just the new row (silent data loss).
const COLS = ['vendor', 'invoice_number', 'invoice_date', 'currency', 'line_item_count',
  'subtotal', 'tax', 'total', 'status', 'notes', 'source_file'];

const newRow = $('Build row').first().json.row;
const read = $('Read workbook').first();
const existingFile = !!(read.binary && read.binary.data);
const items = $input.all().map((i) => i.json);

// Parse failure on a file that DOES exist (corrupt/locked) -> abort, keep the file untouched.
const parseError = items.find((j) => j && j.error);
if (existingFile && parseError) {
  return [{ json: { abort: true, code: 'WORKBOOK_READ_FAILED', reason: 'existing workbook could not be parsed; nothing was written' } }];
}

const existing = items.filter((j) => j && !j.error && (j.source_file || j.invoice_number || j.status));
const rows = [...existing, newRow].map((r) =>
  Object.fromEntries(COLS.map((c) => [c, r[c] === undefined || r[c] === null ? '' : r[c]])));
return rows.map((json) => ({ json }));
