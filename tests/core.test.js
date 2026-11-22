'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');
const fixtures = require('../data/cases.js');
const copy = () => structuredClone(fixtures[0]);

test('bundled cases validate and produce the authored candidate counts', () => {
  assert.deepEqual(fixtures.map(item => C.compareCase(C.validateCase(item)).length), [1, 0, 1]);
});
test('candidate references carry source, speaker and segment context', () => {
  const item = C.validateCase(copy());
  const [finding] = C.compareCase(item);
  for (const ref of finding.refs) {
    assert.ok(item.sources.some(s => s.id === ref.sourceId));
    assert.equal(item.statements.find(s => s.id === ref.statementId).segments[ref.segmentIndex].text, ref.text);
    assert.ok(ref.speaker && ref.cue);
  }
});
test('comparison does not invent claims from raw statement text', () => {
  const item = copy();
  for (const s of item.statements) for (const seg of s.segments) seg.claims = [];
  assert.deepEqual(C.compareCase(C.validateCase(item)), []);
});
test('matching values ignore case and surrounding whitespace', () => {
  const item = copy();
  item.statements[1].segments[0].claims[0].value = ' 21:00 ';
  assert.deepEqual(C.compareCase(C.validateCase(item)), []);
});
test('unrelated event times and unknown values do not cause conflicts', () => {
  assert.deepEqual(C.compareCase(fixtures[1]), []);
  assert.equal(C.compareCase(fixtures[2]).length, 1);
});
test('validation rejects missing, duplicate and unsafe sources', () => {
  const item = copy();
  item.statements[0].sourceId = 'missing';
  assert.throws(() => C.validateCase(item), /missing source/);
  const duplicate = copy(); duplicate.sources.push(duplicate.sources[0]);
  assert.throws(() => C.validateCase(duplicate), /Duplicate source/);
  const unsafe = copy(); unsafe.sources[0].url = 'javascript:alert(1)';
  assert.throws(() => C.validateCase(unsafe), /HTTPS/);
});
test('validation rejects prototype-property identifiers in case and statement maps', () => {
  for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    const item = copy(); item.id = id;
    assert.throws(() => C.validateCase(item), /reserved/i);
    const statement = copy(); statement.statements[0].id = id;
    assert.throws(() => C.validateCase(statement), /reserved/i);
  }
});
test('validation bounds total annotated claims to avoid quadratic import work', () => {
  const item = copy();
  item.statements = Array.from({length: 10}, (_, n) => ({
    ...item.statements[0], id: `source-${n}`,
    segments: Array.from({length: 20}, () => ({start: 0, cue: '00:00', text: 'Test.', claims: Array.from({length: 30}, (_, i) => ({event: 'event', property: 'state', value: `${n}-${i}`}))}))
  }));
  assert.throws(() => C.validateCase(item), /300.*claims/i);
});
test('invalid segment offsets and duplicate statements are rejected', () => {
  const item = copy(); item.statements[0].segments[0].start = -1;
  assert.throws(() => C.validateCase(item), /offset/);
  const duplicate = copy(); duplicate.statements[1].id = duplicate.statements[0].id;
  assert.throws(() => C.validateCase(duplicate), /Duplicate statement/);
});
test('review imports keep only current decisions and bounded valid notes/history', () => {
  const item = C.validateCase(copy()); const [f] = C.compareCase(item);
  const review = C.validateReview({
    notes: {'witness-a': 'a'.repeat(9000), missing: 'no'},
    decisions: {[f.id]: 'confirmed-difference', missing: 'dismissed'},
    audit: [{at: 'bad', action: 'no'}, {at: '2026-11-22T00:00:00Z', action: 'Imported'}]
  }, item);
  assert.equal(review.notes['witness-a'].length, 8000);
  assert.equal(review.notes.missing, undefined);
  assert.deepEqual(review.decisions, {[f.id]: 'confirmed-difference'});
  assert.equal(review.audit.length, 1);
  assert.deepEqual(C.validateReview(null, item), {notes: {}, rationales: {}, decisions: {}, audit: []});
});
test('review rationale is retained only for existing findings and bounded on import', () => {
  const item = C.validateCase(copy()); const [finding] = C.compareCase(item);
  const result = C.validateReview({rationales: {[finding.id]: 'r'.repeat(9000), obsolete: 'not current'}}, item);
  assert.equal(result.rationales[finding.id].length, 8000);
  assert.equal(result.rationales.obsolete, undefined);
});
test('time formatting preserves source-relative offsets', () => {
  assert.equal(C.formatTime(0), '00:00');
  assert.equal(C.formatTime(123.9), '02:03');
});
test('recording-backed transcript ranges and processing provenance survive validation', () => {
  const item = copy();
  item.statements[0].segments[0].end = 14.5;
  item.statements[0].segments[1].end = 30;
  item.statements[0].processing = {engine: 'openai-whisper', version: '20250625', model: 'tiny.en',
    modelSha256: 'a'.repeat(64), inputSha256: 'b'.repeat(64), audioSha256: 'c'.repeat(64),
    processedAt: '2026-11-22T00:00:00Z', duration: 30, language: 'en', speakerMethod: 'unattributed'};
  const result = C.validateCase(item);
  assert.equal(result.statements[0].segments[0].end, 14.5);
  assert.equal(result.statements[0].processing.inputSha256, 'b'.repeat(64));
});
test('invalid recording-backed ranges or hashes cannot be imported', () => {
  const item = copy(); item.statements[0].segments[0].end = 1;
  assert.throws(() => C.validateCase(item), /range/i);
  const invalid = copy(); invalid.statements[0].processing = {inputSha256: 'bad'};
  assert.throws(() => C.validateCase(invalid), /processing|provenance/i);
});
