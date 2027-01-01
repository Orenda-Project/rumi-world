// Two languages. The English sentence is the key: T('Hold to wait') looks up its Urdu twin and falls back to English.
import { UR } from './ur/index.ts'
const store = () => { try { return localStorage.getItem('rumi-lang') } catch { return null } }
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lang')
export const lang: 'en' | 'ur' = (asked ?? (typeof localStorage === 'undefined' ? null : store())) === 'ur' ? 'ur' : 'en'
export const setLang = (l: 'en' | 'ur') => { try { localStorage.setItem('rumi-lang', l) } catch { /* private mode */ } const u = new URL(location.href); u.searchParams.delete('lang'); if (l === 'ur') u.searchParams.set('lang', l); location.replace(u) }
const SUM = /\d[\d.,/]*(?:\s*[+−×÷=]\s*(?:\d[\d.,/]*|\?)?)+/g
export const missing = new Set<string>()
/** T('{n} of 4 lit', { n: 2 }). Text values are translated too. */
export function T(s: string, given?: Record<string, string | number> | string[]): string {
  const v = given as Record<string, string | number> | undefined
  let t = s; if (lang === 'ur' && s) { const u = UR[s]; if (u) t = u; else if (/[a-z]{2}/i.test(s.replace(/<[^>]*>/g, '')) && !/^(W A S D|Space|M)$/.test(s.replace(/<[^>]*>/g, '')) && !/[\u0600-\u06ff]/.test(s)) missing.add(s) }
  t = v ? t.replace(/\{(\w+)\}/g, (_, k) => (typeof v[k] === 'string' ? T(v[k] as string) : String(v[k] ?? ''))) : t
  return lang === 'ur' && !t.includes('\u2066') ? t.replace(SUM, '\u2066$&\u2069') : t // sums keep reading from left to right
}
/** a name or number in the middle of a sentence keeps its own direction */
export const isUr = lang === 'ur'
if (isUr && typeof document !== 'undefined') { document.documentElement.lang = 'ur' }
