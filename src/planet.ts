import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { ISLE, LAND, R, SITES, biome, height, roadDist, siteDist, siteOf, type Biome, type Land } from './ground.ts'
import { GLSL_NOISE, noise, rng } from './noise.ts'
import { paint } from './paint.ts'
import { PLACES, type Place } from './places.ts'
import { air } from './sky.ts'
import { Slime, formGeometry, slimeMaterial, time } from './slime.ts'

const UP = new THREE.Vector3(0, 1, 0)
/** orientation that stands on the ground at n and looks along `to` */
export function stand(n: THREE.Vector3, fwd: THREE.Vector3, out = new THREE.Quaternion()) {
  const z = fwd.clone().addScaledVector(n, -fwd.dot(n)).normalize(), x = n.clone().cross(z)
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, z))
}
export const anyTangent = (n: THREE.Vector3, a: number) => { const t = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP.clone(); t.addScaledVector(n, -t.dot(n)).normalize(); return t.applyAxisAngle(n, a) }

/** `h` is how high it stands: jump or fly over that and it is not in the way */
export interface Obstacle { n: THREE.Vector3; r: number; h: number }
export interface Spot { place: Place; n: THREE.Vector3; door: THREE.Vector3; group: THREE.Group }

/** each open building has its own roofline and colours */
const LOOKS: Record<string, { wall: string; wallTop: string; roof: string; roofTop: string; trim: string; tiles: string[]; prof: number[][]; rows: number; sign: number }> = {
  quiet: { wall: '#fff3df', wallTop: '#ffffff', roof: '#ff6f61', roofTop: '#ff9a7d', trim: '#1f6f8b', tiles: ['#ff7a66', '#f9604f', '#ff8f76'], prof: [[2.34, 1.69], [1.85, 2.0], [1.2, 2.6], [0.5, 3.2]], rows: 9, sign: 0.42 },
  mistake: { wall: '#e6ecff', wallTop: '#ffffff', roof: '#4b5fc4', roofTop: '#8c9cf0', trim: '#33469a', tiles: ['#5a6fd6', '#4b5fc4', '#7387e6'], prof: [[2.3, 1.69], [1.5, 2.45], [0.95, 3.5], [0.42, 4.7]], rows: 12, sign: 0.58 },
  exact: { wall: '#e9fbf6', wallTop: '#ffffff', roof: '#22a08f', roofTop: '#7fe0c0', trim: '#14717a', tiles: ['#2fb39f', '#22a08f', '#57cbb5'], prof: [[2.34, 1.69], [2.16, 2.3], [1.55, 2.95], [0.6, 3.3]], rows: 9, sign: 0.66 },
  three: { wall: '#f0fbe2', wallTop: '#ffffff', roof: '#4fae5a', roofTop: '#b6ec8a', trim: '#1f7a5b', tiles: ['#5fbf63', '#4fae5a', '#86d979'], prof: [[2.38, 1.69], [1.95, 2.1], [1.35, 2.55], [0.7, 2.85]], rows: 8, sign: 0.6 },
  calm: { wall: '#ffeef4', wallTop: '#ffffff', roof: '#e8709a', roofTop: '#ffc2d6', trim: '#a83a72', tiles: ['#f07fa8', '#e8709a', '#ff9fc0'], prof: [[2.3, 1.69], [2.24, 2.4], [1.7, 3.15], [0.6, 3.6]], rows: 10, sign: 0.56 },
  better: { wall: '#fff1ea', wallTop: '#ffffff', roof: '#f08a5d', roofTop: '#ffd0b5', trim: '#2c6fa6', tiles: ['#f79a70', '#f08a5d', '#ffb39a'], prof: [[2.34, 1.69], [1.3, 2.5], [0.8, 3.7], [0.3, 5.0]], rows: 13, sign: 0.52 },
  forty: { wall: '#fdeefa', wallTop: '#ffffff', roof: '#8a5fd0', roofTop: '#d2b6ff', trim: '#5a3aa0', tiles: ['#9a72dc', '#8a5fd0', '#b9a6ff'], prof: [[2.34, 1.69], [1.6, 2.2], [1.2, 3.4], [0.9, 4.1]], rows: 11, sign: 0.66 },
  level: { wall: '#fff8dc', wallTop: '#ffffff', roof: '#f2b632', roofTop: '#ffe9a0', trim: '#1f7f8f', tiles: ['#ffc64a', '#f2b632', '#ffd97a'], prof: [[2.44, 1.69], [1.7, 2.35], [1.0, 3.05], [0.34, 3.9]], rows: 11, sign: 0.58 },
  teach: { wall: '#e6fbf4', wallTop: '#ffffff', roof: '#2aa58c', roofTop: '#a6f0d6', trim: '#0f6d6f', tiles: ['#39b89c', '#2aa58c', '#7fe0c0'], prof: [[2.32, 1.69], [2.3, 2.2], [1.9, 3.0], [0.9, 3.55]], rows: 10, sign: 0.6 },
  shape: { wall: '#e8f4ff', wallTop: '#ffffff', roof: '#2f86d6', roofTop: '#a9dcff', trim: '#1b4f9c', tiles: ['#4a9be6', '#2f86d6', '#8fd0ff'], prof: [[2.34, 1.69], [1.9, 1.95], [1.5, 3.0], [1.1, 3.25]], rows: 9, sign: 0.62 },
  glide: { wall: '#e9fdf9', wallTop: '#ffffff', roof: '#38b6c9', roofTop: '#c5f6ef', trim: '#14717a', tiles: ['#4cc6d6', '#38b6c9', '#8fe6e0'], prof: [[2.36, 1.69], [1.7, 2.3], [0.8, 3.1], [0.3, 4.3]], rows: 11, sign: 0.66 },
}

const DIRS = Array.from({ length: 96 }, (_, i) => { const y = 1 - (2 * i + 1) / 96, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r) })
/** one grass colour for the ground and the tufts: s = season weights, j = jungle, f = forest */
const GRASS = `vec3 grassAt(float n1, float n2, vec4 s, float j, float f){ float a = smoothstep(.25,.75,n1), b = smoothstep(.62,.9,n1 * .6 + n2 * .4) * .7; vec3 g = mix(mix(vec3(.055,.34,.235), vec3(.23,.53,.17), a), vec3(.47,.66,.2), b);
  vec3 sp = mix(mix(vec3(.1,.44,.2), vec3(.34,.66,.18), a), vec3(.62,.8,.3), b); vec3 au = mix(mix(vec3(.78,.5,.06), vec3(.98,.62,.1), a), vec3(1.,.36,.14), b); vec3 wi = mix(vec3(.2,.42,.42), vec3(.4,.58,.5), a);
  vec3 c = mix(g, sp, s.x); c = mix(c, au, s.z * .9); c = mix(c, wi, s.w); c = mix(c, mix(vec3(.015,.27,.17), vec3(.1,.5,.16), a), j); return c * (1. - .22 * f); }`

export class Planet extends THREE.Group {
  obstacles: Obstacle[] = []; spots: Spot[] = []; workers: { s: Slime; base: number; ph: number; hop?: number }[] = []
  emblems: THREE.Mesh[] = []; player = { value: new THREE.Vector3(0, -99, 0) }; bloomAmt = { value: 0 }
  clouds!: THREE.InstancedMesh; houses: Record<string, { lanterns: THREE.Mesh[]; window: THREE.MeshBasicMaterial; beam: THREE.Mesh; keeper: Slime }> = {}; glints: { n: THREE.Vector3; m: THREE.Mesh; got: boolean; k: number }[] = []; seek = false; space = { value: 1 }; chill = { value: 0 }
  /** flat tops in the air: floating islands, decks. `r` = distance from the planet's centre */
  decks: { n: THREE.Vector3; w: number; r: number }[] = []
  private cloudData: { ax: THREE.Vector3; n: THREE.Vector3; h: number; s: number; v: number }[] = []
  constructor(private hi: boolean) { super(); this.terrain(); this.sea(); this.grass(); this.plants(); this.places(); this.clouding() }

  /** water is frozen in the snow, and everywhere except the sea in winter */
  frozen(n: THREE.Vector3) { const b = biome(n); return b.snow > 0.5 || (air.uS.value.w > 0.6 && b.sea < 0.3 && b.jungle < 0.3 && b.desert < 0.3) }
  ground(n: THREE.Vector3) { const h = height(n); return (h > -0.18 ? h : this.frozen(n) ? 0.02 : -0.18) + R }
  /** the ground or the deck under somebody who is at distance `at` from the centre */
  floor(n: THREE.Vector3, at: number) { let g = this.ground(n); for (const d of this.decks) if (d.r > g && at > d.r - 0.7 && d.n.distanceTo(n) * d.r < d.w) g = d.r; return g }

  private tri!: { p: THREE.BufferAttribute; a: Float32Array; b: Float32Array; i: ArrayLike<number> }
  /** split a big round mesh by direction, so the far side is never drawn */
  private split(g: THREE.BufferGeometry, m: THREE.Material, each: (x: THREE.Mesh) => void) {
    const p = g.attributes.position, ix = g.index!.array, bins: number[][] = DIRS.map(() => []), c = new THREE.Vector3()
    for (let t = 0; t < ix.length; t += 3) { c.fromBufferAttribute(p, ix[t]).normalize(); let bi = 0, bd = -2; for (let j = 0; j < DIRS.length; j++) { const o = DIRS[j].dot(c); if (o > bd) { bd = o; bi = j } } bins[bi].push(ix[t], ix[t + 1], ix[t + 2]) }
    bins.forEach((b, i) => { if (!b.length) return; const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(b); q.boundingSphere = new THREE.Sphere(DIRS[i].clone().multiplyScalar(R), 13); const x = new THREE.Mesh(q, m); x.userData.c = DIRS[i]; each(x); this.chunks.push(x); this.add(x) })
  }
  private terrain() {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, this.hi ? 124 : 88); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-5)
    const p = g.attributes.position as THREE.BufferAttribute, n = new THREE.Vector3(), a = new Float32Array(p.count * 3), b = new Float32Array(p.count * 4), l = {} as Biome, sw = new Float32Array(p.count * 2)
    for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).normalize(); const sd = siteDist(n), rd = roadDist(n), h = height(n, sd, rd, biome(n, l)); a[i * 3] = h; a[i * 3 + 1] = Math.min(rd, 9); a[i * 3 + 2] = Math.min(sd, 9); b.set([l.snow, l.desert, l.jungle, l.lava], i * 4); sw[i * 2] = l.swamp; sw[i * 2 + 1] = l.forest; n.multiplyScalar(R + h); p.setXYZ(i, n.x, n.y, n.z) }
    g.setAttribute('aG', new THREE.BufferAttribute(a, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 4)); g.setAttribute('aW', new THREE.BufferAttribute(sw, 2)); g.computeVertexNormals(); this.tri = { p, a, b, i: g.index!.array }
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.2 })
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = time; s.uniforms.uP = this.player; s.uniforms.uBloom = this.bloomAmt; s.uniforms.uS = air.uS; s.uniforms.uNight = air.uNight; s.uniforms.uWet = air.uWet
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aG; attribute vec4 aB; attribute vec2 aW; varying vec3 vG; varying vec3 vW; varying vec4 vB; varying vec2 vS;').replace('#include <begin_vertex>', 'vec3 transformed = position; vG = aG; vW = position; vB = aB; vS = aW;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; varying vec3 vW; varying vec4 vB; varying vec2 vS; uniform float uTime, uBloom, uNight, uWet; uniform vec3 uP; uniform vec4 uS; float fire;' + GLSL_NOISE + GRASS)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
          float n1 = vn(vW * .55), n2 = vn(vW * 2.3), n3 = vn(vW * 9.0), slope = clamp(1.0 - dot(normalize(vW), inverseTransformDirection(normalize(vNormal), viewMatrix)), 0.0, 1.0);
          vec3 grass = grassAt(n1, n2, uS * (1.0 - vB.z), vB.z, vS.y); grass *= .9 + .22 * n3;
          vec3 rock = mix(vec3(.3,.37,.5), vec3(.5,.56,.66), n2); float high = smoothstep(2.9, 3.9, vG.x + n2 * .8) * (1. - vB.y); vec3 col = mix(grass, rock, max(high, smoothstep(.3, .55, slope) * .9));
          // desert: gold dunes with wind lines
          float line = sin(vG.x * 22.0 + n2 * 5.0 + n1 * 9.0); vec3 dune = mix(vec3(.97,.66,.27), vec3(1.,.83,.47), smoothstep(.7, 2.3, vG.x + n2 * .3)); dune *= .95 + .07 * line * smoothstep(.1, .5, n1); col = mix(col, dune, smoothstep(.35, .65, vB.y + (n2 - .5) * .3));
          col = mix(col, mix(vec3(.16,.3,.3), vec3(.34,.44,.24), n2), vS.x * .85);
          // old lava, with fire in the cracks
          float lv = smoothstep(.35, .65, vB.w + (n2 - .5) * .3); float crack = smoothstep(.1, .0, abs(vn(vW * 1.1 + 3.) - .5)) * smoothstep(.4, .6, vn(vW * .5)); fire = lv * crack * (.7 + .3 * sin(uTime * 1.6 + n1 * 20.)); col = mix(col, mix(vec3(.085,.06,.15), vec3(.2,.15,.3), n2), lv);
          vec3 sand = vec3(.95,.78,.5) * (.93 + .12 * n3); col = mix(sand, col, max(smoothstep(.12,.34, vG.x + (n2 - .5) * .16), vS.x * .8));
          // snow: all year in the cold land and on the peaks, in winter almost everywhere
          float cold = max(smoothstep(.35, .6, vB.x + (n2 - .5) * .25), smoothstep(5.2, 6.4, vG.x + n2) * (1. - vB.w) * .98); cold = max(cold, smoothstep(.1, .9, uS.w * 1.5 - .35 * n2 - .25 * n1) * (1. - max(max(vB.y, vB.z), max(vB.w, vS.x))) * smoothstep(.16, .36, vG.x)); cold *= 1. - smoothstep(.42, .7, slope) * .75;
          vec3 white = mix(vec3(.72,.85,1.), vec3(.97,.985,1.), smoothstep(.2,.8,n1 * .5 + n2 * .5)); col = mix(col, white, cold);
          float rd = vG.y + (n2 - .5) * .35; vec3 road = mix(vec3(.84,.66,.47), vec3(.95,.82,.63), smoothstep(.1,.8,n2)); road *= 1.0 - .16 * smoothstep(.72,.8,vn(vW * 5.5));
          float plaza = vG.z + (n2 - .5) * .5; float onRoad = max(smoothstep(.95,.8,rd), smoothstep(2.9,2.7,plaza));
          col = mix(col, col * .66, max(smoothstep(1.35,.95,rd), smoothstep(3.3,2.9,plaza)) * step(.3, vG.x)); col = mix(col, road, onRoad * smoothstep(.12,.3,vG.x));
          col = mix(col, mix(vec3(.8,.9,1.), vec3(.9,.95,1.), n2), onRoad * cold * .8); col = max(col, vec3(0.)); diffuseColor.rgb = mix(col, pow(col, vec3(1.9)), max(max(onRoad, vB.y * .5), smoothstep(.34,.1,vG.x)) * .85 * (1. - cold)); diffuseColor.rgb *= 1. - uWet * .16;
          float pd = distance(vW, uP); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.8,.25), uBloom * .5 * smoothstep(3.6, 1.0, pd) * (1.0 - onRoad));`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.02,.06,.13) + fire * vec3(2.6,.62,.12);')
    }
    this.split(g, m, (x) => { x.receiveShadow = true })
  }

  private sea() {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, this.hi ? 84 : 64); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-5)
    const p = g.attributes.position, n = new THREE.Vector3(), d = new Float32Array(p.count * 2), l = {} as Biome, no = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).normalize(); d[i * 2] = -height(n, undefined, undefined, biome(n, l)); d[i * 2 + 1] = l.snow > 0.4 ? 2 : Math.max(0, 1 - 1.6 * Math.max(l.sea, l.jungle, l.desert)); n.toArray(no, i * 3); p.setXYZ(i, n.x * R, n.y * R, n.z * R) }
    g.setAttribute('aD', new THREE.BufferAttribute(d, 2)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3))
    const m = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0, transparent: true, envMapIntensity: 0.9 })
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = time; s.uniforms.uS = air.uS
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aD; varying float vD; varying float vI; varying vec3 vW; uniform float uTime; uniform vec4 uS;').replace('#include <begin_vertex>', 'vI = aD.y > 1.5 ? 1.0 : aD.y * smoothstep(.35, .7, uS.w); vec3 transformed = position * (1.0 + (1.0 - vI) * .0008 * sin(uTime * 1.3 + position.x * 1.7 + position.z * 1.3)); vD = aD.x; vW = position;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD; varying float vI; varying vec3 vW; uniform float uTime;' + GLSL_NOISE)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
          float w1 = vn(vW * 1.1 + uTime * .12), w2 = vn(vW * 3.1 - uTime * .2); float dep = clamp(vD / 1.5, 0.0, 1.0);
          vec3 c = mix(vec3(.16,.72,.7), vec3(.03,.33,.55), smoothstep(0.0, .7, dep)); c = mix(c, vec3(.02,.2,.42), smoothstep(.6, 1.0, dep));
          float lap = sin(vD * 15.0 - uTime * 1.5 + w1 * 5.0); float foam = smoothstep(.1, .03, vD + (w2 - .5) * .09) + smoothstep(.55, .95, lap) * smoothstep(.5, .05, vD) * .6 * smoothstep(.35,.6,w2);
          float glint = smoothstep(.79, .83, vn(vW * 5.5 + vec3(uTime * .35, -uTime * .2, uTime * .28))); c += glint * .22;
          diffuseColor.rgb = mix(c, vec3(1.0), clamp(foam, 0.0, 1.0)); diffuseColor.a = clamp(mix(.5, .93, smoothstep(0.0, .75, dep)) + foam, 0.0, 1.0);
          if (vI > .01) { float cr = smoothstep(.035, .0, abs(vn(vW * 1.3) - .5)) + .6 * smoothstep(.03, .0, abs(vn(vW * 2.9 + 7.) - .5)); vec3 ice = mix(vec3(.55,.8,.93), vec3(.86,.95,1.), smoothstep(.3,.8, w2 * .0 + vn(vW * .9))); ice = mix(ice, vec3(1.), min(cr, 1.) * .7); diffuseColor.rgb = mix(diffuseColor.rgb, ice, vI); diffuseColor.a = mix(diffuseColor.a, .96, vI); }`)
        .replace('#include <normal_fragment_maps>', `vec3 wob = vec3(vn(vW * 2.4 + uTime * .3), vn(vW * 2.4 + 9.0 - uTime * .25), vn(vW * 2.4 + 21.0)) - .5; normal = normalize(normal + wob * .32 * (1.0 - vI * .85));`)
    }
    this.split(g, m, (w) => { w.receiveShadow = true; w.renderOrder = 1 })
  }

  private grass() {
    const rand = rng(7), total = this.hi ? 72000 : 22000, n = new THREE.Vector3()
    // one tuft: five curved blades
    const pos: number[] = [], up: number[] = []; for (let b = 0; b < 5; b++) {
      const a = b * 2.4 + 0.3, r = b ? 0.1 : 0, h = 0.26 + 0.12 * ((b * 37) % 10) / 10, w = 0.028, cx = Math.cos(a) * r, cz = Math.sin(a) * r, dx = Math.cos(a + 1.3) * w, dz = Math.sin(a + 1.3) * w, lx = Math.cos(a) * 0.09, lz = Math.sin(a) * 0.09
      const v = [[cx - dx, 0, cz - dz], [cx + dx, 0, cz + dz], [cx - dx * 0.8 + lx * 0.3, h * 0.55, cz - dz * 0.8 + lz * 0.3], [cx + dx * 0.8 + lx * 0.3, h * 0.55, cz + dz * 0.8 + lz * 0.3], [cx + lx, h, cz + lz]]
      for (const i of [0, 1, 2, 2, 1, 3, 2, 3, 4]) { pos.push(...v[i]); up.push(0, 1, 0) }
    }
    const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3))
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.2 })
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = time; s.uniforms.uP = this.player; s.uniforms.uBloom = this.bloomAmt; s.uniforms.uS = air.uS
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uBloom; uniform vec3 uP; uniform vec4 uS; attribute vec2 aJ; varying vec2 vJ; varying float vT; varying vec3 vW;' + GLSL_NOISE)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', /* glsl */ `vec3 transformed = position; vec3 root = instanceMatrix[3].xyz; vW = root; vJ = aJ; vT = clamp(position.y / .34, 0.0, 1.0); transformed.y *= 1.0 - .42 * uS.w * (1.0 - aJ.x) + .7 * aJ.x;
          float near = smoothstep(3.6, .6, distance(root, uP)) * uBloom; transformed.y *= 1.0 + near * .7;
          float gust = vn(root * .35 + vec3(uTime * .55, 0.0, uTime * .4)); float bend = vT * vT * (.05 + .2 * gust); transformed.x += bend * sin(uTime * 2.2 + root.x * 2.0 + root.z); transformed.z += bend * .8;
          vec3 away = root - uP; float dd = length(away); vec3 la = transpose(mat3(instanceMatrix)) * normalize(away + .0001); float push = smoothstep(1.25, .35, dd); transformed.xz += normalize(la.xz + .0001) * push * .34 * vT; transformed.y *= 1.0 - push * .6;`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT; varying vec3 vW; varying vec2 vJ; uniform vec4 uS;' + GLSL_NOISE + GRASS)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
          float n1 = vn(vW * .55), n2 = vn(vW * 2.3); vec4 se = uS * (1.0 - vJ.x); vec3 grass = grassAt(n1, n2, se, vJ.x, vJ.y);
          vec3 tip = mix(grass * 1.5, mix(vec3(.78,.86,.34), vec3(1.,.72,.3), se.z), .22 + .3 * n1); diffuseColor.rgb = mix(mix(grass * .92, tip, vT * vT), vec3(.86,.93,1.), smoothstep(.2, 1., se.w) * (.35 + .6 * vT));`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.03,.07,.12);')
    }
    // tufts stand on points of the ground mesh itself: no noise to compute, and they never float
    const bins: { m: THREE.Matrix4; j: number; f: number }[][] = DIRS.map(() => []), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), { p, a, b: B, i: ix } = this.tri, tris = ix.length / 3, A = new THREE.Vector3(), C = new THREE.Vector3()
    for (let i = 0, guard = 0; i < total && guard < total * 6; guard++) {
      const t = Math.floor(rand() * tris) * 3, x = ix[t], y = ix[t + 1], z = ix[t + 2]; if (Math.min(a[x * 3], a[y * 3], a[z * 3]) < 0.3 || a[x * 3] > 3 || a[x * 3 + 1] < 1.05 || a[x * 3 + 2] < 3.1 || B[x * 4] > 0.45 || B[x * 4 + 1] > 0.45 || B[x * 4 + 3] > 0.4) continue
      let r1 = rand(), r2 = rand(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2 } A.fromBufferAttribute(p, x); v.copy(A).addScaledVector(C.fromBufferAttribute(p, y).sub(A), r1).addScaledVector(C.fromBufferAttribute(p, z).sub(A), r2); n.copy(v).normalize()
      if (noise(n.x * 20, n.y * 20, n.z * 20) < -0.35) continue
      stand(n, anyTangent(n, rand() * 6.3), q); const k = 0.75 + rand() * 0.75; s.set(k, k * (0.8 + rand() * 0.5), k)
      let bi = 0, bd = -2; DIRS.forEach((d, j) => { const o = d.dot(n); if (o > bd) { bd = o; bi = j } }); bins[bi].push({ m: new THREE.Matrix4().compose(v.addScaledVector(n, -0.02), q, s), j: B[x * 4 + 2], f: 0 }); i++
    }
    bins.forEach((b) => { if (!b.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', blade.attributes.position); g.setAttribute('normal', blade.attributes.normal); g.setAttribute('aJ', new THREE.InstancedBufferAttribute(new Float32Array(b.flatMap((x) => [x.j, x.f])), 2)); const im = new THREE.InstancedMesh(g, m, b.length); b.forEach((x, i) => im.setMatrixAt(i, x.m)); im.receiveShadow = true; im.computeBoundingSphere(); im.userData.c = im.boundingSphere!.center.clone().normalize(); this.chunks.push(im); this.add(im) })
  }
  chunks: THREE.Mesh[] = []
  private sown: { im: THREE.InstancedMesh; n: THREE.Vector3[]; m: ArrayLike<number>; c: ArrayLike<number> }[] = []; private seenFrom = new THREE.Vector3()
  /** draw only the plants on this side of the horizon; runs again once the view has moved a little */
  private cull(e: THREE.Vector3, edge: number) {
    if (this.seenFrom.distanceToSquared(e) < 0.0012) return; this.seenFrom.copy(e)
    for (const o of this.sown) { const M = o.im.instanceMatrix, C = o.im.instanceColor!; let k = 0; o.n.forEach((n, i) => { if (n.dot(e) < edge) return; for (let j = 0; j < 16; j++) M.array[k * 16 + j] = o.m[i * 16 + j]; for (let j = 0; j < 3; j++) C.array[k * 3 + j] = o.c[i * 3 + j]; k++ }); o.im.count = k; M.needsUpdate = C.needsUpdate = true }
  }

  private plants() {
    type Ok = (n: THREE.Vector3, h: number, sd: number, rd: number, land: Land, b: Biome) => boolean
    const rand = rng(21), l = {} as Biome, tries = (count: number, ok: Ok, gap: number, r: number, tall = 2.6, near?: [THREE.Vector3, number]) => {
      const out: { n: THREE.Vector3; h: number }[] = []; for (let g = 0; g < count * 60 && out.length < count; g++) {
        const n = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1); if (near) n.multiplyScalar(near[1]).add(near[0]); n.normalize(); const sd = siteDist(n), rd = roadDist(n); if (r && (sd < 3.4 || rd < 1.3)) continue; biome(n, l); const h = height(n, sd, rd, l); let land: Land = 'meadow', v = 0.5; for (const k in l) if (l[k as keyof Biome] > v) { v = l[k as keyof Biome]; land = k as Land }
        if (!ok(n, h, sd, rd, land, l) || out.some((o) => o.n.distanceTo(n) * R < gap) || (r && this.obstacles.some((o) => o.n.distanceTo(n) * R < o.r + r + 0.6))) continue; out.push({ n, h })
      } if (r) out.forEach((o) => this.obstacles.push({ n: o.n, r, h: tall })); return out }
    const put = (g: THREE.BufferGeometry, m: THREE.Material, at: { n: THREE.Vector3; h: number }[], s0: number, s1: number, sink = 0.05, shadow = true) => {
      const im = new THREE.InstancedMesh(g, m, at.length), q = new THREE.Quaternion(), c = new THREE.Color()
      at.forEach((o, i) => { const s = s0 + rand() * (s1 - s0); stand(o.n, anyTangent(o.n, rand() * 6.3), q); im.setMatrixAt(i, new THREE.Matrix4().compose(o.n.clone().multiplyScalar(R + o.h - sink), q, new THREE.Vector3(s, s * (0.92 + rand() * 0.2), s))); im.setColorAt(i, c.setHSL(0, 0, 0.86 + rand() * 0.14)) }); if (!at.length) return im
      im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; this.add(im); this.sown.push({ im, n: at.map((o) => o.n), m: im.instanceMatrix.array.slice(), c: im.instanceColor!.array.slice() }); return im }
    const N = (k: number) => Math.round(k * (this.hi ? 1 : 0.62)), d = this.hi ? 3 : 2, trunk = '#6d5a78', turn = paint({ sway: 0.022, rim: 0.4, grain: 0.1, leafy: true, turn: true, snow: 1 }), leaf = paint({ sway: 0.022, rim: 0.4, grain: 0.1, leafy: true }), pineM = paint({ sway: 0.018, rim: 0.35, grain: 0.1, leafy: true, snow: 1 }), frost = paint({ sway: 0.012, rim: 0.35, grain: 0.1, snow: 2 }), thin = paint({ sway: 0.03, rim: 0.3, double: true, near: true }), rock = paint({ grain: 0.12, snow: 1 }), plain = paint({ grain: 0.1 })
    const on = (land: Land[], lo: number, hi: number, road = 2.1, site = 4.9): Ok => (_, h, sd, rd, l) => h > lo && h < hi && sd > site && rd > road && land.includes(l)
    // ---- meadow and forest: leaves follow the seasons, pines stay green
    const round = (seed: number, tall = 1) => { const k = new Kit(); k.add(lathe([[0.2, 0], [0.13, 0.35], [0.1, 1.1 * tall], [0.12, 1.5 * tall], [0, 1.55 * tall]], 9), trunk); const y0 = (tall - 1) * 1.5
      for (const [x, y, z, r] of [[0, 2.15, 0, 0.85], [0.55, 1.8, 0.2, 0.55], [-0.5, 1.85, 0.3, 0.55], [0.05, 1.75, -0.55, 0.58], [0.2, 2.7, -0.1, 0.52]]) k.add(puff(r, d, 0.3, seed + x * 9), '#0f7467', [x, y + y0, z], [0, 0, 0], 1, '#63cf8c'); return k.geometry() }
    const pine = (lo: string, hi: string) => { const k = new Kit(); k.add(lathe([[0.16, 0], [0.09, 0.5], [0.08, 0.9], [0, 0.95]], 8), trunk); [[1.15, 0.62], [1.75, 0.5], [2.3, 0.36], [2.72, 0.2]].forEach(([y, r], i) => k.add(puff(r, d, 0.24, i * 3, 1.05), lo, [0, y, 0], [0, i, 0], 1, hi)); return k.geometry() }
    put(round(1), turn, tries(N(70), on(['meadow'], 0.55, 2.6), 2.4, 0.35), 0.8, 1.2); put(round(5), turn, tries(N(60), on(['meadow'], 0.5, 2.6), 2.4, 0.35), 0.7, 1.05)
    put(round(9, 1.5), turn, tries(N(90), on(['forest'], 0.4, 3, 1.8, 4.2), 1.7, 0.35, 3.6, [LAND.forest.n, 0.4]), 0.9, 1.4)
    put(pine('#0b5f66', '#3fb58f'), pineM, tries(N(80), on(['meadow', 'forest'], 0.9, 4.6, 2), 1.5, 0.28), 0.8, 1.4)
    put(pine('#0d5a70', '#4aa79f'), frost, tries(N(90), on(['snow'], 0.6, 4.4, 1.8, 4.4), 1.5, 0.28, 2.6, [LAND.snow.n, 0.7]), 0.8, 1.5)
    const stone = new Kit().add(puff(0.5, 2, 0.26, 3, 0.7), '#5f7392', [0, 0.15, 0], [0, 0, 0], 1, '#aebfd4').geometry()
    put(stone, rock, tries(N(100), (_, h, sd, rd, l) => h > 0.1 && sd > 3.4 && rd > 1.3 && l !== 'lava' && l !== 'desert', 1.2, 0), 0.3, 1.1); put(stone, frost, tries(N(40), on(['snow'], 0.4, 7, 1.3, 3.4), 1.2, 0, 1, [LAND.snow.n, 0.7]), 0.5, 1.9)
    const bush = new Kit().add(puff(0.42, 2, 0.35, 2, 0.8), '#14806a', [0, 0.25, 0], [0, 0, 0], 1, '#86d979').add(puff(0.3, 2, 0.35, 8, 0.8), '#14806a', [0.36, 0.17, 0.1], [0, 0, 0], 1, '#86d979').geometry(); put(bush, turn, tries(N(120), on(['meadow', 'forest'], 0.5, 2.8, 1.35, 3.5), 1, 0), 0.6, 1.1)
    const flower = (c: string, mid: string) => { const k = new Kit(); k.add(new THREE.CylinderGeometry(0.008, 0.012, 0.3, 4), '#3f9a5a', [0, 0.15, 0]); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.add(new THREE.SphereGeometry(0.06, 5, 3), c, [Math.cos(a) * 0.068, 0.31, Math.sin(a) * 0.068], [0, 0, 0], [1, 0.45, 1]) } return k.add(new THREE.SphereGeometry(0.045, 5, 3), mid, [0, 0.33, 0], [0, 0, 0], [1, 0.7, 1]).geometry() }
    const fm = paint({ sway: 0.12, rim: 0.2, bud: true }), F = (seed: number): Ok => (n, h, sd, rd, l) => (l === 'meadow' || l === 'forest') && h > 0.45 && h < 2.6 && sd > 3.1 && rd > 1.05 && noise(n.x * 11 + seed, n.y * 11, n.z * 11) > 0.22, fc = N(420)
    put(flower('#ffffff', '#ffc933'), fm, tries(fc, F(1), 0.25, 0), 0.8, 1.5, 0, false); put(flower('#ff7f9d', '#fff1b8'), fm, tries(fc, F(5), 0.25, 0), 0.8, 1.4, 0, false); put(flower('#7cc4ff', '#ffffff'), fm, tries(fc, F(9), 0.25, 0), 0.7, 1.3, 0, false)
    // ---- mushrooms, some as tall as a house; their dots glow at night
    const shroom = (cap: string, hi: string) => { const k = new Kit(); k.add(lathe([[0.3, 0], [0.2, 0.5], [0.17, 1.3], [0.22, 1.7], [0, 1.75]], 14), '#e6dff5', [0, 0, 0], [0, 0, 0], 1, '#ffffff').add(lathe([[0, 1.62], [0.5, 1.6], [0.95, 1.5], [1.08, 1.62], [0.95, 2.02], [0.55, 2.36], [0, 2.48]], 24), cap, [0, 0, 0], [0, 0, 0], 1, hi); return k.geometry() }, dots = (() => { const k = new Kit(); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.25 + (i % 3) * 0.3, y = 2.42 - r * r * 0.72; k.add(new THREE.SphereGeometry(0.13 - (i % 3) * 0.015, 8, 6), '#fff6cf', [Math.cos(a) * r, y, Math.sin(a) * r], [0, 0, 0], [1, 0.5, 1]) } return k.geometry() })()
    const sp = tries(N(34), on(['forest'], 0.4, 3, 1.5, 3.6), 1.5, 0.4, 2.2, [LAND.forest.n, 0.36]), half = sp.length >> 1, caps = paint({ rim: 0.4, lit: 0.35 }), glow = paint({ lit: 1.6 }); for (const [i, set] of [sp.slice(0, half), sp.slice(half)].entries()) { put(shroom(i ? '#8a5fd0' : '#f0526a', i ? '#c9a6ff' : '#ff9a9a'), caps, set, 1, 1, 0.05); put(dots, glow, set, 1, 1, 0.05, false) }
    const tiny = new Kit().add(lathe([[0.05, 0], [0.035, 0.18], [0, 0.2]], 7), '#f4efff').add(lathe([[0, 0.14], [0.14, 0.15], [0.12, 0.23], [0, 0.29]], 10), '#37c8d8', [0, 0, 0], [0, 0, 0], 1, '#aef6ee').geometry(); put(tiny, glow, tries(N(130), on(['forest', 'swamp', 'jungle'], 0.15, 2.6, 1.1, 3), 0.5, 0), 0.8, 1.9, 0, false)
    // ---- palms, jungle, swamp
    const frond = (len: number, w: number, droop: number, lift = 0.35) => { const P: number[] = [], n = 7, v = (t: number, s: number) => { const b = Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.86) * w; return [s * b, lift * t * len - droop * t * t * len - Math.abs(s) * b * 0.35, t * len] }; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = v(i / n, 0), b = v(i / n, s), c = v((i + 1) / n, 0), e = v((i + 1) / n, s); P.push(...(s > 0 ? [...a, ...c, ...b, ...b, ...c, ...e] : [...a, ...b, ...c, ...b, ...e, ...c])) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g }
    const palm = (() => { const k = new Kit(); for (let i = 0; i < 7; i++) { const t = i / 7; k.add(new THREE.CylinderGeometry(0.1 - t * 0.03, 0.13 - t * 0.03, 0.46, 8), '#8d83b0', [0.5 * t * t, 0.2 + i * 0.4, 0], [0, 0, -0.16 * t], 1, '#b9b2d6') } for (let i = 0; i < 8; i++) k.add(frond(1.55, 0.26, 0.62), '#0d7a5f', [0.52, 2.9, 0], [0, i * 0.785 + (i % 2) * 0.2, 0], 1, '#8be06a'); for (const a of [0, 2.1, 4.2]) k.add(puff(0.13, 1, 0), '#ffb347', [0.52 + Math.cos(a) * 0.17, 2.78, Math.sin(a) * 0.17]); return k.geometry() })()
    const beach: Ok = (_, h, sd, rd, l, b) => h > 0.12 && h < 1.5 && sd > 2.9 && rd > 1.4 && (l === 'jungle' || b.sea > 0.02)
    put(palm, thin, [...tries(N(30), beach, 2.2, 0.2, 3), ...tries(N(26), beach, 1.6, 0.2, 3, [LAND.sea.n, 0.6]), ...tries(16, (_, h, sd, rd) => h > 0.2 && sd < 7.5 && sd > 3 && rd > 1.2, 1.7, 0.2, 3, [siteOf('oasis'), 0.2])], 0.85, 1.35)
    const giant = (() => { const k = new Kit(); k.add(lathe([[0.62, 0], [0.3, 0.5], [0.22, 1.6], [0.2, 3.6], [0.3, 4.1], [0, 4.2]], 10), '#4d5a86', [0, 0, 0], [0, 0, 0], 1, '#8b86b8'); for (const [x, y, z, r] of [[0, 4.5, 0, 1.25], [1.05, 4.1, 0.3, 0.85], [-1.0, 4.2, 0.4, 0.9], [0.1, 4.0, -1.05, 0.9], [0, 4.0, 1.1, 0.8]]) k.add(puff(r, d, 0.32, x * 7 + 2, 0.62), '#04523f', [x, y, z], [0, 0, 0], 1, '#3fcf6e'); for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.9 + (i % 3) * 0.28; k.add(new THREE.CylinderGeometry(0.02, 0.02, 1.5 + (i % 3) * 0.5, 4), '#3fae5a', [Math.cos(a) * r, 3.1 - (i % 3) * 0.25, Math.sin(a) * r]) } return k.geometry() })()
    put(giant, leaf, tries(N(44), on(['jungle'], 0.4, 4, 1.9, 4.2), 2.4, 0.5, 5, [LAND.jungle.n, 0.42]), 0.75, 1.25)
    const fern = (() => { const k = new Kit(); for (let i = 0; i < 7; i++) k.add(frond(0.85, 0.15, 0.55, 0.75), '#0a6a4a', [0, 0.02, 0], [0, i * 0.9, 0], 1, '#7be35c'); return k.geometry() })(); put(fern, thin, tries(N(150), on(['jungle', 'swamp'], 0.25, 4, 1.2, 3.3), 0.8, 0, 1, [LAND.jungle.n, 0.6]), 0.7, 1.5, 0.03, false)
    const bloom = new Kit().add(new THREE.CylinderGeometry(0.02, 0.03, 0.7, 5), '#2f9a5a', [0, 0.35, 0]); for (let i = 0; i < 6; i++) bloom.add(new THREE.SphereGeometry(0.16, 7, 5), '#ff4f7a', [Math.cos(i * 1.047) * 0.17, 0.72, Math.sin(i * 1.047) * 0.17], [0.5 * Math.sin(i * 1.047), 0, -0.5 * Math.cos(i * 1.047)], [1, 0.3, 1], '#ffb04f'); bloom.add(new THREE.SphereGeometry(0.1, 8, 6), '#ffe27a', [0, 0.75, 0]); put(bloom.geometry(), thin, tries(N(60), on(['jungle'], 0.3, 4, 1.2, 3.3), 1, 0, 1, [LAND.jungle.n, 0.42]), 0.7, 1.3, 0, false)
    const reed = new Kit(); for (let i = 0; i < 6; i++) { const a = i * 1.9, r = 0.06 + i * 0.025, h = 0.8 + (i % 3) * 0.25; reed.add(new THREE.CylinderGeometry(0.008, 0.014, h, 4), '#3f8f5a', [Math.cos(a) * r, h / 2, Math.sin(a) * r], [0.06, 0, 0.05]); if (i % 2) reed.add(new THREE.CapsuleGeometry(0.035, 0.16, 3, 7), '#b05a8a', [Math.cos(a) * r, h, Math.sin(a) * r]) } put(reed.geometry(), paint({ sway: 0.06 }), tries(N(130), on(['swamp', 'lake'], -0.35, 0.4, 1.2, 3), 0.55, 0), 0.8, 1.4, 0, false)
    const lily = new Kit().add(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 18, 1, false, 0.3, 5.7), '#1f8f5f', [0, 0, 0], [0, 0, 0], 1, '#5fd07a').add(puff(0.1, 1, 0.2, 2), '#ff9fc8', [0.1, 0.08, 0], [0, 0, 0], 1, '#ffffff').geometry(); const pads = tries(N(80), (_, h, sd, __, l) => (l === 'swamp' || l === 'lake' || l === 'meadow') && h < -0.12 && h > -0.9 && sd > 3, 0.8, 0).map((o) => ({ n: o.n, h: 0.03 })); put(lily, paint({ bud: true }), pads, 0.7, 1.4, 0, false)
    const willow = (() => { const k = new Kit(); k.add(lathe([[0.45, 0], [0.24, 0.5], [0.2, 1.7], [0, 1.9]], 9), '#5a5f8a', [0, 0, 0], [0, 0, 0.1]); k.add(puff(1.0, d, 0.3, 3, 0.6), '#2c7a70', [-0.15, 2.2, 0], [0, 0, 0], 1, '#8fd09a'); for (let i = 0; i < 16; i++) { const a = i * 0.393, r = 0.95; k.add(frond(1.2 + (i % 3) * 0.2, 0.06, 0.1, -0.9), '#2c7a70', [-0.15 + Math.cos(a) * r * 0.8, 2.1, Math.sin(a) * r * 0.8], [1.2, Math.PI / 2 - a, 0], 1, '#a5dc9a') } return k.geometry() })(); put(willow, thin, tries(N(16), on(['swamp'], 0.02, 1.2, 1.5, 3.5), 2, 0.35, 2.6, [LAND.swamp.n, 0.3]), 0.9, 1.4)
    // ---- desert
    const cactus = (() => { const k = new Kit(), c = '#1f8f6e', t = '#6fdca0'; k.add(new THREE.CapsuleGeometry(0.2, 1.3, 6, 12), c, [0, 0.8, 0], [0, 0, 0], 1, t); for (const [s, y, h] of [[1, 0.75, 0.5], [-1, 1.0, 0.4]]) k.add(new THREE.CapsuleGeometry(0.11, 0.3, 4, 9), c, [s * 0.32, y, 0], [0, 0, Math.PI / 2], 1, t).add(new THREE.CapsuleGeometry(0.11, h, 4, 9), c, [s * 0.5, y + h / 2, 0], [0, 0, 0], 1, t); return k.add(puff(0.12, 1, 0.3), '#ff6fa0', [0, 1.72, 0]).geometry() })(); put(cactus, plain, tries(N(56), on(['desert'], 0.4, 3, 1.5, 3.8), 2, 0.25, 1.9, [LAND.desert.n, 0.62]), 0.7, 1.4)
    const mesa = new Kit().add(puff(0.7, 2, 0.3, 4, 0.9), '#e8814a', [0, 0.3, 0], [0, 0, 0], 1, '#ffc27a').add(puff(0.45, 2, 0.3, 9, 0.9), '#e8814a', [0.5, 0.15, 0.3], [0, 0, 0], 1, '#ffb86a').geometry(); put(mesa, plain, tries(N(40), on(['desert'], 0.4, 3, 1.8, 4), 2.4, 0.6, 1.1, [LAND.desert.n, 0.62]), 0.5, 1.6)
    // ---- lava field: dark glass spikes
    const spike = new Kit().add(new THREE.ConeGeometry(0.3, 1.5, 5), '#2a1f48', [0, 0.6, 0], [0.1, 0, 0.1], 1, '#8b6fd0').add(new THREE.ConeGeometry(0.2, 0.9, 5), '#2a1f48', [0.3, 0.3, 0.1], [0.1, 1, -0.35], 1, '#a58af0').geometry(); put(spike, paint({ rim: 0.6, lit: 0.25 }), tries(N(60), on(['lava'], 0.3, 4, 1.4, 3.6), 1.6, 0.3, 1.2, [LAND.lava.n, 0.3]), 0.6, 1.7)
    // ---- under the sea: coral in four colours
    const coral = (c: string, t: string) => { const k = new Kit(); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.1 + i * 0.045; k.add(new THREE.CapsuleGeometry(0.055, 0.3 + (i % 3) * 0.16, 3, 7), c, [Math.cos(a) * r, 0.22 + (i % 3) * 0.07, Math.sin(a) * r], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], 1, t) } return k.geometry() }, reef = tries(N(190), (_, h, __, ___, l) => l === 'sea' && h < -0.45 && h > -1.9, 0.6, 0, 1, [ISLE, 0.42]), cm = paint({ sway: 0.03, lit: 0.5, rim: 0.5 }), q4 = Math.ceil(reef.length / 4); ([['#ff5f86', '#ffc2d6'], ['#ff8a3c', '#ffd98a'], ['#8a6ff0', '#d2c2ff'], ['#1fc0c8', '#b8fff0']] as const).forEach(([c, t], i) => put(coral(c, t), cm, reef.slice(i * q4, (i + 1) * q4), 0.9, 2.1, 0.03, false))
  }

  private places() {
    const solid = paint({ snow: 1 }), A = SITES[0].n
    for (const p of PLACES) {
      const n = SITES.find((s) => s.id === p.id)!.n.clone(), g = new THREE.Group(), toward = A.clone().sub(n); stand(n, p.th > 60 ? SITES.find((s) => s.id === ({ better: 'mistake', forty: 'mistake', teach: 'level', exact: 'level', glide: 'shape' } as Record<string, string>)[p.id])!.n.clone().sub(n) : toward, g.quaternion)
      g.position.copy(n).multiplyScalar(R + height(n)); this.add(g)
      const k = new Kit(), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion)
      if (p.open) this.house(g, k, p); else this.site(g, k, p)
      const m = new THREE.Mesh(k.geometry(), solid); m.castShadow = m.receiveShadow = true; g.add(m)
      this.obstacles.push({ n, r: p.open ? 2.35 : 1.75, h: 4 })
      this.spots.push({ place: p, n, door: n.clone().multiplyScalar(R).addScaledVector(fwd, p.open ? 3.1 : 2.6).normalize(), group: g })
    }
    // landing spot: a ring of stones and a signpost
    const k = new Kit(), h0 = height(A); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.35; k.add(puff(0.2, 2, 0.16, i, 0.7), '#7c93b5', [Math.cos(a) * 2.6, 0.03, Math.sin(a) * 2.6], [0, i, 0], 0.8 + (i % 3) * 0.3, '#e4edf7') }
    k.add(new THREE.CylinderGeometry(0.06, 0.075, 1.9, 8), '#6d5a78', [1.5, 0.95, 1.2]); [['#ff7f6b', 1.65, 0], ['#ffc64a', 1.3, 1.6], ['#3fb58f', 0.95, 3.1]].forEach(([c, y, r]) => k.add(rbox(0.85, 0.24, 0.07, 0.05), c as string, [1.5 + Math.sin(r as number) * 0.28, y as number, 1.2 + Math.cos(r as number) * 0.28], [0, (r as number) - Math.PI / 2, 0]))
    const m = new THREE.Mesh(k.geometry(), solid); m.position.y = R + h0; m.castShadow = m.receiveShadow = true; this.add(m); this.obstacles.push({ n: new THREE.Vector3(1.5, R, 1.2).normalize(), r: 0.15, h: 2 })
  }

  private house(g: THREE.Group, k: Kit, p: Place) {
    const L = LOOKS[p.id], { wall, wallTop, roof, roofTop, trim, prof } = L, top = prof[3][1]
    k.add(lathe([[0, 0], [2.5, 0], [2.5, 0.16], [2.35, 0.2], [0, 0.2]], 48), '#a9bdd6', [0, -0.05, 0], [0, 0, 0], 1, '#dfe9f5')
    k.add(lathe([[1.95, 0.1], [2.02, 0.5], [1.98, 1.3], [1.88, 1.85], [0, 1.9]], 48), wall, [0, 0, 0], [0, 0, 0], 1, wallTop)
    k.add(lathe([[0, top + 0.22], [prof[3][0], top], prof[2], prof[1], [2.38, 1.72], [2.42, 1.62], [2.3, 1.62], [1.8, 1.85]].reverse(), 48), roof, [0, 0, 0], [0, 0, 0], 1, roofTop)
    // shingles follow the roof curve, each row tucked under the next
    for (let r = 0; r < L.rows; r++) { const s = (r / (L.rows - 0.4)) * 2.85, j = Math.min(2, Math.floor(s)), f = s - j, rad = prof[j][0] + (prof[j + 1][0] - prof[j][0]) * f, y = prof[j][1] + (prof[j + 1][1] - prof[j][1]) * f, sl = Math.atan2(prof[j + 1][1] - prof[j][1], prof[j][0] - prof[j + 1][0]), c = Math.max(8, Math.round((rad * 6.283) / 0.33))
      for (let i = 0; i < c; i++) { const a = ((i + (r % 2) / 2) / c) * 6.283; k.add(new THREE.SphereGeometry(0.19, 8, 5), L.tiles[(i * 7 + r * 3) % 3], [Math.sin(a) * rad, y + 0.015, Math.cos(a) * rad], [sl, a, 0], [1.02, 0.26, 1.25]) } }
    k.add(lathe([[0.42, 0], [0.42, 0.62], [0, 0.62]], 24), wall, [0, top - 0.1, 0], [0, 0, 0], 1, wallTop); k.add(lathe([[0.62, 0], [0.6, 0.07], [0.3, 0.34], [0, 0.5]], 24), trim, [0, top + 0.5, 0], [0, 0, 0], 1, '#4fb3bf')
    // porch and door
    k.add(arch(1.25, 1.62, 0.5), trim, [0, 0.12, 1.66]); k.add(arch(0.92, 1.42, 0.06), '#123f5c', [0, 0.12, 2.18]); k.add(new THREE.SphereGeometry(0.05, 10, 8), '#ffc64a', [0.3, 0.75, 2.28])
    k.add(rbox(1.3, 0.14, 0.6, 0.06), '#dfe9f5', [0, 0.1, 2.5]); k.add(rbox(1.6, 0.12, 0.6, 0.06), '#c4d4e6', [0, 0.02, 2.85])
    const wins: THREE.BufferGeometry[] = []
    for (const a of [-1.15, 1.15, -1.95, 1.95, -2.75, 2.75]) { const s = Math.sin(a), c = Math.cos(a); k.add(arch(0.66, 1.0, 0.1), trim, [s * 1.9, 0.62, c * 1.9], [0, a, 0]); const w = arch(0.48, 0.84, 0.02); w.rotateY(a); w.translate(s * 2.02, 0.7, c * 2.02); wins.push(w); k.add(rbox(0.76, 0.1, 0.18, 0.04), '#ffffff', [s * 2.04, 0.6, c * 2.04], [0, a, 0]); for (let i = 0; i < 3; i++) k.add(puff(0.11, 2, 0.3, i), ['#ff7f9d', '#ffc64a', '#ff7f9d'][i], [s * 2.1 + c * (i - 1) * 0.2, 0.7, c * 2.1 - s * (i - 1) * 0.2]) }
    const window = new THREE.MeshBasicMaterial({ color: '#38607f' }), lanterns: THREE.Mesh[] = []; for (const w of wins) g.add(new THREE.Mesh(w, window))
    // four lanterns: one lights for each round that went well inside
    for (let i = 0; i < 4; i++) { const a = [-0.78, -0.42, 0.42, 0.78][i], x = Math.sin(a) * 2.55, z = Math.cos(a) * 2.55; k.add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), '#1f6f8b', [x, 1.5, z]); const l = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshStandardMaterial({ color: '#dfe9f5', roughness: 0.3, emissive: '#000' })); l.position.set(x, 1.28, z); g.add(l); lanterns.push(l) }
    const em = new THREE.Mesh(formGeometry(p.form), slimeMaterial({ color: p.color }, null)); em.scale.setScalar(L.sign); em.position.y = top + 0.98; em.castShadow = true; g.add(em); this.emblems.push(em)
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.22, 16, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, t: time }, vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 v; void main(){ u = uv; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position,1.); v = -m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 u; varying vec3 n; varying vec3 v; uniform float a, t; void main(){ float f = pow(abs(dot(normalize(n), normalize(v))), 1.6); gl_FragColor = vec4(vec3(1.,.83,.45) * f * pow(1. - u.y, 1.6) * a * (.2 + .03 * sin(t * 2. + u.y * 20.)), 1.); }' })); beam.position.y = 12; beam.visible = false; g.add(beam)
    const keeper = new Slime({ color: p.color }); keeper.setForm(p.form); keeper.scale.setScalar(0.5); keeper.position.set(1.25, 0.1, 2.75); keeper.rotation.y = -0.25; keeper.sandOn = p.form === 'hourglass' ? 1 : 0; g.add(keeper); this.houses[p.id] = { lanterns, window, beam, keeper }
  }

  /** a place that is still being built: half-raised walls, scaffolding, its shape on top and two small workers */
  private site(g: THREE.Group, k: Kit, p: Place) {
    const rand = rng(p.name.length * 31 + p.th), c = new THREE.Color(p.color), dark = c.clone().offsetHSL(0.02, 0, -0.22)
    k.add(lathe([[0, 0], [1.9, 0], [1.9, 0.14], [1.78, 0.18], [0, 0.18]], 40), '#a9bdd6', [0, -0.05, 0], [0, 0, 0], 1, '#dfe9f5')
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.42) continue; const rows = 2 + Math.floor(rand() * 2.6 + 1.6 * (0.5 - 0.5 * Math.cos(a))); for (let r = 0; r < rows; r++) { const b = a + (r % 2) * 0.12; k.add(rbox(0.36, 0.23, 0.24, 0.05), (i + r) % 4 ? '#fff3df' : c, [Math.sin(b) * 1.5, 0.24 + r * 0.245, Math.cos(b) * 1.5], [0, b, 0]) } }
    const pole = (x: number, z: number, h: number) => k.add(new THREE.CylinderGeometry(0.035, 0.04, h, 7), '#c98a4b', [x, h / 2, z]); pole(-1.75, -0.5, 2.2); pole(-1.15, -1.45, 2.2); pole(1.75, -0.5, 1.9); pole(1.15, -1.45, 1.9)
    k.add(rbox(1.3, 0.07, 0.42, 0.03), '#e3ae6b', [-1.45, 1.42, -1.0], [0, 1.0, 0]); k.add(rbox(1.3, 0.07, 0.42, 0.03), '#e3ae6b', [1.45, 1.15, -1.0], [0, -1.0, 0])
    k.add(rbox(0.9, 0.5, 0.06, 0.05), '#0e4a66', [1.5, 0.95, 1.75], [0, 0.35, 0]); k.add(rbox(0.5, 0.06, 0.09, 0.03), c, [1.52, 1.02, 1.79], [0, 0.35, 0]); k.add(rbox(0.3, 0.06, 0.09, 0.03), '#ffffff', [1.48, 0.88, 1.8], [0, 0.35, 0]); k.add(new THREE.CylinderGeometry(0.035, 0.04, 0.8, 7), '#c98a4b', [1.5, 0.38, 1.72])
    for (let i = 0; i < 4; i++) k.add(rbox(0.34, 0.2, 0.22, 0.04), i % 2 ? '#fff3df' : dark, [-1.5 + (i % 2) * 0.3, 0.14 + Math.floor(i / 2) * 0.21, 1.75], [0, 0.2 + i * 0.3, 0])
    k.add(lathe([[0.62, 0], [0.56, 0.5], [0.64, 0.58], [0, 0.6]], 28), '#dfe9f5', [0, 0.1, 0], [0, 0, 0], 1, '#ffffff')
    const em = new THREE.Mesh(formGeometry(p.form), slimeMaterial({ color: p.color }, null)); em.scale.setScalar(0.72); em.position.y = 0.72; em.castShadow = true; g.add(em); this.emblems.push(em)
    for (let i = 0; i < (this.hi ? 2 : 1); i++) {
      const s = new Slime({ color: ['#ffd36b', '#7fe0c0', '#ffb39a', '#8fd0ff'][(p.th + i) % 4], gain: 1.3 }); s.scale.setScalar(0.3); const b = i ? 1.19 : 0.1; s.position.set(i ? 1.42 : -0.85, b, i ? -0.95 : 1.95); s.rotation.y = i ? 0.3 : 0.7; s.faceName = i ? 'calm' : 'content'
      const hat = new THREE.Mesh(new Kit().add(new THREE.SphereGeometry(0.58, 20, 10, 0, 6.3, 0, 1.5), '#ffc64a').add(new THREE.CylinderGeometry(0.72, 0.74, 0.07, 24), '#ffb020', [0, 0.02, 0.08]).add(rbox(0.16, 0.5, 1.0, 0.05), '#ffe08a', [0, 0.36, 0], [0, 0, 0], [1, 0.7, 0.8]).geometry(), paint()); hat.position.y = 1.5; s.mesh.add(hat); g.add(s); this.workers.push({ s, base: b, ph: rand() * 6 })
    }
  }

  private clouding() {
    // halo, seen from space
    const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.19, 64, 40), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { s: this.space }, vertexShader: 'varying vec3 n; varying vec3 v; void main(){ n = normalize(normalMatrix * normal); vec4 m = modelViewMatrix * vec4(position,1.); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 n; varying vec3 v; uniform float s; void main(){ float f = pow(clamp(-dot(n, v), 0., 1.), 2.6) * 3.; gl_FragColor = vec4(vec3(.35,.75,1.) * f * s * .55, 1.); }' })); this.add(halo)
    // clouds
    const k = new Kit(); for (const [x, y, z, r] of [[0, 0, 0, 1], [1.05, -0.16, 0.25, 0.7], [-1.0, -0.14, -0.2, 0.74], [0.3, -0.1, 0.95, 0.68], [-0.35, -0.12, -0.95, 0.66], [0.25, 0.34, -0.1, 0.62], [-0.9, -0.24, 0.75, 0.46], [1.0, -0.24, -0.7, 0.48]]) k.add(puff(r, this.hi ? 3 : 2, 0.14, x * 5, 0.62), '#a9cdea', [x, y, z], [0, 0, 0], 1, '#ffffff')
    const cm = paint({ rim: 0.5, grain: 0 }); cm.emissive = new THREE.Color('#6f9fc4'); cm.emissiveIntensity = 0.45
    const rand = rng(5), N = 30; this.clouds = new THREE.InstancedMesh(k.geometry(), cm, N); this.clouds.frustumCulled = false; this.add(this.clouds)
    for (let i = 0; i < N; i++) { const n = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(); this.cloudData.push({ n, ax: anyTangent(n, rand() * 6.3), h: R + 6.2 + rand() * 2.6, s: 0.65 + rand() * 0.7, v: 0.006 + rand() * 0.01 }) }
  }
  setLanterns(id: string, n: number) { const h = this.houses[id]; h.lanterns.forEach((l, i) => { const m = l.material as THREE.MeshStandardMaterial; m.emissive.set(i < n ? '#ffb02e' : '#000'); m.emissiveIntensity = i < n ? 1.6 : 0; m.color.set(i < n ? '#ffe3a0' : '#dfe9f5') }); h.window.color.set(n ? '#ffd27a' : '#38607f'); h.beam.visible = n >= 4 }
  /** a shout makes every small builder within reach jump and look up */
  shout(n: THREE.Vector3) { for (const w of this.workers) { const d = w.s.getWorldPosition(new THREE.Vector3()).normalize().distanceTo(n) * R; if (d < 9) { w.hop = 1.2; w.s.faceName = 'wow'; w.s.kick(7) } } }
  /** hidden glints: only a magnifier can see them */
  hide(found: number) { const rand = rng(77), g = new THREE.OctahedronGeometry(0.17), m = new THREE.MeshBasicMaterial({ color: '#ffe08a' }); while (this.glints.length < 12) { const n = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(), r = roadDist(n); if (height(n) < 0.25 || siteDist(n) < 4.5 || r < 1.6 || r > 6 || this.glints.some((o) => o.n.distanceTo(n) * R < 7)) continue; const x = new THREE.Mesh(g, m); x.visible = false; this.add(x); this.glints.push({ n, m: x, got: !!(found & (1 << this.glints.length)), k: 0 }) } }
  private tm = new THREE.Matrix4(); private tq = new THREE.Quaternion(); private tv = new THREE.Vector3(); private ts = new THREE.Vector3()
  update(dt: number, eye: THREE.Vector3) {
    const t = time.value, e = this.tv.copy(eye).normalize(), far = eye.length() > R * 2, lim = (tall: number) => Math.cos(Math.min(1.9, Math.acos(Math.min(1, R / eye.length())) + Math.acos(R / (R + tall)))), edge = far ? -0.1 : lim(4)
    this.cull(e, edge); const ce = far ? -0.3 : lim(9) - 0.2; this.chunks.forEach((c) => { c.visible = (c.userData.c as THREE.Vector3).dot(e) > ((c as THREE.InstancedMesh).isInstancedMesh ? (far ? 2 : edge - 0.12) : ce) })
    this.spots.forEach((s) => { s.group.visible = s.n.dot(e) > (far ? -0.1 : edge - 0.08) })
    this.emblems.forEach((m, i) => { m.rotation.y = Math.sin(t * 0.6 + i) * 0.5; m.scale.y = m.scale.x * (1 + 0.025 * Math.sin(t * 2 + i * 1.7)) })
    for (const w of this.workers) { if (!w.s.parent!.visible || (far && !this.hi)) continue; const h = Math.abs(Math.sin(t * 3.1 + w.ph)); if (w.hop) { w.hop = Math.max(0, w.hop - dt); if (!w.hop) w.s.faceName = 'joy' } w.s.position.y = w.base + h * (w.hop ? 0.5 : 0.16); if (h < 0.12) w.s.kick(-0.5); w.s.update(dt) }
    for (const h of Object.values(this.houses)) { if (!h.keeper.parent!.visible) continue; h.keeper.sand = (t * 0.12) % 1; h.keeper.update(dt); const bm = h.beam.material as THREE.ShaderMaterial; bm.uniforms.a.value += ((h.beam.visible ? 1 : 0) - bm.uniforms.a.value) * dt }
    for (const [i, x] of this.glints.entries()) { x.k += ((this.seek && !x.got && x.n.dot(e) > 0.8 ? 1 : 0) - x.k) * Math.min(1, dt * 5); x.m.visible = x.k > 0.02; if (x.m.visible) { x.m.position.copy(x.n).multiplyScalar(this.ground(x.n) + 0.75 + Math.sin(t * 2.4 + i) * 0.12); x.m.scale.setScalar(x.k * (1 + 0.2 * Math.sin(t * 5 + i))); stand(x.n, anyTangent(x.n, t * 1.5), x.m.quaternion) } }
    this.cloudData.forEach((c, i) => { c.n.applyAxisAngle(c.ax, c.v * dt); stand(c.n, c.ax, this.tq); this.clouds.setMatrixAt(i, this.tm.compose(this.tv.copy(c.n).multiplyScalar(c.h), this.tq, this.ts.setScalar(c.s))) }); this.clouds.instanceMatrix.needsUpdate = true
  }
}
