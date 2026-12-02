(() => {
  'use strict';
  const slides = [...document.querySelectorAll('.slide')];
  const select = document.querySelector('#slideSelect');
  const counter = document.querySelector('#slideCounter');
  const notes = [
    'Introduce TruStory as a source-linked review workspace. The important phrase is “without turning a difference into a verdict”: this is advisory and human-reviewed.',
    'Frame the operational problem. Investigators already have statements and notes; the cost is finding the same event across them and preserving why a review decision was made.',
    'Walk the four moves slowly. This is the mental model for the product and should be the audience’s anchor for the demo.',
    'Import the North entrance delivery case, show open versus closed, open the original timestamped recordings, record a decision and rationale, then show the report. The screenshot shows a separate fallback case.',
    'Explain that the fixture set is intentionally small and explicit. The public NASA sample is a control, not evidence of law-enforcement performance. Do not describe it as a training set.',
    'Two synthetic development clips, 22 reference words, 2 word edits. No held-out result or supported claim that the 90 percent target was met.',
    'Use the published Amazon Transcribe tier-one US East rate: 1500 minutes times 2.4 cents = 36 dollars. The remaining 14 dollars is an assumed allowance for a small pilot, not a measured bill. No paid cloud processing was used for the demo.',
    'Close with the gates needed before scale: rights, evaluation, user acceptance, then security and cloud decisions. Invite the agency to define the real acceptance test.',
    'Ask what would make the tool useful in the room. Capture concrete examples of cases, source formats, review language and required reporting.'
  ];
  slides.forEach((slide,index) => { const option=document.createElement('option'); option.value=index; option.textContent=`${String(index+1).padStart(2,'0')} · ${slide.dataset.title}`; select.append(option); });
  let index=0, timer=null, started=0, elapsed=0;
  function show(next) { index=Math.max(0,Math.min(slides.length-1,next)); slides.forEach((slide,i)=>slide.hidden=i!==index); select.value=String(index); counter.textContent=`${String(index+1).padStart(2,'0')} / ${String(slides.length).padStart(2,'0')}`; if(document.querySelector('#presenterNotes').open)document.querySelector('#notesText').textContent=notes[index]; }
  function tick() { elapsed=Math.floor((Date.now()-started)/1000); const mins=String(Math.floor(elapsed/60)).padStart(2,'0'); const secs=String(elapsed%60).padStart(2,'0'); document.querySelector('#elapsed').textContent=`${mins}:${secs}`; }
  document.querySelector('#prevSlide').addEventListener('click',()=>show(index-1));
  document.querySelector('#nextSlide').addEventListener('click',()=>show(index+1));
  select.addEventListener('change',event=>show(Number(event.target.value)));
  document.querySelector('#notesButton').addEventListener('click',()=>{const dialog=document.querySelector('#presenterNotes');if(dialog.open){dialog.close();return;}document.querySelector('#notesText').textContent=notes[index];dialog.showModal();});
  document.querySelector('#closeNotes').addEventListener('click',()=>document.querySelector('#presenterNotes').close());
  document.querySelector('#timerButton').addEventListener('click',event=>{if(timer){clearInterval(timer);timer=null;event.target.textContent='Start timer';return;}started=Date.now()-elapsed*1000;timer=setInterval(tick,250);event.target.textContent='Pause timer';tick();});
  document.querySelector('#resetTimer').addEventListener('click',()=>{if(timer){clearInterval(timer);timer=null;document.querySelector('#timerButton').textContent='Start timer';}elapsed=0;started=Date.now();document.querySelector('#elapsed').textContent='00:00';});
  document.addEventListener('keydown',event=>{if(event.target.closest('button,a,input,select,textarea'))return;if(event.key==='ArrowRight'||event.key==='PageDown'||event.key===' '){event.preventDefault();show(index+1);}if(event.key==='ArrowLeft'||event.key==='PageUp'){event.preventDefault();show(index-1);}if(event.key.toLowerCase()==='n')document.querySelector('#notesButton').click();});
  let touchX=0;document.addEventListener('touchstart',event=>{touchX=event.changedTouches[0].clientX;},{passive:true});document.addEventListener('touchend',event=>{const delta=event.changedTouches[0].clientX-touchX;if(Math.abs(delta)>48)show(index+(delta<0?1:-1));},{passive:true});
  if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }
  show(0);
})();
