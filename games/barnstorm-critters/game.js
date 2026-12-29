import { start, critter, Fx, rnd, irnd, pick, clamp, damp, norm, shuffle, seeded, TAU, INK, circ, oval, poly, rect, line, text, cloud, star, grad, fs, rr, snd } from '../../kit/kit.js';

const CREW = [['fox', '#ff6b3d', 'Rusty'], ['penguin', '#3aa7ff', 'Pip'], ['duck', '#ffd23f', 'Quill'], ['frog', '#57c84d', 'Hopper'], ['pig', '#ff7fa8', 'Truffle'], ['raccoon', '#8a7dff', 'Bandit'], ['tiger', '#ff9f1c', 'Stripe'], ['koala', '#2ec4b6', 'Gum']];
const KEYS = [['ArrowLeft', 'ArrowRight', '← →'], ['KeyA', 'KeyD', 'A D'], ['KeyJ', 'KeyL', 'J L'], ['KeyV', 'KeyN', 'V N'], ['KeyQ', 'KeyE', 'Q E'], ['KeyU', 'KeyO', 'U O'], ['Digit5', 'Digit7', '5 7'], ['Digit9', 'Minus', '9 -']];
const ROUNDS = [
  { n: 'Golden Hour', d: 'Nothing up here but feathers and grudges.', sky: ['#ff8f5a', '#ffc46b', '#ffe9b0'], hill: ['#e8795a', '#c65a5a', '#7d3f5c'], sun: '#fff3c4' },
  { n: 'Crosswind', d: 'Watch the streamers. Gusts shove every plane.', sky: ['#3db8b0', '#9fe0c0', '#fdf3c0'], hill: ['#57b68c', '#3b8f7c', '#22606a'], sun: '#fffbe0', wind: 1 },
  { n: 'Smoke Screen', d: 'Guns cannot lock on to a plane inside the smoke.', sky: ['#a08ab8', '#d6a9b9', '#f8d9c0'], hill: ['#a8799a', '#7c5b88', '#4c3d6c'], sun: '#ffe9d6', smoke: 1 },
  { n: 'Coconut Drop', d: 'Someone above is emptying a crate. Avoid the shadow.', sky: ['#2f7fd1', '#76c5ee', '#d9f6ea'], hill: ['#4fae7a', '#2f8a66', '#1d5a55'], sun: '#ffffff', nuts: 1 },
  { n: 'Fireworks Night', d: 'Rockets, wind and coconuts. Every kill counts double.', sky: ['#1a1446', '#44286f', '#a4427c'], hill: ['#4b2f73', '#34225a', '#1e1540'], sun: '#ffe08a', wind: 1, nuts: 1, rockets: 1, night: 1 }];
const SPEED = 235, TURN = 3, SHOT = 580, RANGE = 285, HP = 5, LEN = 45, GROUND = 640;
let S;

const L = g => g.l, span = g => g.r - g.l;
const dx = (g, a, b) => { let d = b - a; const w = span(g); if (d > w / 2) d -= w; if (d < -w / 2) d += w; return d; };
const wrap = (g, o) => { const w = span(g); if (o.x > g.r) o.x -= w; if (o.x < g.l) o.x += w; };

function init(g) {
  const humans = g.demo ? 0 : +g.opt.humans, total = Math.max(+g.opt.planes, humans);
  S = { p: CREW.slice(0, total).map(([kind, col, name], i) => ({ i, kind, col, name, bot: i >= humans, skill: rnd(.35, .8), score: 0, turn: 0 })), round: -1 };
  next(g);
}
function next(g) {
  S.round++; S.R = ROUNDS[S.round]; S.t = 0; S.wait = g.demo ? 0 : 3.4; S.over = 0; S.shots = []; S.bal = []; S.balT = 3; S.nuts = []; S.drop = null; S.rock = []; S.wind = 0; S.gust = null; S.evT = 4; S.ev = 0; S.smoke = [];
  const ord = shuffle(S.p.map((_, i) => i)), n = ord.length;
  S.p.forEach((p, i) => { const k = ord[i]; Object.assign(p, { mode: 'plane', x: g.l + (k + .5) / n * span(g), y: 200 + k % 3 * 110, a: k % 2 ? Math.PI : 0, v: SPEED, w: 0, kx: 0, ky: 0, hp: HP, inv: 2, heat: 0, cool: 0, rest: 0, shield: 0, triple: 0, bomb: 0, by: null, byT: 0, pts: 0, think: 0, roam: rnd(1, 4), way: null, load: 0, vx: 0, puff: 0, face: k % 2 ? -1 : 1 }); });
  if (S.R.smoke) for (let i = 0; i < 5; i++) S.smoke.push({ x: g.l + (i + .5) / 5 * span(g), y: rnd(150, 500), r: rnd(110, 150), v: rnd(14, 34) * pick([-1, 1]) });
}
const hidden = (g, q) => S.smoke.some(f => Math.hypot(dx(g, f.x, q.x), (q.y - f.y) * 1.35) < f.r * .9);

function hurt(g, p, n, by, how) {
  if (p.mode !== 'plane' || p.inv > 0 || S.over) return false;
  if (p.shield > 0) { p.shield--; p.inv = .3; snd.tone(900, .12, 'triangle', .2, 500); g.fx.burst(p.x, p.y, 8, ['#8fe3ff', '#fff']); return false; }
  if (by && by !== p) { p.by = by; p.byT = 5; } p.hp -= n; p.inv = how === 'shot' ? .5 : 1; p.ouch = .4; snd.hit(); g.fx.burst(p.x, p.y, 9, [p.col, '#fff', '#ffd23f'], { v: 220 });
  if (p.hp <= 0) {
    const k = p.byT > 0 ? p.by : null, v = S.round === 4 ? 2 : 1; p.mode = 'fall'; p.vy = -170; p.ft = 0;
    if (k) { k.score += v; k.pts += v; g.fx.say('+' + v, k.x, k.y - 40, k.col, 40); } snd.tone(700, .8, 'sawtooth', .1, 90);
  } return true;
}
function sight(g, p) {
  let best = null, bd = RANGE;
  for (const q of S.p) { if (q === p || q.mode !== 'plane') continue; const d0 = Math.hypot(dx(g, p.x, q.x), q.y - p.y); if (d0 > bd || (d0 > 120 && hidden(g, q))) continue; const tt = d0 / SHOT, off = norm(Math.atan2(q.y + Math.sin(q.a) * q.v * tt - p.y, dx(g, p.x, q.x) + Math.cos(q.a) * q.v * tt) - p.a); if (Math.abs(off) < .1 + 13 / d0) { best = { q, off, d: d0 }; bd = d0; } }
  return best;
}
function boom(g, x, y) { snd.boom(); g.fx.shake = Math.max(g.fx.shake, 9); g.fx.burst(x, y, 26, ['#ffd23f', '#ff7b3a', '#fff', '#5a4a6a'], { v: 380, r: 15, ink: 1 }); }

function plane(g, p, dt) {
  p.inv -= dt; p.byT -= dt; p.triple -= dt; p.cool -= dt; p.rest -= dt; let turn = p.turn; const up = Math.sin(p.a), right = Math.cos(p.a) >= 0;
  if (p.y < g.t + 45 && up < .1) turn = right ? 1 : -1;
  if (S.over && p.y > 480) turn = up > -.2 ? (right ? -1 : 1) : 0;
  p.w = damp(p.w, turn * TURN, 14, dt); p.a = norm(p.a + p.w * dt); p.v = damp(p.v, SPEED + 70 * up, 1.4, dt); p.kx = damp(p.kx, 0, 3, dt); p.ky = damp(p.ky, 0, 3, dt);
  p.x += (Math.cos(p.a) * p.v + p.kx + S.wind) * dt; p.y += (Math.sin(p.a) * p.v + p.ky) * dt; wrap(g, p); p.y = Math.max(g.t + 15, p.y);
  if (p.y > GROUND - 16) { p.y = GROUND - 16; p.a = right ? -.55 : Math.PI + .55; p.ky = -110; p.w = 0; hurt(g, p, 1, null, 'ground'); g.fx.burst(p.x, GROUND, 8, ['#e8c48a', '#c79a62']); }
  if ((p.puff -= dt) < 0) { p.puff = .07; g.fx.puff(p.x - Math.cos(p.a) * 34, p.y - Math.sin(p.a) * 34, p.hp <= 2 ? 10 : 5, p.hp <= 2 ? '#4a3f55' : '#ffffffb0', { l: p.hp <= 2 ? .9 : .5 }); }
  if (S.over) return;
  const s = p.aim = sight(g, p), want = g.opt.guns === 'hand' && !p.bot ? p.fire : !!s; if (p.rest > 0) return; if (!want) { p.heat = Math.max(0, p.heat - dt * 6); return; } if (p.cool > 0) return;
  p.cool = .12; if (++p.heat >= 6) { p.heat = 0; p.rest = 1; } const base = p.a + (s ? clamp(s.off, -.12, .12) : 0);
  for (const k of p.triple > 0 ? [-.15, 0, .15] : [0]) { const a = base + k + rnd(-.05, .05); S.shots.push({ x: p.x + Math.cos(p.a) * 40, y: p.y + Math.sin(p.a) * 40, vx: Math.cos(a) * SHOT, vy: Math.sin(a) * SHOT, t: RANGE / SHOT + .06, own: p }); } snd.tone(340 + p.i * 25, .05, 'square', .06, 160);
}
function ghost(g, p, dt) {
  p.vx = damp(p.vx, p.turn * 260, 6, dt); p.x += (p.vx + S.wind * .5) * dt; wrap(g, p); p.y = damp(p.y, g.t + 95 + Math.sin(g.time * 3 + p.i) * 8, 3, dt); p.load = Math.min(1, p.load + dt / 1.6); p.stay -= dt; if (p.turn) p.face = p.turn;
  const under = S.p.some(q => q.mode === 'plane' && q.inv <= 0 && Math.abs(dx(g, p.x, q.x + Math.cos(q.a) * q.v * Math.min(1, (q.y - p.y) / 620))) < 42);
  if (p.load >= 1 && (g.opt.guns === 'hand' && !p.bot ? p.fire : under)) { p.load = 0; S.nuts.push({ x: p.x, y: p.y + 45, v: 260, own: p, piano: 1, a: 0 }); snd.tone(1200, .7, 'sine', .1, 260); }
  if (p.stay <= 0) back(g, p);
}
function back(g, p) { Object.assign(p, { mode: 'plane', a: p.x > 640 ? Math.PI : 0, v: SPEED, w: 0, kx: 0, ky: 0, hp: HP, inv: 2.2, by: null, shield: 0, triple: 0, heat: 0, rest: 0 }); g.fx.burst(p.x, p.y, 14, [p.col, '#fff']); snd.pop(); }

function think(g, p, dt) {
  if ((p.think -= dt) > 0) return; p.think = rnd(.1, .22) + (1 - p.skill) * .14; p.roam -= p.think; if (p.roam < -3) { p.roam = rnd(1.5, 3) + (1 - p.skill) * 2; p.way = { x: g.l + rnd(span(g)), y: rnd(120, 500) }; }
  if (p.mode === 'ghost') { let bd = 1e9; for (const q of S.p) if (q.mode === 'plane') { const d = dx(g, p.x, q.x + Math.cos(q.a) * q.v * .6); if (Math.abs(d) < Math.abs(bd)) bd = d; } p.turn = Math.abs(bd) > 20 && bd < 1e8 ? Math.sign(bd) : 0; return; }
  const c = Math.cos(p.a), s = Math.sin(p.a), right = c >= 0; let want = null;
  if (p.y + s * p.v * .8 > 555 && s > -.3) want = right ? -.75 : Math.PI + .75; else if (p.y < g.t + 120 && s < -.1) want = right ? .45 : Math.PI - .45;
  else {
    const near = S.p.find(q => q !== p && q.mode === 'plane' && Math.hypot(dx(g, p.x, q.x), q.y - p.y) < 105 && Math.abs(norm(Math.atan2(q.y - p.y, dx(g, p.x, q.x)) - p.a)) < .7); if (near) { p.turn = Math.sign(norm(p.a - Math.atan2(near.y - p.y, dx(g, p.x, near.x)))) || 1; p.think = .22; return; }
    if (p.skill > .5 && (S.nuts.some(n => n.y < p.y && Math.abs(dx(g, n.x, p.x + c * 100)) < 50) || S.drop && Math.abs(dx(g, S.drop.x, p.x + c * 130)) < S.drop.w / 2)) want = right ? Math.PI : 0;
    else { let bs = 1e9; if (p.roam > 0 && p.way) { want = Math.atan2(p.way.y - p.y, dx(g, p.x, p.way.x)); bs = 500; } else for (const q of S.p) if (q !== p && q.mode === 'plane') { const X = dx(g, p.x, q.x), Y = q.y - p.y, d = Math.hypot(X, Y), tt = Math.min(.8, d / 600), a = Math.atan2(Y + Math.sin(q.a) * q.v * tt, X + Math.cos(q.a) * q.v * tt), sc = d + Math.abs(norm(a - p.a)) * 140; if (sc < bs) { bs = sc; want = a; } }
      for (const b of S.bal) { const X = dx(g, p.x, b.x), Y = b.y - p.y, d = Math.hypot(X, Y), a = Math.atan2(Y, X); if (b.y < 560 && d < 220 && d + Math.abs(norm(a - p.a)) * 140 < bs) { bs = d; want = a; } } want += (1 - p.skill) * rnd(-.6, .6); }
  } const e = want == null ? 0 : norm(want - p.a); p.turn = Math.abs(e) < .13 ? 0 : Math.sign(e);
}
function events(g, dt) {
  const R = S.R; if ((S.evT -= dt) <= 0) {
    const k = []; if (R.wind) k.push('wind'); if (R.nuts) k.push('nuts'); if (R.rockets) k.unshift('rockets'); S.evT = R.rockets ? 5.5 : 8.5; const e = k[S.ev++ % (k.length || 1)];
    if (e === 'wind') { S.gust = { d: pick([-1, 1]), w: 2.5, t: 4 }; } if (e === 'nuts') S.drop = { x: g.l + rnd(.2, .8) * span(g), w: 330, warn: 2.5, t: 4, n: 0 };
    if (e === 'rockets') for (let i = 0; i < 3; i++) S.rock.push({ x: g.l + (i + rnd(.2, .8)) / 3 * span(g), y: GROUND, warn: 2 + i * .3, top: rnd(150, 420) });
  }
  const G = S.gust; let aim = 0; if (G) { if (G.w > 0) { G.w -= dt; if (G.w <= 0) snd.noise(1.4, .3, 700, 'bandpass'); } else { G.t -= dt; aim = G.d * 165; if (G.t < 0) S.gust = null; } } S.wind = damp(S.wind, aim, 3, dt);
  const d = S.drop; if (d) { if (d.warn > 0) d.warn -= dt; else { d.t -= dt; d.n += dt * 8; while (d.n > 1) { d.n--; S.nuts.push({ x: d.x + rnd(-.5, .5) * d.w, y: g.t - 20, v: 200, a: rnd(TAU) }); } if (d.t < 0) S.drop = null; } }
  for (const n of S.nuts) { n.v += 420 * dt; n.y += Math.min(n.v, 520) * dt; n.a += dt * 3; if (n.y > GROUND) { n.dead = 1; g.fx.burst(n.x, GROUND, 6, ['#fff', '#8a5a30']); if (n.piano) { snd.noise(.2, .3, 900); [262, 330, 415].forEach(f => snd.tone(f, .5, 'triangle', .1)); } continue; } for (const p of S.p) if (p.mode === 'plane' && p !== n.own && Math.hypot(dx(g, n.x, p.x), n.y - p.y) < (n.piano ? 48 : 34)) { n.dead = 1; g.fx.burst(n.x, n.y, 10, ['#fff', '#8a5a30', '#ffd23f']); if (hurt(g, p, n.piano ? 2 : 1, n.own, 'nut') && n.own?.mode === 'ghost') { g.fx.say('Bullseye!', n.own.x, n.own.y, '#fff'); back(g, n.own); } break; } } S.nuts = S.nuts.filter(n => !n.dead);
  for (const r of S.rock) { if (r.warn > 0) { r.warn -= dt; if (r.warn <= 0) snd.tone(300, .5, 'sine', .15, 1500); continue; } r.y -= 720 * dt; g.fx.puff(r.x, r.y + 14, 6, '#ffd23f', { l: .3 }); if (r.y < r.top) { r.dead = 1; snd.boom(); g.fx.burst(r.x, r.y, 46, [pick(['#ff4d6d', '#5de2ff', '#9be564', '#ffd23f']), '#fff'], { v: 460, r: 8, g: 140, l: 1 }); for (const p of S.p) if (Math.hypot(dx(g, r.x, p.x), p.y - r.y) < 95) hurt(g, p, 2, null, 'rocket'); } } S.rock = S.rock.filter(r => !r.dead);
  for (const f of S.smoke) { f.x += f.v * dt; wrap(g, f); }
}
function update(g, dt) {
  for (const p of S.p) if (!p.bot) { const [a, b] = KEYS[p.i], l = g.key(a) || (g.touch && p.i === 0 && g.mouse.down && g.mouse.x < 640), r = g.key(b) || (g.touch && p.i === 0 && g.mouse.down && g.mouse.x >= 640); p.turn = r - l; p.fire = l && r; }
  if (S.wait > 0) { const a = Math.ceil(S.wait); S.wait -= dt; if (Math.ceil(S.wait) !== a) snd.tone(S.wait <= 0 ? 880 : 440, .15, 'square', .15); return; }
  S.t += dt; if (!S.over) events(g, dt);
  for (const p of S.p) { p.ouch = (p.ouch || 0) - dt; if (p.bot && !S.over) think(g, p, dt); if (p.mode === 'plane') plane(g, p, dt); else if (p.mode === 'fall') { p.ft += dt; p.vy += 430 * dt; p.y += p.vy * dt; p.x += (Math.cos(p.a) * 60 + S.wind) * dt * .5; p.a += 8 * dt; wrap(g, p); g.fx.puff(p.x, p.y, 11, '#4a3f55'); if (p.y > GROUND) { boom(g, p.x, GROUND - 10); Object.assign(p, { mode: 'ghost', stay: 6.5, load: 0, vx: 0 }); } } else if (!S.over) ghost(g, p, dt); }
  for (let i = 0; i < S.p.length; i++) for (let j = i + 1; j < S.p.length; j++) { const a = S.p[i], b = S.p[j]; if (a.mode !== 'plane' || b.mode !== 'plane' || a.inv > 0 || b.inv > 0) continue; const X = dx(g, a.x, b.x), Y = b.y - a.y, d = Math.hypot(X, Y) || 1; if (d > 42) continue; a.kx -= X / d * 220; a.ky -= Y / d * 220; b.kx += X / d * 220; b.ky += Y / d * 220; hurt(g, a, 1, b, 'bump'); hurt(g, b, 1, a, 'bump'); }
  for (const s of S.shots) { s.t -= dt; s.x += (s.vx + S.wind * .5) * dt; s.y += s.vy * dt; wrap(g, s); if (s.t <= 0 || s.y > GROUND) { s.dead = 1; continue; } for (const q of S.p) if (q !== s.own && q.mode === 'plane' && Math.hypot(dx(g, s.x, q.x), q.y - s.y) < 27) { s.dead = 1; hurt(g, q, 1, s.own, 'shot'); break; } } S.shots = S.shots.filter(s => !s.dead);
  if ((S.balT -= dt) <= 0 && S.bal.length < 3) { S.balT = rnd(4, 6.5); S.bal.push({ x: g.l + rnd(.08, .92) * span(g), y: GROUND + 20, k: pick(['shield', 'triple', 'wrench']), s: rnd(9) }); }
  for (const b of S.bal) { b.y -= 48 * dt; b.x += (Math.sin(S.t + b.s) * 14 + S.wind * .5) * dt; wrap(g, b); if (b.y < g.t - 60) b.dead = 1; for (const p of S.p) if (!b.dead && p.mode === 'plane' && Math.hypot(dx(g, b.x, p.x), p.y - b.y) < 52) { b.dead = 1; snd.coin(); g.fx.burst(b.x, b.y, 12, [p.col, '#fff']); if (b.k === 'shield') p.shield = 2; if (b.k === 'triple') p.triple = 7; if (b.k === 'wrench') p.hp = Math.min(HP, p.hp + 2); g.fx.say({ shield: 'Bubble!', triple: 'Triple shot!', wrench: 'Patched up!' }[b.k], b.x, b.y, '#fff', 24); } } S.bal = S.bal.filter(b => !b.dead);
  if (!S.over && S.t > LEN) { S.over = .001; snd.win(); }
  if (S.over) { S.over += dt; if (S.over > 4) { if (g.demo) init(g); else if (S.round < 4) next(g); else { const m = Math.max(...S.p.map(p => p.score)), w = S.p.filter(p => p.score === m), hs = S.p.filter(p => !p.bot); g.end({ wait: .1, win: w.some(p => !p.bot), title: w.length > 1 ? 'A shared trophy' : `${w[0].name} wins!`, text: [...S.p].sort((a, b) => b.score - a.score).map(p => `${p.name} ${p.score}`).join(' · '), score: hs.length === 1 ? hs[0].score : null }); } } }
}

// ---- drawing
function drawPlane(c, p, t) {
  c.save(); c.translate(p.x, p.y); if (p.inv > 0 && p.mode === 'plane' && Math.floor(t * 12) % 2) c.globalAlpha = .5; c.rotate(p.a); const f = Math.cos(p.a) >= 0 ? 1 : -1; if (p.mode === 'plane') p.face = damp(p.face, f, 12, .016); c.scale(1, Math.abs(p.face) < .15 ? .15 * f : p.face);
  line(c, 6, 14, 10, 27, INK, 4); circ(c, 11, 29, 7, '#3b3350', INK, 3); circ(c, 11, 29, 2, '#fff', null);
  poly(c, [-24, -6, -46, -24, -38, 2], p.col, INK, 3.5);                                       // tail fin
  c.beginPath(); c.moveTo(30, -11); c.quadraticCurveTo(-10, -17, -44, -4); c.quadraticCurveTo(-44, 4, -30, 7); c.quadraticCurveTo(0, 20, 30, 11); c.closePath(); fs(c, p.col, INK, 4);
  c.beginPath(); c.moveTo(-34, 2); c.quadraticCurveTo(0, 12, 28, 3); c.strokeStyle = '#ffffffa0'; c.lineWidth = 4; c.stroke();
  rect(c, 24, -12, 12, 24, '#fff6e2', 5, INK, 3.5); critter(c, p.kind, -8, -20, 15, { acc: 'aviator', mood: p.ouch > 0 ? 'wow' : p.mode === 'fall' ? 'ko' : p.aim ? 'mad' : 'ok', look: .6 });
  c.beginPath(); c.moveTo(-20, -9); c.quadraticCurveTo(-46, -16 + Math.sin(t * 14) * 5, -64, -11 + Math.sin(t * 14 + 1) * 8); c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; c.stroke();
  line(c, 8, -38, 6, -8, INK, 3); line(c, 20, -38, 18, -8, INK, 3); rect(c, -6, -44, 38, 9, p.col, 4, INK, 3.5); rect(c, -10, 5, 42, 9, p.col, 4, INK, 3.5);
  oval(c, 39, 0, 4, 26 * Math.abs(Math.sin(t * 40)) + 3, '#ffffffc0', INK, 2); circ(c, 38, 0, 4, '#ffd23f', INK, 2.5);
  if (p.shield > 0) { c.beginPath(); c.arc(-2, -6, 52, 0, TAU); c.fillStyle = '#8fe3ff40'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); } c.restore();
}
function drawGhost(c, p, t) { c.save(); c.translate(p.x, p.y); c.globalAlpha = .9; critter(c, p.kind, 0, 0, 24, { col: '#ffffff', mood: 'happy', acc: 'aviator' }); for (const s of [-1, 1]) oval(c, s * 40, 2 + Math.sin(t * 9) * 5, 16, 8, '#fff', INK, 3, s * -.4); oval(c, 0, -34, 17, 5, null, '#ffd23f', 4); c.globalAlpha = 1; if (p.load > .3) piano(c, 0, 46, p.load * .8); c.restore(); rect(c, p.x - 26, p.y + 74, 52, 8, '#0005', 4, null, 0); rect(c, p.x - 26, p.y + 74, 52 * p.stay / 6.5, 8, p.col, 4, null, 0); }
function piano(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); poly(c, [-30, -20, 14, -22, 30, -6, 30, 10, -30, 10], '#3b3350', INK, 3.5); rect(c, -34, 6, 68, 9, '#fff', 2, INK, 3); for (let i = -4; i < 5; i++) line(c, i * 7, 7, i * 7, 11, INK, 3); c.restore(); }
function scene(c, g) {
  const R = S.R, l = g.l, r = g.r, w = r - l, t = g.time; c.fillStyle = grad(c, g.t, GROUND, ...R.sky); c.fillRect(l - 20, g.t - 20, w + 40, g.b - g.t + 40);
  const k = clamp(S.t / LEN, 0, 1), sx = l + w * (.15 + .7 * k), sy = 330 - Math.sin(k * Math.PI) * 190 + 40; for (let i = 3; i; i--) { circ(c, sx, sy, 48 + i * 26, R.sun + '28', null); } circ(c, sx, sy, 50, R.sun, INK, 0);
  if (R.night) { const q = seeded(4); for (let i = 0; i < 60; i++) star(c, l + q() * w, g.t + q() * 420, 2 + q() * 4, '#fff', null, 0); }
  for (let i = 0; i < 6; i++) { const x = l + ((i * 271 + t * (8 + i * 3) + S.wind * .2) % (w + 300)) - 150; c.globalAlpha = .75; cloud(c, x, 110 + (i * 97) % 300, 50 + (i * 31) % 45, R.night ? '#6b4b92' : '#fff8ec', null, 0); } c.globalAlpha = 1;
  const ridge = (y, a, f, col, s) => { c.beginPath(); c.moveTo(l - 20, GROUND + 90); for (let x = l - 20; x <= r + 24; x += 16) c.lineTo(x, y - Math.abs(Math.sin(x * f + s)) * a - Math.sin(x * f * 2.7 + s) * a * .25); c.lineTo(r + 24, GROUND + 90); c.closePath(); c.fillStyle = col; c.fill(); };
  ridge(560, 150, .0042, R.hill[0], 1); ridge(590, 95, .0071, R.hill[1], 3); ridge(625, 45, .0125, R.hill[2], 5);
  // farm: barn, silo, fence, streamers
  const bx = 250; poly(c, [bx - 60, 640, bx - 60, 575, bx - 38, 545, bx, 528, bx + 38, 545, bx + 60, 575, bx + 60, 640], '#d64545', INK, 4); rect(c, bx - 22, 590, 44, 50, '#fff6e2', 2); line(c, bx - 22, 590, bx + 22, 640); line(c, bx + 22, 590, bx - 22, 640); rect(c, bx + 72, 540, 36, 100, '#cfd3e2', 4); c.beginPath(); c.arc(bx + 90, 540, 18, Math.PI, 0); fs(c, '#8d93ad'); 
  for (const x of [520, 980, 1130]) { line(c, x, 640, x, 545, INK, 5); for (let i = 0; i < 4; i++) { const f = clamp(S.wind / 165, -1, 1) || 0, a = Math.PI / 2 - f * 1.35 + Math.sin(t * 6 + i) * .12; poly(c, [x + Math.cos(a) * i * 16, 548 + Math.sin(a) * i * 16, x + Math.cos(a) * (i + 1) * 16, 548 + Math.sin(a) * (i + 1) * 16], null, i % 2 ? '#fff' : '#ff4d6d', 13 - i * 2); } }
  rect(c, l - 30, GROUND, w + 60, 160, R.night ? '#3a2a5e' : '#f0b45c', 0, INK, 5); for (let x = Math.floor(l / 60) * 60; x < r; x += 60) { rect(c, x, GROUND + 14, 32, 6, '#fff8', 3, null, 0); line(c, x + 45, GROUND, x + 45, GROUND - 14, INK, 4); } line(c, l, GROUND - 9, r, GROUND - 9, INK, 3);
}
function draw(c, g) {
  scene(c, g); const t = g.time, w = span(g);
  if (S.drop) { c.fillStyle = S.drop.warn > 0 ? `rgba(228,71,47,${.18 + .12 * Math.sin(t * 12)})` : '#00000018'; c.fillRect(S.drop.x - S.drop.w / 2, g.t - 20, S.drop.w, GROUND - g.t + 20); if (S.drop.warn > 0) text(c, 'Look up!', S.drop.x, 150, 34, '#fff', { o: INK }); }
  for (const r of S.rock) if (r.warn > 0) { line(c, r.x, GROUND, r.x, r.top, `rgba(255,255,255,${.25 + .2 * Math.sin(t * 16)})`, 5); poly(c, [r.x - 8, GROUND, r.x - 8, GROUND - 26, r.x, GROUND - 40, r.x + 8, GROUND - 26, r.x + 8, GROUND], '#ff4d6d', INK, 3); } else poly(c, [r.x - 7, r.y, r.x, r.y - 20, r.x + 7, r.y], '#ff4d6d', INK, 3);
  if (S.gust) text(c, (S.gust.d > 0 ? 'Gust  →' : '←  Gust'), 640, 110, 34, '#fff', { o: INK }); if (Math.abs(S.wind) > 20) for (let i = 0; i < 14; i++) { const x = g.l + (((i * 197 + t * S.wind * 4) % w) + w) % w, y = 90 + (i * 83) % 500; line(c, x, y, x + S.wind * .5, y, '#ffffff90', 4); }
  for (const b of S.bal) { const col = { shield: '#5ac8ff', triple: '#ff7b3a', wrench: '#7bd850' }[b.k]; line(c, b.x, b.y + 20, b.x, b.y + 40, INK, 3); oval(c, b.x, b.y, 21, 25, col, INK, 4); oval(c, b.x - 7, b.y - 10, 5, 7, '#fff9', null); rect(c, b.x - 14, b.y + 36, 28, 22, '#fff6e2', 5, INK, 3.5); if (b.k === 'shield') circ(c, b.x, b.y + 47, 6, '#5ac8ff', INK, 2.5); if (b.k === 'triple') for (const k of [-7, 0, 7]) circ(c, b.x + k, b.y + 47, 3, '#ff7b3a', INK, 1.5); if (b.k === 'wrench') { line(c, b.x - 6, b.y + 47, b.x + 6, b.y + 47, '#2f8a3a', 5); line(c, b.x, b.y + 41, b.x, b.y + 53, '#2f8a3a', 5); } }
  for (const s of S.shots) { c.save(); c.translate(s.x, s.y); c.rotate(Math.atan2(s.vy, s.vx)); rect(c, -10, -4, 18, 8, '#fff3a8', 4, INK, 2.5); c.restore(); }
  for (const n of S.nuts) if (n.piano) piano(c, n.x, n.y, 1); else { c.save(); c.translate(n.x, n.y); c.rotate(n.a); circ(c, 0, 0, 13, '#8a5a30', INK, 3.5); for (const k of [-4, 4]) circ(c, k, -3, 2, INK, null); c.restore(); }
  for (const p of S.p) for (const o of [0, p.x < g.l + 60 ? w : p.x > g.r - 60 ? -w : null]) { if (o === null || (o === 0 && 0)) continue; const x = p.x; p.x += o; if (p.mode === 'ghost') drawGhost(c, p, t); else drawPlane(c, p, t); if (p.mode === 'plane') { for (let i = 0; i < HP; i++) circ(c, p.x - 22 + i * 11, p.y - 58, 4, i < p.hp ? p.col : '#0004', INK, 1.5); } p.x = x; }
  for (const f of S.smoke) { c.globalAlpha = .93; for (let i = 0; i < 6; i++) circ(c, f.x + Math.cos(i * 1.05 + t * .1) * f.r * .5, f.y + Math.sin(i * 1.05 + t * .1) * f.r * .3, f.r * .52, i % 2 ? '#efe2e6' : '#e2d2dc', null); c.globalAlpha = 1; }
  g.fx.draw(c); if (g.demo) return;
  // scores
  const n = S.p.length, cw = Math.min(148, (w - 40) / n - 8), x0 = 640 - n * (cw + 8) / 2; S.p.forEach((p, i) => { const x = x0 + i * (cw + 8), y = g.b - 58; rect(c, x, y, cw, 48, p.col, 14, INK, 4); critter(c, p.kind, x + 24, y + 22, 15, { acc: 'aviator', mood: p.mode === 'plane' ? 'ok' : 'ko' }); if (cw > 110) text(c, p.bot ? p.name : KEYS[p.i][2], x + 66, y + 26, 17, INK, { max: 48 }); text(c, p.score, x + cw - 20, y + 26, 30, '#fff', { o: INK }); });
  rect(c, 540, 14, 200, 30, INK, 15, null, 0); rect(c, 545, 19, 190 * clamp(1 - S.t / LEN, 0, 1), 20, S.t > LEN - 10 ? '#ff4d6d' : '#ffd23f', 10, null, 0);
  if (S.wait > 0) { text(c, S.R.n, 640, 250, 92, '#fff', { o: INK, ow: 18 }); text(c, S.R.d, 640, 322, 25, '#fff', { o: INK, ow: 7, f: 'Fredoka', w: 600 }); text(c, Math.ceil(S.wait) > 3 ? '3' : Math.ceil(S.wait), 640, 420, 90, '#ffd23f', { o: INK }); for (const p of S.p) if (!p.bot) { rect(c, p.x - 50, p.y + 42, 100, 34, '#fff', 10); text(c, p.i === 0 && g.touch ? 'You' : KEYS[p.i][2], p.x, p.y + 60, 22); } }
  if (S.over) { const m = Math.max(...S.p.map(p => p.pts)), ws = S.p.filter(p => p.pts === m && m); text(c, ws.length ? (ws.length > 1 ? 'Shared glory' : ws[0].name + ' rules the sky') : 'Everybody missed', 640, 300, 70, '#fff', { o: INK, ow: 16 }); text(c, `Round ${S.round + 1} of 5`, 640, 365, 30, '#ffd23f', { o: INK }); }
}
start({ state: () => S, id: 'barnstorm-critters', title: 'Barnstorm Critters', tag: 'Eight stubborn animals. One small sky. Two keys each.', go: 'Take off', init, update, draw,
  how: ['<b>Steer</b> with ← →. More friends on the same keyboard use A D, J L, V N, Q E, U O, 5 7 and 9 -', '<b>Guns</b> fire by themselves when your nose is on a target', '<b>Shot down?</b> Haunt the sky as a ghost and drop a piano on someone to fly again', '<b>Balloons</b> carry a bubble shield, triple shot or a patch kit'],
  opts: [{ id: 'humans', name: 'Players', def: 1, of: [1, 2, 3, 4, 5, 6, 7, 8].map(n => [n, n]) }, { id: 'planes', name: 'Planes', def: 5, of: [2, 3, 4, 5, 6, 8].map(n => [n, n]) }, { id: 'guns', name: 'Guns', def: 'auto', of: [['auto', 'Automatic'], ['hand', 'Both keys fire']] }],
  pal: { bg: '#7d3f5c', acc: '#e4472f', paper: '#fff6e2' }, pad: [[['ArrowLeft', '⟲']], [['ArrowRight', '⟳']]], music: { seed: 11, bpm: 138, scale: 'major', root: 50, chords: [0, 3, 4, 0], lead: 'square', busy: .45, beat: 'fast' } });
