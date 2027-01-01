import * as THREE from 'three'
import { Face, type FaceName } from './face.ts'
import { FORMS, field, meshBuffers, mix, surfaceNets, type FormName } from './sdf.ts'

export const time = { value: 0 }
const NAVY = new THREE.Color('#001F3F')

// far-away copies use a thinner mesh
const geoCache = new Map<FormName, THREE.BufferGeometry>()
export function formGeometry(name: FormName) {
  let g = geoCache.get(name); if (g) return g
  const o = meshBuffers(); surfaceNets(field(name), o); g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(o.pos.slice(0, o.nv * 3), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(o.nor.slice(0, o.nv * 3), 3))
  g.setIndex(new THREE.BufferAttribute(o.idx.slice(0, o.ni), 1)); g.computeBoundingSphere()
  geoCache.set(name, g); return g
}

const VERT_HEAD = /* glsl */ `
uniform float uTime, uSquash, uWob, uSeed; uniform vec2 uLean; varying vec3 vL; varying vec3 vLN; varying vec3 vEyeL;
vec3 goo(vec3 p){
  float y = max(p.y, 0.0), q = 1.0 / sqrt(max(uSquash, .2)); float belly = exp(-pow((y - .45) * 1.3, 2.0));
  p.y *= uSquash; p.xz *= mix(1.0, q, .55 + .45 * belly);
  p.xz += uLean * y * y * .22;
  float w = uWob * y; p.x += sin(uTime * 5.3 + y * 3.1 + uSeed) * w; p.z += cos(uTime * 4.7 + y * 2.7 + uSeed) * w;
  p.xz *= 1.0 + .012 * sin(uTime * 2.1 + y * 4.0 + uSeed);
  return p; }
`
const FRAG_HEAD = /* glsl */ `
uniform float uTime, uGlow, uSeed, uFaceOn, uGhost; uniform vec3 uDeep, uNavy; uniform sampler2D uFace; uniform vec4 uRect; uniform vec2 uLook; uniform vec3 uSand;
varying vec3 vL; varying vec3 vLN; varying vec3 vEyeL; float faceMask; float faceInk;
float h31(vec3 p){ p = fract(p * .3183 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
`
export interface SlimeLook { color: THREE.ColorRepresentation; deep?: THREE.ColorRepresentation; gain?: number; face?: boolean }

export function slimeMaterial(look: SlimeLook, face: Face | null) {
  const base = new THREE.Color(look.color), hsl = { h: 0, s: 0, l: 0 }; base.getHSL(hsl)
  const deep = look.deep ? new THREE.Color(look.deep) : new THREE.Color().setHSL((hsl.h + 0.035) % 1, Math.min(hsl.s * 1.05, 1), hsl.l * 0.62)
  const m = new THREE.MeshStandardMaterial({ color: base, roughness: 0.2, metalness: 0, envMapIntensity: 0.75 })
  const u = {
    uTime: time, uSquash: { value: 1 }, uWob: { value: 0 }, uSeed: { value: Math.random() * 50 }, uLean: { value: new THREE.Vector2() }, uGlow: { value: 0 }, uDeep: { value: deep }, uNavy: { value: NAVY },
    uFace: { value: face?.tex ?? null }, uFaceOn: { value: face ? 1 : 0 }, uRect: { value: new THREE.Vector4(0, 1, 0.5, 0.35) }, uLook: { value: new THREE.Vector2() }, uSand: { value: new THREE.Vector3() }, uGhost: { value: 0 },
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <begin_vertex>', `vec3 transformed = goo(position); vL = position; vLN = normal; vEyeL = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - transformed;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 eL = normalize(vEyeL); float ndl = clamp(dot(normalize(vLN), eL), 0.0, 1.0);
        float hgt = clamp(vL.y / 2.1, 0.0, 1.0);
        float edge = pow(1.0 - ndl, 1.7);
        vec3 pale = mix(diffuseColor.rgb, vec3(1.0), .3 * smoothstep(.15, .8, hgt));
        vec3 body = mix(pale, mix(diffuseColor.rgb, uDeep, .85), clamp(edge * 1.15 + .42 * smoothstep(.4, .0, hgt), 0.0, 1.0));
        // light that passed through collects low on the far side
        float caustic = smoothstep(.55, 1.0, dot(normalize(vLN), normalize(vec3(.55, -.35, .6)))); body = mix(body, mix(diffuseColor.rgb, vec3(1.0), .5), caustic * .5);
        // bubbles that sit under the skin
        vec3 bp = (vL - eL * .16) * 4.2 + vec3(0.0, -uTime * .16, uSeed), bi = floor(bp), bf = fract(bp) - .5; float bh = h31(bi);
        float bub = smoothstep(.2, .16, length(bf + (bh - .5) * .5) / (.35 + bh)) * step(.72, bh); body += bub * .11;
        // sand: gold in the lower glass rises while the upper one empties
        if (uSand.y > 0.0) { float wave = .02 * sin(vL.x * 9.0 + uTime * 2.0);
          float low = smoothstep(.02, -.02, vL.y - (.12 + 1.02 * uSand.x) - wave) * step(vL.y, 1.2);
          float up = smoothstep(.02, -.02, vL.y - (1.5 - .32 * uSand.x) - wave) * step(1.2, vL.y);
          body = mix(body, vec3(1.0, .62, .1), uSand.y * max(low, up) * .88); }
        vec2 fp = (vL.xy - uRect.xy) / uRect.zw; float se = pow(pow(abs(fp.x), 2.7) + pow(abs(fp.y), 2.7), 1.0 / 2.7); float aw = fwidth(se) * 1.2;
        faceMask = uFaceOn * smoothstep(1.0 + aw, 1.0 - aw, se) * step(.0, vL.z) * smoothstep(.02, .2, vLN.z);
        vec2 fuv = (fp - uLook) * vec2(.5, .5) + .5; faceInk = 0.0;
        if (faceMask > .01) { vec2 inside = step(vec2(0.0), fuv) * step(fuv, vec2(1.0)); faceInk = texture2D(uFace, fuv).a * inside.x * inside.y; }
        float lip = uFaceOn * smoothstep(1.16, 1.0, se) * step(0.0, vL.z) * (1.0 - faceMask); body = mix(body, uDeep * .8, lip * .35);
        diffuseColor.rgb = mix(body, uNavy, faceMask);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .12, faceMask);`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        { vec3 V = normalize(vViewPosition); float nv = clamp(dot(normal, V), 0.0, 1.0); 
          vec3 lit = diffuse;
          totalEmissiveRadiance += (1.0 - faceMask) * (mix(lit, vec3(1.0), .6) * pow(1.0 - nv, 5.0) * .7 + body * .16);
          totalEmissiveRadiance += (1.0 - faceMask) * uGlow * mix(lit * .8, vec3(1.0, .82, .42), .55) * (.25 + .95 * pow(nv, 1.6));
          totalEmissiveRadiance += faceMask * faceInk * vec3(1.25, 1.3, 1.4);
          // one drawn highlight, upper left, like the sticker set
          vec3 hl = normalize(vec3(-.45, .72, .55)); float g = dot(normalize(vLN), hl); totalEmissiveRadiance += (1.0 - faceMask) * smoothstep(.955, .975, g) * .5; }`)
  }
  m.customProgramCacheKey = () => 'slime'
  return Object.assign(m, { u })
}
export type SlimeMat = ReturnType<typeof slimeMaterial>

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export class Slime extends THREE.Group {
  mesh: THREE.Mesh; mat: SlimeMat; face: Face; form: FormName = 'blob'
  faceName: FaceName = 'happy'; look = new THREE.Vector2(); glow = 0; wob = 0.006; sand = 0; sandOn = 0
  private sq = 1; private sv = 0; lean = new THREE.Vector2(); private lv = new THREE.Vector2(); leanTo = new THREE.Vector2()
  private blink = 2 + Math.random() * 3; private own?: { geo: THREE.BufferGeometry; buf: ReturnType<typeof meshBuffers>; g: Float32Array; from: Float32Array }
  private mt = 1; private md = 0.5; private rect0 = new THREE.Vector4(); private rect1 = new THREE.Vector4(); private talkT = 0
  constructor(look: SlimeLook, dynamic = false) {
    super(); this.face = new Face(look.gain ?? 1); this.face.draw('happy'); this.mat = slimeMaterial(look, this.face)
    this.mesh = new THREE.Mesh(formGeometry('blob'), this.mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.add(this.mesh)
    if (dynamic) {
      const buf = meshBuffers(), geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(buf.pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('normal', new THREE.BufferAttribute(buf.nor, 3).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(new THREE.BufferAttribute(buf.idx, 1).setUsage(THREE.DynamicDrawUsage))
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 2); this.own = { geo, buf, g: new Float32Array(field('blob')), from: new Float32Array(field('blob').length) }
    }
    this.setForm('blob')
  }
  setForm(f: FormName) { this.form = f; this.mesh.geometry = formGeometry(f); this.rect1.fromArray(FORMS[f].face); this.mat.u.uRect.value.copy(this.rect1); this.mt = 1; this.own?.g.set(field(f)) }
  morph(f: FormName, dur = 0.5) {
    if (f === this.form) return
    if (!this.own) { this.setForm(f); this.kick(-3); return }
    this.own.from.set(this.own.g); this.rect0.copy(this.mat.u.uRect.value); this.rect1.fromArray(FORMS[f].face); this.form = f; this.mt = 0; this.md = dur; this.kick(-4.5); this.mesh.geometry = this.own.geo
  }
  get morphing() { return this.mt < 1 }
  /** impulse on the squash spring: negative squashes, positive stretches */
  kick(v: number) { this.sv += v }
  setColor(c: THREE.ColorRepresentation) { const n = slimeMaterial({ color: c }, null); this.mat.color.copy(n.color); this.mat.u.uDeep.value.copy(n.u.uDeep.value); n.dispose() }
  talk(sec: number) { this.talkT = sec }
  update(dt: number) {
    const d = Math.min(dt, 1 / 30)
    this.sv += ((1 - this.sq) * 210 - this.sv * 11) * d; this.sq = THREE.MathUtils.clamp(this.sq + this.sv * d, 0.45, 1.6)
    this.lv.x += ((this.leanTo.x - this.lean.x) * 120 - this.lv.x * 9) * d; this.lv.y += ((this.leanTo.y - this.lean.y) * 120 - this.lv.y * 9) * d; this.lean.addScaledVector(this.lv, d)
    if (this.mt < 1 && this.own) {
      this.mt = Math.min(1, this.mt + dt / this.md); const t = ease(this.mt), o = this.own
      mix(o.g, o.from, field(this.form), field('blob'), t); surfaceNets(o.g, o.buf)
      if (this.mt === 1) { this.mesh.geometry = formGeometry(this.form); this.kick(4) } else {
        const p = o.geo.attributes.position as THREE.BufferAttribute, n = o.geo.attributes.normal as THREE.BufferAttribute, i = o.geo.index!
        p.clearUpdateRanges(); n.clearUpdateRanges(); i.clearUpdateRanges(); p.addUpdateRange(0, o.buf.nv * 3); n.addUpdateRange(0, o.buf.nv * 3); i.addUpdateRange(0, o.buf.ni); p.needsUpdate = n.needsUpdate = i.needsUpdate = true; o.geo.setDrawRange(0, o.buf.ni)
      }
      this.mat.u.uRect.value.lerpVectors(this.rect0, this.rect1, t)
    }
    this.blink -= dt; if (this.blink < -0.16) this.blink = 1.8 + Math.random() * 3.6
    const open = this.blink > 0 ? 1 : Math.abs(this.blink + 0.08) / 0.08
    let f = this.faceName; if (this.talkT > 0) { this.talkT -= dt; f = Math.sin(time.value * 19) > -0.1 ? 'talk' : 'talk2' }
    this.face.draw(f, open)
    const u = this.mat.u; u.uSquash.value = this.sq; u.uLean.value.copy(this.lean); u.uWob.value = this.wob + Math.abs(this.sv) * 0.004; u.uGlow.value += (this.glow - u.uGlow.value) * Math.min(1, dt * 5)
    u.uLook.value.lerp(this.look, Math.min(1, dt * 8)); u.uSand.value.set(this.sand, this.sandOn, 0)
  }
}
