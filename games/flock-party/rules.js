// Slide a flock until something stops it. t: tiles as text. # fence, . lawn, 1-3 long grass, F flower bed, H hill (+1 appetite)
export const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const open = L => ({ need: [...L.t].map(c => c >= '1' && c <= '3' ? +c : 0), s: L.s.map((q, id) => ({ id, x: q[0], y: q[1], w: q[2] })) });
export function slide(L, S, id, d) {
  const st = { need: S.need.slice(), s: S.s.map(q => ({ ...q })) }, q = st.s.find(q => q.id === id), [dx, dy] = DIR[d], path = [[q.x, q.y]], ev = []; let bad = false;
  for (;;) { const x = q.x + dx, y = q.y + dy, i = y * L.w + x, t = x < 0 || y < 0 || x >= L.w || y >= L.h ? '#' : L.t[i]; if (t === '#') break; q.x = x; q.y = y; path.push([x, y]); if (t === 'F') { bad = true; break; } const o = st.s.find(k => k !== q && k.x === x && k.y === y); if (t === 'H') q.w = Math.min(4, q.w + 1); if (st.need[i] && q.w) { const n = Math.min(st.need[i], q.w); st.need[i] -= n; q.w -= n; ev.push([path.length - 1, i, n]); } if (o) { o.w = Math.min(6, o.w + q.w); st.s.splice(st.s.indexOf(q), 1); if (st.need[i] && o.w) { const n = Math.min(st.need[i], o.w); st.need[i] -= n; o.w -= n; ev.push([path.length - 1, i, n]); } break; } }
  return { st, path, ev, bad, moved: path.length > 1 };
}
export const won = S => S.need.every(n => !n);
export function solve(L, S = open(L), max = 40000) { const key = s => s.need.join('') + '|' + s.s.map(q => [q.x, q.y, q.w]).sort().join(';'), q = [[S, null]], seen = new Set([key(S)]); for (let i = 0; i < q.length && i < max; i++) { const [s] = q[i]; if (won(s)) { const m = []; let n = q[i]; while (n[1]) { m.unshift(n[2]); n = n[1]; } return m; } for (const k of s.s) for (let d = 0; d < 4; d++) { const r = slide(L, s, k.id, d); if (!r.moved || r.bad) continue; const z = key(r.st); if (!seen.has(z)) { seen.add(z); q.push([r.st, q[i], [k.id, d]]); } } } return null; }
