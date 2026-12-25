/* Jingle Dunk: menus, controls, and the loop that ties the match, the picture and the network together. */
{
'use strict';
const $ = i => document.getElementById(i), C = Sim.CHARS, F = Sim.F, SITE = !!window.JD_ONLINE, LINK = location.origin + location.pathname; // LINK: this page's address, used in copied invites
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('jd.' + k); localStorage.setItem('jd.' + k, v); } catch (e) { return null; } };
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
const BOTS = ['Holly', 'Frosty', 'Nutmeg', 'Tinsel', 'Pudding', 'Jingle', 'Mittens', 'Clove', 'Biscuit', 'Sleigh'];
let me = { n: Net.clean(store('name')) || 'Elf ' + (10 + Math.floor(Math.random() * 90)), c: Net.ci(store('char') || 0) }, mode = store('mode') === '5' ? 5 : 3, level = 1, team = -1;
let screen = 'home', sim = null, solo = false, roster = [], game = -1, thumbs = [], joining = false;
const fail = m => { $('lt').textContent = m; $('bar').parentNode.hidden = true; };

/* ---------- renderer and menu stage ---------- */
let R, stage, hero, scam, W = 1, H = 1, ratio = Math.min(2, devicePixelRatio || 1), spin = 0;
function resize() { W = innerWidth; H = innerHeight; if (!R) return; R.setPixelRatio(ratio); R.setSize(W, H, false); View.resize(W, H, Math.min(2, devicePixelRatio || 1)); }
function setHero() { if (hero) hero.root.removeFromParent(); hero = Models.create(me.c); stage.scene.add(hero.root); spin = 0; }
function drawStage(dt, t) {
  stage.tick(dt, t); Models.animate(hero, dt, { v: 0, still: 1 }); hero.root.rotation.y = .28 + Math.sin(t * .6) * .4 + spin; spin *= Math.exp(-3 * dt); if (hero.atk > 2.8) hero.atk = 0;
  const land = W / H >= .95, pw = land ? Math.min(.54 * W, 560) : 0, ph = land ? 0 : $('homePanel').offsetHeight; if (!land && ph !== drawStage.p) { drawStage.p = ph; $('home').style.setProperty('--ph', ph + 'px'); } scam.aspect = W / H; scam.fov = land ? 32 : 40; const d = land ? 9 : 6.6 * Math.max(H / (H - ph) , 1.15 * H / W * .62); scam.position.set(0, 2.1, d); scam.lookAt(0, land ? 1.25 : 1.15, 0); scam.setViewOffset(W, H, pw / 2, ph / 2, W, H); scam.updateProjectionMatrix(); R.render(stage.scene, scam);
}
function makeThumbs() { // small portraits rendered from the 3D models
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 50), r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(168, 168, false); s.add(new THREE.HemisphereLight(0xffffff, 0xb9a3cc, 1.8)); const d = new THREE.DirectionalLight(0xfff0dd, 2); d.position.set(-3, 6, 6); s.add(d);
  C.forEach((k, i) => { const m = Models.create(i); Models.animate(m, 0, { v: 0 }); m.root.rotation.y = .3; s.add(m.root); const z = { butterfly: [6.6, 1.55], pumpkin: [6.0, 1.05], turnip: [6.6, 1.3], banana: [6.6, 1.3], trout: [6.2, 1.2] }[k.id] || [6.4, 1.2]; c.position.set(0, z[1] + .5, z[0]); c.lookAt(0, z[1], 0); r.render(s, c); thumbs[i] = r.domElement.toDataURL(); s.remove(m.root); }); r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
}

/* ---------- menus ---------- */
const show = s => { screen = s; $('home').hidden = s !== 'home'; for (const k of ['lobby', 'end']) $(k).hidden = s !== k; if (s !== 'home') $('online').hidden = true; $('hud').hidden = !(s === 'match'); $('hudc').hidden = !(s === 'match' || s === 'end'); if (s === 'home' || s === 'lobby') { Sfx.music('menu'); } };
function picks(box) { box.replaceChildren(...C.map((c, i) => { const b = el('button'); b.style.setProperty('--c', c.col); b.setAttribute('aria-label', c.name + ', ' + c.kind); b.setAttribute('aria-pressed', i === me.c); const im = el('img'); im.src = thumbs[i]; im.alt = ''; im.draggable = false; b.append(im); b.onclick = () => { me.c = i; store('char', i); Sfx.play('click'); sync(); }; return b; })); }
function sync() {
  picks($('picks')); picks($('lPicks')); const c = C[me.c]; $('wName').textContent = c.name; $('wName').style.background = c.col; $('wRole').textContent = c.kind + ' · ' + c.role; if (!hero || hero.ci !== me.c) { const first = !hero; setHero(); spin = first ? 0 : 3; hero.atk = -.4; }
  const box = $('info'), st = el('div', 'stats'); for (const [n, v] of [['Health', c.hp / 6400], ['Speed', (c.sp - 3) / 3.9], ['Reach', c.range / 8.5]]) { const d = el('div', '', n), i = el('i'), b = el('b'); b.style.width = Math.round(v * 100) + '%'; i.append(b); d.append(i); st.append(d); }
  const p = (a, d) => { const e = el('p'), b = el('b', '', a + '. '); e.append(b, el('span', 'long', d)); return e; }; box.replaceChildren(st, p(c.atk, c.atkD), p('Super: ' + c.sup, c.supD));
  document.querySelectorAll('.bSnd .on').forEach(e => e.style.display = Sfx.on ? '' : 'none'); document.querySelectorAll('.bSnd .off').forEach(e => e.style.display = Sfx.on ? 'none' : ''); seg('mode', mode); seg('lMode', mode); seg('lLevel', level);
  if (Net.R) { Net.presence({ n: me.n, c: me.c, t: team }); lobbyChanged(); }
}
const seg = (id, v) => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === v));
$('mode').onclick = e => { const v = +e.target.dataset.v; if (v) { mode = v; store('mode', v); Sfx.play('click'); sync(); } };
$('lMode').onclick = e => { const v = +e.target.dataset.v; if (v && Net.host) { mode = v; Net.lob.m = v; sync(); } };
$('lLevel').onclick = e => { const v = e.target.dataset.v; if (v != null && Net.host) { level = +v; Net.lob.d = level; sync(); } };
$('nick').value = me.n; $('nick').oninput = () => { const v = Net.clean($('nick').value); if (v) { me.n = v; store('name', v); if (Net.R) Net.presence({ n: v }); } }; $('nick').onblur = () => { $('nick').value = me.n; };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { $(b.dataset.close).hidden = true; });
document.querySelectorAll('.bSnd').forEach(b => b.onclick = () => { Sfx.toggle(); sync(); }); $('bHelp').onclick = () => { $('help').hidden = false; };
$('bOnline').onclick = () => { Sfx.play('click'); $('online').hidden = false; if (SITE) Net.init(); onlineState(); }; $('bSolo').onclick = () => startSolo();
$('bFull').onclick = () => { const d = document, r = d.documentElement; if (d.fullscreenElement) d.exitFullscreen().catch(() => {}); else if (r.requestFullscreen) r.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (screen.orientation) {} }).catch(() => {}); }; if (!document.documentElement.requestFullscreen) $('bFull').hidden = true;
function onlineState(msg) { const ok = !!Net.room && !(SITE && window.JD_ONLINE.down); $('bCreate').disabled = !ok || joining; $('bJoin').disabled = !ok || joining; const t = msg || (ok ? '' : SITE && window.JD_ONLINE.down ? 'Online play cannot be reached right now. Check your connection. If it stays like this, today’s free allowance may be used up: it resets overnight. Practice against bots still works.' : Net.tried ? 'Online play is not available right now. Practice against bots works anyway.' : 'Connecting to online play…'); $('oMsg').textContent = t; $('oMsg').hidden = !t; games(Net.open()); }
function games(L) { $('openBox').hidden = !L.length; $('games').replaceChildren(...L.map(g => { const b = el('button'); b.append(el('span', 't', g.code), el('span', 'x', `${g.host}'s game`), el('span', '', `${g.mode} vs ${g.mode}, ${g.n} in${g.live ? ', playing' : ''}`)); b.querySelector('.x').style.flex = 1; b.onclick = () => join(g.code); return b; })); }
if (SITE) window.JD_ONLINE.changed = () => { if (!$('online').hidden) onlineState(); };
Net.on.ready = () => onlineState(); Net.on.open = L => { if (!$('online').hidden) games(L); }; Net.on.gone = () => { if (!solo && screen !== 'home') { quit(); $('online').hidden = false; onlineState('The connection to the room was lost. You can join again with the same code.'); } else onlineState(); };
async function join(code, create) {
  if (joining) return; joining = true; Sfx.play('click'); onlineState(create ? 'Creating your room…' : 'Looking for room ' + code + '…'); team = -1;
  try { await Net.join(code, create, me); joining = false; try { location.hash = code; } catch (e) {} game = -1; if (Net.lob.p === 'lobby' || Net.host) { show('lobby'); } lobbyChanged(); }
  catch (e) { joining = false; onlineState(e && e.message === 'empty' ? 'No game with the code ' + code + ' right now. Ask your friend to keep the game open on their screen.' : 'That did not work. Check your connection and try again.'); }
}
$('bCreate').onclick = () => join(Net.newCode(), { mode, level }); $('bJoin').onclick = () => { const c = $('code').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 4) join(c); else onlineState('Room codes are four letters.'); }; $('code').onkeydown = e => { if (e.key === 'Enter') $('bJoin').click(); };
$('bLeave').onclick = quit; $('bQuit').onclick = quit; $('bHome').onclick = quit;
async function quit() { Sfx.play('click'); if (Net.host) { Net.presence({ h: Object.assign({}, Net.my.h, { q: 1 }) }); await new Promise(r => setTimeout(r, 90)); } sim = null; solo = false; game = -1; View.stop(); show('home'); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} await Net.leave(); onlineState(); }
$('pub').onchange = () => { Net.listed = $('pub').checked; if (Net.host) Net.push(); };
$('bCopy').onclick = () => { const c = Net.code, t = LINK ? `Play Jingle Dunk with me: ${LINK}#${c} (room code ${c})` : `Play Jingle Dunk with me! Room code: ${c}`; if (SITE && navigator.share && matchMedia('(pointer:coarse)').matches) { navigator.share({ text: t }).catch(() => {}); return; } navigator.clipboard.writeText(t).then(() => { $('bCopy').textContent = 'Copied'; setTimeout(() => { $('bCopy').textContent = 'Copy invite'; }, 1500); }).catch(() => { lmsg('Could not copy. The code is ' + c + '.'); }); };
const lmsg = t => { $('lMsg').textContent = t || ''; $('lMsg').hidden = !t; };

/* ---------- lobby ---------- */
Net.on.peers = () => lobbyChanged(); Net.on.lobby = () => lobbyChanged();
function lobbyChanged() {
  const L = Net.lob; if (!L || !Net.R) return;
  if (Net.host) { if (L.p === 'lobby') { L.r = Net.assign(L.r, L.m, false); } else if (sim) lateJoin(); const k = JSON.stringify(L); if (k !== Net.pk) { Net.pk = k; Net.push(); } }
  if (L.p === 'play' && !Net.host) { if (L.g !== game || !View.on) { game = L.g; roster = L.r; startView(false); } else if (JSON.stringify(roster) !== JSON.stringify(L.r)) { roster = L.r; View.roster(roster, idx()); } }
  if (L.p === 'lobby') { if (screen === 'match' || screen === 'end') { View.stop(); sim = null; show('lobby'); } drawLobby(L); }
  $('bAgain').disabled = !solo && !Net.host; $('eMsg').hidden = solo || Net.host; $('eMsg').textContent = 'The host can start the next match.';
}
const idx = () => solo ? 0 : roster.findIndex(r => r[0] && r[0] === Net.me);
function slot(r, mine) { const s = el('div', 'slot' + (r ? '' : ' b')); if (!r) { s.append(el('span', '', 'Bot')); s.style.paddingLeft = '12px'; return s; } const i = el('img'); i.src = thumbs[r[1]]; i.alt = ''; s.append(i, el('span', '', r[3])); if (mine) s.append(el('small', '', 'You')); return s; }
function drawLobby(L) {
  $('lCode').textContent = Net.code; const k = JSON.stringify([L.m, L.r, Net.me, Net.host]); if (k !== drawLobby.k || !$('teams').children.length) { drawLobby.k = k; const mine = L.r.find(r => r[0] === Net.me);
    $('teams').replaceChildren(...[0, 1].map(t => { const d = el('div', 'team'); d.style.background = t ? '#b9303d' : '#1f7a52'; d.append(el('h3', '', t ? 'Candy canes' : 'Evergreens')); const P = L.r.filter(r => r[2] === t); for (let i = 0; i < L.m; i++) d.append(slot(P[i], P[i] && P[i][0] === Net.me)); if (mine && mine[2] !== t && P.length < L.m) { const b = el('button', 'jn', 'Switch to this team'); b.onclick = () => { team = t; sync(); }; d.append(b); } return d; })); }
  $('hostRow').hidden = $('bStart').hidden = !Net.host; seg('lMode', L.m); seg('lLevel', L.d); const n = L.r.length; lmsg(Net.host ? (n < 2 ? 'Send the code to your friends. You can start any time: they can drop in and replace a bot.' : '') : 'Waiting for the host to start.');
}
$('bStart').onclick = () => { if (Net.host) startHost(); }; $('bAgain').onclick = () => { if (solo) startSolo(); else if (Net.host) { Net.lob.p = 'lobby'; Net.lob.r = Net.assign(Net.lob.r, Net.lob.m, false); startHost(); } };

/* ---------- starting matches ---------- */
function fill(r, size) { // bots take empty places, avoiding repeated characters on a team
  const out = [], nm = BOTS.slice().sort(() => Math.random() - .5); for (const t of [0, 1]) { const T = r.filter(x => x[2] === t), used = new Set(T.map(x => x[1])); while (T.length < size) { const free = C.map((_, i) => i).filter(i => !used.has(i)), c = free[Math.floor(Math.random() * free.length)]; used.add(c); T.push(['', c, t, nm.pop()]); } out.push(...T); } return out;
}
const simRoster = r => r.map(x => ({ c: x[1], team: x[2], bot: !x[0], n: x[3] }));
function startSolo() { Sfx.wake(); solo = true; roster = fill([['me', me.c, 0, me.n]], mode); sim = new Sim.Match(mode, simRoster(roster), level); startView(true); }
function startHost() { const L = Net.lob; L.r = fill(L.r, L.m); L.p = 'play'; L.g = (L.g | 0) + 1; game = L.g; roster = L.r; Net.seen = {}; sim = new Sim.Match(L.m, simRoster(roster), L.d); Net.pk = JSON.stringify(L); Net.push(); startView(true); }
function startView(local) { $('online').hidden = $('help').hidden = true; const size = solo ? mode : Net.lob.m; View.start(size, roster, idx(), local); $('feed').replaceChildren(); endAt = 0; counted = ''; inp.an = inp.sn = 0; $('bAgain').disabled = false; show('match'); Sfx.music('game'); if (!store('told')) { store('told', 1); setTimeout(() => banner('Get the ball!', matchMedia('(pointer:fine)').matches ? 'WASD to move, click to act' : 'Left thumb moves, red button acts'), 200); } }
function lateJoin() { // newcomers replace bots; leavers turn into bots
  const L = Net.lob, H = Net.humans(), here = new Set(H.map(p => p.peer)); let ch = false;
  L.r.forEach((r, i) => { if (r[0] && !here.has(r[0])) { r[0] = ''; r[3] = BOTS[i % 10]; sim.P[i].bot = true; ch = true; } });
  for (const p of H) { if (L.r.some(r => r[0] === p.peer)) continue; const n = [0, 1].map(t => L.r.filter(r => r[0] && r[2] === t).length), pt = p.presence.t, t = pt === 0 || pt === 1 ? pt : n[0] <= n[1] ? 0 : 1; let i = L.r.findIndex(r => !r[0] && r[2] === t); if (i < 0) i = L.r.findIndex(r => !r[0]); if (i < 0) continue; const r = L.r[i], s = sim.P[i]; r[0] = p.peer; r[3] = Net.clean(p.presence.n) || 'Player'; s.bot = false; s.in = { mx: 0, mz: 0 }; const c = Net.ci(p.presence.c); if (c !== r[1]) { r[1] = c; s.ci = c; s.c = C[c]; s.hp = Math.min(s.hp, s.c.hp); } ch = true; }
  if (ch) { roster = L.r.map(x => x.slice()); View.roster(roster, idx()); }
}
Net.on.snap = s => { if (screen === 'match' || screen === 'end') { if (Net.lob && Net.lob.g === game) View.push(s); } };
Net.on.promoted = (l, s) => { game = l.g; if (l.p === 'play' && s) { sim = Sim.Match.resume(l.m, simRoster(l.r), l.d, s); Net.seen = {}; const v = View.get(); if (v) { v.solo = true; v.delay = 34; v.off = null; v.buf.length = 0; v.ev = 0; v.pred = null; } banner('Host left', 'Your phone is running the match now'); } lobbyChanged(); };
Net.on.demoted = () => { sim = null; const v = View.get(); if (v) { v.solo = false; v.delay = 110; v.off = null; v.buf.length = 0; } };

/* ---------- controls ---------- */
const inp = { mx: 0, mz: 0, an: 0, a: [0, 0, 0], sn: 0, s: [0, 0, 0] }, keys = {}; let seq = 0, stick = null;
function act(k, dx, dz, d) { if (screen !== 'match') return; if (sim) { const i = idx(); if (i >= 0) sim.P[i].acts.push([k, dx, dz, d]); return; } if (k === 'a') { inp.an++; inp.a = [dx, dz, d]; } else { inp.sn++; inp.s = [dx, dz, d]; } View.localAct(); sendInput(); }
const S0 = $('stick'), SK = S0.firstElementChild, gl = $('gl');
gl.addEventListener('pointerdown', e => { if (screen !== 'match') return; e.preventDefault(); if (e.pointerType === 'mouse') { const g = View.ground(e.clientX, e.clientY), p = View.mePos(); if (!g || !p) return; const dx = g[0] - p.x, dz = g[1] - p.z, d = Math.hypot(dx, dz), v = View.state, i = idx(); if (e.button === 2) act('s', dx, dz, Math.min(1, d / (p.c.supAim || 1))); else act('a', dx, dz, v && v.b[3] === i ? Math.max(0, Math.min(1, (d - 3) / 10)) : Math.max(.15, Math.min(1, d / p.c.range))); return; }
  if (stick || e.clientX > W * .6) return; try { gl.setPointerCapture(e.pointerId); } catch (x) {} stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; S0.style.left = e.clientX - 59 + 'px'; S0.style.bottom = H - e.clientY - 59 + 'px'; });
gl.addEventListener('pointermove', e => { if (!stick || e.pointerId !== stick.id) return; let dx = e.clientX - stick.x, dy = e.clientY - stick.y, d = Math.hypot(dx, dy), m = 48; if (d > m) { stick.x += dx / d * (d - m) * .25; stick.y += dy / d * (d - m) * .25; dx *= m / d; dy *= m / d; d = m; } SK.style.transform = `translate(${dx}px,${dy}px)`; const k = d < 7 ? 0 : Math.min(1, d / (m * .8)) / (d || 1); stick.v = [dx * k, dy * k]; });
const sUp = e => { if (stick && e.pointerId === stick.id) { stick = null; SK.style.transform = ''; S0.style.left = S0.style.bottom = ''; } }; gl.addEventListener('pointerup', sUp); gl.addEventListener('pointercancel', sUp); addEventListener('contextmenu', e => e.preventDefault());
for (const [id, k] of [['bAtk', 'a'], ['bSup', 's']]) { const b = $(id), knob = b.querySelector('.knob'); let g = null;
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} g = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; knob.style.opacity = 1; const v = View.state; if (k === 'a' && v && v.b[3] === idx()) View.setAim({ kind: 'a', dx: 0, dz: 1, d: 0, auto: true }); });
  b.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y, d = Math.hypot(dx, dy), m = 62; knob.style.transform = `translate(${dx * Math.min(1, m / (d || 1))}px,${dy * Math.min(1, m / (d || 1))}px)`; if (d > 16) { g.far = true; const w = View.toWorld(dx / d, dy / d); g.v = [w[0], w[1], Math.max(.12, Math.min(1, (d - 12) / 58))]; View.setAim({ kind: k, dx: w[0], dz: w[1], d: g.v[2] }); } else { g.v = null; View.setAim(null); } });
  const up = e => { if (!g || e.pointerId !== g.id) return; if (e.type === 'pointerup') { if (g.v) act(k, ...g.v); else if (!g.far) act(k, 0, 0, 0); } g = null; knob.style.opacity = 0; knob.style.transform = ''; View.setAim(null); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('click', e => { if (e.detail === 0) act(k, 0, 0, 0); }); }
addEventListener('keydown', e => { if (screen !== 'match' || e.target.tagName === 'INPUT') return; if (e.repeat) { if (/Arrow|Space/.test(e.code)) e.preventDefault(); return; } keys[e.code] = 1; if (e.code === 'Space') { e.preventDefault(); act('a', 0, 0, 0); } if (e.code === 'KeyE') act('s', 0, 0, 0); if (/Arrow/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => { delete keys[e.code]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
function readStick() { let x = 0, y = 0; if (stick && stick.v) [x, y] = stick.v; else { if (keys.KeyA || keys.ArrowLeft) x--; if (keys.KeyD || keys.ArrowRight) x++; if (keys.KeyW || keys.ArrowUp) y--; if (keys.KeyS || keys.ArrowDown) y++; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } } const w = View.toWorld(x, y); inp.mx = w[0]; inp.mz = w[1]; }
let lastIn = 0; const r2 = v => Math.round(v * 100) / 100;
function sendInput() { if (!Net.R || Net.host) return; lastIn = performance.now(); seq++; Net.presence({ i: [seq, r2(inp.mx), r2(inp.mz), inp.an, ...inp.a.map(r2), inp.sn, ...inp.s.map(r2)] }); View.sent(seq); }
function takeInputs() { for (const p of Net.humans()) { if (p.sameTab) continue; const i = roster.findIndex(r => r[0] === p.peer), v = p.presence.i; if (i < 0 || !sim.P[i]) continue; const P = sim.P[i], away = Date.now() - p.updatedAt > 6000; if (P.bot !== away) { P.bot = away; P.ai = {}; P.in = { mx: 0, mz: 0 }; } if (away || !Array.isArray(v) || v.length < 11 || v.some(n => !Number.isFinite(n))) continue; P.in.mx = Sim.clamp(v[1], -1, 1); P.in.mz = Sim.clamp(v[2], -1, 1); P.ack = v[0]; const s = Net.seen[p.peer] || (Net.seen[p.peer] = [v[3], v[7]]); if (v[3] !== s[0]) { s[0] = v[3]; P.acts.push(['a', v[4], v[5], Sim.clamp(v[6], 0, 1)]); } if (v[7] !== s[1]) { s[1] = v[7]; P.acts.push(['s', v[8], v[9], Sim.clamp(v[10], 0, 1)]); } } }

/* ---------- match loop: a timer, so the host keeps the game going if drawing is slow ---------- */
let last = performance.now(), acc = 0, sent = 0;
setInterval(() => {
  const n = performance.now(), dt = Math.min(.3, (n - last) / 1000); last = n;
  if (sim) { acc += dt; const i = idx(); if (i >= 0) { sim.P[i].in.mx = inp.mx; sim.P[i].in.mz = inp.mz; } if (!solo) takeInputs(); let k = 0; while (acc >= 1 / 30) { sim.step(1 / 30); acc -= 1 / 30; k = 1; } if (k) { const s = JSON.parse(JSON.stringify(sim.snap())); View.push(s); if (!solo && n - sent > 48) { sent = n; Net.sendSnap(s); } } }
  else if (Net.R) { Net.watch(); if (screen === 'match' && n - lastIn > (SITE ? 62 : 48)) sendInput(); }
}, 16);
document.addEventListener('visibilitychange', () => { if (document.hidden && Net.host && Net.lob && Net.lob.p === 'play' && Net.humans().length > 1) { Net.presence({ h: Object.assign({}, Net.my.h, { q: 1 }) }); } else if (!document.hidden && Net.host && Net.my.h && Net.my.h.q) Net.push(); });

/* ---------- heads-up display ---------- */
let bT = 0, endAt = 0, counted = ''; const B = $('banner');
function banner(a, b, ms) { B.children[0].textContent = a; B.children[1].textContent = b || ''; B.style.opacity = 1; clearTimeout(bT); bT = setTimeout(() => { B.style.opacity = 0; }, ms || 1300); } View.banner = banner;
View.goal = (p, v, mine, dunk) => { banner(dunk ? 'Slam dunk!' : v === 3 ? 'Three points!' : 'Two points!', (p ? (p.isMe ? 'You' : p.name) + ' scored' : '') + (mine ? '' : ' for the other team'), 2000); };
View.feed = (q, p) => { const d = el('div', '', (q ? (q.isMe ? 'You' : q.name) + ' knocked out ' : 'Out: ') + (p.isMe ? 'you' : p.name)); $('feed').append(d); while ($('feed').children.length > 3) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 2800); };
const set = (e, v) => { if (e.textContent !== v) e.textContent = v; };
function hud() {
  const s = View.state, v = View.get(); if (!s || !v) return; const t = v.team, i = v.me, a = i >= 0 ? s.P[i] : null; set($('sU'), '' + s.sc[t]); set($('sV'), '' + s.sc[1 - t]); const c = Math.ceil(s.c); set($('sC'), s.c > 0 ? Math.floor(c / 60) + ':' + String(c % 60).padStart(2, '0') : s.ot ? '+' + s.ot : '0:00'); $('sC').className = 'c' + (c <= 10 ? ' hot' : '');
  if (s.ph === 'count') { const k = '' + Math.ceil(s.pt); if (k !== counted && s.pt < 3 && s.pt > 0) { counted = k; if (B.children[0].textContent !== 'Get the ball!' || +B.style.opacity === 0) banner(k, '', 700); Sfx.play('tick'); } } else counted = '';
  if (a) { const full = a[5] >= 100, hold = s.b[3] === i, b = $('bSup'); b.style.setProperty('--p', a[5]); b.className = 'hbtn' + (full ? ' full' : '') + (hold ? ' off' : ''); $('bAtk').className = 'hbtn' + (hold ? ' ball' : ''); $('iAtk').toggleAttribute('hidden', hold); $('iBall').toggleAttribute('hidden', !hold); $('mud').style.opacity = a[6] & F.MUD ? .86 : 0; $('dead').hidden = !(a[6] & F.DEAD); if (a[6] & F.DEAD) set($('dead'), 'Back in ' + Math.ceil(a[7] / 10)); }
  if (s.ph === 'end') { if (!endAt) endAt = performance.now(); if (performance.now() - endAt > 1400 && screen === 'match') ended(s, v); } else if (screen === 'end') { endAt = 0; show('match'); }
}
function ended(s, v) {
  const t = v.team, d = s.sc[t] - s.sc[1 - t]; $('eBig').textContent = d > 0 ? 'You win!' : d < 0 ? 'You lose' : 'It’s a draw'; if (v.me < 0) $('eBig').textContent = 'Full time'; $('eScore').textContent = s.sc[t] + ' – ' + s.sc[1 - t]; Sfx.play(d > 0 ? 'win' : 'sad');
  $('eTab').replaceChildren(...[t, 1 - t].map((q, j) => { const b = el('div'); b.style.background = j ? '#e23b42' : '#2477e6'; roster.map((r, i) => [r, s.P[i], i]).filter(x => x[0][2] === q).sort((x, y) => y[1][9] - x[1][9] || y[1][10] - x[1][10]).forEach(([r, p, i]) => { const e = slot(r); if (i === v.me) e.classList.add('me'); e.append(el('small', '', p[9] + ' pts · ' + p[10] + ' KO')); b.append(e); }); return b; })); show('end'); $('bAgain').disabled = !solo && !Net.host; $('eMsg').hidden = solo || Net.host; $('eMsg').textContent = 'The host can start the next match.';
}

/* ---------- frames ---------- */
let ft = 0, avg = 16, slow = 0;
function frame(n) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (n - ft) / 1000 || .016); avg += (Math.min(100, n - ft) - avg) * .04; ft = n;
  if (View.on && (screen === 'match' || screen === 'end')) { readStick(); View.frame(dt, inp); hud(); if (avg > 27) { slow += dt; if (slow > 1.8) { slow = 0; avg = 16; if (ratio > 1.3) { ratio = 1.25; resize(); } else if (R.shadowMap.enabled) { R.shadowMap.enabled = false; const v = View.get(); if (v) v.root.parent.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } else if (ratio > .8) { ratio = .8; resize(); } } } else slow = 0; }
  else if (stage) drawStage(dt, n / 1000);
}
/* tick through slow start-up work so the loading bar moves */
const steps = [['Decorating the court…', () => { R = new THREE.WebGLRenderer({ canvas: gl, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; View.init(R, $('hudc')); scam = new THREE.PerspectiveCamera(32, 1, .1, 120); stage = Arena.stage(); }], ['Waking up the players…', makeThumbs], ['Lighting the tree…', () => { resize(); sync(); show('home'); }]];
if (!window.THREE) fail('The 3D engine did not load. Check your connection and reload the page.');
else (async () => { try { for (let i = 0; i < steps.length; i++) { $('lt').textContent = steps[i][0]; $('bar').style.width = 20 + i * 35 + '%'; await new Promise(r => setTimeout(r, 30)); steps[i][1](); } } catch (e) { console.error(e); fail('This browser cannot show 3D graphics, which the game needs. Try an up-to-date Chrome or Safari.'); return; } addEventListener('resize', resize); $('load').remove(); requestAnimationFrame(frame); const h = location.hash.slice(1).toUpperCase(), inv = /^[A-Z]{4}$/.test(h); if (!SITE || inv) Net.init(); if (inv) { $('code').value = h; $('online').hidden = false; onlineState(); const r = Net.on.ready; Net.on.ready = ok => { r(ok); if (ok) onlineState('You were invited to room ' + h + '. Press Join to enter.'); }; } })();
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => Sfx.wake(), { capture: true });
window.JD = { get sim() { return sim; }, act, get screen() { return screen; } };
}
