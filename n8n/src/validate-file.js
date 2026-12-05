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

// Cost guards (read from the file itself, no extra libraries):
//  - image: pixel size from the PNG/JPEG header; a huge image is what makes a vision call expensive
//  - PDF: page-object count. This is a first, cheap check; "Within page limit?" re-checks with the real page count after parsing,
//    which also covers PDFs whose page objects are compressed and invisible to this scan.
const MAX_PAGES = Number(cfg.max_pages);
const MAX_MEGAPIXELS = Number(cfg.max_image_megapixels);
const imageSize = (b, mime) => {
  try {
    if (mime === 'image/png') return b.length >= 24 ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; // [width, height]
      i += 2 + b.readUInt16BE(i + 2);
    }
  } catch (e) { /* fall through */ }
  return null;
};
const countPages = (b) => (b.toString('latin1').match(/\/Type\s*\/Page(?![A-Za-z])/g) || []).length;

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
    else {
      [kind, mime] = t;
      if (kind === 'image') {
        const dim = imageSize(buf, mime);
        if (!dim || !dim[0] || !dim[1]) fileError = 'could not read the image size (corrupt image?)';
        else if ((dim[0] * dim[1]) / 1e6 > MAX_MEGAPIXELS) fileError = `image too large (${dim[0]}x${dim[1]} px; limit ${MAX_MEGAPIXELS} megapixels)`;
      } else if (countPages(buf) > MAX_PAGES) {
        fileError = `PDF has too many pages (limit ${MAX_PAGES})`;
      }
    }
  }
}

return [{ json: { filename, fileError, kind, mime, fileBase64: fileError ? '' : buf.toString('base64') } }];
