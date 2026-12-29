// The town is a grid: roads on every multiple of P, blocks between them.
import { seeded } from '../../kit/kit.js';
export const P = 440, R = 66, NX = 9, NY = 7, W = NX * P, H = NY * P;
const r = seeded(77), MAP = ['bbbpbbbbg', 'bpbbbbqbb', 'bbsbpbbbl', 'gbbbppbbb', 'blbqbbpbs', 'bbbbbbbbb', 'pbbbgbblp'];
const WALL = ['#e88f6c', '#f2c27c', '#8fb8c9', '#d98fa6', '#a8b87a', '#b79ad1', '#d9b08f', '#7fa8a0'], ROOF = ['#f7b69a', '#ffe0a8', '#b9dbe8', '#f2b6c8', '#cbd9a0', '#d6c0ea', '#f0d2b8', '#a9cfc7'];
export const blocks = [], trees = [], parked = [], signs = [];
const NAME = ['Noodle Bar', 'Records', 'Hats', 'Pet Shop', 'Diner', 'Books', 'Laundry', 'Toys', 'Tea Room', 'Cinema', 'Bakery', 'Bank'];
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
  const k = MAP[j][i], x = i * P + R, y = j * P + R, s = P - R * 2, b = { k, i, j, x, y, s, b: [] }, add = (X, Y, w, h, z) => { const q = Math.floor(r() * 8); b.b.push({ x: x + X, y: y + Y, w, h, z: z ?? .08 + r() * .13, c: WALL[q], t: ROOF[q], v: Math.floor(r() * 4), n: r() < .45 ? NAME[Math.floor(r() * 12)] : '' }); }, m = 32, u = s - m * 2;
  if (k === 'b') { const q = r(), a = 24; if (q < .3) { add(m, m, u, (u - a) / 2); add(m, m + (u + a) / 2, (u - a) / 2, (u - a) / 2); add(m + (u + a) / 2, m + (u + a) / 2, (u - a) / 2, (u - a) / 2); } else if (q < .6) { add(m, m, (u - a) / 2, u); add(m + (u + a) / 2, m, (u - a) / 2, (u - a) / 2); add(m + (u + a) / 2, m + (u + a) / 2, (u - a) / 2, (u - a) / 2); } else if (q < .85) for (const X of [0, 1]) for (const Y of [0, 1]) add(m + X * (u + a) / 2, m + Y * (u + a) / 2, (u - a) / 2, (u - a) / 2); else add(m, m, u, u, .2 + r() * .06); }
  if (k === 's') add(m, m, u, u * .55, .16), add(m, m + u * .7, u * .4, u * .3, .1);
  if (k === 'g') { add(m, m, u, 90, .12); b.b[0].n = 'Respray'; b.pad = [x + s / 2, y + 205]; }
  if (k === 'l') for (let q = 0; q < 6; q++) if (r() < .8) parked.push([x + 58 + (q % 3) * 96, y + 86 + (q > 2 ? 136 : 0), Math.PI / 2]);
  if (k === 'p') for (let q = 0; q < 11; q++) trees.push([x + 34 + r() * (s - 68), y + 34 + r() * (s - 68), 24 + r() * 14]); if (k === 'q') for (const X of [40, s - 40]) for (const Y of [40, s - 40]) trees.push([x + X, y + Y, 24]);
  if (k !== 'p' && k !== 'l') for (const [X, Y] of [[90, 12], [s - 90, 12], [12, s / 2], [s - 12, s / 2]]) if (r() < .4) trees.push([x + X, y + Y, 17]); blocks.push(b);
}
for (let n = 0; n < 26; n++) { const v = r() < .5, i = Math.floor(r() * (v ? NX + 1 : NX)), j = Math.floor(r() * (v ? NY : NY + 1)), d = r() < .5 ? 1 : -1; parked.push(v ? [i * P + d * 52, (j + .3 + r() * .4) * P, d > 0 ? Math.PI / 2 : -Math.PI / 2] : [(i + .3 + r() * .4) * P, j * P + d * 52, d > 0 ? 0 : Math.PI]); }
export const blockAt = (x, y) => { const i = Math.floor(x / P), j = Math.floor(y / P); return i >= 0 && j >= 0 && i < NX && j < NY ? blocks[j * NX + i] : null; };
// Push a circle out of walls. Returns the push direction or null.
export function solid(o, q) { let hit = null; for (const [lo, hi, k] of [[-R + q, W + R - q, 'x'], [-R + q, H + R - q, 'y']]) { if (o[k] < lo) { hit = k === 'x' ? [1, 0] : [0, 1]; o[k] = lo; } if (o[k] > hi) { hit = k === 'x' ? [-1, 0] : [0, -1]; o[k] = hi; } } const b = blockAt(o.x, o.y); if (b) for (const e of b.b) { const cx = Math.max(e.x, Math.min(o.x, e.x + e.w)), cy = Math.max(e.y, Math.min(o.y, e.y + e.h)), dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy); if (d >= q) continue; if (d > .01) { o.x = cx + dx / d * q; o.y = cy + dy / d * q; hit = [dx / d, dy / d]; } else { const s = [[o.x - e.x, -1, 0], [e.x + e.w - o.x, 1, 0], [o.y - e.y, 0, -1], [e.y + e.h - o.y, 0, 1]].sort((a, b) => a[0] - b[0])[0]; o.x += s[1] * (s[0] + q); o.y += s[2] * (s[0] + q); hit = [s[1], s[2]]; } } return hit; }
export function clear(x, y, X, Y) { const n = Math.ceil(Math.hypot(X - x, Y - y) / 26); for (let i = 1; i < n; i++) { const px = x + (X - x) * i / n, py = y + (Y - y) * i / n, b = blockAt(px, py); if (b && b.b.some(e => px > e.x - 20 && px < e.x + e.w + 20 && py > e.y - 20 && py < e.y + e.h + 20)) return false; } return true; }
