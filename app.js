(() => {
  'use strict';
  const C = window.TruStory;
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  const icons = () => window.lucide?.createIcons();
  // The presentation embeds the app with ?workspace=demo. That workspace has its own storage key,
  // so rehearsing the demo can never modify reviews saved in the normal workspace.
  const params = new URLSearchParams(location.search);
  const demoWorkspace = params.get('workspace') === 'demo';
  const storageKey = params.get('workspace') === 'ami-tests' ? 'trustory-ami-ten-v1' : params.get('workspace') === 'ami-live' ? 'trustory-ami-live-'+params.get('run') : params.get('workspace') === 'human' ? 'trustory-human-workspace-v1' : params.get('workspace') === 'tests' ? 'trustory-tests-workspace-v1' : demoWorkspace ? 'trustory-demo-workspace-v1' : 'trustory-review-v3';
  const thresholdKey = 'trustory-confidence-threshold';
  let threshold = Number(localStorage.getItem(thresholdKey)) || 0.9;
  if (demoWorkspace) document.documentElement.dataset.workspace = 'demo';
  if (params.get('embed') === '1') document.documentElement.dataset.embed = '1';
  const bundled = window.TRUSTORY_CASES.map(C.validateCase);
  const defaultCase = bundled.find(item => item.id === 'riverside-incident') || bundled[0];
  let cases = [...bundled], reviews = {}, activeId = defaultCase.id, selectedId = defaultCase.statements[0]?.id, activeTab = 'findings';
  let toastTimer, persistenceOkay = true, attachmentTarget = null, referenceContext = null, localEvidence = [];
  const media = new Map();
  function notify(message) {
    $('toast').textContent=message; $('toast').hidden=false;
    clearTimeout(toastTimer); toastTimer=setTimeout(() => { $('toast').hidden=true; }, 5000);
  }
  C.notify = notify;
  C.getCurrentCase = () => current();
  C.importCloudCase = (input, action, {activate=true,updateExisting=false}={}) => {
    const item = C.validateCase(input);
    if (!updateExisting && bundled.some(c => c.id === item.id)) item.id = `aws-${crypto.randomUUID()}`;
    for (const [key, attachment] of media) {
      if (!key.startsWith(item.id + '/')) continue;
      const statement = item.statements.find(s => key === `${item.id}/${s.id}`);
      const expected=statement?.processing?.inputSha256 || (item.meta.extractions||[]).find(x=>x.sourceId===statement?.sourceId)?.sha256;
      if (!statement || !expected || attachment.sha256 !== expected) {
        URL.revokeObjectURL(attachment.url); media.delete(key);
      }
    }
    const index = cases.findIndex(c => c.id === item.id);
    if (index >= 0) cases[index] = item;
    else {if (cases.length >= 10) throw new Error('Case library is full. Export and remove a case before importing.'); cases.push(item);}
    if(activate){activeId = item.id; selectedId = item.statements[0]?.id;} reviews[item.id] = C.validateReview(reviews[item.id],item);
    reviews[item.id].audit.push({at:new Date().toISOString(),action:action || (item.meta.awsComparison ? 'AWS comparison imported with verified source excerpts' : 'Extracted sources imported')});
    persist(); render();
    document.dispatchEvent(new CustomEvent('trustory:case-selected', {detail:{id:activeId}}));
  };

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (saved) {
      if (!Array.isArray(saved.imported) || saved.imported.length > 10-bundled.length) throw new Error('Invalid saved case library.');
      if(saved.overrides!==undefined){if(!Array.isArray(saved.overrides)||saved.overrides.length>bundled.length)throw new Error('Invalid saved case updates.');for(const raw of saved.overrides){const item=C.validateCase(raw),i=cases.findIndex(c=>c.id===item.id);if(i<0)throw new Error('Unknown updated case.');cases[i]=item;}}
      const ids = new Set(cases.map(c=>c.id));
      for (const input of saved.imported) {
        const item=C.validateCase(input);
        if(ids.has(item.id)) throw new Error('Duplicate saved case ID.');
        ids.add(item.id); cases.push(item);
      }
      if(cases.some(c=>c.id===saved.activeId)) activeId=saved.activeId;
      for(const c of cases) reviews[c.id]=C.validateReview(saved.reviews?.[c.id],c);
      if (Array.isArray(saved.localEvidence)) localEvidence = saved.localEvidence.filter(r => r && typeof r.id === 'string' && typeof r.caseId === 'string' && cases.some(c=>c.id===r.caseId)).slice(-100).map(r=>r.status==='Processing'?{...r,status:'Failed',error:'Processing was interrupted. Check AWS job status before retrying.'}:r);
    }
  } catch (error) {
    cases=[...bundled]; reviews={}; persistenceOkay=false;
    notify(`Saved review could not be read. Working in memory; export before leaving. ${error.message}`);
  }
  const current = () => cases.find(c=>c.id===activeId);
  const review = () => reviews[activeId] || (reviews[activeId]=C.validateReview(null,current()));
  function persist() {
    if(!persistenceOkay) { $('saveStatus').textContent='Memory only · export before leaving'; return; }
    try {
      // localEvidence is kept here too; previously the module view wrote it separately and the next save dropped it.
      localStorage.setItem(storageKey,JSON.stringify({imported:cases.filter(c=>!bundled.some(b=>b.id===c.id)),reviews,localEvidence,activeId,overrides:cases.filter(c=>bundled.some(b=>b.id===c.id&&JSON.stringify(b)!==JSON.stringify(c)))}));
      $('saveStatus').textContent='Saved on this device';
      document.dispatchEvent(new CustomEvent('trustory:state'));
    } catch {
      persistenceOkay=false; $('saveStatus').textContent='Storage unavailable · export before leaving';
      notify('Browser storage is unavailable or full. Review is in memory. Export a bundle to keep it.');
    }
  }
  function audit(action) {
    review().audit.push({at:new Date().toISOString(),action});
    review().audit=review().audit.slice(-200); persist();
  }
  function renderCases() {
    const query=$('caseSearch').value.trim().toLowerCase();
    const visible=cases.filter(c=>`${c.title} ${c.kind} ${c.id}`.toLowerCase().includes(query));
    $('caseCount').textContent=String(cases.length);
    $('casePicker').innerHTML=cases.map(c=>`<option value="${escape(c.id)}" ${c.id===activeId?'selected':''}>${escape(c.title)}</option>`).join('');
    $('caseList').innerHTML=visible.length ? visible.map(c=>{const total=C.compareCase(c).length;const reviewed=Object.values(reviews[c.id]?.decisions||{}).filter(d=>d!=='unreviewed').length;return `<button type="button" class="case-item ${c.id===activeId?'active':''}" data-case="${escape(c.id)}" aria-pressed="${c.id===activeId}"><span class="case-item-top">${icon('folder')}<span>TS-${String(cases.indexOf(c)+1).padStart(3,'0')}</span>${total?`<span class="case-pending">${Math.max(0,total-reviewed)} to review</span>`:''}</span><strong>${escape(c.title)}</strong><small>${c.statements.length} statements <span aria-hidden="true">/</span> ${escape(c.kind)}</small></button>`;}).join('') : '<p class="no-cases">No matching cases.</p>';
    icons();
  }
  function renderMetrics() {
    const findings=C.compareCase(current());
    $('sourceCount').textContent=current().statements.length;
    $('conflictCount').textContent=findings.length;
    $('findingBadge').textContent=findings.length;
    const count=findings.filter(f=>review().decisions[f.id] && review().decisions[f.id]!=='unreviewed').length;
    $('reviewedCount').textContent=count;
    $('reviewProgress').textContent=findings.length?`${count} of ${findings.length} reviewed`:'No comparison findings';
  }
  function renderStatements() {
    $('statementList').innerHTML=current().statements.map((s,i)=>`<button type="button" class="statement-card ${s.id===selectedId?'selected':''}" data-statement="${escape(s.id)}" aria-pressed="${s.id===selectedId}"><span class="source-chip ${['mint-chip','coral-chip','blue-chip'][i%3]}">${String.fromCharCode(65+i)}</span><span><strong>${escape(s.label)}</strong><span class="statement-type">${escape(s.type)}</span></span><p>${escape(s.segments[0].text)}</p><span class="statement-end">${escape(s.segments[0].cue)} · ${s.segments.length} segment${s.segments.length!==1?'s':''}${icon('arrow-up-right')}</span></button>`).join('');
    renderInspector();
  }
  function markConfidence() {
    let low=0;
    document.querySelectorAll('#statementInspector .word').forEach(word=>{const flagged=Number(word.dataset.confidence)<threshold;word.classList.toggle('low-confidence',flagged);if(flagged)low++;});
    if($('lowWordCount'))$('lowWordCount').textContent=`${low} word${low===1?'':'s'} flagged in this source.`;
  }
  function renderInspector() {
    const s=current().statements.find(x=>x.id===selectedId);
    const hasWords=s?.segments.some(seg=>seg.words?.length);
    if(!s) {$('statementInspector').innerHTML='<p class="media-note">No statements yet. Add and process evidence to create transcripts.</p>';return;}
    $('statementInspector').innerHTML=`<div class="inspector-header"><h4>${escape(s.label)}</h4><span class="inspector-type">SOURCE ${String.fromCharCode(65+current().statements.indexOf(s))}</span></div>${s.processing?'<p class="media-note">Automatic transcript. Verify it against playback. Speaker identity is not established.</p>':''}${hasWords?`<div class="confidence-control"><label for="confidenceThreshold">Flag words below <output id="thresholdValue">${Math.round(threshold*100)}%</output> recognition confidence</label><input id="confidenceThreshold" type="range" min="0.5" max="0.99" step="0.01" value="${threshold}"><p>Amazon Transcribe confidence describes how certain the transcriber is of each word. It does not measure whether the statement is accurate. <span id="lowWordCount"></span></p></div>`:''}<div class="transcript">${s.segments.map((seg,i)=>`<div class="segment" id="segment-${i}"><button type="button" data-seek="${i}" title="Inspect source time cue">${escape(seg.cue)}${seg.end!==undefined?'–'+C.formatTime(seg.end):''}</button><p>${seg.words?.length?seg.words.map((w,k)=>`<span class="word" data-word="${i}:${k}" data-start="${w.start}" data-end="${w.end}" data-confidence="${w.probability}" title="${escape(w.text)} · recognition confidence ${(w.probability*100).toFixed(1)}%">${escape(w.text)}</span>`).join(' '):escape(seg.text)}</p><small>${escape(seg.speaker || s.speaker)}${seg.confidence!==undefined ? ` · OCR line confidence ${(seg.confidence*100).toFixed(1)}%${seg.needsReview?' · needs review':''}` : ''}</small></div>`).join('')}</div><div class="media-toolbar"><button type="button" class="button subtle" id="attachButton">${icon('paperclip')}Attach local media</button></div><div id="mediaArea" class="media-area"></div><label class="review-label" for="reviewNotes">Reviewer notes</label><textarea class="review-notes" id="reviewNotes" maxlength="8000" placeholder="Add context for your review...">${escape(review().notes[s.id] || '')}</textarea>`;
    renderMedia();markConfidence();
    $('confidenceThreshold')?.addEventListener('input',event=>{threshold=Number(event.target.value);$('thresholdValue').textContent=`${Math.round(threshold*100)}%`;try{localStorage.setItem(thresholdKey,String(threshold));}catch{}markConfidence();});
    $('statementInspector').querySelector('.transcript').addEventListener('click',event=>{
      const word=event.target.closest('.word');const player=$('mediaArea').querySelector('video,audio');
      if(!word||!player)return;player.currentTime=Number(word.dataset.start);player.play().catch(()=>{});
    });
    const back=document.createElement('button');back.id='returnComparison';back.type='button';back.className='button subtle return-comparison';back.innerHTML=`${icon('arrow-left')}Back to comparison`;back.hidden=!referenceContext;
    back.addEventListener('click',()=>{setTab('findings');renderFindings();const target=$('findingList').children[referenceContext.index];target?.querySelector('[data-decision]')?.focus();});
    $('statementInspector').prepend(back);
    $('reviewNotes').addEventListener('input',event=>{review().notes[s.id]=event.target.value;persist();});
    $('reviewNotes').addEventListener('change',()=>audit(`Notes updated: ${s.id}`));
    $('attachButton').addEventListener('click',()=>{attachmentTarget={caseId:activeId,statementId:selectedId};$('mediaInput').click();});
    document.querySelectorAll('[data-seek]').forEach(button=>button.addEventListener('click',()=>{
      const seg=s.segments[Number(button.dataset.seek)], player=$('mediaArea').querySelector('video,audio');
      if(!player) return notify(`Source cue: ${seg.cue}. No media is attached.`);
      if(s.type!=='Authored transcript' && s.type!=='amazon-transcribe' && s.processing?.engine!=='amazon-transcribe' && seg.cue!==C.formatTime(seg.start)) return notify('This is a document or mission time cue, not an aligned media offset.');
      if(!Number.isFinite(player.duration) || seg.start>player.duration) return notify('That time cue is outside the attached media duration.');
      player.currentTime=seg.start; player.focus();
    }));
    icons();
  }
  function renderMedia() {
    const entry=media.get(`${activeId}/${selectedId}`), area=$('mediaArea');
    area.replaceChildren();
    if(!entry) { area.innerHTML='<p class="media-note">Attach the original recording for session-only playback. The browser does not transcribe media.</p>';return; }
    const player=document.createElement(entry.type.startsWith('video/')?'video':'audio');
    player.controls=true;player.preload='metadata';player.src=entry.url;player.setAttribute('aria-label',`Local media: ${entry.name}`);
    player.addEventListener('error',()=>notify('This media format could not be decoded by the browser. Try MP4 (H.264/AAC), MP3, or WAV.'));
    player.addEventListener('timeupdate',()=>{
      const t=player.currentTime;
      document.querySelectorAll('#statementInspector .word').forEach(word=>word.classList.toggle('speaking',t>=Number(word.dataset.start)&&t<=Number(word.dataset.end)+.05));
    });
    const note=document.createElement('p');note.className='media-note';note.textContent=`${entry.name} · ${(entry.size/1048576).toFixed(1)} MB · session only${entry.sha256?' · SHA-256 recorded':' · hash unavailable'}`;
    area.append(player,note);
  }
  function renderFindings() {
    const findings=C.compareCase(current());
    if(!findings.length) { $('findingList').innerHTML=`<div class="empty-state">${icon('files')}<h4>No comparison findings</h4><p>${current().meta?.awsComparison ? 'Bedrock returned no supported comparisons. Review the sources for missing context.' : 'Run Bedrock comparison to assess extracted text, or supply annotated claims.'}</p></div>`;icons();return; }
    const labels={'unreviewed':'Not reviewed','needs-context':'Needs context','confirmed-difference':'Difference confirmed','dismissed':'Dismissed'};
    const filter=$('findingFilter').value;
    const quote=(text,value)=>{const start=text.toLowerCase().indexOf(value.toLowerCase());return start<0?escape(text):`${escape(text.slice(0,start))}<mark>${escape(text.slice(start,start+value.length))}</mark>${escape(text.slice(start+value.length))}`;};
    $('findingList').innerHTML=findings.map((f,i)=>{
      const decision=review().decisions[f.id]||'unreviewed';
      if(filter==='unreviewed'&&decision!=='unreviewed'||filter==='reviewed'&&decision==='unreviewed')return '';
      return `<article class="finding"><div class="finding-top"><div><span class="finding-number">Difference ${i+1}</span><h4>${escape(f.event)}: ${escape(f.property)}</h4></div><span class="finding-status" data-status="${decision}">${labels[decision]}</span></div><div class="finding-body"><div class="finding-pair">${f.refs.map((ref,r)=>`<section class="source-comparison"><div class="source-heading"><span class="source-chip">${String.fromCharCode(65+current().statements.findIndex(s=>s.id===ref.statementId))}</span><div><h5>${escape(ref.label)}</h5><p>${escape(ref.speaker)}</p></div><span class="source-cue">${escape(ref.cue)}</span></div><blockquote class="source-quote">${quote(ref.text,ref.value)}</blockquote><div class="source-value"><span>Annotated ${escape(f.property)}</span><strong>${escape(ref.value)}</strong></div><button class="claim-reference button" type="button" data-reference="${i}" data-ref-side="${r}">View statement ${icon('arrow-up-right')}</button></section>`).join('')}</div><aside class="finding-review" aria-label="Review difference ${i+1}"><h5>Review</h5><div class="finding-decision"><label for="decision-${i}">Decision</label><select id="decision-${i}" data-decision="${i}">${C.decisions.map(d=>`<option value="${d}" ${d===decision?'selected':''}>${labels[d]}</option>`).join('')}</select></div><label for="rationale-${i}">Review note</label><textarea id="rationale-${i}" data-rationale="${i}" maxlength="8000" placeholder="Reason for the decision or follow-up needed">${escape(review().rationales[f.id]||'')}</textarea></aside></div></article>`;
    }).join('')||'<div id="filteredEmpty" class="empty-state"><h4>No differences in this view</h4><p>Choose another review status to see the remaining differences.</p></div>';
    document.querySelectorAll('[data-decision]').forEach(select=>select.addEventListener('change',()=>{
      const f=findings[Number(select.dataset.decision)];review().decisions[f.id]=select.value;
      audit(`Decision: ${f.event} / ${f.property} -> ${select.value}`);renderMetrics();renderCases();
      const badge=select.closest('.finding').querySelector('.finding-status');badge.textContent=labels[select.value];badge.dataset.status=select.value;
      if(filter!=='all'){renderFindings();$('findingFilter').focus();}
    }));
    document.querySelectorAll('[data-rationale]').forEach(input=>{
      const f=findings[Number(input.dataset.rationale)];
      input.addEventListener('input',()=>{review().rationales[f.id]=input.value;persist();});
      input.addEventListener('change',()=>audit(`Review note updated: ${f.event} / ${f.property}`));
    });
    document.querySelectorAll('[data-reference]').forEach(button=>button.addEventListener('click',()=>{
      const ref=findings[Number(button.dataset.reference)].refs[Number(button.dataset.refSide)];
      referenceContext={index:Number(button.dataset.reference)};
      selectedId=ref.statementId;renderStatements();setTab('statements');
      const segment=document.getElementById(`segment-${ref.segmentIndex}`);segment.classList.add('source-focus');segment.tabIndex=-1;segment.focus({preventScroll:true});
      segment.scrollIntoView({behavior:reduced.matches||paused?'instant':'smooth',block:'center'});
    }));
    icons();
  }
  function renderTimeline() {
    $('timelineList').innerHTML=current().statements.map(s=>`<div class="timeline-group"><h4>${escape(s.label)} · ${escape(s.speaker)}</h4>${[...s.segments].sort((a,b)=>a.start-b.start).map(seg=>`<div class="timeline-event"><span>${escape(seg.cue)}</span><p>${escape(seg.text)}</p></div>`).join('')}</div>`).join('');
  }
  function renderSources() {
    $('sourceLedger').innerHTML=current().sources.map(s=>`<div class="source-record"><h4>${escape(s.title)}</h4><p>${escape(s.detail)}</p>${s.url?`<a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">Open original source ${icon('arrow-up-right')}</a>`:''}</div>`).join('');
    for (const finding of current().meta?.awsComparison?.findings || []) {
      if (finding.relation !== 'agreement') continue;
      const section = document.createElement('section');
      const heading = document.createElement('h4'); heading.textContent = 'Bedrock agreement'; section.append(heading);
      const reason = document.createElement('p'); reason.textContent = finding.reason; section.append(reason);
      for (const ref of finding.refs) {
        const statement = current().statements.find(s => s.id === ref.statementId);
        const quote = document.createElement('blockquote'); quote.textContent = `${statement.label} / ${statement.segments[ref.segmentIndex].cue}: ${ref.quote}`; section.append(quote);
      }
      $('sourceLedger').append(section);
    }
    $('auditList').innerHTML=review().audit.length ? [...review().audit].reverse().map(a=>`<li><time datetime="${escape(a.at)}">${escape(new Date(a.at).toLocaleString())}</time>${escape(a.action)}</li>`).join('') : '<li>No local review activity yet.</li>';
    icons();
  }
  function setTab(name, focus=false) {
    activeTab=name;
    document.querySelectorAll('[data-tab]').forEach(button=>{
      const on=button.dataset.tab===name;button.setAttribute('aria-selected',String(on));button.tabIndex=on?0:-1;
      $(`panel-${button.dataset.tab}`).hidden=!on;
      if(on && focus) button.focus();
    });
    if(name==='sources') renderSources();
  }
  function render() {
    $('caseTitle').textContent=current().title;$('caseSummary').textContent=current().summary;$('caseKind').textContent=current().kind;$('caseId').textContent=`TS-${String(cases.indexOf(current())+1).padStart(3,'0')}`;
    const method = document.querySelector('.comparison-method');
    if (method) method.textContent = current().meta?.awsComparison ? 'Amazon Bedrock suggestions with source-verified quotations. Review each comparison.' : 'Comparison uses the supplied annotated claims. AWS processing can compare extracted source text.';
    renderCases();renderMetrics();renderStatements();renderFindings();renderTimeline();renderSources();setTab(activeTab);
    $('saveStatus').textContent=persistenceOkay?'Local review ready':'Memory only · export before leaving';
    document.dispatchEvent(new CustomEvent('trustory:case-selected',{detail:{id:activeId}}));
  }
  $('caseList').addEventListener('click',event=>{
    const button=event.target.closest('[data-case]');if(!button) return;
    activeId=button.dataset.case;selectedId=current().statements[0]?.id;referenceContext=null;$('findingFilter').value='all';render();
  });
  $('caseSearch').addEventListener('input',renderCases);
  $('casePicker').addEventListener('change',event=>{
    activeId=event.target.value;selectedId=current().statements[0]?.id;referenceContext=null;$('findingFilter').value='all';render();
  });
  $('statementList').addEventListener('click',event=>{
    const button=event.target.closest('[data-statement]');if(!button) return;
    selectedId=button.dataset.statement;renderStatements();
  });
  document.querySelectorAll('[data-tab]').forEach(button=>{
    button.addEventListener('click',()=>setTab(button.dataset.tab));
    button.addEventListener('keydown',event=>{
      const tabs=[...document.querySelectorAll('[data-tab]')],index=tabs.indexOf(button);
      let next;
      if(event.key==='ArrowRight') next=(index+1)%tabs.length;
      if(event.key==='ArrowLeft') next=(index-1+tabs.length)%tabs.length;
      if(event.key==='Home') next=0;if(event.key==='End') next=tabs.length-1;
      if(next!==undefined){event.preventDefault();setTab(tabs[next].dataset.tab,true);}
    });
  });
  $('exportButton').addEventListener('click',()=>{
    audit('Case and review bundle exported');
    const attachments=current().statements.flatMap(s=>{const entry=media.get(`${activeId}/${s.id}`);return entry?[{statementId:s.id,name:entry.name,size:entry.size,type:entry.type,sha256:entry.sha256}]:[];});
    const bundle={schemaVersion:1,exportedAt:new Date().toISOString(),case:current(),findings:C.compareCase(current()),review:review(),registeredEvidence:localEvidence.filter(e=>e.caseId===activeId),attachments,limitations:'Comparison provenance is recorded in case metadata. Automatic transcripts can contain errors. No authenticity result or credibility score. Media bytes excluded; local history is editable.'};
    const url=URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=`trustory-${activeId}-review.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Case bundle exported. Media files are not included.');
  });
  $('reportButton').addEventListener('click',()=>{
    const c=current(),r=review(),findings=C.compareCase(c);
    const labels={'unreviewed':'Not reviewed','needs-context':'Needs context','confirmed-difference':'Difference confirmed','dismissed':'Dismissed'};
    $('reportContent').innerHTML=`<p class="report-meta">${escape(c.kind)} / ${escape(new Date().toLocaleString())}</p><h3>${escape(c.title)}</h3><p>${escape(c.summary)}</p><h4>Comparison review</h4>${findings.length?findings.map(f=>`<section class="report-finding"><h5>${escape(f.event)} / ${escape(f.property)}</h5><p>Reviewer decision: <strong>${labels[r.decisions[f.id]||'unreviewed']}</strong></p><p>Rationale: ${escape(r.rationales[f.id]||'Not recorded.')}</p>${f.refs.map(ref=>{const s=c.statements.find(item=>item.id===ref.statementId);return `<p>${escape(ref.label)} / ${escape(ref.speaker)} / ${escape(ref.cue)}</p><blockquote>${escape(s.segments[ref.segmentIndex].text)}</blockquote>`;}).join('')}</section>`).join(''):'<p>No annotated comparison candidates. This does not establish consistency or completeness.</p>'}<h4>Statement notes</h4>${c.statements.map(s=>`<section><h5>${escape(s.label)}</h5><p class="report-note">${escape(r.notes[s.id]||'No reviewer note recorded.')}</p></section>`).join('')}<h4>Sources</h4>${c.sources.map(s=>`<p><strong>${escape(s.title)}</strong><br>${escape(s.detail)}${s.url?`<br>${escape(s.url)}`:''}</p>`).join('')}<h4>Scope and handling</h4><p>${c.meta?.awsComparison ? 'Comparison generated by Amazon Bedrock with verified source quotations.' : 'Comparison uses human-annotated claims.'} Verify any imported automatic transcript against its recording. Differences do not establish deception or credibility. No agency evidence is bundled. Media files are excluded. Browser-local history is editable, not a certified chain of custody.</p>`;
    audit('Review report opened');$('reportDialog').showModal();
  });
  $('printReport').addEventListener('click',()=>window.print());
  $('findingFilter').addEventListener('change',renderFindings);
  $('importButton').addEventListener('click',()=>$('importInput').click());
  $('mobileImportButton').addEventListener('click',()=>$('importInput').click());
  $('importInput').addEventListener('change',async event=>{
    const file=event.target.files[0];event.target.value='';if(!file)return;
    try {
      if(file.size>2*1024*1024) throw new Error('Case JSON exceeds the 2 MB limit.');
      const payload=JSON.parse(await file.text());
      if(payload.schemaVersion!==undefined && payload.schemaVersion!==1) throw new Error('Unsupported bundle schema version.');
      const item=C.validateCase(payload.case || payload);let existing=cases.find(c=>c.id===item.id),restoredCopy=false;
      if(existing && JSON.stringify(existing)!==JSON.stringify(item)){item.meta.importedFromCaseId=item.id;item.id=`import-${crypto.randomUUID()}`;existing=undefined;restoredCopy=true;}
      const evidence=payload.registeredEvidence===undefined?null:window.TruStoryWorkflow.restoreEvidence(payload.registeredEvidence,item.id);
      if(!existing && cases.length>=10) throw new Error('The prototype is limited to 10 cases.');
      const old=reviews[item.id];
      if(existing && old && (Object.keys(old.notes).length || Object.keys(old.rationales).length || Object.keys(old.decisions).length) && payload.review && !window.confirm('Replace the saved review for this case with the imported review?'))return;
      if(evidence){const keep=localEvidence.filter(e=>e.caseId!==item.id);if(keep.length+evidence.length>100)throw new Error('Evidence registry is full.');localEvidence=[...keep,...evidence];}
      if(!existing)cases.push(item);
      if(payload.review)reviews[item.id]=C.validateReview(payload.review,item);
      activeId=item.id;selectedId=item.statements[0]?.id;referenceContext=null;activeTab='findings';$('findingFilter').value='all';audit(`Imported case JSON: ${file.name}`);render();notify(restoredCopy?'Restored as a new investigation because the original case ID already exists.':'Case imported and validated. No file was uploaded.');
    }catch(error){notify(`Import failed: ${error.message}`);}
  });
  $('mediaInput').addEventListener('change',async event=>{
    const file=event.target.files[0],target=attachmentTarget;event.target.value='';if(!file||!target)return;
    try {
      if(!/^(audio|video)\//.test(file.type))throw new Error('Choose an audio or video file.');
      if(file.size>100*1024*1024)throw new Error('Media exceeds the 100 MB prototype limit.');
      const bytes=await file.arrayBuffer();
      const sha256=window.crypto?.subtle ? [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('') : '';
      const statement=cases.find(c=>c.id===target.caseId)?.statements.find(s=>s.id===target.statementId);
      if(!statement)throw new Error('The target statement is no longer available.');
      const expected=statement.processing?.inputSha256||(cases.find(c=>c.id===target.caseId)?.meta.extractions||[]).find(e=>e.sourceId===statement.sourceId)?.sha256;
      if(expected && sha256!==expected)throw new Error('This file does not match the transcript source. Attach the original recording.');
      const key=`${target.caseId}/${target.statementId}`,previous=media.get(key);if(previous)URL.revokeObjectURL(previous.url);
      media.set(key,{url:URL.createObjectURL(file),name:file.name,size:file.size,type:file.type,sha256});
      const targetReview=reviews[target.caseId] || (reviews[target.caseId]=C.validateReview(null,cases.find(c=>c.id===target.caseId)));
      targetReview.audit.push({at:new Date().toISOString(),action:`Local media attached: ${target.statementId}; ${file.name}; ${file.size} bytes; SHA-256 ${sha256||'unavailable'}`});targetReview.audit=targetReview.audit.slice(-200);persist();
      if(activeId===target.caseId && selectedId===target.statementId)renderMedia();document.dispatchEvent(new CustomEvent("trustory:media",{detail:target}));notify('Media attached on this device for this session only.');
    }catch(error){notify(`Attachment failed: ${error.message}`);}
  });
  document.querySelectorAll('[data-open]').forEach(button=>button.addEventListener('click',() => $(button.dataset.open).showModal()));
  document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
  $('awsCheckButton').addEventListener('click',async()=>{
    if(location.protocol==='file:') { $('awsState').textContent='Open the localhost preview to check AWS. Offline review remains available here.';return; }
    const button=$('awsCheckButton');button.disabled=true;$('awsState').textContent='Checking the local AWS SSO session...';
    try {
      const response=await fetch('/api/aws/status',{cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw new Error('Check unavailable');
      const status=await response.json();
      $('awsState').textContent=status.connected ? `Connected · ${status.role} · ${status.region}. AWS session ready. Open AWS processing to extract sources or compare statements.` : status.message || 'AWS is not connected. Offline review remains available.';
    }catch{ $('awsState').textContent='AWS check unavailable. Offline review remains available; no cloud processing was started.'; }
    finally {button.disabled=false;}
  });
  $('clearButton').addEventListener('click',()=>{$('settingsDialog').close();$('confirmDialog').showModal();});
  $('confirmClearButton').addEventListener('click',()=>{
    try{localStorage.removeItem(storageKey);persistenceOkay=true;}catch{persistenceOkay=false;}
    media.forEach(entry=>URL.revokeObjectURL(entry.url));media.clear();evidenceFiles.clear();cases=[...bundled];reviews={};localEvidence=[];activeId=defaultCase.id;selectedId=defaultCase.statements[0]?.id;referenceContext=null;activeTab='findings';$('caseSearch').value='';$('confirmDialog').close();render();notify(persistenceOkay?'Local reviews cleared.':'Memory cleared, but browser storage could not be cleared.');
  });
  $('presentationButton').addEventListener('click',()=>{
    const on=document.body.classList.toggle('presentation');$('presentationButton').setAttribute('aria-pressed',String(on));$('presentationButton').setAttribute('aria-label',on?'Exit focus mode':'Focus mode');$('presentationButton').title=on?'Exit focus mode':'Focus mode';
    $('presentationButton').innerHTML=icon(on?'minimize':'maximize');icons();$('workspace').scrollIntoView({behavior:'instant'});
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduced.matches;
  function motionState(){
    document.body.classList.toggle('motion-paused',paused);
    $('motionToggle').checked=!paused;
  }
  $('motionToggle').addEventListener('change',()=>{paused=!$('motionToggle').checked;motionState();});
  reduced.addEventListener('change',()=>{paused=reduced.matches;motionState();});
  const updateNetwork=()=>{$('offlineLabel').textContent=navigator.onLine?'Local workspace':'Offline workspace';};
  window.addEventListener('online',updateNetwork);window.addEventListener('offline',updateNetwork);
  if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
    navigator.serviceWorker.register('./sw.js').then(async()=>{
      await navigator.serviceWorker.ready;$('cacheStatus').textContent='Offline shell installed. Bundled cases remain available without a network.';
    }).catch(()=>{$('cacheStatus').textContent='Offline cache could not install. Keep the local folder or server available.';});
  }
  // Shared state API for the module workspaces (modules.js). One source of truth: modules read live state
  // and write through these functions, which validate, audit and persist exactly like the casework view.
  const reviewFor = caseId => { const item = cases.find(c => c.id === caseId); if (!item) throw new Error('Unknown case.'); return reviews[caseId] || (reviews[caseId] = C.validateReview(null, item)); };
  const pushAudit = (caseId, action) => { const r = reviewFor(caseId); r.audit.push({at: new Date().toISOString(), action}); r.audit = r.audit.slice(-200); };
  const evidenceFiles=new Map();
  C.evidenceFile=(caseId,id)=>evidenceFiles.get(`${caseId}/${id}`)||null;
  C.registerFiles=async(caseId,files)=>{
    if(!cases.some(c=>c.id===caseId))throw new Error('Unknown case.');
    for(const file of files){
      if(file.size>25*1024*1024)throw new Error(`${file.name} exceeds 25 MB.`);
      const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');
      let record=localEvidence.find(e=>e.caseId===caseId&&e.sha256===sha256);
      if(!record){record={id:`e-${crypto.randomUUID()}`,caseId,displayName:file.name,filename:file.name,sourceType:file.type||'Local file',fileType:file.type,size:file.size,sha256,status:'Registered',processing:'Not processed',uploadedAt:new Date().toISOString()};C.addEvidence(record);}
      evidenceFiles.set(`${caseId}/${record.id}`,file);
    }
    document.dispatchEvent(new CustomEvent('trustory:evidence',{detail:{caseId}}));
  };
  C.updateEvidence=(caseId,id,patch)=>{const e=localEvidence.find(e=>e.id===id&&e.caseId===caseId);if(!e)throw new Error('Unknown evidence.');Object.assign(e,patch);pushAudit(caseId,`Evidence ${e.filename}: ${e.status}`);persist();document.dispatchEvent(new CustomEvent('trustory:evidence',{detail:{caseId}}));};
  C.storageKey = storageKey;
  C.isDemoWorkspace = demoWorkspace;
  C.isHumanWorkspace = ['human','ami-tests','ami-live'].includes(params.get('workspace'));
  C.state = () => ({cases, reviews, activeId, localEvidence, persistenceOkay});
  C.selectCase = id => { if (!cases.some(c => c.id === id) || id === activeId) return; activeId = id; selectedId = current().statements[0]?.id; referenceContext = null; render(); };
  C.decide = (caseId, findingId, value) => {
    const item = cases.find(c => c.id === caseId), finding = C.compareCase(item).find(f => f.id === findingId);
    if (!finding || !C.decisions.includes(value)) throw new Error('Unknown finding or decision.');
    reviewFor(caseId).decisions[findingId] = value;
    pushAudit(caseId, `Decision: ${finding.event} / ${finding.property} -> ${value}`); persist();
    if (caseId === activeId) { renderFindings(); renderMetrics(); } renderCases();
  };
  C.setRationale = (caseId, findingId, text, commit = false) => {
    const item = cases.find(c => c.id === caseId), finding = C.compareCase(item).find(f => f.id === findingId);
    if (!finding) throw new Error('Unknown finding.');
    reviewFor(caseId).rationales[findingId] = String(text).slice(0, 8000);
    if (commit) pushAudit(caseId, `Review note updated: ${finding.event} / ${finding.property}`);
    persist(); if (caseId === activeId && commit) renderFindings();
  };
  C.setNote = (caseId, statementId, text, commit = false) => {
    reviewFor(caseId).notes[statementId] = String(text).slice(0, 8000);
    if (commit) pushAudit(caseId, `Notes updated: ${statementId}`);
    persist();
  };
  C.attachProcessedMedia=(caseId,statementId,file,sha256)=>{const key=`${caseId}/${statementId}`,previous=media.get(key);if(previous)URL.revokeObjectURL(previous.url);media.set(key,{url:URL.createObjectURL(file),name:file.name,size:file.size,type:file.type,sha256});document.dispatchEvent(new CustomEvent('trustory:media',{detail:{caseId}}));};
  C.media = (caseId, statementId) => media.get(`${caseId}/${statementId}`) || null;
  C.attachMedia = (caseId, statementId) => { attachmentTarget = {caseId, statementId}; $('mediaInput').click(); };
  C.addEvidence = record => { localEvidence.push(record); localEvidence = localEvidence.slice(-100); pushAudit(record.caseId, `Local evidence registered: ${record.filename}; ${record.size} bytes; SHA-256 ${record.sha256}`); persist(); };
  C.exportCase = id => { C.selectCase(id); $('exportButton').click(); };
  C.openReport = id => { C.selectCase(id); $('reportButton').click(); };
  C.resetReviews = () => { $('confirmClearButton').click(); };
  // Presentation hooks (same-origin embed). They only change what is displayed, never review data.
  C.showTab = name => setTab(name);
  C.showStatement = id => { if(!current().statements.some(st=>st.id===id)) return; selectedId=id; renderStatements(); setTab('statements'); };
  async function bootDemoWorkspace() {
    const response = await fetch('/assets/demo/replay.json', {cache:'no-cache'});
    if (!response.ok) throw new Error('Replay bundle unavailable.');
    const bundle = await response.json();
    const item = C.validateCase(bundle.case);
    if (!cases.some(c=>c.id===item.id)) {
      if (cases.length >= 10) throw new Error('Demo workspace is full. Reset it from the presentation.');
      cases.push(item); reviews[item.id]=C.validateReview(null,item);
      reviews[item.id].audit.push({at:new Date().toISOString(),action:`Replay case loaded: genuine responses captured ${bundle.capturedAt} on synthetic evidence. Not a live AWS run.`});
      persist();
    }
    activeId=item.id; selectedId=item.statements[0]?.id; render();
    // Bundled synthetic recordings are attached only when their bytes match the transcript's recorded SHA-256.
    for (const entry of bundle.items) {
      const statement=item.statements.find(st=>st.id===entry.id);
      if (!statement?.processing) continue;
      try {
        const blob = await (await fetch(`/assets/demo/evidence/${encodeURIComponent(entry.file)}`)).blob();
        const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');
        if (sha256!==statement.processing.inputSha256) continue;
        const type = blob.type || ({mp4:'video/mp4',wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4'}[entry.file.split('.').pop()]||'');
        media.set(`${item.id}/${statement.id}`,{url:URL.createObjectURL(type===blob.type?blob:new Blob([blob],{type})),name:entry.file,size:blob.size,type,sha256});
      } catch { /* Media stays unattached; the transcript remains reviewable. */ }
    }
    if (activeId===item.id) renderMedia();
    document.dispatchEvent(new CustomEvent("trustory:media",{detail:{caseId:item.id}}));
    document.dispatchEvent(new CustomEvent('trustory:demo-ready',{detail:{id:item.id}}));
  }
  render();updateNetwork();motionState();
  if (demoWorkspace) bootDemoWorkspace().catch(error=>notify(`Demo workspace: ${error.message}`));
})();
