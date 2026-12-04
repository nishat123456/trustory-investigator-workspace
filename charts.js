(function(root) {
  'use strict';
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function metrics(cases, reviews, compare) {
    const formats = {Video:0,Audio:0,Documents:0,'Images / scans':0,Other:0};
    const confidence = [0,0,0,0];
    let pending=0,reviewed=0;
    for (const item of cases) {
      for (const finding of compare(item)) {
        const decision=reviews[item.id]?.decisions?.[finding.id];
        if (!decision || decision==='unreviewed') pending++; else reviewed++;
      }
      for (const st of item.statements) {
        const asset=[...(item.meta?.testAssets||[]),...(item.meta?.amiMedia||[]),...(item.meta?.sourceFiles||[])].find(a=>a.statementId===st.id);
        const name=asset?.file || st.label;
        const hint=name+' '+st.type;
        const type=/\b(mp4|mov|webm)\b|video/i.test(hint)?'Video':/\b(wav|mp3|m4a|flac|ogg|amr)\b|audio/i.test(hint)?'Audio':/\b(png|jpe?g|tiff?)\b|textract|scan|image/i.test(hint)?'Images / scans':/recording|transcribe/i.test(hint)?'Other':/pdf|docx|text|written|note|transcript/i.test(hint)?'Documents':'Other';
        formats[type]++;
        for(const seg of st.segments) for(const word of seg.words||[]) {
          if(!Number.isFinite(word.probability))continue;
          confidence[word.probability<.8?0:word.probability<.9?1:word.probability<.95?2:3]++;
        }
      }
    }
    return {formats,confidence,pending,reviewed};
  }
  function bars(values, classes) {
    const max=Math.max(1,...values.map(x=>x[1]));
    return `<div class="sw-bars">${values.map(([label,n],i)=>`<div class="sw-bar-row"><span>${escape(label)}</span><svg viewBox="0 0 180 16" role="img" aria-label="${escape(label)}: ${n}"><line x1="0" y1="8" x2="180" y2="8" class="sw-track"/><rect x="0" y="3" width="${180*n/max}" height="10" class="${classes?.[i]||'sw-bar-ink'}"/></svg><strong>${n}</strong></div>`).join('')}</div>`;
  }
  function render(cases,reviews,compare) {
    const m=metrics(cases,reviews,compare),total=m.reviewed+m.pending,length=2*Math.PI*54;
    const completed=total?length*m.reviewed/total:0;
    return `<section class="sw-analytics" aria-label="Case analytics"><article class="sw-chart"><div class="sw-chart-label">01 / SOURCE MATERIAL</div><h3>Statement formats</h3>${bars(Object.entries(m.formats))}<p>Counts from the statements in this workspace.</p></article><article class="sw-chart"><div class="sw-chart-label">02 / REVIEW OPERATIONS</div><h3>Finding review</h3><div class="sw-donut-wrap"><svg viewBox="0 0 144 144" role="img" aria-label="${m.reviewed} reviewed; ${m.pending} awaiting review"><circle cx="72" cy="72" r="54" class="sw-donut-track"/>${total?`<circle cx="72" cy="72" r="54" class="sw-donut-pending"/><circle cx="72" cy="72" r="54" class="sw-donut-done" stroke-dasharray="${completed} ${length}" transform="rotate(-90 72 72)"/>`:''}<text x="72" y="72" class="sw-donut-number">${total?Math.round(100*m.reviewed/total)+'%':'—'}</text><text x="72" y="94" class="sw-donut-caption">reviewed</text></svg><dl><div><dt><span class="sw-key sw-key-green"></span>Reviewed</dt><dd>${m.reviewed}</dd></div><div><dt><span class="sw-key sw-key-red"></span>Awaiting review</dt><dd>${m.pending}</dd></div></dl></div><p>Review completion, not investigative correctness.</p></article><article class="sw-chart"><div class="sw-chart-label">03 / RECOGNITION QUALITY</div><h3>Word confidence</h3>${m.confidence.some(Boolean)?bars([['Below 80%',m.confidence[0]],['80–89%',m.confidence[1]],['90–94%',m.confidence[2]],['95–100%',m.confidence[3]]],['sw-bar-red','sw-bar-red','sw-bar-ink','sw-bar-green']):'<div class="sw-chart-empty">No word confidence data.<br>Process or open a recorded statement.</div>'}<p>Recognition confidence, not measured accuracy.</p></article></section>`;
  }
  const api={metrics,render};
  if(typeof module!=='undefined')module.exports=api;
  root.TruStoryCharts=api;
})(typeof window!=='undefined'?window:globalThis);
