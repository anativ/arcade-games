import { GAMES } from './games.js';
import { critter } from '../kit/kit.js';
const main = document.getElementById('games'), D = Math.min(2, devicePixelRatio || 1);
document.getElementById('count').textContent = GAMES.length === 1 ? 'One game open. More on the way.' : `${GAMES.length} games open. Pick one.`;
for (const [id, name, line, col, kind, opt, tags] of GAMES) {
  const a = document.createElement('a'); a.href = `games/${id}/`; a.dataset.tags = tags; a.style.setProperty('--c', col);
  a.innerHTML = `<img src="assets/covers/${id}.jpg" alt="" loading="lazy" width="640" height="400"><canvas width="${92 * D}" height="${92 * D}" aria-hidden="true"></canvas><div><h2>${name}</h2><p>${line}</p></div>`;
  const c = a.querySelector('canvas').getContext('2d'); c.scale(D, D); critter(c, kind, 46, 56, 29, opt); main.append(a);
}
const links = [...main.children], shown = () => links.filter(a => !a.hidden);
document.querySelector('nav').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.id === 'any') { const l = shown(); l[Math.floor(Math.random() * l.length)]?.click(); return; }
  document.querySelectorAll('[data-f]').forEach(q => q.setAttribute('aria-pressed', q === b)); for (const a of links) a.hidden = a.style.display = b.dataset.f === 'all' || a.dataset.tags.split(' ').includes(b.dataset.f) ? '' : 'none', a.hidden = a.style.display === 'none';
});
addEventListener('keydown', e => {
  if (!e.key.startsWith('Arrow') || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('nav')) return; const l = shown(); if (!l.length) return; e.preventDefault();
  const n = getComputedStyle(main).gridTemplateColumns.split(' ').length, i = l.indexOf(document.activeElement), s = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key]; (l[i < 0 ? 0 : Math.max(0, Math.min(l.length - 1, i + s))]).focus();
});
// a line of mascots peeking over the title
const cv = document.getElementById('crew'), c = cv.getContext('2d'), team = GAMES.length > 7 ? GAMES.map(g => [g[4], g[5]]) : ['fox', 'penguin', 'duck', 'frog', 'pig', 'raccoon', 'tiger', 'koala', 'octo', 'robot', 'rabbit'].map(k => [k, {}]), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
function crew(t) { const w = cv.clientWidth, n = Math.min(team.length, Math.floor(w / 92)); if (cv.width !== w * D) { cv.width = w * D; cv.height = 120 * D; } c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, w, 120); for (let i = 0; i < n; i++) critter(c, team[i][0], w / 2 + (i - (n - 1) / 2) * 92, 80 + Math.sin(t / 420 + i * .9) * 6, 28, { ...team[i][1], blink: Math.floor(t / 180 + i * 7) % 23 === 0 }); if (!still) requestAnimationFrame(crew); }
requestAnimationFrame(crew);
