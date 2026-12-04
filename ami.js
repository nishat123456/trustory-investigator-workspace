(() => {
  'use strict';
  const C = window.TruStory;
  if (new URLSearchParams(location.search).get('workspace') === 'tests') return;
  const pending = new Map();
  async function checkedFile(entry) {
    if (!/^(?:(ihm|sdm)-EN2002[abc]\.wav|EN2002a-human-video\.mp4|ES200[2-8]a-(060|180)\.wav)$/.test(entry.file)) throw new Error('Unknown AMI recording.');
    const response = await fetch('/assets/ami/' + entry.file);
    if (!response.ok) throw new Error('AMI recording unavailable: ' + entry.file);
    const bytes = await response.arrayBuffer();
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (hash !== entry.sha256) throw new Error('AMI recording hash does not match its transcript.');
    return new File([bytes], entry.file, {type:entry.file.endsWith('.mp4')?'video/mp4':'audio/wav'});
  }
  async function attach(caseId) {
    const item = C.state().cases.find(c => c.id === caseId);
    if (!item?.meta.amiSample || pending.has(caseId)) return pending.get(caseId);
    const task = (async () => {
      for (const entry of item.meta.amiMedia) {
        if (C.media(caseId, entry.statementId)) continue;
        const file = await checkedFile(entry);
        const current = C.state().cases.find(c => c.id === caseId);
        const statement = current?.statements.find(s => s.id === entry.statementId);
        const expected = statement?.processing?.inputSha256 || current?.meta.extractions?.find(e => e.sourceId === statement?.sourceId)?.sha256;
        if (!statement || expected !== entry.sha256) throw new Error('AMI transcript provenance does not match the recording.');
        C.attachProcessedMedia(caseId, entry.statementId, file, entry.sha256);
      }
    })();
    pending.set(caseId, task);
    try { await task; } finally { pending.delete(caseId); }
  }
  C.prepareAmiTranscription = async caseId => {
    try {
      const original = C.state().cases.find(c => c.id === caseId);
      if (!original?.meta.amiSample) throw new Error('Select an AMI example first.');
      if (new URLSearchParams(location.search).get('workspace') === 'ami-tests') {
        location.assign('/index.html?workspace=ami-live&sample='+encodeURIComponent(caseId)+'&run='+crypto.randomUUID());
        return;
      }
      if (C.state().cases.length >= 10) throw new Error('Case library is full. Open the ten-AMI workspace and prepare a fresh transcription there.');
      const files = await Promise.all(original.meta.amiMedia.map(checkedFile));
      if (C.state().activeId !== caseId || C.state().cases.find(c => c.id === caseId) !== original) throw new Error('AMI preparation stopped because the active case changed.');
      const id = 'ami-live-' + crypto.randomUUID();
      C.importCloudCase({id, title: original.title + ' — fresh transcription', kind: 'AMI transcription test', summary: 'Public human speech. Select Process in Evidence to submit a new paid Amazon Transcribe job. Human references are kept separately.', sources: [], statements: [], meta: {draft: true}}, 'Fresh AMI transcription prepared; no AWS job submitted');
      await C.registerFiles(id, files);
      C.navigate('evidence');
      C.notify('AMI audio is ready. Select Process to start a fresh paid transcription.');
    } catch (error) { C.notify(error.message); }
  };
  document.addEventListener('trustory:case-selected', event => attach(event.detail.id).catch(error => C.notify(error.message)));
  (async () => {
    const workspace = new URLSearchParams(location.search).get('workspace');
    if (workspace === 'ami-live') {
      const sourceId = new URLSearchParams(location.search).get('sample');
      const sample = window.TRUSTORY_AMI_TEN_CASES.find(c => c.id === sourceId);
      const run = new URLSearchParams(location.search).get('run');
      const target = C.getCurrentCase();
      if (!sample || !/^[0-9a-f-]{36}$/.test(run || '') || target.meta.amiFreshSource !== sample.id || target.id !== 'ami-live-'+run) throw new Error('Invalid fresh AMI link. Open the ten-AMI workspace and select Prepare fresh transcription.');
      const files = await Promise.all(sample.meta.amiMedia.map(checkedFile));
      if (C.getCurrentCase() !== target) return;
      await C.registerFiles(target.id, files);
      if (C.state().activeId === target.id) C.navigate('evidence');
      C.notify('Original human recordings are ready. Select Process to submit a new AWS job.');
      return;
    }
    if (workspace === 'ami-tests') {
      await attach(C.state().activeId);
      document.dispatchEvent(new CustomEvent('trustory:ami-ready'));
      return;
    }
    const response = await fetch('/assets/ami/manifest.json');
    if (!response.ok) throw new Error('AMI example library unavailable.');
    const manifest = await response.json();
    for (const file of manifest.cases) {
      if (!/^ami-EN2002[abc]\.json$/.test(file)) throw new Error('Unknown AMI example.');
      const id = file.replace('.json', '');
      const previous = C.state().cases.find(c => c.id === id);
      if (previous && (id !== 'ami-EN2002a' || previous.meta.sampleVersion >= 2 || !previous.meta.amiSample)) continue;
      if (!previous && C.state().cases.length >= 10) { C.notify('AMI examples could not all load: case library is full. Export and remove a case to make room.'); break; }
      const response = await fetch('/assets/ami/' + file);
      if (!response.ok) throw new Error('AMI example unavailable: ' + id);
      let incoming = await response.json();
      if (previous) {
        const fresh = incoming;
        const latest = C.state().cases.find(c => c.id === id);
        if (!latest) continue;
        incoming = structuredClone(latest);
        const video = fresh.statements.find(s => s.id === 'ami-human-video');
        if (!incoming.statements.some(s => s.id === video.id)) {
          if (incoming.meta.awsComparison) incoming.meta.previousComparison = {sourceIds:incoming.statements.map(s=>s.id),result:incoming.meta.awsComparison,review:structuredClone(C.state().reviews[id] || {})};
          delete incoming.meta.awsComparison;
          incoming.statements.unshift(video);
        }
        if (!incoming.sources.some(s => s.id === video.sourceId)) incoming.sources.push(fresh.sources.find(s => s.id === video.sourceId));
        incoming.meta.amiMedia = [...fresh.meta.amiMedia.filter(a => a.statementId === video.id), ...(incoming.meta.amiMedia || []).filter(a => a.statementId !== video.id)];
        incoming.meta.extractions = [...(incoming.meta.extractions || []).filter(e => e.sourceId !== video.sourceId),fresh.meta.extractions.find(e => e.sourceId === video.sourceId)];
        incoming.meta.sampleVersion = 2;
      }
      C.importCloudCase(incoming, 'Public AMI human recording loaded; audio uses captured AWS text, video uses corpus human reference', {activate: false,updateExisting:!!previous});
    }
    const requested = new URLSearchParams(location.search).get('case');
    if (/^ami-EN2002[abc]$/.test(requested || '')) { C.selectCase(requested); C.navigate('interviews'); }
    await attach(C.state().activeId);
    document.dispatchEvent(new CustomEvent('trustory:ami-ready'));
  })().catch(error => C.notify('AMI examples: ' + error.message));
})();
