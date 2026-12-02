// Demonstration data contract shared by Live, Replay and Offline modes.
// Every mode presents the same validated case shape (core.js validateCase). Replay/Offline read the
// captured bundle; Live may add genuine results for individual items, labelled with their own time.

const Core = window.TruStory;
const json = async url => {
  const response = await fetch(url, {cache: 'no-cache'});
  if (!response.ok) throw new Error(`${url} unavailable (${response.status})`);
  return response.json();
};

export async function loadData() {
  const [bundle, waves, benchmarks] = await Promise.all([
    json('/assets/demo/replay.json'),
    json('/assets/demo/waveforms.json').catch(() => ({items: {}})),
    json('/experience/benchmarks.json')
  ]);
  if (bundle.kind !== 'trustory-replay' || bundle.schemaVersion !== 1) throw new Error('Unsupported replay bundle.');
  const item = Core.validateCase(bundle.case);
  const findings = Core.compareCase(item);
  const statement = id => item.statements.find(s => s.id === id);
  return {
    bundle, item, findings, statement, benchmarks,
    waves: waves.items || {},
    rejected: bundle.comparison.rejected || [],
    capturedAt: new Date(bundle.capturedAt),
    live: new Map()
  };
}

export const fmtTime = date => date.toLocaleString('en-US', {month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'});
export const shortHash = hash => hash ? `${hash.slice(0, 10)}…${hash.slice(-4)}` : '—';
export const route = engine => ({
  'amazon-transcribe': 'S3 → Transcribe',
  'amazon-textract': 'S3 → Textract',
  'direct-text': 'Local text',
  'direct-docx': 'Local DOCX',
  'direct-pdf': 'Local PDF text'
}[engine] || engine);

// Times stated in the text itself ("7:40", "8:10 pm", "about 8"). A transparent pattern match used to place
// sources on the evening's axis. It is not model output and not an inference about what happened.
export function statedTimes(text) {
  const out = [];
  for (const m of text.matchAll(/\b(\d{1,2}):(\d{2})\b/g)) out.push(Number(m[1]) + Number(m[2]) / 60);
  for (const m of text.matchAll(/\babout (\d{1,2})\b(?!:)/gi)) out.push(Number(m[1]));
  return out.filter(h => h >= 7.25 && h <= 9);
}
