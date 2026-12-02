'use strict';
// Processes the ten synthetic evidence items with the real TruStory AWS path
// (S3 + Amazon Transcribe, Amazon Textract, local DOCX/PDF/TXT extraction, Bedrock comparison)
// and saves the genuine responses as a replay bundle for the presentation.
//
// Usage: aws sso login --profile trustory && node pipeline/capture-replay.cjs [evidence-dir] [output.json]
// Charges apply (a few cents for the synthetic set). Never run this on agency evidence.
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const Core = require('../core');
const processing = require('../aws-processing');

const root = path.join(__dirname, '..');
const evidenceDir = path.resolve(process.argv[2] || path.join(root, 'assets/demo/evidence'));
const output = path.resolve(process.argv[3] || path.join(root, 'assets/demo/replay.json'));
const media = new Set(['mp4', 'wav', 'mp3', 'm4a', 'flac', 'ogg', 'webm', 'mov']);

function duration(file) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {encoding: 'utf8'}).trim());
}

async function main() {
  const manifest = JSON.parse(await fs.readFile(path.join(evidenceDir, 'manifest.json'), 'utf8'));
  if (manifest.dataset !== 'synthetic-showcase') throw new Error('Replay capture is limited to the synthetic showcase dataset.');
  // Extraction results are cached by input hash so re-running the comparison does not repeat paid jobs.
  const cacheFile = path.join(root, '.processing', 'capture-extractions.json');
  let cache = {};
  try { cache = JSON.parse(await fs.readFile(cacheFile, 'utf8')); } catch {}
  const items = [], sources = [], statements = [];
  for (const row of manifest.items) {
    const file = path.join(evidenceDir, row.file);
    const bytes = await fs.readFile(file);
    const extension = path.extname(row.file).slice(1).toLowerCase();
    const scan = row.kind.startsWith('Scanned');
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    let result, elapsedMs, capturedAt;
    process.stderr.write(`${row.id} ${row.file} … `);
    if (cache[hash]) {
      ({result, elapsedMs, capturedAt} = cache[hash]);
      process.stderr.write(`cached ${result.engine}\n`);
    } else {
      const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'trustory-capture-'));
      const started = Date.now();
      try {
        result = await processing.extractInput({name: row.file, data: bytes.toString('base64'), speakerLabels: true, ocr: scan}, directory, `capture-${crypto.randomUUID()}`);
      } finally { await fs.rm(directory, {recursive: true, force: true}); }
      elapsedMs = Date.now() - started; capturedAt = new Date().toISOString();
      cache[hash] = {result, elapsedMs, capturedAt};
      await fs.mkdir(path.dirname(cacheFile), {recursive: true, mode: 0o700});
      await fs.writeFile(cacheFile, JSON.stringify(cache), {mode: 0o600});
      process.stderr.write(`${result.engine} ${elapsedMs} ms\n`);
    }
    const sourceId = row.id;
    const statement = {id: row.id, label: row.label, speaker: 'Unattributed; verify against source', type: row.kind, sourceId, segments: result.segments};
    if (result.engine === 'amazon-transcribe') {
      statement.processing = {engine: 'amazon-transcribe', model: 'standard', language: 'en-US', region: 'us-east-1', speakerMethod: 'anonymous-speaker-labels',
        duration: Number(duration(file).toFixed(3)), processedAt: capturedAt, inputSha256: result.sha256, jobId: result.jobId};
    }
    sources.push({id: sourceId, title: row.label, detail: `${row.kind}. Synthetic evidence. Extracted with ${result.engine}; SHA-256 ${result.sha256}. Human review required.`, url: ''});
    statements.push(statement);
    items.push({id: row.id, file: row.file, label: row.label, kind: row.kind, bytes: bytes.length, sha256: result.sha256, engine: result.engine, serviceJobId: result.jobId || null, elapsedMs, capturedAt,
      ...(media.has(extension) ? {duration: Number(duration(file).toFixed(3))} : {})});
  }
  const draft = {id: 'north-entrance-ten', title: manifest.title, kind: 'Synthetic ten-source demonstration',
    summary: 'Ten fictional sources describe one evening delivery at a warehouse north entrance. Comparison candidates come from Amazon Bedrock with source-verified quotations and require human review.',
    sources, statements, meta: {collection: 'Synthetic showcase only', notice: manifest.notice}};
  Core.validateCase(draft);
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'trustory-capture-'));
  process.stderr.write('Bedrock comparison … ');
  const compareStarted = Date.now();
  let comparison;
  try { comparison = await processing.compare(draft, directory); }
  finally { await fs.rm(directory, {recursive: true, force: true}); }
  const compareMs = Date.now() - compareStarted;
  process.stderr.write(`${comparison.findings.length} verified, ${(comparison.rejected || []).length} rejected, ${compareMs} ms\n`);
  const item = Core.validateCase({...draft, meta: {...draft.meta, awsComparison: comparison}});
  const bundle = {
    schemaVersion: 1,
    kind: 'trustory-replay',
    capturedAt: new Date().toISOString(),
    notice: 'Genuine responses captured from the TruStory processing path on synthetic evidence. Replaying this bundle does not contact AWS.',
    redaction: 'No credentials, account identifiers, bucket names or presigned URLs are stored. Service job IDs and input hashes are retained for provenance.',
    services: {transcription: 'Amazon Transcribe (batch, en-US, speaker labels on)', ocr: 'Amazon Textract DetectDocumentText / StartDocumentTextDetection', documents: 'Local DOCX (ZIP/XML) and PDF (pdftotext) extraction', comparison: `Amazon Bedrock Converse, ${comparison.model}`},
    items,
    comparison: {model: comparison.model, processedAt: comparison.processedAt, usage: comparison.usage || null, elapsedMs: compareMs, agreements: comparison.findings.filter(f => f.relation === 'agreement').length, conflicts: comparison.findings.filter(f => f.relation === 'conflict').length, rejected: comparison.rejected || [], returned: comparison.returned, duplicatesRemoved: comparison.duplicatesRemoved},
    case: item
  };
  await fs.mkdir(path.dirname(output), {recursive: true});
  await fs.writeFile(output, JSON.stringify(bundle, null, 2) + '\n');
  process.stderr.write(`Saved ${output}\n`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
