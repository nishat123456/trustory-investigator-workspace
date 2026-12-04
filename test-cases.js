(() => {
  'use strict';
  if (new URLSearchParams(location.search).get('workspace') !== 'tests') return;
  const C = window.TruStory;
  const pending = new Map();
  async function attach(id) {
    const item = C.state().cases.find(c => c.id === id);
    if (!item?.meta.testCase || pending.has(id)) return pending.get(id);
    if (!/^c(?:0[1-9]|10)-[a-z]+$/.test(id)) throw new Error('Unknown test recording folder.');
    const task = (async () => {
      for (const asset of item.meta.testAssets || []) {
        if (!asset.audio || C.media(id, asset.statementId)) continue;
        if (!/^S[1-5]\.(wav|mp3|m4a)$/.test(asset.file)) throw new Error('Unknown test recording.');
        const response = await fetch(`/assets/test-cases/${id}/${asset.file}`);
        if (!response.ok) throw new Error('Test recording unavailable: ' + asset.file);
        const bytes = await response.arrayBuffer();
        const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
        const current = C.state().cases.find(c => c.id === id);
        const statement = current?.statements.find(s => s.id === asset.statementId);
        const expected = statement?.processing?.inputSha256 || current?.meta.extractions?.find(e => e.sourceId === statement?.sourceId)?.sha256;
        if (!statement || hash !== asset.sha256 || hash !== expected) throw new Error('Test audio does not match the current transcript source.');
        const type = {wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4'}[asset.file.split('.').pop()];
        C.attachProcessedMedia(id, asset.statementId, new File([bytes], asset.file, {type}), hash);
      }
    })();
    pending.set(id, task);
    try { await task; } finally { pending.delete(id); }
  }
  document.addEventListener('trustory:case-selected', e => attach(e.detail.id).catch(error => C.notify(error.message)));
  attach(C.state().activeId).catch(error => C.notify(error.message));
})();
