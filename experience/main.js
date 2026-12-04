// Director: owns scroll (Lenis + ScrollTrigger), scene lifecycles, stage navigation, presenter controls,
// demonstration mode and the Live / Replay / Offline modes. Presentation state lives here only;
// application state lives in the embedded workspace and is never written by scrolling.
import {loadData, fmtTime} from './data.js';
import {scenes} from './scenes.js';
import {notes} from './notes.js';
import {runLiveExtraction, awsStatus} from './live.js';

const {gsap, ScrollTrigger, Flip, SplitText, DrawSVGPlugin, Lenis} = window;
gsap.registerPlugin(ScrollTrigger, Flip, SplitText, DrawSVGPlugin);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
// Reduced motion and narrow screens get the same treatment: no pinning, no scrubbing, every scene complete.
const compact = innerWidth < 900;
const reduced = params.get('motion') === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches || compact;
if (reduced) document.documentElement.classList.add('reduced');
if (compact) document.documentElement.classList.add('compact');

const state = {
  data: null, lenis: null, built: [], transitions: [], stages: [], mode: 'replay',
  demo: false, savedY: 0, paused: false, muted: true, timer: null, started: 0, elapsed: 0,
  sceneEntered: {}, current: '01', audio: null, abort: null
};
const ctx = {splits: [], cleanups: [], media: {}, mode: 'replay', data: null};

/* ---------- Boot ---------- */
async function boot() {
  const status = $('#preloadState');
  try {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    const [data] = await Promise.all([loadData(), document.fonts.ready]);
    state.data = ctx.data = data;
    status.textContent = 'Decoding images';
    // Decode the opening imagery; lazy images load on approach. Never block the start for more than 4 s.
    const decode = Promise.all($$('img:not([loading="lazy"])').map(img => img.decode?.().catch(() => {})));
    await Promise.race([decode, new Promise(r => setTimeout(r, 4000))]);
  } catch (error) {
    status.textContent = `Could not load the replay bundle: ${error.message}. Start the server with npm start and reload.`;
    return;
  }
  setMode(params.get('mode') || (navigator.onLine ? 'replay' : 'offline'), {quiet: true});
  if (!reduced) {
    state.lenis = new Lenis({lerp: .09, wheelMultiplier: .85, smoothWheel: true, syncTouch: false});
    state.lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => state.lenis?.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  build();
  wireControls();
  prepareApp();
  $('#preload').classList.add('done');
  const start = params.get('scene');
  if (start) goScene(start, true);
  addEventListener('resize', debounce(rebuild, 350));
  window.__experience = {state, stages: () => state.stages, goScene, step, enterDemo, exitDemo, setMode};
}

/* ---------- Build / teardown ---------- */
function build() {
  const blackout = $('#blackout');
  ctx.mode = state.mode;
  for (const scene of scenes) {
    const root = $(`#s${scene.id}`);
    const tl = gsap.timeline({paused: true, defaults: {ease: 'power2.out'}});
    try { scene.build(ctx, tl, root); }
    catch (error) { console.error(`Scene ${scene.id} failed to build`, error); root.dataset.failed = 'true'; }
    if (reduced) { tl.progress(1); state.built.push({scene, root, tl, st: null}); continue; }
    const st = ScrollTrigger.create({
      trigger: root, pin: root.querySelector('.pin'), start: 'top top',
      end: () => `+=${Math.round(innerHeight * scene.length)}`,
      animation: tl, scrub: scene.id === '03' ? true : .6, anticipatePin: 1,
      onToggle: self => { if (self.isActive) entered(scene, root); }
    });
    state.built.push({scene, root, tl, st});
    if (scene.enter === 'black' || scene.enter === 'cut') {
      state.transitions.push(ScrollTrigger.create({
        trigger: root, start: 'top bottom', end: 'top top',
        onUpdate: self => { const p = self.progress; blackout.style.opacity = scene.enter === 'cut' ? (p > 0 && p < 1 ? 1 : 0) : String(Math.sin(p * Math.PI)); },
        onLeave: () => { blackout.style.opacity = 0; }, onLeaveBack: () => { blackout.style.opacity = 0; }
      }));
    }
  }
  if (!reduced) {
    state.transitions.push(ScrollTrigger.create({start: 0, end: 'max', onUpdate: self => { $('#progressBar').style.transform = `scaleX(${self.progress})`; }}));
    ScrollTrigger.refresh();
  }
  computeStages();
}

function teardown() {
  for (const b of state.built) { b.st?.kill(true); b.tl.kill(); }
  state.transitions.forEach(t => t.kill());
  state.built = []; state.transitions = [];
  ctx.splits.forEach(s => s.revert()); ctx.splits = [];
  ctx.cleanups.forEach(fn => fn()); ctx.cleanups = [];
  gsap.set('#film *', {clearProps: 'all'});
  $('#blackout').style.opacity = 0;
}

function rebuild() {
  if (state.demo) return; // never rebuild underneath an active demonstration
  const ratio = scrollY / Math.max(1, ScrollTrigger.maxScroll(window));
  teardown(); build();
  scrollToY(ratio * ScrollTrigger.maxScroll(window), true);
}

function computeStages() {
  state.stages = [];
  for (const {scene, root, tl, st} of state.built) {
    if (!st) { state.stages.push({scene: scene.id, label: 'start', y: root.offsetTop}); continue; }
    const span = st.end - st.start, dur = tl.duration() || 1;
    const labels = Object.entries(tl.labels).sort((a, b) => a[1] - b[1]);
    state.stages.push({scene: scene.id, label: 'start', y: st.start});
    for (const [label, time] of labels) if (time > 0) state.stages.push({scene: scene.id, label, y: st.start + span * (time / dur)});
    state.stages.push({scene: scene.id, label: 'end', y: st.end - 2});
  }
}

/* ---------- Scene lifecycle ---------- */
function entered(scene, root) {
  state.current = scene.id;
  updateHud();
  if (scene.id === '09') appCall(app => app.showTab?.('findings'));
  if (scene.id !== '06') stopAudio();
}

/* ---------- Navigation ---------- */
function scrollToY(y, immediate = false) {
  if (state.lenis) state.lenis.scrollTo(y, {immediate, duration: immediate ? 0 : 1.15, easing: t => 1 - Math.pow(1 - t, 3), force: true});
  else scrollTo({top: y, behavior: immediate ? 'instant' : 'smooth'});
}
function step(dir) {
  const y = scrollY, list = state.stages;
  const target = dir > 0 ? list.find(s => s.y > y + 4) : [...list].reverse().find(s => s.y < y - 4);
  if (target) scrollToY(target.y);
}
function goScene(id, immediate = false) {
  const stage = state.stages.find(s => s.scene === String(id).padStart(2, '0'));
  if (stage) scrollToY(stage.y + 1, immediate);
}
function nextScene(dir = 1) {
  const index = scenes.findIndex(s => s.id === state.current);
  const next = scenes[Math.max(0, Math.min(scenes.length - 1, index + dir))];
  goScene(next.id);
}
function replayScene() {
  const stage = state.stages.find(s => s.scene === state.current);
  if (stage) { scrollToY(stage.y - 2, true); requestAnimationFrame(() => scrollToY(stage.y + 1)); }
}

/* ---------- Demonstration mode ---------- */
function prepareApp() {
  const frame = $('#appFrame');
  // Isolated demo workspace: separate storage key, embedded layout. Loaded once, ahead of time.
  const load = () => { if (!frame.src) frame.src = '/index.html?workspace=demo&embed=1'; };
  'requestIdleCallback' in window ? requestIdleCallback(load, {timeout: 2500}) : setTimeout(load, 1500);
  frame.addEventListener('load', () => {
    try {
      frame.contentWindow.addEventListener('keydown', event => {
        if (event.key === 'Escape' && state.demo && !frame.contentDocument.querySelector('dialog[open]')) { event.preventDefault(); exitDemo(); }
      });
    } catch { /* same-origin only */ }
  });
}
function appCall(fn) {
  try { const app = $('#appFrame').contentWindow?.TruStory; if (app) fn(app); } catch { /* frame not ready */ }
}
async function enterDemo() {
  if (state.demo) return;
  if (state.current !== '09') { goScene('09'); await new Promise(r => setTimeout(r, 1300)); }
  const last = [...state.stages].reverse().find(s => s.scene === '09' && s.label !== 'end');
  if (last && Math.abs(scrollY - last.y) > 4) { scrollToY(last.y); await new Promise(r => setTimeout(r, 1200)); }
  state.demo = true; state.savedY = scrollY;
  state.lenis?.stop();
  document.documentElement.style.overflow = 'hidden';
  const frame = $('#s09-frame'), flipState = Flip.getState(frame);
  document.body.classList.add('demo');
  frame.classList.add('full');
  Flip.from(flipState, {duration: reduced ? 0 : .55, ease: 'power3.inOut'});
  $('#demoBar').hidden = false;
  $('#appFrame').tabIndex = 0; $('#appFrame').focus();
}
function exitDemo() {
  if (!state.demo) return;
  const frame = $('#s09-frame'), flipState = Flip.getState(frame);
  frame.classList.remove('full');
  document.body.classList.remove('demo');
  Flip.from(flipState, {duration: reduced ? 0 : .5, ease: 'power3.inOut'});
  $('#demoBar').hidden = true;
  $('#appFrame').tabIndex = -1;
  document.documentElement.style.overflow = '';
  state.demo = false;
  scrollToY(state.savedY, true);
  if (!state.paused) state.lenis?.start();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function resetDemo() {
  if (!confirm('Reset the isolated demo workspace? Reviews made during rehearsal in the demo case are cleared. Saved reviews in the normal workspace are not touched.')) return;
  try { localStorage.removeItem('trustory-demo-workspace-v1'); } catch {}
  const frame = $('#appFrame');
  frame.src = '/index.html?workspace=demo&embed=1&reset=' + Date.now();
  state.data.live.clear();
  rebuild();
  toastMode('Demo workspace reset');
}

/* ---------- Modes ---------- */
function toastMode(extra = '') {
  const d = state.data, tag = $('#modeTag');
  const base = {
    replay: `REPLAY · captured ${fmtTime(d.capturedAt)} · not live`,
    offline: 'OFFLINE · bundled evidence and captured results · no network calls',
    live: state.liveStatus ? `LIVE · AWS ${state.liveStatus.region} · ${state.liveStatus.role}` : 'LIVE · checking AWS session…'
  }[state.mode];
  tag.textContent = extra ? `${base} · ${extra}` : base;
}
async function setMode(mode, {quiet = false} = {}) {
  if (!['live', 'replay', 'offline'].includes(mode)) mode = 'replay';
  state.mode = ctx.mode = mode;
  document.documentElement.dataset.mode = mode;
  $('#modeSelect').value = mode;
  state.liveStatus = null;
  toastMode();
  if (mode === 'live') {
    state.abort?.abort(); state.abort = new AbortController();
    try {
      const status = await awsStatus(AbortSignal.timeout(15000));
      if (!status.connected) throw new Error(status.message || 'AWS session unavailable');
      state.liveStatus = status; toastMode();
    } catch (error) {
      toastMode(`unavailable (${error.message}). Captured results remain on screen`);
      $('#liveExtract').disabled = true;
      return;
    }
    $('#liveExtract').disabled = false;
  }
  if (!quiet) $$('[data-provenance]').length && scenes.find(s => s.id === '05');
}

async function liveExtract() {
  const button = $('#liveExtract'), out = $('#liveState');
  if (state.mode !== 'live') return;
  button.disabled = true;
  try {
    const done = await runLiveExtraction(state.data, ['E06', 'E09'], text => { out.textContent = text; }, state.abort?.signal);
    const lines = done.map(id => { const r = state.data.live.get(id); return `${id}: ${r.engine}, ${r.segments} sections, ${(r.elapsedMs / 1000).toFixed(1)} s, hash ${r.matches ? 'matches register' : 'DIFFERS from register'}`; });
    out.textContent = `Live just now · ${lines.join(' · ')}`;
    $$('#register tbody tr').forEach(tr => {
      const r = state.data.live.get(tr.dataset.id);
      if (r) { tr.classList.add('live'); tr.lastElementChild.textContent = `Live · ${(r.elapsedMs / 1000).toFixed(1)} s · ${r.segments} ${r.engine === 'amazon-textract' ? 'lines' : 'sections'}`; }
    });
    button.textContent = 'Processed live · shown above (not re-run)';
  } catch (error) {
    out.textContent = `Live processing stopped: ${error.message} The captured results remain valid and are still shown.`;
    button.disabled = false;
  }
}

/* ---------- Sound (muted by default; only real evidence audio) ---------- */
function stopAudio() { if (state.audio) { state.audio.pause(); state.audio = null; ctx.media.playing = false; $('#s06-play').setAttribute('aria-pressed', 'false'); $('#s06-play').textContent = 'Play the recording'; } }
function playE04() {
  if (state.audio) return stopAudio();
  if (state.muted) { $('#s06-play').textContent = 'Sound is off. Press M, then play'; return; }
  const audio = new Audio('/assets/demo/evidence/E04-dispatch-call.mp3');
  state.audio = audio; ctx.media.playing = true;
  $('#s06-play').setAttribute('aria-pressed', 'true'); $('#s06-play').textContent = 'Stop';
  const tick = () => { if (state.audio !== audio) return; ctx.media.e04?.set(audio.currentTime); if (!audio.paused) requestAnimationFrame(tick); };
  audio.addEventListener('ended', stopAudio);
  audio.play().then(tick).catch(() => { stopAudio(); $('#s06-play').textContent = 'Playback blocked by the browser'; });
}

/* ---------- Presenter controls ---------- */
function updateHud() {
  const scene = scenes.find(s => s.id === state.current);
  const title = $(`#s${state.current}`)?.dataset.title || '';
  $('#hudScene').textContent = `${state.current} · ${title}`;
  $$('#hudChapters button').forEach(b => b.setAttribute('aria-current', String(b.dataset.scene === state.current)));
  const target = Number($(`#s${state.current}`)?.dataset.target || 0);
  const inScene = state.sceneEntered[state.current] ? (Date.now() - state.sceneEntered[state.current]) / 1000 : 0;
  const hudTarget = $('#hudTarget');
  hudTarget.textContent = `target ${Math.floor(target / 60)}:${String(target % 60).padStart(2, '0')} · in scene ${Math.floor(inScene / 60)}:${String(Math.floor(inScene % 60)).padStart(2, '0')}`;
  hudTarget.classList.toggle('over', state.timer && inScene > target);
  if (scene && state.timer && !state.sceneEntered[scene.id]) state.sceneEntered[scene.id] = Date.now();
}
function tickClock() {
  state.elapsed = (Date.now() - state.started) / 1000;
  const left = Math.max(0, 900 - state.elapsed);
  const f = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  $('#hudClock').textContent = `${f(state.elapsed)} · ${f(left)} left`;
  updateHud();
}
function toggleTimer() {
  const b = $('[data-action="timer"]');
  if (state.timer) { clearInterval(state.timer); state.timer = null; b.textContent = 'Resume timer'; return; }
  state.started = Date.now() - state.elapsed * 1000;
  state.sceneEntered[state.current] ||= Date.now();
  state.timer = setInterval(tickClock, 500); b.textContent = 'Pause timer'; tickClock();
}
function togglePause() {
  state.paused = !state.paused;
  if (state.paused) { state.lenis?.stop(); document.documentElement.style.overflow = 'hidden'; }
  else if (!state.demo) { state.lenis?.start(); document.documentElement.style.overflow = ''; }
  $('[data-action="pause"]').textContent = state.paused ? 'Resume scroll' : 'Pause scroll';
  toastMode(state.paused ? 'scroll paused (P)' : '');
}
function toggleMute() {
  state.muted = !state.muted;
  if (state.muted) stopAudio();
  const b = $('[data-action="mute"]'); b.textContent = state.muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', String(state.muted));
  toastMode(state.muted ? '' : 'sound on');
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {});
}
function recover() {
  // Emergency recovery: stop live work and audio, leave demo mode, rebuild every scene, return to the current chapter.
  state.abort?.abort();
  stopAudio();
  if (state.demo) exitDemo();
  if (state.paused) togglePause();
  const current = state.current;
  $$('dialog[open]').forEach(d => d.close());
  if (state.mode === 'live') setMode('replay');
  teardown(); build();
  goScene(current, true);
  toastMode('recovered');
}
function openNotes() {
  const body = $('#notesBody');
  body.innerHTML = '';
  for (const s of scenes) {
    const [target, text] = notes[s.id];
    const section = document.createElement('section');
    if (s.id === state.current) section.className = 'current';
    const h = document.createElement('h3'); h.textContent = `${s.id} · ${$(`#s${s.id}`).dataset.title} · ${target}`;
    const p = document.createElement('p'); p.textContent = text;
    section.append(h, p); body.append(section);
  }
  $('#notesSheet').showModal();
  body.querySelector('.current')?.scrollIntoView({block: 'center'});
}
function openCitations(key) {
  const b = state.data.benchmarks, body = $('#citeBody');
  body.innerHTML = '';
  const intro = document.createElement('p'); intro.textContent = `Retrieved ${b.retrieved}. ${b.note}`; body.append(intro);
  for (const [id, item] of Object.entries(b.items)) {
    const s = document.createElement('section'); if (id === key) s.className = 'current';
    const h = document.createElement('h3'); h.textContent = `${item.label} · ${item.original}`;
    const lines = [`${item.organization}. ${item.title}.`, `Method: ${item.method}`, `Limitations: ${item.limitations}`];
    s.append(h, ...lines.map(t => { const p = document.createElement('p'); p.textContent = t; return p; }));
    for (const url of [item.url, item.secondary].filter(Boolean)) { const a = document.createElement('a'); a.href = url; a.textContent = url; a.target = '_blank'; a.rel = 'noreferrer'; const p = document.createElement('p'); p.append(a); s.append(p); }
    body.append(s);
  }
  const h = document.createElement('h3'); h.textContent = 'Assumptions (not benchmarks)'; body.append(h);
  for (const a of Object.values(b.assumptions)) { const p = document.createElement('p'); p.textContent = `${a.label}: ${a.value}. ${a.basis}`; body.append(p); }
  $('#citeSheet').showModal();
  body.querySelector('.current')?.scrollIntoView({block: 'center'});
}
function toggleHud() { const hud = $('#hud'); hud.hidden = !hud.hidden; if (!hud.hidden) updateHud(); }

function wireControls() {
  const chapters = $('#hudChapters');
  chapters.replaceChildren(...scenes.map(s => { const b = document.createElement('button'); b.type = 'button'; b.dataset.scene = s.id; b.textContent = `${s.id} ${$(`#s${s.id}`).dataset.title}`; b.addEventListener('click', () => goScene(s.id)); return b; }));
  const actions = {timer: toggleTimer, pause: togglePause, replay: replayScene, skip: () => nextScene(1), demo: () => state.demo ? exitDemo() : enterDemo(), fullscreen, mute: toggleMute, notes: openNotes, citations: () => openCitations(), reset: resetDemo, recover};
  $$('#hud [data-action]').forEach(b => b.addEventListener('click', () => actions[b.dataset.action]()));
  $('#modeSelect').addEventListener('change', e => setMode(e.target.value));
  $$('dialog [data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  $$('.cite').forEach(b => b.addEventListener('click', () => openCitations(b.dataset.cite)));
  $('#enterDemo').addEventListener('click', enterDemo);
  $('#exitDemo').addEventListener('click', exitDemo);
  $('#liveExtract').addEventListener('click', liveExtract);
  $('#s06-play').addEventListener('click', playE04);
  addEventListener('keydown', onKey);
}

function onKey(event) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const t = event.target;
  const editing = t.closest?.('input, textarea, select, [contenteditable="true"], dialog') || $$('dialog[open]').length;
  if (state.demo) { if (event.key === 'Escape') { event.preventDefault(); exitDemo(); } return; }
  if (editing) return;
  const key = event.key;
  const map = {
    ArrowDown: () => step(1), PageDown: () => step(1), ArrowUp: () => step(-1), PageUp: () => step(-1),
    ' ': () => nextScene(event.shiftKey ? -1 : 1),
    f: fullscreen, d: enterDemo, r: replayScene, m: toggleMute, n: openNotes, h: toggleHud, '?': toggleHud,
    p: togglePause, t: toggleTimer, c: () => openCitations(), e: recover,
    Escape: () => { if (document.fullscreenElement) document.exitFullscreen(); else if (!$('#hud').hidden) toggleHud(); }
  };
  if (/^[0-9]$/.test(key) && !t.closest?.('button')) { event.preventDefault(); goScene(key === '0' ? '10' : key); return; }
  if (key === '-' ) { event.preventDefault(); goScene('11'); return; }
  if (key === '=') { event.preventDefault(); goScene('12'); return; }
  const fn = map[key] || map[key.toLowerCase?.()];
  if (!fn) return;
  if (key === ' ' && t.closest?.('button, a, summary')) return; // let Space activate focused controls
  event.preventDefault();
  fn();
}

function debounce(fn, ms) { let id; return () => { clearTimeout(id); id = setTimeout(fn, ms); }; }

boot();
