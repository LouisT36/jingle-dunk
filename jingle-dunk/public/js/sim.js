/* Jingle Dunk: match rules. Runs on ONE device (the room's host); every other phone only draws snapshots.
   Units are metres. x runs hoop to hoop, z across the court. Team 0 attacks +x, team 1 attacks -x. */
(function (root) {
'use strict';
/* pct = share of the biggest single hit: the longer or wider the reach, the smaller the damage */
const CHARS = [
  { id:"tinny", name:"Tinny", kind:"Boîte de sardines", role:"Costaud", col:"#7f9cb8", hp:6400, sp:5.4, reload:1.3, cd:0.45, wind:0.18, pct:0.6, range:4.7, atk:"Jet d’huile", atkD:"Un cône d’huile d’olive. Fait mal et fait glisser les adversaires.", sup:"Ouverture facile", supD:"Arrache son couvercle et lance 4 sardines grincheuses qui mordent.", supAim:6, trait:"Blindage", traitD:"Reçoit 20 % de dégâts en moins quand il fait face au coup." },
  { id:"yam", name:"Yam-mer", kind:"Patate douce", role:"Artilleur", col:"#e2743f", hp:4800, sp:5.5, reload:1.2, cd:0.5, wind:0.2, pct:0.52, range:8.5, lob:1, atk:"Lancer de purée", atkD:"Purée brûlante lancée par-dessus les obstacles. Laisse une flaque collante.", sup:"Caramélisation", supD:"Saute et s’écrase : colle les adversaires sur place et soigne l’équipe.", supAim:0, trait:"Bien planté", traitD:"Impossible à ralentir ou à repousser." },
  { id:"trout", name:"Sir Flops-a-Lot", kind:"Truite", role:"Assassin", col:"#4fb3a6", hp:4500, sp:6.5, reload:1.0, cd:0.32, wind:0.07, pct:0.61, range:2.6, atk:"Claque mouillée", atkD:"Coup de queue très court mais puissant. Un coup sur trois est critique.", sup:"Remontée de courant", supD:"Fonce comme une torpille et assomme le premier adversaire touché.", supAim:9, trait:"Insaisissable", traitD:"Son esquive se recharge plus vite que celle des autres." },
  { id:"pumpkin", name:"Gourd-on", kind:"Citrouille", role:"Contrôleur", col:"#f08a3c", hp:4800, sp:5.0, reload:1.6, cd:0.45, wind:0.15, pct:0.62, range:6.6, atk:"Crache-pépins", atkD:"Une rafale de pépins grillés. Redoutable de près, faible de loin.", sup:"Place aux lianes", supD:"Fait pousser des lianes qui font trébucher. Il y roule deux fois plus vite.", supAim:5.5, trait:"Élan", traitD:"Accélère jusqu’à 20 % quand il roule tout droit." },
  { id:"butterfly", name:"Flutter-Fist", kind:"Papillon", role:"Soutien", col:"#c58be0", hp:3300, sp:6.1, reload:1.15, cd:0.4, wind:0.1, pct:0.64, range:3.8, atk:"Uppercut au pollen", atkD:"Un nuage de pollen. Les adversaires éternuent et ne peuvent plus attaquer.", sup:"Cocon", supD:"Deux secondes dans la soie, pour elle ou un allié blessé : aucun dégât et beaucoup de soin.", supAim:0, trait:"Dans les airs", traitD:"Vole au-dessus des flaques, des lianes et des peaux de banane." },
  { id:"banana", name:"Slipstream", kind:"Banane", role:"Sprinteur", col:"#f2c230", hp:3700, sp:6.6, reload:1.2, cd:0.45, wind:0.12, pct:0.54, range:7.2, atk:"Peau boomerang", atkD:"Une peau qui part et qui revient : elle touche deux fois.", sup:"Grand classique", supD:"Pose une peau presque invisible. Le premier qui marche dessus s’envole contre un mur.", supAim:0, trait:"Contre-attaque", traitD:"Court plus vite avec le ballon." },
  { id:"turnip", name:"Rude-abaga", kind:"Navet", role:"Gêneur", col:"#a678c8", hp:4300, sp:5.8, reload:1.15, cd:0.45, wind:0.18, pct:0.52, range:7.4, lob:1, atk:"Motte de terre", atkD:"De la terre lancée par-dessus les obstacles. Couvre de boue l’écran des adversaires.", sup:"Déracinement", supD:"Creuse sous le terrain et ressort en projetant les adversaires en l’air.", supAim:9, trait:"Mauvaise humeur", traitD:"Frappe 25 % plus fort quand sa vie est basse." }
];
const F = { SLOW:1, ROOT:2, STUN:4, AIR:8, COCO:16, BURROW:32, MUD:64, SLIDE:128, SNEEZE:256, SHIELD:512, BOOST:1024, DEAD:2048, DASH:4096, AURA:8192, WATER:16384, DODGE:32768, GUARD:65536 };
const ICE = 4.2, FX_T = 12, DODGE_V = 13.5, DODGE_T = .2, HIT = 1250, HIT_IN = size => size === SURV ? .75 : .56, maxHp = (size, c, pw) => size === SURV ? Math.round(c.hp * SV_HP[CHARS.indexOf(c)]) + (pw || 0) * STAR_HP : size === HIDE ? c.hp : Math.round(c.hp * BK_HP[CHARS.indexOf(c)]); // survival: about 5 or 6 average hits for a knockout
const BK_HP = [1, 1.38, .76, .95, .86, .95, 1.36]; // basketball health, tuned so that every character wins about as often
const SV_HP = [.58, .92, 1.22, 1.2, .6, 1.13, .88]; // survival health, as a share of the usual
const SURV = 10, STAR_HP = 300, STAR_DMG = .1, HEX = 2.35, LAKE = 22; // size 10 = survival, everyone for themselves
const G = 18, MATCH = 180, WIN = 10, HOOP_Y = 3, SUPER_COST = 3600;

/* ---------- Hide and seek: a giant living room at Christmas ----------
   Players are the size of toys. obs = solid blocks from y0 up to h: you can walk under them, and stand on top.
   boxes = things you can climb into. routes = how bots climb onto the furniture. */
/* hide and seek, evened out by number of players (2 to 8) so that both sides win about as often: seconds to search, how fast seekers run
   (never slower than hiders), when their bells start to ring, how many sweets open the doors, how long a try takes to come back. The q lists are for the short rounds of an evening. */
const EVEN = { bell: [15, 34, 48, 60, 60, 60, 60], qbell: [16, 30, 46, 60, 65, 75, 84], time: [95, 122, 138, 155, 165, 170, 175], qtime: [80, 95, 110, 120, 120, 120, 120], day: [.94, .94, .94, .95, .96, .98, 1], qday: [.95, .97, 1, 1.05, 1.08, 1.1, 1.11], night: [.93, .96, 1, 1, 1, 1, 1], goal: [16, 23, 31, 36, 41, 46, 51], tries: [11.5, 11, 11, 13, 15.5, 16.5, 17.5], qtries: [9, 8, 8, 9.5, 11, 12, 12.5] };
const even = (k, n, quick) => (quick && EVEN['q' + k] || EVEN[k])[Math.max(2, Math.min(8, n)) - 2], huntT = (n, nt, quick) => nt ? 180 - (quick ? 60 : 0) : even('time', n, quick); // nt: 0 day, 1 dark, 2 disguise
const QUICK = 60, HIDE = 20, HIDE_T = 15, HUNT_T = 180, V_SEEK = 7.3, V_HIDE = 6.6, JUMP = 9.5, FALL = 20, TALL = 1.85, STEP = .42;
const pace = size => size === HIDE ? 1 : size === SURV ? .85 : .8; // walking speed per mode
const HMAPS = ['salon', 'cuisine'], rooms = [];
function makeRoom(which) {
  which = which === 1 ? 1 : 0; if (rooms[which]) return rooms[which]; const M = rooms[which] = { L: 96, W: 96, hx: 0, arc: 0, surv: 0, hide: 1, place: which, start: which ? [-9, 17] : [-7, 13], N: 96, half: 47.2, cave: { x: 75, z: 0, hw: 10, hd: 7 }, pads: [], ports: [], exits: [], sweets: [], obs: [], boxes: [], spots: [], routes: [], flows: new Map() };
  let DX = 0, DZ = 0; const at = (x, z) => { DX = x; DZ = z; };
  const o = (x, z, hw, hd, h, k, y0) => { const b = { x: x + DX, z: z + DZ, hw, hd, h, k, y0: y0 || 0 }; M.obs.push(b); return b; }, spot = (x, z, y, r) => M.spots.push({ x: x + DX, z: z + DZ, y: y || 0, r: r == null ? null : r });
  const box = (x, z, hw, hd, h, k, y0) => { const id = M.boxes.length, y = y0 || 0; M.boxes.push({ id, x: x + DX, z: z + DZ, hw, hd, h, k, y }); o(x, z, hw, hd, y + h, 'hidebox', y).id = id; };
  const route = (x, z, hw, hd, y, ...wp) => M.routes.push({ x: x + DX, z: z + DZ, hw, hd, y, wp: wp.map(w => [w[0] + DX, w[1] + DZ, w[2]]) }) - 1;
  const pad = (x, z, v) => { M.pads.push({ x: x + DX, z: z + DZ, r: 1.75, v }); o(x, z, 1.5, 1.5, .4, 'pad'); }, port = (x, z, y, fx, fz, to, c) => M.ports.push({ x: x + DX, z: z + DZ, y, fx, fz, to, c });
  // a tall set of shelves: walk under it, bounce onto it, or come out of a portal on the very top
  const shelf = (x, z, d) => { o(x, z - d, 2.8, .4, 28, 'side'); o(x, z + d, 2.8, .4, 28, 'side'); for (const h of [8, 15, 22, 28]) o(x, z, 2.8, d - .4, h, 'plank', h - .8); };
  // the secret cellar: far outside the walls, only portals lead there
  const cellar = (hx, hz, tx, tz, ty, fx) => { at(0, 0); const C = M.cave; o(52, 0, 1.5, 70, 70, 'rock'); o(C.x, C.z, C.hw + 1, C.hd + 1, 12, 'rock', 8.6); port(hx, hz, 0, 0, 1, 1, 0); port(C.x - 8, C.z + 3, 0, 1, 0, 0, 0); port(C.x + 8, C.z - 3, 0, -1, 0, 3, 1); port(tx, tz, ty, fx, 0, 2, 1); M.caveR = route(C.x, C.z, C.hw, C.hd, 0, [hx, hz, 0]); M.topR = route(tx, tz, 2.6, 9, ty, [hx, hz, 0]); o(C.x - 1, C.z + 4.6, 2, 1.8, 4, 'barrel'); o(C.x + 3.6, C.z + 5, 1.7, 1.7, 3.4, 'barrel'); o(C.x - 4.6, C.z - 4.4, 2.2, 2, 3.6, 'crate'); o(C.x + 2, C.z - 1.6, 1.4, 1.4, 2.05, 'crate'); spot(C.x - 1, C.z - 5.6, 0, M.caveR); spot(C.x - 7.6, C.z - 5.6, 0, M.caveR); spot(C.x + 6.6, C.z + 5.6, 0, M.caveR); };
  if (which) kitchen(); else salon();
  function salon() {
  // fireplace: walk into the hearth
  at(0, -16); o(-8, -29, 2.6, 3, 15, 'pillar'); o(8, -29, 2.6, 3, 15, 'pillar'); o(0, -29, 10.8, 3.5, 15.8, 'mantel', 9.5); o(0, -30, 3.2, 1.2, 2, 'logs'); spot(-4.5, -30.2); spot(4.5, -30.2);
  // the tree and its presents
  at(14, -14); o(20, -20, 1.5, 1.5, 40, 'trunk'); o(10.5, -20, 3.2, 3.2, 6, 'gift').c = 0; o(21, -9.5, 3.6, 3, 4.1, 'gift').c = 1; o(21, -9.5, 1.5, .5, 6.2, 'bow', 4.1); o(28, -17, 2.6, 3.4, 7.5, 'gift').c = 2; o(15.6, -9.2, 1.5, 1.5, 2.05, 'gift').c = 3;
  spot(10.5, -25.3); spot(20, -23.6); spot(28.6, -11.6); spot(23, -26); route(21, -9.5, 3.6, 3, 4.1, [12.4, -9.2, 0], [15.6, -9.2, 2.05], [18.8, -8, 4.1]); spot(21.5, -11.6, 4.1, 0);
  // sofa: under it, on it, behind the cushion
  at(-16, 0); o(-26.5, 1, 4.8, 13, 6.3, 'seat', 2.5); o(-30.6, 1, 1.2, 14.8, 13.5, 'back', 2.5); for (const z of [-13.4, 15.4]) o(-26.5, z, 4.8, 1.5, 9.2, 'arm', 2.5); for (const z of [-13.6, 15.6]) for (const x of [-22.7, -30.2]) o(x, z, .7, .7, 2.5, 'foot'); o(-26, -3, 3, .95, 10.3, 'cushion', 6.3).c = 0;
  o(-14.6, 11, 1.5, 2.2, 2.05, 'book').c = 0; o(-17.6, 11, 1.5, 2.2, 4.1, 'book').c = 1; o(-20.3, 11, 1.2, 2.2, 6.2, 'book').c = 2; route(-26.5, 1, 4.8, 13, 6.3, [-11.4, 11, 0], [-14.6, 11, 2.05], [-17.6, 11, 4.1], [-20.3, 11, 6.2], [-24, 9.5, 6.3]); spot(-27, -8.5, 6.3, 1); spot(-26.5, -10.5); spot(-28.5, 1); spot(-26.5, 11.5);
  // coffee table: under it, or up among the biscuits
  at(0, 0); o(0, 0, 8, 5.2, 6.1, 'table', 5.2); for (const x of [-7, 7]) for (const z of [-4.2, 4.2]) o(x, z, .65, .65, 5.2, 'leg'); o(9.7, 6.7, 1.35, 1.35, 2.05, 'block').c = 0; o(9.7, 3.5, 1.35, 1.35, 4.1, 'block').c = 1; o(3.3, -2.2, 1.9, 1.7, 9, 'cookies', 6.1); o(6.6, -3.6, .55, .55, 10.5, 'candle', 6.1); box(-4.6, .4, 1.6, 1.6, 3.3, 'mug', 6.1);
  route(0, 0, 8, 5.2, 6.1, [9.7, 9.8, 0], [9.7, 6.7, 2.05], [9.7, 3.5, 4.1], [6.4, 2.6, 6.1]); spot(3.3, -4.6, 6.1, 2); spot(-6, -4.8);
  // armchair
  at(6, 16); o(22, 19, 4.7, 4.6, 5.7, 'seat2', 2.4); o(27.7, 19, 1.2, 6.8, 13, 'back2', 2.4); for (const z of [13.2, 24.8]) o(22.4, z, 5.2, 1.4, 8.6, 'arm2', 2.4); for (const z of [13.2, 24.8]) for (const x of [18, 28]) o(x, z, .7, .7, 2.4, 'foot'); o(24, 19, .85, 2.7, 9.4, 'cushion', 5.7).c = 1; o(12.4, 19, 1.5, 1.5, 2.05, 'block').c = 2; o(15.5, 19, 1.3, 1.5, 3.9, 'block').c = 3;
  route(22, 19, 4.7, 4.6, 5.7, [9.4, 19, 0], [12.4, 19, 2.05], [15.5, 19, 3.9], [18.3, 19, 5.7]); spot(25.7, 19.4, 5.7, 3); spot(23.5, 19); spot(30.2, 24);
  // gingerbread house with a real door
  at(-12, -14); o(-15.2, -17.8, 1.85, .4, 6.5, 'ginger'); o(-8.8, -17.8, 1.85, .4, 6.5, 'ginger'); o(-17, -22, .4, 4.2, 6.5, 'ginger'); o(-7, -22, .4, 4.2, 6.5, 'ginger'); o(-12, -26.2, 5.4, .4, 6.5, 'ginger'); o(-12, -22, 5.4, 4.6, 10, 'groof', 6.5); spot(-15.3, -20); spot(-8.7, -24.4); spot(-12, -28.8);
  // toy train
  at(-4, 17); o(-15.4, 25, 3.6, 2, 4.8, 'engine'); o(-6.6, 25, 3.7, 2, 3.95, 'wagon'); o(-8.5, 25, 1.3, 1.3, 6.5, 'ball', 3.95); box(2.4, 25, 3.6, 2, 3.8, 'wagon'); o(-5.4, 21.5, 1.3, 1.3, 2.05, 'block').c = 1; route(-6.6, 25, 3.7, 2, 3.95, [-5.4, 18.6, 0], [-5.4, 21.5, 2.05], [-5.4, 24.4, 3.95]); spot(-15.4, 28.6); spot(-6.5, 28.6); spot(-5.6, 26.4, 3.95, 4);
  // odds and ends, all huge
  at(-12, -3); box(-14.4, -4, 1.7, 3.1, 2.7, 'slipper'); o(-10, -5.6, 1.7, 3.1, 2.7, 'slipper'); at(2, -16); box(14, -29, 1.8, 1.6, 3.2, 'stocking'); at(15, 16); box(27.4, 29, 3, 2, 4, 'chest'); at(14, -2); box(27.6, -1, 2.1, 2.1, 4.3, 'gift'); at(6, 16); box(11.5, 28.4, 2.1, 2.1, 3.4, 'drum');
  at(-15, -15); o(-28, -26.5, 2.7, 2.7, 5.6, 'pot'); spot(-30.2, -22.4); spot(-23.8, -29.6); at(-15, 15); o(-27, 26.6, 3.7, 3.3, 11, 'teddy'); spot(-22, 29.4); spot(-30.4, 21.4); at(8, 16); spot(20.5, 29.6); at(15, 0); spot(30.2, 4);
  // the new half of the room: a bookcase, a nutcracker, a snow globe and a fort
  at(0, 0); shelf(45, 27, 10); for (const [z, d, h, y] of [[20.5, 2.4, 12.6, 8], [33.6, 2.2, 12, 8], [32, 3.4, 19.8, 15], [22, 2.6, 26.4, 22]]) o(45.6, z, 1.7, d, h, 'tomes', y);
  o(19, -13, 2.3, 2.1, 13.5, 'nut'); spot(19, -16.6); o(-13, -19, 3.4, 3.4, 7.6, 'globe'); spot(-13, -24); spot(-8, -17);
  for (const x of [-1.5, 8.5]) o(x, 23, 1.8, 1.8, 6, 'tower'); o(3.5, 23, 6.8, 1.8, 8, 'lintel', 6); spot(-1.5, 26.6); spot(8.5, 26.4); o(-25, 25, 3.6, 3.2, 6.6, 'gift').c = 1; o(-20, 27.6, 1.7, 1.7, 3.4, 'gift').c = 3; spot(-25.6, 30); spot(-19, 23.6); box(22, 10, 2.1, 2.1, 4.3, 'gift'); box(-34, 32, 2.1, 2.1, 3.4, 'drum'); o(-42.5, 24.5, 1.1, 1.1, 30, 'lampfoot'); spot(-45, 28); o(31, -3, 2.2, 2.2, 4.4, 'top'); spot(33.6, -5.6); spot(45, 12.6); spot(-45, -20);
  pad(-37.6, -18.4, 21.5); route(-42.5, -13.4, 4.8, 1.5, 9.2, [-37.6, -18.4, 0], [-41, -13.6, 9.2]); spot(-44, -13.4, 9.2, M.routes.length - 1); pad(39.4, 27, 26); const s1 = route(45, 27, 2.8, 9.6, 15, [39.4, 27, 0], [43.4, 26.6, 15]); spot(45.4, 23, 15, s1); spot(43.6, 36, 15, s1); pad(14.6, -40, 26.4); const s2 = route(0, -45, 10.8, 3.5, 15.8, [14.6, -40, 0], [8.8, -43.6, 15.8]); spot(8.6, -46.6, 15.8, s2); spot(-3, -43, 15.8, s2); for (const [x, w, d, h] of [[0, 1, 1, 19.6], [-6, 1.2, 1.2, 20.6], [5.5, 2.2, .4, 21.7]]) o(x, -45, w, d, h, 'ghost', 15.8); pad(3.5, 17.6, 20.6); const s3 = route(3.5, 23, 6.8, 1.8, 8, [3.5, 17.6, 0], [3.5, 22.8, 8]); spot(8.6, 23, 8, s3);
  M.exits.push({ x: 10, z: 45.2, a: Math.PI }, { x: 0, z: -40, a: 0 }); cellar(27, 21, 45, 29.6, 28, -1); spot(45.6, 34.6, 28, M.topR);
  }
  function kitchen() {
    // the worktop along the wall, with drawers pulled out like a staircase
    at(0, -16); o(-18.5, -28.6, 12.7, 3.4, 14, 'cab'); o(18, -28.6, 12.2 - .2, 3.4, 14, 'cab'); for (let i = 0; i < 6; i++) o(-28.4 + i * 3.8, -23.6, 1.7, 1.7, 2.05 * (i + 1), 'drawer', Math.max(0, 2.05 * (i + 1) - 1.7)).c = i;
    at(0, -16); o(-20, -29.4, 2.4, 1.6, 19, 'toaster', 14); route(-18.5, -28.6, 12.7, 3.4, 14, [-28.4, -20, 0], ...Array.from({ length: 6 }, (_, i) => [-28.4 + i * 3.8, -23.7, 2.05 * (i + 1)]), [-9.4, -27.4, 14]); spot(-25.5, -29.6, 14, 0); spot(-15.8, -30.2, 14, 0);
    // the oven: you can walk in
    at(0, -16); o(-5.4, -28.6, .7, 3.4, 14, 'stove'); o(5.4, -28.6, .7, 3.4, 14, 'stove'); o(0, -28.6, 6.1, 3.4, 14, 'stovetop', 7.6); o(0, -28.9, 4.7, 2.9, 4.5, 'rack', 4.1); spot(-3.4, -30.2); spot(3.4, -30.2);
    // the fridge left open
    at(16, -8); o(31.2, -16, .7, 7, 24, 'fridge'); for (const z of [-22.4, -9.6]) o(27.4, z, 4.4, .6, 24, 'fridge'); o(27.8, -16, 4, 6, 7.4, 'shelf', 6.8); o(27.6, -16, 4.2, 6.6, 24, 'fridgetop', 21); o(20.5, -8.6, 3, .5, 22, 'fdoor'); o(28.6, -20.2, 1.7, 1.5, 5.6, 'milk'); o(28.2, -12, 1.9, 1.6, 2.05, 'cheese'); spot(30, -17.6); spot(30, -14.6); spot(20.5, -6.8);
    // the table, reached from a chair
    at(0, 0); o(0, 4, 9, 6, 9, 'ktable', 8); for (const x of [-7.9, 7.9]) for (const z of [-.9, 8.9]) o(x, z, .75, .75, 8, 'kleg');
    for (const [x, d] of [[-14, 1], [15, -1]]) { o(x, 4, 3, 3, 5.5, 'chair', 4.8); for (const a of [-1, 1]) for (const c of [-1, 1]) o(x + a * 2.5, 4 + c * 2.5, .4, .4, 4.8, 'cleg'); o(x - d * 2.7, 4, .35, 3, 14, 'cback', 5.5); }
    o(-13.6, -2.4, 1.6, 1.6, 2.05, 'tin').c = 0; o(-10, -1.2, .01, .01, .01, 'none'); o(-14, -.9 + .3, 1.5, 1.5, 0.01, 'none'); o(-17.6, -1.6, 1.6, 1.6, 4, 'tin').c = 1; o(-11.6, 4.6, 1.2, 1.7, 7.4, 'cook', 5.5);
    route(0, 4, 9, 6, 9, [-10.6, -2.6, 0], [-13.6, -2.4, 2.05], [-17.2, -1.4, 4], [-15, 2.4, 5.5], [-11.8, 4.4, 7.4], [-7.6, 4.4, 9]); box(4.4, 6, 2, 2, 3.8, 'teapot', 9); o(-1.6, 1.4, 2.6, 2.6, 12.8, 'cake', 9); spot(3.4, -.6, 9, 1); spot(7.6, .2, 9, 1); spot(-5, 0); spot(5, 8.4);
    // on the floor
    at(-9, -9); box(-19.5, -10, 2.9, 2.9, 4.6, 'pot'); at(16, 6); box(28, 6.5, 2.6, 2.6, 6, 'bin'); at(4, -10); box(11, -17.5, 2.3, 2.3, 4, 'jar'); at(-16, -10); box(-28.6, -9, 2.3, 2.6, 5.5, 'bag'); at(4, 15); box(12, 28, 2.5, 2.5, 3.4, 'toque'); at(-13, 16); box(-23, 28.4, 3.2, 2.4, 4.2, 'carton');
    at(12, 12); o(23.5, 24, 5.2, 4, 5, 'cat'); spot(30, 27); spot(23.5, 29.6); spot(15.4, 27.4); at(12, 10); o(12.5, 17.6, 2.2, 2.2, 1.3, 'bowl'); at(-16, -6); o(-27.6, 14.5, 3, 2.6, 7, 'flour'); o(-26.8, 8.9, 2.4, 2.2, 5.2, 'flour'); spot(-30.4, 18.6); spot(-30, 11.7); spot(-30.2, 6);
    at(-6, 8); o(-6, 24.4, 5.4, 1.1, 2.2, 'pin'); spot(-6, 27); at(-4, 14); o(3.4, 27.6, 1.9, 1.9, 3.9, 'apple').c = 0; at(-8, 4); o(-14.6, 21, 1.8, 1.8, 3.6, 'apple').c = 1; spot(-14.6, 24); at(-4, 14); spot(3.4, 30.4); at(-6, -10); o(-4, -13.6, 1.7, 2.4, 3.4, 'mitt'); spot(-4, -17); at(0, -16); spot(9, -23.6); spot(16, -23.4); at(16, 2); spot(30, 1.6); at(10, 2); o(20, 14.5, 2.2, 1.6, 6, 'cereal'); spot(20.4, 17.4); o(-20, 5, .01, .01, .01, 'none'); at(8, -4); o(9.6, -11, 2.4, 1.4, 5, 'egg'); spot(12.8, -11.4); spot(9, -13.6); at(-8, 8); o(-24.5, 22, 1.7, 1.7, 4.4, 'jam'); spot(-27.4, 22.8); at(0, 0); spot(33, -39.5);
    at(0, 0); o(-39.4, -44.6, 8.2, 3.4, 14, 'cab'); o(38.8, -44.6, 8.8, 3.4, 14, 'cab'); shelf(-45, 30, 10); for (const [z, d, h, y] of [[24, 2.6, 12.4, 8], [36, 2.6, 12.4, 8], [35, 3, 19.4, 15], [25, 2.4, 26, 22]]) o(-45.6, z, 1.6, d, h, 'plates', y); M.obs[M.obs.length - 1].c = 1;
    o(24, -14, 2.6, 2.6, 9, 'grater'); spot(27.6, -15); o(-20, 14, 3, 2.2, 7.5, 'house'); spot(-20, 17.4); spot(-24.4, 14); o(33, 22, 2.4, 2.4, 6.6, 'pepper'); spot(36.4, 21); o(24, 10, 1.8, 1.8, 3.6, 'apple').c = 1; spot(24, 13); o(-34, -2, 2.6, 2.6, 5, 'cupcake'); spot(-37.4, -3); box(-28, -28, 2.3, 2.3, 4, 'jar'); box(8, -28, 2.9, 2.9, 4.6, 'pot'); box(-20, 40, 2.3, 2.6, 5.5, 'bag'); o(22, 41, 2.2, 1.6, 6, 'cereal'); spot(22.6, 44); spot(-45, 14); spot(45, 34); spot(-45, 44);
    pad(16, -36.4, 25.4); const s1 = route(18, -44.6, 12, 3.4, 14, [16, -36.4, 0], [16, -43, 14]); spot(25, -45.6, 14, s1); spot(38, -45, 14, s1); pad(-39.6, 30, 26); const s2 = route(-45, 30, 2.8, 9.6, 15, [-39.6, 30, 0], [-43.4, 30, 15]); spot(-45.4, 28, 15, s2); spot(-43.6, 21.6, 15, s2); pad(1, 14.4, 22); const s3 = route(0, 4, 9, 6, 9, [1, 14.4, 0], [1, 8.6, 9]); spot(-7, 8.4, 9, s3); pad(36.4, -24, 20); for (const [z, w, h] of [[-27, 1.3, 10.7], [-21.4, 1.4, 9]]) o(43.8, z, w, 1.3, h, 'ghost', 7.4); const s4 = route(43.8, -24, 4, 5.6, 7.4, [36.4, -24, 0], [41.2, -24.2, 7.4]); spot(46.4, -24.2, 7.4, s4); spot(41, -19.4, 7.4, s4);
    M.exits.push({ x: 10, z: 45.2, a: Math.PI }, { x: -45.2, z: 2, a: Math.PI / 2 }); cellar(19, 25, 43.6, -24, 24, -1); spot(45, -28.6, 24, M.topR);
    M.obs = M.obs.filter(b => b.k !== 'none');
  }
  const N = M.N, w = M.walk = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { const x = i % N - N / 2 + .5, z = (i / N | 0) - N / 2 + .5; w[i] = Math.abs(x) > M.half || Math.abs(z) > M.half ? 0 : M.obs.some(b => { if (b.y0 >= TALL || b.h <= STEP) return false; const dx = Math.max(0, Math.abs(x - b.x) - b.hw), dz = Math.max(0, Math.abs(z - b.z) - b.hd); return hyp(dx, dz) < .56; }) ? 0 : 1; }
  M.floor = { obs: M.obs.filter(b => b.y0 < TALL && b.h > STEP) };
  // where sweets can lie in the dark: hiding places, high places and open floor
  const f = flow(M, M.start[0], M.start[1]); for (const q of M.spots) M.sweets.push({ x: q.x, z: q.z, y: q.y, r: q.r }); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const c = cellOf(M, i * 10.4, j * 10.4); if (M.walk[c] && f[c] < 1e5) M.sweets.push({ x: c % N - N / 2 + .5, z: (c / N | 0) - N / 2 + .5, y: 0, r: null }); } M.sweets = M.sweets.filter(q => q.y || q.r != null || !M.ports.some(p => hyp(p.x - q.x, p.z - q.z) < 2.2)); return M;
}
const bound = (m, o, r) => { const C = m.cave; if (o.x > 56) { o.x = clamp(o.x, C.x - C.hw + r, C.x + C.hw - r); o.z = clamp(o.z, C.z - C.hd + r, C.z + C.hd - r); } else { const h = 48 - r; o.x = clamp(o.x, -h, h); o.z = clamp(o.z, -h, h); } };
/* the disguise game: ordinary-looking objects all over the floor. The same number gives the same objects on every phone. */
function decoys(m, n) { const rnd = dice(n * 31 + 7), L = m.sweets.filter(q => !q.y && q.r == null && q.x < 50), out = []; for (let i = 0; i < 900 && out.length < DECOYS; i++) { const q = L[Math.floor(rnd() * L.length)], x = q.x + (rnd() - .5) * 7, z = q.z + (rnd() - .5) * 7; if (!m.walk[cellOf(m, x, z)] || blocked(m.floor, x, z, x + .01, z, 1.1) || m.ports.concat(m.pads).some(p => hyp(p.x - x, p.z - z) < 3) || out.some(o => hyp(o.x - x, o.z - z) < 3.7)) continue; out.push({ id: out.length, x, z, k: 1 + Math.floor(rnd() * LOOKS), a: rnd() * 6.283 }); } return out; }
/* one step of walking, jumping, landing and bumping your head. The phones use the same code to predict your own moves. */
function stroll(m, o, mx, mz, s, dt) {
  const k = 1 - Math.exp(-(o.gr ? 24 : 9) * dt); o.vx += (mx * s - o.vx) * k; o.vz += (mz * s - o.vz) * k; o.x += o.vx * dt; o.z += o.vz * dt; o.y = o.y || 0; o.vy = o.vy || 0;
  for (const b of m.obs) { if (b.y0 >= o.y + TALL || b.h <= o.y + STEP) continue; const cx = clamp(o.x, b.x - b.hw, b.x + b.hw), cz = clamp(o.z, b.z - b.hd, b.z + b.hd), dx = o.x - cx, dz = o.z - cz, d = hyp(dx, dz); if (d >= .5) continue; if (d > 1e-4) { o.x = cx + dx / d * .5; o.z = cz + dz / d * .5; } else { const px = b.hw - Math.abs(o.x - b.x), pz = b.hd - Math.abs(o.z - b.z); if (px < pz) o.x = b.x + (o.x < b.x ? -1 : 1) * (b.hw + .5); else o.z = b.z + (o.z < b.z ? -1 : 1) * (b.hd + .5); } }
  bound(m, o, .8); let g = 0, top = 99; for (const b of m.obs) { if (Math.abs(o.x - b.x) > b.hw + .28 || Math.abs(o.z - b.z) > b.hd + .28) continue; if (b.h <= o.y + STEP + .03) g = Math.max(g, b.h); else if (b.y0 >= o.y + TALL - .1) top = Math.min(top, b.y0); }
  o.jb = Math.max(0, (o.jb || 0) - dt); if (o.jb > 0 && o.gr) { o.vy = JUMP; o.jb = 0; o.gr = false; } o.vy -= FALL * dt; let y = o.y + o.vy * dt; if (y + TALL + .05 > top && o.vy > 0) { y = Math.max(o.y, top - TALL - .05); o.vy = 0; }
  if (o.vy <= 0 && (y <= g || (o.gr && g > y - STEP))) { y = g; o.vy = 0; o.gr = true; } else o.gr = false; o.y = y;
  if (o.gr && y > .3 && y < .5) for (const p of m.pads) if (hyp(o.x - p.x, o.z - p.z) < p.r) { o.vy = p.v; o.gr = false; o.jb = 0; o.bo = (o.bo | 0) + 1; }
  o.tp = Math.max(0, (o.tp || 0) - dt); if (!o.tp) for (const p of m.ports) if ((!p.h || mx * p.fx + mz * p.fz < -.3) && Math.abs(o.y - p.y) < 1.4 && hyp(o.x - p.x, o.z - p.z) < .95) { const q = m.ports[p.to]; o.x = q.x + q.fx * 1.8; o.z = q.z + q.fz * 1.8; o.y = q.y; o.vy = 0; o.vx = q.fx * 4; o.vz = q.fz * 4; o.gr = true; o.tp = .6; o.px = (o.px | 0) + 1; o.pt = p.to; break; }
}
/* how far along a straight line in space until something is in the way (1 = clear) */
function ray3(m, x0, Y0, z0, x1, Y1, z1, pad) { let best = 1; for (const b of m.obs) { let t0 = 0, t1 = 1, ok = true; for (const [s, d, lo, hi] of [[x0, x1 - x0, b.x - b.hw - pad, b.x + b.hw + pad], [z0, z1 - z0, b.z - b.hd - pad, b.z + b.hd + pad], [Y0, Y1 - Y0, b.y0 - pad, b.h + pad]]) { if (Math.abs(d) < 1e-6) { if (s < lo || s > hi) { ok = false; break; } continue; } let a = (lo - s) / d, e = (hi - s) / d; if (a > e) [a, e] = [e, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, e); if (t0 > t1) { ok = false; break; } } if (ok && t0 < best) best = t0; } return best; }
const smoky = (m, a, b) => { for (const s of m.smk || []) { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, k = clamp(((s.x - a.x) * dx + (s.z - a.z) * dz) / l, 0, 1); if (hyp(a.x + dx * k - s.x, a.z + dz * k - s.z) < SMOKE && Math.abs((a.y || 0) + ((b.y || 0) - (a.y || 0)) * k - s.y) < 4) return true; } return false; };
const sees = (m, a, b) => !smoky(m, a, b) && ray3(m, a.x, (a.y || 0) + 1.5, a.z, b.x, (b.y || 0) + 1.2, b.z, 0) >= 1;
const cellOf = (m, x, z) => { const N = m.N, h = N / 2; let i = clamp(Math.floor(x + h), 0, N - 1), j = clamp(Math.floor(z + h), 0, N - 1), b = -1, bd = 40; if (m.walk[j * N + i]) return j * N + i; for (let q = -6; q <= 6; q++) for (let k = -6; k <= 6; k++) { const a = i + q, c = j + k; if (a < 0 || c < 0 || a >= N || c >= N || !m.walk[c * N + a]) continue; const d = hyp(a - h + .5 - x, c - h + .5 - z); if (d < bd) { bd = d; b = c * N + a; } } return b < 0 ? j * N + i : b; };
function flow(m, x, z) { // walking distance from everywhere to one place
  const N = m.N, t = cellOf(m, x, z); let f = m.flows.get(t); if (f) return f; f = new Float32Array(N * N).fill(1e6); f[t] = 0; let q = [t]; while (q.length) { const n = []; for (const c of q) { const i = c % N, j = c / N | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= N || v >= N) continue; const e = v * N + u; if (!m.walk[e] || (a && b && (!m.walk[j * N + u] || !m.walk[v * N + i]))) continue; const d = f[c] + (a && b ? 1.414 : 1); if (d < f[e] - .01) { f[e] = d; n.push(e); } } } q = n; } if (m.flows.size > 60) m.flows.delete(m.flows.keys().next().value); m.flows.set(t, f); return f;
}
/* night mode: 2 = caught in the beam, 1 = grazed by its edge */
/* the giant game, evened out by number of players: seconds, giant's speed. A reveal lasts 3 s, every 30 s. */
const GEANT = { time: [66, 80, 94, 125, 146, 150, 150], sp: [7.4, 7.2, 7.9, 8.2, 8.5, 9, 9.5], cd: [1.6, 2, 1.6, 1.5, 1.4, 1.15, .95], free: [2.5, 1.8, 2.2, 2.5, 2.8, 3.6, 4.4] }, giN = n => Math.max(2, Math.min(8, n)) - 2, giT = n => GEANT.time[giN(n)], REVEAL = [30, 3], GNAW_CD = 14;
const SMOKE = 2.9, GAD_T = 60, LOOKS = 6, DECOYS = 40, EXIT_T = 2, BEAM = 28, CORE = .43, EDGE = .74;
function torch(m, p, q) { const x = q.x - p.x, y = (q.y || 0) + 1 - (p.y || 0) - 1.6, z = q.z - p.z, d = Math.hypot(x, y, z) || 1; if (d > BEAM) return 0; const c = Math.cos(p.lp || 0), a = Math.acos(clamp((Math.sin(p.ly) * c * x + Math.sin(p.lp || 0) * y + Math.cos(p.ly) * c * z) / d, -1, 1)); if (a > EDGE && d > 1.6) return 0; if (!sees(m, p, q)) return 0; return a < CORE || d <= 1.6 ? 2 : 1; }
const pathLen = (m, x, z, X, Z) => flow(m, X, Z)[cellOf(m, x, z)];
const nearHideBox = (m, x, z, y) => { let b = null, bd = 1.15; for (const q of m.boxes) { if (Math.abs((y || 0) - q.y) > 1.7) continue; const d = hyp(Math.max(0, Math.abs(q.x - x) - q.hw), Math.max(0, Math.abs(q.z - z) - q.hd)); if (d < bd) { bd = d; b = q; } } return b; };
/* Survival: a frozen lake of six-sided tiles. Every tile has a break time worked out from the seed,
   so all phones know which ice goes next without sending anything. */
/* Survival, second place: Santa's workshop. A moving belt runs round the middle and the floor drops into hot caramel, tile by tile. */
const grid = (M) => { for (const a of M.tiles) { a.nb = []; for (const b of M.tiles) { if (a === b) continue; const x0 = Math.max(a.x - a.hw, b.x - b.hw), x1 = Math.min(a.x + a.hw, b.x + b.hw), z0 = Math.max(a.z - a.hd, b.z - b.hd), z1 = Math.min(a.z + a.hd, b.z + b.hd); if (x1 - x0 > -.05 && z1 - z0 > -.05 && (x1 - x0 > 1.2 || z1 - z0 > 1.2)) a.nb.push([b, (x0 + x1) / 2, (z0 + z1) / 2]); } } return M; };
const dice = seed => { let r = (seed || 1) * 48271 % 2147483647 || 1; return () => (r = r * 16807 % 2147483647) / 2147483647; };
function props(M, list, boxes) { for (const [x, z, hw, hd, h, k] of list) M.all.push({ x, z, hw, hd, h, k, bt: (tileAt(M, x, z) || { bt: 0 }).bt }); let id = 0; for (const [x, z] of boxes) M.all.push({ x, z, hw: .75, hd: .75, h: 1.15, k: 'box', id: id++, bt: tileAt(M, x, z).bt }); M.boxes = id; return M; }
const CELL = 3.9;
function makeWorkshop(seed) {
  const rnd = dice(seed), tiles = [], hole = new Set(); while (hole.size < 3) hole.add(Math.floor(rnd() * 8)); let n2 = 0;
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const c = Math.max(Math.abs(i), Math.abs(j)); if (c === 5 && Math.abs(i) === 5 && Math.abs(j) === 5) continue; const T = { x: i * CELL, z: j * CELL, hw: CELL / 2, hd: CELL / 2, i, j, d: c * CELL }; T.bt = c === 0 ? 177 : c === 1 ? 150 + rnd() * 22 : c === 2 ? 122 + rnd() * 26 : c === 3 ? 86 + rnd() * 30 : c === 4 ? 50 + rnd() * 34 : 18 + rnd() * 34; if (c === 2 && (i === 0 || j === 0 || Math.abs(i) === Math.abs(j))) { if (hole.has(n2++)) T.bt = 45 + rnd() * 40; } if (c === 4 && rnd() < .14) T.bt = 28 + rnd() * 20;
    if (c === 3) T.belt = i === 3 && j < 3 ? [0, 1] : j === 3 && i > -3 ? [-1, 0] : i === -3 && j > -3 ? [0, -1] : [1, 0]; tiles.push(T); }
  const M = grid({ L: 52, W: 52, hx: 0, arc: 0, surv: 1, place: 1, tiles, all: [], obs: [] }), q = CELL; return props(M, [[q, q * 2, .75, .75, 1.5, 'cube'], [-q, -q * 2, .75, .75, 1.5, 'cube'], [q * 2, -q, .75, .75, 1.3, 'reel'], [-q * 2, q, .75, .75, 1.3, 'reel'], [q * 4, q * 2, 1.4, .7, 1.2, 'toolbox'], [-q * 4, -q * 2, 1.4, .7, 1.2, 'toolbox'], [-q * 2, q * 4, .7, 1.4, 1.2, 'toolbox'], [q * 2, -q * 4, .7, 1.4, 1.2, 'toolbox']],
    [[0, -q], [q, 0], [-q, q * .9], [q * 2, q * 2], [-q * 2, -q * 2], [q * 4, 0], [-q * 4, 0], [0, q * 4], [0, -q * 4], [q * 4, -q * 4], [-q * 4, q * 4], [q * 5, q * 3], [-q * 5, -q * 3], [q * 3 - .3, q * 5]]);
}
/* Third place: snowy roofs above the village. Whole houses sink one after the other, and the wind blows in gusts. */
function makeRoofs(seed) {
  const rnd = dice(seed), S = 15.4, tiles = [], shuffle = a => a.map(v => [rnd(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]), bt = {}, H = {}, roof = (i, j, hw, hd) => { const k = i + ',' + j, T = { x: i * S, z: j * S, hw, hd, d: Math.hypot(i, j) * S, k: 'roof', bt: bt[k] }; H[k] = T; tiles.push(T); };
  shuffle(['1,1', '1,-1', '-1,1', '-1,-1']).forEach((k, i) => { bt[k] = 34 + i * 17 + rnd() * 5; }); shuffle(['1,0', '-1,0', '0,1', '0,-1']).forEach((k, i) => { bt[k] = 104 + i * 15 + rnd() * 4; });
  roof(1, 1, 4.4, 4.2); roof(1, -1, 4.2, 4.6); roof(-1, 1, 4.3, 4.6); roof(-1, -1, 4.6, 4.2); roof(1, 0, 4.4, 5); roof(-1, 0, 4.8, 4.6); roof(0, 1, 5, 4.4); roof(0, -1, 4.6, 4.7);
  const c = 1.9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) tiles.push({ x: i * c * 2, z: j * c * 2, hw: c, hd: c, d: Math.hypot(i, j) * c, k: 'core', bt: i || j ? 157 + rnd() * 16 : 177 }); const core = { x: 0, z: 0, hw: c * 3, hd: c * 3, bt: 158 };
  const span = (a, b, early) => { const alongX = Math.abs(a.x - b.x) > 1, lo = alongX ? (a.x < b.x ? a : b) : a.z < b.z ? a : b, hi = lo === a ? b : a, end = Math.min(a.bt, b.bt) - early; if (alongX) { const x0 = lo.x + lo.hw, x1 = hi.x - hi.hw; tiles.push({ x: (x0 + x1) / 2, z: a.z, hw: (x1 - x0) / 2, hd: 1.75, d: Math.hypot((x0 + x1) / 2, a.z), k: 'bridge', ax: 1, bt: end }); } else { const z0 = lo.z + lo.hd, z1 = hi.z - hi.hd; tiles.push({ x: a.x, z: (z0 + z1) / 2, hw: 1.75, hd: (z1 - z0) / 2, d: Math.hypot(a.x, (z0 + z1) / 2), k: 'bridge', bt: end }); } };
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const e = rnd() < .5; span(H[i + ',' + j], H[i + ',0'], e ? 11 : 0); span(H[i + ',' + j], H['0,' + j], e ? 0 : 11); } for (const k of ['1,0', '-1,0', '0,1', '0,-1']) span(H[k], core, 0);
  const M = grid({ L: 54, W: 54, hx: 0, arc: 0, surv: 1, place: 2, fall: 1, wind: Array.from({ length: 12 }, () => rnd() * 6.283), tiles, all: [], obs: [], spawn: [[S, S], [S, -S], [-S, S], [-S, -S], [S, 0], [-S, 0], [0, S], [0, -S], [3.4, 0], [-3.4, 0]] }); const R = [];
  for (const [i, j, u, v] of [[1, 1, 2.6, 2.4], [1, -1, 2.6, -2.8], [-1, 1, -2.6, 2.8], [-1, -1, -2.8, -2.4], [1, 0, 2.8, 2.9], [-1, 0, -3, -2.8], [0, 1, -3.1, 2.7], [0, -1, 2.8, -2.9]]) R.push([i * S + u, j * S + v, .8, .8, 1.9, 'chimney']);
  return props(M, R, [[0, 2.6], [0, -2.6], [S - 2.6, 2.6], [S - 2.6, -2.8], [-S + 2.6, -2.6], [-S + 2.6, 2.6], [2.8, S - 2.4], [-2.6, S - 2.4], [-2.6, -S + 2.6], [S - 2.2, S - 2.2], [S - 2.2, -S + 2.4], [-S + 2.2, S - 2.4], [-S + 2.4, -S + 2.2]]);
}
/* what carries you along at this spot and moment: belts, or gusts of wind (every 15 s, for 3.5 s) */
const DR = { x: 0, z: 0 }, GUST = 15, windAt = (m, t) => { if (!m.wind) return null; const n = Math.floor(t / GUST), u = t - n * GUST - (GUST - 3.5), warn = u > -1.6 && u <= 0; if (n < 0 || n >= m.wind.length || u < -1.6) return null; const a = m.wind[n], k = warn ? 0 : Math.min(1, u * 2, (3.5 - u) * 2); return { x: Math.sin(a), z: Math.cos(a), k: Math.max(0, k), warn }; };
function drift(m, x, z, t, o) { o.x = o.z = 0; if (m.place === 1) { const k = tileAt(m, x, z); if (k && k.belt && k.bt > t) { o.x = k.belt[0] * 2.1; o.z = k.belt[1] * 2.1; } } else if (m.wind) { const w = windAt(m, t); if (w) { o.x = w.x * w.k * 1.7; o.z = w.z * w.k * 1.7; } } return o; }
function makeSurv(seed) { const p = Math.abs(seed | 0) % 4, b = Math.floor(Math.abs(seed | 0) / 4) + 1; return p === 1 ? makeWorkshop(b) : p === 2 ? makeRoofs(b) : makeLake(b); }
/* next point to walk to, tile by tile, when the straight line crosses a gap */
function wayTo(m, p, x, z, t) {
  const a = tileAt(m, p.x, p.z), b = tileAt(m, x, z); if (!a || !b || a === b) return [x, z]; const l = hyp(x - p.x, z - p.z); let dry = true; for (let k = .8; k < l; k += .8) if (wetAt(m, p.x + (x - p.x) * k / l, p.z + (z - p.z) * k / l, t + k / 4.5 + .4)) { dry = false; break; } if (dry) return [x, z];
  const D = new Map([[b, 0]]), q = [b]; let hop = null; while (q.length) { q.sort((u, v) => D.get(v) - D.get(u)); const c = q.pop(); if (c === a) break; for (const [n, px, pz] of c.nb) { if (n.bt <= t + 1 && n !== a) continue; const d = D.get(c) + hyp(n.x - c.x, n.z - c.z); if (d < (D.get(n) ?? 1e9)) { D.set(n, d); if (!q.includes(n)) q.push(n); } } }
  let bd = 1e9; for (const [n, px, pz] of a.nb) { if (!D.has(n) || n.bt <= t + 1) continue; const d = D.get(n) + hyp(px - p.x, pz - p.z) + hyp(px - n.x, pz - n.z); if (d < bd) { bd = d; const u = n.x - a.x, v = n.z - a.z, near = hyp(px - p.x, pz - p.z) < 1.6, w = hyp(n.x - px, n.z - pz) || 1; hop = near ? [px + (n.x - px) / w * 1.8, pz + (n.z - pz) / w * 1.8] : [px, pz]; } } return hop || [x, z];
}
function makeLake(seed) {
  let r = (seed || 1) * 48271 % 2147483647 || 1; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, tiles = [];
  for (let q = -8; q <= 8; q++) for (let k = -12; k <= 12; k++) { const x = HEX * 1.5 * q, z = HEX * Math.sqrt(3) * (k + q / 2), d = Math.hypot(x, z); if (d > LAKE) continue; tiles.push({ x, z, d, bt: d < 1 ? 177 : Math.min(173, 20 + (1 - d / LAKE) * 148 + (rnd() - .5) * 15) }); }
  const M = { L: 52, W: 52, hx: 0, arc: 0, surv: 1, place: 0, tiles, all: [], obs: [] }, ring = (n, rad, off, f) => { for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; f(Math.sin(a) * rad, Math.cos(a) * rad, i); } };
  const add = (x, z, hw, hd, h, k) => M.all.push({ x, z, hw, hd, h, k, bt: (tileAt(M, x, z) || { bt: 0 }).bt });
  ring(4, 7.6, .78, (x, z, i) => add(x, z, i % 2 ? 1.5 : .65, i % 2 ? .65 : 1.5, 1.1, 'ice')); ring(6, 15.4, .3, (x, z, i) => i % 2 ? add(x, z, .55, .55, 1.2, 'cane') : add(x, z, 1.4, .65, 1.1, 'ice'));
  let id = 0; const box = (x, z) => M.all.push({ x, z, hw: .75, hd: .75, h: 1.15, k: 'box', id: id++, bt: tileAt(M, x, z).bt }); ring(3, 3.4, .5, box); ring(6, 11.4, 0, box); ring(5, 18.6, .31, box); M.boxes = id; return M;
}
function tileAt(m, x, z) { if (m.place) { for (const t of m.tiles) if (Math.abs(x - t.x) <= t.hw && Math.abs(z - t.z) <= t.hd) return t; return null; } let b = null, bd = HEX * HEX; for (const t of m.tiles) { const dx = t.x - x, dz = t.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = t; } } return b; }
const wetAt = (m, x, z, t) => { const k = tileAt(m, x, z); return !k || k.bt <= t; };
/* "Le Géant": the same rooms without the cellar, plus a second walking grid for somebody three times as big */
const G_T = 150, BIG = 3, G_R = 1.5, G_TALL = 5.4, G_STEP = 2.3, NET_R = 2.7, NET_V = 40, CAGE = 3, HOLES = 6, giants = [];
function giantRoom(w) {
  const M = makeRoom(w); let g = giants[w]; if (!g) { const N = M.N, k = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { const x = i % N - N / 2 + .5, z = (i / N | 0) - N / 2 + .5; k[i] = Math.abs(x) > 46 || Math.abs(z) > 46 ? 0 : M.obs.some(b => b.y0 < G_TALL && b.h > G_STEP && hyp(Math.max(0, Math.abs(x - b.x) - b.hw), Math.max(0, Math.abs(z - b.z) - b.hd)) < G_R + .12) ? 0 : 1; }
    const f = flow(Object.assign({}, M, { walk: k, flows: new Map() }), M.start[0], M.start[1]); for (let i = 0; i < N * N; i++) if (f[i] > 1e5) k[i] = 0; let cage = null, bd = 1e9; for (let i = 0; i < N * N; i++) { const x = i % N - N / 2 + .5, z = (i / N | 0) - N / 2 + .5, d = hyp(x - M.start[0], z - M.start[1]); if (d < bd && d > 5 && !M.obs.some(b => b.y0 < 6 && hyp(Math.max(0, Math.abs(x - b.x) - b.hw), Math.max(0, Math.abs(z - b.z) - b.hd)) < CAGE + 1.6)) { bd = d; cage = { x, z }; } } g = giants[w] = { walk: k, cage: cage || { x: M.start[0], z: M.start[1] } }; }
  const ok = q => q.x < 56 && q.r !== M.caveR && q.r !== M.topR; return Object.assign({}, M, { gi: 1, ports: [], holes: [], cage: g.cage, spots: M.spots.filter(ok), sweets: M.sweets.filter(ok), big: { N: M.N, walk: g.walk, flows: new Map() } });
}
/* one step of the giant: strides over small things, bumps into furniture, never uses passages */
function march(m, o, mx, mz, s, dt) {
  const k = 1 - Math.exp(-(o.gr ? 12 : 6) * dt); o.vx += (mx * s - o.vx) * k; o.vz += (mz * s - o.vz) * k; o.x += o.vx * dt; o.z += o.vz * dt; o.y = o.y || 0; o.vy = o.vy || 0; for (const b of m.obs) { if (b.y0 >= o.y + G_TALL || b.h <= o.y + G_STEP) continue; const cx = clamp(o.x, b.x - b.hw, b.x + b.hw), cz = clamp(o.z, b.z - b.hd, b.z + b.hd), dx = o.x - cx, dz = o.z - cz, d = hyp(dx, dz); if (d >= G_R) continue; if (d > 1e-4) { o.x = cx + dx / d * G_R; o.z = cz + dz / d * G_R; } else { const px = b.hw - Math.abs(o.x - b.x), pz = b.hd - Math.abs(o.z - b.z); if (px < pz) o.x = b.x + (o.x < b.x ? -1 : 1) * (b.hw + G_R); else o.z = b.z + (o.z < b.z ? -1 : 1) * (b.hd + G_R); } }
  const h = 48 - 1.8; o.x = clamp(o.x, -h, h); o.z = clamp(o.z, -h, h); let g = 0; for (const b of m.obs) if (Math.abs(o.x - b.x) < b.hw + .7 && Math.abs(o.z - b.z) < b.hd + .7 && b.h <= o.y + G_STEP && b.y0 < o.y + G_TALL) g = Math.max(g, b.h);
  o.jb = Math.max(0, (o.jb || 0) - dt); if (o.jb > 0 && o.gr) { o.vy = 11; o.jb = 0; o.gr = false; } if (o.gr && g >= o.y - .01) { o.y += Math.min(g - o.y, 14 * dt); o.vy = 0; } else { o.vy -= FALL * dt; o.y += o.vy * dt; o.gr = false; if (o.y <= g && o.vy <= 0) { o.y = g; o.vy = 0; o.gr = true; } }
}
/* where a hole would come out: straight through the thing in front of you */
function boreAt(m, p) {
  const ax = Math.sin(p.ang), az = Math.cos(p.ang), X = Math.abs(ax) > Math.abs(az), dx = X ? Math.sign(ax) : 0, dz = X ? 0 : Math.sign(az), y = p.y || 0; let b = null, bd = 1.5; for (const o of m.obs) { if (o.y0 > y + .6 || o.h < y + 2 || o.k === 'pad') continue; const side = X ? Math.abs(p.z - o.z) - o.hd : Math.abs(p.x - o.x) - o.hw, gap = X ? (o.x - p.x) * dx - o.hw : (o.z - p.z) * dz - o.hd; if (side < .2 && gap > -.2 && gap < bd) { bd = gap; b = o; } } if (!b) return null;
  let face = X ? b.x - dx * b.hw : b.z - dz * b.hd, back = X ? b.x + dx * b.hw : b.z + dz * b.hd; for (let i = 0; i < 7; i++) { const e = X ? { x: back + dx * 1.8, z: p.z } : { x: p.x, z: back + dz * 1.8 }; if (Math.abs(e.x) > 46.5 || Math.abs(e.z) > 46.5) return null; const h = m.obs.find(o => o.y0 < y + TALL && o.h > y + STEP && Math.abs(e.x - o.x) < o.hw + .52 && Math.abs(e.z - o.z) < o.hd + .52); if (!h) break; const n = X ? h.x + dx * h.hw : h.z + dz * h.hd; if ((n - back) * (X ? dx : dz) < .01 || i === 6) return null; back = n; } if (Math.abs(back - face) > 16) return null;
  const at = (v, s) => ({ x: X ? v + dx * s * .12 : p.x, z: X ? p.z : v + dz * s * .12, y, fx: dx * s, fz: dz * s, h: 1 }); return [at(face, -1), at(back, 1)];
}
function makeMap(size, seed) {
  if (size === HIDE) return ((seed | 0) & 6) === 6 ? giantRoom((seed | 0) & 1) : makeRoom((seed | 0) & 1);
  if (size === SURV) return makeSurv(seed);
  const big = size > 3, L = big ? 39 : 33, W = big ? 22 : 18, h = [], place = [0, 1, 2, 0][Math.abs(seed | 0) % 4], hx = L / 2 - 2.6;
  const add = (x, z, hw, hd, ht, k) => { h.push({ x, z, hw, hd, h: ht, k }); if (x || z) h.push({ x: -x, z: -z, hw, hd, h: ht, k }); };
  if (place === 1) { add(-5.2, big ? 5.4 : 4.4, 1.2, .6, 1.1, 'ice'); add(-5.2, big ? -5.4 : -4.4, 1.2, .6, 1.1, 'ice'); if (big) add(0, 7.6, .7, .7, 1.5, 'gift'); }
  else if (place === 2) { add(-4.6, big ? 5 : 4, .85, .85, 1.7, 'chimney'); add(-4.6, big ? -5 : -4, .85, .85, 1.7, 'chimney'); if (big) add(0, 7.9, 1.5, .6, 1.1, 'ice'); }
  else if (big) {
    add(-6.6, 4.8, .9, .9, 1.5, 'gift'); add(-6.6, -4.8, .9, .9, 1.5, 'gift2'); add(0, 7.4, 1.7, .7, 1.1, 'ice');
    add(-11.6, 7.6, .8, .8, 1.3, 'gift3'); add(-11.6, -7.6, .8, .8, 1.3, 'gift');
  } else {
    add(-5.4, 4.5, .9, .9, 1.5, 'gift'); add(-5.4, -4.5, .9, .9, 1.5, 'gift2'); add(0, 6.2, 1.6, .65, 1.1, 'ice');
  }
  return { L, W, hx, arc: big ? 7.4 : 6.6, obs: h, court: place, ice: place === 1, fx: [], tramp: place === 2 ? [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({ x: a * (hx - 5.4), z: b * W * .31, t: 0 })) : [] };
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
  if (map.hx) for (const s of [-1, 1]) { // hoop posts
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
  if (d < 3) c = .98; else if (d < map.arc) c = .86 - .3 * (d - 3) / (map.arc - 3); else c = .46 - .055 * (d - map.arc);
  if (d > map.arc + 6.5) return 0;
  if (foes.some(f => hyp(f.x - p.x, f.z - p.z) < 2.3)) c *= .55;
  if (mud) c *= .75; for (const e of map.fx || []) { if (e.k === 1 && e.team === p.team) c = c * 1.3 + .12; if (e.k === 3 && e.team !== p.team) c = 0; } if (c === 0) return .01;
  return clamp(c, .1, .98);
}

const holesIn = s => (s.hl || []).map((h, i) => ({ x: h[0] / 50, z: h[1] / 50, y: h[2] / 50, fx: h[3], fz: h[4], to: i ^ 1, h: 1 }));
class Match {
  constructor(size, roster, level, seed) {
    this.size = size; this.surv = size === SURV; this.hide = size === HIDE; this.hd = HIDE_T; this.gi = this.hide && ((seed | 0) & 6) === 6; this.night = this.hide && !this.gi && ((seed | 0) & 2) > 0; this.dg = this.hide && !this.gi && ((seed | 0) & 4) > 0; this.seed = seed | 0; this.map = makeMap(size, seed); this.stars = []; this.boxHp = Array(this.map.boxes || 0).fill(1500); this.humans = roster.some(r => !r.bot); if (this.surv) this.melt(); this.level = level == null ? 1 : level;
    this.time = 0; this.clock = MATCH; this.ot = 0; this.phase = 'count'; this.pt = 5.8; this.score = [0, 0];
    this.pr = []; this.lobs = []; this.zones = []; this.mins = []; this.ev = []; this.eid = 1; this.oid = 1; this.last = -1;
    this.ball = { x: 0, y: .4, z: 0, vx: 0, vy: 0, vz: 0, h: -1, st: 0, lt: 0, by: -1 };
    const n = {};
    this.P = roster.map((r, i) => {
      const c = CHARS[r.c], p = { i, team: r.team, k: (n[r.team] = (n[r.team] || 0) + 1) - 1, c, ci: r.c, pw: 0, max: maxHp(size, c, 0), dcd: 0, mom: 0, rank: 0, bot: !!r.bot, name: r.n, x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0, ang: 0, hp: maxHp(size, c, 0), ammo: 3, sup: 0, tr: 3, trT: 0, cd: 0, ack: 0, hitT: -9, combo: 0, pts: 0, ko: 0, dmg: 0, until: {}, in: { mx: 0, mz: 0 }, acts: [], ai: {} };
      return p;
    });
    this.place(false); if (this.hide) { this.clock = huntT(this.P.length, this.night ? 1 : this.dg ? 2 : 0); const s = this.P[Math.floor(Math.random() * this.P.length)]; for (const p of this.P) { p.sk = p === s ? 1 : 0; p.box = -1; p.ct = p.sk ? 0 : -1; } if (this.night) { this.got = 0; this.open = false; this.goal = this.even('goal'); this.sw = []; } this.map.smk = []; if (this.dg) { this.dec = decoys(this.map, this.seed >> 3); this.gone = []; } if (this.gi) { this.clock = giT(this.P.length); this.sw = []; this.rv = REVEAL[0]; this.nets = []; for (const p of this.P) Object.assign(p, { cg: 0, inv: 0, gn: 0, rs: 0, nt: 0, ly: 0, lp: 0 }); } for (const p of this.P) { p.gd = this.gi ? 4 : this.dg ? 3 : 1 + Math.floor(Math.random() * 2); p.gcd = 0; p.dis = 0; p.lk = 1 + Math.floor(Math.random() * LOOKS); p.miss = 0; p.ly = p.ang; p.lp = 0; p.warn = 0; p.y = 0; p.vy = 0; p.gr = true; } }
  }
  place(keep) {
    for (const p of this.P) {
      const n = this.size, s = p.team ? 1 : -1;
      p.x = s * (p.k === 0 ? 3.2 : p.k < 3 ? 6.2 : 10); p.z = p.k === 0 ? 0 : (p.k % 2 ? 1 : -1) * (p.k < 3 ? 2.2 : 3.4);
      if (this.surv) { const a = p.i / this.P.length * Math.PI * 2 + .1; p.x = Math.sin(a) * 16.8; p.z = Math.cos(a) * 16.8; if (this.map.spawn) [p.x, p.z] = this.map.spawn[p.i % this.map.spawn.length]; }
      if (this.hide) { const a = p.i / this.P.length * 6.283; const [X, Z] = this.map.start; p.x = X + Math.sin(a) * 3.4; p.z = Z + Math.cos(a) * 2.6; p.ang = a; }
      if (n > 3 && p.k > 0 && p.k < 3) { p.x = s * 8.4; }
      p.vx = p.vz = p.kx = p.kz = 0; p.ang = this.hide ? p.ang : this.surv ? Math.atan2(-p.x, -p.z) : p.team ? -Math.PI / 2 : Math.PI / 2; p.hp = p.max; p.ammo = 3; p.dead = 0; p.dash = p.fling = p.jump = p.burrow = p.wind = p.dodge = null; p.dcd = 0; p.until = {}; p.acts = []; p.ai = {};
    }
    Object.assign(this.ball, { x: 0, y: 2.5, z: 0, vx: 0, vy: 0, vz: 0, h: -1, st: 0, lt: 0, by: -1, goal: null });
    this.pr = []; this.lobs = []; this.zones = []; this.mins = [];
  }
  has(p, k) { return (p.until[k] || 0) > this.time; }
  set(p, k, d) { if (k === 'slow' && p.ci === 1) return; if (k !== 'coco' && k !== 'shield' && k !== 'boost' && (this.has(p, 'coco') || this.has(p, 'shield'))) return; p.until[k] = Math.max(p.until[k] || 0, this.time + d); if ((k === 'stun' || k === 'air') && this.ball.h === p.i) this.drop(p); }
  even(k) { return even(k, this.P.length, this.fast); }
  emit(...a) { this.ev.push([this.eid++, ...a.map(v => typeof v === 'number' ? Math.round(v * 100) / 100 : v)]); this.ev[this.ev.length - 1].at = this.time; }
  alive(p) { return !p.dead; }
  hittable(p) { return !p.dead && !p.burrow; }
  foes(p) { return this.P.filter(q => q.team !== p.team && this.hittable(q)); }
  hurt(q, dmg, src, crit) {
    if (!this.hittable(q) || this.phase !== 'play') return false;
    if (this.has(q, 'dodge')) { this.emit('dod', q.i); return false; } if (this.has(q, 'coco') || this.has(q, 'shield')) { this.emit('blk', q.i); return false; }
    if (src && q.ci === 0 && Math.abs(angDiff(Math.atan2(src.x - q.x, src.z - q.z), q.ang)) < 1.2) dmg *= .8; if (src && src.ci === 6 && src.hp < src.max * .4) dmg *= 1.25; if (this.has(q, 'guard')) dmg *= .35;
    dmg = Math.round(dmg * HIT_IN(this.size) * (src ? 1 + src.pw * STAR_DMG : 1)); q.hp -= dmg; q.hitT = this.time;
    if (src) { src.dmg += dmg; src.hitT = this.time; src.sup = clamp(src.sup + dmg / SUPER_COST * (this.surv ? .95 : .85), 0, 1); if (src !== q && dmg > 50) { this.push(q, q.x - src.x, q.z - src.z, 1.4 + dmg / 330); this.set(q, 'stag', .16); } }
    this.emit('hit', q.i, dmg, crit ? 1 : 0, src ? src.i : -1);
    if (q.hp <= 0) {
      q.hp = 0; q.dead = 2.7; q.dash = q.fling = q.jump = q.wind = q.dodge = null; q.until = {}; if (src) { src.ko++; if (src.bot && Math.random() < .35) this.emote(src, 0); } if (this.surv) this.out(q);
      if (this.ball.h === q.i) this.drop(q);
      this.emit('ko', q.i, src ? src.i : -1);
    }
    return true;
  }
  /* ---- hide and seek ---- */
  sweet() { const L = this.map.sweets; for (let k = 0; k < 30; k++) { const i = Math.floor(Math.random() * L.length), q = L[i]; if (this.sw.includes(i) || this.sw.some(j => hyp(L[j].x - q.x, L[j].z - q.z) < 7 && Math.abs(L[j].y - q.y) < 3) || this.P.some(p => hyp(p.x - q.x, p.z - q.z) < 5)) continue; this.sw.push(i); return; } }
  stepNight(dt) {
    const m = this.map, S = this.P.filter(p => p.sk && !(p.frz > 0));
    for (const q of this.P) { if (q.sk || q.dead) { q.warn = 0; continue; } let w = 0; if (this.hd <= 0 && q.box < 0) for (const p of S) w = Math.max(w, torch(m, p, q)); q.warn = w; if (w === 2) q.litT = this.time; if (q.box >= 0) continue;
      for (const i of this.sw) { const c = m.sweets[i]; if (hyp(c.x - q.x, c.z - q.z) < 1.4 && Math.abs(c.y - q.y) < 1.7) { this.sw.splice(this.sw.indexOf(i), 1); this.got++; q.pts++; this.emit('sweet', q.i, i); if (this.hd <= 0) for (const p of S) if (p.bot && !p.ai.see && Math.random() < [.25, .5, .8][this.level]) p.ai.hint = { x: c.x, z: c.z }; if (this.got + this.sw.length < this.goal + 4 && !this.open) this.sweet(); if (this.got >= this.goal && !this.open && !this.tuto) { this.open = true; this.emit('exit'); } break; } }
      if (this.open) { const at = m.exits.some(e => hyp(e.x - q.x, e.z - q.z) < 2.4 && q.y < 1.5); q.ext = at ? (q.ext || 0) + dt : 0; if (q.ext >= EXIT_T) { q.dead = 99; q.ct = -2; q.warn = 0; this.emit('esc', q.i); } } }
  }
  gadget(p) { // the second button of a hider
    if (p.sk || p.frz > 0 || p.gcd > 0 || p.dead || this.tuto && !this.dg) return; const m = this.map;
    if (p.gd === 3) { p.lk = 1 + (p.lk + Math.floor(Math.random() * (LOOKS - 1))) % LOOKS; p.gcd = 4; if (p.dis) p.dis = p.lk; this.emit('poof', p.i); return; }
    p.gcd = GAD_T; if (p.gd === 1) { const tx = p.x + Math.sin(p.ang) * 17, tz = p.z + Math.cos(p.ang) * 17; let b = null, bd = 1e9; for (const q of m.sweets) if (!q.y && q.r == null) { const d = hyp(q.x - tx, q.z - tz); if (d < bd && hyp(q.x - p.x, q.z - p.z) > 9) { bd = d; b = q; } } if (!b) return; this.emit('lure', p.i, b.x, b.z); this.emit('bell', b.x, b.z, 0); for (const q of this.P) if (q.bot && q.sk && !q.ai.see && Math.random() < .6) { q.ai.hint = { x: b.x, z: b.z }; q.ai.go = null; } }
    else { m.smk.push({ x: p.x, y: p.y, z: p.z, t: 5 }); this.emit('smoke', p.i); }
  }
  touchObject(p) { // the seeker's hand in the disguise game
    if (this.hd > 0 || p.miss > 0 || p.tr <= 0) return; let b = null, bd = 2.3; for (const o of this.dec) if (!this.gone.includes(o.id) && p.y < 1) { const d = hyp(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; b = o; } } for (const q of this.P) if (!q.sk && q.dis && Math.abs(q.y - p.y) < 1.6) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } }
    if (!b) return; if (b.dis) { b.dis = 0; this.caught(b, p); } else { this.gone.push(b.id); p.tr--; p.miss = 1.6; this.emit('nope', b.id, p.i); }
  }
  interact(p) {
    if (p.frz > 0) return; if (this.dg) { if (p.sk) return this.touchObject(p); p.dis = p.dis ? 0 : p.lk; this.emit('poof', p.i); return; }
    if (!p.sk) { if (p.box >= 0) { const b = this.map.boxes[p.box]; p.box = -1; p.x = p.ex; p.z = p.ez; p.y = p.ey; p.vy = 0; p.vx = p.vz = 0; this.emit('out', b.id); return; } const b = nearHideBox(this.map, p.x, p.z, p.y); if (!b) return; if (this.P.some(q => q.box === b.id)) { this.emit('full', p.i); return; } p.ex = p.x; p.ez = p.z; p.ey = p.y; p.box = b.id; p.x = b.x; p.z = b.z; p.y = b.y; p.vx = p.vz = 0; this.emit('in', b.id, p.i); return; }
    if (this.hd > 0 || p.srch) return; const b = nearHideBox(this.map, p.x, p.z, p.y); if (b) { p.srch = { id: b.id, t: .7 }; this.emit('rummage', b.id, p.i); }
  }
  caught(q, p) { q.sk = 1; q.tr = 1; q.dis = 0; q.box = -1; q.frz = 2; q.srch = null; q.ct = Math.round(HUNT_T - this.clock); p.ko++; q.acts.length = 0; q.ai = {}; this.emit('caught', q.i, p.i); if (p.bot && Math.random() < .6) this.emote(p, 1); }
  /* ---- the giant ---- */
  jail(q, p) { if (q.cg || q.inv > 0 || q.sk) return; q.cg = 1; q.box = -1; q.gn = 0; q.rs = 0; q.ct = Math.round(G_T - this.clock); const c = this.map.cage, a = q.i * 2.4; q.x = c.x + Math.sin(a) * 1.5; q.z = c.z + Math.cos(a) * 1.5; q.y = 0; q.vx = q.vz = q.vy = 0; q.gr = true; p.ko++; q.acts.length = 0; q.ai = {}; this.emit('jail', q.i, p.i); if (p.bot && Math.random() < .5) this.emote(p, 0); }
  net(p) { if (this.hd > 0 || p.nt > 0) return; p.nt = GEANT.cd[giN(this.P.length)]; this.nets.push({ x: p.x + Math.sin(p.ly) * 1.6, y: p.y + 4.4, z: p.z + Math.cos(p.ly) * 1.6, dx: Math.sin(p.ly) * Math.cos(p.lp), dy: Math.sin(p.lp), dz: Math.cos(p.ly) * Math.cos(p.lp), o: p, t: 1.7 }); this.emit('net', p.i, p.ly, p.lp); }
  stepGiant(dt) {
    const m = this.map, c = m.cage; if (this.tuto) { this.hd = HIDE_T; } else if (this.hd > 0) { this.hd -= dt; if (this.hd <= 0) { this.hd = 0; this.emit('seek'); } } else this.clock = Math.max(0, this.clock - dt); if (this.sw.length < 7 && (this.swT = (this.swT || 0) - dt) < 0) { this.swT = 1.2; this.cookie(); }
    if (this.hd <= 0) { this.rv -= dt; if (this.rv <= 0 && this.rv + dt > 0) { this.emit('glow'); for (const p of this.P) if (p.sk && p.bot && !p.ai.see) { let b = null, bd = 1e9; for (const q of this.P) if (!q.sk && !q.cg) { const d = hyp(q.x - p.x, q.z - p.z) + Math.random() * 12; if (d < bd) { bd = d; b = q; } } if (b && Math.random() < [.55, .8, 1][this.level]) { p.ai.go = { x: b.x, z: b.z }; p.ai.t = 16; } } } if (this.rv < -REVEAL[1]) this.rv = REVEAL[0]; }
    for (const p of this.P) { p.gcd = Math.max(0, p.gcd - dt); p.nt = Math.max(0, p.nt - dt); p.inv = Math.max(0, p.inv - dt); if (p.bot) { p.in.mx = p.in.mz = 0; if (!this.tuto && !p.cg) { (p.sk ? thinkGiant : thinkMouse)(this, p, dt); if (!p.sk) unstick(this, p, dt); } }
      for (const a of p.acts) { if (a[0] === 'e') this.emote(p, a[1]); else if (p.cg) continue; else if (a[0] === 'a') { if (p.sk) this.net(p); else if (this.P.some(q => q.cg) && hyp(p.x - c.x, p.z - c.z) < CAGE + 2 && p.y < 2) { p.hold = 1; } else this.interact(p); } else if (a[0] === 's') this.gnaw(p); else if (a[0] === 'd' && p.box < 0 && !p.gn) p.jb = .16; } p.acts.length = 0; }
    // letting friends out: stay by the cage
    for (const p of this.P) { if (p.sk || p.cg || !p.hold) continue; if (hyp(p.x - c.x, p.z - c.z) > CAGE + 2.4 || !this.P.some(q => q.cg)) { p.hold = 0; p.rs = 0; continue; } p.rs += dt / GEANT.free[giN(this.P.length)]; if (p.rs >= 1) { p.hold = 0; p.rs = 0; p.pts += 3; const L = this.P.filter(q => q.cg).sort((a, b) => a.ct - b.ct).slice(0, 3); for (const q of L) { const a = q.i * 2.4; q.cg = 0; q.inv = 3; q.ct = -1; q.x = c.x + Math.sin(a) * (CAGE + 1); q.z = c.z + Math.cos(a) * (CAGE + 1); q.y = 0; } p.inv = Math.max(p.inv, 1.5); this.emit('free', p.i, L.length); for (const g of this.P) if (g.sk && g.bot && !g.ai.see) { g.ai.go = { x: c.x, z: c.z }; g.ai.t = 12; } } }
    for (const p of this.P) { if (p.gn > 0) { p.gn -= dt; if (p.gn <= 0) { p.gn = 0; this.bored(p); } } if (p.box >= 0 || p.cg) continue; let mx = p.in.mx, mz = p.in.mz; const l = hyp(mx, mz), v = this.speed(p); if (l > 1) { mx /= l; mz /= l; } if (!v) p.jb = 0; const was = p.gr, bo = p.bo | 0, px = p.px | 0; if (p.sk) march(m, p, mx, mz, v, dt); else stroll(m, p, mx, mz, v, dt); if ((p.bo | 0) !== bo) this.emit('boing', p.i); if ((p.px | 0) !== px) { this.emit('port', p.i, p.pt); const q = m.ports[p.pt]; p.ang = Math.atan2(q.fx, q.fz); } if (was && !p.gr && p.vy > 4 && p.vy < 12) this.emit('jump', p.i); if (l > .15 && v) p.ang += angDiff(Math.atan2(mx, mz), p.ang) * Math.min(1, dt * (p.sk ? 9 : 20)); if (!p.sk) for (const i of this.sw) { const k = m.sweets[i]; if (hyp(k.x - p.x, k.z - p.z) < 1.4 && Math.abs(k.y - p.y) < 1.7) { this.sw = this.sw.filter(q => q !== i); p.pts++; this.emit('sweet', p.i, i); break; } } }
    for (const n of this.nets) { const d = NET_V * dt, X = n.x + n.dx * d, Y = n.y + n.dy * d, Z = n.z + n.dz * d; n.t -= dt; let k = ray3(m, n.x, n.y, n.z, X, Y, Z, .1); if (Y < .15) k = Math.min(k, clamp((n.y - .15) / Math.max(.01, n.y - Y), 0, 1)); if (Math.abs(X) > 47.5 || Math.abs(Z) > 47.5) k = Math.min(k, .5); let bang = k < 1 || n.t <= 0; for (const q of this.P) if (!q.sk && !q.cg && q.box < 0 && hyp(q.x - X, q.y + .9 - Y, q.z - Z) < 1.3) bang = true; const e = Math.max(0, k - .02); n.x += (X - n.x) * e; n.y += (Y - n.y) * e; n.z += (Z - n.z) * e; if (bang) { n.t = -1; this.emit('splash', n.x, n.y, n.z); for (const q of this.P) { if (q.sk || q.cg) continue; if (q.box >= 0) { const b = m.boxes[q.box]; if (hyp(Math.max(0, Math.abs(b.x - n.x) - b.hw), Math.max(0, Math.abs(b.z - n.z) - b.hd)) < NET_R * .6 && Math.abs(b.y + 1.5 - n.y) < b.h + 1.2) { q.x = q.ex; q.z = q.ez; this.jail(q, n.o); } continue; } if (hyp(q.x - n.x, q.y + .9 - n.y, q.z - n.z) < NET_R && ray3(m, n.x - n.dx * .3, n.y - n.dy * .3, n.z - n.dz * .3, q.x, q.y + 1, q.z, 0) >= 1) this.jail(q, n.o); } } } this.nets = this.nets.filter(n => n.t > 0);
    if (this.hd <= 0) for (const p of this.P) if (p.sk) for (const q of this.P) if (!q.sk && !q.cg && q.box < 0 && hyp(q.x - p.x, q.z - p.z) < 1.9 && Math.abs(q.y - p.y) < 3) this.jail(q, p);
    if (this.tuto) return; if (!this.P.some(p => !p.sk && !p.cg) || this.clock <= 0) { this.wait = (this.wait || 0) + dt; if (this.wait > .7) this.finish(); } else this.wait = 0;
  }
  cookie() { const L = this.map.sweets; for (let k = 0; k < 20; k++) { const i = Math.floor(Math.random() * L.length), q = L[i]; if (this.sw.includes(i) || q.y > 1 || this.sw.some(j => hyp(L[j].x - q.x, L[j].z - q.z) < 12) || this.P.some(p => hyp(p.x - q.x, p.z - q.z) < 6)) continue; this.sw.push(i); return; } }
  gnaw(p) { if (p.sk || p.gcd > 0 || p.gn > 0 || p.box >= 0 || !p.gr) return; if (!boreAt(this.map, p)) { this.emit('hard', p.i); return; } p.gn = 1.2; p.vx = p.vz = 0; this.emit('gnaw', p.i, p.x, p.z, p.y); for (const g of this.P) if (g.sk && g.bot && !g.ai.see && hyp(g.x - p.x, g.z - p.z) < 30 && Math.random() < [.2, .4, .7][this.level]) { g.ai.go = { x: p.x, z: p.z }; g.ai.t = 14; } }
  bored(p) { const h = boreAt(this.map, p), m = this.map; if (!h) return; p.gcd = GNAW_CD; let k = m.ports.length / 2; if (k >= HOLES) { k = this.hn = ((this.hn == null ? -1 : this.hn) + 1) % HOLES; } h[0].to = k * 2 + 1; h[1].to = k * 2; m.ports[k * 2] = h[0]; m.ports[k * 2 + 1] = h[1]; p.tp = 0; this.emit('hole', h[0].x, h[0].z, h[0].y); }
  stepHide(dt) {
    if (this.gi) return this.stepGiant(dt);
    const m = this.map; if (this.tuto) { this.hd = HIDE_T; if (this.night && !this.sw.length) for (let i = 0; i < 12; i++) this.sweet(); } else if (this.hd > 0) { this.hd -= dt; if (this.hd <= 0) { this.hd = 0; this.emit('seek'); } if (this.night && this.hd < 1 && !this.sw.length && !this.got) for (let i = 0; i < 7 + this.P.length; i++) this.sweet(); } else this.clock = Math.max(0, this.clock - dt);
    if (this.night) this.stepNight(dt); for (const k of m.smk) k.t -= dt; m.smk = m.smk.filter(k => k.t > 0); for (const p of this.P) { p.gcd = Math.max(0, p.gcd - dt); p.miss = Math.max(0, p.miss - dt); if (p.sk) { p.dis = 0; if (this.dg && p.tr < 3 && (p.trT += dt) > this.even('tries')) { p.trT = 0; p.tr++; } } if (p.dead) { p.acts.length = 0; continue; } p.frz = Math.max(0, (p.frz || 0) - dt); if (p.bot) { p.ly = p.ang; p.lp = 0; if (p.ai.see && p.ai.see.x != null) p.lp = Math.atan2((p.ai.see.y || 0) - p.y - .6, Math.max(1, hyp(p.ai.see.x - p.x, p.ai.see.z - p.z))); } if (p.bot && !this.tuto) { (this.dg ? thinkDis : thinkHide)(this, p, dt); unstick(this, p, dt); } for (const a of p.acts) if (a[0] === 'e') this.emote(p, a[1]); else if (a[0] === 'a') this.interact(p); else if (a[0] === 's') this.gadget(p); else if (a[0] === 'd' && p.box < 0) p.jb = .16; p.acts.length = 0; if (p.srch) { p.srch.t -= dt; const b = m.boxes[p.srch.id]; if (hyp(Math.max(0, Math.abs(b.x - p.x) - b.hw), Math.max(0, Math.abs(b.z - p.z) - b.hd)) > 1.8) p.srch = null; else if (p.srch.t <= 0) { const q = this.P.find(q => q.box === b.id); if (q) { q.x = p.x; q.z = p.z; q.y = p.y; q.vy = 0; this.caught(q, p); } this.emit('open', b.id, q ? 1 : 0); p.srch = null; } } }
    for (const p of this.P) { if (p.box >= 0 || p.dead) continue; let mx = p.in.mx, mz = p.in.mz; const l = hyp(mx, mz), v = this.speed(p); if (l > 1) { mx /= l; mz /= l; } if (!v) p.jb = 0; const was = p.gr, bo = p.bo | 0, px = p.px | 0; stroll(m, p, mx, mz, v, dt); if ((p.bo | 0) !== bo) this.emit('boing', p.i); if ((p.px | 0) !== px) { this.emit('port', p.i, p.pt); const q = m.ports[p.pt]; p.ang = Math.atan2(q.fx, q.fz); } if (was && !p.gr && p.vy > 4 && p.vy < 12) this.emit('jump', p.i); if (l > .15 && v) p.ang += angDiff(Math.atan2(mx, mz), p.ang) * Math.min(1, dt * 20); }
    if (this.hd <= 0) { for (const p of this.P) if (p.sk && !p.frz) for (const q of this.P) if (!q.sk && !q.dead && q.box < 0 && !q.dis && (!this.night || this.time - (q.litT || -9) < 2) && hyp(q.x - p.x, q.z - p.z) < 1.4 && Math.abs(q.y - p.y) < 1.5 && ray3(m, p.x, p.y + 1, p.z, q.x, q.y + 1, q.z, 0) >= 1) this.caught(q, p);
      if (this.clock > 0 && this.clock < (this.dg ? 60 : this.even('bell'))) { this.bell = (this.bell || 0) - dt; if (this.bell <= 0) { this.bell = 12; if (!this.night) for (const q of this.P) if (!q.sk) { this.emit('bell', q.x, q.z, q.y); for (const p of this.P) if (p.bot && p.sk && !p.ai.see) p.ai.hint = { x: q.x, z: q.z }; } } } }
    if (!this.P.some(p => !p.sk && !p.dead) || this.clock <= 0) { this.wait = (this.wait || 0) + dt; if (this.wait > .7) this.finish(); }
  }
  /* ---- survival ---- */
  melt() { const t = MATCH - this.clock; this.map.obs = this.map.all.filter(o => o.bt > t && (o.k !== 'box' || this.boxHp[o.id] > 0)); }
  out(q) { q.dead = 99; q.rank = this.P.filter(p => !p.dead).length + 1; for (let i = 0, n = clamp(q.pw, 1, 8); i < n; i++) { const a = i * 2.4 + q.i, r = n > 1 ? .5 + i * .22 : 0; this.stars.push({ id: this.oid++, x: q.x + Math.sin(a) * r, z: q.z + Math.cos(a) * r }); } }
  smash(b, dmg, src) { if (!(this.boxHp[b.id] > 0)) return; this.boxHp[b.id] -= dmg * HIT_IN(this.size) * (1 + (src ? src.pw * STAR_DMG : 0)); if (src) src.hitT = this.time; if (this.boxHp[b.id] <= 0) { this.boxHp[b.id] = 0; this.stars.push({ id: this.oid++, x: b.x, z: b.z }); this.emit('smash', b.x, b.z); this.melt(); } else this.emit('box', b.id); }
  blast(x, z, r, dmg, src) { if (this.surv) for (const b of this.map.obs) if (b.k === 'box' && hyp(b.x - x, b.z - z) < r + .7) this.smash(b, dmg, src); }
  nearBox(p, range) { let best = null, bd = range; for (const b of this.map.obs) if (b.k === 'box') { const d = hyp(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; best = b; } } return best; }
  stepSurv(dt) {
    if (!this.tuto) this.clock = Math.max(0, this.clock - dt); const t = MATCH - this.clock; this.melt(); if (!this.cracked && t > 15) { this.cracked = 1; this.emit('crack'); }
    for (const p of this.P) {
      if (p.dead) { p.acts.length = 0; continue; }
      if (p.bot && !this.tuto) thinkSurv(this, p, dt); for (const a of p.acts) this.action(p, ...a); p.acts.length = 0;
      this.tickP(p, dt); p.cd = Math.max(0, p.cd - dt); p.ammo = Math.min(3, p.ammo + dt / p.c.reload); p.sup = Math.min(1, p.sup + dt * .006);
      p.wet = !p.jump && !p.burrow && !p.dash && !p.dodge && wetAt(this.map, p.x, p.z, t);
      if (!p.wet && !p.jump && !p.dash) { p.lx = p.x; p.lz = p.z; p.fT = 0; }
      if (p.wet && this.map.fall && this.clock > 0) { // off the roof: it hurts, then you climb back onto the nearest house that will hold
        p.fT = (p.fT || 0) + dt; p.hitT = this.time; if (p.fT < .5) continue; p.fT = 0; p.hp -= p.max * .34; const hit = p.hp <= 0; let b = null, bd = 1e9; for (const k of this.map.tiles) if (k.k !== 'bridge' && k.bt > t + 3) { const d = hyp(Math.max(0, Math.abs(k.x - p.x) - k.hw), Math.max(0, Math.abs(k.z - p.z) - k.hd)); if (d < bd) { bd = d; b = k; } } if (hit) { p.x = p.lx; p.z = p.lz; if (b) { p.x = clamp(p.x, b.x - b.hw + 1, b.x + b.hw - 1); p.z = clamp(p.z, b.z - b.hd + 1, b.z + b.hd - 1); } p.hp = 0; p.fling = p.wind = null; p.until = {}; this.out(p); this.emit('ko', p.i, -1); continue; } if (b) { p.x = clamp(p.x, b.x - b.hw + 1.1, b.x + b.hw - 1.1); p.z = clamp(p.z, b.z - b.hd + 1.1, b.z + b.hd - 1.1); p.vx = p.vz = p.kx = p.kz = 0; p.wet = false; this.emit('fell', p.i); } continue;
      }
      if (p.wet) { p.hitT = this.time; p.hp -= p.max * (this.clock > 0 ? .2 : .34) * (p.ci === 4 ? .6 : 1) * dt; if (p.hp <= 0) { p.hp = 0; p.dash = p.fling = p.jump = p.wind = p.dodge = null; p.until = {}; this.out(p); this.emit('ko', p.i, -1); continue; } }
      else if (this.time - p.hitT > 3.5 && p.hp < p.max) p.hp = Math.min(p.max, p.hp + p.max * .11 * dt);
      if (!p.burrow) for (const s of this.stars) if (!s.got && hyp(s.x - p.x, s.z - p.z) < 1.15) { s.got = 1; p.pw++; p.max += STAR_HP; p.hp += STAR_HP; this.emit('star', p.i); }
    }
    this.stars = this.stars.filter(s => !s.got && !wetAt(this.map, s.x, s.z, t)); this.move(dt); this.combat(dt);
    const live = this.P.filter(p => !p.dead); if (live.length <= 1) { this.wait = (this.wait || 0) + dt; if (this.wait > .8) this.finish(); } else if (this.humans && !live.some(p => !p.bot)) { this.wait = (this.wait || 0) + dt; if (this.wait > 1.6) this.finish(); } else this.wait = 0;
  }
  drop(p, fx, fz) {
    const b = this.ball; b.h = -1; b.st = 0; b.lt = 0; b.by = p.i; b.x = p.x; b.z = p.z; b.y = 1.3;
    const a = Math.random() * 6.28; b.vx = (fx || Math.cos(a)) * 2.5; b.vz = (fz || Math.sin(a)) * 2.5; b.vy = 4.5; b.goal = null;
  }
  push(q, dx, dz, f) { if (q.ci === 1 || q.dodge) return; if (this.has(q, 'coco') || this.has(q, 'shield')) return; const d = hyp(dx, dz) || 1; q.kx += dx / d * f; q.kz += dz / d * f; }
  nearFoe(p, range) { let best = null, bd = range; for (const q of this.foes(p)) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } } return best; }
  emote(p, id) { if (this.time - (p.emo || -9) < 1.2 || p.dead) return; p.emo = this.time; this.emit('emo', p.i, id | 0); }
  canAct(p) { return this.phase === 'play' && !p.dead && !p.burrow && !p.dash && !p.fling && !p.jump && !this.has(p, 'stun') && !this.has(p, 'air') && !this.has(p, 'coco'); }

  /* ax,az = aim direction (0,0 = auto aim); dist 0..1 = how far the stick was dragged */
  dodge(p, ax, az) { // a quick sidestep; nothing can hit you while it lasts
    if (p.dcd > 0 || this.hide || this.has(p, 'root') || this.has(p, 'dodge')) return; let l = hyp(ax, az); if (l < .1) { ax = p.in.mx; az = p.in.mz; l = hyp(ax, az); } if (l < .1) { ax = Math.sin(p.ang); az = Math.cos(p.ang); l = 1; }
    p.wind = null; p.dodge = { vx: ax / l * DODGE_V, vz: az / l * DODGE_V, t: DODGE_T }; p.until.dodge = this.time + DODGE_T + .05; p.dcd = p.ci === 2 ? 2.3 : 2.8; this.emit('dodge', p.i, Math.atan2(ax, az));
  }
  tickP(p, dt) {
    p.dcd = Math.max(0, p.dcd - dt); const w = p.wind; if (!w) return; w.t -= dt; if (!this.canAct(p) || this.has(p, 'sneeze')) { p.wind = null; return; } if (w.t <= 0) { p.wind = null; this.fire(p, w.ax, w.az, w.d); }
  }
  action(p, kind, ax, az, dist) {
    if (kind === 'e') return this.emote(p, ax); if (!this.canAct(p)) return; if (kind === 'd') return this.dodge(p, ax, az); if (p.wind) return;
    const len = hyp(ax, az), auto = len < .1; if (!auto) { ax /= len; az /= len; }
    if (this.ball.h === p.i) { if (kind === 'a') this.throwBall(p, auto, ax, az, dist); return; }
    if (this.has(p, 'sneeze')) return;
    if (kind === 's') { if (p.sup >= 1) { p.sup = 0; this.superMove(p, auto, ax, az, dist); } return; }
    if (p.ammo < 1 || p.cd > 0) return;
    const c = p.c; let d = c.range * (dist || 1);
    if (auto) {
      const q = this.nearFoe(p, c.range + 2.5);
      if (q) { const lead = c.lob ? .55 : .12, tx = q.x + q.vx * lead - p.x, tz = q.z + q.vz * lead - p.z; d = hyp(tx, tz) || 1; ax = tx / d; az = tz / d; d = Math.min(d, c.range); }
      else { const b = this.surv && this.nearBox(p, c.range + 1.2); if (b) { d = hyp(b.x - p.x, b.z - p.z) || 1; ax = (b.x - p.x) / d; az = (b.z - p.z) / d; d = Math.min(d, c.range); } else { ax = Math.sin(p.ang); az = Math.cos(p.ang); d = c.range * .8; } }
    }
    if (p.bot || this.has(p, 'mud')) { const e = (this.has(p, 'mud') ? .5 : 0) + (p.bot ? [.42, .22, .08][this.level] : 0), a = Math.atan2(ax, az) + (Math.random() - .5) * e; ax = Math.sin(a); az = Math.cos(a); }
    p.ammo--; p.cd = c.cd; p.ang = Math.atan2(ax, az); p.face = this.time + .35; p.hitT = Math.max(p.hitT, this.time - 1.5);
    p.until.shield = 0; p.face = this.time + c.wind + .3; p.wind = { t: c.wind, ax, az, d }; this.emit('wnd', p.i, p.ang, c.wind);
  }
  fire(p, ax, az, d) { // after the wind-up
    const c = p.c, D = HIT * c.pct; p.ang = Math.atan2(ax, az);
    const n = p.ci; this.emit('atk', p.i, p.x, p.z, p.ang, d);
    if (n === 0) this.cone(p, ax, az, c.range, .62, D, q => { this.set(q, 'slide', 1.6); });
    else if (n === 1) this.lobs.push({ k: 1, x: p.x + ax * d, z: p.z + az * d, t: .32 + d * .045, r: 1.7, o: p, dmg: D });
    else if (n === 2) { p.combo = p.combo || 0; let any = false; const crit = p.combo === 2; any = this.cone(p, ax, az, c.range, 1.05, crit ? D * 1.3 : D, null, crit); if (any) { p.combo = (p.combo + 1) % 3; } }
    else if (n === 3) for (let i = 0; i < 6; i++) { const a = p.ang + (i - 2.5) * .115, s = 15; this.pr.push({ k: 3, x: p.x + ax * .7, z: p.z + az * .7, vx: Math.sin(a) * s, vz: Math.cos(a) * s, d: 0, max: c.range, r: .28, o: p, dmg: D / 3.9, hit: {} }); }
    else if (n === 4) this.cone(p, ax, az, c.range, .55, D, q => { this.set(q, 'sneeze', .45); });
    else if (n === 5) this.pr.push({ k: 5, x: p.x, z: p.z, vx: ax * 13, vz: az * 13, d: 0, max: c.range, r: .55, o: p, dmg: D * .6, hit: {}, back: 0 });
    else if (n === 6) this.lobs.push({ k: 6, x: p.x + ax * d, z: p.z + az * d, t: .32 + d * .045, r: 1.8, o: p, dmg: D });
  }
  cone(p, ax, az, range, half, dmg, fx, crit) {
    let any = false; const a = Math.atan2(ax, az);
    for (const q of this.foes(p)) {
      const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz); if (d > range + .5) continue;
      if (d > .9 && Math.abs(angDiff(Math.atan2(dx, dz), a)) > half + .35 / d) continue;
      if (blocked(this.map, p.x, p.z, q.x, q.z)) continue;
      if (this.hurt(q, dmg, p, crit)) { any = true; if (fx) fx(q); }
    }
    if (this.surv) for (const b of this.map.obs) if (b.k === 'box') { const dx = b.x - p.x, dz = b.z - p.z, d = hyp(dx, dz); if (d < range + .7 && (d < 1.4 || Math.abs(angDiff(Math.atan2(dx, dz), a)) < half + .5 / d)) { this.smash(b, dmg, p); any = true; } }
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
        b.vx = b.vz = 0; b.vy = -2; const p = this.P[g.p]; if (this.map.fx.some(e => e.k === 2 && e.team === g.team)) { g.val *= 2; this.map.fx = this.map.fx.filter(e => !(e.k === 2 && e.team === g.team)); } this.score[g.team] += g.val; p.pts += g.val; p.sup = clamp(p.sup + .25, 0, 1);
        this.last = g.team; if (p.bot && Math.random() < .5) this.emote(p, Math.random() < .5 ? 0 : 1); this.phase = 'goal'; this.pt = 2.6; this.emit('goal', g.p, g.val, g.team, g.dunk ? 1 : 0);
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
    if (best) { b.h = best.i; b.goal = null; best.gotBall = this.time; best.until.shield = Math.min(best.until.shield || 0, this.time + .3); best.until.guard = this.time + 1.1; this.emit('get', best.i); }
  }
  step(dt) {
    this.time += dt;
    this.ev = this.ev.filter(e => this.time - e.at < .7);
    if (this.phase === 'end') { this.pt += dt; return; }
    if ((this.surv || this.hide) && this.phase === 'count') { this.pt -= dt; if (this.pt <= 0) { this.phase = 'play'; this.emit('go'); } for (const p of this.P) p.acts.length = 0; return; }
    if (this.surv) return this.stepSurv(dt); if (this.hide) return this.stepHide(dt);
    if (this.phase === 'count') { this.pt -= dt; if (this.ball.y > .3) this.stepBall(dt); if (this.pt <= 0) { this.phase = 'play'; this.emit('go'); Object.assign(this.ball, { x: 0, z: 0, y: .3, vy: 9.5 }); } for (const p of this.P) p.acts.length = 0; return; }
    if (this.phase === 'goal') {
      this.pt -= dt; this.stepBall(dt); for (const p of this.P) { p.acts.length = 0; }
      if (this.pt <= 0) { if (this.over()) return this.finish(); this.place(); this.phase = 'count'; this.pt = 1.6; } this.move(dt); return;
    }
    if (this.clock > 0 && !this.tuto) { const was = this.clock; this.clock -= dt; if (was > 10 && this.clock <= 10) this.emit('ten'); if (this.clock <= 0) this.clock = 0; }
    if (this.clock === 0 && this.ball.st !== 1) { // a shot in the air still counts
      if (this.score[0] !== this.score[1]) return this.finish();
      if (!this.ot) { this.ot = 60; this.emit('ot'); } else { this.ot -= dt; if (this.ot <= 0) return this.finish(); }
    }
    for (const p of this.P) {
      if (p.bot && this.phase === 'play' && !this.tuto) think(this, p, dt);
      for (const a of p.acts) this.action(p, ...a); p.acts.length = 0;
      this.tickP(p, dt); p.cd = Math.max(0, p.cd - dt); p.ammo = Math.min(3, p.ammo + dt / p.c.reload); p.sup = Math.min(1, p.sup + dt * .012);
      if (p.dead) { p.dead -= dt; if (p.dead <= 0) { p.dead = 0; p.hp = p.max; p.ammo = 3; p.x = (p.team ? 1 : -1) * (this.map.L / 2 - 4.5); p.z = (p.k - (this.size - 1) / 2) * 2.4; p.kx = p.kz = p.vx = p.vz = 0; p.until = { shield: this.time + 1.6 }; this.emit('born', p.i); } }
      else if (this.time - p.hitT > 3 && p.hp < p.max) p.hp = Math.min(p.max, p.hp + p.max * .14 * dt);
    }
    if (this.phase === 'play') this.extras(dt); this.move(dt); this.combat(dt); if (this.phase === 'play' || this.ball.st === 1) this.stepBall(dt);
  }
  /* basketball extras: bonuses on the floor (1 giant ball, 2 double points, 3 frozen hoop) and rooftop trampolines */
  extras(dt) {
    const m = this.map; for (const e of m.fx) e.t -= dt; m.fx = m.fx.filter(e => e.t > 0); if (this.tuto) return;
    if (!this.item) { this.iT = (this.iT == null ? 12 : this.iT) - dt; if (this.iT <= 0) { this.iT = 14 + Math.random() * 8; const o = { x: 0, z: 0 }; o.x = (Math.random() - .5) * 7; o.z = (Math.random() - .5) * (m.W - 5); collide(m, o, 1); this.item = { id: this.oid++, k: 1 + Math.floor(Math.random() * 3), x: o.x, z: o.z }; this.emit('item', o.x, o.z, this.item.k); } }
    else for (const p of this.P) if (!p.dead && !p.burrow && hyp(p.x - this.item.x, p.z - this.item.z) < 1.25) { const k = this.item.k; m.fx = m.fx.filter(e => e.k !== k); m.fx.push({ k, team: p.team, t: FX_T }); this.emit('bonus', p.i, k); this.item = null; break; }
    for (const [i, q] of m.tramp.entries()) { q.t = Math.max(0, q.t - dt); if (q.t) continue; for (const p of this.P) { if (p.dead || p.burrow || p.dash || p.fling || p.jump || p.dodge || this.has(p, 'root') || this.has(p, 'stun') || hyp(p.x - q.x, p.z - q.z) > 1.15) continue; q.t = 4; const hx = hoopX(m, p.team); this.emit('tramp', i, p.i);
      if (this.ball.h === p.i && q.x * hx > 0) { const T = .85, b = this.ball, make = Math.random() < Math.max(.02, Math.min(.95, shotChance(m, { x: hx - Math.sign(hx), z: 0, team: p.team }, [], 0))) * (p.bot ? [.7, .85, .95][this.level] : .95); b.h = -1; b.by = p.i; b.lt = 0; b.x = p.x; b.z = p.z; b.y = 2.4; p.until.shield = this.time + T; b.st = 1; b.goal = { t: T, make, team: p.team, val: 2, hx, p: p.i, dunk: true }; b.vx = (hx - b.x) / T; b.vz = -b.z / T; b.vy = (HOOP_Y - b.y) / T + .5 * G * T; p.leap = this.time + T; p.dodge = { vx: (hx - Math.sign(hx) * 1.5 - p.x) / T, vz: -p.z / T, t: T }; p.ang = Math.atan2(hx - p.x, -p.z); p.wind = null; this.emit('shot', p.i, 1, 2); }
      else { const l = hyp(p.vx, p.vz), x = l > 1 ? p.vx / l : Math.sin(p.ang), z = l > 1 ? p.vz / l : Math.cos(p.ang); p.leap = this.time + .5; p.dodge = { vx: x * 10, vz: z * 10, t: .5 }; p.wind = null; } break; } }
  }
  over() { return this.score[0] >= WIN || this.score[1] >= WIN || (this.clock <= 0 && this.score[0] !== this.score[1]); }
  finish() { if (this.surv) this.P.filter(p => !p.dead).sort((a, b) => b.hp + b.pw * 300 - a.hp - a.pw * 300).forEach((p, i) => { p.rank = i + 1; });
    this.phase = 'end'; this.pt = 0; this.emit('end'); }
  speed(p) {
    if (p.dead || p.jump || this.has(p, 'stun') || this.has(p, 'root') || this.has(p, 'air') || this.has(p, 'coco')) return 0;
    if (this.gi) return p.box >= 0 || p.cg || p.gn > 0 || p.sk && this.hd > 0 ? 0 : p.sk ? GEANT.sp[giN(this.P.length)] + (this.map.place ? -.25 : .25) : V_HIDE * (p.inv > 0 ? 1.25 : 1);
    if (this.hide) return p.box >= 0 || p.frz > 0 || p.srch || p.miss > 0 || (p.sk && this.hd > 0) ? 0 : p.sk ? V_SEEK * (this.dg ? 1 : this.even(this.night ? 'night' : 'day')) : p.dis ? V_HIDE * .5 : this.night && p.warn === 2 ? V_HIDE * .6 : V_HIDE;
    let s = p.c.sp * pace(this.size); if (this.has(p, 'boost')) s *= this.ball.h === p.i ? 1.25 : 2; else if (this.has(p, 'slow')) s *= .58; if (this.ball.h === p.i) s *= p.ci === 5 ? 1.08 : .92; if (p.ci === 3) s *= 1 + .2 * Math.min(1, p.mom / 1.4); if (p.wet) s *= .6; if (p.wind) s *= .6; if (this.has(p, 'stag')) s *= .55; return s;
  }
  move(dt) {
    for (const p of this.P) {
      if (p.dead || (this.hide && p.box >= 0)) continue;
      if (p.burrow) { const b = p.burrow; b.t += dt; const k = Math.min(1, b.t / b.T); p.x = b.x0 + (b.x - b.x0) * k; p.z = b.z0 + (b.z - b.z0) * k; if (k >= 1) { p.burrow = null; this.emit('pop', p.x, p.z, p.i); this.blast(p.x, p.z, 2.9, 1000, p); for (const q of this.foes(p)) if (hyp(q.x - p.x, q.z - p.z) < 2.9 && this.hurt(q, 760, p)) this.set(q, 'air', 1.1); } continue; }
      if (p.jump) { p.jump.t -= dt; if (p.jump.t <= 0) { p.jump = null; this.emit('slam', p.x, p.z); this.blast(p.x, p.z, 4.3, 900, p); this.zones.push({ id: this.oid++, k: 1, x: p.x, z: p.z, r: 4.3, t: 4, o: p, tick: 0 }); for (const q of this.foes(p)) if (hyp(q.x - p.x, q.z - p.z) < 4.5 && this.hurt(q, 680, p)) this.set(q, 'root', 1.5); } }
      if (p.dodge) { const D = p.dodge; D.t -= dt; p.x += D.vx * dt; p.z += D.vz * dt; collide(this.map, p, .55); if (D.t <= 0) { p.dodge = null; const s = this.speed(p) / DODGE_V; p.vx = D.vx * s; p.vz = D.vz * s; } continue; }
      if (p.dash) {
        const D = p.dash; D.t -= dt; p.x += D.vx * dt; p.z += D.vz * dt; const w = collide(this.map, p, .55);
        const q = this.foes(p).find(q => hyp(q.x - p.x, q.z - p.z) < 1.35);
        if (q) { this.hurt(q, 780, p); this.set(q, 'stun', 1.2); this.push(p, -D.vx, -D.vz, 9); this.emit('bonk', p.i, q.i); p.dash = null; } else if (D.t <= 0 || w) { if (w) this.blast(p.x, p.z, .8, 1200, p); p.dash = null; } continue;
      }
      if (p.fling) {
        const f = p.fling; f.t -= dt; p.x += f.vx * dt; p.z += f.vz * dt; const w = collide(this.map, p, .55);
        if (w) { const dot = f.vx * w[0] + f.vz * w[1]; if (!f.hit) { f.hit = 1; const o = f.o; this.hurt(p, 1250, o); this.emit('wall', p.x, p.z); if (p.dead) continue; } if (dot < 0) { f.vx = (f.vx - 2 * dot * w[0]) * .45; f.vz = (f.vz - 2 * dot * w[1]) * .45; } f.t = Math.min(f.t, .35); }
        if (f.t <= 0) p.fling = null; continue;
      }
      const s = this.phase === 'play' ? this.speed(p) : 0; let mx = p.in.mx, mz = p.in.mz; const l = hyp(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      const k = 1 - Math.exp(-(this.has(p, 'slide') ? 1.7 : this.map.ice ? ICE : 26) * dt); p.vx += (mx * s - p.vx) * k; p.vz += (mz * s - p.vz) * k;
      p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt; const kd = Math.exp(-5 * dt); p.kx *= kd; p.kz *= kd;
      if (this.surv && this.map.place && this.phase === 'play' && !this.tuto) { const d = drift(this.map, p.x, p.z, MATCH - this.clock, DR); p.x += d.x * dt; p.z += d.z * dt; }
      if (p.ci === 3) p.mom = l > .7 && s && Math.abs(angDiff(Math.atan2(mx, mz), p.ang)) < .4 ? p.mom + dt : Math.max(0, p.mom - dt * 4);
      if (l > .15 && s && this.time > (p.face || 0)) p.ang += angDiff(Math.atan2(mx, mz), p.ang) * Math.min(1, dt * 22);
      collide(this.map, p, .55);
    }
    for (let i = 0; i < this.P.length; i++) for (let j = i + 1; j < this.P.length; j++) { const a = this.P[i], b = this.P[j]; if (this.hide && (a.sk !== b.sk || a.box >= 0 || b.box >= 0)) continue; if (a.dead || b.dead || a.burrow || b.burrow || a.dash || b.dash) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz); if (d <= .001) { b.x += .02; continue; } if (d < .95) { const o = (.95 - d) / 2; a.x -= dx / d * o; a.z -= dz / d * o; b.x += dx / d * o; b.z += dz / d * o; } }
  }
  combat(dt) {
    const m = this.map;
    for (const p of this.P) if (p.coco && !this.has(p, 'coco')) { const o = p.coco; p.coco = null; if (!p.dead) { this.emit('burst', p.x, p.z, p.i); for (const q of this.foes(p)) if (hyp(q.x - p.x, q.z - p.z) < 3.6 && this.hurt(q, 520, o)) this.push(q, q.x - p.x, q.z - p.z, 13); } } else if (p.coco) p.hp = Math.min(p.max, p.hp + p.max * (this.surv ? .12 : .35) * dt);
    for (const r of this.pr) {
      if (r.k === 5 && r.back) { const dx = r.o.x - r.x, dz = r.o.z - r.z, d = hyp(dx, dz) || 1; r.vx = dx / d * 16; r.vz = dz / d * 16; if (d < .8 || r.d > 30) r.dead = 1; }
      r.x += r.vx * dt; r.z += r.vz * dt; r.d += hyp(r.vx, r.vz) * dt;
      const hitB = m.obs.find(b => Math.abs(r.x - b.x) < b.hw + .1 && Math.abs(r.z - b.z) < b.hd + .1), wall = !!hitB || Math.abs(r.x) > m.L / 2 || Math.abs(r.z) > m.W / 2; if (hitB && hitB.k === 'box' && !(r.k === 5 && r.bh === hitB.id)) { r.bh = hitB.id; this.smash(hitB, r.dmg, r.o); }
      if (r.k === 5) { if (!r.back && (r.d >= r.max || wall)) { r.back = 1; r.hit = {}; } } else if (wall || r.d > r.max) { r.dead = 1; continue; }
      for (const q of this.foes(r.o)) if (!r.hit[q.i] && hyp(q.x - r.x, q.z - r.z) < r.r + .55) { r.hit[q.i] = 1; this.hurt(q, r.dmg, r.o); if (r.k !== 5) { r.dead = 1; break; } }
    }
    this.pr = this.pr.filter(r => !r.dead);
    for (const l of this.lobs) { l.t -= dt; if (l.t > 0) continue; this.blast(l.x, l.z, l.r, l.dmg, l.o); this.emit('splat', l.x, l.z, l.k, l.o.team); if (l.k === 1) this.zones.push({ id: this.oid++, k: 2, x: l.x, z: l.z, r: 1.8, t: 2.6, o: l.o }); for (const q of this.foes(l.o)) if (hyp(q.x - l.x, q.z - l.z) < l.r + .4 && this.hurt(q, l.dmg, l.o) && l.k === 6) this.set(q, 'mud', 2.2); }
    this.lobs = this.lobs.filter(l => l.t > 0);
    for (const z of this.zones) {
      z.t -= dt; if (z.arm > 0) { z.arm -= dt; continue; }
      for (const q of this.P) {
        if (!this.hittable(q) || q.jump || (q.ci === 4 && q.team !== z.o.team && z.k !== 1) || q.dodge || hyp(q.x - z.x, q.z - z.z) > z.r + (z.k === 5 ? .2 : 0)) continue; const foe = q.team !== z.o.team;
        if (z.k === 1 && !foe) q.hp = Math.min(q.max, q.hp + 620 * dt);
        if (z.k === 2 && foe) this.set(q, 'slow', .15);
        if (z.k === 3) { if (q === z.o) this.set(q, 'boost', .15); else if (foe) { this.set(q, 'slow', .15); if (!(z.trip[q.i] > this.time)) { z.trip[q.i] = this.time + 3; if (this.hurt(q, 300, z.o)) { this.set(q, 'stun', .35); this.emit('trip', q.i); } } } }
        if (z.k === 5 && foe && !q.dash && !this.has(q, 'coco') && !this.has(q, 'shield') && !this.has(q, 'air')) { z.t = 0; if (this.ball.h === q.i) this.drop(q); const v = hyp(q.vx, q.vz) > 1 ? q.vx / hyp(q.vx, q.vz) : Math.sin(q.ang), w = hyp(q.vx, q.vz) > 1 ? q.vz / hyp(q.vx, q.vz) : Math.cos(q.ang); q.fling = { vx: v * 19, vz: w * 19, t: 2.5, o: z.o }; this.emit('slip', q.i); break; }
      }
    }
    this.zones = this.zones.filter(z => z.t > 0);
    for (const s of this.mins) {
      s.t -= dt; if (s.fly > 0) { s.fly -= dt; s.x += s.vx * dt; s.z += s.vz * dt; collide(m, s, .3); continue; }
      s.bite -= dt; let best = null, bd = 6; for (const q of this.foes(s.o)) { const d = hyp(q.x - s.x, q.z - s.z); if (d < bd) { bd = d; best = q; } }
      if (best) { if (bd > .8) { s.x += (best.x - s.x) / bd * 4.4 * dt; s.z += (best.z - s.z) / bd * 4.4 * dt; collide(m, s, .3); } else if (s.bite <= 0) { s.bite = .55; this.hurt(best, 120, s.o); } }
    }
    this.mins = this.mins.filter(s => s.t > 0);
  }
  flags(p) {
    let f = 0; const h = k => this.has(p, k);
    if (h('slow')) f |= F.SLOW; if (h('root')) f |= F.ROOT; if (h('stun') || p.fling) f |= F.STUN; if (h('air') || p.jump || (p.leap || 0) > this.time) f |= F.AIR; if (h('coco')) f |= F.COCO; if (p.burrow || (this.hide && p.box >= 0)) f |= F.BURROW; if (this.hide) { if (p.frz > 0) f |= F.STUN; if ((p.sk && this.hd > 0) || p.srch || p.miss > 0) f |= F.ROOT; } if (h('mud')) f |= F.MUD; if (h('slide')) f |= F.SLIDE; if (h('sneeze')) f |= F.SNEEZE; if (h('shield')) f |= F.SHIELD; if (h('boost')) f |= F.BOOST; if (p.dead) f |= F.DEAD; if (p.dash) f |= F.DASH; if (p.wet) f |= F.WATER; if (p.dodge) f |= F.DODGE; if (h('guard') && this.ball.h === p.i) f |= F.GUARD; return f;
  }
  snap() {
    const q = v => Math.round(v * 50), b = this.ball;
    const s = { t: Math.round(this.time * 1000), ph: this.phase, pt: Math.round(this.pt * 10) / 10, c: Math.round(this.clock * 10) / 10, ot: Math.ceil(this.ot), sc: this.score.slice(),
      P: this.P.map(p => [q(p.x), q(p.z), Math.round(p.ang * 50), Math.round(p.hp), Math.round(p.ammo * 10), Math.round(p.sup * 100), this.flags(p), Math.round(p.dead * 10), p.ack, p.pts, p.ko, ...(this.surv ? [p.pw, p.rank] : this.hide ? [p.sk, p.box + 1, p.ct, Math.round((p.y || 0) * 50), ...(this.night ? [Math.round(p.ly * 50), Math.round((p.lp || 0) * 50), p.warn, Math.round(Math.min(1, (p.ext || 0) / EXIT_T) * 20)] : this.dg ? [p.dis] : this.gi ? [p.cg, Math.round(p.ly * 50), Math.round(p.lp * 50), p.inv > 0 ? 1 : 0, p.gn > 0 ? 1 : 0, Math.round(p.rs * 100)] : [])] : [])]),
      b: [q(b.x), q(b.y), q(b.z), b.h, b.st], z: this.zones.map(z => [z.id, z.k, q(z.x), q(z.z), z.o.team, Math.round(z.t * 10)]), m: this.mins.map(m => [m.id, q(m.x), q(m.z), m.o.team, m.fly > 0 ? 1 : 0]), e: this.ev.map(e => e.slice()) };
    s.sp = this.P.map(p => Math.round(this.speed(p) * 20)); if (!this.hide) s.dc = this.P.map(p => Math.ceil(p.dcd * 10));
    if (this.hide) { s.gd = this.P.map(p => this.dg && p.sk ? 400 + p.tr : p.gd * 100 + Math.ceil(p.gcd)); if (this.map.smk.length) s.sm = this.map.smk.map(k => [q(k.x), q(k.z), q(k.y)]); if (this.dg) s.dx = this.gone.slice(); s.hd = Math.ceil(this.hd * 10) / 10; if (this.night) { s.cd = this.sw.slice(); s.nt = [this.got, this.goal, this.open ? 1 : 0]; } s.sc = [this.P.filter(p => !p.sk && !p.dead && !p.cg).length, this.gi ? this.P.filter(p => p.cg).length : this.P.filter(p => p.sk).length]; if (this.gi) { s.cd = this.sw.slice(); s.rv = Math.round(this.rv * 10) / 10; s.nl = this.P.map(p => Math.ceil(p.nt * 10)); s.hl = this.map.ports.map(h => [q(h.x), q(h.z), q(h.y), h.fx, h.fz]); } }
    if (!this.surv && !this.hide) { const i = this.item; if (i) s.it = [i.id, i.k, q(i.x), q(i.z)]; if (this.map.fx.length) s.fx = this.map.fx.map(e => [e.k, e.team, Math.ceil(e.t * 10)]); if (this.map.tramp.length) s.tr = this.map.tramp.map(e => Math.ceil(e.t)); }
    if (this.surv) { s.bx = this.boxHp.map(h => Math.ceil(h / 15)); s.st = this.stars.map(z => [z.id, q(z.x), q(z.z)]); s.sc = [this.P.filter(p => !p.dead).length, 0]; }
    return s;
  }
  /* another phone takes over after the host leaves */
  static resume(size, roster, level, s, seed) {
    const m = new Match(size, roster, level, seed); m.time = s.t / 1000; m.clock = s.c; m.ot = s.ot; m.phase = s.ph; m.pt = s.pt; m.score = s.sc.slice(); m.eid = 1 + s.e.reduce((a, e) => Math.max(a, e[0]), 0) + 1000;
    s.P.forEach((a, i) => { const p = m.P[i]; if (!p) return; p.x = a[0] / 50; p.z = a[1] / 50; p.ang = a[2] / 50; p.hp = a[3]; p.ammo = a[4] / 10; p.sup = a[5] / 100; p.dead = a[7] / 10; p.pts = a[9]; p.ko = a[10]; if (m.surv) { p.pw = a[11] || 0; p.rank = a[12] || 0; p.max = maxHp(size, p.c, p.pw); if (p.dead) p.dead = 99; } });
    if (m.gi) { m.sw = (s.cd || []).slice(); m.rv = s.rv; m.map.ports = holesIn(s); }
    if (m.hide) { m.hd = s.hd || 0; if (m.dg) m.gone = (s.dx || []).slice(); if (m.night && s.nt) { m.got = s.nt[0]; m.goal = s.nt[1]; m.open = !!s.nt[2]; m.sw = (s.cd || []).slice(); } s.P.forEach((a, i) => { const p = m.P[i]; if (p) { p.sk = a[11] ? 1 : 0; p.box = (a[12] || 0) - 1; p.ct = a[13]; p.y = (a[14] || 0) / 50; p.vy = 0; p.gr = true; if (m.dg) p.dis = a[15] | 0; if (m.gi) { p.cg = a[15] | 0; p.ly = a[16] / 50; p.lp = a[17] / 50; } p.ex = p.x; p.ez = p.z + (p.box >= 0 ? m.map.boxes[p.box].hd + .7 : 0); p.ey = p.y; } }); return m; }
    if (m.surv) { m.cracked = 1; m.oid = 5000 + (s.t | 0) % 100000; (s.bx || []).forEach((h, i) => { m.boxHp[i] = h * 15; }); m.stars = (s.st || []).map(a => ({ id: a[0], x: a[1] / 50, z: a[2] / 50 })); m.melt(); return m; }
    if (s.it) m.item = { id: s.it[0], k: s.it[1], x: s.it[2] / 50, z: s.it[3] / 50 }; m.oid = 5000 + (s.t | 0) % 100000; m.map.fx = (s.fx || []).map(e => ({ k: e[0], team: e[1], t: e[2] / 10 }));
    const b = m.ball; b.x = s.b[0] / 50; b.y = Math.max(.3, s.b[1] / 50); b.z = s.b[2] / 50; b.h = s.b[3]; b.st = 0; b.vx = b.vy = b.vz = 0; return m;
  }
}

/* ---------- bots ---------- */
function steer(sim, p, tx, tz) {
  const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz); if (d < .35) { p.in.mx = p.in.mz = 0; return; }
  const a = Math.atan2(dx, dz), look = Math.min(d, 2.6);
  for (const o of [0, .45, -.45, .9, -.9, 1.35, -1.35, 1.8, -1.8]) { const s = p.ai.side || (p.ai.side = p.i % 2 ? 1 : -1), b = a + o * s; const x = p.x + Math.sin(b) * look, z = p.z + Math.cos(b) * look; if (!blocked(sim.map, p.x, p.z, x, z, .5) && !(sim.surv && wetAt(sim.map, x, z, MATCH - sim.clock + .8) && !wetAt(sim.map, p.x, p.z, MATCH - sim.clock)) && Math.abs(z) < sim.map.W / 2 - .4 && Math.abs(x) < sim.map.L / 2 - .4) { p.in.mx = Math.sin(b); p.in.mz = Math.cos(b); return; } }
  p.in.mx = dx / d; p.in.mz = dz / d;
}
/* walk along the streets to a place */
function walkTo(sim, p, tx, tz) {
  const m = sim.map, N = m.N, H = N / 2 - .5, d = hyp(tx - p.x, tz - p.z); if (d < .5) { p.in.mx = p.in.mz = 0; return true; } let gx = tx, gz = tz;
  if (blocked(m.floor || m, p.x, p.z, tx, tz, .5)) { const f = flow(m, tx, tz); let c = cellOf(m, p.x, p.z), n = 0; for (let k = 0; k < 7; k++) { let b = c; for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { const u = c % N + a, v = (c / N | 0) + e; if (u < 0 || v < 0 || u >= N || v >= N) continue; const w = v * N + u; if (a && e && (!m.walk[(c / N | 0) * N + u] || !m.walk[v * N + c % N])) continue; if (f[w] < f[b]) b = w; } if (b === c) break; const X = b % N - H, Z = (b / N | 0) - H; if (n && blocked(m.floor || m, p.x, p.z, X, Z, .5)) break; c = b; gx = X; gz = Z; n++; } if (!n) { p.in.mx = p.in.mz = 0; return true; } }
  const l = hyp(gx - p.x, gz - p.z) || 1; p.in.mx = (gx - p.x) / l; p.in.mz = (gz - p.z) / l; return false;
}
/* go anywhere, furniture included. r = the climbing route that leads there, null for the floor */
const routeAt = (m, x, z, y) => { if (x > 56) return m.caveR; if (y < 1) return null; let b = null, bd = 3; m.routes.forEach((r, i) => { if (Math.abs(y - r.y) < .8 && Math.abs(x - r.x) < r.hw + .4 && Math.abs(z - r.z) < r.hd + .4) { b = i; bd = 0; } for (const w of r.wp) { const d = hyp(w[0] - x, w[1] - z) + Math.abs(w[2] - y); if (d < bd) { bd = d; b = i; } } }); return b; };
/* The top of every piece of furniture (and the cellar) gets its own little map, so bots walk round whatever stands there and know where they can step off. */
const LV = .5;
function level(m, y, cave) {
  const key = cave ? 'c' : Math.round(y * 4), C = m.levels || (m.levels = new Map()); if (C.has(key)) return C.get(key); const c = m.cave, tops = cave ? [{ x: c.x, z: c.z, hw: c.hw - .85, hd: c.hd - .85 }] : m.obs.filter(b => Math.abs(b.h - y) < .3 && b.k !== 'rock' && b.k !== 'ghost'); let g = null;
  if (tops.length) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const b of tops) { x0 = Math.min(x0, b.x - b.hw); x1 = Math.max(x1, b.x + b.hw); z0 = Math.min(z0, b.z - b.hd); z1 = Math.max(z1, b.z + b.hd); } x0 -= 1.5; z0 -= 1.5; const nx = Math.ceil((x1 + 1.5 - x0) / LV) + 1, nz = Math.ceil((z1 + 1.5 - z0) / LV) + 1, w = new Uint8Array(nx * nz), bl = m.obs.filter(b => b.y0 < y + TALL && b.h > y + STEP + .05);
    for (let k = 0; k < nx * nz; k++) { const x = x0 + k % nx * LV, z = z0 + (k / nx | 0) * LV; if ((!cave && (Math.abs(x) > 47.1 || Math.abs(z) > 47.1)) || bl.some(b => hyp(Math.max(0, Math.abs(x - b.x) - b.hw), Math.max(0, Math.abs(z - b.z) - b.hd)) < .53)) continue; w[k] = tops.some(b => Math.abs(x - b.x) <= b.hw + .1 && Math.abs(z - b.z) <= b.hd + .1) ? 1 : m.obs.some(b => b.h > y - 1.5 && b.h <= y + STEP + .05 && Math.abs(x - b.x) < b.hw + .3 && Math.abs(z - b.z) < b.hd + .3) ? 0 : 2; } // 1 = stand here, 2 = thin air you can drop through
    g = { x0, z0, nx, nz, w, f: new Map() }; }
  C.set(key, g); return g;
}
function lvCell(g, x, z, air) { const i = Math.round((x - g.x0) / LV), j = Math.round((z - g.z0) / LV); let b = -1, bd = 1e9; for (let a = -5; a <= 5; a++) for (let e = -5; e <= 5; e++) { const u = i + a, v = j + e; if (u < 0 || v < 0 || u >= g.nx || v >= g.nz || g.w[v * g.nx + u] !== 1) continue; const d = hyp(g.x0 + u * LV - x, g.z0 + v * LV - z); if (d < bd) { bd = d; b = v * g.nx + u; } } return b; }
function lvFlow(g, key, src) { let f = g.f.get(key); if (f) return f; f = new Float32Array(g.w.length).fill(1e6); const B = []; for (const [c, d] of src) if (d < f[c]) { f[c] = d; B.push(c); } let q = B; while (q.length) { const n = []; for (const c of q) { const i = c % g.nx, j = c / g.nx | 0; for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { if (!a && !e) continue; const u = i + a, v = j + e, k = v * g.nx + u; if (u < 0 || v < 0 || u >= g.nx || v >= g.nz || g.w[k] !== 1 || (a && e && (g.w[j * g.nx + u] !== 1 || g.w[v * g.nx + i] !== 1))) continue; const d = f[c] + (a && e ? 1.414 : 1); if (d < f[k] - .01) { f[k] = d; n.push(k); } } } q = n; } if (g.f.size > 40) g.f.delete(g.f.keys().next().value); g.f.set(key, f); return f; }
/* one step on top of something. off = get down, on the side nearest to x,z. Returns null when there is no way, else the distance left */
function lvWalk(m, p, x, z, off) {
  const g = level(m, p.y, p.x > 56); if (!g) return null; const at = lvCell(g, p.x, p.z); if (at < 0) return null; let f, out = null;
  if (off) { const X = Math.round(x / 6) * 6, Z = Math.round(z / 6) * 6, key = 'o' + X + ',' + Z; f = g.f.get(key); if (!f) { const src = []; for (let c = 0; c < g.w.length; c++) { if (g.w[c] !== 1) continue; const i = c % g.nx, j = c / g.nx | 0; for (const [a, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let ok = true; for (let k = 1; k <= 2; k++) { const u = i + a * k, v = j + e * k; if (u < 0 || v < 0 || u >= g.nx || v >= g.nz || g.w[v * g.nx + u] !== 2) ok = false; } if (ok) { src.push([c, 4 + hyp(g.x0 + i * LV - X, g.z0 + j * LV - Z) * .5]); break; } } } f = lvFlow(g, key, src); } }
  else { const t = lvCell(g, x, z); if (t < 0) return null; f = lvFlow(g, 't' + t, [[t, 0]]); }
  if (f[at] > 1e5) return null; let c = at; for (let k = 0; k < 4; k++) { const i = c % g.nx, j = c / g.nx | 0; let b = c; for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { const u = i + a, v = j + e, q = v * g.nx + u; if (u < 0 || v < 0 || u >= g.nx || v >= g.nz || g.w[q] !== 1 || (a && e && (g.w[j * g.nx + u] !== 1 || g.w[v * g.nx + i] !== 1))) continue; if (f[q] < f[b]) b = q; } if (b === c) break; const bx = g.x0 + b % g.nx * LV, bz = g.z0 + (b / g.nx | 0) * LV; if (k > 1 && ray3(m, p.x, p.y + .9, p.z, bx, p.y + .9, bz, .5) < 1) break; c = b; }
  let X = g.x0 + c % g.nx * LV, Z = g.z0 + (c / g.nx | 0) * LV; if (off && c === at || (off && hyp(X - p.x, Z - p.z) < .3)) { const i = c % g.nx, j = c / g.nx | 0; let bd = 1e9; for (const [a, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let ok = true; for (let k = 1; k <= 2; k++) { const u = i + a * k, v = j + e * k; if (u < 0 || v < 0 || u >= g.nx || v >= g.nz || g.w[v * g.nx + u] !== 2) ok = false; } if (ok) { const d = hyp(X + a - x, Z + e - z); if (d < bd) { bd = d; out = [X + a * 2, Z + e * 2]; } } } if (out) [X, Z] = out; } else if (!off && f[at] < 2) { X = x; Z = z; }
  const l = hyp(X - p.x, Z - p.z); if (l > .12) { p.in.mx = (X - p.x) / l; p.in.mz = (Z - p.z) / l; } else p.in.mx = p.in.mz = 0; return !off && f[at] < 1.5 ? Math.min(f[at], hyp(x - p.x, z - p.z)) : Math.max(1, f[at] * LV);
}
function goTo(sim, p, x, z, r, dt) {
  const A = p.ai, m = sim.map, aim = (X, Z) => { const l = hyp(X - p.x, Z - p.z) || 1; p.in.mx = (X - p.x) / l; p.in.mz = (Z - p.z) / l; return l; };
  if (p.x > 56) { const q = r === m.caveR ? { x, z } : m.ports[r === m.topR ? 2 : 1], d = lvWalk(m, p, q.x, q.z); if (d == null || (r !== m.caveR && d < 2.4)) aim(q.x, q.z); return r === m.caveR && d != null && d < .8; }
  const down = () => { A.ri = 0; if (p.gr) { if (lvWalk(m, p, x, z, true) == null) aim(x, z); } else if (!p.in.mx && !p.in.mz) aim(p.x + Math.sin(p.ang), p.z + Math.cos(p.ang)); else aim(p.x + Math.sin(p.ang) * 2, p.z + Math.cos(p.ang) * 2); return false; };
  if (r == null) return p.y > .5 || !p.gr ? down() : walkTo(sim, p, x, z);
  const R = m.routes[r]; if (A.rk !== r) { A.rk = r; A.ri = 0; A.rt = 0; }
  if (p.gr && Math.abs(p.y - R.y) < .6) { const d = lvWalk(m, p, x, z); if (d != null) { if (d < .8) { p.in.mx = p.in.mz = 0; return true; } return false; } }
  if (!A.ri && !p.gr && p.vy > 0 && R.wp[1] && R.wp[1][2] > R.wp[0][2] + 2.6 && hyp(p.x - R.wp[0][0], p.z - R.wp[0][1]) < 2.6) { A.ri = 1; A.rt = 0; } // already on the trampoline
  if (!A.ri) { if (p.y > .5 || !p.gr) { if (p.gr) { if (lvWalk(m, p, R.wp[0][0], R.wp[0][1], true) == null) aim(R.wp[0][0], R.wp[0][1]); } else aim(p.x + Math.sin(p.ang) * 2, p.z + Math.cos(p.ang) * 2); return false; } if (walkTo(sim, p, R.wp[0][0], R.wp[0][1])) { A.ri = 1; A.rt = 0; } return false; } if (A.ri > 1 && p.y < .5 && p.gr) { A.ri = 0; return false; }
  const w = R.wp[Math.min(A.ri, R.wp.length - 1)], b = R.wp[Math.max(0, A.ri - 1)]; A.rt += dt; if (A.rt > 8) { A.ri = 0; A.rt = 0; return false; }
  if (w[2] > b[2] + 2.6) { if (p.gr && Math.abs(p.y - w[2]) > .5 && p.y > .6) { A.ri = 0; return false; } const go = p.y > w[2] + .15 || (p.vy < 0 && p.y > w[2] - .1), l = go ? aim(w[0], w[1]) : aim(b[0], b[1]); if (!go && l < .5) p.in.mx = p.in.mz = 0; return false; }
  const d = aim(w[0], w[1]); if (d < .7 && p.gr && Math.abs(p.y - w[2]) < .5) { if (A.ri < R.wp.length - 1) A.ri++; else A.ri = 0; A.rt = 0; } else if (w[2] > p.y + .35 && p.gr && d < 3) p.acts.push(['d', 0, 0, 0]); return false;
}
/* last resort: a bot that pushes against something for more than a second backs off sideways, and gives up its plan if that keeps happening */
function unstick(sim, p, dt) {
  const A = p.ai; if (p.box >= 0 || p.srch || p.frz > 0 || p.miss > 0) { A.wx = null; return; } if (A.off > 0) { A.off -= dt; p.in.mx = Math.sin(A.oa); p.in.mz = Math.cos(A.oa); return; }
  if (A.wx == null || hyp(p.x - A.wx, p.z - A.wz) > 1 || Math.abs(p.y - A.wy) > 1.5) { A.wx = p.x; A.wz = p.z; A.wy = p.y; A.wt = 0; } if (hyp(p.in.mx, p.in.mz) > .3) A.wt += dt; if (A.bx == null || hyp(p.x - A.bx, p.z - A.bz) > 4.5 || Math.abs(p.y - A.by) > 3) { A.bx = p.x; A.bz = p.z; A.by = p.y; A.bt = 0; } if (hyp(p.in.mx, p.in.mz) > .3) A.bt += dt; const pace = A.bt > 7; if (pace) { A.bt = 0; A.nu = 2; A.lu = sim.time; } if (A.wt < 1.1 && !pace) return; // going round in circles counts too
  A.wt = 0; A.nu = sim.time - (A.lu || -99) < 7 ? (A.nu || 0) + 1 : 1; A.lu = sim.time; let ba = 0, bs = -1; for (let k = 0; k < 10; k++) { const a = Math.random() * 6.283, s = ray3(sim.map, p.x, p.y + .9, p.z, p.x + Math.sin(a) * 4, p.y + .9, p.z + Math.cos(a) * 4, .5) + Math.random() * .3; if (s > bs) { bs = s; ba = a; } } A.oa = ba; A.off = .35 + A.nu * .2; A.ri = 0; if (Math.random() < .5) p.acts.push(['d', 0, 0, 0]); if (A.nu > 1) { if (A.go && A.go.k && A.seen) A.seen.add(A.go.k); A.go = A.run = A.sw = A.see = A.box = A.ex = null; A.nu = 0; }
}
function thinkHide(sim, p, dt) {
  const A = p.ai, m = sim.map, lvl = sim.level; p.in.mx = p.in.mz = 0; if (p.frz > 0) return; A.t = (A.t || 0) - dt; A.c = (A.c || 0) - dt;
  if (!p.sk) {
    if (sim.night && p.box < 0) { // pick up sweets, keep out of the light, then run for the door
      let s = null, sd = 1e9; if (sim.hd <= 0) for (const q of sim.P) if (q.sk && !(q.frz > 0)) { const d = hyp(q.x - p.x, q.z - p.z); if (d < sd) { sd = d; s = q; } }
      if (s && A.c <= 0 && (p.warn || (sd < [6, 9, 12][lvl] && sees(m, p, s)))) { A.c = 2; A.sw = null; if (sd < 9 && p.gcd <= 0) p.acts.push(['s', 0, 0, 0]); let b = null, bs = -1e9; const fs = flow(m, s.x, s.z), fp = flow(m, p.x, p.z); for (let k = 0; k < 12; k++) { const q = m.spots[Math.floor(Math.random() * m.spots.length)]; if (q.y || q.x > 56) continue; const c = cellOf(m, q.x, q.z), v = Math.min(40, fs[c]) - Math.max(0, fp[c] - fs[c] + 3) * 3 - fp[c] * .3; if (v > bs) { bs = v; b = q; } } A.run = b; A.t = 5; }
      if (sim.hd > 0 && !sim.sw.length && !A.run) { const L = m.spots.filter(q => !q.y && q.x < 56 && hyp(q.x - m.start[0], q.z - m.start[1]) > 14); A.run = L[Math.floor(Math.random() * L.length)]; A.t = 12; } // nothing to pick up yet: scatter
      if (A.run) { if (goTo(sim, p, A.run.x, A.run.z, A.run.r, dt) || A.t <= 0) A.run = null; return; }
      if (sim.open) { if (!A.ex || A.c <= 0) { A.c = 2; let b = m.exits[0], bs = -1e9; const fp = flow(m, p.x, p.z); for (const e of m.exits) { let v = -fp[cellOf(m, e.x, e.z)] * .6; if (s) v += Math.min(30, hyp(s.x - e.x, s.z - e.z)); if (v > bs) { bs = v; b = e; } } A.ex = b; } goTo(sim, p, A.ex.x, A.ex.z, null, dt); return; }
      if (A.sw == null || !sim.sw.includes(A.sw) || A.t <= 0) { const fp = flow(m, p.x, p.z); let b = null, bs = 1e9; for (const i of sim.sw) { const q = m.sweets[i], c = q.r == null ? fp[cellOf(m, q.x, q.z)] : fp[cellOf(m, m.routes[q.r].wp[0][0], m.routes[q.r].wp[0][1])] + 14, v = c + Math.random() * 14 + (s ? Math.max(0, 16 - hyp(q.x - s.x, q.z - s.z)) * 2 : 0) + (sim.P.some(o => o !== p && !o.sk && o.ai.sw === i) ? 20 : 0); if (v < bs) { bs = v; b = i; } } A.sw = b; A.t = 16; if (Math.random() < [.4, .2, .08][lvl]) { A.sw = null; A.idle = 1 + Math.random() * 2; } } if (A.idle > 0) { A.idle -= dt; return; }
      if (A.sw != null) { const q = m.sweets[A.sw]; goTo(sim, p, q.x, q.z, q.r, dt); } return;
    }
    if (p.box >= 0) return; let s = null, sd = 1e9; if (sim.hd <= 0) for (const q of sim.P) if (q.sk && !(q.frz > 0)) { const d = hyp(q.x - p.x, q.z - p.z) + Math.abs(q.y - p.y) * .7; if (d < sd) { sd = d; s = q; } }
    if (s && sd < [5, 7, 9][lvl] && A.c <= 0 && sees(m, p, s)) { A.c = 2.5; if (sd < 7 && p.gcd <= 0 && Math.random() < .7) p.acts.push(['s', 0, 0, 0]); let b = null, bs = -1e9; const fs = flow(m, s.x, s.z), fp = flow(m, p.x, p.z); for (let k = 0; k < 10; k++) { const q = m.spots[Math.floor(Math.random() * m.spots.length)]; if (q.y) continue; const c = cellOf(m, q.x, q.z), v = Math.min(34, fs[c]) - Math.max(0, fp[c] - fs[c] + 3) * 3 - fp[c] * .2; if (v > bs) { bs = v; b = q; } } A.go = b || m.spots[0]; A.box = null; A.t = 25 + Math.random() * 40; }
    if (!A.go) { const free = m.boxes.filter(b => !b.y && !sim.P.some(q => q !== p && (q.box === b.id || q.ai.box === b.id))); if (Math.random() < .42 && free.length) { const b = free[Math.floor(Math.random() * free.length)]; A.box = b.id; A.go = { x: b.x, z: b.z, y: 0, r: null }; } else { A.go = m.spots[Math.floor(Math.random() * m.spots.length)]; A.box = null; } A.t = 45 + Math.random() * 70; }
    if (A.box != null) { const b = m.boxes[A.box]; if (nearHideBox(m, p.x, p.z, p.y) === b) { p.acts.push(['a', 0, 0, 0]); A.box = null; A.go = { x: p.x, z: p.z, y: p.y, r: null }; return; } }
    if (goTo(sim, p, A.go.x, A.go.z, A.go.r, dt) && A.t <= 0 && sd > 14) A.go = null; return;
  }
  if (sim.hd > 0 || p.srch) return; let q = null, qd = [7, 10, 16][lvl] * .75;
  for (const h of sim.P) { if (h.sk || h.dead || h.box >= 0) continue; if (sim.night) { const d = hyp(h.x - p.x, h.z - p.z); if (d < [10, 16, 23][lvl] && torch(m, p, h) === 2) { if (d < qd + 8) { q = h; qd = d - 8; } } continue; } const d = hyp(h.x - p.x, h.z - p.z); if (d > qd || (d > 3 && Math.abs(angDiff(Math.atan2(h.x - p.x, h.z - p.z), p.ang)) > .8) || !sees(m, p, h)) continue; q = h; qd = d; }
  if (q) { A.see = { x: q.x, z: q.z, y: q.y }; A.st = 3; A.hint = null; } else if (A.see) { A.st -= dt; if (A.st <= 0) A.see = null; }
  if (A.see) { const same = Math.abs(A.see.y - p.y) < 1.1 && p.y > .8; if (same) { const l = hyp(A.see.x - p.x, A.see.z - p.z) || 1; p.in.mx = (A.see.x - p.x) / l; p.in.mz = (A.see.z - p.z) / l; if (l < .5 && !q) A.see = null; } else if (goTo(sim, p, A.see.x, A.see.z, routeAt(m, A.see.x, A.see.z, A.see.y), dt) && !q) A.see = null; return; }
  if (A.pause > 0) { A.pause -= dt; p.ang += Math.sin(sim.time * 2.2 + p.i) * dt * (sim.night ? 3 : 1.6); return; }
  if (!A.go || A.t <= 0) { A.seen = A.seen || new Set(); const L = (sim.night ? [] : m.boxes).map(b => ({ x: b.x, z: b.z, k: 'b' + b.id, b, r: b.y ? routeAt(m, b.x, b.z, b.y) : null })).concat(m.spots.map((s, i) => ({ x: s.x, z: s.z, k: 's' + i, r: s.r }))); if (A.seen.size > L.length * .8) A.seen.clear(); const f = flow(m, p.x, p.z); let b = null, bs = 1e9; const H = A.hint; for (const g of L) { if (A.seen.has(g.k)) continue; const c = g.r == null ? f[cellOf(m, g.x, g.z)] : f[cellOf(m, m.routes[g.r].wp[0][0], m.routes[g.r].wp[0][1])] + 8, v = (H ? hyp(g.x - H.x, g.z - H.z) * 2.2 : Math.min(99, c)) + Math.random() * [44, 30, 14][lvl] + (g.b ? [16, 8, 0][lvl] : 0) + (sim.P.some(o => o !== p && o.sk && o.ai.go && o.ai.go.k === g.k) ? 15 : 0); if (v < bs) { bs = v; b = g; } } A.hint = null; A.go = b; A.t = 26; if (!b) return; }
  if (sim.night && sim.open && !A.see) { const e = m.exits[(p.i + Math.floor(sim.time / 14)) % 2]; if (hyp(e.x - p.x, e.z - p.z) < 7) { p.ang += dt * 1.8 * Math.sin(sim.time * .9 + p.i); return; } goTo(sim, p, e.x, e.z, null, dt); return; }
  const g = A.go; if (g.b && nearHideBox(m, p.x, p.z, p.y) === g.b) { p.acts.push(['a', 0, 0, 0]); A.seen.add(g.k); A.go = null; A.pause = [2.4, 1.5, .5][lvl] * 1; return; }
  if (goTo(sim, p, g.x, g.z, g.r, dt) || (!g.b && g.r == null && p.y < .8 && hyp(g.x - p.x, g.z - p.z) < 1.8)) { A.seen.add(g.k); A.go = null; A.pause = [2.8, 1.8, .6][lvl] * 1; }
}
/* the giant looks around, walks up and throws nets */
function thinkGiant(sim, p, dt) {
  const A = p.ai, m = sim.map, G = m.big, L = sim.level; if (sim.hd > 0) return; A.t = (A.t || 0) - dt; A.vt = (A.vt || 0) - dt; if (A.vt <= 0) { A.vt = .2; let b = null, bd = [20, 27, 36][L]; for (const q of sim.P) { if (q.sk || q.cg || q.box >= 0) continue; const d = hyp(q.x - p.x, q.z - p.z); if (d > bd || d > 5 && Math.abs(angDiff(Math.atan2(q.x - p.x, q.z - p.z), p.ang)) > 1 || ray3(m, p.x, p.y + 4.6, p.z, q.x, q.y + 1, q.z, 0) < 1) continue; bd = d; b = q; } A.see = b; if (b) { A.go = { x: b.x, z: b.z }; A.t = 9; } }
  const q = A.see; if (q && !q.cg && q.box < 0) { A.on = (A.on || 0) + dt; const d = hyp(q.x - p.x, q.z - p.z) || 1, k = d / NET_V, e = [.16, .09, .05][L] * (1 + hyp(q.vx, q.vz) / 7), X = q.x + q.vx * k * .8 - p.x, Z = q.z + q.vz * k * .8 - p.z; p.ly = Math.atan2(X, Z); p.lp = Math.atan2(q.y + .5 - p.y - 4.4, Math.max(1, hyp(X, Z))); if (A.on > [1.1, .7, .4][L] && p.nt <= 0 && d < 34) { p.ly += (Math.random() - .5) * 2 * e; p.lp += (Math.random() - .5) * e; p.acts.push(['a', 0, 0, 0]); A.on = [.0, .2, .35][L]; } } else A.on = 0;
  if (!A.go || A.t <= 0) { const N = G.N, f = flow(G, p.x, p.z), near = sim.P.some(o => o.cg) && Math.random() < .3; let b = null, bs = 1e9; for (let k = 0; k < 40; k++) { const i = Math.floor(Math.random() * N * N); if (!G.walk[i] || f[i] > 1e5) continue; const x = i % N - N / 2 + .5, z = (i / N | 0) - N / 2 + .5, v = Math.abs(f[i] - 24) + Math.random() * 14 + (A.old || []).reduce((a, o) => a + Math.max(0, 18 - hyp(o[0] - x, o[1] - z)), 0) + (near ? hyp(x - m.cage.x, z - m.cage.z) : 0); if (v < bs) { bs = v; b = { x, z }; } } A.go = b; A.t = 13; if (b) { A.old = (A.old || []).concat([[b.x, b.z]]).slice(-5); } } if (!A.go) return;
  const t = cellOf(G, A.go.x, A.go.z), f = flow(G, A.go.x, A.go.z), N = G.N, c = cellOf(G, p.x, p.z); if (c === t || hyp(A.go.x - p.x, A.go.z - p.z) < 2.6 || q && hyp(q.x - p.x, q.z - p.z) < 6 && A.on > 0) { if (!q) { A.pause = (A.pause == null ? 1.6 : A.pause) - dt; p.ang += Math.sin(sim.time * 1.9 + p.i) * dt * 2.4; if (A.pause < 0) { A.pause = null; A.go = null; } } return; }
  let b = c, bs = f[c]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const e = c + j * N + i; if (f[e] < bs) { bs = f[e]; b = e; } } const x = b % N - N / 2 + .5 - p.x, z = (b / N | 0) - N / 2 + .5 - p.z, l = hyp(x, z) || 1; p.in.mx = x / l; p.in.mz = z / l; A.mt = (A.mt || 0) + dt; if (A.mt > 1) { if (hyp(p.x - (A.mx || 0), p.z - (A.mz || 0)) < 1) { A.go = null; p.acts.push(['d']); } A.mx = p.x; A.mz = p.z; A.mt = 0; }
}
/* the small ones hide, grab gingerbread, and risk a rescue when the giant is away */
function thinkMouse(sim, p, dt) {
  const A = p.ai, m = sim.map, c = m.cage, g = sim.P.find(q => q.sk), gd = g ? hyp(g.x - p.x, g.z - p.z) : 99, hot = g && sim.hd <= 0; p.rT = (p.rT || Math.random() * 3) - dt; if (p.gn > 0) return;
  if (sim.P.some(q => q.cg) && hot && !p.save && p.rT <= 0) { p.rT = 3; const gc = hyp(g.x - c.x, g.z - c.z), F = sim.P.filter(q => !q.sk && !q.cg); if (gc > [30, 25, 21][sim.level] && !F.some(q => q.save || !q.bot && hyp(q.x - c.x, q.z - c.z) < 12) && Math.random() < [.25, .4, .55][sim.level] * (F.length === 1 ? 1.5 : 1)) p.save = 14; }
  if (p.save > 0) { p.save -= dt; const gc = g ? hyp(g.x - c.x, g.z - c.z) : 99; if (gc < 15 || !sim.P.some(q => q.cg) || p.save <= 0) { p.save = 0; p.hold = 0; p.rs = 0; A.go = null; A.c = 0; } else { if (p.box >= 0) { p.acts.push(['a']); return; } if (hyp(p.x - c.x, p.z - c.z) < CAGE + 1.7 && p.y < 1) { if (!p.hold) p.acts.push(['a']); return; } const a = Math.atan2(p.x - c.x, p.z - c.z); goTo(sim, p, c.x + Math.sin(a) * (CAGE + .9), c.z + Math.cos(a) * (CAGE + .9), null, dt); return; } }
  if (hot && gd < [9, 13, 17][sim.level] && p.box < 0 && (A.fc = (A.fc || 0) - dt) <= 0 && ray3(m, g.x, g.y + 4.6, g.z, p.x, p.y + 1, p.z, 0) >= 1) { A.fc = 1.8; const fp = flow(m, p.x, p.z); let b = null, bs = -1e9; for (let k = 0; k < 14; k++) { const q = m.spots[Math.floor(Math.random() * m.spots.length)]; if (q.y) continue; const v = Math.min(36, hyp(q.x - g.x, q.z - g.z)) - fp[cellOf(m, q.x, q.z)] * .6 + (ray3(m, g.x, g.y + 4.6, g.z, q.x, 1, q.z, 0) < 1 ? 14 : 0); if (v > bs) { bs = v; b = q; } } if (b) { A.go = b; A.box = null; A.t = 20 + Math.random() * 25; A.ck = null; } if (Math.random() < .3) p.acts.push(['d']); if (p.gcd <= 0 && Math.random() < .5) p.acts.push(['s']); }
  if (A.ck == null && hot && gd > 26 && p.box < 0 && Math.random() < dt * .05 && sim.sw.length) { const fp = flow(m, p.x, p.z); let b = null, bd = 26; for (const i of sim.sw) { const q = m.sweets[i], d = fp[cellOf(m, q.x, q.z)]; if (d < bd) { bd = d; b = i; } } A.ck = b; A.kt = 9; } if (A.ck != null) { A.kt -= dt; if (!sim.sw.includes(A.ck) || A.kt < 0 || gd < 18) A.ck = null; else { const q = m.sweets[A.ck]; goTo(sim, p, q.x, q.z, null, dt); return; } }
  if (hot && p.gcd <= 0 && p.box < 0 && p.gr && hyp(p.vx, p.vz) < 1 && Math.random() < dt * .12) { const a0 = p.ang; for (let k = 0; k < 4; k++) { p.ang = k * Math.PI / 2; if (boreAt(m, p)) { p.acts.push(['s']); return; } } p.ang = a0; }
  const c0 = A.c; thinkHide(sim, p, dt); if (A.c !== c0) p.acts = p.acts.filter(a => a[0] !== 's');
}
/* disguise game */
function thinkDis(sim, p, dt) {
  const A = p.ai, m = sim.map, lvl = sim.level; p.in.mx = p.in.mz = 0; if (p.frz > 0 || p.miss > 0) return; A.t = (A.t || 0) - dt; A.c = (A.c || 0) - dt; const alive = sim.dec.filter(o => !sim.gone.includes(o.id));
  if (!p.sk) {
    let s = null, sd = 1e9; if (sim.hd <= 0) for (const q of sim.P) if (q.sk && !(q.frz > 0)) { const d = hyp(q.x - p.x, q.z - p.z); if (d < sd) { sd = d; s = q; } }
    if (!p.dis && s && sd < 8 && A.c <= 0 && sees(m, p, s)) { A.c = 3; A.go = null; }
    if (p.dis && s && sd < 3 && A.c <= 0) { A.c = 2; if (Math.random() < .3) { p.acts.push(['a', 0, 0, 0]); A.go = null; return; } } // nerves
    if (!A.go) { const fs = s ? flow(m, s.x, s.z) : null, fp = flow(m, p.x, p.z); let b = null, bs = -1e9; for (let k = 0; k < 14; k++) { const o = alive[Math.floor(Math.random() * alive.length)] || m.spots[0], a = Math.random() * 6.283, x = o.x + Math.sin(a) * 3, z = o.z + Math.cos(a) * 3, c = cellOf(m, x, z); if (!m.walk[c] || blocked(m.floor, x, z, x + .01, z, 1)) continue; const v = (fs ? Math.min(40, fs[c]) : Math.min(30, hyp(x - m.start[0], z - m.start[1]))) - fp[c] * .35 + Math.random() * 14 - (sim.P.some(q => q !== p && !q.sk && hyp(q.x - x, q.z - z) < 4) ? 20 : 0); if (v > bs) { bs = v; b = { x, z }; } } A.go = b; A.t = 25 + Math.random() * 50; if (!b) return; if (p.dis) p.acts.push(['a', 0, 0, 0]); A.at = 0; }
    if (!A.at) { if (goTo(sim, p, A.go.x, A.go.z, null, dt)) { A.at = 1; if (!p.dis) p.acts.push(['a', 0, 0, 0]); } } else if (A.t <= 0 && sd > 20) { A.go = null; } return;
  }
  if (sim.hd > 0) return; let q = null, qd = [8, 11, 16][lvl]; for (const h of sim.P) { if (h.sk || h.dead) continue; const d = hyp(h.x - p.x, h.z - p.z); if (h.dis && hyp(h.vx, h.vz) < .6) continue; if (d > qd || !sees(m, p, h) || (d > 3 && Math.abs(angDiff(Math.atan2(h.x - p.x, h.z - p.z), p.ang)) > .9)) continue; q = h; qd = d; }
  if (q) { A.see = q.i; A.st = 2.5; } else if (A.see != null) { A.st -= dt; if (A.st <= 0) A.see = null; }
  if (A.see != null) { const h = sim.P[A.see]; if (h.sk) { A.see = null; return; } if (h.dis && hyp(h.x - p.x, h.z - p.z) < 1.9) { p.acts.push(['a', 0, 0, 0]); return; } goTo(sim, p, h.x, h.z, routeAt(m, h.x, h.z, h.y), dt); return; }
  if (A.pause > 0) { A.pause -= dt; return; } if (p.tr <= 0 && A.go && hyp(A.go.x - p.x, A.go.z - p.z) < 4) { p.ang += Math.sin(sim.time * 1.6 + p.i) * dt * 2; return; }
  if (!A.go || A.t <= 0) { const f = flow(m, p.x, p.z), L = alive.map(o => ({ x: o.x, z: o.z })).concat(sim.P.filter(h => !h.sk && h.dis).map(h => ({ x: h.x, z: h.z, h: h.i }))); let b = null, bs = 1e9; for (const o of L) { const v = f[cellOf(m, o.x, o.z)] + Math.random() * [40, 26, 16][lvl] + (sim.P.some(u => u !== p && u.sk && u.ai.go && hyp(u.ai.go.x - o.x, u.ai.go.z - o.z) < 1) ? 20 : 0); if (v < bs) { bs = v; b = o; } } A.go = b; A.t = 22; if (!b) return; }
  if (hyp(A.go.x - p.x, A.go.z - p.z) < 1.8) { p.acts.push(['a', 0, 0, 0]); A.go = null; A.pause = [1.8, 1, .4][lvl]; return; } goTo(sim, p, A.go.x, A.go.z, null, dt);
}
const this_hit = (sim, p) => sim.time - p.hitT < 1.2 && p.hp < p.max * .97;
function thinkSurv(sim, p, dt) {
  const A = p.ai, m = sim.map, t = MATCH - sim.clock, slow = [1.7, 1.15, .75][sim.level]; A.f = (A.f || 0) - dt; A.w = (A.w || 0) - dt;
  const lasts = (x, z, s) => { const k = tileAt(m, x, z); return !!k && k.bt > t + s; }, safe = Math.min(m.fall ? 8 : 5, sim.clock * .5), spot = k => k.hw ? { x: k.x + (Math.random() - .5) * k.hw * 1.2, z: k.z + (Math.random() - .5) * k.hd * 1.2, bt: k.bt } : k;
  if (A.w <= 0) { A.w = .8 + Math.random(); A.str = Math.random() < .5 ? 1 : -1; let b = null, bs = 1e9; for (const k of m.tiles) if (k.bt > t + 14 && k.k !== 'bridge') { const s = hyp(k.x - p.x, k.z - p.z) + Math.random() * 9; if (s < bs) { bs = s; b = k; } } A.go = spot(b || m.tiles.reduce((a, k) => k.bt > a.bt ? k : a)); A.brave = Math.random(); }
  const foe = sim.nearFoe(p, 12), fd = foe ? hyp(foe.x - p.x, foe.z - p.z) || .01 : 99, box = sim.nearBox(p, 15), bd = box ? hyp(box.x - p.x, box.z - p.z) || .01 : 99; let star = null, sd = 9; for (const s of sim.stars) { const d = hyp(s.x - p.x, s.z - p.z); if (d < sd && lasts(s.x, s.z, 2)) { sd = d; star = s; } }
  const late = sim.P.filter(q => !q.dead).length <= 2 || t > 138, weak = p.hp < p.max * (t < 90 ? .5 : .35), bold = late || this_hit(sim, p) || A.brave < .1 + t / 420, strong = foe && p.hp * (1 + p.pw * .1) > foe.hp * (1 + foe.pw * .1) * .8;
  let tx = A.go.x, tz = A.go.z, aim = null;
  if (!lasts(p.x, p.z, safe)) { let b = null, bs = 1e9; for (const k of m.tiles) if (k.bt > t + safe + 5 && k.k !== 'bridge') { const s = hyp(k.x - p.x, k.z - p.z) + k.d * .15; if (s < bs) { bs = s; b = k; } } if (!b) b = m.tiles.reduce((a, k) => k.bt > a.bt ? k : a); tx = b.x; tz = b.z; }
  else if (foe && !late && (weak ? fd < 7.5 : !bold && fd < 4)) { tx = p.x + (p.x - foe.x) + -p.x * .3; tz = p.z + (p.z - foe.z) - p.z * .3; }
  else if (star && (sd < fd || strong)) { tx = star.x; tz = star.z; }
  else if (foe && (late || (bold && fd < 6.5) || (strong && fd < 5 && A.brave < .6))) { const w = p.c.range * .72, dx = (p.x - foe.x) / fd, dz = (p.z - foe.z) / fd; tx = foe.x + dx * w - dz * A.str * 1.6; tz = foe.z + dz * w + dx * A.str * 1.6; }
  else if (box && lasts(box.x, box.z, 6)) { const w = Math.max(1.5, p.c.range * .6); tx = box.x + (p.x - box.x) / bd * w; tz = box.z + (p.z - box.z) / bd * w; }
  if (m.place) { if (!tileAt(m, tx, tz) || wetAt(m, tx, tz, t + 1)) { tx = A.go.x; tz = A.go.z; } const w = wayTo(m, p, tx, tz, t), d = drift(m, p.x, p.z, t, { x: 0, z: 0 }); if (d.x || d.z) { const l = hyp(w[0] - p.x, w[1] - p.z) || 1; w[0] -= d.x * .4 * Math.min(1, l / 2) ; w[1] -= d.z * .4 * Math.min(1, l / 2); } tx = w[0]; tz = w[1]; }
  steer(sim, p, tx, tz);
  if (A.ux == null || hyp(p.x - A.ux, p.z - A.uz) > .9) { A.ux = p.x; A.uz = p.z; A.ut = 0; } else if (hyp(p.in.mx, p.in.mz) > .3) A.ut += dt; if (A.ut > 1.3) { A.ut = 0; A.w = 0; A.sd = .5; const a = Math.random() * 6.283; for (let k = 0; k < 8; k++) { const b = a + k * .785, x = p.x + Math.sin(b) * 2.6, z = p.z + Math.cos(b) * 2.6; if (!wetAt(m, x, z, t + 2) && !blocked(m, p.x, p.z, x, z, .5)) { A.sa = b; break; } A.sa = b; } }
  if (A.sd > 0) { A.sd -= dt; if (!wetAt(m, p.x + Math.sin(A.sa) * 1.2, p.z + Math.cos(A.sa) * 1.2, t + 1)) { p.in.mx = Math.sin(A.sa); p.in.mz = Math.cos(A.sa); } }
  if (A.f > 0 || !sim.canAct(p)) return;
  if (foe && p.sup >= 1) { const n = p.ci, go = n === 4 ? p.hp < p.max * .45 && fd < 8 : fd < [5.5, 4, 7.5, 6.5, 0, 7, 8][n]; if (go && !(n === 2 && !lasts(p.x + (foe.x - p.x) / fd * 5, p.z + (foe.z - p.z) / fd * 5, 1))) { p.acts.push(['s', 0, 0, 0]); A.f = .6 * slow; return; } }
  if (botDodge(sim, p, dt, (x, z) => lasts(x, z, 1.5))) return;
  if (p.ammo < 1 || p.wind) return; const seen = foe && fd < p.c.range + .2 && (p.c.lob || !blocked(m, p.x, p.z, foe.x, foe.z));
  if (seen && mayHit(sim, p, foe) && (bold || late || (A.brave < .6 && fd < 4.5))) { const k = p.c.lob ? .5 : .1, dx = foe.x + foe.vx * k - p.x, dz = foe.z + foe.vz * k - p.z; p.acts.push(['a', dx, dz, clamp(hyp(dx, dz) / p.c.range, .15, 1)]); A.f = (.45 + Math.random() * .6) * slow; }
  else if (box && bd < p.c.range + .4 && (p.ammo >= 1.6 || fd > 9)) { p.acts.push(['a', box.x - p.x, box.z - p.z, clamp(bd / p.c.range, .15, 1)]); A.f = (.4 + Math.random() * .4) * slow; }
}
/* at most two bots go for the same victim at once, so nobody gets buried */
function mayHit(sim, p, q) { const L = q.hunters || (q.hunters = {}), T = sim.time; let n = 0; for (const i in L) { if (T - L[i] > 1.1) delete L[i]; else if (+i !== p.i) n++; } if (n >= 2) return false; L[p.i] = T; return true; }
/* bots sidestep an attack they see coming, now and then */
function botDodge(sim, p, dt, ok) {
  if (p.dcd > 0 || !sim.canAct(p)) return false; const A = p.ai; for (const q of sim.foes(p)) { if (!q.wind || A.dw === q.wind) continue; const dx = p.x - q.x, dz = p.z - q.z, d = hyp(dx, dz); if (d > q.c.range + .8 || Math.abs(angDiff(Math.atan2(dx, dz), Math.atan2(q.wind.ax, q.wind.az))) > .5) continue; A.dw = q.wind; if (Math.random() > [.1, .28, .5][sim.level]) continue; const s = Math.random() < .5 ? 1 : -1; for (const k of [s, -s]) { const X = -dz / (d || 1) * k, Z = dx / (d || 1) * k; if (ok && !ok(p.x + X * 2.7, p.z + Z * 2.7)) continue; p.acts.push(['d', X, Z, 0]); return true; } } return false;
}
/* Basketball teamwork. Nobody has a fixed place: twice a second the team looks at the game again and shares out the jobs,
   people included, so bots press, follow a free rival or run into open space wherever that is. */
function teamPlan(sim, team) {
  const P = sim.plans || (sim.plans = {}); let q = P[team]; if (q && sim.time - q.t < .45) return q; q = P[team] = { t: sim.time, job: {} }; const m = sim.map, b = sim.ball, dir = team ? -1 : 1, own = -hoopX(m, team), M = sim.P.filter(p => p.team === team && !p.dead), R = sim.P.filter(p => p.team !== team && !p.dead), h = b.h >= 0 ? sim.P[b.h] : null, near = (x, z) => M.filter(p => !q.job[p.i]).sort((a, c) => hyp(a.x - x, a.z - z) - hyp(c.x - x, c.z - z));
  if (h && h.team === team) { // attack: spread out, stay reachable, threaten the hoop
    const taken = [{ x: h.x, z: h.z }]; for (const p of M) { if (p === h) continue; let best = null, bs = -1e9; for (let i = 0; i < 14; i++) { const x = clamp(h.x + dir * (Math.random() * 12 - 2), -m.L / 2 + 1.5, m.L / 2 - 1.5), z = (Math.random() - .5) * (m.W - 3), open = Math.min(5, ...R.map(r => hyp(r.x - x, r.z - z))), space = Math.min(6, ...taken.map(r => hyp(r.x - x, r.z - z))), sh = hyp(hoopX(m, team) - x, z), v = open * 1.3 + space * 1.2 - hyp(p.x - x, p.z - z) * .3 - Math.max(0, sh - m.arc) * .35 - Math.max(0, hyp(h.x - x, h.z - z) - 11); if (v > bs) { bs = v; best = { x, z }; } } taken.push(best); q.job[p.i] = { k: 'open', ...best }; } return q;
  }
  const X = h ? h.x : b.st === 1 && b.goal ? b.goal.hx : b.x + b.vx * .3, Z = h ? h.z : b.st === 1 ? 0 : b.z + b.vz * .3, danger = h && hyp(own - h.x, h.z) < m.arc + 2, n = sim.size > 3 ? 2 : h && !danger ? 1 : 2;
  for (const p of near(X, Z).slice(0, n)) q.job[p.i] = { k: 'ball' };
  for (const r of R.filter(r => r !== h).sort((a, c) => hyp(own - a.x, a.z) - hyp(own - c.x, c.z))) { const p = near(r.x, r.z)[0]; if (p) q.job[p.i] = { k: 'mark', r: r.i }; }
  for (const p of M) if (!q.job[p.i]) q.job[p.i] = { k: 'ball' }; return q;
}
function think(sim, p, dt) {
  const A = p.ai, m = sim.map, b = sim.ball, T = sim.time; if (p.dead) { p.in.mx = p.in.mz = 0; return; }
  A.w = (A.w || 0) - dt; if (A.jx == null || A.w <= 0) { A.w = .8 + Math.random(); A.jx = (Math.random() - .5) * 2; A.jz = (Math.random() - .5) * 4; }
  const dir = p.team ? -1 : 1, hx = hoopX(m, p.team), mates = sim.P.filter(q => q.team === p.team && !q.dead), foes = sim.foes(p), near = sim.nearFoe(p, 20), nd = near ? hyp(near.x - p.x, near.z - p.z) || .01 : 99, slow = [1.7, 1.15, .75][sim.level]; A.f = (A.f || 0) - dt;
  if (b.h === p.i) {
    const d = shotDist(m, p), ch = shotChance(m, p, foes, sim.has(p, 'mud')), hold = T - (p.gotBall || 0); { let q = null; if (m.tramp.length && d > 4) { if (A.tq == null || A.w === undefined || Math.random() < dt * .5) A.tq = Math.random() < .6; if (A.tq) for (const e of m.tramp) if (e.x * hx > 0 && e.t <= 0 && hyp(e.x - p.x, e.z - p.z) < 11 && (!q || hyp(e.x - p.x, e.z - p.z) < hyp(q.x - p.x, q.z - p.z))) q = e; } if (q) steer(sim, p, q.x, q.z); else steer(sim, p, hx - dir * 1.6, A.jz * .45); }
    const want = d < 2.8 || (hold > (sim.size > 3 ? 1.7 : 2.5) * slow && (ch > .66 && Math.random() < dt * 1.7 / slow || d < m.arc + 1.4 && d > m.arc && nd > 3.5 && Math.random() < dt / slow || (nd < 3 && d < m.arc + 1.5 && Math.random() < dt * 2 / slow) || (p.hp < p.max * .35 && d < m.arc + 3)));
    if (want) { p.acts.push(['a', 0, 0, 0]); return; }
    if (hold > .5 && nd < 3.6 && Math.random() < dt * 2.4) { let o = null, bs = .5; for (const q of mates) { if (q === p) continue; const l = hyp(q.x - p.x, q.z - p.z); if (l > 13 || l < 3) continue; const v = (d - shotDist(m, q)) * .5 + Math.min(5, ...foes.map(f => hyp(f.x - q.x, f.z - q.z))) - Math.min(5, nd); if (v > bs) { bs = v; o = q; } } if (o) { const dx = o.x + o.vx * .5 - p.x, dz = o.z + o.vz * .5 - p.z, l = hyp(dx, dz); p.acts.push(['a', dx, dz, clamp((l - 3) / 10, 0, 1)]); return; } }
    if (botDodge(sim, p, dt)) return; if (p.dcd <= 0 && nd < 2.4 && Math.random() < dt * [.5, 1.1, 2][sim.level]) { const X = (hx - p.x) / (d || 1), Z = -p.z / (d || 1), s = (near.x - p.x) * -Z + (near.z - p.z) * X > 0 ? -1 : 1; p.acts.push(['d', X * .6 - Z * s, Z * .6 + X * s, 0]); } return;
  }
  const holder = b.h >= 0 ? sim.P[b.h] : null, job = teamPlan(sim, p.team).job[p.i] || { k: 'ball' }; let tx, tz;
  if (job.k === 'open') { tx = job.x; tz = job.z; }
  else if (job.k === 'mark' && !sim.P[job.r].dead) { const r = sim.P[job.r], l = hyp(-hx - r.x, r.z) || 1; tx = r.x + (-hx - r.x) / l * 1.9; tz = r.z - r.z / l * 1.9; }
  else if (holder) { const w = Math.min(2.4, p.c.range * .5), l = hyp(-hx - holder.x, holder.z) || 1; tx = holder.x + (-hx - holder.x) / l * w; tz = holder.z - holder.z / l * w + A.jz * .15; }
  else if (b.st === 1 && b.goal) { tx = b.goal.hx * .86; tz = A.jz * .5; } else { tx = b.x + b.vx * .3; tz = b.z + b.vz * .3; }
  if (sim.item && job.k !== 'ball') { const e = sim.item, l = hyp(e.x - p.x, e.z - p.z); if (l < [7, 11, 15][sim.level] && !mates.some(q => q !== p && !q.dead && hyp(q.x - e.x, q.z - e.z) < l)) { tx = e.x; tz = e.z; } }
  if (p.hp < p.max * .28 && nd < 5 && job.k !== 'ball') { tx = p.x + (p.x - near.x); tz = p.z + (p.z - near.z); }
  for (const z of sim.zones) if (z.o.team !== p.team && z.k === 3 && p.ci !== 4 && hyp(z.x - p.x, z.z - p.z) < z.r + 1) { tx += (p.x - z.x) * 2; tz += (p.z - z.z) * 2; }
  steer(sim, p, clamp(tx, -m.L / 2 + 1, m.L / 2 - 1), clamp(tz, -m.W / 2 + 1, m.W / 2 - 1));
  if (botDodge(sim, p, dt)) return; let t = near, td = nd; if (holder && holder.team !== p.team && sim.hittable(holder)) { const h = hyp(holder.x - p.x, holder.z - p.z); if (h < p.c.range + .3) { t = holder; td = h; } }
  if (!t || A.f > 0 || !sim.canAct(p) || p.wind) return;
  if (p.sup >= 1) { const n = p.ci, go = n === 0 ? td < 6 : n === 1 ? td < 4 : n === 2 ? td < 7.5 && !blocked(m, p.x, p.z, t.x, t.z, .4) : n === 3 ? td < 7 : n === 4 ? (p.hp < p.max * .45 || mates.some(q => q !== p && q.hp < q.max * .4 && hyp(q.x - p.x, q.z - p.z) < 7)) && td < 8 : n === 5 ? td < 9 : td < 8.5; if (go && T - (sim.lastSup || -9) > 1.4) { sim.lastSup = T; p.acts.push(['s', 0, 0, 0]); A.f = .8 * slow; return; } }
  if (p.ammo >= 1 && td < p.c.range + .2 && (p.c.lob || !blocked(m, p.x, p.z, t.x, t.z)) && mayHit(sim, p, t)) { const k = p.c.lob ? .6 : p.c.wind + .05, dx = t.x + t.vx * k - p.x, dz = t.z + t.vz * k - p.z; p.acts.push(['a', dx, dz, clamp(hyp(dx, dz) / p.c.range, .15, 1)]); A.f = (.5 + Math.random() * .6) * slow; }
}
/* shorter rounds for an evening */
Match.prototype.quick = function () { if (this.surv) return; if (this.gi) return; if (this.hide) { this.fast = true; this.clock = huntT(this.P.length, this.night ? 1 : this.dg ? 2 : 0, true); if (this.night) this.goal = Math.ceil(this.goal * .9); } else this.clock = 110; };
root.Sim = { GEANT, GNAW_CD, giN, giT, G_T, BIG, NET_R, NET_V, CAGE, REVEAL, march, holesIn, boreAt, EVEN, huntT, QUICK, SV_HP, BK_HP, ICE, FX_T, SMOKE, GAD_T, LOOKS, decoys, HMAPS, maxHp, DODGE_V, DODGE_T, HIDE, HUNT_T, V_SEEK, V_HIDE, pace, stroll, ray3, sees, torch, bound, goTo, routeAt, BEAM, CORE, nearHideBox, flow, cellOf, pathLen, SURV, STAR_HP, HEX, LAKE, tileAt, wetAt, drift, windAt, CHARS, F, MATCH, WIN, HOOP_Y, Match, makeMap, collide, blocked, hoopX, shotDist, shotChance, clamp, angDiff };
})(typeof window !== 'undefined' ? window : globalThis);
