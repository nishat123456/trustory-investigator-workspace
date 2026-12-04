// Twelve scenes. Each declares how it enters (black / cut / flow), how much scroll it occupies
// (viewport heights of narrative time) and builds a paused timeline whose labels are presenter stages.
// Scenes only read data. Nothing here starts processing or changes application data.
import {el, svg, waveform, maskedLines, titleChars, draw, cut, money} from './primitives.js';
import {fmtTime, shortHash, route, statedTimes} from './data.js';
import {costModel, defaults} from './cost.js';

const {gsap, Flip} = window;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmtSecs = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const clock = h => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

function provenance(ctx) {
  const c = ctx.data.bundle.comparison;
  const text = ctx.mode === 'live'
    ? `Captured results shown. Live processing runs only from the buttons in this presentation. Captured ${fmtTime(ctx.data.capturedAt)}.`
    : `Genuine results captured ${fmtTime(ctx.data.capturedAt)} from the TruStory processing path on synthetic evidence. ${c.model}. Replayed, not live.`;
  $$('[data-provenance]').forEach(p => { p.textContent = text; });
}

export const scenes = [
  {
    id: '01', length: 1.7, enter: 'none',
    build(ctx, tl, root) {
      const note = $('.s01-note', root), lamp = $('.s01-lamp', root);
      tl.addLabel('dark', 0);
      tl.fromTo(lamp, {'--lx': '96%', '--ly': '14%'}, {'--lx': '62%', '--ly': '40%', duration: 1.6, ease: 'none'}, 0);
      // 3D: the note starts lying on the table and lifts to face the audience as the title arrives.
      tl.fromTo(note, {rotateX: 62, rotateZ: -12, yPercent: 14, scale: 1.04}, {rotateX: 0, rotateZ: -2, yPercent: 0, scale: 1, duration: 2.2, ease: 'power1.inOut'}, 0);
      tl.addLabel('title', .45);
      ctx.splits.push(titleChars($('.s01-word', root), tl, {at: .45}));
      tl.addLabel('line', 1.3);
      ctx.splits.push(maskedLines($('.s01-line', root), tl, {at: 1.3}));
      tl.from($('.s01-credit', root), {autoAlpha: 0, duration: .5}, 1.6);
      tl.to({}, {duration: .4});
    }
  },
  {
    id: '02', length: 3.2, enter: 'black',
    build(ctx, tl, root) {
      const table = $('#s02-table', root);
      table.replaceChildren();
      const layout = {
        E01: [47, 10, 0, .9], E02: [70, 16, 0, 1], E03: [46, 62, 0, .7], E04: [72, 74, 0, .85], E05: [50, 84, 0, .6],
        E06: [86, 6, 3, 1.1], E07: [47, 28, -3, .95], E08: [83, 36, 2, .75], E09: [63, 40, -3, 1.2], E10: [80, 58, 4, .8]
      };
      const items = ctx.data.bundle.items.map(row => {
        const [x, y, r, depth] = layout[row.id] || [50, 50, 0, 1];
        const wave = ctx.data.waves[row.id];
        let node;
        if (wave) { node = el('div', {class: 'artifact wave'}); node.append(waveform(wave.peaks, {height: 64})); }
        else if (/E0[89]|E10/.test(row.id)) { node = el('figure', {class: 'artifact image'}); node.append(el('img', {src: `/assets/demo/previews/${row.id}.webp`, alt: '', loading: 'lazy', width: 270, height: 340})); }
        else { node = el('div', {class: 'artifact sheet'}); node.append(el('p', {}, ctx.data.statement(row.id).segments[1]?.text.slice(0, 150) + '…')); }
        node.append(el('span', {class: 'tag'}, `${row.id} · ${row.kind}${row.duration ? ` · ${row.duration.toFixed(1)} s` : ''}`));
        node.style.left = `${x}%`; node.style.top = `${y}%`;
        node.dataset.depth = depth; node.dataset.r = r;
        table.append(node);
        return node;
      });
      $('#s02-formats', root).textContent = 'MP4 · WAV · MP3 · M4A · TXT · DOCX · PDF · PNG · scanned PDF. All ten items are fictional, written by the team for this demonstration.';
      // 3D: the evidence table is a plane tilted away from the viewer; items rest at their own heights above it.
      items.forEach(node => gsap.set(node, {z: 40 + Number(node.dataset.depth) * 110}));
      tl.fromTo(table, {rotateX: 38, rotateZ: -4, yPercent: 6}, {rotateX: 14, rotateZ: 0, yPercent: 0, duration: 5.2, ease: 'none'}, 0);
      tl.addLabel('title', 0);
      ctx.splits.push(maskedLines($('.s02-title', root), tl, {at: 0, stagger: .18}));
      items.forEach((node, i) => {
        const at = .6 + i * .32;
        if (i === 0) tl.addLabel('sources', at);
        if (i === 5) tl.addLabel('documents', at);
        const r = Number(node.dataset.r);
        if (node.classList.contains('wave')) tl.from(node, {scaleX: 0, transformOrigin: '0 50%', autoAlpha: 0, duration: .5, ease: 'power3.out'}, at);
        else if (node.classList.contains('image')) tl.from(node, {scale: 1.25, autoAlpha: 0, rotate: r * 3, duration: .6, ease: 'power3.out'}, at);
        else tl.from(node, {yPercent: 60, autoAlpha: 0, rotate: r * 4, duration: .6, ease: 'power3.out'}, at);
        tl.set(node, {rotate: r}, at + .6);
      });
      tl.addLabel('crowded', 4);
      items.forEach(node => tl.to(node, {y: () => -window.innerHeight * .1 * Number(node.dataset.depth), duration: 1.2, ease: 'none'}, 4));
      tl.to($('.s02-title', root), {xPercent: -8, autoAlpha: .32, duration: .8, ease: 'power2.inOut'}, 4);
      tl.from($('#s02-formats', root), {autoAlpha: 0, duration: .4}, 4.6);
      tl.to({}, {duration: .3});
    }
  },
  {
    id: '03', length: 2.2, enter: 'cut',
    build(ctx, tl, root) {
      const verbs = $$('.s03-verbs li', root);
      tl.set(verbs, {opacity: .14}, 0);
      tl.set($('.s03-figures', root), {autoAlpha: 0}, 0);
      tl.addLabel('verbs', .01);
      verbs.forEach((v, i) => { tl.set(v, {opacity: 1}, .2 + i * .3); if (i === 3) tl.addLabel('halfway', .2 + i * .3); });
      tl.addLabel('figures', 2.5);
      tl.set($('.s03-figures', root), {autoAlpha: 1}, 2.5);
      tl.set($$('.s03-figures .figure', root)[1], {autoAlpha: 0}, 2.5);
      tl.set($('.s03-close', root), {autoAlpha: 0}, 2.5);
      tl.addLabel('wage', 2.9);
      tl.set($$('.s03-figures .figure', root)[1], {autoAlpha: 1}, 2.9);
      tl.addLabel('close', 3.3);
      tl.set($('.s03-close', root), {autoAlpha: 1}, 3.3);
      tl.to({}, {duration: .5}, 3.3);
    }
  },
  {
    id: '04', length: 1.6, enter: 'black',
    build(ctx, tl, root) {
      const st = ctx.data.statement('E01'), seg = st.segments[0];
      const slot = $('#s04-wave', root), frame = $('#s04-frame', root);
      slot.replaceChildren();
      const wave = el('div', {class: 's04-big'});
      wave.append(waveform(ctx.data.waves.E01.peaks, {height: 90}));
      $('#s04-quote', root).textContent = `“${seg.text}”`;
      $('#s04-meta', root).textContent = `E01 · ${seg.cue} · ${fmtSecs(seg.start)}–${fmtSecs(seg.end)} · ${st.processing.engine} · ${st.processing.jobId}`;
      // Shared element: the recording first fills the frame, then settles into the product's source slot.
      root.querySelector('.pin').append(wave);
      Object.assign(wave.style, {position: 'absolute', left: '0', right: '0', top: '34vh', height: '32vh'});
      const state = Flip.getState(wave);
      slot.append(wave);
      Object.assign(wave.style, {position: '', left: '', right: '', top: '', height: '100%'});
      tl.addLabel('recording', 0);
      tl.from($('.s04-title', root), {autoAlpha: 0, duration: .3}, 0);
      tl.set(frame, {autoAlpha: 0}, 0);
      tl.addLabel('settle', .4);
      tl.set(frame, {autoAlpha: 1}, .4);
      tl.from(frame, {clipPath: 'inset(0 0 0 100%)', duration: .7, ease: 'power3.inOut'}, .4);
      tl.add(Flip.from(state, {duration: .9, ease: 'power3.inOut', absolute: true, scale: false}), .3);
      tl.addLabel('quote', 1.2);
      ctx.splits.push(maskedLines($('#s04-quote', root), tl, {at: 1.2}));
      tl.from($('#s04-meta', root), {autoAlpha: 0, duration: .3}, 1.6);
      tl.to({}, {duration: .4});
    }
  },
  {
    id: '05', length: 2.6, enter: 'flow',
    build(ctx, tl, root) {
      const body = $('#register tbody', root);
      body.replaceChildren();
      const rows = ctx.data.bundle.items.map(item => {
        const st = ctx.data.statement(item.id);
        const words = st.segments.reduce((n, s) => n + (s.words?.length || 0), 0);
        const review = st.segments.filter(s => s.needsReview).length;
        const live = ctx.data.live.get(item.id);
        const result = item.engine === 'amazon-transcribe' ? `${st.segments.length} segment · ${words} timed words` :
          item.engine === 'amazon-textract' ? `${st.segments.length} lines${review ? ` · <span class="review">${review} need review</span>` : ''}` : `${st.segments.length} sections`;
        const tr = el('tr', {'data-id': item.id});
        if (live) tr.classList.add('live');
        tr.innerHTML = `<td>${item.id}</td><td></td><td></td><td>${route(item.engine)}</td><td title="${item.sha256}">${shortHash(item.sha256)}</td><td>${live ? `Live · ${(live.elapsedMs / 1000).toFixed(1)} s · ` : ''}${result}</td>`;
        tr.children[1].textContent = item.label;
        tr.children[2].textContent = item.kind;
        body.append(tr);
        return tr;
      });
      provenance(ctx);
      tl.addLabel('copy', 0);
      ctx.splits.push(maskedLines($('.s05-copy h2', root), tl, {at: 0}));
      tl.from($('.s05-copy p', root), {autoAlpha: 0, duration: .4}, .3);
      tl.from($('#register thead', root), {autoAlpha: 0, duration: .3}, .5);
      tl.addLabel('register', .7);
      rows.forEach((tr, i) => {
        const at = .7 + i * .28;
        if (i === 5) tl.addLabel('documents', at);
        tl.from(tr, {clipPath: 'inset(0 100% 0 0)', duration: .35, ease: 'power2.out'}, at);
        tl.from([...tr.children].slice(3), {autoAlpha: 0, duration: .2, stagger: .05}, at + .25);
      });
      tl.addLabel('assembled', 3.9);
      tl.from($('#s05 .provenance'), {autoAlpha: 0, duration: .3}, 3.9);
      tl.to({}, {duration: .4});
    }
  },
  {
    id: '06', length: 3, enter: 'black',
    build(ctx, tl, root) {
      const st = ctx.data.statement('E04'), seg = st.segments[0], wave = ctx.data.waves.E04;
      const box = $('#s06-wave', root), head = $('#s06-head', root);
      $$('svg, .s06-played', box).forEach(n => n.remove());
      const base = waveform(wave.peaks, {height: 120});
      const played = el('div', {class: 's06-played'});
      Object.assign(played.style, {position: 'absolute', inset: '0 auto 0 0', overflow: 'hidden', width: '0%'});
      const top = waveform(wave.peaks, {height: 120});
      top.querySelector('path').classList.add('played');
      Object.assign(top.style, {width: `${box.clientWidth}px`, height: '100%'});
      played.append(top);
      box.prepend(base, played);
      const words = $('#s06-words', root);
      words.replaceChildren(...seg.words.map((w, i) => { const s = el('span', {}, w.text); s.dataset.start = w.start; return i ? [document.createTextNode(' '), s] : [s]; }).flat());
      const fields = $('#s06-fields', root);
      fields.innerHTML = '';
      for (const [k, v] of [['cue', `${seg.cue}`], ['range', `${seg.start.toFixed(2)}–${seg.end.toFixed(2)} s`], ['speaker', `${seg.speaker} (label, not identity)`], ['words', `${seg.words.length} with confidence`], ['job', st.processing.jobId], ['input', shortHash(st.processing.inputSha256)]]) {
        fields.append(el('dt', {}, k), el('dd', {}, v));
      }
      const lines = $('#s06-lines', root);
      lines.replaceChildren(...ctx.data.statement('E09').segments.map(s => {
        const li = el('li', {class: s.needsReview ? 'review' : ''});
        li.append(el('span', {}, s.text), el('span', {}, `${(s.confidence * 100).toFixed(1)}%${s.needsReview ? ' · review' : ''}`));
        return li;
      }));
      const duration = st.processing.duration;
      const spans = $$('span', words);
      ctx.media.e04 = {duration, set(t) {
        const p = Math.min(1, t / duration);
        played.style.width = `${p * 100}%`;
        head.style.left = `${p * 100}%`;
        spans.forEach(s => s.classList.toggle('on', Number(s.dataset.start) <= t));
      }};
      const clockProxy = {t: 0};
      tl.addLabel('title', 0);
      ctx.splits.push(maskedLines($('.s06-title', root), tl, {at: 0}));
      tl.from($('.s06-source', root), {autoAlpha: 0, duration: .3}, .3);
      tl.addLabel('listen', .5);
      tl.to(clockProxy, {t: duration, duration: 2, ease: 'none', onUpdate: () => { if (!ctx.media.playing) ctx.media.e04.set(clockProxy.t); }}, .5);
      tl.from($('.s06-record', root), {autoAlpha: 0, duration: .3}, .6);
      tl.addLabel('record', 2.5);
      tl.from($$('#s06-fields dt, #s06-fields dd', root), {autoAlpha: 0, stagger: .03, duration: .2}, 2.5);
      tl.addLabel('documents', 3.1);
      tl.from($('.s06-doc img', root), {clipPath: 'inset(0 0 100% 0)', duration: .6, ease: 'power2.inOut'}, 3.1);
      tl.from($$('#s06-lines li', root), {autoAlpha: 0, x: -12, stagger: .08, duration: .25}, 3.4);
      tl.from($('.s06-services', root), {autoAlpha: 0, duration: .3}, 3.9);
      tl.to({}, {duration: .4});
    }
  },
  {
    id: '07', length: 2.4, enter: 'cut',
    build(ctx, tl, root) {
      const st = ctx.data.statement('E03'), seg = st.segments[0];
      $('#s07-source', root).textContent = `E03 · North post radio log · WAV · Amazon Transcribe word confidence · ${st.processing.jobId}`;
      const text = $('#s07-text', root);
      text.replaceChildren(...seg.words.flatMap((w, i) => {
        const span = el('span', {class: 'w'});
        span.dataset.c = w.probability;
        span.append(document.createTextNode(w.text), el('sup', {}, w.probability.toFixed(3)));
        return i ? [document.createTextNode(' '), span] : [span];
      }));
      const e05 = ctx.data.statement('E05').segments[0].words.find(w => w.text.startsWith('leapt'));
      $('#s07-leapt', root).textContent = e05 ? `E05 reads “leapt through the east gate”. The recording says “left”. Its confidence was ${e05.probability.toFixed(3)}, so a reviewer at 90% would see it flagged and could correct it by listening.` : '';
      const slider = $('#s07-threshold', root), out = $('#s07-out', root);
      const words = $$('.w', text);
      const apply = v => { words.forEach(w => w.classList.toggle('low', Number(w.dataset.c) < v)); out.textContent = `${Math.round(v * 100)}%`; slider.value = v; };
      ctx.cleanups.push(() => slider.replaceWith(slider.cloneNode(true)));
      let manual = false;
      slider.addEventListener('input', () => { manual = true; apply(Number(slider.value)); });
      const proxy = {v: .5};
      apply(.5);
      tl.addLabel('transcript', 0);
      tl.from(words, {autoAlpha: 0, duration: .25, stagger: .03}, 0);
      tl.addLabel('threshold', .9);
      tl.to(proxy, {v: .9, duration: 1.2, ease: 'none', onUpdate: () => { if (!manual) apply(proxy.v); }}, .9);
      tl.addLabel('caveat', 2.2);
      tl.from($('.s07-caveat', root), {autoAlpha: 0, duration: .3}, 2.2);
      tl.addLabel('correction', 2.7);
      tl.from($('#s07-leapt', root), {autoAlpha: 0, duration: .3}, 2.7);
      tl.to({}, {duration: .5});
    }
  },
  {
    id: '08', length: 4.2, enter: 'black',
    build(ctx, tl, root) {
      const {bundle, findings, rejected, item} = ctx.data, c = bundle.comparison;
      const funnel = $('#s08-funnel', root);
      funnel.innerHTML = '';
      for (const [n, label, cls] of [[c.returned, `pairs returned by ${c.model.replace('us.amazon.', '').replace(/-v1:0$/, '')}`], [`−${c.duplicatesRemoved}`, 'duplicate pairs collapsed'], [`−${rejected.length}`, 'quotation not in the cited segment', 'rej'], [findings.length, 'conflict candidates for review']]) {
        funnel.append(el('span', {class: `n ${cls || ''}`}, String(n)), el('span', {}, label));
      }
      const stage = $('#s08-stage', root), axis = $('#s08-axis', root), arcs = $('#s08-arcs', root);
      $$('.station', stage).forEach(n => n.remove());
      arcs.replaceChildren();
      const w = stage.clientWidth, h = stage.clientHeight;
      const xFor = hour => (.16 + (hour - 7.25) / (8.9 - 7.25) * .82) * w;
      const pos = {};
      let undated = 0;
      for (const st of item.statements) {
        const times = st.segments.flatMap(s => statedTimes(s.text));
        const t = times.length ? Math.min(...times) : null;
        pos[st.id] = t === null ? (.02 + undated++ * .045) * w : xFor(t);
        const node = el('div', {class: 'station'});
        node.style.left = `${pos[st.id]}px`;
        node.dataset.x = pos[st.id];
        node.append(el('span', {}, st.id), el('span', {class: 't'}, t === null ? 'no time' : clock(t)));
        stage.append(node);
      }
      // Stations closer than 80px stack into rows so labels never collide.
      let prevX = -Infinity, row = 0;
      $$('.station', stage).sort((a, b) => a.dataset.x - b.dataset.x).forEach(node => {
        row = Number(node.dataset.x) - prevX < 110 ? (row + 1) % 3 : 0;
        prevX = Number(node.dataset.x);
        node.style.paddingBottom = `${14 + row * 62}px`;
      });
      const arcPaths = findings.map(f => {
        const [a, b] = f.refs.map(r => pos[r.statementId]);
        const lift = Math.min(h * .95, 40 + Math.abs(b - a) * .55);
        const p = svg('path', {d: `M ${a} ${h} C ${a} ${h - lift}, ${b} ${h - lift}, ${b} ${h}`});
        arcs.append(p);
        return p;
      });
      const focus = $('#s08-focus', root);
      const quote = (text, value) => { const i = text.indexOf(value); return i < 0 ? text : `${text.slice(0, i)}<mark>${value}</mark>${text.slice(i + value.length)}`; };
      const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
      const show = i => {
        if (i === ctx.s08Shown) return; ctx.s08Shown = i;
        focus.classList.toggle('rejected', i === findings.length);
        if (i < 0) { focus.innerHTML = ''; return; }
        if (i === findings.length) {
          const r = rejected[0];
          if (!r) { focus.innerHTML = ''; return; }
          focus.innerHTML = r.refs.map(ref => `<div><span class="src">${esc(ref.statementId)} · segment ${ref.segmentIndex} as cited</span><blockquote>${esc(ref.quote)}</blockquote></div>`).join('') + `<p class="reason">Rejected by TruStory: ${esc(r.problem)} The model cited segment ${r.refs[1].segmentIndex} of ${esc(r.refs[1].statementId)}; the words are in a different segment. It is never shown to a reviewer as a finding.</p>`;
          return;
        }
        const f = findings[i];
        focus.innerHTML = f.refs.map(ref => `<div><span class="src">${esc(ref.statementId)} · ${esc(ref.label)} · ${esc(ref.cue)}</span><blockquote>${quote(esc(ref.text), esc(ref.value))}</blockquote></div>`).join('') + `<p class="reason">Candidate ${i + 1} of ${findings.length} · model reason: ${esc(f.property)} · both quotations verified in their sources</p>`;
      };
      ctx.s08Shown = null; show(-1);
      tl.addLabel('title', 0);
      ctx.splits.push(maskedLines($('.s08-title', root), tl, {at: 0}));
      tl.addLabel('derivation', .5);
      $$('#s08-funnel span', root).forEach((s, i) => tl.from(s, {autoAlpha: 0, duration: .01}, .5 + Math.floor(i / 2) * .25));
      tl.addLabel('sources', 1.6);
      tl.from($$('.station', stage), {autoAlpha: 0, y: 10, stagger: .06, duration: .3}, 1.6);
      tl.from(axis, {scaleX: 0, transformOrigin: '0 50%', duration: .6}, 1.6);
      const arcStart = 2.5, per = .42;
      arcPaths.forEach((p, i) => {
        const at = arcStart + i * per;
        tl.addLabel(`candidate-${i + 1}`, at);
        draw(tl, p, at, {duration: .3});
        if (i) tl.to(arcPaths[i - 1], {opacity: .3, duration: .1}, at);
      });
      const rejAt = arcStart + arcPaths.length * per;
      tl.addLabel('rejected', rejAt);
      tl.to(arcPaths, {opacity: .25, duration: .1}, rejAt);
      tl.addLabel('caveat', rejAt + .5);
      tl.from($('.s08-caveat', root), {autoAlpha: 0, duration: .3}, rejAt + .5);
      tl.from($('#s08 .provenance'), {autoAlpha: 0, duration: .3}, rejAt + .5);
      tl.to({}, {duration: .5});
      tl.eventCallback('onUpdate', () => {
        const t = tl.time();
        show(t < arcStart ? -1 : t >= rejAt ? findings.length : Math.min(findings.length - 1, Math.floor((t - arcStart) / per)));
      });
    }
  },
  {
    id: '09', length: 2, enter: 'flow', demo: true,
    build(ctx, tl, root) {
      const frame = $('#s09-frame', root);
      tl.addLabel('title', 0);
      ctx.splits.push(maskedLines($('.s09-title', root), tl, {at: 0}));
      tl.addLabel('expand', .5);
      // 3D: the product arrives at an angle and turns to face the room as it grows.
      tl.fromTo(frame, {rotateY: -18, rotateX: 6, transformPerspective: 1800}, {rotateY: 0, rotateX: 0, duration: 1.2, ease: 'power2.inOut'}, .5);
      tl.to(frame, {width: '72vw', height: '80vh', duration: 1.2, ease: 'power2.inOut'}, .5);
      tl.to($('.s09-title', root), {autoAlpha: .25, duration: .6}, .8);
      tl.addLabel('steps', 1.7);
      tl.from($$('.s09-steps li', root), {autoAlpha: 0, stagger: .1, duration: .2}, 1.7);
      tl.to({}, {duration: .5});
    }
  },
  {
    id: '10', length: 2.6, enter: 'cut',
    build(ctx, tl, root) {
      const form = $('#costForm', root), chart = $('#costChart', root), totals = $('#costTotals', root);
      const bench = ctx.data.benchmarks;
      const read = () => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, ['wage', 'model', 'staffWage', 'rate'].includes(k) ? v : Math.max(0, Number(v) || 0)]));
      const rows = [
        ['staff', 'Agency staff transcribe by hand', 'staff hours per recorded hour × wage'],
        ['human', 'Outsourced human transcription', 'Rev list price per audio minute'],
        ['automated', 'Automated transcription and comparison', 'Transcribe, Textract, Bedrock, S3'],
        ['reviewed', 'Automated, plus reviewer listening time', 'adds the stated review ratio × wage']
      ];
      chart.innerHTML = rows.map(([k, label, sub]) => `<div class="bar-row" data-row="${k}"><h3>${label}<small>${sub}</small></h3><div class="bar"><span class="${k === 'human' || k === 'staff' ? 'human' : 'aws'}" data-part="main"></span><span class="review" data-part="review"></span><span class="bar-value" data-value></span></div></div>`).join('');
      const render = () => {
        const input = {...defaults, ...read()};
        const m = costModel(input, bench);
        const max = Math.max(m.perCase.staff, m.perCase.human, m.perCase.reviewed) || 1;
        const set = (k, main, review = 0) => {
          const row = chart.querySelector(`[data-row="${k}"]`);
          row.querySelector('[data-part="main"]').style.width = `${(main / max) * 78}%`;
          row.querySelector('[data-part="review"]').style.width = `${(review / max) * 78}%`;
          row.querySelector('[data-value]').textContent = `${money(main + review)} per case`;
          row.querySelector('[data-value]').style.left = `calc(${((main + review) / max) * 78}% + 14px)`;
        };
        set('staff', m.perCase.staff); set('human', m.perCase.human); set('automated', m.perCase.automated); set('reviewed', m.parts.transcription + m.parts.ocr + m.parts.inference + m.parts.storage, m.parts.review);
        const dl = (title, entries) => `<dl><dt>${title}</dt>${entries.map(([k, v]) => `<dd class="k">${k}</dd><dd>${v}</dd>`).join('')}</dl>`;
        totals.innerHTML = [
          dl('Agency staff', [['per audio minute', money(m.perAudioMinute.staff, 2)], ['per audio hour', money(m.perAudioMinute.staff * 60, 2)], ['per case', money(m.perCase.staff, 2)], ['per month', money(m.perMonth.staff, 0)]]),
          dl('Human transcription', [['per audio minute', money(m.perAudioMinute.human, 2)], ['per audio hour', money(m.perAudioMinute.human * 60, 2)], ['per case', money(m.perCase.human, 2)], [`per month · ${input.cases} cases`, money(m.perMonth.human, 0)]]),
          dl('Automated', [['transcription / min', money(m.rate, 3)], ['per audio hour', money(m.rate * 60, 2)], ['OCR + inference + storage', money(m.parts.ocr + m.parts.inference + m.parts.storage, 3)], ['per case', money(m.perCase.automated, 2)], ['per month', money(m.perMonth.automated, 2)]]),
          dl('Automated + review', [[`review ${m.reviewHours.toFixed(2)} h × ${money(m.wage, 2)}`, money(m.parts.review, 2)], ['per case', money(m.perCase.reviewed, 2)], ['per month', money(m.perMonth.reviewed, 0)]])
        ].join('');
        $('#costFormula', root).textContent = [
          `audio minutes A = recordings × minutes = ${input.recordings} × ${input.minutes} = ${m.audioMin}`,
          `agency staff = A ÷ 60 × ${input.staffRatio} h per recorded hour × ${money(bench.items[input.staffWage].value, 2)} = ${money(m.parts.staff, 2)}      [Public Safety Canada 2014 reports 5–12 h; wage: ${bench.items[input.staffWage].organization}]`,
          `human transcription = A × $${bench.items.rev.value} = ${money(m.parts.human, 2)}      [Rev pricing page, retrieved ${bench.retrieved}]`,
          `transcription = A × $${m.rate} = ${money(m.parts.transcription, 3)}      [${bench.items[input.rate].label}: ${bench.items[input.rate].title}]`,
          `OCR = scanned pages × $${bench.items.textract.value} = ${input.pages} × $${bench.items.textract.value} = ${money(m.parts.ocr, 4)}      [AWS Price List, Textract]`,
          `words = A × ${bench.assumptions.wordsPerMinute.value} wpm (assumption) = ${Math.round(m.words)}; comparison calls = ceil(words × 6 chars / ${bench.assumptions.charsPerCall.value}) = ${m.calls}`,
          `input tokens = words × ${bench.assumptions.tokensPerWord.value} + calls × ${bench.assumptions.promptOverhead.value} = ${Math.round(m.inputTokens)}; output tokens = calls × ${bench.assumptions.outputPerCall.value} (observed) = ${m.outputTokens}`,
          `inference (${m.model.label}) = in/1000 × $${m.model.input} + out/1000 × $${m.model.output} = ${money(m.parts.inference, 4)}`,
          `storage = ${m.gb.toFixed(3)} GB × $${bench.items.s3.storage} × 1/30 month + requests = ${money(m.parts.storage, 5)}`,
          `review = A × ${input.review} reviewer min/min ÷ 60 × wage = ${m.reviewHours.toFixed(2)} h × ${money(m.wage, 2)} = ${money(m.parts.review, 2)}      [BLS OEWS May 2025; ratio is an assumption]`,
          ``,
          `Not included: investigator time spent reading, deciding and writing up; benefits and overhead on wages; agency contract rates; security review; deployment.`
        ].join('\n');
        const obs = ctx.data.bundle;
        const audio = obs.items.reduce((s, i) => s + (i.duration || 0), 0);
        const ocrPages = obs.items.filter(i => i.engine === 'amazon-textract').length;
        const u = obs.comparison.usage || {inputTokens: 0, outputTokens: 0};
        const observed = audio / 60 * bench.items.transcribe.value + ocrPages * bench.items.textract.value + u.inputTokens / 1000 * bench.items.novaLite.input + u.outputTokens / 1000 * bench.items.novaLite.output;
        $('#costObserved', root).textContent = `Observed on the ten-item demo, Dec 2: ${audio.toFixed(1)} s of audio, ${ocrPages} Textract pages, ${u.inputTokens} input and ${u.outputTokens} output Nova Lite tokens ≈ ${money(observed, 4)} at list price (Transcribe bills per second with no minimum, per the Price List). Everything above this line is a modelled estimate.`;
      };
      const handler = () => render();
      form.addEventListener('input', handler);
      ctx.cleanups.push(() => form.removeEventListener('input', handler));
      render();
      tl.addLabel('title', 0);
      tl.from($('.s10-title', root), {autoAlpha: 0, duration: .01}, 0);
      tl.from(form, {autoAlpha: 0, duration: .3}, .2);
      $$('.bar-row', chart).forEach((row, i) => {
        tl.addLabel(['staff', 'outsourced', 'automated', 'reviewed'][i], .6 + i * .6);
        tl.from(row.querySelector('.bar'), {clipPath: 'inset(0 100% 0 0)', duration: .5, ease: 'power2.out'}, .6 + i * .6);
        tl.from(row.querySelector('h3'), {autoAlpha: 0, duration: .2}, .6 + i * .6);
      });
      tl.addLabel('totals', 3.1);
      tl.from(totals, {autoAlpha: 0, duration: .3}, 3.1);
      tl.from([$('.s10-formula', root), $('#costObserved', root)], {autoAlpha: 0, duration: .3}, 3.3);
      tl.to({}, {duration: .4});
    }
  },
  {
    id: '11', length: 2.2, enter: 'black',
    build(ctx, tl, root) {
      const map = $('#s11-map', root);
      map.querySelectorAll('g, path, rect, text').forEach(n => n.remove());
      const nodes = [
        ['Browser', 'presentation + app', 90, 260], ['Local server', '127.0.0.1 · Node', 330, 260], ['AWS CLI', 'SSO profile', 560, 260],
        ['S3 bucket', 'private · SSE · 1-day', 800, 120], ['Transcribe', 'audio · video', 1080, 60], ['Textract', 'scans · photos', 1080, 260], ['Bedrock', 'Nova Lite', 1080, 440]
      ];
      const g = (label, sub, x, y) => {
        const n = svg('g', {class: 'node'});
        n.append(svg('line', {x1: x - 50, x2: x + 50, y1: y + 14, y2: y + 14}));
        const t = svg('text', {x: x - 50, y}); t.textContent = label;
        const s = svg('text', {x: x - 50, y: y + 36, class: 'sub'}); s.textContent = sub;
        n.append(t, s); return n;
      };
      const b1 = svg('rect', {class: 'boundary', x: 20, y: 200, width: 610, height: 120});
      const b2 = svg('rect', {class: 'boundary', x: 720, y: 10, width: 470, height: 500});
      const l1 = svg('text', {class: 'boundary-label', x: 24, y: 192}); l1.textContent = 'PRESENTER LAPTOP';
      const l2 = svg('text', {class: 'boundary-label', x: 724, y: 2}); l2.textContent = 'HUB AWS ACCOUNT · US-EAST-1';
      const route = svg('path', {class: 'route', d: 'M 140 274 L 280 274 M 380 274 L 510 274 M 610 274 C 680 274, 700 134, 750 134 M 850 134 C 950 134, 960 74, 1030 74 M 850 134 C 950 134, 960 274, 1030 274 M 610 274 C 760 274, 860 454, 1030 454'});
      map.append(b1, b2, l1, l2, route, ...nodes.map(n => g(...n)));
      const now = [
        'Server bound to 127.0.0.1; other hosts rejected',
        'Processing needs the page origin and a per-run token',
        'Content Security Policy: same-origin only',
        'AWS credentials never reach the browser (SSO cache)',
        'Stops if the signed-in account is not the Hub account',
        'S3 private, encrypted at rest, files expire in one day',
        'Model quotations must exist in the cited source',
        'Demo runs in an isolated workspace'
      ];
      const next = [
        'Investigator sign-in and roles (no login today)',
        'Tamper-evident audit and chain of custody',
        'Agency AWS account: least-privilege IAM, CloudTrail, KMS',
        'Self-hosted open-weight models, after evaluation',
        'Local GPUs: an 8B model at 16-bit ≈ 16 GB of weights',
        'On-premises moves security risk; it does not remove it',
        'Open DPS targets: ≥90% transcription accuracy (unmeasured), gap-free audit, investigator sign-off'
      ];
      $('#s11-now', root).replaceChildren(...now.map(t => el('li', {}, t)));
      $('#s11-next', root).replaceChildren(...next.map(t => el('li', {}, t)));
      tl.addLabel('title', 0);
      ctx.splits.push(maskedLines($('.s11-title', root), tl, {at: 0}));
      tl.addLabel('path', .4);
      tl.from([b1, l1], {autoAlpha: 0, duration: .2}, .4);
      tl.from(map.querySelectorAll('.node'), {autoAlpha: 0, stagger: .12, duration: .2}, .5);
      draw(tl, route, .5, {duration: 1.1});
      tl.from([b2, l2], {autoAlpha: 0, duration: .2}, .9);
      tl.addLabel('implemented', 1.8);
      // 3D: the diagram tilts back into a plate at the top of the frame so the two lists can be read.
      tl.to(map, {scale: .62, xPercent: 27, yPercent: -24, rotateX: 30, transformPerspective: 1600, duration: .5, ease: 'power2.inOut'}, 1.7);
      tl.from($('.s11-columns', root), {autoAlpha: 0, duration: .2}, 1.9);
      tl.from($$('#s11-now li', root), {autoAlpha: 0, stagger: .05, duration: .15}, 1.95);
      tl.addLabel('proposed', 2.4);
      tl.from($$('#s11-next li', root), {autoAlpha: 0, stagger: .05, duration: .15}, 2.4);
      tl.to({}, {duration: .4});
    }
  },
  {
    id: '12', length: 1.8, enter: 'black',
    build(ctx, tl, root) {
      tl.addLabel('note', 0);
      tl.from($('.s12-note', root), {autoAlpha: 0, scale: 1.06, duration: .8, ease: 'none'}, 0);
      tl.addLabel('line', .3);
      ctx.splits.push(maskedLines($('.s12-line', root), tl, {at: .3, stagger: .35, duration: 1}));
      tl.from($('.s12-sub', root), {autoAlpha: 0, duration: .4}, 1.3);
      tl.addLabel('sign', 1.6);
      tl.from($('.s12-sign', root), {autoAlpha: 0, duration: .4}, 1.6);
      tl.to($('.s12-note', root), {autoAlpha: 0, duration: .8, ease: 'none'}, 1.9);
      tl.to({}, {duration: .3});
    }
  }
];
