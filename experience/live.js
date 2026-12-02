// Live mode: genuine processing through the local TruStory server. Runs only from an explicit click,
// never from scrolling, and each item runs at most once per page session unless the presenter resets.
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function job(kind, input, onStatus, signal) {
  const config = await fetch('/api/aws/config', {cache: 'no-store', signal});
  if (!config.ok) throw new Error('Local server is not exposing AWS processing. Start it with npm start.');
  const {token} = await config.json();
  const created = await fetch(`/api/aws/${kind}`, {method: 'POST', signal, headers: {'Content-Type': 'application/json', 'X-TruStory-Token': token}, body: JSON.stringify(input)});
  const body = await created.json();
  if (!created.ok) throw new Error(body.error || 'Processing could not start.');
  const started = Date.now();
  for (let i = 0; i < 150; i++) {
    await sleep(1500);
    const poll = await fetch(`/api/aws/jobs/${body.id}`, {cache: 'no-store', signal});
    const result = await poll.json();
    if (!poll.ok || result.status === 'failed') throw new Error(result.error || 'Processing failed.');
    if (result.status === 'completed') return {...result.result, elapsedMs: Date.now() - started};
    onStatus?.(`${input.name} · running ${Math.round((Date.now() - started) / 1000)} s`);
  }
  throw new Error(`Job ${body.id} is still running. Check it before retrying so nothing is processed twice.`);
}

export async function awsStatus(signal) {
  const response = await fetch('/api/aws/status', {cache: 'no-store', signal});
  if (!response.ok) throw new Error('Status unavailable');
  return response.json();
}

export async function runLiveExtraction(data, ids, onStatus, signal) {
  const done = [];
  for (const id of ids) {
    if (data.live.has(id)) { done.push(id); continue; }
    const item = data.bundle.items.find(i => i.id === id);
    onStatus(`${item.file} · reading file`);
    const blob = await (await fetch(`/assets/demo/evidence/${encodeURIComponent(item.file)}`, {signal})).blob();
    const base64 = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1]); r.onerror = () => reject(new Error('File read failed')); r.readAsDataURL(blob); });
    onStatus(`${item.file} · submitted`);
    const result = await job('extract', {name: item.file, data: base64, speakerLabels: true, ocr: item.kind.startsWith('Scanned')}, onStatus, signal);
    data.live.set(id, {at: new Date(), elapsedMs: result.elapsedMs, engine: result.engine, segments: result.segments.length, sha256: result.sha256, matches: result.sha256 === item.sha256});
    done.push(id);
  }
  return done;
}
