/* Jingle Dunk: the battle royale. Thirty players drop on a snowy island, look for toy weapons and flee the storm.
   Same contract as Sim.Match (step, snap, P, acts), so the menus and the online rooms treat it like any other match. */
(function (root) {
'use strict';
const clamp = Sim.clamp, tau = Math.PI * 2, hyp = Math.hypot, angDiff = Sim.angDiff, C = Sim.CHARS;
const SIZE = 30, R = 156, GS = 2, GN = 169, HALF = (GN - 1) * GS / 2, STEP = .55, TALL = 1.95, RAD = .5, JUMP = 9.2, GRAV = 21, HIGH = 66, SPEED = 6.7, SP = [.97, .96, 1.03, .97, 1.02, 1.04, .99];
const dice = s => { s = (s >>> 0) % 2147483646 + 1; for (let i = 0; i < 3; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/* short weapons hit harder: damage per second falls as range grows */
const W = [
  { n: 'Boules de neige', d: 15, rate: 2.2, range: 32, mag: 0, rel: 0, spr: .012, head: 1.25 },
  { n: 'Fusil à dragées', d: 14, rate: 5.6, range: 85, mag: 28, rel: 2.1, spr: .02, head: 1.5, auto: 1 },
  { n: 'Pompe à confettis', d: 9, pel: 9, rate: .95, range: 17, mag: 5, rel: 2.5, spr: .075, head: 1.2 },
  { n: 'Sniper sucre d’orge', d: 88, rate: .62, range: 230, mag: 4, rel: 2.7, spr: .04, head: 1.7, zoom: 1 },
  { n: 'Mitraillette à bonbons', d: 10, rate: 10, range: 32, mag: 34, rel: 1.8, spr: .038, head: 1.4, auto: 1 },
  { n: 'Lance-boules', d: 68, rate: .85, range: 60, mag: 3, rel: 2.8, spr: .006, head: 1, arc: 1, blast: 4.2 }
], TIER = [1, 1.13, 1.27], HEAL = 18, FROST = 19, ICE = 20, MAXC = 3, MAXI = 9;
const AT = { lac: [78, -78], usine: [88, 76], fort: [-10, -112], port: [-116, 34], fair: [4, 106], camp: [-62, 98], forest: [-88, -56], can: [88, -2] };
const PLACES = [['Village', 0, 0, 27, 1.2], ['Lac gelé', ...AT.lac, 25, 0], ['Grande forêt', ...AT.forest, 0, 0], ['Usine à jouets', ...AT.usine, 21, 1.6], ['Fort des neiges', ...AT.fort, 11, 11.5], ['Port', ...AT.port, 17, .7], ['Fête foraine', ...AT.fair, 20, 1.2], ['Camp des lutins', ...AT.camp, 9, 2.4], ['Canyon de glace', ...AT.can, 0, 0],
  ['', -52, 22, 10, 2.4], ['', -34, -62, 10, 2.2], ['', 46, 116, 9, 1.8], ['', 36, -124, 9, 2], ['', -122, -14, 9, 2], ['', 40, 48, 9, 2]]; // the nameless ones are lonely chalets
const HILLS = [[-10, -112, 38, 12], [-54, 56, 28, 7], [38, -98, 26, 6], [132, 36, 24, 7], [-128, -46, 26, 7], [44, 88, 20, 5], [-84, -92, 30, 7], [34, 22, 16, 2.6], [-28, 74, 20, 4], [-92, 4, 24, 6], [-44, -28, 18, 4], [132, -44, 20, 5]];
/* the ice canyon: a plateau cut from west to east, with caves in its walls. The caves are open notches with an ice roof on top. */
const CX = AT.can[0], CZ = AT.can[1], CAVES = [[70, 1], [88, -1], [106, -1]], BRIDGES = [77, 97], mid = x => CZ + 6 * Math.sin((x - CX) * .075);
function canyon(x, z, h) { const d = hyp((x - CX) / 44, (z - CZ) / 34); if (d >= 1) return h; const top = h + 10.5 * (1 - ss(.52, 1, d)), v = z - mid(x); let cut = 1 - ss(6, 9.4, Math.abs(v)); for (const [a, k] of CAVES) { const w = v * k; if (w > 0) cut = Math.max(cut, (1 - ss(3.6, 6.6, Math.abs(x - a))) * (1 - ss(14.4, 17.4, w))); } return top + (1.2 - top) * cut * Math.min(1, (1 - d) * 7); }
const inCanyon = (x, z) => hyp((x - CX) / 44, (z - CZ) / 34) < 1;

/* ---------- the island ---------- */
const SLIDE = .75, STREAK = [2, 3, 5, 7];
let MAP = null;
function island() {
  if (MAP) return MAP; const g = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = i * GS - HALF, z = j * GS - HALF, r = hyp(x, z); let h = 1.4 + Math.sin(x * .07) * .7 + Math.cos(z * .083 + 1) * .7; for (const q of HILLS) { const d = hyp(x - q[0], z - q[1]) / q[2]; if (d < 1) h += q[3] * (1 - d * d) * (1 - d * d); } for (const q of PLACES) if (q[3]) { const w = 1 - ss(q[3], q[3] + 13, hyp(x - q[1], z - q[2])); h += (q[4] - h) * w; } h = canyon(x, z, h); h += (-1.5 - h) * ss(R - 7, R + 5, r); g[j * GN + i] = h; }
  const m = { g, obs: [], dyn: [], chest: [], floor: [], cells: {}, deco: [] }, rnd = dice(4242), add = (k, x, z, hw, hd, h, a, o) => { a = a || 0; const y = o && o.y != null ? o.y : ground(m, x, z) - .15, q = Object.assign({ k, x, z, hw, hd, c: Math.cos(a), s: Math.sin(a), a, y0: y, y1: y + h }, o); q.y0 = y; q.y1 = y + h; q.id = m.obs.length; m.obs.push(q); return q; };
  const at = (x, z, a, u, v) => [x + u * Math.cos(a) + v * Math.sin(a), z - u * Math.sin(a) + v * Math.cos(a)], chest = (x, z, y) => m.chest.push({ x, z, y: y == null ? ground(m, x, z) : y }), loot = (x, z, y) => m.floor.push({ x, z, y: y == null ? ground(m, x, z) : y });
  /* a chalet you can walk into: four walls with two doorways and a flat snowy roof to climb on */
  const house = (x, z, a, w, d, col, steps) => { const y = ground(m, x, z) - .15, H = 4.3, t = .3, dw = 1.8, wall = (u, v, hw, hd, y0, y1) => { const p = at(x, z, a, u, v); add('wall', p[0], p[1], hw, hd, y1 - y0, a, { y: y + y0, col }); }; for (const s of [-1, 1]) { const l = (w - dw) / 2; wall(-dw - l, s * d, l, t, 0, H); wall(dw + l, s * d, l, t, 0, H); wall(0, s * d, dw, t, 3.2, H); wall(s * w, 0, t, d, 0, 1.25); wall(s * w, 0, t, d, 2.9, H); wall(s * w, 0, t, d * .16, 1.25, 2.9); for (const q of [-1, 1]) wall(s * w, q * d * .84, t, d * .16, 1.25, 2.9); } add('roof', x, z, w + .7, d + .7, .5, a, { y: y + H, col }); m.deco.push({ k: 'house', x, z, a, w, d, y, H, col }); chest(...at(x, z, a, w * .55, 0), y + .15); loot(...at(x, z, a, -w * .5, d * .3), y + .15); if (steps) { const p = at(x, z, a, w + 1.9, d * .4), q = at(x, z, a, w + 1.9, -d * .35); add('gift', p[0], p[1], 1.2, 1.2, 1.65, a, { c1: 0 }); add('gift', q[0], q[1], 1.3, 1.6, 3.3, a, { c1: 1 }); } };
  const box = (k, x, z, hw, hd, h, a, o) => add(k, x, z, hw, hd, h, a, o);
  // village
  for (const [x, z, a, w, d, c, s] of [[-14, -13, .2, 6, 4.8, 0, 1], [13, -14, -.25, 5.6, 5.2, 1, 1], [19, 7, 1.45, 6, 5, 2, 0], [-18, 8, -1.4, 6, 4.8, 3, 1], [1, 19, 0, 6.6, 5, 4, 1]]) house(x, z, a, w, d, c, s);
  box('bigtree', 0, 0, 1.1, 1.1, 5, 0); for (let i = 0; i < 4; i++) { const a = i * tau / 4 + .5; box('gift', Math.sin(a) * 6.5, Math.cos(a) * 6.5, 1.3, 1.1, 1.6, a, { c1: i }); } chest(3.2, 2.4); chest(-3, -2.6);
  const [LX, LZ] = AT.lac;
  // frozen lake: huts and snow blocks for cover
  for (let i = 0; i < 8; i++) { const a = i / 8 * tau, r = 8 + (i % 2) * 8; box('snow', LX + Math.sin(a) * r, LZ + Math.cos(a) * r, 2.1, .8, 1.7, a * 1.7); } house(LX, LZ, .6, 4.6, 4.2, 5, 1); chest(LX + 14, LZ - 12); chest(LX - 13, LZ + 11); loot(LX + 6, LZ + 10); loot(LX - 7, LZ - 12);
  // toy factory: one long hall and a yard of giant crates
  { const x = AT.usine[0], z = AT.usine[1] + 2; for (const s of [-1, 1]) { for (const q of [-1, 1]) add('fwall', x + q * 8.2, z + s * 8, 5.2, .4, 6.4, 0, { col: 0 }); add('fwall', x, z + s * 8, 3, .4, 2.4, 0, { y: ground(m, x, z) + 3.85, col: 0 }); for (const q of [-1, 1]) add('fwall', x + s * 13, z + q * 5, .4, 3.2, 6.4, 0, { col: 0 }); add('fwall', x + s * 13, z, .4, 1.9, 2.6, 0, { y: ground(m, x, z) + 3.65, col: 0 }); } add('froof', x, z, 13.8, 8.8, .5, 0, { y: ground(m, x, z) + 6.2 }); m.deco.push({ k: 'factory', x, z }); box('crate', x - 7, z - 3, 1.6, 1.6, 1.7, .1); box('crate', x + 6, z + 3, 1.6, 2.4, 1.7, 0); box('crate', x + 6.2, z - 4.6, 1.3, 1.3, 2.9, 0); chest(x - 9, z + 4.5); chest(x + 9.6, z - 5); chest(x, z); loot(x - 3, z + 4); loot(x + 3, z - 4); box('gift', x - 15.8, z + 2, 1.4, 1.4, 1.7, 0, { c1: 2 }); box('gift', x - 15.8, z - 1.6, 1.5, 1.5, 3.4, 0, { c1: 0 }); box('gift', x - 15.6, z - 5.4, 1.5, 1.7, 5, 0, { c1: 1 }); box('crate', x - 13, z - 16, 2, 2, 2, .4); box('crate', x + 8, z - 17, 2.2, 1.6, 1.8, 1); chest(x + 12, z - 16); }
  // snow fort on its hill
  { const [x, z] = AT.fort; for (let i = 0; i < 8; i++) { if (i % 4 === 1) continue; const a = i / 8 * tau; box('snow', x + Math.sin(a) * 8.4, z + Math.cos(a) * 8.4, 3, .7, i % 2 ? 1.5 : 2.2, a); } box('tower', x, z, 2.2, 2.2, 3.2, .4); box('snow', x + 3.7, z + 1.2, 1.3, 1.3, 1.6, .4); chest(x, z, ground(m, x, z) + 3.05); chest(x - 4.6, z - 3); loot(x + 3, z - 5); }
  // harbour: a ship caught in the ice and containers
  { const [px, pz] = AT.port; box('hull', px - 8, pz + 6, 3.4, 9, 2.6, .25); box('cabin', px - 8.8, pz + 2.6, 2.3, 2.6, 2.6, .25, { y: ground(m, px - 8, pz + 6) + 2.4 }); box('snow', px - 3, pz + 8.6, 1.5, 1.5, 1.4, .25); chest(px - 7, pz + 10, ground(m, px - 8, pz + 6) + 2.45); [[px + 8, pz - 8, .1, 0], [px + 8, pz + 8, 1.4, 1], [px - 2, pz - 11, 1.2, 2], [px + 13, pz, .2, 3]].forEach(([x, z, a, c]) => box('cont', x, z, 1.9, 4.4, 3, a, { c1: c })); box('gift', px + 11, pz - 7.5, 1.1, 1.2, 1.6, .1, { c1: 0 }); chest(px + 4, pz); chest(px + 12, pz + 11); loot(px + 1, pz - 5); loot(px + 6, pz + 14); }
  // fun fair: a carousel, tents and stalls
  { const [fx, fz] = AT.fair; box('carousel', fx, fz, 4.6, 4.6, 1, 0); box('pole', fx, fz, .8, .8, 6, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * tau + .3; box('stall', fx + Math.sin(a) * 14, fz + Math.cos(a) * 14, 2.6, 1.4, 2.8, a, { c1: i % 4 }); } chest(fx + 4, fz + 4, ground(m, fx, fz) + .9); chest(fx - 12, fz - 5); chest(fx + 12, fz + 7); loot(fx, fz - 10); loot(fx - 6, fz + 11); }
  // elf camp
  const [ex, ez] = AT.camp; for (let i = 0; i < 4; i++) { const a = i / 4 * tau + .4; box('tent', ex + Math.sin(a) * 6.5, ez + Math.cos(a) * 6.5, 1.9, 1.9, 2.5, a, { c1: i }); } chest(ex, ez); chest(ex - 6, ez + 8); loot(ex + 6, ez - 5);
  // ice canyon: bridges from rim to rim, roofed caves, ice blocks on the floor
  { for (const bx of BRIDGES) { const c = mid(bx), y = Math.max(ground(m, bx, c - 11.5), ground(m, bx, c + 11.5)) + .1; add('bridge', bx, c, 1.7, 12, .5, 0, { y: y - .4 }); }
    for (const [a, k] of CAVES) { const c = mid(a) + k * 12, y = ground(m, a, mid(a) + k * 11), top = Math.max(ground(m, a - 8.4, c), ground(m, a + 8.4, c)); add('cave', a, c, 7.4, 4.7, top + .25 - y - 5, 0, { y: y + 5, k2: k }); chest(a - 2, mid(a) + k * 12.5); chest(a + 1.8, mid(a) + k * 9.8); loot(a, mid(a) + k * 6); }
    for (const [a, u, q] of [[56, 1.5, .5], [75, -2.5, 1.2], [84, 2.6, .2], [98, 0, 1], [110, 2, .4], [122, -1.5, .9]]) box('ice', a, mid(a) + u, 1.6, .8, 1.7, q); chest(94, mid(94) - 1); chest(66, mid(66) + 2); chest(88, CZ - 15.5); chest(100, CZ + 15.5); loot(72, CZ + 15); loot(120, mid(120)); loot(52, mid(52)); }
  // lonely chalets
  for (const [x, z, a, c] of [[-52, 22, .4, 1], [-34, -62, 1.2, 2], [46, 116, -.3, 0], [36, -124, .8, 5], [-122, -14, 1.5, 3], [40, 48, -.6, 4]]) house(x, z, a, 5.4, 4.8, c, 1);
  // trees and rocks, thick in the forest and sparse elsewhere
  const free = (x, z, r) => hyp(x, z) < R - 9 && !m.obs.some(o => hyp(o.x - x, o.z - z) < r + Math.max(o.hw, o.hd)) && !PLACES.some(q => q[3] && hyp(q[1] - x, q[2] - z) < q[3] * (q[0] === 'Lac gelé' ? 1 : .9)) && !inCanyon(x, z); let n = 0;
  for (let i = 0; i < 2600 && n < 128; i++) { const f = n < 58, a = rnd() * tau, r = Math.sqrt(rnd()) * (f ? 42 : R), x = (f ? AT.forest[0] : 0) + Math.sin(a) * r, z = (f ? AT.forest[1] : 0) + Math.cos(a) * r; if (!free(x, z, f ? 4 : 6)) continue; add('tree', x, z, .5, .5, 4, 0, { h: 6.5 + rnd() * 4 }); n++; }
  for (let i = 0, k = 0; i < 1200 && k < 46; i++) { const a = rnd() * tau, r = Math.sqrt(rnd()) * R, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!free(x, z, 5)) continue; const w = 1.4 + rnd() * 1.5; add('rock', x, z, w, w * (.7 + rnd() * .3), 1.5 + rnd() * 1.6, rnd() * 3); k++; }
  for (let i = 0, k = 0; i < 3000 && k < 80; i++) { const a = rnd() * tau, r = Math.sqrt(rnd()) * (R - 12), x = Math.sin(a) * r, z = Math.cos(a) * r; if (!free(x, z, 2) || m.chest.some(c => hyp(c.x - x, c.z - z) < 11)) continue; if (k % 3) loot(x, z); else chest(x, z); k++; }
  // where obstacles are, for quick questions
  for (const o of m.obs) { const e = hyp(o.hw, o.hd); for (let i = Math.floor((o.x - e) / 8); i <= Math.floor((o.x + e) / 8); i++) for (let j = Math.floor((o.z - e) / 8); j <= Math.floor((o.z + e) / 8); j++) (m.cells[i * 1000 + j] = m.cells[i * 1000 + j] || []).push(o); }
  // where a bot can walk
  const N = m.N = 200, S = m.S = 1.6; m.walk = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i - N / 2 + .5) * S, z = (j - N / 2 + .5) * S; if (hyp(x, z) > R - 4) continue; const y = ground(m, x, z); let ok = steep(m, x, z) > 1.3 ? 0 : 1; for (const o of near(m, x, z)) if (o.y1 > y + .6 && o.y0 < y + 1.7) { const [u, v] = loc(o, x, z); if (Math.abs(u) < o.hw + .62 && Math.abs(v) < o.hd + .62) { ok = 0; break; } } m.walk[j * N + i] = ok; }
  return MAP = m;
}
function ground(m, x, z) { const u = clamp((x + HALF) / GS, 0, GN - 1.001), v = clamp((z + HALF) / GS, 0, GN - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, g = m.g, k = j * GN + i; return a + b < 1 ? g[k] + (g[k + 1] - g[k]) * a + (g[k + GN] - g[k]) * b : g[k + GN + 1] + (g[k + GN] - g[k + GN + 1]) * (1 - a) + (g[k + 1] - g[k + GN + 1]) * (1 - b); }
const steep = (m, x, z) => hyp(ground(m, x + 1, z) - ground(m, x - 1, z), ground(m, x, z + 1) - ground(m, x, z - 1)) / 2;
const icy = (x, z) => hyp(x - AT.lac[0], z - AT.lac[1]) < 27 || inCanyon(x, z) && Math.abs(z - mid(x)) < 4, NONE = [], near = (m, x, z) => m.cells[Math.floor(x / 8) * 1000 + Math.floor(z / 8)] || NONE;
const loc = (o, x, z) => { const dx = x - o.x, dz = z - o.z; return [dx * o.c - dz * o.s, dx * o.s + dz * o.c]; };
function push(o, p, rad) { if (p.y >= o.y1 - STEP || p.y + TALL <= o.y0) return; const dx = p.x - o.x, dz = p.z - o.z, u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c, cu = clamp(u, -o.hw, o.hw), cv = clamp(v, -o.hd, o.hd); let a = u - cu, b = v - cv; const d = hyp(a, b); if (d >= rad) return; let nu = u, nv = v; if (d > 1e-5) { nu = cu + a / d * rad; nv = cv + b / d * rad; } else { const ex = o.hw - Math.abs(u), ez = o.hd - Math.abs(v); if (ex < ez) nu = (u < 0 ? -1 : 1) * (o.hw + rad); else nv = (v < 0 ? -1 : 1) * (o.hd + rad); } p.x = o.x + nu * o.c + nv * o.s; p.z = o.z - nu * o.s + nv * o.c; }
function under(o, p) { const dx = p.x - o.x, dz = p.z - o.z; return Math.abs(dx * o.c - dz * o.s) < o.hw + .2 && Math.abs(dx * o.s + dz * o.c) < o.hd + .2; }
/* one step of somebody on foot; the guest phone runs exactly the same code to predict itself */
function walk(m, p, mx, mz, s, dt) {
  if (p.sq > 0) { p.sq -= dt; if (p.gr && !(p.sl > 0) && !(p.sc > 0)) { let x = mx, z = mz, l = hyp(x, z); if (l < .2) { x = Math.sin(p.yaw || 0); z = Math.cos(p.yaw || 0); l = 1; } p.sx = x / l; p.sz = z / l; p.sl = SLIDE; p.sc = 1.5; p.sq = 0; p.sn = (p.sn | 0) + 1; } } p.sc = Math.max(0, (p.sc || 0) - dt);
  const ox = p.x, oz = p.z, g0 = ground(m, ox, oz); if (p.sl > 0) { p.sl -= dt; const v = 7 + 7.5 * clamp(p.sl / SLIDE, 0, 1); p.vx = (p.sx + mx * .25) * v; p.vz = (p.sz + mz * .25) * v; } else { const k = 1 - Math.exp(-(icy(p.x, p.z) && p.gr ? 3.6 : p.gr ? 22 : 7) * dt); p.vx += (mx * s - p.vx) * k; p.vz += (mz * s - p.vz) * k; } p.x += p.vx * dt; p.z += p.vz * dt; if (p.y < g0 + .6) { const cliff = (x, z) => { const e = hyp(x - ox, z - oz); return e > 1e-4 && ground(m, x, z) - g0 > e * 1.7 + .004; }; if (cliff(p.x, p.z)) { if (!cliff(p.x, oz)) { p.z = oz; p.vz = 0; } else if (!cliff(ox, p.z)) { p.x = ox; p.vx = 0; } else { p.x = ox; p.z = oz; p.vx = p.vz = 0; } } } const L = near(m, p.x, p.z); for (const o of L) push(o, p, RAD); for (const o of m.dyn) push(o, p, RAD); const r = hyp(p.x, p.z); if (r > R - 2) { p.x *= (R - 2) / r; p.z *= (R - 2) / r; }
  let f = ground(m, p.x, p.z), top = 1e9; for (const o of L) if (under(o, p)) { if (o.y1 <= p.y + STEP) f = Math.max(f, o.y1); else if (o.y0 >= p.y + 1) top = Math.min(top, o.y0); } for (const o of m.dyn) if (under(o, p) && o.y1 <= p.y + STEP) f = Math.max(f, o.y1);
  if (p.jq > 0) { p.jq -= dt; if (p.gr) { p.sl = 0; p.vy = JUMP; p.gr = false; p.jq = 0; p.jn = (p.jn | 0) + 1; } } if (p.gr && p.y - f < .5 && p.vy <= 0) { p.y = f; p.vy = 0; } else { p.vy -= GRAV * dt; p.y += p.vy * dt; if (p.y + TALL > top) { p.y = top - TALL; if (p.vy > 0) p.vy = 0; } p.gr = false; if (p.y <= f) { p.y = f; p.vy = 0; p.gr = true; } }
}
/* falling from the sleigh, then hanging under the parachute */
function drop(m, p, mx, mz, dt) { const h = p.y - ground(m, p.x, p.z), s = h > 17 ? 17 : 11, k = 1 - Math.exp(-3 * dt); p.vx += (mx * s - p.vx) * k; p.vz += (mz * s - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; const r = hyp(p.x, p.z); if (r > R - 8) { p.x *= (R - 8) / r; p.z *= (R - 8) / r; } p.vy += ((h > 17 ? -15 : -5.6) - p.vy) * k; p.y += p.vy * dt; let f = ground(m, p.x, p.z); for (const o of near(m, p.x, p.z)) { if (under(o, p) && o.y1 <= p.y + 1.2) f = Math.max(f, o.y1); else push(o, p, RAD); } if (p.y <= f) { p.y = f; p.vy = 0; p.gr = true; return true; } return false; }
/* straight line against the island: how far before something solid */
const HITO = { o: null };
function slab(o, x, y, z, dx, dy, dz, max) { const px = x - o.x, pz = z - o.z, u = px * o.c - pz * o.s, v = px * o.s + pz * o.c, a = dx * o.c - dz * o.s, b = dx * o.s + dz * o.c; let t0 = 0, t1 = max; for (const [p, d, lo, hi] of [[u, a, -o.hw, o.hw], [v, b, -o.hd, o.hd], [y, dy, o.y0, o.y1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return max; continue; } let q = (lo - p) / d, w = (hi - p) / d; if (q > w) { const e = q; q = w; w = e; } if (q > t0) t0 = q; if (w < t1) t1 = w; if (t0 > t1) return max; } return t0 > 0 ? t0 : max; }
let stamp = 1;
function ray(m, x, y, z, dx, dy, dz, max, soft) {
  let best = max; HITO.o = null; stamp++; let i = Math.floor(x / 8), j = Math.floor(z / 8); const si = dx < 0 ? -1 : 1, sj = dz < 0 ? -1 : 1, ti = Math.abs(8 / (dx || 1e-9)), tj = Math.abs(8 / (dz || 1e-9)); let ni = Math.abs(((dx < 0 ? i : i + 1) * 8 - x) / (dx || 1e-9)), nj = Math.abs(((dz < 0 ? j : j + 1) * 8 - z) / (dz || 1e-9)), t = 0;
  while (t < best) { for (const o of m.cells[i * 1000 + j] || NONE) { if (o.stamp === stamp || soft && o.k === 'tree') continue; o.stamp = stamp; const d = slab(o, x, y, z, dx, dy, dz, best); if (d < best) { best = d; HITO.o = o; } } if (ni < nj) { t = ni; ni += ti; i += si; } else { t = nj; nj += tj; j += sj; } }
  for (const o of m.dyn) { const d = slab(o, x, y, z, dx, dy, dz, best); if (d < best) { best = d; HITO.o = o; } }
  for (let d = 1.5, q = 0; q < best; d += 2) { const e = Math.min(d, best); if (y + dy * e < ground(m, x + dx * e, z + dz * e)) { let a = q, b = e; for (let k = 0; k < 5; k++) { const c = (a + b) / 2; if (y + dy * c < ground(m, x + dx * c, z + dz * c)) b = c; else a = c; } if (a < best) { best = a; HITO.o = null; } break; } q = e; if (e >= best) break; }
  return best;
}
const clear = (m, a, b) => { const x = a.x, y = a.y + 1.5, z = a.z, dx = b.x - x, dy = b.y + 1.2 - y, dz = b.z - z, d = hyp(dx, dy, dz) || 1; return ray(m, x, y, z, dx / d, dy / d, dz / d, d) >= d - .05; };
/* a shot against somebody standing at (x, y, z): distance along the line, or -1; HEADSHOT is set for a hit on top */
const HS = { head: false }; function hitBody(q, x, y, z, dx, dy, dz, max, low) { const h = low ? 1 : 2.05, fx = q.x - x, fz = q.z - z, l = dx * dx + dz * dz; if (l < 1e-6) return -1; const t = (fx * dx + fz * dz) / l; if (t < 0 || t > max) return -1; const ex = fx - dx * t, ez = fz - dz * t, m = ex * ex + ez * ez; if (m > .44) return -1; const hy = y + dy * t - q.y; if (hy < -.05 || hy > h) return -1; HS.head = !low && hy > 1.5 && m < .2; return Math.max(0, t - .3); }

/* ---------- storm and sleigh: worked out from the match number and the time alone ---------- */
const PH = [[0, 85, 50, 98], [135, 42, 40, 58], [217, 32, 34, 31], [283, 20, 28, 13], [331, 12, 28, 0]], HURT = [1, 1.5, 2.5, 5, 9]; // start, wait, shrink, radius
function storm(seed) { const r = dice(seed * 3 + 5), L = [{ x: 0, z: 0, r: 166 }]; for (const p of PH) { const c = L[L.length - 1], a = r() * tau, d = Math.sqrt(r()) * (c.r - p[3]) * (L.length === 1 ? .55 : .85); L.push({ x: c.x + Math.sin(a) * d, z: c.z + Math.cos(a) * d, r: p[3] }); } return L; }
function zoneAt(L, t) { let i = 0; while (i < PH.length - 1 && t >= PH[i + 1][0]) i++; const p = PH[i], k = clamp((t - p[0] - p[1]) / p[2], 0, 1), a = L[i], b = L[i + 1]; return { i, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, r: a.r + (b.r - a.r) * k, next: b, wait: Math.max(0, p[0] + p[1] - t), left: Math.max(0, p[0] + p[1] + p[2] - t), move: k > 0 && k < 1, hurt: HURT[i] }; }
const FLY = 21; function sleigh(seed, t) { const r = dice(seed * 7 + 11), a = r() * tau, o = (r() - .5) * 80, dx = Math.sin(a), dz = Math.cos(a), u = (t / FLY - .5) * 2 * R; return { x: dx * u + dz * o, z: dz * u - dx * o, y: HIGH, a }; }
/* what the chests hold is settled by the match number too */
function lootFor(r) { const w = r(), k = w < .3 ? 1 : w < .52 ? 2 : w < .72 ? 4 : w < .89 ? 3 : 5, t = r(); return k * 3 + (t < .58 ? 0 : t < .88 ? 1 : 2); }

/* ---------- packing: thirty players must fit in a small message ---------- */
const AB = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', BA = {}; [...AB].forEach((c, i) => { BA[c] = i; });
function pen() { let s = '', a = 0, n = 0; const o = (v, b) => { v = clamp(Math.round(v), 0, 2 ** b - 1); while (b > 0) { const k = Math.min(b, 6 - n); a = a << k | v >> (b - k) & (1 << k) - 1; n += k; b -= k; if (n === 6) { s += AB[a]; a = n = 0; } } }; o.end = () => { if (n) { s += AB[a << (6 - n)]; a = n = 0; } const q = s; s = ''; return q; }; return o; }
function eye(s, i) { let n = 6, c = BA[s[i]] | 0; return b => { let v = 0; while (b > 0) { if (!n) { c = BA[s[++i]] | 0; n = 6; } const k = Math.min(b, n); v = v << k | c >> (n - k) & (1 << k) - 1; n -= k; b -= k; } return v; }; }
const PL = 14, IL = 7, WL = 8;
function decode(s) { if (s.D) return s.D; const D = [], str = s.P[0]; for (let i = 0; i < SIZE; i++) { const r = eye(str, i * PL), p = { x: r(13) * .042 - 172, z: r(13) * .042 - 172, y: r(10) * .1 - 5, yaw: r(8) / 256 * tau, pitch: r(5) / 31 * 2.6 - 1.3, hp: r(7), sh: r(7), w: r(5), st: r(2), dead: r(1), down: r(1), fire: r(1), aim: r(1), use: r(1), stun: r(1), coco: r(1), dig: r(1), air: r(1), sl: r(1), run: r(1) }; p.kills = s.k[i] | 0; p.rank = s.r[i] | 0; D.push(p); } Object.defineProperty(s, 'D', { value: D, enumerable: false }); return D; }
const bitsOut = a => { let o = ''; for (let i = 0; i < a.length; i += 6) { let v = 0; for (let k = 0; k < 6; k++) v = v << 1 | (a[i + k] ? 1 : 0); o += AB[v]; } return o; }, bitsIn = (s, n) => Array.from({ length: n }, (_, i) => (BA[s[i / 6 | 0]] | 0) >> (5 - i % 6) & 1);
const items = s => { const L = []; for (let i = 0; i + IL <= s.i.length; i += IL) { const r = eye(s.i, i); L.push({ k: r(5), x: r(12) * .084 - 172, z: r(12) * .084 - 172, y: r(9) * .2 - 5 }); } return L; };
const walls = s => { const L = []; for (let i = 0; i + WL <= s.w.length; i += WL) { const r = eye(s.w, i); L.push(iceWall(r(13) * .042 - 172, r(13) * .042 - 172, r(9) * .1 - 5, r(6) / 64 * Math.PI, r(4) * 10)); } return L; };
function iceWall(x, z, y, a, hp) { return { k: 'ice', x, z, hw: 2.1, hd: .32, c: Math.cos(a), s: Math.sin(a), a, y0: y - .3, y1: y + 2.7, hp }; }

/* ---------- the match ---------- */
class Royale {
  constructor(roster, level, seed, trio) {
    this.size = SIZE; this.br = true; this.trio = !!trio; this.seed = seed | 0; this.level = level == null ? 1 : level; const base = island(); this.map = Object.assign({}, base, { dyn: [] }); this.time = 0; this.T = 0; this.clock = 1; this.phase = 'count'; this.pt = 4.2; this.ev = []; this.eid = 1; this.rings = storm(this.seed); this.zone = zoneAt(this.rings, 0); this.lead = 0; this.stage = -1;
    const r = dice(this.seed + 99); this.box = base.chest.map(() => ({ k: lootFor(r), x: r() < .5 ? HEAL : FROST, open: 0 })); this.gnd = base.floor.map(() => { const q = r(); return { k: q < .5 ? lootFor(r) : q < .68 ? HEAL : q < .86 ? FROST : ICE, got: 0 }; }); this.drops = []; this.balls = []; this.zones = []; this.jobs = [];
    this.P = roster.map((q, i) => ({ i, team: this.trio ? i / 3 | 0 : i, ci: q.c, c: C[q.c], bot: !!q.bot, name: q.n, x: 0, z: 0, y: HIGH, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, sh: 0, st: 0, dead: 0, down: 0, bleed: 0, gr: false, w: [null, null], cur: -1, heal: 0, frost: 0, ice: 3, sup: 0, cd: 0, rel: 0, use: 0, uk: 0, kills: 0, rank: 0, ack: 0, stun: 0, slow: 0, coco: 0, dig: 0, boost: 0, dash: 0, fireT: 0, hurtT: -9, by: -1, rev: 0, vt: 0, hist: [], in: { mx: 0, mz: 0, yaw: 0, pitch: 0, fire: 0, aim: 0 }, acts: [], ai: {} })); this.paths = 0;
  }
  setChar(p, ci) { p.ci = ci; p.c = C[ci]; }
  emit(...a) { this.ev.push([this.eid++, ...a.map(v => typeof v === 'number' ? Math.round(v * 100) / 100 : v)]); this.ev[this.ev.length - 1].at = this.time; }
  quick() {}
  emote(p, id) { if (this.time - (p.emo || -9) < 1.2 || p.dead) return; p.emo = this.time; this.emit('emo', p.i, id | 0); }
  speed(p) { return SPEED * SP[p.ci] * (p.down ? .32 : 1) * (p.use > 0 ? .55 : 1) * (p.run ? 1.28 : 1) * (p.rush > 0 ? 1.15 : 1) * (p.in.aim && !p.down ? .62 : 1) * (p.slow > 0 ? .5 : 1) * (p.boost > 0 ? 1.35 : 1) * (p.dig > 0 ? 1.7 : 1) * (p.stun > 0 ? 0 : 1); }
  gun(p) { const w = p.cur >= 0 ? p.w[p.cur] : null; return w || null; }
  alive() { return this.P.filter(p => !p.dead); }
  teams() { return new Set(this.P.filter(p => !p.dead).map(p => p.team)).size; }

  step(dt) {
    this.time += dt; while (this.ev.length && this.time - this.ev[0].at > .42) this.ev.shift(); if (this.ev.length > 42) this.ev.splice(0, this.ev.length - 42);
    if (this.phase === 'count') { this.pt -= dt; if (this.pt <= 0) { this.phase = 'play'; this.emit('go'); } for (const p of this.P) p.acts.length = 0; if (!this.tuto) this.ride(0); return; } if (this.phase === 'end') { for (const p of this.P) { for (const a of p.acts) if (a[0] === 'e') this.emote(p, a[1]); p.acts.length = 0; } return; }
    if (!this.tuto) this.T += dt; this.zone = zoneAt(this.rings, this.T); if (this.zone.i !== this.stage) { this.stage = this.zone.i; this.moved = 0; if (this.stage) this.emit('zone', this.stage); } if (this.zone.move && !this.moved) { this.moved = 1; this.emit('shrink', this.zone.i); }
    this.paths = 0; if (this.T < FLY) this.ride(this.T);
    for (const p of this.P) if (!p.dead) this.body(p, dt); else p.acts.length = 0;
    this.missiles(dt); this.areas(dt); for (const w of this.map.dyn) w.t -= dt; this.map.dyn = this.map.dyn.filter(w => w.hp > 0 && w.t > 0);
    if (this.tuto) return; const n = this.teams(); if (n <= 1) this.finish(); else if (!this.P.some(p => !p.dead && !p.bot)) { this.lone = (this.lone || 0) + dt; if (this.lone > 7) this.finish(); } else this.lone = 0;
  }
  ride(t) { const s = sleigh(this.seed, t); for (const p of this.P) if (!p.st) { p.x = s.x; p.z = s.z; p.y = s.y; p.vx = p.vz = p.vy = 0; } }
  finish() { this.phase = 'end'; const T = [...new Set(this.P.filter(p => !p.dead).map(p => p.team))].map(t => { const L = this.P.filter(p => p.team === t && !p.dead); return [t, L.reduce((a, p) => a + p.hp + p.sh + p.kills * 25, 0)]; }).sort((a, b) => b[1] - a[1]); T.forEach(([t], i) => { for (const p of this.P) if (p.team === t) p.rank = i + 1; }); this.emit('win', T.length ? T[0][0] : -1); }

  body(p, dt) {
    const I = p.in; for (const k of ['cd', 'stun', 'slow', 'coco', 'boost', 'fireT', 'rush', 'radar']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt); if (p.bot) this.think(p, dt); p.yaw = I.yaw; p.pitch = clamp(I.pitch, -1.3, 1.3); p.firing = 0;
    { const l = hyp(I.mx, I.mz); p.run = p.st === 2 && l > .85 && (I.mx * Math.sin(I.yaw) + I.mz * Math.cos(I.yaw)) / l > .6 && !I.aim && !I.fire && p.fireT <= 0 && p.use <= 0 && p.rel <= 0 && !p.down ? 1 : 0; }
    for (const a of p.acts) this.act(p, a); p.acts.length = 0; if (p.dead) return;
    if (p.st === 0) { if (this.T >= FLY - .5) this.jump(p); return; }
    if (p.st === 1) { if (drop(this.map, p, I.mx, I.mz, dt)) { p.st = 2; p.vx = p.vz = 0; this.emit('land', p.i); } this.note(p); return; }
    p.sup = Math.min(1, p.sup + dt / 80); if (p.dash > 0) { p.dash -= dt; p.vx = Math.sin(p.dy) * 24; p.vz = Math.cos(p.dy) * 24; walk(this.map, p, Math.sin(p.dy), Math.cos(p.dy), 24, dt); for (const q of this.P) if (q.team !== p.team && !q.dead && !p.dh.includes(q.i) && hyp(q.x - p.x, q.z - p.z) < 1.7 && Math.abs(q.y - p.y) < 2) { p.dh.push(q.i); this.hurt(q, 45, p, 9); q.stun = Math.max(q.stun, .8); } } else walk(this.map, p, I.mx, I.mz, this.speed(p), dt);
    if (p.dig > 0) { p.dig -= dt; if (p.dig <= 0) { p.dig = 0; this.blast(p.x, p.y, p.z, 4.6, 58, p, 9); this.emit('boom', p.x, p.y, p.z, 4.6); p.vy = 8; p.gr = false; } }
    const z = this.zone; if (!this.tuto && hyp(p.x - z.x, p.z - z.z) > z.r) { p.out = (p.out || 0) + dt; if (p.out > 1) { p.out -= 1; this.hurt(p, z.hurt, null, 8, true); if (p.dead) return; } } else p.out = 0;
    if (p.down) { p.bleed -= dt; if (p.bleed <= 0) { this.kill(p, this.P[p.by] || null, p.bw); return; } const h = this.P.find(q => q.team === p.team && q !== p && !q.dead && !q.down && q.reviving === p.i && hyp(q.x - p.x, q.z - p.z) < 2.6); if (h) { p.rev += dt / 3.2; if (p.rev >= 1) { p.down = 0; p.rev = 0; p.hp = 35; h.reviving = -1; this.emit('up', p.i, h.i); } } else p.rev = Math.max(0, p.rev - dt * .5); this.note(p); return; }
    if (p.reviving >= 0) { const q = this.P[p.reviving]; if (!q || !q.down || q.dead || hyp(q.x - p.x, q.z - p.z) > 2.6 || I.fire) p.reviving = -1; }
    const g = this.gun(p), K = g ? W[g.k] : W[0];
    if (p.rel > 0) { p.rel -= dt * (p.rush > 0 ? 1.6 : 1); if (p.rel <= 0) { p.rel = 0; if (g) g.am = K.mag; } } if (p.use > 0) { if (I.fire) { p.use = 0; } else { p.use -= dt; if (p.use <= 0) { p.use = 0; if (p.uk === HEAL && p.heal) { p.heal--; p.hp = Math.min(100, p.hp + 50); } if (p.uk === FROST && p.frost) { p.frost--; p.sh = Math.min(100, p.sh + 50); } this.emit('used', p.i, p.uk); } } }
    if (I.fire && p.stun <= 0 && p.coco <= 0 && p.dig <= 0 && p.use <= 0) { if (p.rel <= 0 && p.cd <= 0) { if (g && g.am <= 0) this.reload(p); else this.fire(p, g, K); } if (K.auto && p.rel <= 0 && g && g.am > 0) p.firing = 1; } else if (g && g.am <= 0 && p.rel <= 0) this.reload(p);
    if (!p.bot || (this.tk = (this.tk | 0) + 1) % 6 === 0) this.pick(p); this.note(p);
  }
  note(p) { p.hist.push(p.x, p.y, p.z); if (p.hist.length > 42) p.hist.splice(0, 3); }
  /* where somebody was when the shooter saw them */
  was(q, back) { const n = q.hist.length / 3, k = Math.round(back * 30); if (k <= 0 || !n) return q; const i = Math.max(0, n - 1 - k) * 3; return { x: q.hist[i], y: q.hist[i + 1], z: q.hist[i + 2] }; }
  jump(p) { p.st = 1; const s = sleigh(this.seed, this.T); p.x = s.x; p.z = s.z; p.y = HIGH - 1; p.vy = -4; p.vx = Math.sin(s.a) * 5; p.vz = Math.cos(s.a) * 5; this.emit('jump', p.i); }
  reload(p) { const g = this.gun(p); if (!g || p.rel > 0 || g.am >= W[g.k].mag) return; p.rel = W[g.k].rel * .85; if (!p.bot) this.emit('rel', p.i); }

  act(p, a) {
    const k = a[0]; if (k === 'e') return this.emote(p, a[1]); if (p.st === 0) { if (k === 'j' && this.T > 1) this.jump(p); return; } if (p.st === 1 || p.dead) return; if (p.down) return; if (k === 'j') { p.jq = .16; return; } if (k === 'g') { if (!p.stun && !p.dig && !(p.sc > 0)) { p.sq = .16; p.use = 0; if (!(p.sl > 0)) this.emit('slide', p.i); } return; } if (p.stun > 0 || p.coco > 0 || p.dig > 0) return;
    if (k === 'h') return this.hand(p); if (k === 'r') return this.reload(p);
    if (k === 'x') { const n = [-1, 0, 1].filter(i => i < 0 || p.w[i]); let to = a[1] | 0; if (to > 1 || !n.includes(to)) { if (a[1] !== 9) return; to = n[(n.indexOf(p.cur) + 1) % n.length]; } if (to !== p.cur) { p.cur = to; p.rel = 0; p.cd = Math.max(p.cd, .16); } return; }
    if (k === 'p') { if (p.use > 0) { p.use = 0; return; } const want = a[1] === HEAL || a[1] === FROST ? a[1] : p.sh < 100 && p.frost && (p.hp > 55 || !p.heal || p.hp >= 100) ? FROST : HEAL; if (want === HEAL ? !p.heal || p.hp >= 100 : !p.frost || p.sh >= 100) return; p.uk = want; p.use = want === HEAL ? 2.3 : 1.9; p.rel = 0; if (!p.bot) this.emit('sip', p.i); return; }
    if (k === 'b') { if (p.ice <= 0 || (p.bT || 0) > this.time) return; p.bT = this.time + .35; const x = p.x + Math.sin(p.yaw) * 2.3, z = p.z + Math.cos(p.yaw) * 2.3, y = Math.min(p.y + .3, Math.max(ground(this.map, x, z), p.y - 1.2)); p.ice--; const w = iceWall(x, z, y, p.yaw, 150); w.t = 45; this.map.dyn.push(w); if (this.map.dyn.length > 34) this.map.dyn.shift(); this.emit('wall', x, z, y); return; }
    if (k === 's') return this.power(p);
  }
  hand(p) {
    if (this.trio) { const d = this.P.find(q => q.team === p.team && q !== p && q.down && !q.dead && hyp(q.x - p.x, q.z - p.z) < 2.6); if (d) { p.reviving = d.i; return; } }
    const i = this.map.chest.findIndex((c, i) => !this.box[i].open && hyp(c.x - p.x, c.z - p.z) < 2.4 && Math.abs(c.y - p.y) < 2.2); if (i >= 0) { const c = this.map.chest[i], b = this.box[i]; b.open = 1; this.emit('chest', i, p.i); this.toss(b.k, c.x, c.z, c.y, p); this.toss(b.x, c.x, c.z, c.y, p); this.toss(ICE, c.x, c.z, c.y, p); return; }
    const L = this.close(p).filter(e => e.k < HEAL); if (L.length) this.take(p, L[0], true);
  }
  toss(k, x, z, y, p) { const a = Math.random() * tau, o = { k, x: x + Math.sin(a) * 1.2, z: z + Math.cos(a) * 1.2, y, gr: true, vx: 0, vz: 0, vy: 0 }; for (const w of near(this.map, o.x, o.z)) push(w, o, .4); o.y = Math.max(ground(this.map, o.x, o.z), y > ground(this.map, x, z) + .8 ? y : 0); this.drops.push({ k, x: o.x, z: o.z, y: o.y }); if (this.drops.length > 34) this.drops.shift(); }
  close(p) { const L = []; for (let i = 0; i < this.gnd.length; i++) { const g = this.gnd[i], q = this.map.floor[i]; if (!g.got && Math.abs(q.x - p.x) < 1.9 && Math.abs(q.z - p.z) < 1.9 && Math.abs(q.y - p.y) < 2.2) L.push({ k: g.k, g, d: hyp(q.x - p.x, q.z - p.z) }); } for (const o of this.drops) if (Math.abs(o.x - p.x) < 1.9 && Math.abs(o.z - p.z) < 1.9 && Math.abs(o.y - p.y) < 2.2) L.push({ k: o.k, o, d: hyp(o.x - p.x, o.z - p.z) }); return L.sort((a, b) => a.d - b.d); }
  pick(p) { for (const e of this.close(p)) { if (e.k >= HEAL || p.w.includes(null) && !p.w.some(w => w && w.k === (e.k / 3 | 0))) this.take(p, e, false); } }
  take(p, e, hand) {
    if (e.k === HEAL) { if (p.heal >= MAXC) return; p.heal++; } else if (e.k === FROST) { if (p.frost >= MAXC) return; p.frost++; } else if (e.k === ICE) { if (p.ice >= MAXI) return; p.ice = Math.min(MAXI, p.ice + 3); }
    else { const n = { k: e.k / 3 | 0, t: e.k % 3, am: W[e.k / 3 | 0].mag }; let i = p.w.indexOf(null); if (i < 0) { if (!hand) return; i = p.cur < 0 ? 0 : p.cur; const old = p.w[i]; p.w[i] = n; this.gone(e); this.toss(old.k * 3 + old.t, p.x, p.z, p.y); p.rel = 0; p.cur = i; this.emit('got', p.i, e.k); return; } p.w[i] = n; if (p.cur < 0) { p.cur = i; p.rel = 0; } }
    this.gone(e); if (!p.bot) this.emit('got', p.i, e.k);
  }
  gone(e) { if (e.g) e.g.got = 1; else this.drops = this.drops.filter(o => o !== e.o); }

  fire(p, g, K) {
    p.cd = 1 / K.rate; p.fireT = .25; if (g) g.am--; const kind = g ? g.k : 0, m = this.map, y0 = p.y + 1.5, mul = g ? TIER[g.t] : 1; let sp = K.spr; if (p.in.aim) sp *= K.zoom ? 0 : .45; else if (p.sl > 0) sp *= 1.1; else if (hyp(p.vx, p.vz) > 3) sp *= 1.3; if (!p.gr) sp *= 1.6;
    if (!K.auto) this.emit('f', p.i, kind, p.yaw, p.pitch);
    if (K.arc) { const c = Math.cos(p.pitch + .08), v = 30; this.balls.push({ x: p.x + Math.sin(p.yaw) * .6, y: y0, z: p.z + Math.cos(p.yaw) * .6, vx: Math.sin(p.yaw) * c * v, vy: Math.sin(p.pitch + .08) * v, vz: Math.cos(p.yaw) * c * v, o: p, d: K.d * mul, t: 3 }); return; }
    const sum = {}, back = p.bot ? 0 : clamp(this.time - p.vt, 0, .4); for (let i = 0; i < (K.pel || 1); i++) {
      const r = K.pel ? Math.sqrt((i + .5) / K.pel) * sp : Math.sqrt(Math.random()) * sp, a = K.pel ? i * 2.4 : Math.random() * tau, yw = p.yaw + Math.cos(a) * r, pt = p.pitch + Math.sin(a) * r, c = Math.cos(pt), dx = Math.sin(yw) * c, dy = Math.sin(pt), dz = Math.cos(yw) * c; let d = ray(m, p.x, y0, p.z, dx, dy, dz, K.range), wall = HITO.o, hit = null, head = false;
      for (const q of this.P) { if (q === p || q.dead || q.team === p.team || q.st === 0 || q.dig > 0) continue; const w = this.was(q, back), t = hitBody(w, p.x, y0, p.z, dx, dy, dz, d, q.down || q.sl > 0); if (t >= 0 && t < d) { d = t; hit = q; head = HS.head; } }
      if (hit) { const far = K.zoom ? 1 : 1 - .6 * ss(.45, 1, d / K.range); const e = sum[hit.i] || (sum[hit.i] = [0, false]); e[0] += K.d * mul * far * (head ? K.head : 1); e[1] = e[1] || head; } else if (wall && wall.k === 'ice') { wall.hp -= K.d * mul; if (wall.hp <= 0) { this.emit('crash', wall.x, wall.z, wall.y0); m.dyn = m.dyn.filter(w => w !== wall); } }
    }
    for (const i in sum) this.hurt(this.P[i], sum[i][0], p, kind, false, sum[i][1]);
  }
  missiles(dt) { for (const b of this.balls) { b.t -= dt; b.vy -= 13 * dt; const v = hyp(b.vx, b.vy, b.vz), d = v * dt, h = ray(this.map, b.x, b.y, b.z, b.vx / v, b.vy / v, b.vz / v, d + .1); let bang = h < d || b.t <= 0; for (const q of this.P) if (!q.dead && q.team !== b.o.team && q.st && hyp(q.x - b.x, q.z - b.z) < 1 && Math.abs(q.y + 1 - b.y) < 1.4) bang = true; b.x += b.vx / v * Math.min(h, d); b.y += b.vy / v * Math.min(h, d); b.z += b.vz / v * Math.min(h, d); if (bang) { b.t = -1; this.blast(b.x, b.y, b.z, 4.2, b.d, b.o, 5); this.emit('boom', b.x, b.y, b.z, 4.2); } } this.balls = this.balls.filter(b => b.t > 0);
    for (const j of this.jobs) { j.t -= dt; if (j.t <= 0 && !j.q.dead) this.hurt(j.q, j.d, j.o, 9); } this.jobs = this.jobs.filter(j => j.t > 0); }
  blast(x, y, z, r, d, src, kind) { for (const q of this.P) { if (q.dead || !q.st || q.dig > 0 || q.team === src.team) continue; const e = hyp(q.x - x, q.y + 1 - y, q.z - z); if (e > r) continue; this.hurt(q, d * (1 - .6 * e / r), src, kind); if (!q.dead) { q.vy = 4.5; q.gr = false; } } for (const w of this.map.dyn) if (hyp(w.x - x, w.z - z) < r) w.hp -= d * 1.5; }
  areas(dt) { for (const z of this.zones) { z.t -= dt; for (const q of this.P) { if (q.dead || q.st !== 2 || q.team === z.o.team || q.dig > 0 || hyp(q.x - z.x, q.z - z.z) > z.r || Math.abs(q.y - z.y) > 2) continue; if (z.k === 1) { q.slow = .3; z.h = z.h || {}; if ((z.h[q.i] || 0) < this.time) { z.h[q.i] = this.time + 1; this.hurt(q, 10, z.o, 9); } } else { z.t = -1; q.stun = 1.3; q.vy = 7; q.gr = false; this.hurt(q, 48, z.o, 9); this.emit('slip', q.i); } } } this.zones = this.zones.filter(z => z.t > 0); }

  /* each character keeps its super, adapted to the open island */
  power(p) {
    if (p.sup < 1) return; const m = this.map, foes = this.P.filter(q => !q.dead && q.st === 2 && q.team !== p.team && q.dig <= 0); let ok = true;
    if (p.ci === 0) { const L = foes.map(q => [q, hyp(q.x - p.x, q.z - p.z)]).filter(e => e[1] < 28 && clear(m, p, e[0])).sort((a, b) => a[1] - b[1]).slice(0, 4); if (!L.length) ok = false; else for (let i = 0; i < 4; i++) { const [q, d] = L[i % L.length]; this.jobs.push({ q, d: 17, o: p, t: .3 + d / 22 + i * .12 }); this.emit('fish', p.i, q.i, i); } }
    if (p.ci === 1) { p.vy = 8; p.gr = false; for (const q of this.P) if (q.team === p.team && !q.dead && !q.down && hyp(q.x - p.x, q.z - p.z) < 7) q.hp = Math.min(100, q.hp + 22); this.blast(p.x, p.y + .5, p.z, 6.5, 36, p, 9); for (const q of foes) if (hyp(q.x - p.x, q.z - p.z) < 6.5) q.slow = 2; this.emit('boom', p.x, p.y, p.z, 6.5); }
    if (p.ci === 2) { p.dash = .55; p.dy = p.yaw; p.dh = []; }
    if (p.ci === 3) { const c = Math.cos(p.pitch), d = ray(m, p.x, p.y + 1.5, p.z, Math.sin(p.yaw) * c, Math.sin(p.pitch), Math.cos(p.yaw) * c, 20), x = p.x + Math.sin(p.yaw) * c * d, z = p.z + Math.cos(p.yaw) * c * d; this.zones.push({ k: 1, x, z, y: ground(m, x, z), r: 5.5, t: 9, o: p }); }
    if (p.ci === 4) { p.coco = 1.5; p.hp = Math.min(100, p.hp + 18); }
    if (p.ci === 5) { p.boost = 5; this.zones.push({ k: 2, x: p.x - Math.sin(p.yaw) * 1.3, z: p.z - Math.cos(p.yaw) * 1.3, y: p.y, r: 1.1, t: 60, o: p }); }
    if (p.ci === 6) { p.dig = 2.4; p.use = 0; }
    if (!ok) return; p.sup = 0; this.emit('sup', p.i);
  }
  hurt(q, d, src, kind, raw, head) {
    if (q.dead || q.coco > 0 || this.phase !== 'play') return; if (this.tuto && !q.bot) return; if (src && src.bot) d *= q.bot ? .165 : [.42, .62, .85][this.level]; d = Math.max(1, Math.round(d)); q.hurtT = this.time; if (src) { q.by = src.i; q.bw = kind; if (q.bot && !q.down) { q.ai.hit = src.i; q.ai.hitT = this.time; } src.sup = Math.min(1, src.sup + d / 260 + (head ? .05 : 0)); if (head && !q.down) src.sh = Math.min(100, src.sh + 8); } let broke = 0;
    if (!raw && q.sh > 0 && !q.down) { const s = Math.min(q.sh, d); q.sh -= s; if (!q.sh) broke = 2; const rest = d - s; q.hp -= rest; } else q.hp -= d;
    if (!q.bot || src && !src.bot) this.emit('h', q.i, d, src ? src.i : -1, (head ? 1 : 0) + broke + (q.sh > 0 ? 4 : 0)); if (q.use > 0 && src) q.use = 0; if (q.hp > 0) return; q.hp = 0;
    q.hd = head ? 1 : 0; if (!q.down && this.trio && this.P.some(o => o.team === q.team && o !== q && !o.dead && !o.down)) { q.down = 1; q.hp = 100; q.sh = 0; q.bleed = 28; q.rev = 0; q.use = q.rel = 0; q.reviving = -1; this.emit('down', q.i, src ? src.i : -1); return; }
    this.kill(q, src || (kind === 8 && this.time - q.hurtT < 6 ? this.P[q.by] : null), kind);
  }
  /* knockouts in a row, without dying: speed, then a full super, then a radar, then full health and a golden weapon */
  reward(p) { const k = STREAK.indexOf(p.kills); if (k < 0 || p.dead) return; if (k === 0) p.rush = 10; if (k === 1) p.sup = 1; if (k === 2) p.radar = 15; if (k === 3) { if (!p.down) { p.hp = 100; p.sh = 100; } const g = this.gun(p) || p.w[0]; if (g) { g.t = 2; g.am = W[g.k].mag; } } if (!p.bot) this.emit('streak', p.i, k); }
  kill(q, src, kind) {
    q.dead = 1; q.down = 0; q.hp = 0; q.sh = 0; const own = src && src !== q && src.team !== q.team; if (own) { src.kills++; const g = this.gun(src); if (q.hd && g) { g.am = W[g.k].mag; src.rel = 0; } src.multi = this.time - (src.koT || -99) < 9 ? (src.multi || 1) + 1 : 1; src.koT = this.time; } this.emit('ko', q.i, own ? src.i : -1, kind | 0, q.hd ? 1 : 0, own ? src.multi : 0); if (own) this.reward(src); q.hd = 0; if (this.tuto) return;
    for (const w of q.w) if (w) this.toss(w.k * 3 + w.t, q.x, q.z, q.y); if (q.heal) this.toss(HEAL, q.x, q.z, q.y); if (q.frost) this.toss(FROST, q.x, q.z, q.y); if (q.ice > 2) this.toss(ICE, q.x, q.z, q.y);
    const mates = this.P.filter(o => o.team === q.team && !o.dead); if (mates.length && mates.every(o => o.down)) { for (const o of mates) this.kill(o, this.P[o.by] || src, o.bw); return; } if (!mates.length) { const r = this.teams() + 1; for (const o of this.P) if (o.team === q.team) o.rank = r; }
  }

  /* ---------- bots ---------- */
  think(p, dt) {
    const A = p.ai, I = p.in, m = this.map, L = this.level, z = this.zone; I.fire = 0; if (this.tuto) { I.mx = I.mz = 0; return; }
    if (p.st === 0) { if (A.jt == null) { const h = this.trio && this.P.find(q => q.team === p.team && !q.bot); if (h) A.boss = h.i; const f = this.trio ? this.P[p.team * 3] : p; if (f !== p && f.ai.land) { A.land = f.ai.land; A.jt = f.ai.jt + .25; } else { A.land = this.landing(); let b = 9, bd = 1e9; for (let t = 1.2; t < FLY - .6; t += .4) { const s = sleigh(this.seed, t), d = hyp(s.x - A.land.x, s.z - A.land.z); if (d < bd) { bd = d; b = t; } } A.jt = clamp(b - 2 + Math.random() * 2, 1.2, FLY - .7); } } const b = A.boss != null && this.P[A.boss]; if (b ? b.st > 0 && (A.wj = (A.wj || Math.random() * .8) - dt) < 0 : this.T > A.jt) this.jump(p); return; }
    if (p.st === 1) { let g = A.land; const b = A.boss != null && this.P[A.boss]; if (b && b.st) g = { x: b.x + (p.i % 3 - 1) * 6, z: b.z + 5 }; if (!g) g = { x: 0, z: 0 }; const dx = g.x - p.x, dz = g.z - p.z, d = hyp(dx, dz); I.mx = d > 1.5 ? dx / d : 0; I.mz = d > 1.5 ? dz / d : 0; I.yaw = Math.atan2(dx, dz); I.pitch = 0; return; }
    if (p.down) { const h = this.P.find(q => q.team === p.team && !q.dead && !q.down); if (h) this.toward(p, h.x, h.z, dt, 1.5); else I.mx = I.mz = 0; return; }
    A.t = (A.t == null ? Math.random() * .25 : A.t) - dt; if (A.t <= 0) { A.t = .22 + Math.random() * .08; this.look(p); }
    const e = A.foe != null ? this.P[A.foe] : null, g = this.gun(p), K = g ? W[g.k] : W[0]; const out = hyp(p.x - z.x, p.z - z.z) > z.r - 2, soon = hyp(p.x - z.next.x, p.z - z.next.z) > z.next.r - 1 && z.wait < 14 + hyp(p.x - z.next.x, p.z - z.next.z) / 7;
    // first aid
    const calm = !e || !A.see; if (calm && p.use <= 0 && this.time - p.hurtT > 1.2 && !out) { if (p.hp < 65 && p.heal || p.sh < 60 && p.frost) p.acts.push(['p', p.hp < 65 && p.heal ? HEAL : FROST]); } if (p.sup >= 1) { const d = e ? hyp(e.x - p.x, e.z - p.z) : 99; if (e && A.see && (p.ci === 0 && d < 25 || p.ci === 1 && d < 5.5 || p.ci === 2 && d < 11 && d > 3 || p.ci === 3 && d < 17 || p.ci === 5 && d < 14 || p.ci === 6 && d < 13) || p.ci === 4 && p.hp < 45 && this.time - p.hurtT < 1) p.acts.push(['s']); }
    if (e && !e.dead) {
      const dx = e.x - p.x, dz = e.z - p.z, d = hyp(dx, dz) || 1; if (A.see) { A.lx = e.x; A.lz = e.z; A.on = (A.on || 0) + dt; } else A.on = Math.max(0, (A.on || 0) - dt * 2); A.wob = (A.wob || Math.random() * 9) + dt; const err = [.1, .055, .03][L] * (1 + hyp(e.vx, e.vz) / 9) * (A.on < 1.2 ? 1.7 - A.on * .6 : 1), aim = Math.atan2(dx, dz) + Math.sin(A.wob * 2.3 + p.i) * err, dy = e.y + (e.down ? .5 : 1.1) - p.y - 1.5 + (K.arc ? d * d * .006 : 0); I.yaw += clamp(angDiff(aim, I.yaw), -7 * dt, 7 * dt); I.pitch = Math.atan2(dy, d) + Math.sin(A.wob * 3.1) * err * .5; I.aim = K.zoom && d > 18 ? 1 : 0;
      if (A.see && A.on > [.8, .5, .3][L] && Math.abs(angDiff(aim, I.yaw)) < .12 && d < K.range * .95 && p.use <= 0) { A.burst = (A.burst == null ? 1 : A.burst) - dt; if (A.burst > 0 || !K.auto) I.fire = 1; else if (A.burst < -.5) A.burst = .5 + Math.random(); }
      if (g && g.am <= 0 && d < 12) { const o = p.w[1 - p.cur]; if (o && o.am > 0) p.acts.push(['x', 1 - p.cur]); } if ((A.sw = (A.sw || 0) - dt) < 0) { A.sw = 1.5; const best = this.choose(p, d); if (best !== p.cur && p.rel <= 0) p.acts.push(['x', best]); }
      if (p.ice > 0 && this.time - p.hurtT < .4 && p.hp + p.sh < 95 && (A.bw || 0) < this.time && Math.random() < [.01, .03, .05][L]) { A.bw = this.time + 7; p.acts.push(['b']); }
      A.sf = (A.sf || 0) - dt; if (A.sf <= 0) { A.sf = .7 + Math.random() * 1.1; A.sd = Math.random() < .5 ? -1 : 1; { const u = Math.random(); if (u < .2 && d < 25) p.acts.push(['j']); else if (u < .42 && this.time - p.hurtT < 1.5) p.acts.push(['g']); } } const want = K.pel ? 5 : g && g.k === 4 ? 12 : K.zoom ? 45 : g ? 24 : 12; let f = d > want ? 1 : d < want * .6 ? -.7 : 0; if (out) { this.toward(p, z.next.x, z.next.z, dt, 1); return; } if (!A.see || d > want * 1.5) { this.toward(p, A.lx, A.lz, dt, 1, true); return; } const s = A.sd * .8; let x = dx / d * f + dz / d * s, y = dz / d * f - dx / d * s; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } if (this.dodgeWall(p, x, y)) { A.sd = -A.sd; x = -x; y = -y; } I.mx = x; I.mz = y; return;
    }
    I.aim = 0; if (g && g.am < K.mag * .6 && p.rel <= 0 && this.time - p.hurtT > 1) p.acts.push(['r']);
    // help a fallen friend
    if (this.trio) { const f = this.P.find(q => q.team === p.team && q.down && !q.dead && hyp(q.x - p.x, q.z - p.z) < 60); if (f && !out) { if (hyp(f.x - p.x, f.z - p.z) < 2.3) { I.mx = I.mz = 0; I.yaw = Math.atan2(f.x - p.x, f.z - p.z); if (p.reviving !== f.i) p.acts.push(['h']); return; } this.toward(p, f.x, f.z, dt, 1); return; } }
    if (out || soon) { A.go = null; this.toward(p, z.next.x + Math.sin(p.i * 2.4) * z.next.r * .6, z.next.z + Math.cos(p.i * 2.4) * z.next.r * .6, dt, 1); return; }
    // look for things, stay with the team, wander
    const boss = this.trio && this.leader(p); if (boss && hyp(boss.x - p.x, boss.z - p.z) > (A.go && A.go.loot ? 17 : 11)) { A.go = null; this.toward(p, boss.x + Math.sin(p.i * 2) * 4, boss.z + Math.cos(p.i * 2) * 4, dt, 1); return; }
    if (!A.go || (A.gT = (A.gT || 0) - dt) < 0 || A.go.done && A.go.done()) { A.go = this.errand(p, boss); A.gT = 14; }
    const G = A.go, d = hyp(G.x - p.x, G.z - p.z); if (d < 1.7) { if (G.chest != null) { p.acts.push(['h']); A.go = null; I.mx = I.mz = 0; } else if (G.loot) { A.go = null; } else { A.wait = (A.wait == null ? Math.random() * 1.6 : A.wait) - dt; I.mx = I.mz = 0; I.yaw += dt * (p.i % 2 ? 1.3 : -1.3); if (A.wait < 0) { A.wait = null; A.go = null; } } } else this.toward(p, G.x, G.z, dt, boss ? .95 : .9);
  }
  leader(p) { const T = this.P.filter(q => q.team === p.team && !q.dead); return T.find(q => !q.bot && q !== p) || (T[0] !== p ? T[0] : null); }
  landing() { if (Math.random() < .55) { const c = this.map.chest[Math.floor(Math.random() * this.map.chest.length)]; return { x: c.x + (Math.random() - .5) * 8, z: c.z + (Math.random() - .5) * 8 }; } const f = this.map.floor[Math.floor(Math.random() * this.map.floor.length)]; return { x: f.x + (Math.random() - .5) * 8, z: f.z + (Math.random() - .5) * 8 }; }
  choose(p, d) { let b = -1, bs = d < 25 ? .25 : .05; p.w.forEach((w, i) => { if (!w || w.am <= 0 && i !== p.cur) return; const k = w.k, s = (k === 2 ? d < 9 ? 1 : d < 14 ? .5 : .06 : k === 4 ? d < 22 ? .85 : .3 : k === 1 ? .75 : k === 3 ? d > 28 ? 1 : .35 : d > 7 && d < 35 ? .7 : .2) + w.t * .05; if (s > bs) { bs = s; b = i; } }); return b; }
  errand(p, boss) {
    const m = this.map, z = this.zone, ok = q => hyp(q.x - z.next.x, q.z - z.next.z) < z.next.r + (z.wait > 25 ? 45 : 6), ref = boss || p, max = boss ? 20 : 55; let b = null, bs = 1e9, full = p.w[0] && p.w[1];
    m.chest.forEach((c, i) => { if (this.box[i].open || !ok(c) || c.y > ground(m, c.x, c.z) + 1.5) return; const d = hyp(c.x - p.x, c.z - p.z); if (hyp(c.x - ref.x, c.z - ref.z) > max) return; const s = d * (full ? 1.5 : .8) + ((p.ai.no || {})['c' + i] || 0); if (s < bs) { bs = s; b = { x: c.x, z: c.z, chest: i, done: () => this.box[i].open }; } });
    m.floor.forEach((c, i) => { const g = this.gnd[i]; if (g.got || !ok(c) || full && g.k < HEAL || g.k === HEAL && p.heal >= MAXC || g.k === FROST && p.frost >= MAXC) return; const d = hyp(c.x - p.x, c.z - p.z) + ((p.ai.no || {})['f' + i] || 0); if (hyp(c.x - ref.x, c.z - ref.z) > max) return; if (d < bs) { bs = d; b = { x: c.x, z: c.z, loot: 1, f: i, done: () => this.gnd[i].got }; } });
    for (const o of this.drops) { if (!ok(o) || full && o.k < HEAL || o.k === HEAL && p.heal >= MAXC || o.k === FROST && p.frost >= MAXC || o.k === ICE && p.ice >= MAXI) continue; const d = hyp(o.x - p.x, o.z - p.z); if (d < 30 && d < bs && hyp(o.x - ref.x, o.z - ref.z) < max) { bs = d; b = { x: o.x, z: o.z, loot: 1, done: () => !this.drops.includes(o) }; } }
    if (b && (!full || bs < 45)) { p.ai.no = p.ai.no || {}; const k = b.chest != null ? 'c' + b.chest : 'f' + b.f; p.ai.no[k] = (p.ai.no[k] || 0) + 30; return b; } if (boss) return { x: boss.x + (Math.random() - .5) * 12, z: boss.z + (Math.random() - .5) * 12 }; for (let i = 0; i < 12; i++) { const a = Math.random() * tau, r = Math.sqrt(Math.random()) * Math.max(3, z.next.r * .9), x = z.next.x + Math.sin(a) * r, y = z.next.z + Math.cos(a) * r; if (m.walk[cell(m, x, y)]) return { x, z: y }; } return { x: z.next.x, z: z.next.z };
  }
  look(p) {
    const A = p.ai, K = this.gun(p) ? W[this.gun(p).k] : W[0], view = this.zone.r < 30 ? 60 : this.T < 90 ? 32 : 42, L = []; for (const q of this.P) { if (q === p || q.dead || q.st !== 2 || q.team === p.team || q.dig > 0) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz); if (d > view || !K.mag && d > 9 && !(A.hit === q.i && this.time - A.hitT < 3)) continue; const f = Math.abs(angDiff(Math.atan2(dx, dz), p.in.yaw)), known = A.foe === q.i || A.hit === q.i && this.time - A.hitT < 3; if (!known && (f > 1.15 && d > 9 || d > 30 && !q.firing && q.fireT <= 0 && Math.random() < .5)) continue; L.push([q, d * (q.down ? 2.2 : 1) * (known ? .7 : 1)]); } L.sort((a, b) => a[1] - b[1]); let s = null; for (const [q] of L.slice(0, 3)) if (clear(this.map, p, q)) { s = q; break; }
    if (s) { if (A.foe !== s.i) A.on = 0; A.foe = s.i; A.see = true; A.lost = 0; } else { A.see = false; A.lost = (A.lost || 0) + .25; if (A.foe != null && (A.lost > 3.5 || this.P[A.foe].dead)) A.foe = null; if (A.foe == null && A.hit != null && this.time - A.hitT < 1.5 && !this.P[A.hit].dead) { A.foe = A.hit; A.lx = this.P[A.hit].x; A.lz = this.P[A.hit].z; A.lost = 1.5; } }
  }
  dodgeWall(p, x, z) { const q = p.x + x * 1.8, w = p.z + z * 1.8; return !this.map.walk[cell(this.map, q, w)] && p.y < ground(this.map, p.x, p.z) + 1; }
  toward(p, x, z, dt, s, keep) {
    const A = p.ai, I = p.in, m = this.map; if (!A.path || hyp(A.px - x, A.pz - z) > 5 || (A.pT -= dt) < 0) { if (this.paths < 1) { this.paths++; A.path = route(m, p.x, p.z, x, z); A.px = x; A.pz = z; A.pT = 5 + Math.random() * 2; A.k = 0; } }
    let tx = x, tz = z; if (A.path && A.path.length) { while (A.k < A.path.length - 1 && (hyp(A.path[A.k][0] - p.x, A.path[A.k][1] - p.z) < 1.3 || A.k < A.path.length - 2 && line(m, p.x, p.z, A.path[A.k + 1][0], A.path[A.k + 1][1]))) A.k++; tx = A.path[A.k][0]; tz = A.path[A.k][1]; if (A.k >= A.path.length - 1) { tx = x; tz = z; } }
    const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz) || 1; let mx = dx / d * s, mz = dz / d * s; A.mv = (A.mv || 0) + dt; if (A.mv > .8) { const q = hyp(p.x - (A.ox || 0), p.z - (A.oz || 0)); A.ox = p.x; A.oz = p.z; A.mv = 0; if (q < .9 && p.stun <= 0) { A.stk = (A.stk || 0) + 1; A.side = Math.random() < .5 ? -1 : 1; A.sT = .7; p.acts.push(['j']); A.pT = 0; if (A.stk > 5) { A.go = null; A.path = null; const c = nearest(m, p.x, p.z); if (c && A.stk > 7) { p.x = c[0]; p.z = c[1]; p.y = ground(m, p.x, p.z); A.stk = 0; } } } else A.stk = 0; }
    if (A.sT > 0) { A.sT -= dt; const u = mx; mx = mx * .3 + mz * A.side; mz = mz * .3 - u * A.side; const l = hyp(mx, mz); if (l > 1) { mx /= l; mz /= l; } } I.mx = mx; I.mz = mz; if (!keep) { I.yaw += clamp(angDiff(Math.atan2(dx, dz), I.yaw), -5 * dt, 5 * dt); I.pitch *= .9; }
  }

  snap() {
    const o = pen(), s = { t: Math.round(this.time * 1000), ph: this.phase, pt: Math.round(this.pt * 10) / 10, T: Math.round(this.T * 100) / 100, c: 1, ot: 0, sc: [this.P.filter(p => !p.dead).length, this.teams()], b: [], h: {} };
    let str = ''; for (const p of this.P) { o((p.x + 172) / .042, 13); o((p.z + 172) / .042, 13); o((p.y + 5) / .1, 10); o((((p.yaw % tau) + tau) % tau) / tau * 256 % 256, 8); o((p.pitch + 1.3) / 2.6 * 31, 5); o(p.dead ? 0 : Math.max(1, p.hp), 7); o(p.sh, 7); const g = this.gun(p); o(g ? g.k * 3 + g.t : 0, 5); o(p.st, 2); for (const f of [p.dead, p.down, p.firing, p.in.aim, p.use > 0, p.stun > 0, p.coco > 0, p.dig > 0, !p.gr && p.st === 2, p.sl > 0, p.run]) o(f ? 1 : 0, 1); str += o.end(); }
    s.P = [str]; s.k = this.P.map(p => p.kills); s.r = this.P.map(p => p.rank); s.x = bitsOut(this.box.map(b => b.open)); s.g = bitsOut(this.gnd.map(b => b.got)); s.i = this.drops.map(d => { o(d.k, 5); o((d.x + 172) / .084, 12); o((d.z + 172) / .084, 12); o((d.y + 5) / .2, 9); return o.end(); }).join(''); s.w = this.map.dyn.map(w => { o((w.x + 172) / .042, 13); o((w.z + 172) / .042, 13); o((w.y0 + 5.3) / .1, 9); o(((w.a % Math.PI) + Math.PI) % Math.PI / Math.PI * 64 % 64, 6); o(w.hp / 10, 4); return o.end(); }).join('');
    s.z = this.zones.map(z => [z.k, Math.round(z.x * 10), Math.round(z.z * 10), Math.round(z.y * 10), z.o.i]);
    for (const p of this.P) if (!p.bot) { const a = p.w[0], b = p.w[1]; s.h[p.i] = [p.ack, a ? a.k * 3 + a.t : 0, a ? a.am : 0, b ? b.k * 3 + b.t : 0, b ? b.am : 0, p.cur, p.heal, p.frost, p.ice, Math.floor(p.sup * 100), Math.ceil(p.rel * 10), Math.ceil(p.use * 10), p.uk, Math.round(this.speed(p) * 50), Math.round((p.down ? p.rev : p.reviving >= 0 ? this.P[p.reviving].rev : 0) * 100), Math.ceil(p.bleed), p.reviving >= 0 ? p.reviving : -1, p.dash > 0 ? 1 : 0, Math.ceil(p.rush || 0), Math.ceil(p.radar || 0)]; }
    s.e = this.ev.map(e => e.slice()); if (this.tuto) s.tu = 1; return s;
  }
  static resume(roster, level, s, seed, trio) {
    const m = new Royale(roster, level, seed, trio); m.time = s.t / 1000; m.T = s.T; m.phase = s.ph; m.pt = s.pt; m.stage = zoneAt(m.rings, m.T).i; m.eid = 1 + s.e.reduce((a, e) => Math.max(a, e[0]), 0) + 1000; bitsIn(s.x, m.box.length).forEach((v, i) => { m.box[i].open = v; }); bitsIn(s.g, m.gnd.length).forEach((v, i) => { m.gnd[i].got = v; }); m.drops = items(s); m.map.dyn = walls(s).map(w => Object.assign(w, { t: 30 }));
    decode(s).forEach((a, i) => { const p = m.P[i]; Object.assign(p, { x: a.x, y: a.y, z: a.z, yaw: a.yaw, hp: a.hp, sh: a.sh, st: a.st, dead: a.dead, down: a.down, kills: a.kills, rank: a.rank, bleed: a.down ? 15 : 0, gr: true }); p.in.yaw = a.yaw; if (a.w) { const k = a.w / 3 | 0; p.w[0] = { k, t: a.w % 3, am: W[k].mag }; p.cur = 0; } p.frost = p.heal = 1; const h = s.h[i]; if (h) { p.ack = h[0]; p.w = [0, 2].map(q => h[1 + q] ? { k: h[1 + q] / 3 | 0, t: h[1 + q] % 3, am: h[2 + q] } : null); p.cur = h[5]; p.heal = h[6]; p.frost = h[7]; p.ice = h[8]; p.sup = h[9] / 100; } }); return m;
  }
}
/* ---------- finding a way ---------- */
const cell = (m, x, z) => clamp(Math.floor(z / m.S + m.N / 2), 0, m.N - 1) * m.N + clamp(Math.floor(x / m.S + m.N / 2), 0, m.N - 1), pos = (m, c) => [(c % m.N - m.N / 2 + .5) * m.S, ((c / m.N | 0) - m.N / 2 + .5) * m.S];
function nearest(m, x, z) { const c = cell(m, x, z); if (m.walk[c]) return pos(m, c); const ci = c % m.N, cj = c / m.N | 0; let b = -1, bd = 1e9; for (let j = Math.max(0, cj - 6); j <= Math.min(m.N - 1, cj + 6); j++) for (let i = Math.max(0, ci - 6); i <= Math.min(m.N - 1, ci + 6); i++) if (m.walk[j * m.N + i]) { const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; b = j * m.N + i; } } return b < 0 ? null : pos(m, b); }
function line(m, x, z, a, b) { const d = hyp(a - x, b - z), n = Math.ceil(d / .7); for (let i = 1; i < n; i++) if (!m.walk[cell(m, x + (a - x) * i / n, z + (b - z) * i / n)]) return false; return d < 40; }
const G_ = [], F_ = []; let gs, from, seen, run = 0;
function route(m, x, z, a, b) {
  { const d = hyp(a - x, b - z); if (d > 95) for (const u of [0, .35, -.35, .7, -.7, 1.1, -1.1]) { const q = Math.atan2(a - x, b - z) + u, c = nearest(m, x + Math.sin(q) * 72, z + Math.cos(q) * 72); if (c && hyp(c[0] - x, c[1] - z) > 40) { a = c[0]; b = c[1]; break; } } } const s = nearest(m, x, z), e = nearest(m, a, b); if (!s || !e) return null; if (line(m, x, z, a, b)) return [[a, b]]; const N = m.N, st = cell(m, s[0], s[1]), en = cell(m, e[0], e[1]); if (!gs) { gs = new Float32Array(N * N); from = new Int32Array(N * N); seen = new Int32Array(N * N); } run++; const H = [], ex = en % N, ez = en / N | 0, h = c => { const u = Math.abs(c % N - ex), v = Math.abs((c / N | 0) - ez); return Math.max(u, v) + .414 * Math.min(u, v); };
  const put = (c, f) => { let i = H.length; H.push([f, c]); while (i) { const q = i - 1 >> 1; if (H[q][0] <= f) break; H[i] = H[q]; i = q; } H[i] = [f, c]; }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1][0] < H[k][0]) k++; if (H[k][0] >= l[0]) break; H[i] = H[k]; i = k; } H[i] = l; } return t; };
  gs[st] = 0; from[st] = -1; seen[st] = run; put(st, h(st)); let n = 0; while (H.length && n++ < 7000) { const [f, c] = pop(); if (c === en) break; if (f > gs[c] + h(c) * 1.15 + .01) continue; const ci = c % N, cj = c / N | 0; for (let q = 0; q < 8; q++) { const i = [1, -1, 0, 0, 1, 1, -1, -1][q], j = [0, 0, 1, -1, 1, -1, 1, -1][q], d = c + j * N + i; if (ci + i < 0 || ci + i >= N || cj + j < 0 || cj + j >= N || !m.walk[d] || q > 3 && (!m.walk[c + i] || !m.walk[c + j * N])) continue; const g = gs[c] + (q > 3 ? 1.414 : 1); if (seen[d] === run && gs[d] <= g) continue; seen[d] = run; gs[d] = g; from[d] = c; put(d, g + h(d) * 1.15); } }
  if (seen[en] !== run) return null; const P = []; for (let c = en; c >= 0; c = from[c]) P.push(pos(m, c)); P.reverse(); const O = []; for (let i = 0; i < P.length; i += 2) O.push(P[i]); O.push([a, b]); return O;
}
const NAMES = ['Noël', 'Flocon', 'Cannelle', 'Pompon', 'Praline', 'Grelot', 'Moufle', 'Girofle', 'Biscuit', 'Traîneau', 'Igloo', 'Marron', 'Réglisse', 'Nougat', 'Cacao', 'Givre', 'Luge', 'Écharpe', 'Bonnet', 'Chaussette', 'Sapinou', 'Guimauve', 'Vanille', 'Caramel', 'Pépite', 'Renne', 'Toboggan', 'Bougie', 'Étoile', 'Chouquette', 'Raclette', 'Berlingot'];
/* thirty places: people sit where the room says, bots fill the rest the same way on every phone. row: [peer, character, place, name, accessory, dance, trail] */
function seats(rows, seed) { const r = dice(seed + 1234), nm = NAMES.filter(n => !rows.some(q => q[3] === n)).map(n => [r(), n]).sort((a, b) => a[0] - b[0]), out = []; for (let i = 0; i < SIZE; i++) { const c = Math.floor(r() * 7), a = r() < .45 ? 0 : 1 + Math.floor(r() * 9), d = Math.floor(r() * 6), q = rows.find(q => q[2] === i); out.push(q ? q.slice() : ['', c, i, nm[i % nm.length][1], a, d, 0]); } return out; }
/* people first, spread over the teams of three so that friends stay together */
function place(rows) { return rows.slice(0, 10).map((q, i) => { const o = q.slice(); o[2] = i; return o; }); }
root.Royale = Royale; Object.assign(Royale, { AT, CAVES, BRIDGES, mid, inCanyon, STREAK, SLIDE, SIZE, R, GS, GN, HALF, W, TIER, HEAL, FROST, ICE, MAXC, MAXI, PLACES, FLY, PH, TALL, island, ground, near, icy, walk, drop, ray, HITO, hitBody, HS, storm, zoneAt, sleigh, decode, items, walls, bitsIn, seats, place, NAMES, SPEED });
})(typeof window === 'undefined' ? globalThis : window);
