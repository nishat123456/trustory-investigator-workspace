(() => {
  'use strict';
  const C = window.TruStory;
  const $ = id => document.getElementById(id);
  let busy = false;
  const status = text => { $('cloudStatus').textContent = text; };
  const lock = value => {busy = value; $('cloudExtract').disabled = value; $('cloudCompare').disabled = value;};
  async function job(kind, input) {
    const configResponse = await fetch('/api/aws/config', {cache:'no-store'});
    if (!configResponse.ok) throw new Error('Start the updated local TruStory server to use AWS.');
    const config = await configResponse.json();
    const response = await fetch(`/api/aws/${kind}`, {method:'POST', headers:{'Content-Type':'application/json','X-TruStory-Token':config.token}, body:JSON.stringify(input)});
    const created = await response.json();
    if (!response.ok) throw new Error(created.error || 'AWS job could not start.');
    for (let attempt = 0; attempt < 420; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      const poll = await fetch(`/api/aws/jobs/${created.id}`, {cache:'no-store'});
      const result = await poll.json();
      if (!poll.ok || result.status === 'failed') throw new Error(result.error || 'AWS processing failed.');
      if (result.status === 'completed') return result.result;
    }
    throw new Error(`Job ${created.id} is still running. Check its status before retrying.`);
  }
  function fileData(file) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
      reader.readAsDataURL(file);
    });
  }
  function reportSource(result) {
    const item = document.createElement('p');
    item.textContent = `${result.name} — ${result.engine}, ${result.segments.length} source sections extracted${result.segments.some(s=>s.needsReview) ? '; low-confidence OCR needs review' : ''}.`;
    $('cloudResults').append(item);
  }
  $('loadAwsDemo').addEventListener('click', async () => {
    try {
      const response = await fetch('/assets/aws-demo/case.json');
      if (!response.ok) throw new Error('AWS demo bundle is unavailable.');
      C.importCloudCase(await response.json());
      status('Loaded the two synthetic recordings transcribed by Amazon Transcribe. Open Statements to review timestamps and attach the matching recordings from assets/aws-demo.');
    } catch(error) {status(error.message);}
  });
  $('cloudOpen').addEventListener('click', () => $('cloudDialog').showModal());
  $('cloudClose').addEventListener('click', () => $('cloudDialog').close());
  $('cloudExtract').addEventListener('click', async () => {
    if (busy) return;
    const files = [...$('cloudFiles').files], notes = $('cloudNotes').value.trim();
    if (files.length + Boolean(notes) < 2 || files.length + Boolean(notes) > 10) {status('Choose 2–10 sources, including an optional typed statement.');return;}
    if (files.some(file=>file.size>25*1024*1024)) {status('Each file must be 25 MB or smaller.');return;}
    lock(true); $('cloudResults').replaceChildren();
    const id = `aws-${crypto.randomUUID()}`, sources = [], statements = [], extractions = [];
    try {
      const inputs = [];
      for (const file of files) inputs.push({name:file.name,data:await fileData(file),speakerLabels:$('cloudSpeakers').checked,ocr:$('cloudOcr').checked});
      if (notes) inputs.push({name:'Typed statement',text:notes});
      for (const input of inputs) {
        status(`Extracting ${input.name}. Keep this window open while AWS processes the source.`);
        const result = await job('extract',input); reportSource(result);
        const sourceId = `source-${sources.length+1}`;
        extractions.push({sourceId,engine:result.engine,serviceJobId:result.jobId,sha256:result.sha256});
        sources.push({id:sourceId,title:result.name,detail:`Extracted with ${result.engine}. ${result.sha256 ? `SHA-256 ${result.sha256}. ` : ''}Human review required.`,url:''});
        statements.push({id:`statement-${statements.length+1}`,label:result.name,speaker:'Verify speaker against source',type:result.engine,sourceId,segments:result.segments});
      }
      C.importCloudCase({id,title:$('cloudCaseTitle').value.trim() || 'AWS source review',kind:'Public/synthetic AWS processing',summary:'Sources extracted for cross-statement review.',sources,statements,meta:{awsExtractedAt:new Date().toISOString(),extractions}});
      status('Sources imported. Review transcription and document text, then select Compare current case with Bedrock.');
    } catch(error) {status(error.message);}
    finally {lock(false);}
  });
  $('cloudCompare').addEventListener('click', async () => {
    if (busy) return;
    const current = structuredClone(C.getCloudCase ? C.getCloudCase() : C.getCurrentCase());
    lock(true); status(`Comparing ${current.title} in Amazon Bedrock…`);
    try {
      const result = await job('compare',current);
      C.importCloudCase({...current,meta:{...current.meta,awsComparison:result}});
      $('cloudResults').replaceChildren();
      for (const finding of result.findings) {
        const section = document.createElement('section');
        const title = document.createElement('h3'); title.textContent = finding.relation === 'agreement' ? 'Agreement' : 'Conflict candidate'; section.append(title);
        const reason = document.createElement('p'); reason.textContent = finding.reason; section.append(reason);
        for (const ref of finding.refs) {
          const statement = current.statements.find(s => s.id === ref.statementId);
          const quote = document.createElement('blockquote'); quote.textContent = `${statement.label}, ${statement.segments[ref.segmentIndex].cue}: “${ref.quote}”`; section.append(quote);
        }
        $('cloudResults').append(section);
      }
      status(`${result.findings.length} supported comparisons imported. Each quotation was checked against its source. Review the findings before using them.`);
    } catch(error) {status(error.message);}
    finally {lock(false);}
  });
})();
