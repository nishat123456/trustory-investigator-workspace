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
 const api={analysisViews,route,createDraft,progress};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TruStoryWorkflow=api;
})(typeof window==='undefined'?{}:window);
