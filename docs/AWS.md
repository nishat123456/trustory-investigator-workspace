# AWS processing

The local server runs AWS CLI calls using the Hub SSO profile. Credentials stay in the AWS CLI cache. Browser actions explicitly start extraction or comparison.

## Start

1. Install Node 20+, AWS CLI v2, Python 3, FFmpeg and Poppler (`pdftotext`). No npm runtime dependencies are needed.
2. Renew the existing Hub session with `aws sso login --profile trustory`.
3. Run `npm run aws:setup` once. This configures the dedicated `trustory-processing-833068513438-us-east-1` bucket with public access blocked, AES256 encryption and one-day expiration for `jobs/` objects. AWS performs expiration asynchronously. It does not alter shared IAM roles or unrelated buckets.
4. Run `npm start`. Select **AWS processing** in the header.
5. Choose 2–10 public/synthetic sources or include a typed statement. Select **Extract selected sources**, review the imported text and then **Compare current case with Bedrock**.

Environment overrides are `TRUSTORY_AWS_PROFILE`, `TRUSTORY_AWS_ACCOUNT`, `TRUSTORY_AWS_BUCKET`, `TRUSTORY_BEDROCK_MODEL` and `PORT`. Defaults target account `833068513438`, region `us-east-1` and Bedrock inference profile `us.amazon.nova-lite-v1:0`. Select another approved Converse-compatible model with the model variable when needed.

## Input routes

- MP4, WAV, MP3, M4A, AMR, FLAC, OGG and WebM go to S3 and Amazon Transcribe. MOV audio is converted to mono WAV with FFmpeg first. Transcription uses English and optionally requests anonymous speaker labels. Word timestamps and speaker changes are grouped into review segments.
- Typed notes and TXT are read directly. DOCX paragraphs are read with Python's ZIP/XML libraries. PDF text is extracted locally by page using Poppler. These document routes do not require Bedrock Data Automation.
- PNG/JPEG use Textract synchronous detection. Scanned PDF/TIFF use asynchronous Textract, including all result pages. Select **Read PDF as a scan** for a mixed scanned/selectable document. A PDF with no selectable text falls back to Textract. Confidence below 90% is retained as a review flag.
- Bedrock compares the extracted source text and returns agreements and conflict candidates. The server rejects the whole result if any citation refers to a missing statement/segment, has an absent or empty quotation, or compares a statement with itself. The client repeats source validation on import. Model reasoning still requires human review. Conflicts enter the differences queue. Agreements remain available in the processing results, Sources & audit and exported case metadata.

## Limits and failure handling

Each file is limited to 25 MiB. Cases allow 2–10 statements and 200 sections per statement. Comparison input is capped at 60,000 serialized source characters and model output at 4,096 tokens. One job runs per server process. Transcribe/Textract polling stops after approximately 12 minutes plus request time. Model and service calls incur AWS charges. These limits bound request size and concurrency, not the account's total bill.

A server restart loses in-memory job results. Check the AWS job before retrying an interrupted request. Failed or timed-out service jobs may leave input objects and outputs until bucket expiration. Temporary local processing files are removed after the job finishes. Metadata-only job events are appended to `.processing/audit.jsonl`, which is excluded from Git. This editable local file supports troubleshooting and is not a certified forensic audit. Export case text/reviews before clearing browser storage. The current local browser history is not a certified chain-of-custody record.

Required role permissions include STS identity, S3 PutObject/GetObject on the processing bucket, Transcribe Start/GetTranscriptionJob, Textract DetectDocumentText/StartDocumentTextDetection/GetDocumentTextDetection, and Bedrock InvokeModel for the configured inference profile and its destination models. Setup additionally needs the corresponding bucket creation/configuration actions. Permissions and model availability must be checked with the Hub; the app does not grant them or subscribe to Marketplace products.

## Verification

The request endpoints require the exact local Origin and a process-local request token. Host validation, loopback binding and the static-file allowlist remain active. Job status and processing responses are never cached by the browser service worker.

December 2 implementation checks passed 33 unit/HTTP tests and a browser extraction/import run with two synthetic TXT sources. Live tests successfully created the private processing bucket, transcribed an eight-second public MP4 directly with Amazon Transcribe (timestamps and anonymous speaker label returned), and read a synthetic PNG statement with Textract. Bedrock Converse was denied by StorefrontModelBoundary. Read-only inspection found DenyAllBedrockModels applies to all resources. A Hub-approved model permission change is required before any live comparison can run. No IAM policy was modified.

AWS references:

- https://docs.aws.amazon.com/transcribe/latest/dg/how-input.html
- https://docs.aws.amazon.com/textract/latest/dg/API_DetectDocumentText.html
- https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html

## December 2 update: Bedrock comparison runs

After the Nova Lite Storefront request, a Bedrock Converse call succeeded. `pipeline/capture-replay.cjs` processed a ten-item synthetic case: five Transcribe jobs, two Textract documents and three local extractions, then one Nova Lite comparison (1,027 input and 3,741 output tokens). The comparison returned 30 pairs. 19 duplicates collapsed, 1 was rejected because its quotation was not in the cited segment, and 10 remained as verified candidates. Verification is now applied per finding: an unverifiable citation is excluded and listed under `rejected` instead of discarding the whole response. Transcribe word confidence is kept on each word (`words[].probability`). A capture with `us.anthropic.claude-haiku-4-5-20251001-v1:0` was denied by the account policy.

Current list price for Transcribe batch in us-east-1 is $0.0001 per second ($0.006 per minute, AWS Price List API, publication 2026-11-21), not the $0.024 per minute used in earlier cost notes.

