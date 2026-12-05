// Accept a PDF, PNG or JPEG from either a multipart upload (any field name) or JSON {filename, pdf_base64}.
// Never throws: a bad/unreadable file becomes fileError, which the flow turns into "Needs review".
const cfg = $('Config').first().json;
const item = $input.first();
const MAX_BYTES = Number(cfg.max_pdf_mb) * 1024 * 1024;

// Type comes from the file's own bytes, never from the filename or the client's content-type.
const sniff = (b) => {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return ['image', 'image/png'];
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['image', 'image/jpeg'];
  if (b.subarray(0, 1024).indexOf('%PDF-') !== -1) return ['pdf', 'application/pdf'];
  return null;
};

let filename = 'invoice.pdf';
let buf = null;
let fileError = '';

try {
  const body = item.json.body || {};
  const binKeys = Object.keys(item.binary || {});
  if (binKeys.length) {
    filename = item.binary[binKeys[0]].fileName || filename;
    buf = await this.helpers.getBinaryDataBuffer(0, binKeys[0]);
  } else if (typeof body.pdf_base64 === 'string' && body.pdf_base64) {
    filename = String(body.filename || filename);
    // reject oversize before decoding (base64 is ~4/3 the size of the bytes)
    if (body.pdf_base64.length * 0.75 > MAX_BYTES) fileError = `file larger than ${cfg.max_pdf_mb} MB`;
    else buf = Buffer.from(body.pdf_base64, 'base64');
  } else {
    fileError = 'no file received (send multipart field "file" or JSON {filename, pdf_base64})';
  }
} catch (e) {
  fileError = 'could not read upload: ' + e.message;
}

// basename only, control characters stripped: this string ends up in Excel and in the response
filename = filename.split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 200) || 'invoice.pdf';

let kind = '';
let mime = '';
if (!fileError) {
  if (!buf || !buf.length) fileError = 'empty file';
  else if (buf.length > MAX_BYTES) fileError = `file larger than ${cfg.max_pdf_mb} MB`;
  else {
    const t = sniff(buf);
    if (!t) fileError = 'not a PDF, PNG or JPEG file';
    else [kind, mime] = t;
  }
}

return [{ json: { filename, fileError, kind, mime, fileBase64: fileError ? '' : buf.toString('base64') } }];
