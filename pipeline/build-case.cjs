'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {validateCase, compareCase} = require('../core.js');

const MAX_MANIFEST = 64 * 1024;
const MAX_RECORDING = 25 * 1024 * 1024;
const supported = new Set(['.mp4', '.mov', '.wav', '.mp3', '.m4a', '.webm', '.ogg', '.flac']);
const normalize = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const runner = path.join(__dirname, 'local_asr.py');

function caseFromRecordings(spec, resolveRecording, transcribe) {
  if (!spec || spec.dataset !== 'synthetic-showcase' || !Array.isArray(spec.recordings)
      || spec.recordings.length < 2 || spec.recordings.length > 10) {
    throw new Error('Use a synthetic-showcase manifest with 2–10 recordings. Do not use agency evidence.');
  }
  const item = {id: spec.id, title: spec.title, kind: 'Synthetic recording demo',
    summary: spec.summary, sources: [], statements: [],
    meta: {collection:'Synthetic showcase only', claims:'Human annotations, not model findings',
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
    const segments = result.segments.map(({text, start, end, cue, words}) =>
      ({text, start, end, cue, ...(words === undefined ? {} : {words}), claims:[]}));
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
    item.sources.push({id, title:row.label, detail:'Synthetic recording. Verify the automatic transcript against playback.'});
    item.statements.push({id, label:row.label, speaker:'Unattributed speaker(s)', type:'Recording · Automatic transcript',
      sourceId:id, processing:result.processing, segments});
  }
  return validateCase(item);
}

function main(argv) {
  const [manifest, ...rest] = argv;
  if (!manifest || (rest.length && (rest.length !== 2 || rest[0] !== '--model'))) {
    throw new Error('Usage: node pipeline/build-case.cjs manifest.json [--model /path/tiny.en.pt] > case.json');
  }
  const stat = fs.statSync(manifest);
  if (!stat.isFile() || stat.size > MAX_MANIFEST) throw new Error('Expected a local JSON manifest no larger than 64 KiB.');
  const base = fs.realpathSync(path.dirname(path.resolve(manifest)));
  const result = caseFromRecordings(JSON.parse(fs.readFileSync(manifest, 'utf8')), file => {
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
  }, filename => {
    const args = [runner, '--input', filename];
    if (rest.length) args.push('--model', path.resolve(rest[1]));
    try {
      return JSON.parse(execFileSync(process.env.TRUSTORY_PYTHON || 'python3', args,
        {encoding:'utf8', timeout:300000, maxBuffer:8 * 1024 * 1024, stdio:['ignore','pipe','pipe']}));
    } catch (error) {
      let safe;
      try { safe = JSON.parse(error.stdout || '').message; } catch {}
      throw new Error(safe || 'Local transcription could not finish. Verify FFmpeg, Python Whisper and the pinned model.');
    }
  });
  const payload = JSON.stringify(result, null, 2) + '\n';
  if (Buffer.byteLength(payload, 'utf8') > 2 * 1024 * 1024) throw new Error('Generated case exceeds 2 MiB. Use shorter recordings.');
  process.stdout.write(payload);
  process.stderr.write('Validated ' + result.statements.length + ' recording-backed statements; ' +
    compareCase(result).length + ' candidate pairs from human annotations.\n');
}

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { process.stderr.write('Case not created: ' + error.message + '\n'); process.exitCode = 1; }
}
module.exports = {caseFromRecordings};
