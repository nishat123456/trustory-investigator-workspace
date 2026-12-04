'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {validateCase, compareCase} = require('../core.js');

const MAX_MANIFEST = 64 * 1024;
const MAX_RECORDING = 25 * 1024 * 1024;
const supported = new Set(['.mp4', '.mov', '.wav', '.mp3', '.m4a', '.webm', '.ogg', '.flac']);
const normalize = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const {createProcessor} = require('../aws-processing');

function caseFromRecordings(spec, resolveRecording, transcribe) {
  if (!spec || spec.dataset !== 'synthetic-showcase' || !Array.isArray(spec.recordings)
      || spec.recordings.length < 2 || spec.recordings.length > 10) {
    throw new Error('Use a synthetic-showcase manifest with 2–10 recordings. Do not use agency evidence.');
  }
  const item = {id: spec.id, title: spec.title, kind: 'Synthetic recording demo',
    summary: spec.summary, sources: [], statements: [],
    meta: {collection:'Synthetic showcase only', claims:'Human annotations, not model findings', sourceFiles:[],
      speakerAttribution:'Unattributed; a recording label does not establish identity'}};
  const pending = spec.recordings.map((row, index) => {
    const id = 'recording-' + (index + 1);
    if (!row || typeof row.label !== 'string' || !row.label.trim() || row.label.length > 150
        || !Array.isArray(row.annotations || []) || (row.annotations || []).length > 30) {
      throw new Error('Each recording needs a short label and at most 30 annotations.');
    }
    return {row, id, filename:resolveRecording(row.file)};
  });
  for (const {row, id, filename} of pending) {
    const result = transcribe(filename);
    if (!result || result.schemaVersion !== 1 || !result.processing || !Array.isArray(result.segments)) {
      throw new Error('No usable transcript was returned for ' + id + '.');
    }
    const segments = result.segments.map(({text, start, end, cue, words, speaker}) =>
      ({text, start, end, cue, ...(speaker ? {speaker} : {}), ...(words === undefined ? {} : {words}), claims:[]}));
    for (const annotation of row.annotations || []) {
      if (!annotation || typeof annotation.quote !== 'string' || !normalize(annotation.quote)) {
        throw new Error('Each human annotation needs a source quote.');
      }
      const needle = ' ' + normalize(annotation.quote) + ' ';
      const matches = segments.filter(s => (' ' + normalize(s.text) + ' ').includes(needle));
      if (matches.length !== 1) {
        throw new Error(id + ': annotation quote must match exactly one transcript segment. Review the ASR output first.');
      }
      matches[0].claims.push({event:annotation.event, property:annotation.property, value:annotation.value});
    }
    item.meta.sourceFiles.push({statementId:id,file:path.basename(filename)});
    item.sources.push({id, title:row.label, detail:`Synthetic recording transcribed by ${result.processing.engine}. Verify the automatic transcript against playback.`});
    item.statements.push({id, label:row.label, speaker:'Unattributed speaker(s)', type:'Recording · Automatic transcript',
      sourceId:id, processing:result.processing, segments});
  }
  return validateCase(item);
}

async function main(argv) {
  const [manifest, ...rest] = argv;
  if (!manifest || rest.length) {
    throw new Error('Usage: node pipeline/build-case.cjs manifest.json > case.json (Amazon Transcribe via Hub SSO)');
  }
  const stat = fs.statSync(manifest);
  if (!stat.isFile() || stat.size > MAX_MANIFEST) throw new Error('Expected a local JSON manifest no larger than 64 KiB.');
  const base = fs.realpathSync(path.dirname(path.resolve(manifest)));
  const spec = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  const resolveRecording = file => {
    if (typeof file !== 'string' || path.isAbsolute(file) || !supported.has(path.extname(file).toLowerCase())) {
      throw new Error('Recording must be a supported local media path relative to the manifest.');
    }
    const resolved = fs.realpathSync(path.resolve(base, file));
    const relative = path.relative(base, resolved);
    if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
      throw new Error('Recording must stay inside the manifest directory.');
    }
    const f = fs.statSync(resolved);
    if (!f.isFile() || f.size < 1 || f.size > MAX_RECORDING) throw new Error('Recording must be a nonempty file no larger than 25 MiB.');
    return resolved;
  };
  // Validate source paths and durations before starting paid jobs.
  if (!spec || spec.dataset !== 'synthetic-showcase' || !Array.isArray(spec.recordings) || spec.recordings.length < 2 || spec.recordings.length > 10) throw new Error('Use a synthetic-showcase manifest with 2–10 recordings.');
  const recordings = spec.recordings.map(row => {
    const filename = resolveRecording(row.file);
    const duration = Number(execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',filename], {encoding:'utf8',timeout:15000}));
    if (!Number.isFinite(duration) || duration <= 0 || duration > 300) throw new Error('Demo recordings must be at most five minutes.');
    return {filename,duration};
  });
  const processor = createProcessor();
  const transcripts = new Map();
  for (const {filename,duration} of recordings) {
    process.stderr.write(`Transcribing ${path.basename(filename)} in Amazon Transcribe...\n`);
    const {id} = processor.start('extract', {name:path.basename(filename), data:fs.readFileSync(filename).toString('base64'), speakerLabels:true});
    let job = processor.get(id);
    while (job.status === 'running') {
      await new Promise(resolve => setTimeout(resolve,1500));
      job = processor.get(id);
    }
    if (job.status !== 'completed') throw new Error(job.error);
    const result = job.result;
    transcripts.set(filename,{schemaVersion:1,segments:result.segments,processing:{engine:'amazon-transcribe',model:'standard',region:'us-east-1',language:'en-US',speakerMethod:'anonymous-speaker-labels',duration,processedAt:job.finishedAt,inputSha256:result.sha256,jobId:result.jobId}});
  }
  const result = caseFromRecordings(spec,resolveRecording,filename => transcripts.get(filename));
  const payload = JSON.stringify(result, null, 2) + '\n';
  if (Buffer.byteLength(payload, 'utf8') > 2 * 1024 * 1024) throw new Error('Generated case exceeds 2 MiB. Use shorter recordings.');
  process.stdout.write(payload);
  process.stderr.write('Validated ' + result.statements.length + ' recording-backed statements; ' +
    compareCase(result).length + ' candidate pairs from human annotations.\n');
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => { process.stderr.write('Case not created: ' + error.message + '\n'); process.exitCode = 1; });
}
module.exports = {caseFromRecordings};
