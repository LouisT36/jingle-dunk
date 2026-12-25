// Jingle Dunk on Cloudflare. The match itself runs on one player's phone; this only passes messages between the phones in a room.
import { Room } from "./room.js";
import { Lobby } from "./lobby.js";
export { Room, Lobby };

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/health") return new Response("ok");
    const m = pathname.match(/^\/ws\/([a-z]{4}|list)$/);
    if (!m) return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    // "list" is the list of open games; any four letters are a room of their own, started near its first player
    return m[1] === "list" ? env.LOBBY.getByName("main").fetch(request) : env.ROOMS.getByName(m[1]).fetch(request);
  },
};
