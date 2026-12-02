// Reusable animation and drawing primitives. Each returns tweens that belong to a scene timeline,
// so the director owns their lifecycle and they reverse exactly with the scroll.
const {gsap} = window;
const svgNS = 'http://www.w3.org/2000/svg';

export const el = (tag, attrs = {}, text) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
};
export const svg = (tag, attrs = {}) => {
  const node = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

// Mirror-symmetric waveform path from real peak data.
export function waveform(peaks, {width = 1000, height = 100, gap = 0.35} = {}) {
  const root = svg('svg', {viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'none', 'aria-hidden': 'true'});
  const step = width / peaks.length, mid = height / 2;
  let d = '';
  peaks.forEach((p, i) => {
    const h = Math.max(1, p * (height * .48)), x = i * step, w = step * (1 - gap);
    d += `M${x.toFixed(2)} ${(mid - h).toFixed(2)}h${w.toFixed(2)}v${(2 * h).toFixed(2)}h${(-w).toFixed(2)}z`;
  });
  root.append(svg('path', {d}));
  return root;
}

// Line-by-line masked reveal (SplitText with masks). Returns the split so it can be reverted on cleanup.
export function maskedLines(target, tl, {at = 0, stagger = .12, duration = .9, from = 'yPercent'} = {}) {
  const split = window.SplitText.create(target, {type: 'lines', mask: 'lines', linesClass: 'line', aria: 'auto'});
  tl.from(split.lines, {[from]: 110, duration, stagger, ease: 'expo.out'}, at);
  return split;
}

// Character reveal for display words: weight shifts as letters arrive, not a generic fade-up.
export function titleChars(target, tl, {at = 0} = {}) {
  // No mask: display serifs overhang their boxes, and any clip cuts them. Letters rise out of darkness instead.
  const split = window.SplitText.create(target, {type: 'chars', aria: 'auto'});
  tl.from(split.chars, {yPercent: 18, autoAlpha: 0, duration: 1.4, stagger: .07, ease: 'expo.out'}, at);
  return split;
}

// Draw an SVG stroke along the scroll.
export const draw = (tl, paths, at, vars = {}) => tl.fromTo(paths, {drawSVG: '0%'}, {drawSVG: '100%', duration: 1, ease: 'none', ...vars}, at);

// Hard cut: instantly swap visibility at a point on the timeline (reverses exactly).
export function cut(tl, show, hide, at) {
  if (hide) tl.set(hide, {autoAlpha: 0}, at);
  if (show) tl.set(show, {autoAlpha: 1}, at);
}

export const money = (value, digits) => {
  const d = digits ?? (value < 0.01 ? 4 : value < 1 ? 3 : value < 100 ? 2 : 0);
  return '$' + value.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
};
