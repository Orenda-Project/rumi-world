// One small room per WiFi network (or per room code). Nothing is stored: a Rumi exists only while its socket is open.
import { DurableObject } from 'cloudflare:workers'
import { COLORS, MAX, allowed, cleanCode, cleanName, cleanState, roomName } from './rules.js'

export default {
  async fetch(req, env) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Rumi World rooms', { status: 200 })
    if (!allowed(req.headers.get('Origin'))) return new Response('Not from here', { status: 403 })
    const name = await roomName(req.headers.get('CF-Connecting-IP') ?? '', cleanCode(new URL(req.url).searchParams.get('code')), env.SALT)
    return env.ROOM.get(env.ROOM.idFromName(name)).fetch(new Request('https://room/', { headers: { Upgrade: 'websocket' } })) // the address goes no further than this line
  },
}
export class Room extends DurableObject {
  speed = new WeakMap()
  async fetch() {
    const { 0: client, 1: ws } = new WebSocketPair(); this.ctx.acceptWebSocket(ws)
    return new Response(null, { status: 101, webSocket: client })
  }
  tell(msg, but) { const s = JSON.stringify(msg); for (const w of this.ctx.getWebSockets()) if (w !== but && w.deserializeAttachment()) try { w.send(s) } catch { /* closing */ } }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 300) return ws.close(4002, 'bad message')
    const now = Date.now(), v = this.speed.get(ws) ?? { t: now, n: 0 }; if (now - v.t > 1000) { v.t = now; v.n = 0 } this.speed.set(ws, v); if (++v.n > 15) return // too chatty: drop it
    let m; try { m = JSON.parse(raw) } catch { return ws.close(4002, 'bad message') }
    const me = ws.deserializeAttachment()
    if (!me) { // hello first
      if (this.ctx.getWebSockets().filter((w) => w.deserializeAttachment()).length >= MAX) return ws.close(4001, 'full')
      const s = cleanState(m?.s); if (!s || !Number.isInteger(m.c) || m.c < 0 || m.c >= COLORS) return ws.close(4002, 'bad message')
      const it = { i: crypto.randomUUID().slice(0, 8), n: cleanName(m.n), c: m.c, s }; ws.send(JSON.stringify({ all: this.ctx.getWebSockets().map((w) => w.deserializeAttachment()).filter(Boolean) })); ws.serializeAttachment(it); this.tell({ in: it }, ws); return
    }
    const s = cleanState(m); if (!s) return; me.s = s; ws.serializeAttachment(me); this.tell({ i: me.i, s }, ws)
  }
  webSocketClose(ws) { const me = ws.deserializeAttachment(); if (me) this.tell({ out: me.i }, ws) }
  webSocketError(ws) { this.webSocketClose(ws) }
}
