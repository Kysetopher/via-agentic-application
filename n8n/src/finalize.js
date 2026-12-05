// Builds the final API response. If the invoice was not saved, say so: never report a clean
// "OK" for a row that is not in the workbook. Errors here are generic (no file paths or stack text).
const base = $('Build row').first().json.response;
const inp = $input.first().json;

let saved = true;
let why = '';
let code = '';
if (inp && inp.abort) {
  saved = false; code = inp.code; why = inp.reason;
} else if (inp && inp.error) {
  saved = false; code = 'WORKBOOK_WRITE_FAILED'; why = 'could not write the Excel file (see the n8n execution log)';
}

const out = { ...base, saved_to_workbook: saved };
if (!saved) {
  out.status = 'Needs review';
  out.notes = [base.notes, `NOT saved to workbook: ${why}`].filter(Boolean).join('; ');
  out.reason_codes = [...base.reason_codes, code];
}
return [{ json: out }];
