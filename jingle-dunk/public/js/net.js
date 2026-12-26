/* Jingle Dunk: online rooms. One phone (the host) runs the match and shares snapshots through presence;
   the others share their stick and buttons the same way. If the host leaves, another phone carries on. */
(function (root) {
'use strict';
const Net = { room: null, tried: false, R: null, code: null, me: null, host: false, term: 0, hostPeer: null, lob: null, snap: null, my: {}, on: {}, lastSnapAt: 0, seen: {}, listed: true };
const ABC = 'ABCDEFGHJKLMNPRSTUVWXYZ', now = () => performance.now();
Net.clean = s => String(s == null ? '' : s).replace(/[^\p{L}\p{N} _.'!?-]/gu, '').trim().slice(0, 12);
Net.newCode = () => Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
Net.init = async () => { if (Net.started) return; Net.started = true; try { const src = root.JD_ONLINE || root.claude; Net.room = src && src.use ? await src.use('room') : null; } catch (e) { Net.room = null; } Net.tried = true; if (Net.room) Net.room.onPeers(() => Net.on.open && Net.on.open(Net.open()), () => { Net.room = null; Net.on.gone && Net.on.gone(); }); Net.on.ready && Net.on.ready(!!Net.room); };
Net.open = () => { if (!Net.room) return []; const o = {}; for (const p of Net.room.peers()) { const a = p.presence && p.presence.o; if (Array.isArray(a) && /^[A-Z]{4}$/.test(a[0]) && !p.sameTab) o[a[0]] = { code: a[0], mode: a[1] === 10 && a[2] >= 800 ? 30 : [5, 10, 20].includes(a[1]) ? a[1] : 3, night: a[1] === 20 ? Math.floor((a[2] | 0) / 100) % 4 & 3 : 0, party: a[2] >= 400 && a[2] < 800, n: Math.min(10, (a[2] | 0) % 100), host: Net.clean(a[3]), live: !!a[4] }; } return Object.values(o).slice(0, 8); };
Net.humans = () => Net.R ? Net.R.peers().filter(p => p.kind === 'viewer' && p.presence && p.presence.n) : [];
Net.presence = patch => { Object.assign(Net.my, patch); if (Net.R) Net.R.presence(patch).catch(() => {}); };
Net.join = async (code, create, prof) => {
  if (!Net.room) throw new Error('offline'); await Net.leave();
  const R = await Net.room.join('jd-' + code.toLowerCase()); Net.R = R; Net.code = code; Net.host = false; Net.term = 0; Net.lob = null; Net.snap = null; Net.hostPeer = null; Net.my = {}; Net.t0 = now(); Net.seen = {};
  Net.presence({ n: prof.n, c: prof.c, t: -1, j: Date.now(), i: null });
  R.onPeers(() => scan(), () => { if (Net.R === R) { Net.R = null; Net.on.gone && Net.on.gone(); } });
  R.onDeny = () => { if (Net.R === R && Net.host) { Net.host = false; Net.term = 0; Net.hostPeer = null; Net.presence({ h: null, s: null }); Net.on.demoted && Net.on.demoted(); } }; // the website's server allows one host per room
  if (create) { Net.become({ k: create.count, mp: create.place, ms: create.splace, mb: create.court, tr: create.trio ? 1 : 0, pa: create.party ? 1 : 0, rn: create.rounds, ev: null, pl: 0, nt: create.night, m: create.mode, d: create.level, p: 'lobby', g: 0, r: [] }, 1); return true; }
  const end = now() + 6000; while (now() < end) { if (Net.R !== R) throw new Error('left'); scan(); if (Net.lob) return true; await new Promise(r => setTimeout(r, 150)); }
  await Net.leave(); throw new Error('empty');
};
Net.leave = async () => { const R = Net.R; Net.R = null; Net.code = null; Net.host = false; Net.lob = null; Net.snap = null; if (Net.room) Net.room.presence({ o: null }).catch(() => {}); if (R) { try { await R.leave(); } catch (e) {} } };
Net.become = (lob, term) => { Net.host = true; Net.term = term; Net.lob = Object.assign({}, lob); Net.hostPeer = Net.me; Net.push(); };
Net.push = () => { if (!Net.host) return; Net.presence({ h: Object.assign({}, Net.lob, { v: Net.term }) }); const l = Net.lob, me = Net.my.n; Net.room.presence({ o: Net.listed ? [Net.code, l.m === 30 ? 10 : l.m, l.r.filter(x => x[0]).length + (l.m === 30 ? 800 : l.pa ? 400 : l.m === 20 ? 100 * (l.nt | 0) : 0), me, l.p !== 'lobby' ? 1 : 0] : null }).catch(() => {}); };
Net.sendSnap = s => { let str = JSON.stringify(s); const base = JSON.stringify(Net.my.h || {}).length + 260; while (str.length + base > 3900 && s.e.length) { s.e.shift(); str = JSON.stringify(s); } Net.presence({ s }); };
function okLob(h) { return h && (h.m === 3 || h.m === 5 || h.m === 10 || h.m === 20 || h.m === 30) && Array.isArray(h.r) && h.r.length <= 10 && ['lobby', 'play'].includes(h.p) && Number.isFinite(h.v); }
function scan() {
  const R = Net.R; if (!R) return; const ps = R.peers(), me = ps.find(p => p.sameTab); if (me) Net.me = me.peer;
  let best = null; for (const p of ps) { const h = p.presence && p.presence.h; if (p.kind !== 'viewer' || !okLob(h)) continue; if (p.sameTab && !Net.host) continue; if (!best || h.v > best.h.v || (h.v === best.h.v && p.peer < best.p.peer)) best = { p, h }; }
  if (Net.host) { if (best && !best.p.sameTab && (best.h.v > Net.term || (best.h.v === Net.term && best.p.peer < Net.me))) { Net.host = false; Net.presence({ h: null, s: null }); Net.room.presence({ o: null }).catch(() => {}); Net.on.demoted && Net.on.demoted(); } else { Net.hostPeer = Net.me; Net.on.peers && Net.on.peers(); return; } }
  if (best) { const nw = Net.hostPeer !== best.p.peer; if (nw) { Net.hostPeer = best.p.peer; Net.lastSnapAt = now(); }
    if (best.h.v >= Net.term) { Net.term = best.h.v; Net.lob = cleanLob(best.h); const s = best.p.presence.s; if (s && Array.isArray(s.P) && Array.isArray(s.b) && (!Net.snap || nw || s.t !== Net.snap.t)) { Net.snap = s; Net.lastSnapAt = now(); Net.on.snap && Net.on.snap(s, Net.lob); } }
    Net.quit = !!best.h.q; }
  else if (Net.lob) Net.quit = true;
  Net.on.lobby && Net.on.lobby(Net.lob);
}
const cleanLob = h => ({ m: h.m, d: [0, 1, 2].includes(h.d) ? h.d : 1, p: h.p, g: h.g | 0, k: Math.max(2, Math.min(8, h.k | 0 || 6)), r: h.r.map(x => Array.isArray(x) ? /* id, character, team, name, accessory */ [typeof x[0] === 'string' ? x[0].slice(0, 40) : '', Math.max(0, Math.min(6, x[1] | 0)), h.m >= 10 ? Math.max(0, Math.min(h.m === 30 ? 29 : 9, x[2] | 0)) : x[2] ? 1 : 0, Net.clean(x[3]), Math.max(0, Math.min(9, x[4] | 0)), Math.max(0, Math.min(5, x[5] | 0)), Math.max(0, Math.min(5, x[6] | 0))] : ['', 0, 0, 'Bot', 0, 0, 0]), mp: [0, 1, 2].includes(h.mp) ? h.mp : 0, pl: [0, 1, 2].includes(h.pl) ? h.pl : 0, ms: [0, 1, 2, 3].includes(h.ms) ? h.ms : 3, nt: [0, 1, 2, 3].includes(h.nt) ? h.nt : 0, mb: [0, 1, 2, 3].includes(h.mb) ? h.mb : 3, pa: h.pa ? 1 : 0, tr: h.tr ? 1 : 0, rn: h.rn === 3 ? 3 : 5, ev: cleanEv(h.ev) });
/* an evening: several rounds in a row, with a table of points */
const int = (x, a, b) => Math.max(a, Math.min(b, x | 0)), cleanEv = e => e && typeof e === 'object' && Array.isArray(e.T) && Array.isArray(e.o) ? { r: int(e.r, 0, 9), t: int(e.t, 1, 9), ph: ['vote', 'play', 'res', 'final'].includes(e.ph) ? e.ph : 'vote', u: (Array.isArray(e.u) ? e.u : []).slice(0, 9).map(x => int(x, 1, 23)), o: e.o.slice(0, 3).map(x => [[1, 10, 20, 21, 22, 23].includes(x && x[0]) ? x[0] : 1, int(x && x[1], 0, 2)]), T: e.T.slice(0, 14).map(x => [String(x[0]).slice(0, 44), Net.clean(x[1]), int(x[2], 0, 6), int(x[3], 0, 9), int(x[4], 0, 999), int(x[5], 0, 99), int(x[6], 0, 5)]) } : null;
/* called a few times a second by everyone who is not the host */
Net.watch = () => {
  if (!Net.R || Net.host || !Net.lob) return; if (Net.room && !Net.room.connected()) { Net.lastSnapAt = now(); return; }
  const live = Net.lob.p === 'play', stale = live && now() - Net.lastSnapAt > 4000; if (!Net.quit && !stale) { Net.qt = 0; return; }
  Net.qt = Net.qt || now(); const c = Net.humans().filter(p => p.peer !== Net.hostPeer).map(p => p.peer).sort(), k = c.indexOf(Net.me);
  if (k >= 0 && now() - Net.qt > 400 + k * 1500) { const l = Net.lob, s = Net.snap; Net.quit = false; Net.qt = 0; Net.become({ k: l.k, mp: l.mp, pl: l.pl, ms: l.ms, nt: l.nt, mb: l.mb, tr: l.tr, pa: l.pa, rn: l.rn, ev: l.ev, m: l.m, d: l.d, p: l.p, g: l.g, r: l.r }, Net.term + 1); Net.on.promoted && Net.on.promoted(l, s); }
};
/* host: who plays where. Keeps people on the team they picked when there is space. */
Net.assign = (prev, size, late) => {
  const H = Net.humans().sort((a, b) => (a.presence.j || 0) - (b.presence.j || 0) || (a.peer < b.peer ? -1 : 1)), T = [[], []], wait = [];
  if (!late && size >= 10) return H.slice(0, size === 20 ? Net.lob.k || 6 : 10).map((p, i) => Net.row(p, i));
  if (!late) { for (const p of H) { const was = prev.find(x => x[0] === p.peer), t = p.presence.t === 0 || p.presence.t === 1 ? p.presence.t : was ? was[2] : -1; if (t >= 0 && T[t].length < size) T[t].push(p); else wait.push(p); } for (const p of wait) { const t = T[0].length <= T[1].length ? 0 : 1; if (T[t].length < size) T[t].push(p); } return T.flatMap((a, t) => a.map(p => Net.row(p, t))); }
  return H;
};
const pos = c => Math.max(0, c | 0), ci = c => pos(c) % 7, acc = c => Math.floor(pos(c) / 7) % 10; Net.ci = ci; Net.acc = acc; Net.extra = c => [Math.min(5, Math.floor(pos(c) / 70) % 6), Math.min(5, Math.floor(pos(c) / 420) % 6)];
Net.row = (p, t) => { const c = p.presence.c; return [p.peer, ci(c), t, Net.clean(p.presence.n) || 'Joueur', acc(c), ...Net.extra(c)]; }; // one number carries the character and what it wears
root.Net = Net;
})(window);
