# Walkthrough narration

Spoken or on-screen text for `out/walkthrough-captions.mp4`, in order. Times are seconds from the start of the video.

## title (0:00)

- 0:00 Invoice PDF to Excel: one n8n workflow.

## brief (0:03)

- 0:03 The brief: take a supplier invoice by webhook, extract the fields with an LLM, and add one row to an Excel file.
- 0:07 Swap the model in one place, flag problems as Needs review, and keep the keys out of the export.

## overview (0:12)

- 0:12 Twenty nodes in three stages. The amber lines send a bad invoice straight to a Needs review row.

## tour (0:18)

- 0:18 This is the real workflow, running in n8n.
- 0:21 Intake checks the file.
- 0:25 Extract reads it with the model.
- 0:28 Write adds the row to the spreadsheet.

## intake (0:32)

- 0:33 The webhook needs an API key, and the key is kept in n8n credentials.
- 0:36 One Config node holds the model, the limits and the timeout.
- 0:40 The file type comes from its bytes, not its name, and size and page caps are checked.
- 0:44 A bad file skips the model and still becomes a Needs review row.

## extract (0:48)

- 0:49 If a PDF has a text layer, only the text goes to the model. It is cheaper and needs no vision.
- 0:53 Scans and images are sent as the PDF or the image itself.
- 0:57 More than ten pages is rejected before any model call.
- 1:01 One call, a strict JSON schema, one try.
- 1:05 Then I check the arithmetic: the lines add up to the subtotal, and subtotal plus tax equals the total.
- 1:09 For text PDFs, every value must also appear in the document, which catches invented or misread numbers.
- 1:13 Failures get a reason code and a short, plain note.

## write (1:18)

- 1:19 Existing rows are read back and the new row is appended.
- 1:22 If the workbook cannot be read, it is never overwritten.
- 1:26 The workbook is rebuilt and written to disk.
- 1:30 The webhook answers with documented JSON: status, notes, the row and how it was extracted.

## config (1:34)

- 1:34 To swap the model, change two fields in the Config node.
- 1:39 The API key sits in an n8n credential, so the exported workflow holds only its name.
- 1:44 The Call LLM node picks that credential by name. Nothing is typed into the node.
- 1:48 Moving to OpenAI means a new base URL, a new model and the OpenAI key.

## results (1:54)

- 1:54 Run one: a clean text invoice. Status OK.
- 2:00 Run two: a German, multi-page invoice with a discount line. Also OK.
- 2:07 Run three: a scan. The totals do not add up, so it is Needs review.
- 2:13 These are the three rows in the Excel file. Needs review rows say why.

## flag (2:20)

- 2:20 Why Cedarfold is flagged: the lines match the subtotal and the tax is right, but the printed total is 3.00 too high.
- 2:26 The model read it correctly. The error is in the invoice.

## runs (2:29)

- 2:29 Every run is logged in n8n. Green means each node succeeded.

## limits (2:36)

- 2:36 Guards: 15 megabytes, ten pages, twenty megapixels, and an API key.
- 2:40 Limits: scans cannot be text-verified, so they carry a note. No local OCR, and one try per invoice.

## ai (2:44)

- 2:44 I built this with Claude Code, which wrote and tested the code against a live n8n.
- 2:48 The extraction runs on an OpenRouter model. The design choices were mine.
