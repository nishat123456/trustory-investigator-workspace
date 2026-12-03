(function(root){
 'use strict';
 const core=typeof module!=='undefined'&&module.exports?require('./core'):root.TruStory;
 const analysisViews=['comparison','timeline','relationships','coverage'];
 function route(view){if(view==='casework')return {workspace:'overview'};if(analysisViews.includes(view))return {workspace:'analysis',analysis:view};return {workspace:view==='analysis'?'analysis':view};}
 function createDraft(id,title,summary){return {id,title,summary,kind:'Public/synthetic investigation',sources:[],statements:[],meta:{draft:true,status:'Local draft',createdAt:new Date().toISOString()}};}
 function progress(item,review={},evidence=[]){
  const f=core.compareCase(item),pending=f.filter(x=>!review.decisions?.[x.id]||review.decisions[x.id]==='unreviewed').length,context=f.filter(x=>review.decisions?.[x.id]==='needs-context').length;
  const waiting=evidence.filter(e=>!['Processed'].includes(e.status));
  const hasText=item.statements.length>0,compared=Boolean(item.meta?.awsComparison)||f.length>0;
  const reportReady=hasText&&compared&&!pending&&!context&&!waiting.length;
  const next=!evidence.length&&!item.sources.length?{view:'evidence',action:'add',label:'Add evidence'}:waiting.length?{view:'evidence',action:'process',label:'Process evidence'}:!hasText?{view:'evidence',action:'add',label:'Add source material'}:!compared?{view:'analysis',label:'Analyze statements'}:pending||context?{view:'reviews',label:'Review findings'}:{view:'reports',label:'Prepare report'};
  return {pending,context,reviewed:f.length-pending,total:f.length,reportReady,next,stages:{evidence:`${item.sources.length+evidence.filter(e=>e.status!=='Processed').length} registered`,processing:waiting.length?'Not processed':hasText?'Text available':'No sources',analysis:compared?`${f.length} potential discrepancies`:'Not compared',reviews:context?`${context} need context`:`${f.length-pending} of ${f.length} reviewed`,reports:reportReady?'Ready for reviewer sign-off':'Draft; check outstanding work'}};
 }
 function restoreEvidence(rows,caseId){
  if(!Array.isArray(rows)||rows.length>100)throw new Error('Invalid evidence registry.');
  const ids=new Set();return rows.map(r=>{
   if(!r||typeof r.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(r.id)||r.id in Object.prototype||ids.has(r.id)||typeof r.filename!=='string'||!r.filename.trim()||r.filename.length>250||!Number.isFinite(r.size)||r.size<0||r.size>25*1024*1024||typeof r.sha256!=='string'||!(/^[a-f0-9]{64}$/.test(r.sha256)||r.sha256==='unavailable'))throw new Error('Invalid evidence metadata.');
   ids.add(r.id);return {id:r.id,caseId,filename:r.filename,displayName:typeof r.displayName==='string'?r.displayName.slice(0,250):r.filename,size:r.size,sha256:r.sha256,sourceType:typeof r.sourceType==='string'?r.sourceType.slice(0,100):'Local file',fileType:typeof r.fileType==='string'?r.fileType.slice(0,100):'',status:r.status==='Processed'?'Processed':'Registered',processing:r.status==='Processed'?'Previously processed; inspect extracted text':'Reattach original file before processing',...(typeof r.uploadedAt==='string'&&Number.isFinite(Date.parse(r.uploadedAt))?{uploadedAt:r.uploadedAt}:{})};
  });
 }
 const api={restoreEvidence,analysisViews,route,createDraft,progress};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TruStoryWorkflow=api;
})(typeof window==='undefined'?{}:window);
