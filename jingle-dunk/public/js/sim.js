/* Jingle Dunk: match rules. Runs on ONE device (the room's host); every other phone only draws snapshots.
   Units are metres. x runs hoop to hoop, z across the court. Team 0 attacks +x, team 1 attacks -x. */
(function (root) {
'use strict';
const CHARS = [
  { id:'tinny', name:'Tinny', kind:'Sardine can', role:'Bruiser', col:'#7f9cb8', hp:6400, sp:5.4, reload:1.25, cd:.45, range:4.7, atk:'Oil Slick Spritz', atkD:'A cone of olive oil. Hurts, and makes rivals slide past where they meant to stop.', sup:'Peel Back', supD:'Rips the lid open and launches 4 grumpy sardines that bite nearby rivals.', supAim:6 },
  { id:'yam', name:'Yam-mer', kind:'Sweet potato', role:'Artillery', col:'#e2743f', hp:4800, sp:4.9, reload:1.5, cd:.5, range:8.5, lob:1, atk:'Mash Toss', atkD:'Lobs hot mash over obstacles. Leaves a sticky puddle that slows rivals.', sup:'Caramelize', supD:'Jump and slam: roots rivals in glaze and leaves a healing aura for teammates.', supAim:0 },
  { id:'trout', name:'Sir Flops-a-Lot', kind:'Trout', role:'Assassin', col:'#4fb3a6', hp:4500, sp:6.8, reload:.75, cd:.28, range:2.6, atk:'Wet Slap', atkD:'Very fast, very close tail whip. Every third hit is a critical THWACK.', sup:'Upstream Dash', supD:'Torpedoes forward, bounces off the first rival and stuns them.', supAim:9 },
  { id:'pumpkin', name:'Gourd-on', kind:'Pumpkin', role:'Controller', col:'#f08a3c', hp:4800, sp:5.0, reload:1.6, cd:.45, range:6.6, atk:'Seed Spitter', atkD:'A messy shotgun of roasted seeds. Nastiest up close.', sup:'Vine Time', supD:'Grows a vine patch that trips rivals. Gourd-on rolls twice as fast on it, a little less with the ball.', supAim:5.5 },
  { id:'butterfly', name:'Flutter-Fist', kind:'Butterfly', role:'Support', col:'#c58be0', hp:3100, sp:6.1, reload:1.1, cd:.4, range:3.8, atk:'Pollen Uppercut', atkD:'A burst of sneeze-dust. Rivals sneeze and cannot attack for a moment.', sup:'Cocoon Drop', supD:'Two seconds of silk around you or a hurt teammate: no damage, big heal, then a flex that knocks rivals back.', supAim:0 },
  { id:'banana', name:'Slipstream', kind:'Banana', role:'Speedster', col:'#f2c230', hp:3500, sp:6.9, reload:1.2, cd:.45, range:7.2, atk:'Boomerang Peel', atkD:'A strip of peel that flies out and snaps back, hitting twice.', sup:'Classic Comedy', supD:'Drops a peel rivals can barely see. The first to step on it flies into a wall.', supAim:0 },
  { id:'turnip', name:'Rude-abaga', kind:'Turnip', role:'Debuffer', col:'#a678c8', hp:4300, sp:5.4, reload:1.35, cd:.45, range:7.4, lob:1, atk:'Dirt Clod', atkD:'Lobs garden soil that splats mud across rival screens.', sup:'Un-root', supD:'Burrows under the court and erupts, tossing rivals into the air.', supAim:9 }
];
const F = { SLOW:1, ROOT:2, STUN:4, AIR:8, COCO:16, BURROW:32, MUD:64, SLIDE:128, SNEEZE:256, SHIELD:512, BOOST:1024, DEAD:2048, DASH:4096, AURA:8192 };
const G = 18, MATCH = 180, WIN = 10, HOOP_Y = 3, SUPER_COST = 3600;

function makeMap(size) {
  const big = size > 3, L = big ? 44 : 34, W = big ? 25 : 19, h = [];
  const add = (x, z, hw, hd, ht, k) => { h.push({ x, z, hw, hd, h: ht, k }); if (x || z) h.push({ x: -x, z: -z, hw, hd, h: ht, k }); };
  if (big) {
    add(-7, 5, 1, 1, 1.5, 'gift'); add(-7, -5, 1, 1, 1.5, 'gift2'); add(0, 8.6, 1.9, .7, 1.1, 'ice');
    add(-14, 9, .9, .9, 1.3, 'gift3'); add(-14, -9, .9, .9, 1.3, 'gift'); add(0, 0 + 4, .55, .55, 1.2, 'cane');
  } else {
    add(-5.2, 4.6, 1, 1, 1.5, 'gift'); add(-5.2, -4.6, 1, 1, 1.5, 'gift2'); add(0, 6.9, 1.6, .65, 1.1, 'ice');
  }
  return { L, W, hx: L / 2 - 2.6, arc: big ? 8.6 : 7.4, obs: h };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hyp = Math.hypot;
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/* push a circle out of walls and obstacles; returns true if it touched something */
function collide(map, o, r, walls) {
  let hit = null;
  for (const b of map.obs) {
    const cx = clamp(o.x, b.x - b.hw, b.x + b.hw), cz = clamp(o.z, b.z - b.hd, b.z + b.hd);
    let dx = o.x - cx, dz = o.z - cz, d = hyp(dx, dz);
    if (d >= r) continue;
    if (d < 1e-4) { const px = b.hw - Math.abs(o.x - b.x), pz = b.hd - Math.abs(o.z - b.z); if (px < pz) { dx = Math.sign(o.x - b.x) || 1; dz = 0; o.x = b.x + dx * (b.hw + r); } else { dz = Math.sign(o.z - b.z) || 1; dx = 0; o.z = b.z + dz * (b.hd + r); } hit = [dx, dz]; }
    else { o.x = cx + dx / d * r; o.z = cz + dz / d * r; hit = [dx / d, dz / d]; }
  }
  for (const s of [-1, 1]) { // hoop posts
    const px = s * (map.L / 2 - 1.1), dx = o.x - px, dz = o.z, d = hyp(dx, dz), R = r + .35;
    if (d < R) { const k = d || 1; o.x = px + (dx / k || 1) * R; o.z = dz / k * R; hit = [dx / k, dz / k]; }
  }
  if (walls !== false) {
    const mx = map.L / 2 - r, mz = map.W / 2 - r;
    if (o.x < -mx) { o.x = -mx; hit = [1, 0]; } if (o.x > mx) { o.x = mx; hit = [-1, 0]; }
    if (o.z < -mz) { o.z = -mz; hit = [0, 1]; } if (o.z > mz) { o.z = mz; hit = [0, -1]; }
  }
  return hit;
}
function blocked(map, x0, z0, x1, z1, pad) { // segment against obstacles
  const p = pad || 0;
  for (const b of map.obs) {
    let t0 = 0, t1 = 1, ok = true;
    for (const [s, d, c, h] of [[x0, x1 - x0, b.x, b.hw + p], [z0, z1 - z0, b.z, b.hd + p]]) {
      if (Math.abs(d) < 1e-6) { if (Math.abs(s - c) > h) { ok = false; break; } continue; }
      let a = (c - h - s) / d, e = (c + h - s) / d; if (a > e) [a, e] = [e, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, e); if (t0 > t1) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}
const hoopX = (map, team) => team === 0 ? map.hx : -map.hx;
const shotDist = (map, p) => hyp(p.x - hoopX(map, p.team), p.z);
function shotChance(map, p, foes, mud) {
  const d = shotDist(map, p); let c;
  if (d < 3) c = .98; else if (d < map.arc) c = .9 - .28 * (d - 3) / (map.arc - 3); else c = .52 - .06 * (d - map.arc);
  if (d > map.arc + 6.5) return 0;
  if (foes.some(f => hyp(f.x - p.x, f.z - p.z) < 2.3)) c *= .6;
  if (mud) c *= .75;
  return clamp(c, .1, .98);
}

class Match {
  constructor(size, roster, level) {
    this.size = size; this.map = makeMap(size); this.level = level == null ? 1 : level;
    this.time = 0; this.clock = MATCH; this.ot = 0; this.phase = 'count'; this.pt = 3.4; this.score = [0, 0];
    this.pr = []; this.lobs = []; this.zones = []; this.mins = []; this.ev = []; this.eid = 1; this.oid = 1; this.last = -1;
    this.ball = { x: 0, y: .4, z: 0, vx: 0, vy: 0, vz: 0, h: -1, st: 0, lt: 0, by: -1 };
    const n = [0, 0];
    this.P = roster.map((r, i) => {
      const c = CHARS[r.c], p = { i, team: r.team, k: n[r.team]++, c, ci: r.c, bot: !!r.bot, name: r.n, x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0, ang: 0, hp: c.hp, ammo: 3, sup: 0, cd: 0, ack: 0, hitT: -9, combo: 0, pts: 0, ko: 0, dmg: 0, until: {}, in: { mx: 0, mz: 0 }, acts: [], ai: {} };
      return p;
    });
    this.place(false);
  }
  place(keep) {
    for (const p of this.P) {
      const n = this.size, s = p.team ? 1 : -1;
      p.x = s * (p.k === 0 ? 3.2 : p.k < 3 ? 6.8 : 11); p.z = p.k === 0 ? 0 : (p.k % 2 ? 1 : -1) * (p.k < 3 ? 2.2 : 3.4);
      if (n > 3 && p.k > 0 && p.k < 3) { p.x = s * 9.6; }
      p.vx = p.vz = p.kx = p.kz = 0; p.ang = p.team ? -Math.PI / 2 : Math.PI / 2; p.hp = p.c.hp; p.ammo = 3; p.dead = 0; p.dash = p.fling = p.jump = p.burrow = null; p.until = {}; p.acts = []; p.ai = {};
    }
    Object.assign(this.ball, { x: 0, y: 2.5, z: 0, vx: 0, vy: 0, vz: 0, h: -1, st: 0, lt: 0, by: -1, goal: null });
    this.pr = []; this.lobs = []; this.zones = []; this.mins = [];
  }
  has(p, k) { return (p.until[k] || 0) > this.time; }
  set(p, k, d) { if (k !== 'coco' && k !== 'shield' && k !== 'boost' && (this.has(p, 'coco') || this.has(p, 'shield'))) return; p.until[k] = Math.max(p.until[k] || 0, this.time + d); if ((k === 'stun' || k === 'air') && this.ball.h === p.i) this.drop(p); }
  emit(...a) { this.ev.push([this.eid++, ...a.map(v => typeof v === 'number' ? Math.round(v * 100) / 100 : v)]); this.ev[this.ev.length - 1].at = this.time; }
  alive(p) { return !p.dead; }
  hittable(p) { return !p.dead && !p.burrow; }
  foes(p) { return this.P.filter(q => q.team !== p.team && this.hittable(q)); }
  hurt(q, dmg, src, crit) {
    if (!this.hittable(q) || this.phase !== 'play') return false;
    if (this.has(q, 'coco') || this.has(q, 'shield')) { this.emit('blk', q.i); return false; }
    dmg = Math.round(dmg * .7); q.hp -= dmg; q.hitT = this.time;
    if (src) { src.dmg += dmg; src.hitT = this.time; src.sup = clamp(src.sup + dmg / SUPER_COST, 0, 1); }
    this.emit('hit', q.i, dmg, crit ? 1 : 0);
    if (q.hp <= 0) {
      q.hp = 0; q.dead = 3.2; q.dash = q.fling = q.jump = null; q.until = {}; if (src) src.ko++;
      if (this.ball.h === q.i) this.drop(q);
      this.emit('ko', q.i, src ? src.i : -1);
    }
    return true;
  }
  drop(p, fx, fz) {
    const b = this.ball; b.h = -1; b.st = 0; b.lt = 0; b.by = p.i; b.x = p.x; b.z = p.z; b.y = 1.3;
    const a = Math.random() * 6.28; b.vx = (fx || Math.cos(a)) * 2.5; b.vz = (fz || Math.sin(a)) * 2.5; b.vy = 4.5; b.goal = null;
  }
  push(q, dx, dz, f) { if (this.has(q, 'coco') || this.has(q, 'shield')) return; const d = hyp(dx, dz) || 1; q.kx += dx / d * f; q.kz += dz / d * f; }
  nearFoe(p, range) { let best = null, bd = range; for (const q of this.foes(p)) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } } return best; }
  canAct(p) { return this.phase === 'play' && !p.dead && !p.burrow && !p.dash && !p.fling && !p.jump && !this.has(p, 'stun') && !this.has(p, 'air') && !this.has(p, 'coco'); }

  /* ax,az = aim direction (0,0 = auto aim); dist 0..1 = how far the stick was dragged */
  action(p, kind, ax, az, dist) {
    if (!this.canAct(p)) return;
    const len = hyp(ax, az), auto = len < .1; if (!auto) { ax /= len; az /= len; }
    if (this.ball.h === p.i) { if (kind === 'a') this.throwBall(p, auto, ax, az, dist); return; }
    if (this.has(p, 'sneeze')) return;
    if (kind === 's') { if (p.sup >= 1) { p.sup = 0; this.superMove(p, auto, ax, az, dist); } return; }
    if (p.ammo < 1 || p.cd > 0) return;
    const c = p.c; let d = c.range * (dist || 1);
    if (auto) {
      const q = this.nearFoe(p, c.range + 2.5);
      if (q) { const lead = c.lob ? .55 : .12, tx = q.x + q.vx * lead - p.x, tz = q.z + q.vz * lead - p.z; d = hyp(tx, tz) || 1; ax = tx / d; az = tz / d; d = Math.min(d, c.range); }
      else { ax = Math.sin(p.ang); az = Math.cos(p.ang); d = c.range * .8; }
    }
    if (p.bot || this.has(p, 'mud')) { const e = (this.has(p, 'mud') ? .5 : 0) + (p.bot ? [.42, .22, .08][this.level] : 0), a = Math.atan2(ax, az) + (Math.random() - .5) * e; ax = Math.sin(a); az = Math.cos(a); }
    p.ammo--; p.cd = c.cd; p.ang = Math.atan2(ax, az); p.face = this.time + .35; p.hitT = Math.max(p.hitT, this.time - 1.5);
    p.until.shield = 0;
    const n = p.ci; this.emit('atk', p.i, p.x, p.z, p.ang, d);
    if (n === 0) this.cone(p, ax, az, c.range, .62, 1020, q => { this.set(q, 'slide', 1.6); });
    else if (n === 1) this.lobs.push({ k: 1, x: p.x + ax * d, z: p.z + az * d, t: .32 + d * .045, r: 1.7, o: p, dmg: 1000 });
    else if (n === 2) { p.combo = p.combo || 0; let any = false; const crit = p.combo === 2; any = this.cone(p, ax, az, c.range, 1.05, crit ? 1750 : 800, null, crit); if (any) { p.combo = (p.combo + 1) % 3; } }
    else if (n === 3) for (let i = 0; i < 6; i++) { const a = p.ang + (i - 2.5) * .115, s = 15; this.pr.push({ k: 3, x: p.x + ax * .7, z: p.z + az * .7, vx: Math.sin(a) * s, vz: Math.cos(a) * s, d: 0, max: c.range, r: .28, o: p, dmg: 205, hit: {} }); }
    else if (n === 4) this.cone(p, ax, az, c.range, .55, 960, q => { this.set(q, 'sneeze', .7); });
    else if (n === 5) this.pr.push({ k: 5, x: p.x, z: p.z, vx: ax * 13, vz: az * 13, d: 0, max: c.range, r: .55, o: p, dmg: 640, hit: {}, back: 0 });
    else if (n === 6) this.lobs.push({ k: 6, x: p.x + ax * d, z: p.z + az * d, t: .32 + d * .045, r: 1.8, o: p, dmg: 960 });
  }
  cone(p, ax, az, range, half, dmg, fx, crit) {
    let any = false; const a = Math.atan2(ax, az);
    for (const q of this.foes(p)) {
      const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz); if (d > range + .5) continue;
      if (d > .9 && Math.abs(angDiff(Math.atan2(dx, dz), a)) > half + .35 / d) continue;
      if (blocked(this.map, p.x, p.z, q.x, q.z)) continue;
      if (this.hurt(q, dmg, p, crit)) { any = true; if (fx) fx(q); }
    }
    for (const m of this.mins) if (m.o.team !== p.team && hyp(m.x - p.x, m.z - p.z) < range) m.t = 0;
    return any;
  }
  superMove(p, auto, ax, az, dist) {
    const c = p.c; let d = (c.supAim || 1) * (dist || 1);
    if (auto) { const q = this.nearFoe(p, 11); if (q) { d = hyp(q.x - p.x, q.z - p.z) || 1; ax = (q.x - p.x) / d; az = (q.z - p.z) / d; d = Math.min(d, c.supAim); } else { ax = Math.sin(p.ang); az = Math.cos(p.ang); } }
    p.ang = Math.atan2(ax, az); p.face = this.time + .5; p.hitT = this.time; p.until.shield = 0;
    if (c.supAim) d = Math.min(d, c.supAim);
    const n = p.ci;
    if (n === 6) { const t = { x: p.x + ax * d, z: p.z + az * d }; collide(this.map, t, .6); p.burrow = { x: t.x, z: t.z, x0: p.x, z0: p.z, t: 0, T: .45 + d * .05 }; }
    this.emit('sup', p.i, p.x, p.z, p.ang, d);
    if (n === 0) for (let i = 0; i < 4; i++) { const a = p.ang + (i - 1.5) * .34, m = { id: this.oid++, x: p.x, z: p.z, vx: Math.sin(a) * 11, vz: Math.cos(a) * 11, fly: .45, t: 4.6, o: p, bite: 0 }; this.mins.push(m); }
    else if (n === 1) p.jump = { t: .55 };
    else if (n === 2) p.dash = { vx: ax * 21, vz: az * 21, t: 9 / 21 };
    else if (n === 3) { const z = { id: this.oid++, k: 3, x: p.x + ax * d, z: p.z + az * d, r: 3.2, t: 6, o: p, trip: {} }; this.zones.push(z); }
    else if (n === 4) {
      let q = p, low = .5; for (const a of this.P) if (a.team === p.team && a !== p && !a.dead && hyp(a.x - p.x, a.z - p.z) < 7 && a.hp / a.c.hp < Math.min(low, p.hp / p.c.hp)) { q = a; low = a.hp / a.c.hp; }
      q.until.coco = this.time + 2; q.coco = p; q.dash = q.jump = null;
    } else if (n === 5) this.zones.push({ id: this.oid++, k: 5, x: p.x, z: p.z, r: .75, t: 25, o: p, arm: .35 });
  }
  throwBall(p, auto, ax, az, dist) {
    const b = this.ball, m = this.map, hx = hoopX(m, p.team), d = shotDist(m, p);
    let shoot = false, tx, tz;
    if (auto) {
      if (d < m.arc + 4.5) shoot = true;
      else {
        const mates = this.P.filter(q => q.team === p.team && q !== p && !q.dead && !q.burrow && hyp(q.x - p.x, q.z - p.z) < 14);
        mates.sort((a, c) => shotDist(m, a) - shotDist(m, c));
        if (mates[0]) { tx = mates[0].x + mates[0].vx * .5; tz = mates[0].z + mates[0].vz * .5; } else { tx = p.x + Math.sin(p.ang) * 6; tz = p.z + Math.cos(p.ang) * 6; }
      }
    } else {
      const toHoop = Math.atan2(hx - p.x, -p.z), reach = 3 + dist * 10;
      if (d < m.arc + 6.5 && Math.abs(angDiff(Math.atan2(ax, az), toHoop)) < .3 && reach > d * .55) shoot = true;
      else { tx = p.x + ax * reach; tz = p.z + az * reach; }
    }
    const from = { x: p.x, z: p.z }; b.h = -1; b.by = p.i; b.lt = 0; b.x = p.x; b.z = p.z; b.y = 1.7; p.until.shield = 0;
    if (shoot) {
      const make = Math.random() < shotChance(m, p, this.foes(p), this.has(p, 'mud')) * (p.bot ? [.6, .85, 1][this.level] : 1), dunk = d < 3, T = dunk ? .42 : .62 + d * .045;
      b.st = 1; b.goal = { t: T, make, team: p.team, val: d > m.arc ? 3 : 2, hx, p: p.i, dunk };
      p.ang = Math.atan2(hx - p.x, -p.z);
      b.vx = (hx - b.x) / T; b.vz = -b.z / T; b.vy = (HOOP_Y - b.y) / T + .5 * G * T;
      if (dunk) p.leap = this.time + .5;
      this.emit('shot', p.i, dunk ? 1 : 0, b.goal.val);
    } else {
      tx = clamp(tx, -m.L / 2 + .6, m.L / 2 - .6); tz = clamp(tz, -m.W / 2 + .6, m.W / 2 - .6);
      const l = hyp(tx - from.x, tz - from.z), T = .3 + l * .042; b.st = 0; b.goal = null;
      b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T; b.vy = (1 - b.y) / T + .5 * G * T; p.ang = Math.atan2(tx - from.x, tz - from.z);
      this.emit('pass', p.i);
    }
    p.face = this.time + .35; p.cd = .35;
  }
  stepBall(dt) {
    const b = this.ball, m = this.map; b.lt += dt;
    if (b.h >= 0) { const p = this.P[b.h]; b.x = p.x + Math.sin(p.ang + .5) * .75; b.z = p.z + Math.cos(p.ang + .5) * .75; b.y = .3 + Math.abs(Math.sin(this.time * 7)) * .85; return; }
    b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.st === 1) {
      const g = b.goal; g.t -= dt; if (g.t > 0) return;
      b.st = 0; b.lt = 0; b.x = g.hx; b.z = 0; b.y = HOOP_Y; b.goal = null;
      if (g.make) {
        b.vx = b.vz = 0; b.vy = -2; const p = this.P[g.p]; this.score[g.team] += g.val; p.pts += g.val; p.sup = clamp(p.sup + .25, 0, 1);
        this.last = g.team; this.phase = 'goal'; this.pt = 2.6; this.emit('goal', g.p, g.val, g.team, g.dunk ? 1 : 0);
      } else { const s = -Math.sign(g.hx); b.vx = s * (2 + Math.random() * 4); b.vz = (Math.random() - .5) * 8; b.vy = 5 + Math.random() * 2; b.by = -1; this.emit('rim', g.hx); }
      return;
    }
    if (b.y < .3) { b.y = .3; if (b.vy < -2) { b.vy *= -.6; this.emit('bnc', b.x, b.z); } else b.vy = 0; b.vx *= .8; b.vz *= .8; }
    if (b.y < .35) { const k = Math.exp(-1.6 * dt); b.vx *= k; b.vz *= k; }
    const mx = m.L / 2 - .3, mz = m.W / 2 - .3;
    if (Math.abs(b.x) > mx) { b.x = Math.sign(b.x) * mx; b.vx *= -.6; } if (Math.abs(b.z) > mz) { b.z = Math.sign(b.z) * mz; b.vz *= -.6; }
    if (b.y < 1.3) { const h = collide(m, b, .3); if (h) { const dot = b.vx * h[0] + b.vz * h[1]; if (dot < 0) { b.vx -= 1.6 * dot * h[0]; b.vz -= 1.6 * dot * h[1]; } } }
    if (this.phase !== 'play' || b.y > 1.9) return;
    let best = null, bd = 1.05;
    for (const p of this.P) {
      if (p.dead || p.burrow || p.fling || p.jump || this.has(p, 'stun') || this.has(p, 'air') || this.has(p, 'coco')) continue;
      if (p.i === b.by && b.lt < .55) continue; if (b.lt < .1) continue;
      const d = hyp(p.x - b.x, p.z - b.z); if (d < bd) { bd = d; best = p; }
    }
    if (best) { b.h = best.i; b.goal = null; best.gotBall = this.time; best.until.shield = Math.min(best.until.shield || 0, this.time + .3); this.emit('get', best.i); }
  }
  step(dt) {
    this.time += dt;
    this.ev = this.ev.filter(e => this.time - e.at < .7);
    if (this.phase === 'end') { this.pt += dt; return; }
    if (this.phase === 'count') { this.pt -= dt; if (this.ball.y > .3) this.stepBall(dt); if (this.pt <= 0) { this.phase = 'play'; this.emit('go'); Object.assign(this.ball, { x: 0, z: 0, y: .3, vy: 9.5 }); } for (const p of this.P) p.acts.length = 0; return; }
    if (this.phase === 'goal') {
      this.pt -= dt; this.stepBall(dt); for (const p of this.P) { p.acts.length = 0; }
      if (this.pt <= 0) { if (this.over()) return this.finish(); this.place(); this.phase = 'count'; this.pt = 1.6; } this.move(dt); return;
    }
    if (this.clock > 0) { const was = this.clock; this.clock -= dt; if (was > 10 && this.clock <= 10) this.emit('ten'); if (this.clock <= 0) this.clock = 0; }
    if (this.clock === 0 && this.ball.st !== 1) { // a shot in the air still counts
      if (this.score[0] !== this.score[1]) return this.finish();
      if (!this.ot) { this.ot = 60; this.emit('ot'); } else { this.ot -= dt; if (this.ot <= 0) return this.finish(); }
    }
    for (const p of this.P) {
      if (p.bot && this.phase === 'play') think(this, p, dt);
      for (const a of p.acts) this.action(p, ...a); p.acts.length = 0;
      p.cd = Math.max(0, p.cd - dt); p.ammo = Math.min(3, p.ammo + dt / p.c.reload); p.sup = Math.min(1, p.sup + dt * .012);
      if (p.dead) { p.dead -= dt; if (p.dead <= 0) { p.dead = 0; p.hp = p.c.hp; p.ammo = 3; p.x = (p.team ? 1 : -1) * (this.map.L / 2 - 4.5); p.z = (p.k - (this.size - 1) / 2) * 2.4; p.kx = p.kz = p.vx = p.vz = 0; p.until = { shield: this.time + 1.6 }; this.emit('born', p.i); } }
      else if (this.time - p.hitT > 3 && p.hp < p.c.hp) p.hp = Math.min(p.c.hp, p.hp + p.c.hp * .14 * dt);
    }
    this.move(dt); this.combat(dt); if (this.phase === 'play' || this.ball.st === 1) this.stepBall(dt);
  }
  over() { return this.score[0] >= WIN || this.score[1] >= WIN || (this.clock <= 0 && this.score[0] !== this.score[1]); }
  finish() { this.phase = 'end'; this.pt = 0; this.emit('end'); }
  speed(p) {
    if (p.dead || p.jump || this.has(p, 'stun') || this.has(p, 'root') || this.has(p, 'air') || this.has(p, 'coco')) return 0;
    let s = p.c.sp; if (this.has(p, 'boost')) s *= this.ball.h === p.i ? 1.25 : 2; else if (this.has(p, 'slow')) s *= .58; if (this.ball.h === p.i) s *= .9; return s;
  }
  move(dt) {
    for (const p of this.P) {
      if (p.dead) continue;
      if (p.burrow) { const b = p.burrow; b.t += dt; const k = Math.min(1, b.t / b.T); p.x = b.x0 + (b.x - b.x0) * k; p.z = b.z0 + (b.z - b.z0) * k; if (k >= 1) { p.burrow = null; this.emit('pop', p.x, p.z, p.i); for (const q of this.foes(p)) if (hyp(q.x - p.x, q.z - p.z) < 2.9 && this.hurt(q, 1000, p)) this.set(q, 'air', 1.1); } continue; }
      if (p.jump) { p.jump.t -= dt; if (p.jump.t <= 0) { p.jump = null; this.emit('slam', p.x, p.z); this.zones.push({ id: this.oid++, k: 1, x: p.x, z: p.z, r: 4.3, t: 4, o: p, tick: 0 }); for (const q of this.foes(p)) if (hyp(q.x - p.x, q.z - p.z) < 4.5 && this.hurt(q, 900, p)) this.set(q, 'root', 1.5); } }
      if (p.dash) {
        const D = p.dash; D.t -= dt; p.x += D.vx * dt; p.z += D.vz * dt; const w = collide(this.map, p, .55);
        const q = this.foes(p).find(q => hyp(q.x - p.x, q.z - p.z) < 1.35);
        if (q) { this.hurt(q, 950, p); this.set(q, 'stun', 1.2); this.push(p, -D.vx, -D.vz, 9); this.emit('bonk', p.i, q.i); p.dash = null; } else if (D.t <= 0 || w) p.dash = null; continue;
      }
      if (p.fling) {
        const f = p.fling; f.t -= dt; p.x += f.vx * dt; p.z += f.vz * dt; const w = collide(this.map, p, .55);
        if (w) { const dot = f.vx * w[0] + f.vz * w[1]; if (!f.hit) { f.hit = 1; const o = f.o; this.hurt(p, 1700, o); this.emit('wall', p.x, p.z); if (p.dead) continue; } if (dot < 0) { f.vx = (f.vx - 2 * dot * w[0]) * .45; f.vz = (f.vz - 2 * dot * w[1]) * .45; } f.t = Math.min(f.t, .35); }
        if (f.t <= 0) p.fling = null; continue;
      }
      const s = this.phase === 'play' ? this.speed(p) : 0; let mx = p.in.mx, mz = p.in.mz; const l = hyp(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      const k = 1 - Math.exp(-(this.has(p, 'slide') ? 1.7 : 14) * dt); p.vx += (mx * s - p.vx) * k; p.vz += (mz * s - p.vz) * k;
      p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt; const kd = Math.exp(-5 * dt); p.kx *= kd; p.kz *= kd;
      if (l > .15 && s && this.time > (p.face || 0)) p.ang += angDiff(Math.atan2(mx, mz), p.ang) * Math.min(1, dt * 14);
      collide(this.map, p, .55);
    }
    for (let i = 0; i < this.P.length; i++) for (let j = i + 1; j < this.P.length; j++) { const a = this.P[i], b = this.P[j]; if (a.dead || b.dead || a.burrow || b.burrow || a.dash || b.dash) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz); if (d < .95 && d > .001) { const o = (.95 - d) / 2; a.x -= dx / d * o; a.z -= dz / d * o; b.x += dx / d * o; b.z += dz / d * o; } }
  }
  combat(dt) {
    const m = this.map;
    for (const p of this.P) if (p.coco && !this.has(p, 'coco')) { const o = p.coco; p.coco = null; if (!p.dead) { this.emit('burst', p.x, p.z, p.i); for (const q of this.foes(p)) if (hyp(q.x - p.x, q.z - p.z) < 3.6 && this.hurt(q, 700, o)) this.push(q, q.x - p.x, q.z - p.z, 13); } } else if (p.coco) p.hp = Math.min(p.c.hp, p.hp + p.c.hp * .35 * dt);
    for (const r of this.pr) {
      if (r.k === 5 && r.back) { const dx = r.o.x - r.x, dz = r.o.z - r.z, d = hyp(dx, dz) || 1; r.vx = dx / d * 16; r.vz = dz / d * 16; if (d < .8 || r.d > 30) r.dead = 1; }
      r.x += r.vx * dt; r.z += r.vz * dt; r.d += hyp(r.vx, r.vz) * dt;
      const wall = Math.abs(r.x) > m.L / 2 || Math.abs(r.z) > m.W / 2 || m.obs.some(b => Math.abs(r.x - b.x) < b.hw + .1 && Math.abs(r.z - b.z) < b.hd + .1);
      if (r.k === 5) { if (!r.back && (r.d >= r.max || wall)) { r.back = 1; r.hit = {}; } } else if (wall || r.d > r.max) { r.dead = 1; continue; }
      for (const q of this.foes(r.o)) if (!r.hit[q.i] && hyp(q.x - r.x, q.z - r.z) < r.r + .55) { r.hit[q.i] = 1; this.hurt(q, r.dmg, r.o); if (r.k !== 5) { r.dead = 1; break; } }
    }
    this.pr = this.pr.filter(r => !r.dead);
    for (const l of this.lobs) { l.t -= dt; if (l.t > 0) continue; this.emit('splat', l.x, l.z, l.k, l.o.team); if (l.k === 1) this.zones.push({ id: this.oid++, k: 2, x: l.x, z: l.z, r: 1.8, t: 2.6, o: l.o }); for (const q of this.foes(l.o)) if (hyp(q.x - l.x, q.z - l.z) < l.r + .4 && this.hurt(q, l.dmg, l.o) && l.k === 6) this.set(q, 'mud', 2.2); }
    this.lobs = this.lobs.filter(l => l.t > 0);
    for (const z of this.zones) {
      z.t -= dt; if (z.arm > 0) { z.arm -= dt; continue; }
      for (const q of this.P) {
        if (!this.hittable(q) || q.jump || hyp(q.x - z.x, q.z - z.z) > z.r + (z.k === 5 ? .2 : 0)) continue; const foe = q.team !== z.o.team;
        if (z.k === 1 && !foe) q.hp = Math.min(q.c.hp, q.hp + 620 * dt);
        if (z.k === 2 && foe) this.set(q, 'slow', .15);
        if (z.k === 3) { if (q === z.o) this.set(q, 'boost', .15); else if (foe) { this.set(q, 'slow', .15); if (!(z.trip[q.i] > this.time)) { z.trip[q.i] = this.time + 3; if (this.hurt(q, 420, z.o)) { this.set(q, 'stun', .35); this.emit('trip', q.i); } } } }
        if (z.k === 5 && foe && !q.dash && !this.has(q, 'coco') && !this.has(q, 'shield') && !this.has(q, 'air')) { z.t = 0; if (this.ball.h === q.i) this.drop(q); const v = hyp(q.vx, q.vz) > 1 ? q.vx / hyp(q.vx, q.vz) : Math.sin(q.ang), w = hyp(q.vx, q.vz) > 1 ? q.vz / hyp(q.vx, q.vz) : Math.cos(q.ang); q.fling = { vx: v * 19, vz: w * 19, t: 2.5, o: z.o }; this.emit('slip', q.i); break; }
      }
    }
    this.zones = this.zones.filter(z => z.t > 0);
    for (const s of this.mins) {
      s.t -= dt; if (s.fly > 0) { s.fly -= dt; s.x += s.vx * dt; s.z += s.vz * dt; collide(m, s, .3); continue; }
      s.bite -= dt; let best = null, bd = 6; for (const q of this.foes(s.o)) { const d = hyp(q.x - s.x, q.z - s.z); if (d < bd) { bd = d; best = q; } }
      if (best) { if (bd > .8) { s.x += (best.x - s.x) / bd * 4.4 * dt; s.z += (best.z - s.z) / bd * 4.4 * dt; collide(m, s, .3); } else if (s.bite <= 0) { s.bite = .55; this.hurt(best, 210, s.o); } }
    }
    this.mins = this.mins.filter(s => s.t > 0);
  }
  flags(p) {
    let f = 0; const h = k => this.has(p, k);
    if (h('slow')) f |= F.SLOW; if (h('root')) f |= F.ROOT; if (h('stun') || p.fling) f |= F.STUN; if (h('air') || p.jump || (p.leap || 0) > this.time) f |= F.AIR; if (h('coco')) f |= F.COCO; if (p.burrow) f |= F.BURROW; if (h('mud')) f |= F.MUD; if (h('slide')) f |= F.SLIDE; if (h('sneeze')) f |= F.SNEEZE; if (h('shield')) f |= F.SHIELD; if (h('boost')) f |= F.BOOST; if (p.dead) f |= F.DEAD; if (p.dash) f |= F.DASH; return f;
  }
  snap() {
    const q = v => Math.round(v * 50), b = this.ball;
    const s = { t: Math.round(this.time * 1000), ph: this.phase, pt: Math.round(this.pt * 10) / 10, c: Math.round(this.clock * 10) / 10, ot: Math.ceil(this.ot), sc: this.score.slice(),
      P: this.P.map(p => [q(p.x), q(p.z), Math.round(p.ang * 50), Math.round(p.hp), Math.round(p.ammo * 10), Math.round(p.sup * 100), this.flags(p), Math.round(p.dead * 10), p.ack, p.pts, p.ko]),
      b: [q(b.x), q(b.y), q(b.z), b.h, b.st], z: this.zones.map(z => [z.id, z.k, q(z.x), q(z.z), z.o.team, Math.round(z.t * 10)]), m: this.mins.map(m => [m.id, q(m.x), q(m.z), m.o.team, m.fly > 0 ? 1 : 0]), e: this.ev.map(e => e.slice()) };
    return s;
  }
  /* another phone takes over after the host leaves */
  static resume(size, roster, level, s) {
    const m = new Match(size, roster, level); m.time = s.t / 1000; m.clock = s.c; m.ot = s.ot; m.phase = s.ph; m.pt = s.pt; m.score = s.sc.slice(); m.eid = 1 + s.e.reduce((a, e) => Math.max(a, e[0]), 0) + 1000;
    s.P.forEach((a, i) => { const p = m.P[i]; if (!p) return; p.x = a[0] / 50; p.z = a[1] / 50; p.ang = a[2] / 50; p.hp = a[3]; p.ammo = a[4] / 10; p.sup = a[5] / 100; p.dead = a[7] / 10; p.pts = a[9]; p.ko = a[10]; });
    const b = m.ball; b.x = s.b[0] / 50; b.y = Math.max(.3, s.b[1] / 50); b.z = s.b[2] / 50; b.h = s.b[3]; b.st = 0; b.vx = b.vy = b.vz = 0; return m;
  }
}

/* ---------- bots ---------- */
function steer(sim, p, tx, tz) {
  const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz); if (d < .35) { p.in.mx = p.in.mz = 0; return; }
  const a = Math.atan2(dx, dz), look = Math.min(d, 2.6);
  for (const o of [0, .45, -.45, .9, -.9, 1.35, -1.35, 1.8, -1.8]) { const s = p.ai.side || (p.ai.side = p.i % 2 ? 1 : -1), b = a + o * s; const x = p.x + Math.sin(b) * look, z = p.z + Math.cos(b) * look; if (!blocked(sim.map, p.x, p.z, x, z, .5) && Math.abs(z) < sim.map.W / 2 - .4 && Math.abs(x) < sim.map.L / 2 - .4) { p.in.mx = Math.sin(b); p.in.mz = Math.cos(b); return; } }
  p.in.mx = dx / d; p.in.mz = dz / d;
}
function think(sim, p, dt) {
  const A = p.ai, m = sim.map, b = sim.ball, T = sim.time; if (p.dead) { p.in.mx = p.in.mz = 0; return; }
  A.w = (A.w || 0) - dt; if (A.jx == null || A.w <= 0) { A.w = 1 + Math.random() * 1.4; A.jx = (Math.random() - .5) * 3; A.jz = (Math.random() - .5) * 5; A.sd = .78 + Math.random() * .4; }
  const dir = p.team ? -1 : 1, hx = hoopX(m, p.team), mates = sim.P.filter(q => q.team === p.team && !q.dead), foes = sim.foes(p), near = sim.nearFoe(p, 20), nd = near ? hyp(near.x - p.x, near.z - p.z) : 99, slow = [1.7, 1.15, .75][sim.level];
  A.f = (A.f || 0) - dt;
  if (b.h === p.i) {
    const d = shotDist(m, p), ch = shotChance(m, p, foes, sim.has(p, 'mud')), hold = T - (p.gotBall || 0);
    steer(sim, p, hx - dir * 2, A.jz * .5);
    const want = d < 2.8 || (hold > 1.3 * slow && (ch > .66 && Math.random() < dt * 1.5 / slow || d < m.arc + 1.4 && d > m.arc && nd > 3.5 && Math.random() < dt * .8 / slow || (nd < 3 && d < m.arc + 1.5 && Math.random() < dt * 2 / slow) || (p.hp < p.c.hp * .35 && d < m.arc + 3)));
    if (want) { p.acts.push(['a', 0, 0, 0]); return; }
    if (hold > .5 && nd < 3.4 && d > m.arc && Math.random() < dt * 2) { const o = mates.find(q => q !== p && shotDist(m, q) < d - 2); if (o) { const dx = o.x + o.vx * .5 - p.x, dz = o.z + o.vz * .5 - p.z, l = hyp(dx, dz); p.acts.push(['a', dx, dz, clamp((l - 3) / 10, 0, 1)]); } }
    return;
  }
  const holder = b.h >= 0 ? sim.P[b.h] : null, bd = hyp(b.x - p.x, b.z - p.z), order = mates.slice().sort((x, y) => hyp(b.x - x.x, b.z - x.z) - hyp(b.x - y.x, b.z - y.z)), rank = order.indexOf(p);
  let tx, tz;
  if (!holder) { if (b.st === 1) { tx = hoopX(m, b.goal && b.goal.team || 0) * .8; tz = A.jz * .5; } else if (rank < (sim.size > 3 ? 2 : 2)) { tx = b.x + b.vx * .3; tz = b.z + b.vz * .3; } else { tx = b.x - dir * 4 + A.jx; tz = b.z * .4 + (p.k % 2 ? 1 : -1) * 4; } }
  else if (holder.team === p.team) { tx = clamp(holder.x + dir * (3 + p.k * 1.4), -m.hx + 2, m.hx - 2.5) + A.jx; tz = (p.k % 2 ? 1 : -1) * (3 + p.k * .8) + A.jz * .5; }
  else { const last = mates.slice().sort((x, y) => shotDist(m, y) - shotDist(m, x))[0]; if (last === p && mates.length > 1) { tx = -hx + (holder.x + hx) * .35; tz = holder.z * .5; } else { tx = holder.x - dir * Math.min(2.2, p.c.range * .45) + A.jx * .4; tz = holder.z + A.jz * .25; } }
  if (p.hp < p.c.hp * .28 && nd < 6 && !(holder && holder.team !== p.team)) { tx = p.x + (p.x - near.x); tz = p.z + (p.z - near.z); }
  for (const z of sim.zones) if (z.o.team !== p.team && z.k === 3 && hyp(z.x - p.x, z.z - p.z) < z.r + 1) { tx += (p.x - z.x) * 2; tz += (p.z - z.z) * 2; }
  steer(sim, p, clamp(tx, -m.L / 2 + 1, m.L / 2 - 1), clamp(tz, -m.W / 2 + 1, m.W / 2 - 1));
  let t = near, td = nd; if (holder && holder.team !== p.team && sim.hittable(holder)) { const h = hyp(holder.x - p.x, holder.z - p.z); if (h < p.c.range + .3) { t = holder; td = h; } }
  if (!t || A.f > 0 || !sim.canAct(p)) return;
  if (p.sup >= 1) {
    const n = p.ci, go = n === 0 ? td < 6 : n === 1 ? td < 4 : n === 2 ? td < 7.5 && !blocked(m, p.x, p.z, t.x, t.z, .4) : n === 3 ? td < 7 : n === 4 ? (p.hp < p.c.hp * .45 || mates.some(q => q !== p && q.hp < q.c.hp * .4 && hyp(q.x - p.x, q.z - p.z) < 7)) && td < 8 : n === 5 ? td < 9 : td < 8.5;
    if (go) { p.acts.push(['s', 0, 0, 0]); A.f = .6 * slow; return; }
  }
  if (p.ammo >= 1 && td < p.c.range + .2 && (p.c.lob || !blocked(m, p.x, p.z, t.x, t.z))) { const dx = t.x + t.vx * (p.c.lob ? .5 : .1) - p.x, dz = t.z + t.vz * (p.c.lob ? .5 : .1) - p.z; p.acts.push(['a', dx, dz, clamp(hyp(dx, dz) / p.c.range, .15, 1)]); A.f = (.35 + Math.random() * .5) * slow; }
}
root.Sim = { CHARS, F, MATCH, WIN, HOOP_Y, Match, makeMap, collide, blocked, hoopX, shotDist, shotChance, clamp, angDiff };
})(typeof window !== 'undefined' ? window : globalThis);
