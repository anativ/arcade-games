// Tile-world physics for the side-on games. Units are pixels, solid(tx,ty) says what a tile is: 0 air, 1 wall, 2 one-way ledge.
export function move(b, dt, solid, T) {
  const was = b.y + b.h, hitX = (x, y0, y1) => { for (let ty = Math.floor(y0 / T); ty <= Math.floor((y1 - .01) / T); ty++) if (solid(Math.floor(x / T), ty) === 1) return true; return false; }; b.wall = 0; b.ceil = false;
  let n = Math.max(1, Math.ceil(Math.max(Math.abs(b.vx), Math.abs(b.vy)) * dt / (T * .45))); const h = dt / n; b.ground = false; while (n--) { b.x += b.vx * h; if (b.vx > 0 && hitX(b.x + b.w, b.y, b.y + b.h)) { b.x = Math.floor((b.x + b.w) / T) * T - b.w - .01; b.wall = 1; b.vx = 0; } else if (b.vx < 0 && hitX(b.x, b.y, b.y + b.h)) { b.x = (Math.floor(b.x / T) + 1) * T + .01; b.wall = -1; b.vx = 0; }
    b.y += b.vy * h; const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - .01) / T); if (b.vy >= 0) { const f = b.y + b.h, ty = Math.floor(f / T); for (let tx = x0; tx <= x1; tx++) { const k = solid(tx, ty); if (k === 1 || (k === 2 && !b.drop && was <= ty * T + 2)) { b.y = ty * T - b.h; b.vy = 0; b.ground = true; break; } } } else { const ty = Math.floor(b.y / T); for (let tx = x0; tx <= x1; tx++) if (solid(tx, ty) === 1) { b.y = (ty + 1) * T; b.vy = 0; b.ceil = true; break; } } }
  return b;
}
export const hits = (a, b, m = 0) => a.x + m < b.x + b.w && b.x + m < a.x + a.w && a.y + m < b.y + b.h && b.y + m < a.y + a.h;
