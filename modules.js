(() => {
  'use strict';
  // Module workspaces. All state comes from the live app state (app.js, window.TruStory.state) and every
  // change goes through the same validated, audited write path as the casework view.
  const C = window.TruStory;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  const icons = () => window.lucide?.createIcons();
  const labels = {'unreviewed': 'Not reviewed', 'needs-context': 'Needs context', 'confirmed-difference': 'Difference confirmed', 'dismissed': 'Dismissed'};
  const decisionHelp = {
    'unreviewed': 'No reviewer decision recorded yet.',
    'needs-context': 'The accounts differ, but more information is needed before deciding what it means.',
    'confirmed-difference': 'The reviewer confirms the sources describe this differently. This is not a finding about truthfulness.',
    'dismissed': 'Not a meaningful difference on review, for example compatible wording.'
  };
  const moduleParts = ['.case-heading', '.case-metrics', '.workspace-tabs', '.tab-panel', '.review-footer', '.workspace-disclosure'];
  const bundled = window.TRUSTORY_CASES.map(C.validateCase);
  const W=window.TruStoryWorkflow;
  const views=['command','cases','overview','evidence','interviews','analysis','reviews','reports','audit','admin'];
  const viewNames={command:'Home',cases:'All Cases',overview:'Case Overview',evidence:'Evidence',interviews:'Statements & Interviews',analysis:'Analysis',comparison:'Statement Comparison',timeline:'Timeline',relationships:'Relationships',coverage:'Source Coverage',reviews:'Review Findings',reports:'Reports',audit:'Audit & Integrity',admin:'Administration'};
  let moduleCaseId = C.state().activeId || 'riverside-incident';
  let activeModule='command';
  let analysisView='comparison',returnContext=null;
  const positions=new Map();let renderedKey=null;
  const navigationKey=C.storageKey+'-navigation';
  let suppressCaseSelection = false;
  let searchResults = [];
  const ui = {processingOptions:{},filters:{},finding: {}, statement: {}, evidence: null, caseRow: null, entity: null, audit: null, threshold: Number(localStorage.getItem('trustory-confidence-threshold')) || .9};

  /* ---------- State helpers ---------- */
  const readState = () => C.state();
  const current = (state = readState()) => state.cases.find(item => item.id === moduleCaseId) || state.cases[0];
  const meta = item => item?.meta || {};
  C.getCloudCase = () => current();
  const findings = item => item ? C.compareCase(item) : [];
  const review = (state, id) => state.reviews[id] || {decisions: {}, rationales: {}, notes: {}, audit: []};
  const statusFor = (state, item, finding) => review(state, item.id).decisions?.[finding.id] || 'unreviewed';
  const fid = index => `F-${String(index + 1).padStart(3, '0')}`;
  const caseCode = (state, item) => `TS-${String(state.cases.indexOf(item) + 1).padStart(3, '0')}`;
  const isHash = value => /^[a-f0-9]{64}$/.test(String(value || ''));
  const shortHash = value => isHash(value) ? `${value.slice(0, 12)}…${value.slice(-4)}` : '';
  const bytes = n => !n ? '—' : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
  const when = iso => { if (!iso) return '—'; const d = new Date(iso); return Number.isFinite(d.getTime()) ? d.toLocaleString([], {year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit'}) : '—'; };
  const lastActivity = (state, item) => (review(state, item.id).audit || []).map(a => a.at).sort().at(-1) || meta(item).updatedAt || null;
  const exportsFor = (state, item) => (review(state, item.id).audit || []).filter(a => /bundle exported/i.test(a.action));
  const provenanceOf = item => item.meta?.awsComparison ? 'Amazon Bedrock suggestions · quotations verified against the source' : 'Human-annotated claims · exact value comparison';
  function setCase(id) {
    if (!readState().cases.some(item => item.id === id)) return;
    moduleCaseId = id;
    const picker = $('moduleCasePicker'); if (picker) picker.value = id;
    updateHeaderCase();
  }
  function updateHeaderCase() {
    const state = readState(), item = activeModule === 'casework' ? state.cases.find(c => c.id === state.activeId) : current(state);
    if ($('headerCase')) $('headerCase').textContent = item ? `${caseCode(state, item)} · ${item.title}` : '—';
    if ($('contextCasePicker')) {const picker=$('contextCasePicker');picker.innerHTML=state.cases.map(c=>`<option value="${esc(c.id)}" ${c.id===moduleCaseId?'selected':''}>${esc(caseCode(state,c))} · ${esc(c.title)}</option>`).join('');}
    if($('headerStage')) $('headerStage').textContent=({evidence:'Evidence / Processing',interviews:'Evidence inspection',analysis:'Analysis',comparison:'Analysis',timeline:'Analysis',relationships:'Analysis',coverage:'Analysis',reviews:'Review',reports:'Reporting'})[activeModule]||'';
    if ($('workspaceName')) $('workspaceName').textContent = viewNames[activeModule] || 'Investigator workspace';
  }

  /* ---------- Components ---------- */
  function caseSelect() {
    const state = readState();
    return `<label class="p-case-select"><span>Case</span><select id="moduleCasePicker" aria-label="Choose active case">${state.cases.map(item => `<option value="${esc(item.id)}" ${item.id === moduleCaseId ? 'selected' : ''}>${esc(caseCode(state, item))} · ${esc(item.title)}</option>`).join('')}</select></label>`;
  }
  function head(title, context, actions = '', withCase = true) {
    return `<header class="p-head"><div class="p-head-text"><h2>${esc(title)}</h2><p>${context}</p></div><div class="p-head-actions">${withCase ? caseSelect() : ''}${actions}</div></header>`;
  }
  const btn = (label, action, {variant = 'secondary', ic = '', attrs = ''} = {}) => `<button type="button" class="p-btn p-btn-${variant}" data-module-action="${action}" ${attrs}>${ic ? icon(ic) : ''}<span>${label}</span></button>`;
  const status = s => `<span class="p-status finding-status" data-status="${s}"><span class="p-status-mark" aria-hidden="true"></span>${labels[s]}</span>`;
  const empty = (title, text) => `<div class="p-empty empty-state"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
  const metaList = rows => `<dl class="p-meta">${rows.filter(Boolean).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const note = (text, tone = '') => `<p class="p-note ${tone}">${icon(tone === 'warn' ? 'triangle-alert' : 'info')}<span>${text}</span></p>`;
  const mark = (text, value) => { const i = text.toLowerCase().indexOf(String(value).toLowerCase()); return i < 0 ? esc(text) : `${esc(text.slice(0, i))}<mark>${esc(text.slice(i, i + value.length))}</mark>${esc(text.slice(i + value.length))}`; };
  function strip(items) { return `<div class="p-strip">${items.map(([k, v, sub]) => `<div><span>${esc(k)}</span><strong>${v}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`).join('')}</div>`; }

  /* ---------- Evidence records (honest origin and integrity) ---------- */
  function evidenceRecords(state, item) {
    const linked = id => item.statements.filter(s => s.sourceId === id).map(s => s.id);
    const fromMeta = (meta(item).evidence || []).map(e => ({...e, origin: 'Synthetic fixture record', statements: e.relatedStatements || linked(e.id), integrity: isHash(e.sha256) ? 'SHA-256 recorded' : 'Placeholder identifier (not a file hash)'}));
    const fromSources = fromMeta.length ? [] : item.sources.map(source => {
      const st = item.statements.find(s => s.sourceId === source.id);
      const p = st?.processing;
      const extraction = (meta(item).extractions || []).find(x => x.sourceId === source.id);
      const sha = p?.inputSha256 || extraction?.sha256 || (source.detail.match(/SHA-256 ([a-f0-9]{64})/) || [])[1] || '';
      return {sourceUrl:source.url,id: source.id, displayName: source.title, filename: source.title, sourceType: st?.type || 'Source record', fileType: p ? 'recording' : 'text', size: 0, sha256: sha,
        origin: p ? 'Recording processed by Amazon Transcribe' : extraction ? `Extracted with ${extraction.engine}` : /amazon-textract|direct-/.test(source.detail) ? source.detail.split('.')[1]?.trim() || 'Extracted source' : 'Supplied source record',
        statements: st ? [st.id] : [], status: 'Registered', processing: p ? `${p.engine} · ${p.language} · job ${p.jobId}` : extraction ? extraction.engine : 'Text supplied with the case', detail: source.detail,
        integrity: isHash(sha) ? 'SHA-256 of the original bytes recorded' : 'No file hash recorded'};
    });
    const local = state.localEvidence.filter(r => r.caseId === item.id).map(r => ({...r, origin: 'Local file registered in this browser', statements: linked(r.id), integrity: isHash(r.sha256) ? 'SHA-256 computed in this browser' : 'Hash unavailable'}));
    return [...fromMeta, ...fromSources.filter(r=>!local.some(l=>l.id===r.id)), ...local];
  }

  /* ---------- 01 Command Center ---------- */
  function renderCommand() {
    const state = readState(), item = current(state);
    const all = state.cases.flatMap(c => findings(c).map((f, i) => ({c, f, i, s: statusFor(state, c, f)})));
    const pending = all.filter(r => r.s === 'unreviewed');
    const exportsTotal = state.cases.reduce((n, c) => n + exportsFor(state, c).length, 0);
    const sources = state.cases.reduce((n, c) => n + evidenceRecords(state, c).length, 0);
    const activity = state.cases.flatMap(c => (review(state, c.id).audit || []).map(a => ({...a, c}))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 8);
    const itemFindings = findings(item), itemReviewed = itemFindings.filter(f => statusFor(state, item, f) !== 'unreviewed').length;
    const needsMedia = item.statements.filter(s => s.processing && !C.media(item.id, s.id)).length;
    const next = [
      itemFindings.length - itemReviewed ? [`${itemFindings.length - itemReviewed} finding${itemFindings.length - itemReviewed === 1 ? '' : 's'} in ${esc(item.title)} awaiting review`, 'open-module', 'comparison'] : null,
      needsMedia ? [`${needsMedia} recorded statement${needsMedia === 1 ? '' : 's'} without attached media for playback`, 'open-module', 'interviews'] : null,
      !exportsFor(state, item).length ? [`No report exported for ${esc(item.title)}`, 'open-module', 'reports'] : null
    ].filter(Boolean);
    $('moduleView').innerHTML = `${head('Home', `Local workspace · ${state.cases.length} cases · ${state.persistenceOkay ? 'saved in this browser' : 'memory only, export before leaving'}${C.isHumanWorkspace ? ' · real human recordings' : C.isDemoWorkspace ? ' · isolated demonstration workspace' : ''}`, btn('Create case', 'create-case', {variant: 'primary', ic: 'plus'}))}
      ${strip([['Cases', state.cases.length], ['Sources registered', sources], ['Findings', all.length], ['Awaiting review', pending.length], ['Reviewed', all.length - pending.length], ['Exports', exportsTotal, 'browser-local']])}
      ${window.TruStoryCharts.render(state.cases,state.reviews,C.compareCase)}
      <div class="p-cols p-cols-main">
        <section class="p-section"><div class="p-section-head"><h3>Awaiting review</h3>${btn('Open Review Findings', 'open-module', {variant: 'quiet', attrs: 'data-module="reviews"'})}</div>
          ${pending.length ? `<table class="p-table"><thead><tr><th scope="col">Finding</th><th scope="col">Case</th><th scope="col">Event · property</th><th scope="col">Status</th></tr></thead><tbody>${pending.slice(0, 8).map(r => `<tr class="p-row-link" tabindex="0" data-module-action="open-lab" data-case="${esc(r.c.id)}" data-index="${r.i}"><td class="mono">${fid(r.i)}</td><td>${esc(r.c.title)}</td><td>${esc(r.f.event)} · ${esc(r.f.property)}</td><td>${status(r.s)}</td></tr>`).join('')}</tbody></table>${pending.length > 8 ? `<p class="p-table-foot">${pending.length - 8} more in Review Findings</p>` : ''}` : empty('Nothing awaiting review', 'Every finding in the local library has a reviewer decision.')}
        </section>
        <aside class="p-section">
          <div class="p-section-head"><h3>${esc(item.title)}</h3><span class="mono p-muted">${esc(caseCode(state, item))}</span></div>
          ${metaList([['Type', esc(item.kind)], ['Statements', item.statements.length], ['Findings reviewed', `${itemReviewed} of ${itemFindings.length}`], ['Comparison basis', esc(provenanceOf(item))], ['Last activity', esc(when(lastActivity(state, item)))]])}
          <h4 class="p-subhead">Next actions</h4>
          ${next.length ? `<ul class="p-actions-list">${next.map(([t, a, m]) => `<li><button type="button" data-module-action="${a}" data-module="${m}">${t}${icon('chevron-right')}</button></li>`).join('')}</ul>` : '<p class="p-muted">No open actions for this case.</p>'}
          <div class="p-inline-actions">${btn('Resume investigation', 'open-case', {variant: 'secondary', ic: 'arrow-up-right'})}</div>
        </aside>
      </div>
      <section class="p-section"><div class="p-section-head"><h3>Recent activity</h3>${btn('Open audit log', 'open-module', {variant: 'quiet', attrs: 'data-module="audit"'})}</div>
        ${activity.length ? `<table class="p-table p-table-compact"><tbody>${activity.map(a => `<tr><td class="mono p-nowrap">${esc(when(a.at))}</td><td>${esc(a.action)}</td><td class="p-muted">${esc(a.c.title)}</td></tr>`).join('')}</tbody></table>` : empty('No activity recorded', 'Review decisions, notes, imports and exports are logged here as they happen.')}
      </section>`;
    const recent=document.createElement('section');recent.className='p-section';
    recent.innerHTML=`<div class="p-section-head"><h3>Recent investigations</h3>${btn('Open existing case','open-module',{attrs:'data-module="cases"'})}</div><div class="p-inline-actions">${[...state.cases].sort((a,b)=>String(lastActivity(state,b)||'').localeCompare(String(lastActivity(state,a)||''))).slice(0,5).map(c=>btn(esc(c.title),'open-case',{attrs:`data-case="${esc(c.id)}"`})).join('')}</div><h4 class="p-subhead">Processing activity</h4><p>${state.localEvidence.filter(e=>e.status==='Processing').length} processing · ${state.localEvidence.filter(e=>e.status==='Failed').length} need retry · ${state.localEvidence.filter(e=>e.status==='Registered').length} registered, not processed</p>`;
    $('moduleView').querySelector('.p-strip').after(recent);

  }

  /* ---------- 02 Cases ---------- */
  function renderCases() {
    const state = readState();
    ui.caseRow ||= moduleCaseId;
    $('moduleView').innerHTML = `${head('All Cases', `${state.cases.length} cases in this browser · public and synthetic material only · up to 10 cases`, `${btn('Import case', 'import-case', {ic: 'folder-input'})}${btn('Create case', 'create-case', {variant: 'primary', ic: 'plus'})}`, false)}
      <p class="p-note"><a href="/index.html?workspace=ami-tests">Open 10 real AMI meeting cases</a> · <a href="/index.html?workspace=human&case=ami-EN2002a">Open the focused video & audio demo</a> · <a href="/index.html">Return to normal investigations</a>. Each workspace saves its own reviews.</p><details class="p-section"><summary>Developer test fixtures</summary><p><a href="/index.html?workspace=tests">Ten older synthetic scenarios</a> — generated voices; use the AMI workspace for the human-recording demonstration.</p></details>
      <div class="p-toolbar"><label class="p-search">${icon('search')}<input id="moduleCaseSearch" type="search" placeholder="Search by ID, title or type" aria-label="Search cases"></label>
        <label class="p-field"><span>Sort</span><select id="caseSort" aria-label="Sort cases"><option value="activity">Last activity</option><option value="title">Title</option><option value="pending">Awaiting review</option></select></label></div>
      <div class="p-split"><div class="p-split-main"><table class="p-table" id="caseTable"><thead><tr><th scope="col">ID</th><th scope="col">Case</th><th scope="col">Type</th><th scope="col" class="num">Sources</th><th scope="col" class="num">Findings</th><th scope="col">Review progress</th><th scope="col">Last activity</th></tr></thead><tbody></tbody></table></div>
      <aside class="p-inspector" id="caseInspector" aria-label="Case details"></aside></div>`;
    const draw = () => {
      const q = $('moduleCaseSearch').value.toLowerCase(), sort = $('caseSort').value;
      const rows = state.cases.filter(c => `${caseCode(state, c)} ${c.id} ${c.title} ${c.kind}`.toLowerCase().includes(q)).map(c => {
        const f = findings(c), done = f.filter(x => statusFor(state, c, x) !== 'unreviewed').length;
        return {c, f: f.length, done, act: lastActivity(state, c)};
      }).sort((a, b) => sort === 'title' ? a.c.title.localeCompare(b.c.title) : sort === 'pending' ? (b.f - b.done) - (a.f - a.done) : String(b.act || '').localeCompare(String(a.act || '')));
      $('caseTable').tBodies[0].innerHTML = rows.map(({c, f, done, act}) => `<tr class="p-row-link ${c.id === ui.caseRow ? 'is-selected' : ''}" tabindex="0" data-module-action="select-case-row" data-case="${esc(c.id)}" aria-selected="${c.id === ui.caseRow}"><td class="mono">${esc(caseCode(state, c))}</td><td><strong>${esc(c.title)}</strong><small class="p-sub">${esc(meta(c).status||'Local investigation')}</small></td><td>${esc(c.kind)}</td><td class="num">${evidenceRecords(state, c).length}</td><td class="num">${f}</td><td><span class="p-progress" role="img" aria-label="${done} of ${f} reviewed"><span data-var-p="${f ? done / f : 0}"></span></span><span class="p-progress-text">${done} / ${f}</span></td><td class="mono p-nowrap">${esc(act ? when(act) : '—')}</td></tr>`).join('') || `<tr><td colspan="7">${empty('No matching cases', 'Try a different search term.')}</td></tr>`;
      const c = state.cases.find(x => x.id === ui.caseRow) || state.cases[0];
      $('caseInspector').innerHTML = `<h3>${esc(c.title)}</h3><p class="p-muted">${esc(c.summary)}</p>${metaList([['Case ID', `<span class="mono">${esc(caseCode(state, c))} · ${esc(c.id)}</span>`], ['Status', esc(meta(c).status || c.kind)], ['Participants', esc((meta(c).participants || []).join(', ') || '—')], ['Created', esc(meta(c).createdAt ? when(meta(c).createdAt) : '—')], ['Comparison basis', esc(provenanceOf(c))]])}<h4 class="p-subhead">Statements</h4><ul class="p-plain">${c.statements.map(s => `<li>${esc(s.label)} <span class="p-muted">· ${esc(s.type)}</span></li>`).join('')}</ul><div class="p-inline-actions">${btn('Open investigation', 'open-module-for-case', {variant: 'primary', attrs: `data-case="${esc(c.id)}" data-module="overview"`})}${btn('Case overview', 'open-case', {attrs: `data-case="${esc(c.id)}"`})}</div>`;
      icons();
    };
    $('moduleCaseSearch').addEventListener('input', draw); $('caseSort').addEventListener('change', draw);
    draw();
  }

  function renderOverview(){
    const state=readState(),item=current(state),local=state.localEvidence.filter(e=>e.caseId===item.id),p=W.progress(item,review(state,item.id),local),records=evidenceRecords(state,item);
    $('moduleView').innerHTML=`${head('Case Overview',esc(item.title),btn(p.next.label,'open-module',{variant:'primary',attrs:`data-module="${p.next.view}"`}))}<section class="p-section"><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p>${metaList([['Case identifier',esc(item.id)],['Status',esc(meta(item).status||'Local investigation')]])}</section>${workflowNav(p)}${strip([['Evidence',records.length],['Statements',item.statements.length],['Potential discrepancies',p.total],['Pending reviews',p.pending],['Need context',p.context],['Report',p.reportReady?'Ready':'Draft']])}${window.TruStoryCharts.render([item],state.reviews,C.compareCase)}<div class="p-cols"><section class="p-section"><h3>Available statements</h3>${item.statements.length?item.statements.map(st=>`<p>${btn(esc(st.label),'open-statement',{variant:'quiet',attrs:`data-statement="${esc(st.id)}"`})}</p>`).join(''):empty('No statements yet','Add evidence, then process it to create transcripts or extracted text.')}<div class="p-inline-actions">${btn('Add evidence','attach',{ic:'plus'})}${btn('Analyze statements','open-module',{attrs:'data-module="analysis"'})}</div></section><section class="p-section"><h3>Recent case activity</h3>${(review(state,item.id).audit||[]).slice(-6).reverse().map(a=>`<p><time class="mono">${esc(when(a.at))}</time> ${esc(a.action)}</p>`).join('')||'<p>No recorded activity.</p>'}<p>${esc(p.stages.reports)}</p>${btn('Prepare report','open-module',{attrs:'data-module="reports"'})}</section></div>`;
  }
  function workflowNav(p){return `<nav class="case-workflow" aria-label="Case workflow">${[['evidence','Evidence',p.stages.evidence],['evidence','Processing',p.stages.processing],['analysis','Analysis',p.stages.analysis],['reviews','Review',p.stages.reviews],['reports','Reporting',p.stages.reports]].map(([view,label,value])=>btn(`${label}<small>${esc(value)}</small>`,'open-module',{variant:'quiet',attrs:`data-module="${view}"`})).join('')}</nav>`;}

  /* ---------- 03 Evidence Library ---------- */
  function renderEvidence() {
    const state = readState(), item = current(state), records = evidenceRecords(state, item);
    if (!records.some(r => r.id === ui.evidence)) ui.evidence = records[0]?.id;
    const options=ui.processingOptions[item.id]||{speakerLabels:true,ocr:false};
    const origins = [...new Set(records.map(r => r.origin))];
    $('moduleView').innerHTML = `${head('Evidence', `${records.length} records · add files locally, then explicitly process the selected evidence`, `${btn('Add evidence', 'attach', {variant:'primary',ic:'plus'})}${btn('Add typed note','typed-note',{ic:'file-text'})}${btn('Process pending evidence','process-evidence',{ic:'play'})}`)}
      <div class="p-toolbar"><label class="p-search">${icon('search')}<input id="evidenceSearch" type="search" placeholder="Search ID, name or type" aria-label="Search evidence"></label>
        <label class="p-field"><span>Origin</span><select id="evidenceFilter" aria-label="Filter by origin"><option value="all">All origins</option>${origins.map(o => `<option>${esc(o)}</option>`).join('')}</select></label></div>
      <section class="sw-ingestion" aria-label="Transcription options"><div><span class="sw-chart-label">01 / VIDEO</span><h3>Video transcription</h3><p>MP4, MOV, WebM<br>Audio track → timed transcript</p></div><div><span class="sw-chart-label">02 / AUDIO</span><h3>Audio transcription</h3><p>WAV, MP3, M4A, FLAC, OGG, AMR<br>Word times and anonymous speaker labels</p></div><div><span class="sw-chart-label">03 / HANDWRITING</span><h3>Handwriting & scans</h3><p>PNG, JPEG, TIFF, scanned PDF<br>Extract text; review unclear lines</p></div></section><p class="p-muted">Add an original recording or photo, then select Process. Handwriting recognition can be imperfect; the bundled handwriting-style examples are rendered fonts.</p><div id="evidenceDrop" class="p-section evidence-drop" tabindex="0" role="button" aria-label="Add evidence by dropping files or choosing files">Drop supported files here or choose Add evidence. Files stay local until you select Process. Reattach original files after a reload to process or preview.</div><details class="p-section"><summary>Advanced processing options and sample recordings</summary><label><input id="evidenceSpeakerLabels" type="checkbox" ${options.speakerLabels?'checked':''}> Label anonymous speakers in recordings</label><label><input id="evidenceForceOcr" type="checkbox" ${options.ocr?'checked':''}> Read PDFs as scans with Textract</label><div class="p-inline-actions">${btn('Load AWS recording demo','load-recording-demo')}</div></details><p id="evidenceProcessingState" role="status"></p><div class="p-split"><div class="p-split-main"><table class="p-table" id="evidenceTable"><thead><tr><th scope="col">ID</th><th scope="col">Name</th><th scope="col">Type</th><th scope="col">Origin</th><th scope="col">Processing status</th><th scope="col" class="num">Size</th></tr></thead><tbody></tbody></table></div>
      <aside class="p-inspector" id="evidenceInspector" aria-label="Evidence details"></aside></div>`;
    const draw = () => {
      const q = $('evidenceSearch').value.toLowerCase(), f = $('evidenceFilter').value;
      const list = records.filter(r => (!q || `${r.id} ${r.displayName} ${r.filename} ${r.sourceType}`.toLowerCase().includes(q)) && (f === 'all' || r.origin === f));
      $('evidenceTable').tBodies[0].innerHTML = list.map(r => `<tr class="p-row-link ${r.id === ui.evidence ? 'is-selected' : ''}" tabindex="0" data-module-action="select-evidence" data-id="${esc(r.id)}" aria-selected="${r.id === ui.evidence}"><td class="mono">${esc(r.id)}</td><td><strong>${esc(r.displayName)}</strong><small class="p-sub">${esc(r.filename)}</small></td><td>${esc(r.sourceType)}</td><td>${esc(r.origin)}</td><td>${esc(r.status||'Text available')}${r.error?`<small class="p-sub">${esc(r.error)}</small>`:''}</td><td class="num mono">${esc(bytes(r.size))}</td></tr>`).join('') || `<tr><td colspan="6">${empty('No matching evidence', 'Change the search or origin filter.')}</td></tr>`;
      const r = records.find(x => x.id === ui.evidence);
      if (!r) { $('evidenceInspector').innerHTML = empty('No evidence selected', 'Select a record to see its metadata.'); return; }
      const st = r.statements.map(id => item.statements.find(s => s.id === id)).filter(Boolean);
      const med = st.map(s => C.media(item.id, s.id)).find(Boolean);
      $('evidenceInspector').innerHTML = `<h3>${esc(r.displayName)}</h3><p class="mono p-muted">${esc(r.id)}</p>
        ${med ? `<div class="p-preview">${med.type.startsWith('video/') ? `<video controls preload="metadata" src="${esc(med.url)}"></video>` : `<audio controls preload="metadata" src="${esc(med.url)}"></audio>`}<p class="p-muted">Session-only playback · ${esc(med.name)}</p></div>` : ''}
        <details><summary>Source metadata and integrity</summary>${metaList([['File', esc(r.filename)], ['Type', esc(r.sourceType)], ['Origin', esc(r.origin)], ['Processing', esc(r.processing || '—')], ['Size', esc(bytes(r.size))], ['Registered', esc(r.uploadedAt ? when(r.uploadedAt) : '—')], ['Integrity', isHash(r.sha256) ? `<span class="mono p-break">${esc(r.sha256)}</span>` : esc(r.integrity)], ['Linked statements', st.length ? st.map(s => esc(s.label)).join('<br>') : '—']])}</details>
        ${note('Browser-local metadata is not a verified chain of custody. Placeholder identifiers in fixture cases are not file hashes.')}
        <div class="p-inline-actions">${btn('Integrity details', 'verify', {ic: 'shield-check'})}${st[0] ? btn(med ? 'Open in Statements & Interviews' : 'Attach recording', med ? 'open-interview' : 'attach-media', {attrs: `data-statement="${esc(st[0].id)}"`}) : ''}</div>`;
      if(r){
        const file=C.evidenceFile(item.id,r.id),controls=document.createElement('div');controls.className='p-inline-actions';
        controls.innerHTML=`${r.sourceUrl?`<a class="p-btn p-btn-quiet" href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">Open original source</a>`:''}${state.localEvidence.some(e=>e.id===r.id&&e.caseId===item.id)?btn(r.status==='Failed'?'Retry processing':'Process this evidence','process-evidence',{attrs:`data-id="${esc(r.id)}"`}):''}${file?btn('Preview original file','preview-evidence',{attrs:`data-id="${esc(r.id)}"`}):btn('Reattach original file','attach',{variant:'quiet'})}`;
        $('evidenceInspector').prepend(controls);
        if(r.error){const error=document.createElement('p');error.className='p-note warn';error.textContent=r.error;$('evidenceInspector').prepend(error);}
      }
      icons();
    };
    ['evidenceSpeakerLabels','evidenceForceOcr'].forEach(id=>$(id).addEventListener('change',()=>{ui.processingOptions[item.id]={speakerLabels:$('evidenceSpeakerLabels').checked,ocr:$('evidenceForceOcr').checked};}));
    const drop=$('evidenceDrop');
    const register=async files=>{try{await C.registerFiles(item.id,[...files]);renderModule('evidence');C.notify('Evidence registered. Select Process to create text or transcripts.');}catch(error){C.notify(error.message);}};
    drop.addEventListener('click',()=>$('evidenceInput').click());drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('evidenceInput').click();}});
    drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('is-selected');});drop.addEventListener('dragleave',()=>drop.classList.remove('is-selected'));drop.addEventListener('drop',e=>{e.preventDefault();register(e.dataTransfer.files);});
    $('evidenceSearch').addEventListener('input', draw); $('evidenceFilter').addEventListener('change', draw);
    draw();
  }

  /* ---------- 04 Statements & Interviews ---------- */
  function renderInterviews() {
    const state = readState(), item = current(state);
    if(!item.statements.length){$('moduleView').innerHTML=`${head('Statements & Interviews',esc(item.title),btn('Add evidence','attach',{variant:'primary'}))}${empty('No extracted statements yet','Add evidence and process it in Evidence.')}${btn('Open Evidence','open-module',{attrs:'data-module="evidence"'})}`;return;}
    const sid = ui.statement[item.id] && item.statements.some(s => s.id === ui.statement[item.id]) ? ui.statement[item.id] : item.statements[0].id;
    ui.statement[item.id] = sid;
    const st = item.statements.find(s => s.id === sid), med = C.media(item.id, sid), hasWords = st.segments.some(g => g.words?.length);
    const p = st.processing, rv = review(state, item.id);
    $('moduleView').innerHTML = `${head('Statements & Interviews', `${item.statements.length} statements · ${esc(item.title)} · speaker labels are not identities`, `${returnContext?.caseId===item.id?btn('Return to '+(returnContext.view==='reviews'?'finding review':'analysis'),'return-finding',{ic:'arrow-left'}):''}${btn('Relevant comparisons','statement-comparisons',{ic:'columns-3',attrs:`data-statement="${esc(sid)}"`})}`)}
      ${item.meta.amiSample ? `<p class="p-note">${/human reference/i.test(st.type)?'AMI human corpus reference · fresh AWS transcription pending':'Captured AWS transcription'} · real human recordings, clip-relative times. Microphone versions are not conflicting accounts.</p><div class="p-inline-actions">${btn('Prepare fresh AMI transcription','prepare-ami')}${(item.meta.amiMedia||[]).map(m=>`<a href="/assets/ami/${esc(m.reference)}" target="_blank" rel="noopener">${esc(m.statementId)} human reference</a>`).join('')}</div>` : ''}
      ${item.meta.testCase ? `<p class="p-note">Synthetic test fixture · captured AWS results · not independently labelled. <a href="/assets/test-cases/${esc(item.id)}/authored-reference.json" target="_blank" rel="noopener">Authored reference facts</a></p><div class="p-inline-actions">${(item.meta.testAssets||[]).map(a=>`<a href="/assets/test-cases/${esc(item.id)}/${esc(a.file)}" download>Download ${esc(a.file)}</a>`).join('')}</div>` : ''}
      <div class="p-iw">
        <nav class="p-iw-sources" aria-label="Statements">${item.statements.map((s, i) => `<button type="button" class="p-source ${s.id === sid ? 'is-selected' : ''}" data-module-action="transcript" data-statement="${esc(s.id)}" aria-current="${s.id === sid}"><span class="p-source-key">${String.fromCharCode(65 + i)}</span><span><strong>${esc(s.label)}</strong><small>${esc(s.type)} · ${s.segments.length} segment${s.segments.length === 1 ? '' : 's'}${C.media(item.id, s.id) ? ' · media attached' : ''}</small></span></button>`).join('')}</nav>
        <section class="p-iw-main" aria-label="Transcript">
          <div class="p-iw-media">${med ? `${med.type.startsWith('video/') ? `<video id="iwPlayer" controls preload="metadata" src="${esc(med.url)}"></video>` : `<audio id="iwPlayer" controls preload="metadata" src="${esc(med.url)}"></audio>`}<p class="p-muted">${esc(med.name)} · ${esc(bytes(med.size))} · ${med.sha256 ? 'SHA-256 matches the transcript source' : 'hash unavailable'} · session only</p>` : p ? `<div class="p-iw-nomedia"><p>Recording not attached. Attach the original file to play it against the transcript; its SHA-256 must match the transcription input.</p>${btn('Attach recording', 'attach-media', {variant: 'primary', ic: 'paperclip', attrs: `data-statement="${esc(sid)}"`})}</div>` : `<div class="p-iw-nomedia"><p>This statement is text supplied with the case. There is no recording to play.</p></div>`}</div>
          <div class="p-toolbar p-toolbar-tight"><label class="p-search">${icon('search')}<input id="segmentSearch" type="search" placeholder="Search this transcript" aria-label="Search transcript"></label>
            ${hasWords ? `<label class="p-field p-threshold"><span>Flag words below <output id="iwThresholdOut">${Math.round(ui.threshold * 100)}%</output></span><input id="iwThreshold" type="range" min="0.5" max="0.99" step="0.01" value="${ui.threshold}" aria-describedby="iwThresholdHelp"></label>` : ''}</div>
          ${hasWords ? `<p class="p-note" id="iwThresholdHelp">${icon('info')}<span>Amazon Transcribe word confidence measures recognition of the word, not the accuracy of the statement. <span id="iwLowCount"></span></span></p>` : ''}
          <ol class="p-transcript" id="iwTranscript">${st.segments.map((g, i) => `<li class="p-seg" id="iwseg-${i}" data-start="${g.start}" data-end="${g.end ?? ''}"><button type="button" class="p-seg-time mono" data-module-action="seek" data-start="${g.start}" title="${p ? 'Play from this point' : 'Source cue'}">${esc(g.cue)}${g.end !== undefined ? `–${C.formatTime(g.end)}` : ''}</button><div class="p-seg-body"><p>${g.words?.length ? g.words.map(w => `<span class="word" data-start="${w.start}" data-end="${w.end}" data-confidence="${w.probability}" title="Recognition confidence ${(w.probability * 100).toFixed(1)}%">${esc(w.text)}</span>`).join(' ') : esc(g.text)}</p><small>${esc(g.speaker || st.speaker)}${g.confidence !== undefined ? ` · OCR line confidence ${(g.confidence * 100).toFixed(1)}%${g.needsReview ? ' · needs review' : ''}` : ''}${g.claims.length ? ` · ${g.claims.length} annotated claim${g.claims.length === 1 ? '' : 's'}` : ''}</small></div></li>`).join('')}</ol>
        </section>
        <aside class="p-inspector" aria-label="Source details">
          <h3>${esc(st.label)}</h3>
          <details><summary>Source metadata and processing details</summary>${metaList([['Type', esc(st.type)], ['Speaker', esc(st.speaker)], ['Source', `<span class="mono">${esc(st.sourceId)}</span>`], p ? ['Engine', esc(`${p.engine} · ${p.model} · ${p.language}`)] : null, p ? ['Job', `<span class="mono p-break">${esc(p.jobId || '—')}</span>`] : null, p ? ['Duration', `<span class="mono">${p.duration.toFixed(2)} s</span>`] : null, p ? ['Speaker method', esc(p.speakerMethod)] : null, p ? ['Input SHA-256', `<span class="mono p-break">${esc(p.inputSha256)}</span>`] : null])}</details>
          <details><summary>Extracted or annotated claims</summary>${st.segments.flatMap(g=>g.claims).map(c=>`<p>${esc(c.event)} / ${esc(c.property)}: ${esc(c.value)}</p>`).join('')||'<p>No structured claims supplied. Bedrock compares the transcript text.</p>'}</details><label class="p-label" for="iwNotes">Reviewer notes</label>
          <textarea id="iwNotes" class="p-textarea" maxlength="8000" rows="6" placeholder="Context for this statement, corrections heard on playback">${esc(rv.notes?.[sid] || '')}</textarea>
          <p class="p-muted p-small">Saved in this browser. Transcript text itself is not edited.</p>
        </aside>
      </div>`;
    const markWords = () => { let low = 0; document.querySelectorAll('#iwTranscript .word').forEach(w => { const f = Number(w.dataset.confidence) < ui.threshold; w.classList.toggle('low-confidence', f); if (f) low++; }); if ($('iwLowCount')) $('iwLowCount').textContent = `${low} word${low === 1 ? '' : 's'} flagged.`; };
    markWords();
    $('iwThreshold')?.addEventListener('input', e => { ui.threshold = Number(e.target.value); $('iwThresholdOut').textContent = `${Math.round(ui.threshold * 100)}%`; try { localStorage.setItem('trustory-confidence-threshold', String(ui.threshold)); } catch {} markWords(); });
    $('segmentSearch').addEventListener('input', e => { const q = e.target.value.toLowerCase(); document.querySelectorAll('.p-seg').forEach(li => { li.hidden = q && !li.textContent.toLowerCase().includes(q); }); });
    const notes = $('iwNotes');
    notes.addEventListener('input', () => C.setNote(item.id, sid, notes.value));
    notes.addEventListener('change', () => C.setNote(item.id, sid, notes.value, true));
    const player = $('iwPlayer');
    if (player) player.addEventListener('timeupdate', () => {
      const t = player.currentTime;
      document.querySelectorAll('.p-seg').forEach(li => li.classList.toggle('is-active', t >= Number(li.dataset.start) && (li.dataset.end === '' || t <= Number(li.dataset.end))));
      document.querySelectorAll('#iwTranscript .word').forEach(w => w.classList.toggle('speaking', t >= Number(w.dataset.start) && t <= Number(w.dataset.end) + .05));
    });
    $('iwTranscript').addEventListener('click', e => { const w = e.target.closest('.word'); if (w && player) { player.currentTime = Number(w.dataset.start); player.play().catch(() => {}); } });
  }

  /* ---------- 05 Statement Comparison ---------- */
  function renderComparison() {
    const state = readState(), item = current(state), list = findings(item);
    let index = Math.min(Math.max(0,ui.finding[item.id] ?? 0), Math.max(0, list.length - 1));
    ui.finding[item.id] = index;
    const filter = ui.filters[item.id] || 'all';
    const counts = Object.fromEntries(Object.keys(labels).map(k => [k, list.filter(f => statusFor(state, item, f) === k).length]));
    if (!list.length) {
      $('moduleView').innerHTML = `${head(activeModule==='reviews'?'Review Findings':'Statement Comparison', `${esc(item.title)} · ${esc(provenanceOf(item))}`)}${empty('No comparison findings', item.meta?.awsComparison ? 'Amazon Bedrock returned no supported comparisons for this case.' : 'No comparison has been run. Process at least two sources, then compare their text.')}${btn('Compare statements with Bedrock','compare-case',{variant:'primary'})}${btn('Inspect statements','open-module',{attrs:'data-module="interviews"'})}`;
      return;
    }
    const f = list[index], s = statusFor(state, item, f), rv = review(state, item.id);
    const statementOf = ref => item.statements.find(x => x.id === ref.statementId);
    const keyOf = ref => String.fromCharCode(65 + item.statements.findIndex(x => x.id === ref.statementId));
    const trail = (rv.audit || []).filter(a => a.action.includes(`${f.event} / ${f.property}`)).slice(-6).reverse();
    const formatAudit = action => action.replace(`: ${f.event} / ${f.property}`, '').replace(/ -> ([a-z-]+)$/, (_, slug) => ` → ${labels[slug] || slug}`);
    const pane = (ref) => {
      const st = statementOf(ref), seg = st.segments[ref.segmentIndex], prev = st.segments[ref.segmentIndex - 1], next = st.segments[ref.segmentIndex + 1];
      const spk = seg.speaker || st.speaker;
      return `<section class="p-cmp-pane" aria-label="${esc(st.label)}"><header><span class="p-source-key">${keyOf(ref)}</span><div><strong>${esc(st.label)}</strong><small>${seg.cue.includes(spk) ? '' : `${esc(spk)} · `}<span class="mono">${esc(seg.cue)}</span> · segment ${ref.segmentIndex + 1} of ${st.segments.length}</small></div></header>
        ${prev ? `<p class="p-context"><span class="mono">${esc(prev.cue)}</span> ${esc(prev.text)}</p>` : ''}
        <blockquote class="p-quote">${mark(seg.text, ref.value)}</blockquote>
        ${next ? `<p class="p-context"><span class="mono">${esc(next.cue)}</span> ${esc(next.text)}</p>` : ''}
        <footer>${btn('Open source', 'open-source', {variant: 'quiet', ic: 'arrow-up-right', attrs: `data-statement="${esc(st.id)}" data-segment="${ref.segmentIndex}"`})}${st.processing ? btn('Play', 'play-ref', {variant: 'quiet', ic: 'play', attrs: `data-statement="${esc(st.id)}" data-segment="${ref.segmentIndex}"`}) : ''}</footer></section>`;
    };
    $('moduleView').innerHTML = `${head(activeModule==='reviews'?'Review Findings':'Statement Comparison', `${esc(item.title)} · ${esc(provenanceOf(item))}`, btn(activeModule==='reviews'?'Prepare report':'Review this finding','open-module',{variant:'primary',attrs:`data-module="${activeModule==='reviews'?'reports':'reviews'}"`}))}
      <div class="p-lab">
        <nav class="p-lab-list" aria-label="Findings">
          <label class="p-field p-field-block"><span>Show</span><select id="labFilter" aria-label="Filter findings"><option value="all">All findings (${list.length})</option><option value="reviewed" ${filter==='reviewed'?'selected':''}>Reviewed</option>${Object.keys(labels).map(k => `<option value="${k}" ${filter === k ? 'selected' : ''}>${labels[k]} (${counts[k]})</option>`).join('')}</select></label>
          <ol>${list.map((x, i) => { const xs = statusFor(state, item, x); const pair = x.refs.map(r => keyOf(r)).join(' ↔ '); return (filter !== 'all' && (filter==='reviewed'?xs==='unreviewed':xs!==filter)) ? '' : `<li><button type="button" class="p-lab-item ${i === index ? 'is-selected' : ''}" data-module-action="lab-select" data-index="${i}" aria-current="${i === index}"><span class="mono">${fid(i)} · ${pair}</span><strong>${esc(x.event)}</strong><small>${esc(x.property)}</small>${status(xs)}</button></li>`; }).join('')}</ol>
        </nav>
        <section class="p-lab-main" aria-label="Finding ${fid(index)}">
          <header class="p-lab-head"><div><p class="mono p-muted">${fid(index)} · ${index + 1} of ${list.length}</p><h3>${esc(f.event)}</h3><p>${esc(f.property)}</p></div><div class="p-lab-nav">${btn('Previous', 'lab-step', {variant: 'quiet', ic: 'chevron-left', attrs: `data-step="-1" ${index === 0 ? 'disabled' : ''}`})}${btn('Next', 'lab-step', {variant: 'quiet', ic: 'chevron-right', attrs: `data-step="1" ${index === list.length - 1 ? 'disabled' : ''}`})}</div></header>
          ${item.meta?.awsComparison ? note('Model-suggested candidate. Both quotations were checked to exist in the cited segments; whether they truly conflict is the reviewer’s decision.') : `<table class="p-table p-diff"><thead><tr><th scope="col">Property</th>${f.refs.map(r => `<th scope="col">${keyOf(r)} · ${esc(statementOf(r).label)}</th>`).join('')}</tr></thead><tbody><tr><td>${esc(f.property)}</td>${f.refs.map(r => `<td><strong>${esc(r.value)}</strong></td>`).join('')}</tr></tbody></table>`}
          <div class="p-cmp">${f.refs.map(pane).join('')}</div>
        </section>
        <aside class="p-inspector p-lab-review" aria-label="Review decision">
          <h3>Review</h3><p class="p-muted p-small">The investigator makes the decision. No credibility or truthfulness is inferred.</p>
          <fieldset class="p-decisions"><legend class="p-label">Decision</legend>${C.decisions.map(d => `<label class="p-decision ${d === s ? 'is-checked' : ''}"><input type="radio" name="labDecision" value="${d}" ${d === s ? 'checked' : ''}><span class="p-status" data-status="${d}"><span class="p-status-mark" aria-hidden="true"></span>${labels[d]}</span><small>${esc(decisionHelp[d])}</small></label>`).join('')}</fieldset>
          <label class="p-label" for="labRationale">Rationale</label>
          <textarea id="labRationale" class="p-textarea" rows="5" maxlength="8000" placeholder="Why this decision, and what should be checked next">${esc(rv.rationales?.[f.id] || '')}</textarea>
          <p class="p-muted p-small" id="labSaved" role="status">${rv.rationales?.[f.id] ? 'Saved in this browser' : ''}</p>
          <h4 class="p-subhead">History for this finding</h4>
          ${trail.length ? `<ol class="p-trail">${trail.map(a => `<li><time class="mono">${esc(when(a.at))}</time><span>${esc(formatAudit(a.action))}</span></li>`).join('')}</ol>` : '<p class="p-muted p-small">No recorded actions yet.</p>'}
        </aside>
      </div>`;
    if(activeModule!=='reviews'){$('moduleView').querySelector('.p-lab-review').innerHTML=`<h3>Human review</h3><p>Inspect the sources, then record a decision and rationale in Review Findings.</p>${btn('Review this finding','open-module',{variant:'primary',attrs:'data-module="reviews"'})}`;}
    else {$('moduleView').querySelector('.p-lab-review').insertAdjacentHTML('beforeend',`<div class="p-inline-actions">${btn('Next pending finding','next-pending')}${btn('Prepare report','open-module',{attrs:'data-module="reports"'})}</div>`);}
    $('labFilter').addEventListener('change', e => { ui.filters[item.id] = e.target.value; renderModule(activeModule); });
    document.querySelectorAll('input[name="labDecision"]').forEach(r => r.addEventListener('change', () => { C.decide(item.id, f.id, r.value); renderModule(activeModule); document.querySelector('input[name="labDecision"]:checked')?.focus(); C.notify(`${fid(index)} marked ${labels[r.value]}.`); }));
    const ta = $('labRationale');
    ta?.addEventListener('input', () => { C.setRationale(item.id, f.id, ta.value); $('labSaved').textContent = 'Saved in this browser'; });
    ta?.addEventListener('change', () => C.setRationale(item.id, f.id, ta.value, true));
  }

  /* ---------- 06 Timeline Analysis ---------- */
  function renderTimeline() {
    const state = readState(), item = current(state), events = meta(item).events || [];
    const clock = t => { const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(t || ''); if (!m) return null; let h = Number(m[1]) % 12; if (/pm/i.test(m[3])) h += 12; return h + Number(m[2]) / 60; };
    const timed = events.filter(e => clock(e.reportedTime) !== null), untimed = events.filter(e => clock(e.reportedTime) === null);
    const lo = Math.min(...timed.map(e => clock(e.reportedTime))) - .25, hi = Math.max(...timed.map(e => clock(e.reportedTime))) + .25;
    const lane = e => item.statements.find(s => s.id === e.statementId)?.label || e.sourceId;
    const lanes = [...new Set(events.map(lane))];
    $('moduleView').innerHTML = `${head('Timeline Analysis', `${events.length} reported events · times as stated by each source · recordings are not synchronized`, btn('Inspect statements','open-module',{ic:'arrow-up-right',attrs:'data-module="interviews"'}))}
      ${events.length ? `${timed.length >= 2 ? `<section class="p-section"><div class="p-section-head"><h3>Stated clock times</h3><span class="p-muted p-small">Only events with an explicit clock time are placed on the axis</span></div>
        <div class="p-chrono" role="img" aria-label="Reported events by stated clock time">${lanes.map(l => `<div class="p-chrono-lane"><span class="p-chrono-label">${esc(l)}</span><div class="p-chrono-track">${timed.filter(e => lane(e) === l).map(e => `<button type="button" class="p-chrono-pt" data-var-x="${((clock(e.reportedTime) - lo) / (hi - lo)) * 100}%" data-module-action="open-event" data-statement="${esc(e.statementId)}" data-segment="${e.segmentIndex ?? 0}" title="${esc(e.reportedTime)} · ${esc(e.description)} (${esc(e.precision)})"><span class="mono">${esc(e.reportedTime)}</span></button>`).join('')}</div></div>`).join('')}</div></section>` : ''}
        <section class="p-section"><div class="p-section-head"><h3>All reported events</h3></div><table class="p-table"><thead><tr><th scope="col">Stated time</th><th scope="col">Precision</th><th scope="col">Event</th><th scope="col">Category</th><th scope="col">Source</th><th scope="col"><span class="sr-only">Open</span></th></tr></thead><tbody>${[...timed.sort((a, b) => clock(a.reportedTime) - clock(b.reportedTime)), ...untimed].map(e => `<tr><td class="mono">${esc(e.reportedTime)}</td><td>${e.precision === 'Unknown' ? '<span class="p-flag">Unknown</span>' : esc(e.precision)}</td><td>${esc(e.description)}</td><td>${esc(e.category)}</td><td>${esc(lane(e))} <span class="mono p-muted">${esc(e.sourceId)}</span></td><td>${btn('Source', 'open-event', {variant: 'quiet', ic: 'arrow-up-right', attrs: `data-statement="${esc(e.statementId)}" data-segment="${e.segmentIndex ?? 0}"`})}</td></tr>`).join('')}</tbody></table>
        ${untimed.length ? note(`${untimed.length} event${untimed.length === 1 ? ' has' : 's have'} no explicit clock time (relative or unknown). They are listed, not placed on the axis.`) : ''}</section>` : empty('No events registered for this case', 'Events are registered from annotated claims. Recording offsets in the Statements & Interviews are relative to each recording and are not a chronology.')}`;
  }

  /* ---------- 07 Relationship Explorer ---------- */
  function renderRelationships() {
    const state = readState(), item = current(state), m = meta(item), list = findings(item);
    const entities = [
      ...(m.participants || []).map(p => ({id: `participant:${p.toLowerCase().replace(/\s+/g, '-')}`, label: p, type: 'Participant'})),
      ...item.statements.map(s => ({id: `statement:${s.id}`, label: s.label, type: 'Statement'})),
      ...evidenceRecords(state, item).map(e => ({id: `source:${e.id}`, label: e.displayName, type: 'Evidence'})),
      ...(m.events || []).map(e => ({id: `event:${e.id}`, label: `${e.description} (${e.reportedTime})`, type: 'Event'})),
      ...list.map((f, i) => ({id: `finding:${i}`, label: `${fid(i)} ${f.event} · ${f.property}`, type: 'Finding'}))
    ];
    const name = id => entities.find(e => e.id === id)?.label || id;
    const annotated = (m.relationships || []).map(([a, b, rel]) => ({a, b, rel, basis: 'Case metadata (manually annotated)'}));
    const derived = list.flatMap((f, i) => f.refs.map(r => ({a: `statement:${r.statementId}`, b: `finding:${i}`, rel: 'is cited by', basis: `Derived from the finding’s quotation (${r.cue})`})));
    const sourceLinks = item.statements.map(s => ({a: `statement:${s.id}`, b: `source:${s.sourceId}`, rel: 'comes from', basis: 'Statement source reference'}));
    const seen = new Set(); const links = [...annotated, ...derived, ...sourceLinks].filter(l => { const k = `${l.a}|${l.b}|${l.rel}`; if (seen.has(k)) return false; seen.add(k); return true; });
    if (!entities.some(e => e.id === ui.entity)) ui.entity = entities.find(e => e.type === 'Statement')?.id;
    const types = ['Participant', 'Statement', 'Evidence', 'Event', 'Finding'];
    $('moduleView').innerHTML = `${head('Relationship Explorer', `${entities.length} records · ${links.length} relationships · every link is traceable to case data`)}
      ${note('Relationships record what the case data references. Proximity or a shared link does not indicate association, involvement or guilt.')}
      <div class="p-split p-split-left"><nav class="p-entity-list" aria-label="Records"><label class="p-search">${icon('search')}<input id="entitySearch" type="search" placeholder="Filter records" aria-label="Filter records"></label>${types.map(t => entities.some(e => e.type === t) ? `<h4 class="p-subhead">${({Participant: 'Participants', Statement: 'Statements', Evidence: 'Evidence', Event: 'Events', Finding: 'Findings'})[t]}</h4><ul>${entities.filter(e => e.type === t).map(e => `<li><button type="button" class="p-entity ${e.id === ui.entity ? 'is-selected' : ''}" data-module-action="node" data-node="${esc(e.id)}" aria-current="${e.id === ui.entity}">${esc(e.label)}</button></li>`).join('')}</ul>` : '').join('')}</nav>
      <section class="p-split-main"><div class="p-section-head"><h3>${esc(name(ui.entity))}</h3><span class="p-muted">${esc(entities.find(e => e.id === ui.entity)?.type || '')}</span></div>
        ${(() => { const rows = links.filter(l => l.a === ui.entity || l.b === ui.entity); return rows.length ? `<table class="p-table"><thead><tr><th scope="col">Subject</th><th scope="col">Relationship</th><th scope="col">Object</th><th scope="col">Basis</th></tr></thead><tbody>${rows.map(l => `<tr><td>${l.a === ui.entity ? `<strong>${esc(name(l.a))}</strong>` : `<button type="button" class="p-link" data-module-action="node" data-node="${esc(l.a)}">${esc(name(l.a))}</button>`}</td><td>${esc(l.rel)}</td><td>${l.b === ui.entity ? `<strong>${esc(name(l.b))}</strong>` : `<button type="button" class="p-link" data-module-action="node" data-node="${esc(l.b)}">${esc(name(l.b))}</button>`}</td><td class="p-muted">${esc(l.basis)}</td></tr>`).join('')}</tbody></table>` : empty('No recorded relationships', 'Nothing in the case data references this record.'); })()}
      </section></div>`;
    $('entitySearch').addEventListener('input', e => { const q = e.target.value.toLowerCase(); document.querySelectorAll('.p-entity').forEach(b => { b.parentElement.hidden = q && !b.textContent.toLowerCase().includes(q); }); });
  }

  /* ---------- 08 Source Coverage ---------- */
  function renderCoverage() {
    const state = readState(), item = current(state), list = findings(item);
    const topics = meta(item).coverageTopics || [...new Set(item.statements.flatMap(s => s.segments.flatMap(g => g.claims.map(c => c.property))))];
    const cell = (topic, st) => {
      const words = topic.toLowerCase().replace(' time', '').split(/\s+/).filter(Boolean);
      const matches = str => { const low = str.toLowerCase(); return words.every(w => low.includes(w)); };
      const claims = st.segments.flatMap(g => g.claims).filter(c => matches(`${c.event} ${c.property}`));
      const differs = list.some(f => matches(`${f.event} ${f.property}`) && f.refs.some(r => r.statementId === st.id));
      return {claims, differs};
    };
    $('moduleView').innerHTML = `${head('Source Coverage', `${topics.length} topics × ${item.statements.length} statements · based on annotated claims`)}
      ${topics.length ? `<div class="p-legend"><span><span class="p-cov p-cov-yes" aria-hidden="true"></span>Addressed</span><span><span class="p-cov p-cov-diff" aria-hidden="true"></span>Addressed · differs from another source</span><span><span class="p-cov p-cov-no" aria-hidden="true"></span>Not addressed (not the same as a contradiction)</span></div>
      <div class="p-scroll"><table class="p-table p-matrix"><thead><tr><th scope="col">Topic</th>${item.statements.map((s, i) => `<th scope="col"><span class="p-source-key">${String.fromCharCode(65 + i)}</span> ${esc(s.label)}</th>`).join('')}</tr></thead><tbody>${topics.map(t => `<tr><th scope="row">${esc(t)}</th>${item.statements.map(st => { const c = cell(t, st); const cls = c.claims.length ? (c.differs ? 'diff' : 'yes') : 'no'; return `<td><button type="button" class="p-cov-cell" data-module-action="open-statement" data-statement="${esc(st.id)}"><span class="p-cov p-cov-${cls}" aria-hidden="true"></span><span>${c.claims.length ? esc(c.claims.map(x => x.value).join('; ')) : 'Not addressed'}</span>${c.differs ? '<small>differs</small>' : ''}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : empty('No annotated topics', item.meta?.awsComparison ? 'This case uses model-suggested comparisons without annotated topics. Use the Statement Comparison.' : 'Coverage is computed from annotated claims; this case has none.')}`;
  }

  /* ---------- 09 Review Findings ---------- */
  function renderReviews(){renderComparison();}

  /* ---------- 10 Reports & Exports ---------- */
  function reportDocument(state, item) {
    const list = findings(item), rv = review(state, item.id), records = evidenceRecords(state, item);
    const decided = list.filter(f => statusFor(state, item, f) !== 'unreviewed').length;
    return `<article class="p-doc" id="reportDoc" aria-label="Report preview">
      <header class="p-doc-head"><p class="p-doc-org">TruStory · Source-linked statement review</p><h1>Case review report</h1><h2>${esc(item.title)}</h2>
        ${metaList([['Case ID', `<span class="mono">${esc(caseCode(state, item))} · ${esc(item.id)}</span>`], ['Prepared', esc(when(new Date().toISOString()))], ['Report status', decided === list.length && list.length ? 'All findings reviewed' : `Draft · ${decided} of ${list.length} findings reviewed`], ['Workspace', C.isDemoWorkspace ? 'Isolated demonstration workspace' : 'Local browser workspace']])}</header>
      <section id="rep-summary"><h3><span class="mono">1</span> Summary</h3><p>${esc(item.summary)}</p></section>
      <section id="rep-sources"><h3><span class="mono">2</span> Source inventory</h3><table class="p-table p-table-doc"><thead><tr><th scope="col">ID</th><th scope="col">Source</th><th scope="col">Type</th><th scope="col">Integrity</th></tr></thead><tbody>${records.map(r => `<tr><td class="mono">${esc(r.id)}</td><td>${esc(r.displayName)}</td><td>${esc(r.sourceType)}</td><td>${isHash(r.sha256) ? `<span class="mono">${esc(shortHash(r.sha256))}</span>` : esc(r.integrity)}</td></tr>`).join('')}</tbody></table></section>
      <section id="rep-findings"><h3><span class="mono">3</span> Findings and review decisions</h3>${list.length ? list.map((f, i) => { const s = statusFor(state, item, f); return `<div class="p-doc-finding"><h4><span class="mono">${fid(i)}</span> ${esc(f.event)} · ${esc(f.property)}</h4>${f.refs.map(r => `<p class="p-doc-ref"><span class="mono">${esc(r.statementId)} · ${esc(r.cue)}</span> ${esc(r.label)}</p><blockquote>${mark(item.statements.find(x => x.id === r.statementId).segments[r.segmentIndex].text, r.value)}</blockquote>`).join('')}${metaList([['Decision', status(s)], ['Rationale', esc(rv.rationales?.[f.id] || 'Not recorded')]])}</div>`; }).join('') : '<p>No comparison findings for this case. This does not establish consistency or completeness.</p>'}</section>
      <section id="rep-notes"><h3>Statement notes</h3>${item.statements.map(st=>`<h4>${esc(st.label)}</h4><p>${esc(rv.notes?.[st.id]||'No reviewer note recorded.')}</p>`).join('')}</section><section id="rep-method"><h3><span class="mono">4</span> Methodology</h3><p>${item.meta?.awsComparison ? 'Comparison candidates were suggested by Amazon Bedrock. Each quotation was verified to occur in the cited source segment before display; candidates whose quotations could not be verified were excluded.' : 'Findings compare human-annotated claims: the same event and property with different stated values across two statements.'} Automatic transcripts, where present, were produced by Amazon Transcribe and must be verified against playback. The reviewer, not the software, records each decision.</p></section>
      <section id="rep-limits"><h3><span class="mono">5</span> Limitations</h3><ul><li>A difference is a lead for review. It does not establish deception, credibility or guilt.</li><li>Speaker labels from transcription are not identities.</li><li>The review history is browser-local and editable. It is not a certified chain of custody.</li><li>Media files are not included in exports.</li></ul></section>
      <section id="rep-history"><h3><span class="mono">6</span> Review history</h3>${(rv.audit || []).length ? `<table class="p-table p-table-doc"><thead><tr><th scope="col">Time</th><th scope="col">Action</th></tr></thead><tbody>${rv.audit.slice(-15).reverse().map(a => `<tr><td class="mono p-nowrap">${esc(when(a.at))}</td><td>${esc(a.action)}</td></tr>`).join('')}</tbody></table>` : '<p>No recorded actions.</p>'}</section>
      <footer class="p-doc-foot"><span>${esc(item.title)} · ${esc(caseCode(state, item))}</span><span>Prepared with TruStory · advisory, human-reviewed</span></footer>
    </article>`;
  }
  function renderReports() {
    const state = readState(), item = current(state), exp = exportsFor(state, item);
    const readiness=W.progress(item,review(state,item.id),state.localEvidence.filter(e=>e.caseId===item.id));
    $('moduleView').innerHTML = `${head('Reports', `${esc(item.title)} · report generated from the current review state`)}
      <section class="p-section"><h3>${readiness.reportReady?'Ready for reviewer sign-off':'Draft report'}</h3><p>${readiness.pending} unreviewed · ${readiness.context} need additional context. Export is available at any stage.</p>${btn('Review outstanding findings','open-module',{attrs:'data-module="reviews"'})}</section><div class="p-report">
        <nav class="p-report-nav" aria-label="Report sections"><h4 class="p-subhead">Sections</h4><ol>${[['rep-summary', 'Summary'], ['rep-sources', 'Source inventory'], ['rep-findings', 'Findings and decisions'], ['rep-method', 'Methodology'], ['rep-limits', 'Limitations'], ['rep-history', 'Review history']].map(([id, t], i) => `<li><a href="#${id}"><span class="mono">${i + 1}</span>${t}</a></li>`).join('')}</ol></nav>
        <div class="p-report-page">${reportDocument(state, item)}</div>
        <aside class="p-inspector" aria-label="Export">
          <h3>Export</h3>
          <div class="p-export"><strong>Print or save as PDF</strong><p class="p-muted p-small">Uses the browser’s print dialog with a print layout for this document.</p>${btn('Print report', 'print-report', {variant: 'primary', ic: 'printer'})}${btn('Download HTML','download-html',{ic:'download'})}</div>
          <div class="p-export"><strong>JSON bundle</strong><p class="p-muted p-small">Case, findings, decisions, rationale and audit history. Recordings are not included.</p>${btn('Download JSON', 'export-json', {ic: 'download'})}</div>
          <h4 class="p-subhead">Export history</h4>${exp.length ? `<ol class="p-trail">${exp.slice(-5).reverse().map(a => `<li><time class="mono">${esc(when(a.at))}</time><span>JSON bundle exported</span></li>`).join('')}</ol>` : '<p class="p-muted p-small">No exports for this case.</p>'}
          <p class="p-muted p-small">Word and other formats are not implemented.</p>
        </aside>
      </div>`;
  }

  /* ---------- 11 Audit & Integrity ---------- */
  const eventType = action => /^Decision/.test(action) ? 'Decision' : /^Review note/.test(action) ? 'Rationale' : /^Notes/.test(action) ? 'Statement note' : /exported/i.test(action) ? 'Export' : /report/i.test(action) ? 'Report' : /^Imported|imported/i.test(action) ? 'Import' : /media attached/i.test(action) ? 'Media' : /evidence registered/i.test(action) ? 'Evidence' : /Replay case|AWS|Bedrock|Extracted/i.test(action) ? 'Processing' : 'Other';
  function renderAudit() {
    const state = readState();
    const rows = state.cases.flatMap(c => (review(state, c.id).audit || []).map((a, i) => ({...a, c, key: `${c.id}#${i}`, type: eventType(a.action)}))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const types = [...new Set(rows.map(r => r.type))].sort();
    const sel = rows.find(r => r.key === ui.audit) || rows[0];
    $('moduleView').innerHTML = `${head('Audit & Integrity', `${rows.length} recorded events · browser-local history, capped at 200 per case`, '', false)}
      <div class="p-toolbar"><label class="p-field"><span>Case</span><select id="auditCaseFilter" aria-label="Filter audit case"><option value="all">All cases</option>${state.cases.map(c => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('')}</select></label>
        <label class="p-field"><span>Event</span><select id="auditTypeFilter" aria-label="Filter event type"><option value="all">All events</option>${types.map(t => `<option>${t}</option>`).join('')}</select></label>
        <label class="p-search">${icon('search')}<input id="auditSearch" type="search" placeholder="Search events" aria-label="Search events"></label></div>
      <div class="p-split"><div class="p-split-main">${rows.length ? `<table class="p-table" id="auditTable"><thead><tr><th scope="col">Time</th><th scope="col">Event</th><th scope="col">Detail</th><th scope="col">Case</th></tr></thead><tbody>${rows.map(r => `<tr class="p-row-link audit-row ${r === sel ? 'is-selected' : ''}" tabindex="0" data-module-action="audit-select" data-key="${esc(r.key)}" data-audit-case="${esc(r.c.id)}" data-audit-type="${esc(r.type)}"><td class="mono p-nowrap">${esc(when(r.at))}</td><td>${esc(r.type)}</td><td>${esc(r.action)}</td><td class="p-muted">${esc(r.c.title)}</td></tr>`).join('')}</tbody></table>` : empty('No events recorded', 'Review, import, export and media actions are recorded here as they happen.')}</div>
      <aside class="p-inspector" aria-label="Event details">${sel ? `<h3>${esc(sel.type)}</h3>${metaList([['Recorded', `<span class="mono">${esc(sel.at)}</span>`], ['Case', esc(sel.c.title)], ['Detail', esc(sel.action)], ['Recorded by', 'This browser session · no user identity is captured'], ['Storage', 'Browser local storage (editable)']])}` : ''}
        <h4 class="p-subhead">What this log provides</h4><ul class="p-check"><li class="ok">Timestamped review, note, import and export events</li><li class="ok">SHA-256 of attached recordings, compared with the transcription input</li><li class="ok">Source references kept with every finding</li></ul>
        <h4 class="p-subhead">Not provided in this build</h4><ul class="p-check"><li class="no">User identity and authentication</li><li class="no">Tamper-evident or immutable storage</li><li class="no">Certified chain of custody</li><li class="no">Server-side retention and deletion records</li></ul>
      </aside></div>`;
    const apply = () => { const c = $('auditCaseFilter').value, t = $('auditTypeFilter').value, q = $('auditSearch').value.toLowerCase(); document.querySelectorAll('.audit-row').forEach(row => { row.hidden = (c !== 'all' && row.dataset.auditCase !== c) || (t !== 'all' && row.dataset.auditType !== t) || (q && !row.textContent.toLowerCase().includes(q)); }); };
    ['auditCaseFilter', 'auditTypeFilter'].forEach(id => $(id).addEventListener('change', apply)); $('auditSearch').addEventListener('input', apply);
  }

  /* ---------- 12 Administration ---------- */
  function renderAdmin() {
    const state = readState();
    const used = (() => { try { return new Blob([localStorage.getItem(C.storageKey) || '']).size; } catch { return 0; } })();
    const capability = [['MP4, WAV, MP3, M4A, FLAC, OGG, WebM', 'S3 → Amazon Transcribe', 'Implemented'], ['MOV', 'FFmpeg to WAV → Amazon Transcribe', 'Implemented'], ['TXT, typed notes', 'Read locally', 'Implemented'], ['DOCX', 'Read locally (ZIP/XML)', 'Implemented'], ['PDF with selectable text', 'Read locally (pdftotext)', 'Implemented'], ['Scanned PDF, PNG, JPEG, TIFF', 'S3 → Amazon Textract', 'Implemented'], ['Cross-source comparison', 'Amazon Bedrock, quotations verified', 'Implemented'], ['Transcript word correction', '—', 'Not implemented'], ['Authentication and roles', '—', 'Not implemented']];
    $('moduleView').innerHTML = `${head('Administration', 'Connections, storage, processing capabilities and retention for this local deployment', '', false)}
      <div class="p-admin">
        <section class="p-section"><div class="p-section-head"><h3>Connections</h3></div>
          ${metaList([['Local server', '127.0.0.1 only; other hosts rejected'], ['AWS session', '<span id="adminAws">Not checked</span>'], ['Region', 'us-east-1'], ['Offline shell', '<span id="adminCache">Service worker caches the application for offline review</span>']])}
          <div class="p-inline-actions">${btn('Check AWS session', 'admin-aws', {ic: 'cloud'})}${btn('AWS processing', 'open-cloud', {variant: 'quiet'})}</div>
          <p class="p-muted p-small">Checking runs an identity query only. It does not upload files or start processing. Credentials stay in the AWS CLI cache and are never shown here.</p></section>
        <section class="p-section"><div class="p-section-head"><h3>Local storage</h3></div>
          ${metaList([['Workspace', C.isDemoWorkspace ? 'Isolated demonstration workspace' : 'Standard workspace'], ['Storage key', `<span class="mono">${esc(C.storageKey)}</span>`], ['Persistence', state.persistenceOkay ? 'Saved in this browser' : 'Memory only'], ['Saved data', `<span class="mono">${esc(bytes(used))}</span>`], ['Imported cases', state.cases.length - bundled.length], ['Registered local files', state.localEvidence.length]])}
          <div class="p-inline-actions">${btn('Reset demo review state', 'reset-demo', {variant: 'danger', ic: 'rotate-ccw'})}</div></section>
        <section class="p-section p-span"><div class="p-section-head"><h3>Processing capabilities</h3></div><table class="p-table"><thead><tr><th scope="col">Input</th><th scope="col">Route</th><th scope="col">Status</th></tr></thead><tbody>${capability.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td><span class="p-cap ${c === 'Implemented' ? 'ok' : 'no'}">${esc(c)}</span></td></tr>`).join('')}</tbody></table></section>
        <section class="p-section"><div class="p-section-head"><h3>Data retention</h3></div>${metaList([['Processing files in S3', 'Deleted by lifecycle rule after one day (AWS deletion is asynchronous)'], ['Browser reviews', 'Kept until cleared in this browser'], ['Attached media', 'Session only; never stored or exported'], ['Server job records', 'In memory; lost on restart. Metadata-only local log in .processing/']])}</section>
        <section class="p-section"><div class="p-section-head"><h3>Preferences and project</h3></div>
          <div class="p-inline-actions">${btn('Connections & motion', 'open-settings', {ic: 'settings-2'})}${btn('Project information', 'open-about', {variant: 'quiet'})}</div>
          <p class="p-muted p-small">TruStory is a Mississippi AI Innovation Hub proof of concept by M M Nishat, Dikshant Aryal and Sujjal Chapagain. Public and synthetic material only.</p></section>
      </div>`;
  }

  /* ---------- Routing ---------- */
  function attachCasePicker() { const picker = $('moduleCasePicker'); if (picker) picker.addEventListener('change', e => { setCase(e.target.value); selectLegacyCase(e.target.value); renderModule(activeModule); }); }
  function syncMobileModulePicker(view) { const picker = $('mobileModulePicker'); if (picker) picker.value = view; }
  function showCasework(tab='findings',index=null){openCase(moduleCaseId,tab,index);}
  const renderers={command:renderCommand,cases:renderCases,overview:renderOverview,evidence:renderEvidence,interviews:renderInterviews,comparison:renderComparison,timeline:renderTimeline,relationships:renderRelationships,coverage:renderCoverage,reviews:renderReviews,reports:renderReports,audit:renderAudit,admin:renderAdmin};
  function saveNavigation(){try{localStorage.setItem(navigationKey,JSON.stringify({caseId:moduleCaseId,view:activeModule,analysisView,finding:ui.finding,statement:ui.statement,filters:ui.filters}));}catch{}}
  function renderModule(view){
    if(renderedKey)positions.set(renderedKey,window.scrollY);
    if(view==='casework')view='overview';if(view==='analysis')view=analysisView;
    if(W.analysisViews.includes(view))analysisView=view;
    if(!renderers[view])view='overview';
    activeModule=view;selectLegacyCase(moduleCaseId);document.body.classList.add('module-active');
    moduleParts.forEach(sel=>document.querySelectorAll(sel).forEach(el=>el.hidden=true));
    $('moduleView').hidden=false;$('moduleView').dataset.view=view;syncMobileModulePicker(W.route(view).workspace);
    renderers[view]();
    if(view==='comparison'){const run=document.createElement('div');run.className='p-inline-actions';run.innerHTML=btn('Compare statements with Bedrock','compare-case',{variant:'secondary'});$('moduleView').append(run);}
    if(W.analysisViews.includes(view)){
      const tabs=document.createElement('nav');tabs.className='analysis-tabs';tabs.setAttribute('aria-label','Analysis perspectives');
      tabs.innerHTML=W.analysisViews.map(v=>btn(viewNames[v],'open-module',{variant:view===v?'primary':'quiet',attrs:`data-module="${v}" aria-current="${view===v?'page':'false'}"`})).join('')+btn('Review Findings','open-module',{attrs:'data-module="reviews"'});$('moduleView').prepend(tabs);
    }
    document.querySelectorAll('#moduleView [data-var-p]').forEach(el=>el.style.setProperty('--p',el.dataset.varP));document.querySelectorAll('#moduleView [data-var-x]').forEach(el=>el.style.setProperty('--x',el.dataset.varX));
    document.querySelectorAll('[data-view]').forEach(b=>{const on=b.dataset.view===W.route(view).workspace;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    attachCasePicker();icons();updateHeaderCase();saveNavigation();renderedKey=moduleCaseId+'/'+view;
    requestAnimationFrame(()=>window.scrollTo(0,positions.get(moduleCaseId+'/'+view)||0));
  }
  function selectLegacyCase(id){suppressCaseSelection=true;try{C.selectCase(id);}finally{suppressCaseSelection=false;}}
  function openCase(id=moduleCaseId,tab='overview',index=null){setCase(id);selectLegacyCase(id);if(index!==null)ui.finding[id]=index;renderModule(({findings:'reviews',statements:'interviews',timeline:'timeline',sources:'audit'})[tab]||'overview');}
  function openSource(statementId,segment){
    returnContext={caseId:moduleCaseId,view:activeModule,index:ui.finding[moduleCaseId]||0};ui.statement[moduleCaseId]=statementId;renderModule('interviews');
    const node=$('iwseg-'+segment);if(node){node.classList.add('source-focus');node.tabIndex=-1;node.focus({preventScroll:true});requestAnimationFrame(()=>node.scrollIntoView({block:'center'}));}
  }
  C.navigate=(view,caseId)=>{if(caseId)setCase(caseId);renderModule(view);};
  C.showTab=tab=>openCase(moduleCaseId,tab);C.showStatement=id=>{ui.statement[moduleCaseId]=id;renderModule('interviews');};

  /* ---------- Search and command palette ---------- */
  function openSearch(query) {
    const state = readState(), q = query.trim().toLowerCase();
    if (!q) return;
    searchResults = [];
    state.cases.forEach(item => {
      if (`${item.id} ${item.title} ${item.summary}`.toLowerCase().includes(q)) searchResults.push({type: 'Case', title: item.title, detail: item.id, action: () => { moduleCaseId = item.id; ui.caseRow = item.id; renderModule('cases'); $('searchDialog').close(); }});
      item.statements.forEach(statement => statement.segments.forEach((segment, index) => {
        if (`${statement.label} ${statement.speaker} ${segment.text}`.toLowerCase().includes(q)) searchResults.push({type: 'Transcript', title: `${statement.label} · ${segment.cue}`, detail: segment.text, action: () => { moduleCaseId = item.id; ui.statement[item.id] = statement.id; $('searchDialog').close(); renderModule('interviews'); setTimeout(() => document.getElementById(`iwseg-${index}`)?.scrollIntoView({block: 'center'}), 60); }});
      }));
      findings(item).forEach((finding, index) => {
        if (`${finding.event} ${finding.property} ${finding.refs.map(ref => ref.value).join(' ')}`.toLowerCase().includes(q)) searchResults.push({type: 'Finding', title: `${fid(index)} ${finding.event} · ${finding.property}`, detail: item.title, action: () => { $('searchDialog').close(); moduleCaseId = item.id; ui.finding[item.id] = index; renderModule('reviews'); }});
      });
    });
    $('searchSummary').textContent = `${searchResults.length} result${searchResults.length === 1 ? '' : 's'} for “${query}”`;
    $('searchResults').innerHTML = searchResults.length ? searchResults.slice(0, 40).map((result, index) => `<button type="button" class="search-result" data-search-index="${index}"><span>${esc(result.type)}</span><strong>${esc(result.title)}</strong><small>${esc(result.detail)}</small>${icon('arrow-up-right')}</button>`).join('') : '<div class="empty-state"><h3>No matching records</h3><p>Search covers case titles, transcript text and findings.</p></div>';
    $('searchDialog').showModal();
    document.querySelectorAll('[data-search-index]').forEach(button => button.addEventListener('click', () => searchResults[Number(button.dataset.searchIndex)].action()));
    icons();
  }
  function openCommand() {
    const navIcons = {overview:'folder-open',analysis:'columns-3',command: 'layout-dashboard', cases: 'briefcase-business', evidence: 'archive', interviews: 'mic-2', comparison: 'columns-3', timeline: 'milestone', relationships: 'share-2', coverage: 'table-2', reviews: 'clipboard-check', reports: 'file-output', audit: 'shield-check', admin: 'settings'};
    const commands = [...[...views,...W.analysisViews].map(v => [v, `Open ${viewNames[v]}`, navIcons[v]]), ['casework', 'Open case workspace', 'folder-open']];
    const renderCommands = () => {
      const query = $('commandInput').value.trim().toLowerCase();
      const visible = commands.filter(command => `${command[0]} ${command[1]}`.toLowerCase().includes(query));
      $('commandResults').innerHTML = visible.length ? visible.map(command => { const index = commands.indexOf(command); return `<button type="button" class="command-result" data-command-id="${esc(command[0])}">${icon(command[2])}<span>${esc(command[1])}</span>${index < 9 ? `<kbd>${index + 1}</kbd>` : ''}</button>`; }).join('') : '<div class="empty-state"><h3>No matching commands</h3><p>Try a module name such as timeline, evidence or review.</p></div>';
      icons();
    };
    $('commandInput').value = ''; $('commandInput').oninput = renderCommands;
    $('commandResults').onclick = event => { const button = event.target.closest('[data-command-id]'); if (!button) return; $('commandDialog').close(); button.dataset.commandId === 'casework' ? openCase() : renderModule(button.dataset.commandId); };
    renderCommands(); $('commandDialog').showModal(); $('commandInput').focus();
  }

  /* ---------- Actions ---------- */
  function printReport() {
    document.body.classList.add('print-doc');
    const done = () => { document.body.classList.remove('print-doc'); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 1500);
  }
  const actions = {
    'typed-note':()=>{const dialog=$('typedEvidenceDialog');dialog.dataset.case=moduleCaseId;dialog.showModal();},
    'compare-case':()=>C.compareActiveCase?.(),
    'open-module': t => renderModule(t.dataset.module),
    'open-module-for-case': t => { setCase(t.dataset.case); selectLegacyCase(t.dataset.case); renderModule(t.dataset.module); },
    'open-case': t => openCase(t.dataset.case || moduleCaseId),
    'open-case-tab': t => openCase(moduleCaseId, t.dataset.tab),
    'open-finding': t => openCase(t.dataset.case || moduleCaseId, 'findings', Number(t.dataset.index)),
    'open-lab': t => { setCase(t.dataset.case || moduleCaseId); selectLegacyCase(moduleCaseId); ui.finding[moduleCaseId] = Number(t.dataset.index); renderModule('reviews'); },
    'lab-select': t => { ui.finding[moduleCaseId] = Number(t.dataset.index); renderModule(activeModule); document.querySelector('.p-lab-item.is-selected')?.focus(); },
    'lab-step': t => { ui.finding[moduleCaseId] = Math.max(0,(ui.finding[moduleCaseId] || 0) + Number(t.dataset.step)); renderModule(activeModule); },
    'open-source': t => openSource(t.dataset.statement, Number(t.dataset.segment)),
    'return-finding':()=>{if(!returnContext||returnContext.caseId!==moduleCaseId)return;ui.finding[moduleCaseId]=returnContext.index;renderModule(returnContext.view);},
    'statement-comparisons':t=>{const i=findings(current()).findIndex(f=>f.refs.some(r=>r.statementId===t.dataset.statement));if(i<0){C.notify('No current comparisons reference this statement. Run analysis after processing additional sources.');return;}ui.finding[moduleCaseId]=i;renderModule('comparison');},
    'next-pending':()=>{const state=readState(),item=current(),list=findings(item),at=ui.finding[item.id]||0;const order=[...list.keys()].filter(i=>i>at).concat([...list.keys()].filter(i=>i<=at));const next=order.find(i=>statusFor(state,item,list[i])==='unreviewed');if(next===undefined){renderModule('reports');return;}ui.finding[item.id]=next;renderModule('reviews');},
    'process-evidence':t=>C.processEvidence?.(moduleCaseId,t.dataset.id,ui.processingOptions[moduleCaseId]),
    'load-recording-demo':()=>$('loadAwsDemo').click(),
    'prepare-ami':()=>C.prepareAmiTranscription?.(moduleCaseId),
    'preview-evidence':t=>{const file=C.evidenceFile(moduleCaseId,t.dataset.id);if(!file)return C.notify('Reattach the original file to preview it.');const url=URL.createObjectURL(file);const dialog=$('evidencePreview');$('evidencePreviewTitle').textContent=file.name;const area=$('evidencePreviewContent');area.replaceChildren();if(file.type.startsWith('audio/')||file.type.startsWith('video/')){const player=document.createElement(file.type.startsWith('audio/')?'audio':'video');player.controls=true;player.src=url;area.append(player);}else if(file.type.startsWith('image/')){const img=document.createElement('img');img.src=url;img.alt=file.name;area.append(img);}else if(/\.txt$/i.test(file.name)){file.text().then(text=>{area.textContent=text;});}else{const link=document.createElement('a');link.href=url;link.download=file.name;link.textContent='Download original for inspection';area.append(link);}dialog.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});dialog.showModal();},
    'play-ref':t=>{openSource(t.dataset.statement,Number(t.dataset.segment)||0);const p=$('iwPlayer');if(!p)return;const st=current().statements.find(s=>s.id===t.dataset.statement),start=st.segments[Number(t.dataset.segment)||0].start;const play=()=>{p.currentTime=start;p.play().catch(()=>{});};if(p.readyState)play();else p.addEventListener('loadedmetadata',play,{once:true});},
    'open-event': t => openSource(t.dataset.statement, Number(t.dataset.segment)),
    'open-statement': t => { ui.statement[moduleCaseId] = t.dataset.statement; renderModule('interviews'); },
    'open-case-statement': t => { ui.statement[moduleCaseId] = t.dataset.statement; renderModule('interviews'); },
    'open-interview': t => { ui.statement[moduleCaseId] = t.dataset.statement; renderModule('interviews'); },
    'transcript': t => { ui.statement[moduleCaseId] = t.dataset.statement; renderModule('interviews'); },
    'seek': t => { const p = $('iwPlayer'); if (!p) { C.notify('No recording is attached for this statement.'); return; } p.currentTime = Number(t.dataset.start); p.play().catch(() => {}); },
    'select-case-row': t => { ui.caseRow = t.dataset.case; renderModule('cases'); },
    'select-evidence': t => { ui.evidence = t.dataset.id; renderModule('evidence'); },
    'audit-select': t => { ui.audit = t.dataset.key; renderModule('audit'); },
    'node': t => { ui.entity = t.dataset.node; renderModule('relationships'); },
    'attach-media': t => C.attachMedia(moduleCaseId, t.dataset.statement),
    'open-report': () => { C.openReport(moduleCaseId); },
    'print-report': () => printReport(),
    'download-html':async()=>{const styles=await Promise.all(['/design/tokens.css','/design/product.css'].map(url=>fetch(url).then(r=>{if(!r.ok)throw new Error('Report styles unavailable');return r.text();})));const html='<!doctype html><html lang="en"><meta charset="utf-8"><title>TruStory case report</title><style>'+styles.join('\n')+'</style><body>'+reportDocument(readState(),current())+'</body></html>';const url=URL.createObjectURL(new Blob([html],{type:'text/html'})),a=document.createElement('a');a.href=url;a.download='trustory-'+moduleCaseId+'-report.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},
    'export-json': () => C.exportCase(moduleCaseId),
    'attach': () => $('evidenceInput').click(),
    'verify': () => C.notify('Fixture records carry placeholder identifiers, not file hashes. Recorded SHA-256 values are compared with attached files in the Statements & Interviews.'),
    'reset-demo': () => C.resetReviews(),
    'create-case': () => { if (!$('createCaseDialog').open) $('createCaseDialog').showModal(); },
    'import-case': () => $('importInput').click(),
    'open-settings': () => $('settingsDialog').showModal(),
    'open-about': () => $('aboutDialog').showModal(),
    'open-cloud':()=>renderModule('evidence'),
    'admin-aws': async t => {
      t.disabled = true; $('adminAws').textContent = 'Checking…';
      try { const r = await fetch('/api/aws/status', {cache: 'no-store', signal: AbortSignal.timeout(15000)}); const s = await r.json(); $('adminAws').textContent = s.connected ? `Connected · ${s.role} · ${s.region}` : (s.message || 'Not connected'); }
      catch { $('adminAws').textContent = 'Check unavailable. Offline review still works.'; }
      finally { t.disabled = false; }
    }
  };
  $('moduleView').addEventListener('click', event => {
    const target = event.target.closest('[data-module-action]');
    if (!target || target.disabled) return;
    if (target.tagName === 'A') return;
    const fn = actions[target.dataset.moduleAction];
    if (fn) {event.preventDefault();try{const result=fn(target);if(result?.catch)result.catch(error=>C.notify(error.message||'The action could not complete.'));}catch(error){C.notify(error.message||'The action could not complete.');}}
  });
  $('moduleView').addEventListener('keydown', event => {
    const row = event.target.closest('tr[data-module-action]');
    if (row && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); row.click(); return; }
  });
  // j / k step through findings in the Statement Comparison (ignored while typing or with a dialog open).
  document.addEventListener('keydown', event => {
    if (!['comparison','reviews'].includes(activeModule) || event.metaKey || event.ctrlKey || event.altKey || (event.key !== 'j' && event.key !== 'k')) return;
    if (event.target.closest?.('textarea, input, select, [contenteditable="true"]') || document.querySelector('dialog[open]')) return;
    const list = findings(current()); const i = (ui.finding[moduleCaseId] || 0) + (event.key === 'j' ? 1 : -1);
    if (i >= 0 && i < list.length) { ui.finding[moduleCaseId] = i; renderModule(activeModule); document.querySelector('.p-lab-item.is-selected')?.focus(); }
  });
  document.addEventListener('trustory:case-selected',event=>{if(suppressCaseSelection)return;const changed=moduleCaseId!==event.detail.id;moduleCaseId=event.detail.id;renderModule(changed?'overview':activeModule);});
  document.addEventListener('trustory:media',()=>{if(['interviews','evidence'].includes(activeModule))renderModule(activeModule);});
  document.addEventListener('trustory:evidence',event=>{if(event.detail.caseId===moduleCaseId&&activeModule==='evidence')renderModule(activeModule);});
  document.addEventListener('trustory:demo-ready',event=>{moduleCaseId=event.detail.id;renderModule('reviews');});
  $('contextCasePicker').addEventListener('change',event=>{setCase(event.target.value);returnContext=null;renderModule(activeModule);});
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => renderModule(button.dataset.view)));
  $('mobileModulePicker').addEventListener('change', event => { event.target.value === 'casework' ? openCase() : renderModule(event.target.value); });
  document.querySelector('.wordmark').addEventListener('click',e=>{e.preventDefault();renderModule('command');});
  $('globalSearch').addEventListener('keydown', event => { if (event.key === 'Enter') openSearch(event.target.value); });
  $('commandButton').addEventListener('click', openCommand);
  document.addEventListener('keydown', event => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openCommand(); } });
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  const collapse = $('navCollapse');
  const setCollapsed = on => { document.body.classList.toggle('nav-collapsed', on); collapse?.setAttribute('aria-pressed', String(on)); collapse?.setAttribute('aria-label', on ? 'Expand navigation' : 'Collapse navigation'); try { localStorage.setItem('trustory-nav-collapsed', on ? '1' : ''); } catch {} };
  collapse?.addEventListener('click', () => setCollapsed(!document.body.classList.contains('nav-collapsed')));
  try { if (localStorage.getItem('trustory-nav-collapsed') === '1') setCollapsed(true); } catch {}
  $('typedEvidenceForm').addEventListener('submit',async event=>{event.preventDefault();const text=$('typedEvidenceText').value.trim();if(!text)return;const caseId=$('typedEvidenceDialog').dataset.case;try{await C.registerFiles(caseId,[new File([text],($('typedEvidenceName').value.trim()||'Typed note')+'.txt',{type:'text/plain'})]);$('typedEvidenceDialog').close();$('typedEvidenceText').value='';setCase(caseId);renderModule('evidence');}catch(error){C.notify(error.message);}});
  $('evidenceInput').addEventListener('change',async event=>{const files=[...event.target.files];event.target.value='';if(!files.length)return;const id=moduleCaseId;try{await C.registerFiles(id,files);setCase(id);renderModule('evidence');C.notify('Evidence registered. Process it to create statements.');}catch(error){C.notify(error.message);}});
  $('createCaseForm').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const clone=W.createDraft(`case-${crypto.randomUUID()}`,$('newCaseTitle').value.trim(),$('newCaseSummary').value.trim());
      C.importCloudCase(clone,'Empty local investigation created');
      $('createCaseDialog').close();
      setCase(clone.id);renderModule('overview');
    } catch (error) { C.notify(`Could not create the local case. ${error.message}`); }
  });
  try{const saved=JSON.parse(localStorage.getItem(navigationKey)||'null');if(saved&&readState().cases.some(c=>c.id===saved.caseId)){moduleCaseId=saved.caseId;activeModule=saved.view;analysisView=W.analysisViews.includes(saved.analysisView)?saved.analysisView:'comparison';Object.assign(ui.finding,saved.finding);Object.assign(ui.statement,saved.statement);Object.assign(ui.filters,saved.filters);}}catch{}
  renderModule(activeModule);
})();
