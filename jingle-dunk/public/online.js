/* Jingle Dunk website: talks to the room server and offers the same small interface the game uses inside Claude.
   One connection for the list of open games (only while that screen is showing) and one for the room you are in. */
{
'use strict';
const BASE = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/', J = JSON.stringify;
const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
let list = null, listTries = 0, listAt = 0, open = [], R = null, started = null; const L = [];
const api = window.JD_ONLINE = { full: false, down: false, changed: null };
const status = (k, v) => { if (api[k] !== v) { api[k] = v; api.changed && api.changed(); } };
const showing = () => !document.getElementById('online').hidden;
const fireLobby = () => L.forEach(f => f({ peers: lobby.peers(), joined: [], left: [], updated: [] }));
function openList() {
  if (list || R) return; const s = list = new WebSocket(BASE + 'list'); listAt = Date.now();
  s.onmessage = e => { const m = JSON.parse(e.data); listTries = 0; status('down', false); if (m.k === 'list') { open = Array.isArray(m.l) ? m.l : []; if (started) { started(lobby); started = null; } fireLobby(); } };
  s.onclose = () => { if (list !== s) return; list = null; listTries++; listAt = Date.now(); if (listTries >= 3) status('down', true); };
}
const closeList = () => { const s = list; list = null; if (s) s.close(); };
setInterval(() => { if (showing() && !R) { if (!list && Date.now() - listAt > Math.min(15000, 500 * 2 ** listTries)) openList(); } else if (list) closeList(); }, 500);
function room(name) {
  const code = name.slice(3), o = { name, mine: {}, sent: {}, ps: new Map(), F: [], ws: null, up: false, tries: 0, id: null, live: true, oSent: null, oVal: null, last: 0, wait: 0 };
  const peer = (pid, data) => ({ peer: pid, by: null, isMe: pid === o.id, sameTab: pid === o.id, kind: 'viewer', guest: false, presence: data, updatedAt: Date.now() });
  const out = m => { if (o.up && o.ws.readyState === 1) { o.last = Date.now(); o.ws.send(J(m)); } };
  const fire = () => o.F.forEach(f => f({ peers: o.peers(), joined: [], left: [], updated: [] }));
  o.connect = () => {
    if (!o.live) return; const s = o.ws = new WebSocket(BASE + code);
    s.onopen = () => { o.up = true; o.sent = {}; for (const k in o.mine) o.sent[k] = J(o.mine[k]); o.oSent = null; out({ k: 'join', token, d: o.mine }); };
    s.onclose = e => { if (o.ws !== s) return; o.up = false; o.tries++; if (e.code === 4001 && o.no) return o.no({ code: 'limit_reached' }); if (o.live) setTimeout(o.connect, Math.min(6000, 250 * 2 ** Math.min(o.tries, 5)) * (.7 + Math.random() * .6)); };
    s.onmessage = e => { const m = JSON.parse(e.data);
      if (m.k === 'in') { o.tries = 0; o.id = m.id; o.ps = new Map(m.peers.map(([p, d]) => [p, peer(p, d)])); o.ps.set(o.id, peer(o.id, o.mine)); if (o.ok) o.ok(); o.flush(); fire(); }
      else if (m.k === 'refused') { if (o.no) o.no({ code: 'limit_reached' }); }
      else if (m.k === 'deny') { if (o.onDeny) o.onDeny(); }
      else if (m.k === 'bye') { o.ps.delete(m.id); fire(); }
      else if (m.k === 'p') { const q = o.ps.get(m.id), d = Object.assign({}, q ? q.presence : {}, m.d); for (const k in d) if (d[k] === null) delete d[k]; o.ps.set(m.id, peer(m.id, d)); fire(); } };
  };
  o.flush = () => { // sends only what changed
    o.wait = 0; if (!o.id || !o.up) return; const d = {}; let c = 0; for (const k in o.mine) { const j = J(o.mine[k]); if (o.sent[k] !== j) { o.sent[k] = j; d[k] = o.mine[k]; c = 1; } } for (const k in o.sent) if (!(k in o.mine)) { delete o.sent[k]; d[k] = null; c = 1; }
    if (c) out({ k: 'p', d }); const v = J(o.oVal); if (v !== o.oSent && (o.mine.h || o.oSent)) { o.oSent = v; out({ k: 'o', d: o.oVal }); } };
  o.soon = () => { if (!o.wait) o.wait = setTimeout(o.flush, 0); };
  o.presence = p => { const n = Object.assign({}, o.mine, p); for (const k in n) if (n[k] === null) delete n[k]; o.mine = n; if (o.id) o.ps.set(o.id, peer(o.id, n)); o.soon(); return Promise.resolve(); };
  o.peers = () => [...o.ps.values()]; o.onPeers = f => { o.F.push(f); setTimeout(fire, 1); return () => { o.F = o.F.filter(x => x !== f); }; }; o.connected = () => o.up;
  o.beat = setInterval(() => { if (Date.now() - o.last > 9000) out({ k: 'hb' }); }, 3000);
  o.leave = () => { if (!o.live) return Promise.resolve(); out({ k: 'leave' }); o.live = o.up = false; clearInterval(o.beat); clearTimeout(o.wait); const s = o.ws; o.ws = null; if (s) s.close(); if (R === o) R = null; return Promise.resolve(); };
  return o;
}
const lobby = {
  peers: () => open.map((o, i) => ({ peer: 'open' + i, sameTab: !!R && Array.isArray(o) && 'jd-' + String(o[0]).toLowerCase() === R.name, kind: 'viewer', presence: { o } })),
  onPeers(f) { L.push(f); setTimeout(fireLobby, 1); return () => {}; }, connected: () => true,
  presence(p) { if (R && 'o' in p) { R.oVal = p.o ? p.o.slice(1) : null; R.soon(); } return Promise.resolve(); },
  async join(name) { if (R) await R.leave(); const r = R = room(name); r.connect(); let t; try { await new Promise((ok, no) => { r.ok = ok; r.no = no; t = setTimeout(() => no({ code: 'upstream_error' }), 12000); }); } catch (e) { await r.leave(); throw e; } finally { clearTimeout(t); r.ok = r.no = null; } closeList(); return r; }
};
api.use = n => n !== 'room' ? Promise.resolve(null) : new Promise(ok => { started = ok; openList(); });
}
