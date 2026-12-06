# Invoice PDF -> Excel (n8n)

An n8n workflow that takes a supplier invoice (PDF, PNG or JPEG), extracts the data with an LLM, and appends one row per
invoice to an `.xlsx` file. Anything unreadable or inconsistent becomes a **Needs review** row instead of failing.

## Walkthrough video (2 min 54 s)

[![Watch the walkthrough: invoice to Excel, and what happens when it's wrong](docs/walkthrough-poster.png)](docs/walkthrough.mp4)

Click the picture to play it (GitHub opens a player). It covers the requirements, the workflow, validation, error handling, security and
anti-abuse, the review process, how it was tested, and the model findings.

```
POST /webhook/invoices -> Config -> Validate file -> File OK? --no--------------------------------------+
                                                       | yes                                            |
                                                  PDF? |                                                v
   yes: PDF to binary -> Extract PDF text -> Within page limit? -+-> Build LLM request -> Call LLM -> Build row
   no (image) -------------------------------------------------+   (too long: straight to Build row)  |
                                                                  Read workbook -> Append row -> Safe to write? -> Make xlsx
                                                                  -> Write workbook -> Finalize response -> Respond (JSON)
```

**What the model is sent** (cheapest input that works, reported as `extraction_mode` in the response):

| Input | `extraction_mode` | Sent to the model |
|---|---|---|
| PDF with a text layer | `text` | only the extracted text, lightly cleaned (whitespace collapsed; letterhead/footer lines repeated from an earlier page dropped; lines with amounts always kept); no PDF or vision support needed |
| PDF without text (a scan) | `pdf` | the PDF as a file attachment |
| PNG / JPEG | `image` | the image |

For `text` mode the result is also **checked against the document's own text**. Every value the model returns must be found in it, otherwise the row is
`Needs review` (`UNGROUNDED_VALUES`, with the field names in `notes`):

| Field | Counts as found when |
|---|---|
| `invoice_number`, `vendor` | the text appears in the document |
| `subtotal`, `tax`, `total`, each `line_total` | the number is printed (`1.378,31` and `1,378.31` both match) |
| `quantity`, `unit_price` (each line) | the number is printed as a value (`8,40` matches 8.4) |
| `invoice_date` | the date is printed in any common form: `12 November 2026`, `28.10.2026`, `11/12/2026`, `2026-11-12` (English and German month names). Numeric day/month order is ambiguous, so either order is accepted |
| `currency` | the code or its symbol appears (`USD` or `$`, `EUR` or `€`, ...) |
| each line `description` | at least 80% of its words (3+ letters) appear in the document; hyphenation and spacing are ignored |

That catches invented or misread values. It cannot be done for scans and images, which have no text layer, so only the arithmetic and format
checks apply to them. Those rows get the note `extracted from a scan or image; not text-verified` (status is unchanged: it is a heads-up for a human, and
the response has `"text_verified": false`).

## Setup (about 5 minutes)

1. **Run n8n.** `docker compose up -d`, then open <http://localhost:5678> and create the owner account.
   (No Docker? `npx n8n` works too; see "Running without Docker" below.)
2. **Import the workflow.** Workflows -> Import from file -> `n8n/invoice-extraction.workflow.json`.
3. **Create two credentials** (Credentials -> Create -> *Header Auth*):

   | Suggested name | Header name | Header value | Used by |
   |---|---|---|---|
   | `LLM API key` | `Authorization` | `Bearer <your OpenRouter/OpenAI key>` | *Call LLM* node |
   | `Invoice webhook key` | `X-API-Key` | any long random string you choose | *Invoice webhook* node |

   The names are only labels. If n8n does not pick a credential up on import (or you named it differently, e.g. the default "Header Auth account"), open the node and select it in the *Credential* dropdown, then publish.

   Keys live only in n8n's encrypted credential store. The exported JSON contains credential *names*, never values.
4. **Publish** the workflow (top-right toggle). Wait about 10 seconds for the webhook to register.
5. **Try it:**
   ```powershell
   curl.exe -X POST http://localhost:5678/webhook/invoices -H "X-API-Key: <your webhook key>" -F "file=@samples/invoice-01-clean.pdf"
   ```
   The workbook appears in `./output/invoices.xlsx`.

## Swapping the AI model

Everything is in one place: the **Config** node.

| Field | Meaning | Default |
|---|---|---|
| `llm_base_url` | Any OpenAI-compatible endpoint | `https://openrouter.ai/api/v1` |
| `llm_model` | Model id at that provider | `nvidia/nemotron-3.5-super-vl:free` |
| `llm_timeout_seconds` | How long to wait for the model. One try only, no automatic retry (callers retry on `LLM_RATE_LIMIT`, `LLM_TIMEOUT`, `LLM_UNAVAILABLE`) | `150` |
| `reasoning_effort` | Optional: limit the model's hidden "thinking" to cut latency. `minimal`, `low`, `medium`, `high` or `off`. Blank leaves the model's default. Models that don't support it are rejected by the provider (`LLM_REQUEST_REJECTED`) | blank |
| `pdf_engine` | OpenRouter only: PDF parser (`mistral-ocr`, `pdf-text`, `native`) for scanned PDFs when the model can't read PDFs natively. Leave blank otherwise | blank |
| `text_first` | Read a PDF's text layer and send only the text when it has enough. `false` always sends the PDF itself | `true` |
| `min_text_chars` | How much extracted text counts as "has a text layer" | `200` |
| `max_pdf_mb` | Largest accepted upload | `15` |
| `max_pages` | Longest accepted PDF. Longer ones are rejected before any model call (`FILE_INVALID`) | `10` |
| `max_image_megapixels` | Largest accepted PNG/JPEG, read from the file header (a 12 MP phone photo is fine; 6000x4000 = 24 MP is not) | `20` |

To switch to OpenAI directly: `llm_base_url = https://api.openai.com/v1`, `llm_model = gpt-4o-mini`, and put your OpenAI key in the
LLM credential (the one on the *Call LLM* node). No other node changes.

**The model must support structured outputs** (`response_format: json_schema` with `strict: true`). The workflow always requests it: the field
definitions and descriptions come from `data/schema.json`, converted at build time into the strict form providers require, so the model's reply
is guaranteed to have the right shape. On OpenRouter, filter the model list by the *structured outputs* parameter; the workflow also sets
`provider.require_parameters` so OpenRouter only routes to providers that honour it instead of silently ignoring the schema. A model without
support will be rejected by the provider (you'll see `LLM_REQUEST_REJECTED`). Structured output guarantees shape, not truth: the arithmetic and
grounding checks still run on every reply.

The default is a free model, `nvidia/nemotron-3.5-super-vl:free`, so the workflow runs with no credits. It reads text PDFs well but is less reliable on scans and photos (the vendor can come back messy; a cleanup step trims it). For better accuracy on scans use a stronger paid model such as `google/gemini-3.5-flash`.

Any structured-output text model works for PDFs that have text. Scans, PNGs and JPEGs also need a model that accepts PDFs or images (Gemini and
GPT-4o-class models do through OpenRouter); for a text-only model set `pdf_engine` to OCR scanned PDFs first.

To change what is extracted, edit `data/schema.json` and run `node n8n/build.mjs`, then re-import the workflow. Note that `row` and the Excel
columns are fixed by the template; new fields would appear in `invoice` in the response only.

## Webhook API (usable as an AI-agent tool)

`POST /webhook/invoices` with header `X-API-Key: <key>`. Send **either**:

- multipart form with a PDF, PNG or JPEG in any field (e.g. `file`), **or**
- JSON: `{"filename": "invoice.pdf", "pdf_base64": "<base64 of the file>"}` (the field is named `pdf_base64` but also accepts PNG/JPEG)

The file type is detected from the file's own bytes, not its name.

Response (always HTTP 200 once authenticated; check `status`):

```json
{
  "status": "OK",
  "notes": "",
  "row": {
    "vendor": "Fennwick Office Goods LLC", "invoice_number": "FOG-2026-01482", "invoice_date": "2026-11-12",
    "currency": "USD", "line_item_count": 4, "subtotal": 557.25, "tax": 45.97, "total": 603.22,
    "status": "OK", "notes": "", "source_file": "invoice-01-clean.pdf"
  },
  "reason_codes": [],
  "extraction_mode": "text",
  "text_verified": true,
  "saved_to_workbook": true,
  "invoice": { "vendor": "...", "line_items": [ { "description": "...", "quantity": 4, "unit_price": 28.5, "line_total": 114 } ], "...": "..." }
}
```

A wrong or missing key returns 403. `invoice` is `null` when nothing could be extracted. `reason_codes` lets an agent branch without parsing `notes`:
`FILE_INVALID`, `LLM_AUTH`, `LLM_QUOTA`, `LLM_NOT_FOUND`, `LLM_REQUEST_REJECTED`, `LLM_RATE_LIMIT`, `LLM_UNAVAILABLE`, `LLM_TIMEOUT`, `LLM_UNREACHABLE`,
`LLM_ERROR`, `LLM_BAD_RESPONSE`, `LLM_REFUSED`, `LLM_TRUNCATED`, `EXTRACTION_INVALID`, `NO_LINE_ITEMS`, `SUBTOTAL_MISMATCH`, `TOTAL_MISMATCH`, `UNGROUNDED_VALUES`,
`WORKBOOK_READ_FAILED`, `WORKBOOK_WRITE_FAILED`.
If the invoice could not be saved, `saved_to_workbook` is `false` and `status` is `Needs review` even when the extraction itself was fine.

## Security notes

- **Keys:** only in n8n's encrypted credential store. The exported workflow has credential names, never values. Rotate the LLM key if it was ever pasted anywhere.
- **Webhook auth:** every call needs the `X-API-Key` header (wrong or missing key gets 403). Use a long random value. If you expose the webhook
  beyond localhost, put it behind HTTPS (reverse proxy or tunnel) and set a spending cap on the LLM account, because each accepted upload costs money.
- **Your invoices leave your machine.** The PDF is sent to the configured LLM provider (and whichever model host that provider routes to). Check
  that provider's data-retention policy before using real invoices.
- **Errors are generic on purpose.** Callers and the workbook get a category and a hint (for example "LLM authentication failed"), never the provider's
  raw error text, which can carry request ids or partial keys. Full detail stays in the n8n execution log.
- **Untrusted documents.** The prompt tells the model to ignore instructions inside the PDF, and the reply is strictly validated: only the schema's
  fields are kept, dates must be real dates, money must be numbers. Extra keys from the model are dropped. Text cells are stored as strings, so a
  vendor like `=HYPERLINK(...)` is not executed as a formula in Excel (verified), but treat the workbook as untrusted input if you export it to CSV.
- **No silent data loss.** If an existing workbook cannot be parsed, nothing is written and the response says so (`saved_to_workbook: false`).
- **Retention:** n8n execution history stores each uploaded PDF. The compose file prunes it after 72 hours.

## What counts as "Needs review"

Per the template rule, `status` is `OK` only if the line items sum to the printed subtotal **and** subtotal + tax equals the printed total
(1-cent tolerance). Printed figures are never "fixed"; the discrepancy is written to `notes`. Also flagged, with the reason in `notes`:
no file / not a PDF, PNG or JPEG / empty / over 15 MB, the LLM call failing or timing out (not retried automatically), a refused or cut-off reply, a reply that is not valid JSON (rare with structured output), and missing or
invalid fields. A workbook that could not be read or written is reported via `saved_to_workbook: false` and the reason codes above.

Sample result: `invoice-03-scan.pdf` prints a total of 579.61, but its subtotal 533.90 + tax 42.71 = 576.61, so it is flagged.

## Excel output

Columns match `data/output-template.xlsx` exactly: `vendor, invoice_number, invoice_date, currency, line_item_count, subtotal, tax, total,
status, notes, source_file`. The *Invoices* sheet is created on the first run and each invoice appends a row. The path is `xlsx_path` in Config.

## Abuse limits

Every accepted upload can cost money, so the workflow bounds what a caller can send: a webhook key is required, files over `max_pdf_mb` are rejected,
PDFs over `max_pages` are rejected (counted from the file, then again from the parsed document), images over `max_image_megapixels` are rejected,
only the first 40,000 characters of a text layer are sent, and each upload costs at most one model call (no retries). Rejected files return
`FILE_INVALID` and never reach the model. There is no per-minute rate limit in n8n itself: put a reverse proxy in front if the webhook is exposed,
and set a spending cap on the LLM account.

**OCR for scans.** Scans and photos go to a vision-capable model. Cheaper text-only OCR is possible (`pdf_engine = mistral-ocr` for scanned PDFs, or a
separate OCR container called from an HTTP Request node), but local OCR is not built in: n8n has no OCR node, its Execute Command node is disabled by
default, and the stock Docker image has no Tesseract. It is left out to keep setup to `docker compose up`.

## Known limits

- One workbook writer at a time: two simultaneous uploads can race on the read-modify-write. Fine for demos; use a queue or a database for volume.
- The workbook is rebuilt on each write, so the template's *Instructions* sheet and formatting are not carried over (data and headers are).
- n8n restricts file nodes to `~/.n8n-files`; that is why the default path is `/home/node/.n8n-files/invoices.xlsx`.
- Extraction quality depends on the model. Verify a new model on the three samples before trusting it.
- Files over 15 MB are rejected (`max_pdf_mb` in Config). Very large multi-page invoices may exceed a model's context.
- PDF text extraction can flatten table columns. The grounding check and the arithmetic check catch wrong reads, but a `Needs review` on a text PDF
  can mean "layout confused the text model": set `text_first` to `false` to send the PDF itself instead.
- The grounding check is lenient on purpose (a shortened description or a day/month swap on an ambiguous numeric date can pass), and it only runs on PDFs with a text layer.
- Amounts are expected in plain numbers; ambiguous number formats rely on the model following the prompt.

## Running without Docker

```powershell
npx n8n
```
Then follow steps 2 to 5. Set `xlsx_path` in Config to a path inside `~/.n8n-files` (for example `C:/Users/<you>/.n8n-files/invoices.xlsx`).

## Repo layout

- `n8n/invoice-extraction.workflow.json`: the exported workflow (import this).
- `n8n/src/*.js` and `n8n/build.mjs`: readable Code-node sources and the script that assembles the JSON (`node n8n/build.mjs`).
- `samples/`, `data/`: the three sample PDFs, the schema and the Excel template supplied with the task.

## How AI tools were used

Claude Code helped design the flow, write the Code-node logic and README, and test the workflow against a local n8n using a mock
OpenAI-compatible endpoint. Extraction itself is done by the LLM configured in the Config node.
