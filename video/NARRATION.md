# Narration script

Total length 2:54. Read each line when its time arrives; times are minutes:seconds from the start. The captions version shows the same text. Pace is about 2 words a second or slower.

## Title

**0:00**  Invoice to Excel: what happens when it's wrong.

## Minimum requirements

**0:04**  The minimum requirements are all met.
**0:07**  A webhook takes an invoice, a model reads it, a row lands in Excel.
**0:14**  Swap the model in one place, keys stay out of the export.

## The workflow

**0:20**  The workflow, running in n8n.
**0:23**  Twenty nodes, three stages.

## Stage 1: Intake

**0:28**  Intake: a file check before any model call.

## Stage 2: Extract

**0:34**  Extract: text PDFs send only text; scans send the file.

## Stage 3: Write

**0:41**  Write: add the row, and save only if it's safe.

## Validation

**0:47**  First, the math: lines, tax and total must agree.
**0:54**  For text PDFs, every value must also appear in the document.
**1:00**  Dates and amounts must be well-formed.

## Error handling

**1:06**  Whatever goes wrong, the invoice still gets a row.
**1:12**  Errors become generic notes, so nothing sensitive leaks.
**1:18**  Timeouts say to retry, and the workbook is never overwritten.

## Security and anti-abuse

**1:24**  The webhook needs an API key; the model key stays in n8n.
**1:30**  Size, page and image caps reject costly files early.
**1:35**  Filenames are cleaned, and only known fields are kept.

## The review process

**1:41**  Every invoice ends as OK, or as Needs review.
**1:46**  Nothing is dropped. Nothing fails silently.

## Review in practice: Cedarfold

**1:50**  The Cedarfold scan's total is three dollars too high.
**1:55**  The model read it correctly, so the row is flagged.

## The honest gap: scans

**2:02**  Scans can't be checked against text, so they're labeled not text-verified.

## Results

**2:09**  Three samples: two OK, one flagged.

## How it was tested

**2:14**  Testing used a fake model server to force failures.
**2:18**  Plus junk files, oversized images, and long PDFs.
**2:23**  And the real samples, checked by hand.

## Models: findings and recommendation

**2:27**  The free Nemotron model got all three samples right.
**2:31**  But it was slow, and needed a vendor-name cleanup.
**2:36**  Paid models couldn't be tested; there were no credits.
**2:40**  I'd recommend a small paid vision model.

## How AI tools were used

**2:44**  Claude Code wrote and tested the code with me.
**2:49**  The extraction runs on OpenRouter; the design choices were mine.
