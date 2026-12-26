// The public list of open games. It sleeps between changes, so an open list screen costs next to nothing.
import { DurableObject } from "cloudflare:workers";
const OLD = 240000;

export class Lobby extends DurableObject {
  async fetch() {
    const [client, ws] = Object.values(new WebSocketPair());
    if (this.ctx.getWebSockets().length >= 500) { ws.accept(); ws.close(4001, "full"); return new Response(null, { status: 101, webSocket: client }); }
    this.ctx.acceptWebSocket(ws); ws.send(await this.list()); return new Response(null, { status: 101, webSocket: client });
  }
  async rooms() { return [...(await this.ctx.storage.list({ prefix: "r:" })).entries()]; }
  async list() { const now = Date.now(); return JSON.stringify({ k: "list", l: (await this.rooms()).filter(([, v]) => now - v.t < OLD).sort((a, b) => b[1].t - a[1].t).slice(0, 20).map(([, v]) => v.o) }); }
  async set(code, o) { // called only by rooms
    const k = "r:" + code, old = await this.ctx.storage.get(k);
    if (o) await this.ctx.storage.put(k, { o, t: Date.now() }); else await this.ctx.storage.delete(k);
    if (JSON.stringify(old && old.o) !== JSON.stringify(o || undefined)) await this.tell();
    if (o && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + OLD);
  }
  async tell() { const m = await this.list(); for (const w of this.ctx.getWebSockets()) try { w.send(m); } catch {} }
  async alarm() { const now = Date.now(), all = await this.rooms(), dead = all.filter(([, v]) => now - v.t >= OLD); if (dead.length) { await this.ctx.storage.delete(dead.map(([k]) => k)); await this.tell(); } if (dead.length < all.length) await this.ctx.storage.setAlarm(now + OLD); }
  webSocketMessage() {}
  webSocketClose(ws) { try { ws.close(); } catch {} }
}
