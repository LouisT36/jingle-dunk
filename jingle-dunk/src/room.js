// One room = one of these. It lives in memory only while somebody is connected, and stores nothing.
import { DurableObject } from "cloudflare:workers";

const MAX_PEERS = 14, GRACE = 4000, SILENT = 3500, GONE = 30000;
const num = (v) => typeof v === "number" && Number.isFinite(v);
const obj = (v) => v && typeof v === "object" && !Array.isArray(v);
const check = { n: (v) => typeof v === "string" && v.length <= 12, c: num, t: num, j: num, i: (v) => Array.isArray(v) && v.length <= 12 && v.every(num), h: obj, s: obj };
const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");

export class Room extends DurableObject {
  peers = new Map(); host = null; open = null; code = ""; told = "null"; toldAt = 0; beat = null; count = 0;

  async fetch(request) {
    this.code = new URL(request.url).pathname.slice(-4).toUpperCase();
    const [client, ws] = Object.values(new WebSocketPair()); ws.accept();
    if (this.count >= MAX_PEERS + 6) { ws.close(4001, "full"); return new Response(null, { status: 101, webSocket: client }); }
    this.count++; this.beat ||= setInterval(() => this.sweep(), 10000);
    let me = null, tokens = 100, at = Date.now(), over = 0, joining = false, closed = false; const early = [];
    const handle = (m) => {
      if (m.k === "p") this.apply(me, m.d);
      else if (m.k === "hb") me.seen = Date.now();
      else if (m.k === "o" && this.host === me) { const o = m.d; this.open = Array.isArray(o) && [3, 5, 10, 20].includes(o[0]) && num(o[1]) && typeof o[2] === "string" ? [this.code, o[0], o[1], o[2].slice(0, 12), o[3] ? 1 : 0] : null; this.tell(); }
      else if (m.k === "leave") { const p = me; me = null; this.drop(p); }
    };
    ws.addEventListener("message", async (e) => {
      const now = Date.now(); tokens = Math.min(100, tokens + (now - at) * 0.045); at = now;
      if (tokens < 1) { if (++over > 400) ws.close(4002, "too fast"); return; } tokens--;
      if (typeof e.data !== "string" || e.data.length > 8192) return;
      let m; try { m = JSON.parse(e.data); } catch { return; } if (!obj(m)) return;
      if (m.k !== "join") { if (me) handle(m); else if (joining && early.length < 20) early.push(m); return; }
      if (me || joining || typeof m.token !== "string" || m.token.length < 16 || m.token.length > 80) return;
      joining = true; const id = await hash(m.token), old = this.peers.get(id); joining = false; if (closed) return;
      if (!old && this.peers.size >= MAX_PEERS) { ws.send('{"k":"refused"}'); return; }
      if (old) { clearTimeout(old.gone); me = old; const was = old.ws; me.ws = ws; if (was && was !== ws) try { was.close(4003, "replaced"); } catch {} }
      else { me = { id, ws, data: {}, seen: now }; this.peers.set(id, me); }
      this.send(me, { k: "in", id, peers: [...this.peers.values()].filter((p) => p !== me).map((p) => { const { i, ...d } = p.data; return [p.id, d]; }) });
      this.apply(me, m.d); for (const x of early.splice(0)) if (me) handle(x);
    });
    const end = () => { if (closed) return; closed = true; this.count--; if (me && me.ws === ws) { me.ws = null; const p = me; p.gone = setTimeout(() => this.drop(p), GRACE); } };
    ws.addEventListener("close", (e) => { end(); try { ws.close(); } catch {} }); ws.addEventListener("error", end);
    return new Response(null, { status: 101, webSocket: client });
  }
  send(p, m) { if (p.ws) try { p.ws.send(typeof m === "string" ? m : JSON.stringify(m)); } catch {} }
  cast(from, patch) { // sticks and buttons only matter to the host, so only the host gets them
    const { i, ...rest } = patch, all = Object.keys(rest).length ? JSON.stringify({ k: "p", id: from.id, d: rest }) : null;
    for (const p of this.peers.values()) { if (p === from) continue; if (p === this.host && i !== undefined) this.send(p, { k: "p", id: from.id, d: patch }); else if (all) this.send(p, all); }
  }
  apply(me, patch) {
    const out = {}; let denied = false;
    for (const [k, v] of Object.entries(obj(patch) ? patch : {})) {
      if (!Object.hasOwn(check, k) || (v !== null && !check[k](v))) continue;
      if (k === "h" && v && this.host !== me) { // one host at a time; the place is free when the host left, gave it up or went silent
        const h = this.host; if (h && h.ws && !(h.data.h && h.data.h.q) && Date.now() - h.seen <= SILENT + (h.data.h && h.data.h.p === "lobby" ? GONE : 0)) { denied = true; continue; }
        if (h) { delete h.data.h; delete h.data.s; this.cast(h, { h: null, s: null }); this.send(h, { k: "deny" }); }
        this.host = me;
      }
      if (k === "s" && this.host !== me) continue;
      if (k === "h" && v === null && this.host === me) { this.host = null; this.open = null; this.tell(); }
      if (v === null) delete me.data[k]; else me.data[k] = v; out[k] = v;
    }
    me.seen = Date.now(); if (denied) this.send(me, { k: "deny" }); if (Object.keys(out).length) this.cast(me, out);
  }
  drop(p) {
    clearTimeout(p.gone); if (this.peers.get(p.id) !== p) return; this.peers.delete(p.id);
    if (this.host === p) { this.host = null; this.open = null; this.tell(); }
    const m = JSON.stringify({ k: "bye", id: p.id }); for (const q of this.peers.values()) this.send(q, m);
    if (!this.peers.size && this.beat) { clearInterval(this.beat); this.beat = null; }
  }
  sweep() { for (const p of [...this.peers.values()]) if (Date.now() - p.seen > GONE) { const w = p.ws; p.ws = null; if (w) try { w.close(4004, "silent"); } catch {} this.drop(p); } this.tell(); if (!this.count && !this.peers.size && this.beat) { clearInterval(this.beat); this.beat = null; } }
  tell() { // keep the public list up to date, and refresh the entry now and then so that a crashed room disappears
    const o = JSON.stringify(this.open), now = Date.now(); if (o === this.told && (!this.open || now - this.toldAt < 90000)) return;
    this.told = o; this.toldAt = now; this.ctx.waitUntil(this.env.LOBBY.getByName("main").set(this.code, this.open).catch(() => { this.told = ""; }));
  }
}
