// Shared runtime for every game: canvas, input, menus, sound and small drawing helpers.
export const TAU = Math.PI * 2;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const irnd = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const norm = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
export const store = {
  get(k, d) { try { const v = localStorage.getItem('arcade.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('arcade.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// ---------- sound
let ac, master, musicBus, noiseBuf, tune = null, seqT = null, muted = store.get('mute', false);
function wake() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; const lim = ac.createDynamicsCompressor(); master.connect(lim); lim.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = .32; musicBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
function voice(f, t, len, type, vol, slide, bus) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + .02);
}
function hiss(t, len, vol, freq, type, bus) {
  const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true; q.type = type; q.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(q); q.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + len + .02);
}
export const snd = {
  tone(f = 440, len = .12, type = 'square', vol = .15, slide = 0, wait = 0) { if (ac && !muted) voice(f, ac.currentTime + wait, len, type, vol, slide, master); },
  noise(len = .2, vol = .3, freq = 1200, type = 'lowpass') { if (ac && !muted) hiss(ac.currentTime, len, vol, freq, type, master); },
  pop() { this.tone(520, .08, 'triangle', .25, 900); }, bad() { this.tone(200, .3, 'sawtooth', .16, 70); }, tick() { this.tone(700, .04, 'square', .07); },
  coin() { this.tone(880, .07, 'square', .1); this.tone(1320, .16, 'square', .1, 0, .07); }, jump() { this.tone(260, .16, 'square', .1, 560); },
  hit() { this.noise(.12, .35, 1800); this.tone(150, .1, 'square', .15, 60); }, boom() { this.noise(.55, .6, 500); this.tone(110, .45, 'sine', .4, 32); },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .22, 'triangle', .22, 0, i * .11)); }, lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, .28, 'triangle', .2, 0, i * .15)); },
  get time() { return ac ? ac.currentTime : performance.now() / 1000; },
};
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 4, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9, 12, 14], lydian: [0, 2, 4, 6, 7, 9, 11] };
// Every game gets its own generated tune: {seed,bpm,scale,root,chords,lead,bass,beat}
function startTune(m) {
  stopTune(); if (!m || !ac) return; const r = seeded(m.seed || 1), sc = SCALES[m.scale || 'major'], root = m.root || 48, ch = m.chords || [0, 5, 3, 4], step = 60 / (m.bpm || 110) / 4;
  const mel = []; let deg = 4; for (let i = 0; i < 64; i++) { const strong = i % 4 === 0; if (r() < (strong ? .8 : m.busy ?? .32)) { deg = clamp(deg + Math.round((r() - .5) * 5), 0, 9); mel.push(strong && r() < .6 ? [0, 2, 4, 7][Math.floor(r() * 4)] : deg); } else mel.push(null); }
  for (let i = 32; i < 48; i++) mel[i] = mel[i - 32];
  const hz = (d, o) => 440 * 2 ** ((root + sc[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + o) - 69) / 12); let n = 0, next = ac.currentTime + .08; const swing = m.swing || 0;
  const tick = () => { if (ac.currentTime > next + .5) next = ac.currentTime + .05; while (next < ac.currentTime + .25) { const s = n % 64, c = ch[Math.floor(s / 16) % ch.length], t = next + (n % 2 ? swing * step : 0), b = m.beat ?? 'pop';
    if (mel[s] != null && !(m.rest && Math.floor(n / 64) % 4 === 3)) voice(hz(mel[s] + c, 1), t, step * 2.4, m.lead || 'square', .11, 0, musicBus);
    if (b === 'waltz' ? s % 6 === 0 : s % 4 === 0 || (s % 16 === 14)) voice(hz(c, -1), t, step * 3, m.bass || 'triangle', .34, 0, musicBus);
    if (s % 8 === 4) for (const k of [0, 2, 4]) voice(hz(c + k, 0), t, step * 2, 'triangle', .07, 0, musicBus);
    if (b !== 'none') { if (s % 8 === 0) voice(120, t, .12, 'sine', .5, 40, musicBus); if (s % 8 === 4 && b !== 'soft') hiss(t, .1, .22, 1800, 'highpass', musicBus); if (s % 2 === 0 || b === 'fast') hiss(t, .03, .08, 7000, 'highpass', musicBus); }
    n++; next += step; } };
  tick(); seqT = setInterval(tick, 80); return next;
}
function stopTune() { clearInterval(seqT); seqT = null; }
export const music = { play(m) { tune = m; if (!muted) startTune(m); }, stop: stopTune };

// ---------- drawing
export const INK = '#1d1730';
export function rr(c, x, y, w, h, r = 10) { c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); return c; }
export function fs(c, fill, ink = INK, w = 4) { if (fill) { c.fillStyle = fill; c.fill(); } if (ink && w) { c.strokeStyle = ink; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); } }
export function rect(c, x, y, w, h, fill, r = 10, ink = INK, lw = 4) { rr(c, x, y, w, h, r); fs(c, fill, ink, lw); }
export function circ(c, x, y, r, fill, ink = INK, w = 4) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); fs(c, fill, ink, w); }
export function oval(c, x, y, rx, ry, fill, ink = INK, w = 4, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); fs(c, fill, ink, w); }
export function poly(c, p, fill, ink = INK, w = 4, close = true) { c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]); if (close) c.closePath(); fs(c, fill, ink, w); }
export function line(c, x, y, X, Y, col = INK, w = 4) { c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); }
export function text(c, s, x, y, size = 24, col = INK, o = {}) {
  c.font = `${o.w || 400} ${size}px ${o.f || 'Lilita'},Fredoka,sans-serif`; c.textAlign = o.a || 'center'; c.textBaseline = o.b || 'middle';
  if (o.o) { c.strokeStyle = o.o; c.lineWidth = o.ow || size / 5; c.lineJoin = 'round'; c.strokeText(s, x, y, o.max); } c.fillStyle = col; c.fillText(s, x, y, o.max);
}
export function wrapText(c, s, x, y, w, size, col, o = {}) { c.font = `${o.w || 500} ${size}px ${o.f || 'Fredoka'},sans-serif`; let l = '', n = 0; const ls = []; for (const p of String(s).split(' ')) { if (c.measureText(l + p).width > w && l) { ls.push(l.trim()); l = ''; } l += p + ' '; } ls.push(l.trim()); for (const k of ls) text(c, k, x, y + n++ * size * 1.25, size, col, { w: 500, f: 'Fredoka', ...o }); return ls.length * size * 1.25; }
export function grad(c, y0, y1, ...cols) { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; }
export function cloud(c, x, y, s, fill = '#fff', ink = INK, w = 4) { c.beginPath(); c.moveTo(x - s, y + s * .35); c.arc(x - s * .6, y + s * .05, s * .36, Math.PI * .7, Math.PI * 1.55); c.arc(x - s * .08, y - s * .22, s * .46, Math.PI * 1.1, Math.PI * 1.85); c.arc(x + s * .52, y + s * .02, s * .36, Math.PI * 1.4, Math.PI * .4); c.closePath(); fs(c, fill, ink, w); }
export function star(c, x, y, r, fill = '#ffd23f', ink = INK, w = 4, rot = -Math.PI / 2, n = 5, inner = .48) { const p = []; for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r * inner : r; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } poly(c, p, fill, ink, w); }
export function heart(c, x, y, s, fill = '#ff4d6d', ink = INK, w = 3) { c.beginPath(); c.moveTo(x, y + s * .8); c.bezierCurveTo(x - s * 1.5, y - s * .2, x - s * .7, y - s * 1.1, x, y - s * .35); c.bezierCurveTo(x + s * .7, y - s * 1.1, x + s * 1.5, y - s * .2, x, y + s * .8); fs(c, fill, ink, w); }
export function bar(c, x, y, w, h, v, col, back = '#0004') { rect(c, x, y, w, h, back, h / 2, INK, 3); if (v > .01) { rr(c, x + 3, y + 3, (w - 6) * clamp(v, 0, 1), h - 6, h / 2); fs(c, col, null); } }

// Character heads. kind: fox cat bear rabbit frog owl duck penguin pig raccoon mouse dog robot ghost tiger koala alien octo lion turtle
const COL = { fox: ['#f47b2a', '#fff3df'], cat: ['#8d8fa8', '#eceaf5'], bear: ['#a86a3d', '#e9c39b'], rabbit: ['#f3e9e4', '#ffb7c5'], frog: ['#6cc24a', '#d8f2a6'], owl: ['#8b5e3c', '#f3dcb2'], duck: ['#ffd23f', '#ff8c2b'], penguin: ['#2c3150', '#ffffff'], pig: ['#ff9fb2', '#ff7b96'], raccoon: ['#9aa0ac', '#eef0f4'], mouse: ['#c9b8c9', '#ffb7c5'], dog: ['#d99a5b', '#fff3df'], robot: ['#9fd0d8', '#2c3150'], ghost: ['#f4f2ff', '#c9c2f0'], tiger: ['#ffa62b', '#fff3df'], koala: ['#a3adbd', '#e8ecf3'], alien: ['#9be564', '#d8ffb8'], octo: ['#c25bd6', '#f0c0f8'], lion: ['#f6b545', '#b8621b'], turtle: ['#7fbf5a', '#e6e6a0'] };
export function critter(c, kind, x, y, r, o = {}) {
  const [a, b] = [o.col || COL[kind][0], o.col2 || COL[kind][1]], w = o.lw || Math.max(1.5, r * .11), lk = o.look || 0, m = o.mood || 'ok';
  c.save(); c.translate(x, y); c.rotate(o.rot || 0); c.scale((o.flip ? -1 : 1) * r / 50, r / 50); const W = w * 50 / r, C = (X, Y, R, f, i = INK) => circ(c, X, Y, R, f, i, i ? W : 0), O = (X, Y, A, B, f, q = 0, i = INK) => oval(c, X, Y, A, B, f, i, i ? W : 0, q);
  for (const s of [-1, 1]) {
    if (kind === 'fox') { poly(c, [s * 44, -10, s * 42, -62, s * 10, -42], a, INK, W); poly(c, [s * 36, -26, s * 37, -48, s * 22, -38], INK, null); }
    if (kind === 'cat' || kind === 'tiger') { poly(c, [s * 45, -12, s * 42, -56, s * 12, -42], a, INK, W); poly(c, [s * 36, -26, s * 37, -44, s * 23, -37], '#ffb7c5', null); }
    if (kind === 'bear' || kind === 'raccoon' || kind === 'tiger' && 0) { C(s * 36, -36, 17, a); C(s * 36, -36, 8, b, null); }
    if (kind === 'koala') { C(s * 48, -26, 24, a); C(s * 48, -26, 13, '#ffb7c5', null); }
    if (kind === 'mouse') { C(s * 40, -40, 27, a); C(s * 40, -40, 17, b, null); }
    if (kind === 'rabbit') { O(s * 20, -72, 13, 36, a, s * .12); O(s * 20, -70, 6, 25, b, s * .12, null); }
    if (kind === 'pig') poly(c, [s * 42, -18, s * 46, -52, s * 14, -42], a, INK, W);
    if (kind === 'owl') poly(c, [s * 40, -16, s * 44, -60, s * 8, -44], a, INK, W);
    if (kind === 'alien') { line(c, s * 16, -40, s * 28, -68, INK, W); C(s * 28, -70, 8, '#ff5da2'); }
  }
  if (kind === 'lion') { for (let i = 0; i < 12; i++) C(Math.cos(i * TAU / 12) * 46, Math.sin(i * TAU / 12) * 46, 16, b); }
  if (kind === 'octo') for (let i = -2; i <= 2; i++) O(i * 20, 46, 11, 20, a, i * -.15);
  if (kind === 'robot') { line(c, 0, -46, 0, -66, INK, W); C(0, -68, 8, o.lamp || '#ff4d6d'); for (const s of [-1, 1]) rect(c, s * 50 - 8, -12, 16, 26, '#6e97a8', 4, INK, W); rect(c, -47, -46, 94, 88, a, 18, INK, W); rect(c, -36, -28, 72, 38, b, 12, INK, W); }
  else if (kind === 'ghost') { c.beginPath(); c.moveTo(-46, 46); c.lineTo(-46, -4); c.arc(0, -4, 46, Math.PI, 0); c.lineTo(46, 46); for (let i = 0; i < 4; i++) c.quadraticCurveTo(46 - i * 23 - 11.5, i % 2 ? 58 : 30, 46 - (i + 1) * 23, 46); c.closePath(); fs(c, a, INK, W); }
  else if (kind === 'frog') { for (const s of [-1, 1]) C(s * 26, -36, 20, a); O(0, 0, 52, 42, a); O(0, 18, 38, 20, b, 0, null); }
  else if (kind === 'alien') O(0, 0, 46, 48, a); else if (kind === 'turtle') O(0, 0, 44, 42, a); else O(0, 0, 50, 46, a);
  if (kind === 'fox' || kind === 'dog') { for (const s of [-1, 1]) O(s * 24, 16, 23, 22, b, 0, null); O(0, 26, 20, 15, b, 0, null); }
  if (kind === 'dog') for (const s of [-1, 1]) O(s * 46, -8, 13, 30, '#8a5a30', s * -.25);
  if (kind === 'cat' || kind === 'tiger' || kind === 'bear' || kind === 'lion' || kind === 'mouse') O(0, 20, 24, 17, kind === 'lion' ? '#ffe3a6' : b, 0, null);
  if (kind === 'tiger') for (const s of [-1, 1]) { line(c, s * 46, -2, s * 32, 2, INK, W); line(c, s * 45, 14, s * 33, 13, INK, W); line(c, s * 9, -43, s * 7, -30, INK, W); }
  if (kind === 'raccoon') { for (const s of [-1, 1]) O(s * 22, -3, 21, 14, '#3a3f4f', s * .35, null); O(0, 22, 20, 14, b, 0, null); }
  if (kind === 'owl') for (const s of [-1, 1]) C(s * 19, -6, 22, b);
  if (kind === 'penguin') { for (const s of [-1, 1]) O(s * 17, 2, 21, 27, b, 0, null); O(0, 22, 30, 17, b, 0, null); }
  if (o.back) { acc(c, o.acc, o.accCol, W); c.restore(); return; }
  // eyes
  const ex = kind === 'frog' ? 26 : kind === 'octo' || kind === 'alien' ? 18 : kind === 'owl' ? 19 : 18, ey = kind === 'frog' ? -37 : kind === 'robot' ? -9 : -7, light = kind === 'robot';
  for (const s of [-1, 1]) { const X = s * ex + lk * 5;
    if (m === 'ko') { const k = light ? '#7dffea' : INK; line(c, X - 6, ey - 6, X + 6, ey + 6, k, 5); line(c, X + 6, ey - 6, X - 6, ey + 6, k, 5); continue; }
    if (o.blink || m === 'happy') { c.beginPath(); c.arc(X, ey + 4, 8, Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = light ? '#7dffea' : INK; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); continue; }
    if (light) { C(X, ey, 8, '#7dffea', null); } else { O(X, ey, m === 'wow' ? 12 : 10, m === 'wow' ? 15 : 12, '#fff', 0, INK); C(X + lk * 3 + 1, ey + 1, m === 'wow' ? 4.5 : 6, INK, null); C(X + lk * 3 + 3, ey - 2, 2, '#fff', null); }
    if (m === 'mad') line(c, s * (ex + 11) + lk * 5, ey - 19, s * (ex - 9) + lk * 5, ey - 10, light ? '#7dffea' : INK, 6);
  }
  // nose and mouth
  if (kind === 'duck') { O(lk * 8, 16, 25, 10, b); line(c, lk * 8 - 18, 16, lk * 8 + 18, 16, INK, 3); }
  else if (kind === 'owl' || kind === 'penguin') poly(c, [lk * 6 - 9, 5, lk * 6 + 9, 5, lk * 6, 20], '#ff9d2e', INK, W * .8);
  else if (kind === 'pig') { O(lk * 7, 15, 18, 13, b); C(lk * 7 - 6, 15, 3.4, INK, null); C(lk * 7 + 6, 15, 3.4, INK, null); }
  else if (kind === 'robot') { for (let i = -2; i <= 2; i++) line(c, i * 9, 22, i * 9, 31, INK, 4); }
  else {
    if (!['ghost', 'octo', 'alien', 'frog', 'turtle'].includes(kind)) { if (kind === 'koala') O(lk * 6, 9, 9, 14, INK, 0, null); else O(lk * 6, 10, 7, 5, kind === 'rabbit' || kind === 'cat' ? '#ff6b8b' : INK, 0, null); }
    c.beginPath(); const my = kind === 'frog' ? 14 : 21, mx = lk * 6; if (m === 'wow' || m === 'ko') { c.ellipse(mx, my + 5, 6, 8, 0, 0, TAU); fs(c, '#7a1f3d', INK, 3); } else { if (m === 'mad') c.arc(mx, my + 10, 10, Math.PI * 1.15, Math.PI * 1.85); else c.arc(mx, my - 4, kind === 'frog' ? 20 : 11, Math.PI * .15, Math.PI * .85); c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(); }
    if (kind === 'cat' || kind === 'mouse') for (const s of [-1, 1]) for (const k of [-1, 1]) line(c, s * 26, 17 + k * 3, s * 48, 15 + k * 7, INK, 2.5);
  }
  acc(c, o.acc, o.accCol, W); c.restore();
}
function acc(c, k, col, W) {
  if (!k) return; const L = (p, f) => poly(c, p, f, INK, W);
  if (k === 'goggles') { line(c, -48, -20, 48, -20, INK, 9); for (const s of [-1, 1]) { circ(c, s * 17, -28, 14, col || '#8fe3ff', INK, W + 1); line(c, s * 17 - 6, -32, s * 17 - 1, -36, '#fff', 4); } }
  if (k === 'aviator') { c.beginPath(); c.arc(0, -8, 50, Math.PI * 1.02, Math.PI * 1.98); c.closePath(); fs(c, col || '#7a4a2a', INK, W); for (const s of [-1, 1]) circ(c, s * 17, -30, 13, '#bdf0ff', INK, W); }
  if (k === 'cap') { c.beginPath(); c.arc(0, -20, 42, Math.PI, 0); c.closePath(); fs(c, col || '#e4472f', INK, W); rect(c, 8, -26, 58, 11, col || '#e4472f', 6, INK, W); }
  if (k === 'cowboy') { oval(c, 0, -32, 68, 13, col || '#a8642f', INK, W); c.beginPath(); c.moveTo(-32, -34); c.quadraticCurveTo(-32, -80, -12, -74); c.quadraticCurveTo(0, -66, 12, -74); c.quadraticCurveTo(32, -80, 32, -34); c.closePath(); fs(c, col || '#a8642f', INK, W); }
  if (k === 'chef') { rect(c, -28, -52, 56, 20, '#fff', 4, INK, W); for (const x of [-22, 22, 0]) circ(c, x, -66, 18, '#fff', INK, W); rect(c, -25, -62, 50, 24, '#fff', 4, null, 0); }
  if (k === 'crown') L([-30, -34, -36, -72, -16, -54, 0, -80, 16, -54, 36, -72, 30, -34], col || '#ffd23f');
  if (k === 'helmet') { c.beginPath(); c.arc(0, -8, 53, Math.PI, 0); c.closePath(); fs(c, col || '#e4472f', INK, W); rect(c, -58, -14, 116, 11, col || '#e4472f', 5, INK, W); }
  if (k === 'headset') { c.beginPath(); c.arc(0, -4, 53, Math.PI * 1.05, Math.PI * 1.95); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); for (const s of [-1, 1]) rect(c, s * 52 - 9, -16, 18, 30, col || '#e4472f', 7, INK, W); }
  if (k === 'bandana') { rect(c, -50, -36, 100, 17, col || '#e4472f', 5, INK, W); L([-48, -28, -76, -42, -70, -18], col || '#e4472f'); }
  if (k === 'mask') { rect(c, -48, -20, 96, 26, col || INK, 12, null, 0); for (const s of [-1, 1]) oval(c, s * 18, -7, 10, 8, '#fff', null, 0), circ(c, s * 18 + 2, -7, 4, INK, null, 0); }
  if (k === 'tophat') { oval(c, 0, -36, 48, 10, col || INK, INK, W); rect(c, -29, -90, 58, 54, col || INK, 5, INK, W); rect(c, -29, -52, 58, 11, '#e4472f', 0, null, 0); }
  if (k === 'bow') { L([0, -42, -28, -60, -28, -28], col || '#ff4d6d'); L([0, -42, 28, -60, 28, -28], col || '#ff4d6d'); circ(c, 0, -43, 8, col || '#ff4d6d', INK, W); }
  if (k === 'wizard') { L([-46, -30, 6, -112, 46, -30], col || '#5b3fd0'); star(c, 2, -58, 11, '#ffd23f', null, 0); oval(c, 0, -30, 60, 11, col || '#5b3fd0', INK, W); }
  if (k === 'horns') for (const s of [-1, 1]) L([s * 22, -38, s * 44, -76, s * 42, -28], col || '#fff3df');
  if (k === 'glasses') { for (const s of [-1, 1]) circ(c, s * 19, -6, 16, null, INK, W + 1); line(c, -4, -8, 4, -8, INK, W); }
  if (k === 'shades') { rect(c, -38, -18, 34, 21, INK, 8, null, 0); rect(c, 4, -18, 34, 21, INK, 8, null, 0); line(c, -44, -14, 44, -14, INK, 6); }
}

// ---------- effects
export class Fx {
  constructor() { this.p = []; this.f = []; this.shake = 0; }
  burst(x, y, n = 12, cols = ['#ffd23f', '#ff7b3a', '#fff'], o = {}) { for (let i = 0; i < n; i++) { const a = o.dir != null ? o.dir + rnd(-.5, .5) * (o.spread || 1) : rnd(TAU), s = rnd(.25, 1) * (o.v || 260); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: rnd(.4, 1) * (o.r || 9), t: 0, l: rnd(.5, 1) * (o.l || .7), c: pick(cols), g: o.g ?? 300, ink: o.ink }); } if (this.p.length > 500) this.p.splice(0, this.p.length - 500); }
  puff(x, y, r = 10, c = '#fff', o = {}) { this.p.push({ x, y, vx: (o.vx || 0) + rnd(-12, 12), vy: (o.vy || 0) + rnd(-12, 12), r, t: 0, l: o.l || .6, c, g: o.g || 0 }); }
  say(s, x, y, col = '#fff', size = 28) { this.f.push({ s, x, y, col, size, t: 0 }); }
  update(dt) { this.shake = Math.max(0, this.shake - dt * 40); for (const p of this.p) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 1.2; } this.p = this.p.filter(p => p.t < p.l); for (const f of this.f) f.t += dt; this.f = this.f.filter(f => f.t < 1.1); }
  draw(c) { for (const p of this.p) { const k = 1 - p.t / p.l; c.beginPath(); c.arc(p.x, p.y, p.r * (.3 + .7 * k), 0, TAU); c.globalAlpha = Math.min(1, k * 2); c.fillStyle = p.c; c.fill(); if (p.ink) { c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); } } c.globalAlpha = 1; for (const f of this.f) { c.globalAlpha = clamp(3 - f.t * 2.8, 0, 1); text(c, f.s, f.x, f.y - f.t * 46, f.size * Math.min(1, .5 + f.t * 5), f.col, { o: INK }); } c.globalAlpha = 1; }
}

// ---------- runtime
export function start(G) {
  const doc = document, st = doc.documentElement.style, pal = G.pal || {}; doc.title = G.title;
  for (const k of ['bg', 'ink', 'acc', 'paper', 'on']) if (pal[k]) st.setProperty('--' + k, pal[k]);
  doc.body.insertAdjacentHTML('beforeend', `<canvas id="game" tabindex="0" aria-label="${G.title}"></canvas><div id="pad"></div><button id="menu" aria-label="Pause">II</button><section class="sheet" id="sheet"><div class="box"></div></section>`);
  const cv = doc.getElementById('game'), c = cv.getContext('2d'), sheet = doc.getElementById('sheet'), box = sheet.firstElementChild, menu = doc.getElementById('menu'), pad = doc.getElementById('pad');
  const W = G.W || 1280, H = G.H || 720, keys = new Set(), hit = new Set(), touch = matchMedia('(pointer:coarse)').matches;
  const g = { W, H, l: 0, t: 0, r: W, b: H, time: 0, keys, touch, fx: new Fx(), mouse: { x: W / 2, y: H / 2, down: false, hit: false, up: false, sx: 0, sy: 0, right: false, rhit: false, dx: 0, dy: 0 }, opt: {}, state: 'title', demo: true,
    key: (...k) => k.some(q => keys.has(q)), tap: (...k) => k.some(q => hit.has(q)), snd,
    end(o = {}) { if (g.state !== 'play') return; g.state = 'ending'; g.result = o; g.endT = o.wait ?? 1.1; (o.win ? snd.win : snd.lose).call(snd); },
    lock() { try { cv.requestPointerLock?.()?.catch?.(() => {}); } catch { /* optional */ } }, best: () => store.get(bk(), 0), c };
  const bk = () => G.id + '.best' + (g.opt.mode ? '.' + g.opt.mode : '');
  for (const o of G.opts || []) g.opt[o.id] = store.get(G.id + '.' + o.id, o.def ?? o.of[0][0]);
  let sc = 1, last = 0, pend = 0, dpr = 1;
  const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); const w = innerWidth, h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; sc = Math.min(w / W, h / H); g.l = -(w / sc - W) / 2; g.r = W - g.l; g.t = -(h / sc - H) / 2; g.b = H - g.t; g.scale = sc; };
  addEventListener('resize', fit); fit();
  const label = () => `<button class="snd" data-a="mute">${muted ? 'Sound off' : 'Sound on'}</button>`, home = '<a class="btn" href="../../">All games</a>';
  const optRow = () => (G.opts || []).map(o => `<div class="row" role="group" aria-label="${o.name}"><span>${o.name}</span>${o.of.map(([v, n]) => `<button class="opt" data-o="${o.id}" data-v="${v}" aria-pressed="${String(g.opt[o.id]) === String(v)}">${n}</button>`).join('')}</div>`).join('');
  function title() { g.state = 'title'; g.demo = true; reset(); sheet.hidden = false; menu.hidden = true; pad.hidden = true; box.innerHTML = `<h1>${G.title}</h1><p>${G.tag}</p><ul>${G.how.map(h => `<li>${h}</li>`).join('')}</ul>${optRow()}<div class="row"><button class="go" data-a="play">${G.go || 'Play'}</button>${label()}${home}</div>`; }
  function reset() { g.time = 0; g.fx = new Fx(); hit.clear(); G.init(g); }
  function play() { wake(); g.demo = false; g.state = 'play'; reset(); sheet.hidden = true; menu.hidden = false; pad.hidden = !touch; music.play(G.music); cv.focus(); }
  function pause() { if (g.state !== 'play') return; g.state = 'pause'; stopTune(); keys.clear(); doc.exitPointerLock?.(); sheet.hidden = false; box.innerHTML = `<h1>Paused</h1><ul>${G.how.map(h => `<li>${h}</li>`).join('')}</ul><div class="row"><button class="go" data-a="resume">Resume</button><button data-a="play">Restart</button>${label()}${home}</div>`; }
  function resume() { g.state = 'play'; sheet.hidden = true; if (!muted) startTune(tune); cv.focus(); }
  function done() { const o = g.result; g.state = 'over'; stopTune(); doc.exitPointerLock?.(); let b = ''; if (o.score != null) { const old = store.get(bk(), null), better = old == null || (o.low ? o.score < old : o.score > old); if (better && !o.nobest) store.set(bk(), o.score); b = `<div class="score">${o.fmt ? o.fmt(o.score) : o.score}</div>${o.nobest ? '' : `<p>${better ? 'New best!' : 'Best: ' + (o.fmt ? o.fmt(old) : old)}</p>`}`; } sheet.hidden = false; menu.hidden = true; pad.hidden = true; box.innerHTML = `<h1>${o.title || (o.win ? 'You win!' : 'Game over')}</h1>${o.text ? `<p>${o.text}</p>` : ''}${b}<div class="row"><button class="go" data-a="play">${o.next || 'Play again'}</button><button data-a="title">Menu</button>${home}</div>`; box.querySelector('.go').focus({ preventScroll: true }); }
  sheet.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.o) { const o = G.opts.find(q => q.id === b.dataset.o), v = o.of.find(q => String(q[0]) === b.dataset.v)[0]; g.opt[o.id] = v; store.set(G.id + '.' + o.id, v); box.querySelectorAll(`[data-o="${o.id}"]`).forEach(q => q.setAttribute('aria-pressed', q === b)); reset(); return; } const a = b.dataset.a; if (a === 'play') play(); if (a === 'resume') resume(); if (a === 'title') title(); if (a === 'mute') { muted = !muted; store.set('mute', muted); wake(); if (master) master.gain.value = muted ? 0 : .5; b.textContent = muted ? 'Sound off' : 'Sound on'; } });
  menu.onclick = pause; doc.addEventListener('visibilitychange', () => doc.hidden && pause());
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (g.state !== 'play') { if (e.code === 'Escape' && g.state === 'pause') resume(); if (e.code === 'Enter' && g.state === 'title' && doc.activeElement === doc.body) play(); return; } if (e.code === 'Escape' || (e.code === 'KeyP' && !G.usesP)) { pause(); return; } if (!keys.has(e.code)) hit.add(e.code); keys.add(e.code); if (/^(Arrow|Space|Tab|Slash|Quote|Enter)/.test(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  const pt = e => { const m = g.mouse; if (doc.pointerLockElement === cv) { m.dx += e.movementX; m.dy += e.movementY; return; } const x = e.clientX / sc + g.l, y = e.clientY / sc + g.t; if (m.down || e.pointerType === 'mouse') { m.dx += (x - m.x) * sc; m.dy += (y - m.y) * sc; } m.x = x; m.y = y; };
  let id = null; cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.focus(); wake(); if (id !== null && e.pointerType !== 'mouse') return; id = e.pointerId; try { cv.setPointerCapture(id); } catch { /* synthetic */ } const m = g.mouse; if (doc.pointerLockElement !== cv) { m.x = e.clientX / sc + g.l; m.y = e.clientY / sc + g.t; } if (e.button === 2) { m.right = m.rhit = true; return; } m.down = m.hit = true; m.sx = m.x; m.sy = m.y; });
  cv.addEventListener('pointermove', e => { if (id !== null && e.pointerId !== id && e.pointerType !== 'mouse') return; pt(e); });
  const lift = e => { if (id !== null && e.pointerId !== id) return; id = null; const m = g.mouse; if (e.button === 2) m.right = false; else { if (m.down) m.up = true; m.down = false; } }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());
  if (G.pad) for (const side of G.pad) { const d = doc.createElement('div'); for (const [k, l] of side) { const b = doc.createElement('button'); b.textContent = l; b.setAttribute('aria-label', k); b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } keys.add(k); hit.add(k); }; b.onpointerup = b.onpointercancel = () => keys.delete(k); d.append(b); } pad.append(d); }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (g.state !== 'pause' && g.state !== 'over') { pend += dt; let n = 0; while (pend >= 1 / 60 && n++ < 6) { pend -= 1 / 60; step(1 / 60); } if (n > 6) pend = 0; }
    render();
  }
  function step(dt) { g.time += dt; g.fx.update(dt); G.update(g, dt); hit.clear(); const m = g.mouse; m.hit = m.up = m.rhit = false; m.dx = m.dy = 0; if (g.state === 'ending' && (g.endT -= dt) <= 0) done(); }
  function render() { const s = g.fx.shake; c.setTransform(sc * dpr, 0, 0, sc * dpr, (-g.l + (s ? rnd(-s, s) : 0)) * sc * dpr, (-g.t + (s ? rnd(-s, s) : 0)) * sc * dpr); G.draw(c, g); }
  window.__game = { g, G, play, title, step, render, keys, hit };
  title(); requestAnimationFrame(frame); doc.fonts?.load('20px Lilita').catch(() => {}); doc.fonts?.load('500 20px Fredoka').catch(() => {});
}
