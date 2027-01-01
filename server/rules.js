// What the room server accepts. Pure functions, so they can be tested without a server.
export const MAX = 24, COLORS = 6, FORMS = ['blob', 'hourglass', 'magnifier', 'megaphone', 'bird', 'fish', 'kangaroo', 'trio', 'heart', 'pencil', 'clock', 'steps', 'bulb', 'cube', 'wings'], PLACES = 12, HIGH = 60
/** letters only, and never three digits in a row: a name field must not carry a phone number or a link */
export const cleanName = (s) => String(s ?? '').normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} ]/gu, '').replace(/\p{N}[\p{N} ]*\p{N}[\p{N} ]*\p{N}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim() || 'Rumi'
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
/** [nx, ny, nz, fx, fy, fz, height, form, place] or null when anything is off */
export function cleanState(a) {
  if (!Array.isArray(a) || a.length !== 9 || !a.every(Number.isFinite)) return null
  const unit = (x, y, z) => Math.abs(Math.hypot(x, y, z) - 1) < 0.05; if (!unit(a[0], a[1], a[2]) || !unit(a[3], a[4], a[5])) return null
  if (a[6] < 0 || a[6] > HIGH || !FORMS[a[7]] || !Number.isInteger(a[8]) || a[8] < -1 || a[8] >= PLACES) return null
  return a.map((v) => Math.round(v * 1000) / 1000)
}
/** the same WiFi shares one IPv4 address, or the first half of an IPv6 address */
export function network(ip) {
  if (!ip.includes(':')) return ip
  const [l, r = ''] = ip.toLowerCase().split('::'), a = l ? l.split(':') : [], b = r ? r.split(':') : [], full = ip.includes('::') ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':')
}
export async function roomName(ip, code, salt = '') { const t = code ? `code:${code}` : `net:${network(ip)}`, h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + t)); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('') }
export const allowed = (origin) => /^https:\/\/orenda-project\.github\.io$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin ?? '')
