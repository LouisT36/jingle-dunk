/* Jingle Dunk: the seven characters, built from simple shapes after the reference pictures.
   Every moving part is one mesh with painted vertex colours plus a dark outline shell, so ten players stay cheap on a phone. */
(function (root) {
'use strict';
const T = THREE, C = h => new T.Color(h), tau = Math.PI * 2;
const grad = (() => { const d = new Uint8Array([150, 185, 215, 240, 255]), t = new T.DataTexture(d, 5, 1, T.RedFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
const toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
const glow = new T.MeshBasicMaterial({ vertexColors: true });
const ink = new T.MeshBasicMaterial({ color: 0x4a2a22, side: T.BackSide });
ink.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.028;'); };

const mix = (a, b, t) => C(a).lerp(C(b), Math.max(0, Math.min(1, t)));
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/* geometry collector */
class Bag {
  constructor() { this.a = []; this.eyes = []; }
  add(geo, col, o) {
    o = o || {}; const m = new T.Matrix4(), s = o.s == null ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    m.compose(new T.Vector3(...(o.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0]))), new T.Vector3(...s));
    const g = geo.clone(); if (o.pre) o.pre(g); g.applyMatrix4(m); this.a.push({ g, col, line: o.line !== false }); return this;
  }
  build(line) {
    const L = this.a.filter(x => !line || x.line), n = L.reduce((k, x) => k + x.g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3), I = []; let v = 0;
    for (const { g, col } of L) {
      const p = g.attributes.position, q = g.attributes.normal, base = typeof col === 'function' ? null : C(col);
      P.set(p.array, v * 3); N.set(q.array, v * 3);
      for (let i = 0; i < p.count; i++) { const c = base || C(col(p.getX(i), p.getY(i), p.getZ(i), q.getX(i), q.getY(i), q.getZ(i))); K[(v + i) * 3] = c.r; K[(v + i) * 3 + 1] = c.g; K[(v + i) * 3 + 2] = c.b; }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.array[i] + v); else for (let i = 0; i < p.count; i++) I.push(i + v);
      v += p.count;
    }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('color', new T.BufferAttribute(K, 3)); G.setIndex(I); return G;
  }
  part(mat, noInk) { const o = new T.Group(), m = new T.Mesh(this.build(), mat || toon); m.castShadow = true; o.add(m); if (!noInk && this.a.some(x => x.line)) o.add(new T.Mesh(this.build(true), ink)); return o; }
}
const sph = (w, h) => new T.SphereGeometry(1, w || 14, h || 10);
const S = sph(), S2 = sph(24, 16), s1 = sph(8, 6);
const cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 16);
const rbox = (w, h, d, r, n) => { n = n || 5; const g = new T.BoxGeometry(w, h, d, n, n, n), p = g.attributes.position, q = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(T.MathUtils.clamp(v.x, r - w / 2, w / 2 - r), T.MathUtils.clamp(v.y, r - h / 2, h / 2 - r), T.MathUtils.clamp(v.z, r - d / 2, d / 2 - r)); v.sub(c); if (v.lengthSq() < 1e-8) v.fromBufferAttribute(q, i); v.normalize(); q.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); } return g; };
const tube = (pts, r, n, m) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n || 20, r, m || 8);
const warp = (g, f) => { g = g.clone(); const p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
/* tapered tube along a curve: rad(t) */
const horn = (pts, rad, n, m) => { n = n || 24; m = m || 14; const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(cv, n, 1, m), p = g.attributes.position, c = new T.Vector3(), v = new T.Vector3(); for (let i = 0; i <= n; i++) { cv.getPointAt(i / n, c); const r = rad(i / n); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); } } g.computeVertexNormals(); return g; };
const flat = (pts, d, b) => { const s = new T.Shape(); pts(s); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b || .02, bevelThickness: b || .02, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; };

/* shared face pieces */
function eye(b, x, y, z, w, h, o) { // big glossy cartoon eye
  b.eyes.push({ x, y, z, w, h, ry: (o && o.ry) || 0 });
  o = o || {}; const ry = o.ry || 0; const f = Math.cos(ry), g = Math.sin(ry), at = (dx, dy, dz) => [x + dx * f + dz * g, y + dy, z - dx * g + dz * f];
  if (o.white) { b.add(S, '#fdfdfb', { p: [x, y, z], s: [w, h, .09], r: [0, ry, 0], line: true }); b.add(S, o.iris || '#23252f', { p: at(o.lx || 0, o.ly || 0, .055), s: [w * .62, h * .66, .06], r: [0, ry, 0], line: false }); b.add(s1, '#ffffff', { p: at((o.lx || 0) + w * .2, (o.ly || 0) + h * .26, .11), s: [w * .2, h * .22, .03], r: [0, ry, 0], line: false }); }
  else { b.add(S, o.c || '#23264a', { p: [x, y, z], s: [w, h, .08], r: [0, ry, 0], line: false }); b.add(s1, '#ffffff', { p: at(w * .12, h * .38, .065), s: [w * .42, h * .36, .035], r: [0, ry, 0], line: false }); b.add(s1, o.c2 || '#5b6fc0', { p: at(-w * .05, -h * .5, .062), s: [w * .5, h * .24, .03], r: [0, ry, 0], line: false }); }
}
const blush = (b, x, y, z, ry, c) => b.add(s1, c || '#f59a93', { p: [x, y, z], s: [.085, .05, .02], r: [0, ry, 0], line: false });
const bar = (b, a, c, r, col, line) => { const A = new T.Vector3(...a), B = new T.Vector3(...c), d = B.clone().sub(A), g = new T.CapsuleGeometry(r, d.length(), 4, 8), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); g.applyQuaternion(q); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); b.add(g, col, { line: !!line }); };
const smile = (b, x, y, z, w, up, col, r) => b.add(tube([[-w, up, 0], [0, 0, .03], [w, up, 0]], r || .018, 8, 6), col || '#5a2b22', { p: [x, y, z], line: false });
const grp = () => new T.Group();
function limb(b, x, y, z, noInk) { const g = b.part(null, noInk); g.position.set(x, y, z); return g; }

/* ---- each maker returns {body, armL, armR, legL, legR, extra} inside one group; feet at y=0, facing +z ---- */
const make = {
  tinny() {
    const b = new Bag(), hi = '#c3d6e4', lo = '#6d8fae';
    const steel = (x, y) => mix(lo, hi, ss(.35, 1.9, y) * .8 + .1 * Math.sin(y * 9 + x * 4));
    b.add(rbox(1.2, 1.4, .62, .2), steel, { p: [0, 1.02, 0] });
    b.add(rbox(1.06, 1.24, .1, .05), '#dfeaf2', { p: [0, 1.02, .3] });
    b.add(rbox(.92, .74, .1, .05), '#26405c', { p: [0, 1.24, .33], line: false });
    for (let i = 0; i < 3; i++) { // three packed sardines
      const x = (i - 1) * .29, y = 1.24 + (i === 1 ? .05 : 0), z = .38;
      b.add(S, (px, py, pz) => mix('#e9f1f6', '#7f9bb5', ss(y + .1, y + .4, py)), { p: [x, y, z], s: [.145, .37, .12] });
      eye(b, x + .01, y + .13, z + .105, .075, .08, { white: 1, lx: [.012, 0, -.012][i] });
      if (i === 1) b.add(s1, '#a63d3d', { p: [x, y - .015, z + .115], s: [.05, .035, .02], line: false }); else smile(b, x, y - .02, z + .125, .04, .015, '#3c4a5c', .011);
      blush(b, x + (i === 2 ? -.075 : .08), y + .03, z + .1, 0, '#f3a3a5');
    }
    b.add(rbox(1.0, .56, .07, .03), (x, y) => mix('#9db8cd', '#dbe8f0', ss(.4, .9, y)), { p: [0, .68, .41] });
    b.add(cyl(.09, .09, .96, 14), hi, { p: [0, .98, .46], r: [0, 0, Math.PI / 2 - .07] }); b.add(cyl(.045, .045, 1, 10), '#5c7a96', { p: [0, .98, .46], r: [0, 0, Math.PI / 2 - .07], line: false });
    for (const x of [-.36, .36]) b.add(s1, '#6f8aa3', { p: [x, .5, .45], s: .03, line: false });
    const lid = new Bag(); // rolled lid "pompadour" and key ring
    lid.add(cyl(.24, .24, 1.2, 20), (x, y, z) => mix('#8fa9bf', '#eef5f9', ss(-.2, .24, y)), { r: [0, 0, Math.PI / 2] });
    for (const s of [-1, 1]) { lid.add(new T.TorusGeometry(.13, .025, 6, 16), '#4f6d89', { p: [s * .61, 0, 0], r: [0, Math.PI / 2, 0], line: false }); lid.add(s1, '#4f6d89', { p: [s * .61, 0, 0], s: [.02, .05, .05], line: false }); }
    lid.add(new T.TorusGeometry(.17, .05, 8, 20), '#cfdde7', { p: [.05, .34, .05], r: [-.35, 0, 0], s: [1.1, .85, 1] }); lid.add(rbox(.2, .16, .07, .03, 3), '#b4c7d6', { p: [.05, .2, .02] });
    const L = lid.part(); L.position.set(0, 1.86, -.02);
    const fin = s => { const f = new Bag(); f.add(S, (x, y) => mix('#7b98b2', '#c9d8e3', ss(-.4, .1, y)), { p: [s * .2, -.16, 0], s: [.17, .3, .07], r: [0, 0, s * .7] }); return limb(f, s * .6, 1.0, .05); };
    const leg = s => { const f = new Bag(); f.add(cyl(.13, .14, .3, 12), '#8aa5bc', { p: [0, .2, 0] }); f.add(S, '#7391ab', { p: [0, .09, .07], s: [.17, .1, .23] }); return limb(f, s * .27, .06, 0); };
    return { eyes: b.eyes, body: [b.part(), L], lid: L, armL: fin(-1), armR: fin(1), legL: leg(-1), legR: leg(1), cy: 1.02 };
  },
  yam() {
    const b = new Bag(), prof = []; for (let i = 0; i <= 22; i++) { const t = i / 22, y = t * 1.95, r = Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), .62) * .66 * (1 - .3 * ss(.55, 1, t)); prof.push(new T.Vector2(Math.max(.001, r), y)); }
    const g = warp(new T.LatheGeometry(prof, 30), v => { const k = 1 + .045 * Math.sin(v.y * 6 + v.x * 5) + .03 * Math.sin(v.z * 9 + v.y * 4); v.x *= k; v.z *= k; });
    b.add(g, (x, y, z) => mix(mix('#a63e42', '#c0504a', ss(0, 1.9, y)), '#e8894a', ss(.15, .62, z) * ss(.55, .95, y) * (1 - ss(1.25, 1.55, y))), { p: [0, .16, 0] });
    for (const [x, y, z] of [[.42, .7, .42], [-.4, .55, .42], [.2, .48, .56], [-.12, 1.8, .33]]) b.add(s1, '#8e3238', { p: [x, y, z], s: [.07, .022, .03], line: false });
    b.add(new T.TorusGeometry(.545, .1, 10, 32), '#35b3a4', { p: [0, 1.5, 0], r: [Math.PI / 2 + .06, 0, 0], s: [1, 1, 1.3] }); b.add(new T.TorusGeometry(.6, .062, 8, 32), '#f6fbf8', { p: [0, 1.5, 0], r: [Math.PI / 2 + .06, 0, 0], line: false });
    for (const s of [-1, 1]) { eye(b, s * .22, 1.14, .59, .1, .17, { ry: s * .32 }); bar(b, [s * .34, 1.38, .55], [s * .12, 1.3, .645], .026, '#4a1f22'); blush(b, s * .4, .97, .53, s * .6, '#f7a08f'); }
    b.add(tube([[-.08, -.02, 0], [0, .025, .02], [.08, -.02, 0]], .02, 8, 6), '#4a1f22', { p: [0, .93, .655], line: false });
    b.add(s1, '#bfe9f5', { p: [.52, 1.36, .38], s: [.045, .08, .04], line: false });
    const arm = s => { const f = new Bag(); f.add(S, '#d9713f', { p: [s * .12, -.1, .08], s: [.17, .15, .2] }); f.add(S, '#efa45c', { p: [s * .14, -.02, .3], s: [.17, .17, .16] }); for (let i = 0; i < 3; i++) f.add(s1, '#f3b06b', { p: [s * .14 + (i - 1) * .085, .04, .43], s: [.05, .075, .05], line: false }); return limb(f, s * .6, .98, .05); };
    const leg = s => { const f = new Bag(); f.add(cyl(.17, .16, .28, 12), '#b14846', { p: [0, .2, 0] }); f.add(S, '#b84d47', { p: [0, .1, .08], s: [.2, .12, .26] }); return limb(f, s * .27, .04, 0); };
    return { eyes: b.eyes, body: [b.part()], armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), cy: 1 };
  },
  trout() {
    const b = new Bag(); // upright fish, head tipped forward and up
    const body = horn([[0, .42, .02], [0, .85, -.1], [0, 1.3, -.1], [0, 1.68, .1], [0, 1.86, .42]], t => t < .02 ? .1 : .2 + .31 * Math.sin(Math.PI * Math.min(1, .12 + t * .72)) - .16 * ss(.72, 1, t), 28, 20);
    const skin = (x, y, z, nx, ny, nz) => { const back = -nz * .85 + ny * .3, m = mix('#f3f6f4', '#33877f', ss(-.55, .4, back)); if (Math.abs(back + .3) < .3) m.lerp(C('#f2a9a5'), .55 * (1 - Math.abs(back + .3) / .3)); const sp = Math.sin(x * 23 + 1) * Math.sin(y * 21) * Math.sin(z * 19 + 2); if (back > -.15 && sp > .35) m.lerp(C('#1f4f56'), .75); return m; };
    b.add(body, skin);
    b.add(S, (x, y, z, nx, ny, nz) => mix('#eef3f2', '#3b918a', ss(-.1, .55, ny * .9 - nz * .5)), { p: [0, 1.74, .26], s: [.35, .33, .4] });
    b.add(S, '#4fa39c', { p: [0, 1.93, .62], s: [.23, .1, .3], r: [-.55, 0, 0] }); b.add(S, '#cfe0dd', { p: [0, 1.62, .6], s: [.21, .09, .27], r: [.12, 0, 0] }); b.add(S, '#5b2530', { p: [0, 1.77, .6], s: [.185, .15, .2], line: false }); b.add(S, '#e98a8a', { p: [0, 1.7, .68], s: [.1, .04, .13], line: false });
    for (const s of [-1, 1]) { eye(b, s * .31, 1.93, .33, .185, .195, { white: 1, ry: s * .8, iris: '#15181f' }); blush(b, s * .33, 1.63, .42, s * .95, '#f4a19a'); }
    b.add(S2, '#dfe8e5', { p: [0, .58, .01], s: [.29, .24, .25], line: false }); for (const s of [-1, 1]) b.add(horn([[s * .1, .66, 0], [s * .2, .5, .02], [s * .24, .34, .04]], t => .15 - .05 * t, 10, 10), '#a5c9c5');
    const fin = (pts, o, c) => b.add(flat(pts, .03), c || ((x, y) => mix('#3f8784', '#9fd0c8', ss(.6, 1.9, y))), o);
    fin(s => { s.moveTo(0, 0); s.quadraticCurveTo(.42, .12, .4, .55); s.quadraticCurveTo(.2, .62, 0, .6); }, { p: [0, 1.15, -.48], r: [0, Math.PI / 2, 0] });
    const pec = s => { const f = new Bag(); f.add(S, '#7fb3b0', { p: [s * .2, -.05, .04], s: [.24, .13, .05], r: [0, -s * .4, -s * .45] }); return limb(f, s * .37, 1.12, .16); };
    const boot = s => { const f = new Bag(), y = '#fcc419'; f.add(cyl(.17, .17, .03, 16), '#8a5f0a', { p: [0, .455, 0], line: false }); f.add(cyl(.2, .17, .34, 16), y, { p: [0, .29, 0] }); f.add(new T.TorusGeometry(.195, .04, 8, 18), '#ffd84d', { p: [0, .46, 0], r: [Math.PI / 2, 0, 0] }); f.add(S, y, { p: [0, .14, .13], s: [.19, .15, .29] }); f.add(S, '#d9960f', { p: [0, .04, .1], s: [.2, .05, .31], line: false }); f.add(s1, '#fff3b8', { p: [s * .08, .2, .3], s: [.03, .03, .06], line: false }); return limb(f, s * .24, 0, .04); };
    return { eyes: b.eyes, body: [b.part()], armL: pec(-1), armR: pec(1), legL: boot(-1), legR: boot(1), cy: 1.1 };
  },
  pumpkin() {
    const b = new Bag(), rib = 9, g = warp(new T.SphereGeometry(1, 54, 18), v => { const a = Math.atan2(v.x, v.z), k = 1 - .11 * Math.pow(Math.abs(Math.cos(a * rib / 2 + Math.PI / 2)), 5) * 1, q = Math.sqrt(Math.max(0, 1 - v.y * v.y)); const d = 1 - .28 * Math.exp(-q * q * 14); v.x *= k * .92; v.z *= k * .86; v.y *= .8 * d; });
    b.add(g, (x, y, z) => { const a = Math.atan2(x, z), k = Math.pow(Math.abs(Math.cos(a * rib / 2 + Math.PI / 2)), 5); return mix(mix('#d9611c', '#ffa940', ss(-.7, .75, y)), '#b8480f', k * .75); });
    const fz = (x, y) => .86 * Math.sqrt(Math.max(.05, 1 - (x / .92) ** 2 - (y / .82) ** 2));
    for (const s of [-1, 1]) { const x = s * .27, y = .2, z = fz(x, y); b.eyes.push({ x, y, z: z + .02, w: .145, h: .215, ry: s * .3 }); b.add(S, '#8a3a10', { p: [x, y, z - .02], s: [.155, .23, .07], r: [-.15, s * .3, 0], line: false }); b.add(S, '#ffd24a', { p: [x + .012, y - .01, z + .015], s: [.115, .185, .06], r: [-.15, s * .3, 0], line: false }); b.add(s1, '#fffbe6', { p: [x + .03, y + .07, z + .07], s: [.05, .075, .02], line: false }); blush(b, s * .55, -.03, fz(s * .55, -.03) + .02, s * .7, '#ff9e80'); }
    const mouth = s => { s.moveTo(-.36, .1); s.lineTo(-.2, .06); s.lineTo(-.18, -.02); s.lineTo(-.07, -.02); s.lineTo(-.06, .05); s.lineTo(.1, .05); s.lineTo(.12, -.02); s.lineTo(.21, -.01); s.lineTo(.22, .07); s.lineTo(.36, .12); s.quadraticCurveTo(.28, -.3, 0, -.31); s.quadraticCurveTo(-.28, -.3, -.36, .1); };
    const bend = o => q => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - .24; p.setXYZ(i, x, y, fz(x, y) + p.getZ(i) * .4 + o); } };
    b.add(new T.ShapeGeometry((() => { const s = new T.Shape(); mouth(s); return s; })(), 12), '#7a2c10', { pre: bend(.03), line: false }); b.add(S, '#ff9c3a', { p: [0, -.43, fz(0, -.43) + .015], s: [.17, .07, .04], line: false });
    b.add(horn([[0, .55, 0], [.03, .78, -.02], [.14, .95, 0], [.34, 1.02, .06]], t => .15 - .09 * t + (t < .12 ? .07 : 0), 18, 9), (x, y) => mix('#3f7d33', '#7fb851', ss(.6, 1, y)));
    b.add(tube([[.3, 1.0, .06], [.5, 1.0, .1], [.56, .86, .14], [.44, .82, .16], [.42, .92, .16]], .022, 20, 6), '#5d9c40');
    const B = b.part(), ball = grp(); ball.add(B); ball.position.y = .92;
    const arm = s => { const f = new Bag(); f.add(S, '#ee7d28', { p: [s * .16, -.03, .05], s: [.24, .13, .14], r: [0, 0, s * -.35] }); f.add(S, '#f58c35', { p: [s * .36, -.1, .08], s: [.15, .15, .15] }); return limb(f, s * .8, .9, .06); };
    const leg = s => { const f = new Bag(); f.add(S, '#dd6d20', { p: [0, .16, .04], s: [.19, .18, .25] }); return limb(f, s * .34, 0, 0); };
    return { eyes: b.eyes, body: [ball], roll: ball, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), cy: .92 };
  },
  butterfly() {
    const b = new Bag(), li = '#c9a0ea', dk = '#9a6cc9';
    b.add(S2, (x, y) => mix(dk, '#d9b6f3', ss(1.2, 1.9, y)), { p: [0, 1.55, .05], s: [.44, .42, .4] });
    for (const s of [-1, 1]) { eye(b, s * .165, 1.55, .425, .085, .15, { ry: s * .3, c: '#2a2150', c2: '#8f6fd0' }); bar(b, [s * .29, 1.75, .37], [s * .09, 1.66, .455], .024, '#4a2a5a'); blush(b, s * .31, 1.41, .36, s * .7, '#f79ac0'); b.add(horn([[s * .14, 1.9, .05], [s * .2, 2.15, .08], [s * .34, 2.28, .16]], t => .035 + (t > .75 ? .045 * Math.sin((t - .75) * 4 * Math.PI) : 0), 16, 8), dk); }
    b.add(tube([[-.07, -.02, 0], [0, .02, .02], [.07, -.02, 0]], .016, 8, 6), '#4a2a5a', { p: [0, 1.36, .44], line: false });
    // buff chest, then a tapering caterpillar tail
    b.add(S, li, { p: [0, 1.06, .02], s: [.36, .25, .27] }); for (const s of [-1, 1]) b.add(S, '#d3aef0', { p: [s * .14, 1.09, .2], s: [.155, .12, .1], line: false });
    b.add(S, '#bd92e2', { p: [0, .82, .02], s: [.27, .19, .23] }); b.add(S, li, { p: [0, .6, -.02], s: [.235, .17, .21] }); b.add(S, '#b487dc', { p: [0, .42, -.09], s: [.18, .14, .17] }); b.add(S, dk, { p: [0, .3, -.2], s: [.1, .09, .13] });
    const arm = s => { const f = new Bag(); f.add(S, '#cfa8ee', { p: [s * .1, 0, .03], s: [.21, .19, .19] }); f.add(S, li, { p: [s * .22, -.04, .18], s: [.14, .13, .17] }); f.add(cyl(.12, .13, .1, 14), '#b51f22', { p: [s * .2, -.02, .3], r: [Math.PI / 2, 0, 0] }); f.add(S2, (x, y) => mix('#c3201f', '#f2453a', ss(-.2, .2, y)), { p: [s * .19, .04, .47], s: [.21, .21, .2] }); f.add(S, '#d92c28', { p: [s * .02, .06, .5], s: [.08, .11, .1] }); f.add(s1, '#ffb3a8', { p: [s * .25, .17, .56], s: [.05, .035, .04], line: false }); return limb(f, s * .33, 1.1, .05); };
    const wing = s => { const f = new Bag(), up = k => q => { q.moveTo(0, 0); q.bezierCurveTo(.12 * k, .55 * k, .5 * k, .92 * k, .82 * k, .78 * k); q.bezierCurveTo(1.08 * k, .62 * k, .8 * k, .1 * k, 0, -.06 * k); }, dn = k => q => { q.moveTo(0, 0); q.bezierCurveTo(.5 * k, .06 * k, .82 * k, -.12 * k, .72 * k, -.42 * k); q.bezierCurveTo(.66 * k, -.62 * k, .6 * k, -.66 * k, .52 * k, -.8 * k); q.bezierCurveTo(.42 * k, -.6 * k, .1 * k, -.5 * k, 0, 0); };
      for (const [fn, a] of [[up, 1], [dn, 1]]) { f.add(flat(fn(1.05), .03), '#f79cc4'); f.add(flat(fn(.8), .055), '#9adcf0', { p: [.09, fn === up ? .06 : -.04, 0], line: false }); f.add(flat(fn(.5), .08), '#ffe48a', { p: [.13, fn === up ? .08 : -.06, 0], line: false }); }
      for (const [x, y] of [[.78, .66], [.68, .74], [.86, .52]]) f.add(s1, '#fff6fb', { p: [x, y, 0], s: [.05, .05, .05], line: false });
      const w = f.part(); w.scale.x = s; const h = grp(); h.add(w); h.position.set(s * .12, 1.12, -.16); return h; };
    return { eyes: b.eyes, body: [b.part()], armL: arm(-1), armR: arm(1), wingL: wing(-1), wingR: wing(1), legL: grp(), legR: grp(), hover: .22, cy: 1.1 };
  },
  banana() {
    const b = new Bag(), cv = [[.02, .42, .06], [-.08, .8, -.04], [-.07, 1.3, -.08], [.02, 1.75, -.02], [.1, 2.02, .05]];
    b.add(horn(cv, t => .13 + .29 * Math.pow(Math.sin(Math.PI * (.08 + t * .9)), .75), 30, 7 * 2), (x, y, z) => { const top = mix('#fdf0b8', '#ffd83a', ss(1.5, 1.95, y)), low = mix('#e8b91c', '#ffd53a', ss(.4, .9, y)); return y > 1.0 ? top : low; });
    b.add(horn([[.09, 1.95, .04], [.12, 2.16, .06], [.09, 2.3, .06]], t => .175 - .085 * Math.sqrt(t), 10, 8), (x, y) => mix('#e3cf3a', '#8a5a2b', ss(2.02, 2.24, y))); b.add(cyl(.1, .09, .05, 7), '#6b4323', { p: [.09, 2.31, .06] });
    b.add(cyl(.07, .1, .1, 8), '#6b4a22', { p: [.02, .36, .08] });
    for (let i = 0; i < 4; i++) { // peel hanging like a trench coat
      const a = i * tau / 4 + .75, x = Math.sin(a), z = Math.cos(a);
      const g = horn([[x * .3, 1.0, z * .3], [x * .52, 1.02, z * .52], [x * .72, .8, z * .7], [x * .82, .46, z * .8]], t => .19 * Math.sin(Math.PI * (.22 + t * .74)), 14, 8);
      const n = new T.Vector3(x, .5, z).normalize(); const p = g.attributes.position, c = new T.CatmullRomCurve3([[x * .3, 1.0, z * .3], [x * .52, 1.02, z * .52], [x * .72, .8, z * .7], [x * .82, .46, z * .8]].map(q => new T.Vector3(...q))), v = new T.Vector3(), w = new T.Vector3();
      for (let k = 0; k < p.count; k++) { c.getPointAt(Math.floor(k / 9) / 14, w); v.fromBufferAttribute(p, k).sub(w); v.addScaledVector(n, -.72 * v.dot(n)); p.setXYZ(k, v.x + w.x, v.y + w.y, v.z + w.z); } g.computeVertexNormals();
      b.add(g, (px, py, pz, nx, ny, nz) => nx * x + nz * z + ny * .7 > 0 ? '#fdf0bd' : '#f5c722');
    }
    for (const [x, y, z] of [[.24, 1.5, .24], [-.3, 1.22, .22]]) b.add(s1, '#b98a35', { p: [x, y, z], s: [.05, .025, .03], line: false });
    for (const s of [-1, 1]) { b.add(rbox(.36, .27, .1, .06, 4), '#2aa7a4', { p: [s * .2, 1.6, .37], r: [0, s * .18, 0] }); b.add(rbox(.27, .18, .06, .05, 4), (x, y) => mix('#1e2c44', '#5b7ea0', ss(1.54, 1.72, y)), { p: [s * .2, 1.6, .41], r: [0, s * .18, 0], line: false }); bar(b, [s * .37, 1.64, .33], [s * .38, 1.66, -.02], .03, '#1f8c8a', true); bar(b, [s * .14, 1.55, .455], [s * .2, 1.67, .455], .011, '#dff0fa'); }
    bar(b, [-.05, 1.63, .4], [.05, 1.63, .4], .03, '#2aa7a4', true); smile(b, .03, 1.34, .335, .1, .04, '#6b4323', .017);
    bar(b, [-.17, 1.17, .29], [.13, 1.17, .3], .012, '#dcbf6a'); bar(b, [-.03, 1.17, .315], [-.03, 1.04, .33], .012, '#dcbf6a'); // pecs
    const arm = s => { const f = new Bag(), y = '#ffd43a'; f.add(S, y, { p: [s * .16, -.02, .03], s: [.19, .12, .13] }); f.add(S, '#ffdf66', { p: [s * .2, .07, .04], s: [.12, .09, .1], line: false }); bar(f, [s * .32, -.02, .06], [s * .34, .22, .12], .075, y, true); f.add(S, '#ffd84a', { p: [s * .34, .32, .14], s: [.125, .12, .12] }); return limb(f, s * .32, 1.2, 0); };
    const leg = s => { const f = new Bag(); f.add(cyl(.07, .075, .5, 10), '#f0c22a', { p: [0, .42, 0] }); f.add(S, '#e23b36', { p: [0, .13, .07], s: [.16, .13, .25] }); f.add(S, '#ffffff', { p: [0, .05, .08], s: [.175, .055, .27] }); f.add(S, '#ffffff', { p: [0, .1, .25], s: [.12, .08, .09], line: false }); for (const z of [.1, .17]) bar(f, [-.06, .24 - z * .2, z], [.06, .24 - z * .2, z], .014, '#ffffff'); return limb(f, s * .19, 0, .02); };
    return { eyes: b.eyes, body: [b.part()], armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), cy: 1.15 };
  },
  turnip() {
    const b = new Bag(), g = warp(new T.SphereGeometry(1, 40, 26), v => { const y = v.y; v.x *= .8; v.z *= .76; v.y = y * .74 + (y < -.75 ? (y + .75) * .5 : 0); });
    b.add(g, (x, y, z) => { const e = y + .07 * Math.sin(Math.atan2(x, z) * 7) + .03 * Math.sin(Math.atan2(x, z) * 17); return mix(mix('#e9dcc2', '#fbf4e2', ss(.2, .85, y)), mix('#c77fd6', '#8b46ab', ss(1.05, 1.6, y)), ss(.93, 1.2, e)); }, { p: [0, .95, 0] });
    b.add(horn([[0, .3, 0], [.02, .12, -.04], [.08, -.02, -.1]], t => .13 * (1 - t) + .01, 8, 8), '#e6d6b8');
    const fz = (x, y) => .76 * Math.sqrt(Math.max(.05, 1 - (x / .8) ** 2 - ((y - .95) / .74) ** 2));
    for (const s of [-1, 1]) {
      const x = s * .25, y = 1.05, z = fz(x, y); eye(b, x, y, z, .15, .13, { white: 1, ry: s * .32, lx: -s * .01, ly: -.01, iris: '#352a4a' });
      b.add(S, '#b97fcf', { p: [x, y + .085, z + .02], s: [.165, .075, .1], r: [.15, s * .32, -s * .06], line: true }); // heavy lids
      for (let i = 0; i < 4; i++) b.add(S, i % 2 ? '#5fae45' : '#4a9638', { p: [s * (.1 + i * .1), 1.225 + i * .035, fz(s * (.1 + i * .1), 1.25) + .045], s: [.1, .075, .06], r: [0, 0, s * (.35 + (i % 2) * .5)], line: i === 0 || i === 3 }); // leafy brow
      blush(b, s * .47, .86, fz(s * .47, .86) + .01, s * .7, '#f4a3a8');
    }
    b.add(tube([[-.08, -.035, 0], [0, .025, .02], [.08, -.035, 0]], .02, 8, 6), '#5a3a4a', { p: [0, .83, .765], line: false });
    const leaf = new Bag(); for (let i = 0; i < 6; i++) { const a = i * tau / 6 + .3, tilt = i % 2 ? .75 : .42, H = i % 2 ? .62 : .8; const one = [[0, .42, .13, .16], [.1, .6, .14, .13], [-.1, .62, .14, .13], [0, .8, .17, .15]];
      for (const [x, y, w, h] of one) { const p = new T.Vector3(x, y * H * 1.25, 0).applyEuler(new T.Euler(tilt, 0, 0)).applyAxisAngle(new T.Vector3(0, 1, 0), a); leaf.add(S, (px, py) => mix('#3f8f3a', '#8ccc5a', ss(0, .9, py)), { p: [p.x, p.y, p.z], pre: q => { q.applyMatrix4(new T.Matrix4().makeScale(w, h * 1.15, .05)); q.applyMatrix4(new T.Matrix4().makeRotationX(tilt)); q.applyMatrix4(new T.Matrix4().makeRotationY(a)); q.computeVertexNormals(); } }); }
      const t = new T.Vector3(0, .8 * H, .02).applyEuler(new T.Euler(tilt, 0, 0)).applyAxisAngle(new T.Vector3(0, 1, 0), a); bar(leaf, [0, 0, 0], [t.x, t.y, t.z], .022, '#cfe6a0'); }
    const Lf = leaf.part(); Lf.position.set(0, 1.6, 0); Lf.scale.setScalar(1.2);
    const arm = s => { const f = new Bag(); f.add(horn([[s * .1, .06, -.12], [-s * .03, -.14, .16], [-s * .36, -.12 + (s > 0 ? .06 : 0), s > 0 ? .37 : .29], [-s * .72, .02, .17]], t => .1 - .015 * t, 14, 8), '#f3e8d0'); return limb(f, s * .56, .7, .5); };
    const leg = s => { const f = new Bag(); f.add(cyl(.15, .11, .26, 10), '#eadcc0', { p: [0, .17, 0] }); f.add(S, '#e2d2b2', { p: [0, .07, .05], s: [.14, .08, .18] }); return limb(f, s * .3, .06, 0); };
    return { eyes: b.eyes, body: [b.part(), Lf], leaf: Lf, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), cy: .95, crossed: 1 };
  }
};
/* what makes faces alive: eyelids for blinking and wincing, and a mouth that opens. Tiny meshes, drawn only while they show. */
const LID = { tinny: '#b9cddd', yam: '#d87a45', trout: '#5fa9a2', pumpkin: '#e8812c', butterfly: '#c49be6', turnip: '#b97fcf' }, MOUTH = { tinny: [0, 1.225, .505, .07, .06], yam: [0, .93, .66, .13, .12], butterfly: [0, 1.36, .445, .1, .095], banana: [.03, 1.35, .335, .1, .085], turnip: [0, .83, .765, .12, .1] };
function faces(id, eyes) { const r = {}; if (eyes && eyes.length && LID[id]) { const b = new Bag(); for (const e of eyes) { b.add(S, LID[id], { p: [e.x, e.y, e.z + .035], s: [e.w * 1.1, e.h * 1.08, .11], r: [0, e.ry, 0] }); b.add(tube([[-e.w, 0, .1], [0, -e.h * .28, .125], [e.w, 0, .1]], .016, 6, 5), '#4a2a2a', { p: [e.x, e.y, e.z + .035], r: [0, e.ry, 0] }); } r.lids = new T.Mesh(b.build(), toon); } const m = MOUTH[id]; if (m) { const b = new Bag(); b.add(S, '#5b2028', { p: [m[0], m[1], m[2]], s: [m[3], m[4], .05] }); b.add(s1, '#f08a8a', { p: [m[0], m[1] - m[4] * .45, m[2] + .025], s: [m[3] * .6, m[4] * .42, .035] }); r.mouth = new T.Mesh(b.build(), toon); } return r; }
/* wearable things. slot: head, neck or eyes; every character says where those are */
const WEAR = { tinny: { head: [2.1, -.02, 1.05], neck: [.4, .12, 1.12, .72], eyes: [1.38, .56, .86] }, yam: { head: [1.87, 0, 1], neck: [.62, .0, 1.08, 1.1], eyes: [1.14, .72, .9] }, trout: { head: [2.02, .2, .95], neck: [1.36, -.02, .82, .84], eyes: [1.93, .72, 1.15] }, pumpkin: { head: [1.52, 0, 1.15], neck: [.36, 0, 1.25, 1.15], eyes: [1.12, .92, 1.1] }, butterfly: { head: [1.9, .04, .95], neck: [1.17, .03, .66, .64], eyes: [1.55, .52, .72] }, banana: { head: [2.1, .05, .8], neck: [1.02, 0, .74, .76], eyes: [1.62, .5, .84] }, turnip: { head: [1.62, .02, 1.15], neck: [.44, .02, 1.05, 1.0], eyes: [1.05, .86, 1] } };
const ACC = [
  { n: 'Aucun', at: 0 }, { n: 'Écharpe', slot: 'neck', at: 20 }, { n: 'Bonnet de Noël', slot: 'head', at: 60 }, { n: 'Lunettes étoiles', slot: 'eyes', at: 120 }, { n: 'Bois de renne', slot: 'head', at: 200 }, { n: 'Nœud papillon', slot: 'neck', at: 300 }, { n: 'Cache-oreilles', slot: 'head', at: 420 }, { n: 'Chapeau de lutin', slot: 'head', at: 560 }, { n: 'Haut-de-forme', slot: 'head', at: 720 }, { n: 'Couronne', slot: 'head', at: 900 }
], accProto = {};
function accGeo(i) {
  const b = new Bag(); if (i === 1) { b.add(new T.TorusGeometry(.5, .13, 8, 24).rotateX(Math.PI / 2), (x, y, z) => Math.sin(Math.atan2(x, z) * 9) > .1 ? '#fffaf2' : '#d92f3c'); b.add(rbox(.22, .55, .1, .05, 3), (x, y) => y < -.42 || (y > -.22 && y < -.1) ? '#fffaf2' : '#d92f3c', { p: [.2, -.28, .53], r: [.1, 0, .12] }); }
  if (i === 2) { b.add(horn([[0, 0, 0], [0, .3, 0], [.1, .55, -.02], [.36, .62, -.06]], t => .36 * (1 - t) + .05, 16, 12), '#d92f3c'); b.add(new T.TorusGeometry(.34, .1, 8, 20).rotateX(Math.PI / 2), '#ffffff', { p: [0, .02, 0] }); b.add(S, '#ffffff', { p: [.42, .6, -.07], s: .13 }); }
  if (i === 3) { for (const s of [-1, 1]) { const q = new T.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * tau + Math.PI / 2, r = k % 2 ? .13 : .27; q[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } b.add(new T.ExtrudeGeometry(q, { depth: .05, bevelEnabled: true, bevelSize: .025, bevelThickness: .02, bevelSegments: 1 }), '#ffc93c', { p: [s * .27, 0, 0] }); b.add(s1, '#ff5f8f', { p: [s * .27, 0, .08], s: [.13, .13, .02], line: false }); bar(b, [s * .5, .05, 0], [s * .54, .07, -.45], .025, '#c98a12'); } bar(b, [-.08, 0, .02], [.08, 0, .02], .028, '#c98a12'); }
  if (i === 4) { for (const s of [-1, 1]) { b.add(horn([[s * .2, 0, 0], [s * .34, .3, 0], [s * .3, .62, .02]], t => .075 - .035 * t, 10, 7), '#9a5f34'); b.add(horn([[s * .32, .24, 0], [s * .52, .36, .02], [s * .56, .54, .03]], t => .06 - .03 * t, 8, 7), '#9a5f34'); b.add(S, '#c98a5a', { p: [s * .42, .02, 0], s: [.17, .08, .05], r: [0, 0, s * -.3] }); } b.add(new T.TorusGeometry(.32, .045, 6, 18, Math.PI), '#d92f3c', { p: [0, -.22, 0] }); }
  if (i === 5) { for (const s of [-1, 1]) b.add(new T.ConeGeometry(.17, .3, 12).rotateZ(s * Math.PI / 2), '#7a3bc8', { p: [s * .17, 0, .54], s: [1, 1, .5] }); b.add(S, '#ffd34d', { p: [0, 0, .57], s: .075 }); }
  if (i === 6) { b.add(new T.TorusGeometry(.42, .045, 6, 22, Math.PI), '#3f9fd8', { p: [0, -.3, 0] }); for (const s of [-1, 1]) b.add(S, '#fffaf2', { p: [s * .45, -.32, 0], s: [.13, .2, .2] }); }
  if (i === 7) { b.add(horn([[0, 0, 0], [0, .35, 0], [-.06, .7, 0], [-.3, .84, .02]], t => .35 * (1 - t) + .035, 16, 12), '#1f8a5b'); for (let k = 0; k < 8; k++) { const a = k / 8 * tau; b.add(new T.ConeGeometry(.1, .2, 6), '#d92f3c', { p: [Math.sin(a) * .36, .0, Math.cos(a) * .36], r: [Math.cos(a) * 2.2, 0, -Math.sin(a) * 2.2] }); } b.add(S, '#ffd34d', { p: [-.34, .82, .02], s: .09 }); }
  if (i === 8) { b.add(cyl(.52, .52, .06, 24), '#2b2433'); b.add(cyl(.33, .31, .56, 22), '#2b2433', { p: [0, .3, 0] }); b.add(cyl(.335, .325, .12, 22), '#d92f3c', { p: [0, .1, 0] }); b.add(S, '#2f9a62', { p: [.2, .13, .28], s: [.12, .05, .04], r: [0, .5, .4] }); b.add(s1, '#ffd34d', { p: [.1, .12, .33], s: .045 }); }
  if (i === 9) { b.add(cyl(.34, .3, .2, 20), '#ffc93c', { p: [0, .08, 0] }); for (let k = 0; k < 6; k++) { const a = k / 6 * tau; b.add(new T.ConeGeometry(.085, .26, 6), '#ffc93c', { p: [Math.sin(a) * .29, .28, Math.cos(a) * .29] }); b.add(s1, ['#e2343f', '#3f9fd8', '#4aa872'][k % 3], { p: [Math.sin(a) * .33, .08, Math.cos(a) * .33], s: .055, line: false }); } }
  return b;
}
function wear(m, i) { if (m.acc) { m.acc.removeFromParent(); m.acc = null; } const A = ACC[i]; if (!A || !A.slot) return; if (!accProto[i]) accProto[i] = accGeo(i).part(); const o = accProto[i].clone(), w = WEAR[m.id][A.slot]; o.position.set(0, w[0], A.slot === 'neck' ? w[1] : w[1]); if (A.slot === 'neck') o.scale.set(w[2], 1, w[3]); else o.scale.setScalar(w[2]); const ear = i === 6 && { tinny: [1.95, 1.55], pumpkin: [1.8, 2.2], turnip: [1.78, 1.95], yam: [2.02, 1.25] }[m.id]; if (ear) { o.position.y = ear[0]; o.scale.setScalar(ear[1]); } if (i === 5 && m.id === 'turnip') o.position.z += .34; m.torso.add(o); m.acc = o; m.accHead = A.slot === 'head'; }
const accIcon = i => accGeo(i).part();
const IDS = ['tinny', 'yam', 'trout', 'pumpkin', 'butterfly', 'banana', 'turnip'], protos = {};
function create(ci) {
  const id = IDS[ci]; if (!protos[id]) protos[id] = make[id]();
  const src = protos[id], cl = o => { const c = o.clone(); return c; };
  const m = { id, ci, cy: src.cy, hover: src.hover || 0, crossed: src.crossed, root: new T.Group(), rig: new T.Group(), torso: new T.Group(), t: Math.random() * 9, roll: 0, atk: 9, sup: 9, hurt: 9, sq: 0 };
  src.body.forEach(o => { const c = cl(o); m.torso.add(c); if (o === src.lid) m.lid = c; if (o === src.roll) m.ball = c; if (o === src.leaf) m.leaf = c; });
  for (const k of ['armL', 'armR', 'legL', 'legR', 'wingL', 'wingR']) if (src[k]) { m[k] = cl(src[k]); m[k].userData.y = m[k].position.y; m[k].userData.z = m[k].position.z; m[k].userData.x = m[k].position.x; (k[0] === 'l' ? m.rig : m.torso).add(m[k]); }
  if (!src.face) src.face = faces(id, src.eyes); const on = m.ball || m.torso; for (const k of ['lids', 'mouth']) if (src.face[k]) { m[k] = src.face[k].clone(); m[k].visible = false; on.add(m[k]); } m.blink = 1 + Math.random() * 3;
  m.rig.add(m.torso); m.root.add(m.rig); return m;
}
/* st: {v speed, hold, stun, air, cheer, dash, cold}. Every cycle keeps its own running phase and every pose is eased in,
   so a change of speed or state never makes a character jump to another pose. */
const ease = (m, k, on, dt, r) => (m[k] = (m[k] || 0) + ((on ? 1 : 0) - (m[k] || 0)) * (1 - Math.exp(-(r || 14) * dt)));
function animate(m, dt, st) {
  if (m.stop > 0) { m.stop -= dt; dt *= .06; } // a short freeze when a hit lands
  m.sv = m.sv == null ? 0 : m.sv; m.sv += ((st.v || 0) - m.sv) * (1 - Math.exp(-11 * dt));
  const v = Math.min(9, m.sv), run = Math.min(1, v / 4) * (1 - (m.kd || 0)), gait = m.id === 'trout' ? 9 + v * .55 : 8 + v * .75;
  m.t += dt; m.w = (m.w == null ? m.t : m.w) + dt * gait; m.wf = (m.wf || 0) + dt * (9 + run * 9); m.atk += dt; m.sup += dt; m.hurt += dt;
  const w = m.w, s = Math.sin(w), A = m.atk > 0 && m.atk < .3 ? Math.sin(m.atk / .3 * Math.PI) : 0, H = m.hurt < .25 ? Math.sin(m.hurt / .25 * Math.PI) : 0, idle = Math.sin(m.t * 2.6);
  const kd = ease(m, 'kd', st.dash, dt, 20), ks = ease(m, 'ks', st.stun, dt), ka = ease(m, 'ka', st.air, dt, 10), kc = ease(m, 'kc', st.cheer, dt, 8), kh = ease(m, 'kh', st.hold, dt), kw = ease(m, 'kw', st.wind, dt, 30);
  const { rig, torso, armL, armR, legL, legR } = m, fish = m.id === 'trout'; let y = 0, rx = run * .1, ry = 0, rz = 0, sy = 1 + idle * .018 * (1 - run);
  const lift = fish ? .15 : .2, stride = fish || m.id === 'banana' ? .14 : .24;
  const step = (l, k) => { if (!l) return; l.position.y = l.userData.y + Math.max(0, Math.sin(w + k)) * lift * run; l.position.z = l.userData.z + Math.cos(w + k) * stride * run; l.rotation.x = -Math.sin(w + k) * (fish ? .3 : .5) * run; };
  step(legL, 0); step(legR, Math.PI); y += Math.abs(s) * .09 * run; rz = s * .07 * run;
  if (m.id === 'tinny') { rz = s * .15 * run; if (m.lid) { const o = m.sup < .7 ? Math.sin(m.sup / .7 * Math.PI) : 0; m.lid.rotation.x = -.05 + idle * .03 - o * 1.3 - H * .3; m.lid.position.y = 1.86 + o * .15; } }
  if (fish) { rz = -s * (.05 + .17 * run) + idle * .02; y = Math.abs(s) * .1 * run; rx = .02 + Math.sin(w * 2) * .05 * run; } // flops from boot to boot, leaning over the one on the ground
  if (m.id === 'pumpkin') { const tuck = st.still ? 0 : run; if (run > .12 && !st.still) m.roll += dt * v * 1.15; else { const r = m.roll % tau; m.roll = r > Math.PI ? r + (tau - r) * Math.min(1, dt * 10) : r * (1 - Math.min(1, dt * 10)); if (tau - m.roll < .02) m.roll = 0; } m.ball.rotation.x = m.roll; rx = 0; rz = 0; for (const l of [legL, legR, armL, armR]) l.scale.setScalar(Math.max(.01, 1 - tuck * 1.2)); }
  if (m.wingL) { const f = Math.sin(m.wf) * .5; m.wingL.rotation.y = .45 + f; m.wingR.rotation.y = -.45 - f; y = m.hover + Math.sin(m.t * 3.2) * .07; rx = run * .28; }
  if (m.leaf) { m.leaf.rotation.z = Math.sin(m.t * 3) * .05 + s * .1 * run; m.leaf.rotation.x = -run * .22; }
  const swing = m.crossed ? 0 : fish ? .55 : 1;
  if (armL) { armL.rotation.set(-s * .7 * run * swing, 0, swing * (idle * .05)); armR.rotation.set(s * .7 * run * swing, 0, -swing * (idle * .05)); armL.position.z = armL.userData.z; armR.position.z = armR.userData.z; }
  if (kc > .01) { y += Math.abs(Math.sin(m.t * 7)) * .35 * kc; if (armL && !m.crossed) { armL.rotation.z += (-1.1 + Math.sin(m.t * 14) * .3) * kc * swing; armR.rotation.z += (1.1 - Math.sin(m.t * 14) * .3) * kc * swing; } }
  if (armR && kh > .01 && !m.crossed) armR.rotation.x += (-.5 + Math.sin(m.t * 14) * .4) * kh * swing;
  rz += Math.sin(m.t * 12) * .25 * ka + Math.sin(m.t * 16) * .14 * ks; rx += -.15 * ks;
  if (kw > .01) { rx -= .3 * kw; sy *= 1 - .1 * kw; if (fish) ry = -.7 * kw; if (armR && !m.crossed) { armR.position.z -= .22 * kw; armL.position.z -= .12 * kw; armR.rotation.x += .7 * kw; } } // wind-up
  if (st.roll) { rx += .55; y += .12; }
  if (A) {
    if (fish) { ry = Math.sin(m.atk / .3 * tau) * .95; rx += A * .12; } // tail whip: twists on the spot
    else { rx += A * .3; if (armR && !m.crossed) { armR.position.z += A * .22; armL.position.z += A * .11; armR.rotation.x -= A * .5; } if (m.id === 'turnip') y += A * .2; }
    sy *= 1 - A * .08;
  }
  sy *= 1 - H * .18; rx = rx * (1 - kd) + 1.3 * kd; const k = 1 / Math.sqrt(sy); torso.scale.set(k, sy, k);
  m.blink -= dt; if (m.blink < 0) m.blink = 1.6 + Math.random() * 3.6; const shut = m.blink < .13 || m.hurt < .28 || (st.stun && !st.happy) || st.ko || (kc > .5 && Math.sin(m.t * 7) > .2); if (m.lids) m.lids.visible = !!shut; if (m.mouth) m.mouth.visible = m.hurt < .3 || m.atk < .28 || m.sup < .7 || kc > .3 || !!st.ko || !!st.talk;
  if (kc > .01) { const D = m.dance | 0, t = m.t, arms = (l, r) => { if (armL && !m.crossed) { armL.rotation.z += l * kc * swing; armR.rotation.z += r * kc * swing; } }; // victory dances
    if (D === 1) { rz += Math.sin(t * 6) * .42 * kc; y += Math.abs(Math.cos(t * 6)) * .22 * kc; arms(Math.sin(t * 6) * .8, Math.sin(t * 6) * .8); } // sway
    else if (D === 2) { ry += t * 9 % tau * Math.min(1, kc * 1.2); rx += .22 * kc; y += (.2 + Math.sin(t * 5) * .16) * kc; } // spinning top
    else if (D === 3) { const q = Math.floor(t * 4) % 4; ry += [-.7, 0, .7, 0][q] * kc; rz += [.16, -.16, -.16, .16][q] * kc; arms([-.6, .8, .2, -.9][q], [.9, -.2, -.8, .6][q]); } // robot
    else if (D === 4) { const u = t * 1.1 % 1, q = u < .55 ? u / .55 : 0; rx += q * tau * kc; y += Math.sin(Math.PI * q) * 1.5 * kc; } // somersaults
    else if (D === 5) { rx += Math.sin(t * 8) * .5 * kc; sy *= 1 + Math.sin(t * 8) * .16 * kc; ry += Math.sin(t * 2) * .8 * kc; arms(-Math.abs(Math.sin(t * 8)) * .9, Math.abs(Math.sin(t * 8)) * .9); } // headbang
    else { const q = t * .55 % 1; if (q > .62) ry += (q - .62) / .38 * tau * (m.ci % 2 ? 1 : -1) * kc; rz += Math.sin(t * 7) * .12 * kc; } } // victory dance: hops, then a twirl
  // big tilts turn around the middle of the body, not the feet
  rig.rotation.set(rx, ry, rz); rig.position.set(st.cold ? Math.sin(m.t * 60) * .03 : 0, y + kd * (m.cy * (1 - Math.cos(rx)) + .1), -kd * Math.sin(rx) * m.cy);
}
/* basketball + projectiles */
function basketball(r) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#ef7d2b'; x.fillRect(0, 0, 256, 128); x.fillStyle = 'rgba(160,60,10,.25)'; for (let i = 0; i < 900; i++) x.fillRect((i * 37.7) % 256, (i * 71.3) % 128, 1.4, 1.4);
  x.strokeStyle = '#4a2114'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 64); x.lineTo(256, 64); for (const u of [0, 64, 128, 192, 256]) { x.moveTo(u, 0); x.lineTo(u, 128); } x.stroke(); for (const u of [32, 160]) { x.beginPath(); x.ellipse(u, 64, 20, 42, 0, 0, 7); x.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const g = new T.Group(), m = new T.Mesh(new T.SphereGeometry(r, 24, 16), new T.MeshToonMaterial({ map: t, gradientMap: grad })); m.castShadow = true; g.add(m); g.add(new T.Mesh(new T.SphereGeometry(r + .02, 20, 14), new T.MeshBasicMaterial({ color: 0x4a2a22, side: T.BackSide }))); return g;
}
const propC = {}, prop = kind => (propC[kind] = propC[kind] || makeProp(kind)).clone(); // built once, then copied for every shot
function makeProp(kind) {
  const b = new Bag();
  if (kind === 'seed') b.add(S, '#ffe9b0', { s: [.11, .06, .19] });
  if (kind === 'mash') { b.add(S, '#f0883a', { s: [.3, .27, .3] }); b.add(s1, '#ffb061', { p: [.12, .16, .1], s: .13, line: false }); }
  if (kind === 'dirt') { b.add(new T.IcosahedronGeometry(.27, 1), '#7a5233'); b.add(S, '#69b34a', { p: [0, .24, 0], s: [.16, .06, .16] }); }
  if (kind === 'peel') { b.add(horn([[-.5, 0, -.18], [-.2, 0, .16], [.2, 0, .16], [.5, 0, -.18]], t => .16 * Math.sin(Math.PI * (.1 + .8 * t)), 14, 8), (x, y) => y > .02 ? '#fff2b8' : '#fbce2a', { s: [1, .5, 1] }); }
  if (kind === 'sardine') { b.add(S, (x, y) => mix('#eef4f7', '#6f91b0', ss(-.05, .14, y)), { p: [0, .16, 0], s: [.13, .15, .36] }); b.add(flat(s => { s.moveTo(0, 0); s.lineTo(.2, .17); s.lineTo(.14, 0); s.lineTo(.2, -.17); }, .02), '#7c9ab4', { p: [0, .16, -.3], r: [0, Math.PI / 2, 0] }); for (const s of [-1, 1]) { eye(b, s * .11, .21, .2, .055, .06, { white: 1, ry: s * 1.2 }); bar(b, [s * .14, .3, .12], [s * .1, .25, .3], .015, '#2c3b4c'); } b.add(s1, '#8d2f36', { p: [0, .12, .34], s: [.06, .04, .03], line: false }); }
  if (kind === 'trap') for (let i = 0; i < 4; i++) { const a = i * tau / 4 + .4, x = Math.sin(a), z = Math.cos(a); b.add(horn([[0, .22, 0], [x * .2, .2, z * .2], [x * .42, .06, z * .42], [x * .62, .05, z * .62]], t => .13 * Math.sin(Math.PI * (.3 + .66 * t)), 10, 7), '#ffd834'); }
  if (kind === 'cocoon') b.add(warp(S2, v => { const k = 1 + .05 * Math.sin(v.y * 22 + Math.atan2(v.x, v.z) * 2); v.x *= k; v.z *= k; }), (x, y) => mix('#e3d4f7', '#ffffff', ss(-1, 1, y) * .8 + .2 * Math.sin(y * 20)), { p: [0, 1.1, 0], s: [.85, 1.2, .85] });
  return b.part();
}
const DANCES = [{ n: 'Pirouette', at: 0 }, { n: 'Balancier', at: 45 }, { n: 'Toupie', at: 150 }, { n: 'Robot', at: 260 }, { n: 'Salto', at: 480 }, { n: 'Rockeur', at: 800 }];
const TRAILS = [{ n: 'Aucune', at: 0, c: [] }, { n: 'Neige', at: 90, c: ['#ffffff', '#cfe8ff'] }, { n: 'Étincelles', at: 180, c: ['#ffd94a', '#fff6c2'] }, { n: 'Bonbons', at: 360, c: ['#ff8fb0', '#ffffff', '#ff5f8a'] }, { n: 'Arc-en-ciel', at: 640, c: ['#ff5a5a', '#ffb02e', '#ffe45c', '#4fd18b', '#4aa8ff', '#b07cff'] }, { n: 'Feu d’artifice', at: 1000, c: ['#ff5ad1', '#5affe0', '#ffe45c'] }];
root.Models = { DANCES, TRAILS, ACC, wear, accIcon, create, animate, basketball, prop, Bag, C, mix, ss, S, s1, cyl, rbox, tube, horn, flat, bar, toon, glow, ink, grad, IDS };
})(window);
