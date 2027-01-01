// Time over the planet: day and night, four seasons and the weather. Everybody uses the same clock, so players on one WiFi see the same sky.
import * as THREE from 'three'
import type { Land } from './ground.ts'
import { GLSL_NOISE } from './noise.ts'
import { time } from './slime.ts'

export const YEAR = 640, DAY = 300 // seconds for a whole year, and for a day with its night
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export type Season = (typeof SEASONS)[number]; export type Weather = 'clear' | 'rain' | 'storm' | 'snow' | 'sand' | 'mist' | 'petals' | 'leaves' | 'sparks' | 'ash'
/** what every outdoor material reads */
export const air = { uS: { value: new THREE.Vector4(0, 1, 0, 0) }, uNight: { value: 0 }, uWet: { value: 0 } }
const sm = THREE.MathUtils.smoothstep, hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
/** season weights and sun for a moment; pure, so it can be tested */
export function clock(t: number) {
  const y = (((t / YEAR) % 1) + 1) % 1 * 4, i = Math.floor(y), k = sm(y - i, 0.86, 1), s = [0, 0, 0, 0]; s[i] = 1 - k; s[(i + 1) % 4] += k
  const d = (((t / DAY) % 1) + 1) % 1, up = d < 0.68 ? Math.sin((d / 0.68) * Math.PI) : 0, night = d < 0.68 ? 1 - sm(d, 0, 0.05) + sm(d, 0.63, 0.68) : 1
  return { s, season: SEASONS[(i + (k > 0.5 ? 1 : 0)) % 4], d, up, night: Math.min(1, night), dusk: Math.max(0, 1 - Math.abs(d - 0.63) / 0.07, 1 - Math.abs(d - 0.035) / 0.05) }
}
/** the weather of a land: the same answer for everybody in the same minute */
export function weatherOf(land: Land, season: Season, night: number, t: number): Weather {
  const r = hash(Math.floor(t / 70) * 13 + land.length * 7.7 + land.charCodeAt(0))
  if (land === 'snow') return 'snow'; if (land === 'desert') return r < 0.3 ? 'sand' : 'clear'; if (land === 'lava') return 'ash'; if (land === 'swamp') return r < 0.3 ? 'rain' : 'mist'; if (land === 'jungle') return r < 0.45 ? 'rain' : 'clear'
  if (land === 'sea') return r < 0.22 ? 'storm' : 'clear'
  if (season === 'winter') return 'snow'; if (r < 0.14) return season === 'summer' ? 'storm' : 'rain'; if (season === 'spring') return 'petals'; if (season === 'autumn') return 'leaves'; return night > 0.5 ? 'sparks' : 'clear'
}
const KIND: Record<Weather, { c: string[]; n: number; fall: number; side: number; size: number; long: number; spin: number; glow: number }> = {
  clear: { c: ['#ffffff'], n: 0, fall: 0, side: 0, size: 0, long: 1, spin: 0, glow: 0 }, rain: { c: ['#cfe9ff', '#a9d6ff'], n: 1, fall: 13, side: 0.8, size: 0.022, long: 16, spin: 0, glow: 0.3 }, storm: { c: ['#cfe9ff', '#a9d6ff'], n: 1, fall: 17, side: 4, size: 0.024, long: 18, spin: 0, glow: 0.3 },
  snow: { c: ['#ffffff', '#e8f4ff'], n: 0.85, fall: 1.2, side: 0.7, size: 0.05, long: 1, spin: 1, glow: 0.35 }, sand: { c: ['#ffe3a0', '#ffd07a'], n: 0.8, fall: 0.5, side: 11, size: 0.035, long: 1, spin: 1, glow: 0.2 }, mist: { c: ['#dff0ff'], n: 0.12, fall: 0.05, side: 0.5, size: 0.06, long: 1, spin: 0.3, glow: 0.3 },
  petals: { c: ['#ffc2d6', '#ff9fc0', '#ffffff'], n: 0.22, fall: 0.75, side: 1, size: 0.065, long: 1.5, spin: 2.2, glow: 0.1 }, leaves: { c: ['#ff8a4c', '#ffc14d', '#f0523c'], n: 0.24, fall: 1.1, side: 1.6, size: 0.085, long: 1.5, spin: 2.6, glow: 0.05 }, sparks: { c: ['#fff3a0', '#d8ff8a'], n: 0.2, fall: -0.12, side: 0.25, size: 0.045, long: 1, spin: 0.2, glow: 3 }, ash: { c: ['#ff9a5c', '#cbb8e8', '#ffcf7a'], n: 0.3, fall: -0.5, side: 0.6, size: 0.04, long: 1, spin: 1, glow: 1.2 },
}

export class Sky extends THREE.Group {
  face = new THREE.Vector3(0, 0, 1); private star = 9; private from = new THREE.Vector3(); private way = new THREE.Vector3(); skew = 0; now = clock(0); weather: Weather = 'clear'; grey = 0; bow = 0; aurora = 0; flash = 0; onThunder = () => {}; fog = new THREE.Color(); sunDir = new THREE.Vector3(); sunUp = 1
  u = { up: { value: new THREE.Vector3(0, 1, 0) }, sun: { value: new THREE.Vector3(0.4, 0.5, 0.4) }, moon: { value: new THREE.Vector3(0, 1, 0) }, space: { value: 1 }, t: time, night: air.uNight, dusk: { value: 0 }, grey: { value: 0 }, bow: { value: 0 }, au: { value: 0 }, flash: { value: 0 }, met: { value: 0 }, mh: { value: new THREE.Vector3(0, 1, 0) }, ml: { value: new THREE.Vector3(1, 0, 0) }, fx: { value: new THREE.Vector3(1, 0, 0) } }
  private bits: THREE.Mesh; private bu = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uX: { value: new THREE.Vector3(1, 0, 0) }, uY: { value: new THREE.Vector3(0, 1, 0) }, uZ: { value: new THREE.Vector3(0, 0, 1) }, uOff: { value: new THREE.Vector3() }, uK: { value: new THREE.Vector4() }, uA: { value: 0 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, glow: { value: 0 }, night: air.uNight }; private amt = 0; private shown: Weather = 'clear'; private last = new THREE.Vector3(); private bolt = 3; private wasWet = 0
  fixed: { season?: Season; hour?: string; weather?: Weather } = {}
  constructor(hi: boolean) {
    super()
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); }', fragmentShader: /* glsl */ `varying vec3 p; uniform vec3 up, sun, moon, fx; uniform float space, t, night, dusk, grey, bow, au, flash, met; uniform vec3 mh, ml; ${GLSL_NOISE}
      void main(){ vec3 d = normalize(p); float y = dot(d, up);
        vec3 c = mix(vec3(.42,.78,.9), vec3(.82,.95,.93), smoothstep(-.6,-.16,y)); c = mix(c, vec3(.3,.7,.86), smoothstep(-.2,.16,y)); c = mix(c, vec3(.06,.33,.72), smoothstep(.08,.7,y));
        vec3 eve = mix(vec3(1.,.5,.34), vec3(.98,.55,.55), smoothstep(-.3,.05,y)); eve = mix(eve, vec3(.5,.36,.72), smoothstep(0.,.3,y)); eve = mix(eve, vec3(.12,.2,.52), smoothstep(.2,.8,y)); c = mix(c, eve, dusk * .85);
        float s = dot(d, sun); c += vec3(1.,.75,.42) * pow(max(s,0.), 14.) * (.38 + dusk * .4) * (1. - grey);
        vec3 n = mix(vec3(.1,.22,.46), vec3(.012,.05,.17), smoothstep(-.15,.6,y)); c = mix(c, n, night * (1. - dusk * .35)); c = mix(c, vec3(2.6,2.3,1.7), smoothstep(.9945,.9955,s) * (1. - night) * (1. - grey * .8));
        float m = dot(d, moon); vec3 mo = vec3(.96,.97,1.) * (.86 + .14 * vn(d * 90.)); c += vec3(.35,.5,.8) * pow(max(m,0.), 60.) * .5 * night; c = mix(c, mo, smoothstep(.9955,.9962,m) * night);
        float wisp = smoothstep(.5,.85, vn(d * vec3(5.,13.,5.) + t * .01) * .65 + vn(d * 21.) * .35) * smoothstep(-.05,.25,y); c = mix(c, mix(vec3(1.), vec3(.3,.4,.62), night), wisp * .38);
        vec3 deep = mix(vec3(0.,.075,.165), vec3(.01,.19,.32), smoothstep(-.9,.9,d.y + d.x * .5)); vec3 cell = floor(d * 90.); float st = nh(cell); vec3 f = fract(d * 90.) - .5; float star = step(.985, st) * smoothstep(.22,.0,length(f)) * (.55 + .45 * sin(t * 2. + st * 900.)); deep += star; c += star * night * smoothstep(-.05,.2,y) * (1. - grey);
        if (au > .01) { float a = atan(dot(d, cross(up, fx)), dot(d, fx)); float w = vn(vec3(a * 2.2, t * .07, 1.)) * 1.3 + .12 * sin(a * 9. + t * .6); float band = smoothstep(.0,.12, y - .1 - w * .22) * smoothstep(.75,.15, y - w * .22); float ray = .55 + .45 * vn(vec3(a * 26., t * .35, 4.)); c += mix(vec3(.15,1.,.6), vec3(.65,.3,1.), smoothstep(.2,.6,y)) * band * ray * au * .75; }
        c = mix(c, mix(vec3(.56,.66,.76), vec3(.07,.12,.24), night) * (.82 + .3 * vn(d * 4. + t * .03)), grey * .82 * smoothstep(-.5,-.05,y)); c += flash * vec3(.7,.8,1.) * .6;
        if (bow > .01) { float r = acos(clamp(dot(d, -normalize(sun - up * dot(sun, up) * .55)), -1., 1.)); float b = (r - .62) / .1; if (b > 0. && b < 1.) { vec3 rb = clamp(abs(fract(vec3(.0,.667,.333) + b * .8) * 6. - 3.) - 1., 0., 1.); c = mix(c, rb, bow * .5 * smoothstep(0.,.2,b) * smoothstep(1.,.8,b) * smoothstep(-.1,.1,y)); } }
        if (met > .01) { vec3 e = d - ml, v = mh - ml; float q = clamp(dot(e, v) / dot(v, v), 0., 1.), w = length(e - v * q); c += mix(vec3(.4,.7,1.), vec3(2.2,2.,1.6), q * q) * smoothstep(.0055 * q + .0008, 0., w) * q * met + vec3(.5,.7,1.) * .25 * met * exp(-length(d - mh) * 40.); }
        gl_FragColor = vec4(mix(c, deep, space), 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }` })); dome.renderOrder = -10; dome.frustumCulled = false; this.add(dome)
    // rain, snow, petals, leaves, sand and fireflies are the same flakes with other numbers
    const N = hi ? 900 : 420, g = new THREE.InstancedBufferGeometry(), sd = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) sd[i] = Math.random(); for (let i = 0; i < N; i++) sd[i * 4 + 3] = i / N
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('sd', new THREE.InstancedBufferAttribute(sd, 4)); g.instanceCount = N
    this.bits = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.bu, vertexShader: /* glsl */ `attribute vec4 sd; uniform float uT, uA; uniform vec3 uC, uX, uY, uZ, uOff; uniform vec4 uK; uniform vec3 c0, c1, c2; varying vec3 vC; varying float vA; varying vec2 vU;
      void main(){ vec3 B = vec3(22., 11., 22.); vec3 q = sd.xyz * B + uOff; q.x += sin(uT * .9 + sd.w * 90.) * .5 * uK.w; q = mod(q, B) - B * vec3(.5,.22,.5);
        float size = uK.x * (.7 + .8 * sd.x) * step(sd.w, uA); float r = uT * uK.w * (1. + sd.y * 2.) + sd.w * 60.; vec3 w = uC + uX * q.x + uY * q.y + uZ * q.z; vec4 mv = viewMatrix * vec4(w, 1.);
        vec3 down = normalize((viewMatrix * vec4(uY, 0.)).xyz); vec2 pp = position.xy; if (uK.y > 4.) { vec2 ax = normalize(down.xy + .0001); mv.xy += (vec2(-ax.y, ax.x) * pp.x + ax * pp.y * uK.y) * size; } else { float cr = cos(r), sr = sin(r); pp.y *= uK.y; pp.x *= mix(1., abs(cos(r * .7)), step(1.2, uK.y)); mv.xy += mat2(cr, -sr, sr, cr) * pp * size; }
        vC = sd.y < .4 ? c0 : sd.y < .75 ? c1 : c2; vU = position.xy; vA = smoothstep(11., 7., length(q.xz)) * smoothstep(.3, 1.4, -mv.z); gl_Position = projectionMatrix * mv; }`, fragmentShader: 'varying vec3 vC; varying float vA; varying vec2 vU; uniform float glow, night; void main(){ float d = dot(vU, vU); if (d > 1.) discard; gl_FragColor = vec4(vC * (mix(1., .5, night) + glow * mix(.3, 1., night)), vA * smoothstep(1., .55, d)); }' })); this.bits.frustumCulled = false; this.bits.renderOrder = 4; this.add(this.bits)
  }
  get t() { return Date.now() / 1000 + this.skew }
  /** one shooting star at a time, always in front of the player; every second night is a star shower */
  private shoot(dt: number, n: THREE.Vector3, k: number) {
    const u = this.u; this.star += dt; if (this.star > (Math.floor(this.t / DAY) % 2 ? 1.1 : 9) && k > 0.5) { this.star = -Math.random() * 0.5; const s = Math.random() < 0.5 ? 1 : -1; this.way.copy(n).cross(this.face).normalize().multiplyScalar(s); this.from.copy(this.face).addScaledVector(n, 0.02 + Math.random() * 0.14) /* the camera looks down, so the visible sky is low */.addScaledVector(this.way, -0.1 - Math.random() * 0.45).normalize(); this.way.addScaledVector(n, -0.2 - Math.random() * 0.25).multiplyScalar(0.5) }
    const f = this.star / 0.85; u.met.value = f > 0 && f < 1 ? Math.sin(f * Math.PI) * k : 0; if (u.met.value) { u.mh.value.copy(this.from).addScaledVector(this.way, f).normalize(); u.ml.value.copy(this.from).addScaledVector(this.way, Math.max(0, f - 0.3) - 0.001).normalize() }
  }
  /** n = where the player stands, x/z = two directions on the ground there */
  tick(dt: number, n: THREE.Vector3, at: THREE.Vector3, land: Land, outside: boolean) {
    let c = clock(this.t); if (this.fixed.season) { c.s = [0, 0, 0, 0]; c.s[SEASONS.indexOf(this.fixed.season)] = 1; c.season = this.fixed.season } if (this.fixed.hour) { const h = clock({ day: 0.3, dusk: 0.635, night: 0.84, dawn: 0.03 }[this.fixed.hour]! * DAY || 0); c = { ...c, d: h.d, up: h.up, night: h.night, dusk: h.dusk } }
    this.now = c; air.uS.value.fromArray(c.s); air.uNight.value = outside ? c.night : 0; this.u.dusk.value = outside ? c.dusk : 0
    const w = this.fixed.weather ?? weatherOf(land, c.season, c.night, this.t), wet = w === 'rain' || w === 'storm', damp = THREE.MathUtils.damp; if (w !== this.weather) { if ((this.weather === 'rain' || this.weather === 'storm') && !wet) this.wasWet = 45; this.weather = w }
    this.wasWet -= dt; this.grey = damp(this.grey, w === 'storm' ? 1 : w === 'rain' ? 0.72 : w === 'snow' ? 0.4 : w === 'mist' ? 0.5 : 0, 0.8, dt); this.bow = damp(this.bow, this.wasWet > 0 && c.night < 0.3 ? 1 : 0, 0.7, dt); this.aurora = damp(this.aurora, land === 'snow' ? 1 : 0, 0.8, dt); air.uWet.value = damp(air.uWet.value, wet ? 1 : 0, 0.5, dt)
    this.flash = Math.max(0, this.flash - dt * 3.2); if (w === 'storm' && outside) { this.bolt -= dt; if (this.bolt < 0) { this.bolt = 4 + Math.random() * 7; this.flash = 1; this.onThunder() } }
    this.shoot(dt, n, c.night * (1 - this.grey)); this.u.grey.value = this.grey; this.u.bow.value = this.bow; this.u.au.value = this.aurora * c.night; this.u.flash.value = this.flash > 0.72 || (this.flash > 0.35 && this.flash < 0.55) ? this.flash : 0
    // sun and moon stay where the player can see them; only their height changes
    const T = new THREE.Vector3(0.55, 0.3, 0.62), a = (c.d / 0.68 - 0.5) * 1.5; T.addScaledVector(n, -T.dot(n)).normalize(); this.u.moon.value.copy(T).applyAxisAngle(n, 2.2).multiplyScalar(0.86).addScaledVector(n, 0.5).normalize(); T.applyAxisAngle(n, a)
    this.u.sun.value.copy(T).addScaledVector(n, -0.08 + c.up * 0.5).normalize(); this.sunUp = c.up; this.sunDir.copy(c.night > 0.5 ? this.u.moon.value : T.multiplyScalar(1.15 - c.up * 0.4).addScaledVector(n, 0.42 + c.up * 0.75).normalize())
    this.fog.set('#d5ecec').lerp(DUSK, c.dusk * 0.75).lerp(NIGHT, c.night * (1 - c.dusk * 0.3)).lerp(c.night > 0.5 ? STORMN : STORM, this.grey * 0.6); if (w === 'sand') this.fog.lerp(SAND, 0.6)
    // flakes move with the world, not with the player
    const b = this.bu, k = KIND[this.shown]; if (this.shown !== w && this.amt < 0.02) { this.shown = w; const q = KIND[w]; b.c0.value.set(q.c[0]); b.c1.value.set(q.c[1] ?? q.c[0]); b.c2.value.set(q.c[2] ?? q.c[0]); b.uK.value.set(q.size, q.long, 0, q.spin); b.glow.value = q.glow }
    this.amt = damp(this.amt, this.shown === w && outside ? k.n : 0, this.shown === w ? 1.2 : 3, dt); b.uA.value = this.amt; this.bits.visible = this.amt > 0.01; if (!this.bits.visible) { this.last.copy(at); return }
    b.uX.value.addScaledVector(n, -b.uX.value.dot(n)).normalize(); b.uZ.value.copy(b.uX.value).cross(n).normalize(); b.uY.value.copy(n); const m = T.copy(at).sub(this.last); this.last.copy(at); if (m.length() > 3) m.setLength(0)
    b.uOff.value.x += k.side * dt - m.dot(b.uX.value); b.uOff.value.y += -k.fall * dt - m.dot(n); b.uOff.value.z += k.side * 0.3 * dt - m.dot(b.uZ.value); b.uT.value = time.value; b.uC.value.copy(at)
  }
}
const DUSK = new THREE.Color('#ffc0a0'), NIGHT = new THREE.Color('#1d3f70'), STORM = new THREE.Color('#9fb3c4'), STORMN = new THREE.Color('#15294a'), SAND = new THREE.Color('#ffdf9c')
