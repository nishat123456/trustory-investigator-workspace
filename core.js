(function (root) {
  'use strict';
  const decisions = ['unreviewed', 'needs-context', 'confirmed-difference', 'dismissed'];
  function text(value, name, max = 4000) {
    if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(`${name}: expected nonempty text, at most ${max} characters.`);
    return value;
  }
  function identifier(value, name) {
    text(value, name, 80);
    if (value in Object.prototype) throw new Error(`${name}: reserved identifier.`);
    if (!/^[a-zA-Z0-9_-]+$/.test(value)) throw new Error(`${name}: use letters, numbers, hyphens or underscores.`);
    return value;
  }
  function formatTime(value) {
    return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
  }
  function validateCase(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected a JSON case object.');
    const item = { id: identifier(input.id, 'Case ID'), title: text(input.title, 'Title', 180), kind: text(input.kind, 'Kind', 100), summary: text(input.summary, 'Summary'), sources: [], statements: [], meta: {} };
    if (input.meta !== undefined) {
      if (!input.meta || typeof input.meta !== 'object' || Array.isArray(input.meta)) throw new Error('Case metadata must be an object.');
      const serialized = JSON.stringify(input.meta);
      if (serialized.length > 200000) throw new Error('Case metadata is too large.');
      item.meta = JSON.parse(serialized);
    }
    if (!Array.isArray(input.sources) || input.sources.length < (item.meta.draft === true ? 0 : 1) || input.sources.length > 20) throw new Error('Include 1-20 provenance sources.');
    for (const source of input.sources) {
      let url = '';
      if (source.url) {
        const parsed = new URL(source.url);
        if (parsed.protocol !== 'https:') throw new Error('Source links must use HTTPS.');
        url = parsed.href;
      }
      item.sources.push({ id: identifier(source.id, 'Source ID'), title: text(source.title, 'Source title', 250), detail: text(source.detail, 'Source detail'), url });
    }
    const ids = new Set(item.sources.map(s => s.id));
    if (ids.size !== item.sources.length) throw new Error('Duplicate source IDs.');
    if (!Array.isArray(input.statements) || input.statements.length < (item.meta.draft === true ? 0 : 2) || input.statements.length > 10) throw new Error('Include 2-10 statements.');
    let claimCount = 0;
    for (const statement of input.statements) {
      if (!ids.has(statement.sourceId)) throw new Error('Statement references a missing source.');
      const s = { id: identifier(statement.id, 'Statement ID'), label: text(statement.label, 'Statement label', 180), speaker: text(statement.speaker, 'Speaker', 180), type: text(statement.type, 'Statement type', 100), sourceId: statement.sourceId, segments: [] };
      if (statement.processing !== undefined) {
        const p = statement.processing;
        if (!p || !Number.isFinite(p.duration) || p.duration <= 0 || p.duration > 300 || typeof p.processedAt !== 'string' || !Number.isFinite(Date.parse(p.processedAt))) throw new Error('Invalid processing provenance.');
        if (p.engine === 'amazon-transcribe') {
          if (p.model !== 'standard' || p.language !== 'en-US' || p.region !== 'us-east-1' || p.speakerMethod !== 'anonymous-speaker-labels' || typeof p.jobId !== 'string' || !/^trustory-[a-f0-9-]{36}$/.test(p.jobId) || !/^[a-f0-9]{64}$/.test(p.inputSha256)) throw new Error('Invalid AWS processing provenance.');
          s.processing = {engine:p.engine,model:p.model,language:p.language,region:p.region,speakerMethod:p.speakerMethod,duration:p.duration,processedAt:p.processedAt,inputSha256:p.inputSha256,jobId:p.jobId};
        } else {
          if (p.engine !== 'openai-whisper' || p.model !== 'tiny.en' || p.language !== 'en' || p.speakerMethod !== 'unattributed') throw new Error('Invalid processing provenance.');
          for (const key of ['inputSha256', 'modelSha256', 'audioSha256']) if (typeof p[key] !== 'string' || !/^[a-f0-9]{64}$/.test(p[key])) throw new Error('Invalid processing provenance hash.');
          s.processing = {engine:p.engine, model:p.model, version:text(p.version,'Processing version',40), language:p.language, speakerMethod:p.speakerMethod, duration:p.duration, processedAt:p.processedAt, inputSha256:p.inputSha256, modelSha256:p.modelSha256, audioSha256:p.audioSha256};
        }
      }
      if (!Array.isArray(statement.segments) || statement.segments.length < 1 || statement.segments.length > 200) throw new Error('Include 1-200 segments per statement.');
      for (const segment of statement.segments) {
        if (!Number.isFinite(segment.start) || segment.start < 0 || segment.start > 864000) throw new Error('Invalid segment offset.');
        const seg = { start: segment.start, cue: text(segment.cue || formatTime(segment.start), 'Time cue', 80), text: text(segment.text, 'Segment text'), claims: [] };
        if (segment.speaker !== undefined) seg.speaker = text(segment.speaker, 'Segment speaker', 100);
        if (segment.confidence !== undefined) {
          if (!Number.isFinite(segment.confidence) || segment.confidence < 0 || segment.confidence > 1) throw new Error('Invalid extraction confidence.');
          seg.confidence = segment.confidence; seg.needsReview = segment.needsReview === true;
        }
        if (segment.end !== undefined) {
          if (!Number.isFinite(segment.end) || segment.end < segment.start || segment.end > (s.processing?.duration || 864000)) throw new Error('Invalid segment time range.');
          seg.end = segment.end;
        }
        if (s.processing && (seg.end === undefined || segment.start > s.processing.duration)) throw new Error('Processed segments require recording-backed time ranges.');
        if (segment.words !== undefined) {
          if (!Array.isArray(segment.words) || segment.words.length > 1000 || seg.end === undefined) throw new Error('Invalid word alignment.');
          seg.words = segment.words.map(word => {
            if (!word || !Number.isFinite(word.start) || !Number.isFinite(word.end) || word.start < seg.start - .1 || word.end < word.start || word.end > seg.end + .1 || !Number.isFinite(word.probability) || word.probability < 0 || word.probability > 1) throw new Error('Invalid word alignment.');
            return {start:word.start,end:word.end,text:text(word.text,'Word',250),probability:word.probability};
          });
        }
        if (!Array.isArray(segment.claims) || segment.claims.length > 30) throw new Error('Claims must be an array with at most 30 items.');
        claimCount += segment.claims.length;
        if (claimCount > 300) throw new Error('Include at most 300 annotated claims per case.');
        for (const c of segment.claims) seg.claims.push({event:text(c.event,'Event',180), property:text(c.property,'Property',120), value:text(c.value,'Value',500)});
        s.segments.push(seg);
      }
      item.statements.push(s);
    }
    if (new Set(item.statements.map(s => s.id)).size !== item.statements.length) throw new Error('Duplicate statement IDs.');
    if (item.meta.awsComparison) compareCase(item);
    return item;
  }
  function compareCase(item) {
    if (item.meta?.awsComparison) {
      const result = item.meta.awsComparison;
      if (!Array.isArray(result.findings)) throw new Error('Invalid AWS comparison.');
      return result.findings.map((finding, i) => {
        if (!['conflict','agreement'].includes(finding.relation) || typeof finding.reason !== 'string' || finding.reason.length > 4000 || !Array.isArray(finding.refs) || finding.refs.length !== 2) throw new Error('Invalid AWS finding.');
        const refs = finding.refs.map(ref => {
          const statement = item.statements.find(s => s.id === ref.statementId);
          const segment = statement?.segments[ref.segmentIndex];
          if (!Number.isInteger(ref.segmentIndex) || !segment || typeof ref.quote !== 'string' || !ref.quote.trim() || !segment.text.includes(ref.quote)) throw new Error('AWS citation does not match its source.');
          return {statementId:statement.id,label:statement.label,speaker:segment.speaker || statement.speaker,segmentIndex:ref.segmentIndex,start:segment.start,cue:segment.cue,text:segment.text,sourceId:statement.sourceId,value:ref.quote};
        });
        if (refs[0].statementId === refs[1].statementId) throw new Error('AWS finding must compare distinct statements.');
        return {relation:finding.relation,id:JSON.stringify(['bedrock',finding.relation,refs.map(r=>[r.statementId,r.segmentIndex,r.value])]),event:finding.relation === 'conflict' ? 'Bedrock conflict candidate' : 'Bedrock agreement',property:finding.reason,refs};
      }).filter(finding => finding.relation === 'conflict');
    }
    const groups = new Map();
    for (const s of item.statements) s.segments.forEach((seg, index) => seg.claims.forEach(c => {
      const key = JSON.stringify([c.event, c.property]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({...c, statementId:s.id, label:s.label, speaker:s.speaker, segmentIndex:index, start:seg.start, cue:seg.cue, text:seg.text, sourceId:s.sourceId});
    }));
    const findings = [];
    for (const [key, refs] of groups) for (let a=0;a<refs.length;a++) for (let b=a+1;b<refs.length;b++) {
      const left=refs[a], right=refs[b];
      if (left.statementId === right.statementId || left.value.trim().toLowerCase() === right.value.trim().toLowerCase()) continue;
      findings.push({id:JSON.stringify([key,left.statementId,left.segmentIndex,right.statementId,right.segmentIndex]),event:left.event,property:left.property,refs:[left,right]});
    }
    return findings;
  }
  function validateReview(review, item) {
    const result = {notes:{}, rationales:{}, decisions:{}, audit:[]};
    if (!review || typeof review !== 'object') return result;
    for (const s of item.statements) if (typeof review.notes?.[s.id] === 'string') result.notes[s.id]=review.notes[s.id].slice(0,8000);
    const allowed = new Set(compareCase(item).map(f=>f.id));
    for (const [key,value] of Object.entries(review.rationales || {})) if (allowed.has(key) && typeof value === 'string') result.rationales[key]=value.slice(0,8000);
    for (const [key,value] of Object.entries(review.decisions || {})) if (allowed.has(key) && decisions.includes(value)) result.decisions[key]=value;
    if (Array.isArray(review.audit)) result.audit=review.audit.filter(a=>a && typeof a.at === 'string' && Number.isFinite(Date.parse(a.at)) && typeof a.action === 'string').slice(-200).map(a=>({at:a.at,action:a.action.slice(0,500)}));
    return result;
  }
  const api = {validateCase, compareCase, formatTime, validateReview, decisions};
  if (typeof module !== 'undefined' && module.exports) module.exports=api; else root.TruStory=api;
})(typeof window === 'undefined' ? {} : window);
