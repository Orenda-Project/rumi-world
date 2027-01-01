import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { R, SITES, height, roadDist, siteDist } from './ground.ts'
import { GLSL_NOISE, noise, rng } from './noise.ts'
import { paint } from './paint.ts'
import { PLACES, type Place } from './places.ts'
import { Slime, formGeometry, slimeMaterial, time } from './slime.ts'

const UP = new THREE.Vector3(0, 1, 0)
/** orientation that stands on the ground at n and looks along `to` */
export function stand(n: THREE.Vector3, fwd: THREE.Vector3, out = new THREE.Quaternion()) {
  const z = fwd.clone().addScaledVector(n, -fwd.dot(n)).normalize(), x = n.clone().cross(z)
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, z))
}
const anyTangent = (n: THREE.Vector3, a: number) => { const t = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP.clone(); t.addScaledVector(n, -t.dot(n)).normalize(); return t.applyAxisAngle(n, a) }

export interface Obstacle { n: THREE.Vector3; r: number }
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

export class Planet extends THREE.Group {
  obstacles: Obstacle[] = []; spots: Spot[] = []; workers: { s: Slime; base: number; ph: number; hop?: number }[] = []
  emblems: THREE.Mesh[] = []; player = { value: new THREE.Vector3(0, -99, 0) }; bloomAmt = { value: 0 }
  clouds!: THREE.InstancedMesh; houses: Record<string, { lanterns: THREE.Mesh[]; window: THREE.MeshBasicMaterial; beam: THREE.Mesh; keeper: Slime }> = {}; glints: { n: THREE.Vector3; m: THREE.Mesh; got: boolean; k: number }[] = []; seek = false
  sky!: THREE.Mesh; skyU = { up: { value: UP.clone() }, sun: { value: new THREE.Vector3(0.4, 0.5, 0.4) }, space: { value: 1 } }
  private cloudData: { ax: THREE.Vector3; n: THREE.Vector3; h: number; s: number; v: number }[] = []
  constructor(private hi: boolean) { super(); this.terrain(); this.sea(); this.grass(); this.plants(); this.places(); this.air() }

  ground(n: THREE.Vector3) { return Math.max(height(n), -0.18) + R }

  private terrain() {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, this.hi ? 84 : 60); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-5)
    const p = g.attributes.position, n = new THREE.Vector3(), a = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).normalize(); const sd = siteDist(n), rd = roadDist(n), h = height(n, sd, rd); a[i * 3] = h; a[i * 3 + 1] = Math.min(rd, 9); a[i * 3 + 2] = Math.min(sd, 9); n.multiplyScalar(R + h); p.setXYZ(i, n.x, n.y, n.z) }
    g.setAttribute('aG', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals()
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.2 })
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = time; s.uniforms.uP = this.player; s.uniforms.uBloom = this.bloomAmt
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aG; varying vec3 vG; varying vec3 vW;').replace('#include <begin_vertex>', 'vec3 transformed = position; vG = aG; vW = position;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; varying vec3 vW; uniform float uTime, uBloom; uniform vec3 uP;' + GLSL_NOISE)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
          float n1 = vn(vW * .55), n2 = vn(vW * 2.3), n3 = vn(vW * 9.0), slope = 1.0 - dot(normalize(vW), normalize(cross(dFdx(vW), dFdy(vW)))); slope = min(abs(slope), 1.0);
          vec3 grass = mix(vec3(.055,.34,.235), vec3(.23,.53,.17), smoothstep(.25,.75,n1)); grass = mix(grass, vec3(.47,.66,.2), smoothstep(.62,.9,n1 * .6 + n2 * .4) * .7); grass *= .9 + .22 * n3;
          vec3 rock = mix(vec3(.3,.37,.5), vec3(.5,.56,.66), n2); vec3 col = mix(grass, rock, smoothstep(2.3,3.1, vG.x + n2 * .5));
          vec3 sand = vec3(.93,.76,.5) * (.93 + .12 * n3); col = mix(sand, col, smoothstep(.12,.27, vG.x + (n2 - .5) * .16));
          float rd = vG.y + (n2 - .5) * .35; vec3 road = mix(vec3(.84,.66,.47), vec3(.95,.82,.63), smoothstep(.1,.8,n2)); road *= 1.0 - .16 * smoothstep(.72,.8,vn(vW * 5.5));
          float plaza = vG.z + (n2 - .5) * .5; float onRoad = max(smoothstep(.95,.8,rd), smoothstep(2.9,2.7,plaza));
          col = mix(col, col * .66, max(smoothstep(1.35,.95,rd), smoothstep(3.3,2.9,plaza)) * step(.3, vG.x)); col = mix(col, road, onRoad * smoothstep(.12,.3,vG.x));
          diffuseColor.rgb = mix(col, pow(col, vec3(1.9)), max(onRoad, smoothstep(.34,.1,vG.x)) * .85);
          float pd = distance(vW, uP); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.8,.25), uBloom * .5 * smoothstep(3.6, 1.0, pd) * (1.0 - onRoad));`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.02,.06,.13);')
    }
    const t = new THREE.Mesh(g, m); t.receiveShadow = true; this.add(t)
  }

  private sea() {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, this.hi ? 60 : 44); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-5)
    const p = g.attributes.position, n = new THREE.Vector3(), d = new Float32Array(p.count), no = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).normalize(); d[i] = -height(n); n.toArray(no, i * 3); p.setXYZ(i, n.x * R, n.y * R, n.z * R) }
    g.setAttribute('aD', new THREE.BufferAttribute(d, 1)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3))
    const m = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0, transparent: true, envMapIntensity: 0.9 })
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = time
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD; varying vec3 vW; uniform float uTime;').replace('#include <begin_vertex>', 'vec3 transformed = position * (1.0 + .0012 * sin(uTime * 1.3 + position.x * 1.7 + position.z * 1.3)); vD = aD; vW = position;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD; varying vec3 vW; uniform float uTime;' + GLSL_NOISE)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
          float w1 = vn(vW * 1.1 + uTime * .12), w2 = vn(vW * 3.1 - uTime * .2); float dep = clamp(vD / 1.5, 0.0, 1.0);
          vec3 c = mix(vec3(.16,.72,.7), vec3(.03,.33,.55), smoothstep(0.0, .7, dep)); c = mix(c, vec3(.02,.2,.42), smoothstep(.6, 1.0, dep));
          float lap = sin(vD * 15.0 - uTime * 1.5 + w1 * 5.0); float foam = smoothstep(.1, .03, vD + (w2 - .5) * .09) + smoothstep(.55, .95, lap) * smoothstep(.5, .05, vD) * .6 * smoothstep(.35,.6,w2);
          float glint = smoothstep(.79, .83, vn(vW * 5.5 + vec3(uTime * .35, -uTime * .2, uTime * .28))); c += glint * .22;
          diffuseColor.rgb = mix(c, vec3(1.0), clamp(foam, 0.0, 1.0)); diffuseColor.a = clamp(mix(.62, .97, smoothstep(0.0, .5, dep)) + foam, 0.0, 1.0);`)
        .replace('#include <normal_fragment_maps>', `vec3 wob = vec3(vn(vW * 2.4 + uTime * .3), vn(vW * 2.4 + 9.0 - uTime * .25), vn(vW * 2.4 + 21.0)) - .5; normal = normalize(normal + wob * .32);`)
    }
    const w = new THREE.Mesh(g, m); w.receiveShadow = true; w.renderOrder = 1; this.add(w)
  }

  private grass() {
    const rand = rng(7), total = this.hi ? 46000 : 13000, n = new THREE.Vector3()
    // one tuft: five curved blades
    const pos: number[] = [], up: number[] = []; for (let b = 0; b < 5; b++) {
      const a = b * 2.4 + 0.3, r = b ? 0.1 : 0, h = 0.26 + 0.12 * ((b * 37) % 10) / 10, w = 0.028, cx = Math.cos(a) * r, cz = Math.sin(a) * r, dx = Math.cos(a + 1.3) * w, dz = Math.sin(a + 1.3) * w, lx = Math.cos(a) * 0.09, lz = Math.sin(a) * 0.09
      const v = [[cx - dx, 0, cz - dz], [cx + dx, 0, cz + dz], [cx - dx * 0.8 + lx * 0.3, h * 0.55, cz - dz * 0.8 + lz * 0.3], [cx + dx * 0.8 + lx * 0.3, h * 0.55, cz + dz * 0.8 + lz * 0.3], [cx + lx, h, cz + lz]]
      for (const i of [0, 1, 2, 2, 1, 3, 2, 3, 4]) { pos.push(...v[i]); up.push(0, 1, 0) }
    }
    const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3))
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.2 })
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = time; s.uniforms.uP = this.player; s.uniforms.uBloom = this.bloomAmt
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uBloom; uniform vec3 uP; varying float vT; varying vec3 vW;' + GLSL_NOISE)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', /* glsl */ `vec3 transformed = position; vec3 root = instanceMatrix[3].xyz; vW = root; vT = clamp(position.y / .34, 0.0, 1.0);
          float near = smoothstep(3.6, .6, distance(root, uP)) * uBloom; transformed.y *= 1.0 + near * .7;
          float gust = vn(root * .35 + vec3(uTime * .55, 0.0, uTime * .4)); float bend = vT * vT * (.05 + .2 * gust); transformed.x += bend * sin(uTime * 2.2 + root.x * 2.0 + root.z); transformed.z += bend * .8;
          vec3 away = root - uP; float dd = length(away); vec3 la = transpose(mat3(instanceMatrix)) * normalize(away + .0001); float push = smoothstep(1.25, .35, dd); transformed.xz += normalize(la.xz + .0001) * push * .34 * vT; transformed.y *= 1.0 - push * .6;`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT; varying vec3 vW;' + GLSL_NOISE)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
          float n1 = vn(vW * .55), n2 = vn(vW * 2.3); vec3 grass = mix(vec3(.055,.34,.235), vec3(.23,.53,.17), smoothstep(.25,.75,n1)); grass = mix(grass, vec3(.47,.66,.2), smoothstep(.62,.9,n1 * .6 + n2 * .4) * .7);
          diffuseColor.rgb = mix(grass * .92, mix(grass * 1.5, vec3(.78,.86,.34), .22 + .3 * n1), vT * vT);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.03,.07,.12);')
    }
    // split by direction so the far side of the planet is never drawn
    const dirs = Array.from({ length: 42 }, (_, i) => { const y = 1 - (2 * i + 1) / 42, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r) })
    const bins: THREE.Matrix4[][] = dirs.map(() => []), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3()
    for (let i = 0, guard = 0; i < total && guard < total * 5; guard++) {
      n.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1); if (n.lengthSq() > 1 || n.lengthSq() < 0.01) continue; n.normalize()
      const sd = siteDist(n); if (sd < 3.1) continue; const rd = roadDist(n); if (rd < 1.0) continue; const h = height(n, sd, rd); if (h < 0.3 || h > 2.5) continue
      if (noise(n.x * 11, n.y * 11, n.z * 11) < -0.35) continue
      stand(n, anyTangent(n, rand() * 6.3), q); const k = 0.75 + rand() * 0.75; s.set(k, k * (0.8 + rand() * 0.5), k)
      let bi = 0, bd = -2; dirs.forEach((d, j) => { const o = d.dot(n); if (o > bd) { bd = o; bi = j } }); bins[bi].push(new THREE.Matrix4().compose(v.copy(n).multiplyScalar(R + h - 0.02), q, s)); i++
    }
    bins.forEach((b) => { if (!b.length) return; const im = new THREE.InstancedMesh(blade, m, b.length); b.forEach((x, i) => im.setMatrixAt(i, x)); im.receiveShadow = true; im.computeBoundingSphere(); im.userData.c = im.boundingSphere!.center.clone().normalize(); this.chunks.push(im); this.add(im) })
  }
  chunks: THREE.InstancedMesh[] = []
  private sown: { im: THREE.InstancedMesh; n: THREE.Vector3[]; m: ArrayLike<number>; c: ArrayLike<number> }[] = []; private seenFrom = new THREE.Vector3()
  /** draw only the plants on this side of the horizon; runs again once the view has moved a little */
  private cull(e: THREE.Vector3, edge: number) {
    if (this.seenFrom.distanceToSquared(e) < 0.0012) return; this.seenFrom.copy(e)
    for (const o of this.sown) { const M = o.im.instanceMatrix, C = o.im.instanceColor!; let k = 0; o.n.forEach((n, i) => { if (n.dot(e) < edge) return; for (let j = 0; j < 16; j++) M.array[k * 16 + j] = o.m[i * 16 + j]; for (let j = 0; j < 3; j++) C.array[k * 3 + j] = o.c[i * 3 + j]; k++ }); o.im.count = k; M.needsUpdate = C.needsUpdate = true }
  }

  private plants() {
    const rand = rng(21), tries = (count: number, ok: (n: THREE.Vector3, h: number, sd: number, rd: number) => boolean, gap: number, r: number) => {
      const out: { n: THREE.Vector3; h: number }[] = []; for (let g = 0; g < count * 40 && out.length < count; g++) {
        const n = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(), sd = siteDist(n), rd = roadDist(n), h = height(n, sd, rd)
        if (!ok(n, h, sd, rd) || out.some((o) => o.n.distanceTo(n) * R < gap) || (r && this.obstacles.some((o) => o.n.distanceTo(n) * R < o.r + r + 0.6))) continue; out.push({ n, h })
      } if (r) out.forEach((o) => this.obstacles.push({ n: o.n, r })); return out }
    const put = (g: THREE.BufferGeometry, m: THREE.Material, at: { n: THREE.Vector3; h: number }[], s0: number, s1: number, sink = 0.05, shadow = true) => {
      const im = new THREE.InstancedMesh(g, m, at.length), q = new THREE.Quaternion(), c = new THREE.Color()
      at.forEach((o, i) => { const s = s0 + rand() * (s1 - s0); stand(o.n, anyTangent(o.n, rand() * 6.3), q); im.setMatrixAt(i, new THREE.Matrix4().compose(o.n.clone().multiplyScalar(R + o.h - sink), q, new THREE.Vector3(s, s * (0.92 + rand() * 0.2), s))); im.setColorAt(i, c.setHSL(0, 0, 0.86 + rand() * 0.14)) })
      im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; this.add(im); this.sown.push({ im, n: at.map((o) => o.n), m: im.instanceMatrix.array.slice(), c: im.instanceColor!.array.slice() }); return im }
    const leaf = paint({ sway: 0.022, rim: 0.4, grain: 0.1, leafy: true }), trunk = '#6d5a78', d = this.hi ? 3 : 2
    const round = (lo: string, hi: string, seed: number) => { const k = new Kit(); k.add(lathe([[0.2, 0], [0.13, 0.35], [0.1, 1.1], [0.12, 1.5], [0, 1.55]], 9), trunk)
      for (const [x, y, z, r] of [[0, 2.15, 0, 0.85], [0.55, 1.8, 0.2, 0.55], [-0.5, 1.85, 0.3, 0.55], [0.05, 1.75, -0.55, 0.58], [0.2, 2.7, -0.1, 0.52]]) k.add(puff(r, d, 0.3, seed + x * 9), lo, [x, y, z], [0, 0, 0], 1, hi); return k.geometry() }
    const tall = (lo: string, hi: string) => { const k = new Kit(); k.add(lathe([[0.16, 0], [0.09, 0.5], [0.08, 0.9], [0, 0.95]], 8), trunk); [[1.15, 0.62], [1.75, 0.5], [2.3, 0.36], [2.72, 0.2]].forEach(([y, r], i) => k.add(puff(r, d, 0.24, i * 3, 1.05), lo, [0, y, 0], [0, i, 0], 1, hi)); return k.geometry() }
    const land = (lo: number, hi: number, road = 2.3) => (_: THREE.Vector3, h: number, sd: number, rd: number) => h > lo && h < hi && sd > 4.9 && rd > road
    const blossom = (n: THREE.Vector3) => noise(n.x * 2.2 + 7, n.y * 2.2, n.z * 2.2)
    const L = land(0.55, 2.4)
    put(round('#d4497a', '#ffb7c6', 1), leaf, tries(20, (n, h, a, b) => L(n, h, a, b) && blossom(n) > 0.05, 2.3, 0.35), 0.8, 1.15)
    put(round('#0f7467', '#63cf8c', 5), leaf, tries(30, (n, h, a, b) => L(n, h, a, b) && blossom(n) < 0.12, 2.2, 0.35), 0.75, 1.2)
    put(round('#e58a1c', '#ffdc72', 9), leaf, tries(12, L, 2.6, 0.35), 0.7, 1.0)
    put(tall('#0b5f66', '#3fb58f'), leaf, tries(46, land(0.9, 3.4, 2), 1.5, 0.28), 0.8, 1.3)
    const stone = new Kit().add(puff(0.5, 2, 0.26, 3, 0.7), '#5f7392', [0, 0.15, 0], [0, 0, 0], 1, '#aebfd4').geometry()
    put(stone, paint({ grain: 0.12 }), tries(44, (_, h, sd, rd) => h > 0.1 && sd > 3.4 && rd > 1.3, 1.2, 0), 0.3, 1.1)
    const bush = new Kit().add(puff(0.42, 2, 0.35, 2, 0.8), '#14806a', [0, 0.25, 0], [0, 0, 0], 1, '#86d979').add(puff(0.3, 2, 0.35, 8, 0.8), '#14806a', [0.36, 0.17, 0.1], [0, 0, 0], 1, '#86d979').geometry()
    put(bush, leaf, tries(60, (_, h, sd, rd) => h > 0.5 && h < 2.6 && sd > 3.5 && rd > 1.35, 1, 0), 0.6, 1.1)
    const flower = (c: string, mid: string) => { const k = new Kit(); k.add(new THREE.CylinderGeometry(0.008, 0.012, 0.3, 4), '#3f9a5a', [0, 0.15, 0]); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.add(new THREE.SphereGeometry(0.06, 5, 3), c, [Math.cos(a) * 0.068, 0.31, Math.sin(a) * 0.068], [0, 0, 0], [1, 0.45, 1]) } return k.add(new THREE.SphereGeometry(0.045, 5, 3), mid, [0, 0.33, 0], [0, 0, 0], [1, 0.7, 1]).geometry() }
    const fm = paint({ sway: 0.12, rim: 0.2 }), F = (seed: number) => (n: THREE.Vector3, h: number, sd: number, rd: number) => h > 0.45 && h < 2.3 && sd > 3.1 && rd > 1.05 && noise(n.x * 6 + seed, n.y * 6, n.z * 6) > 0.22
    const fc = this.hi ? 240 : 110; put(flower('#ffffff', '#ffc933'), fm, tries(fc, F(1), 0.25, 0), 0.8, 1.5, 0, false); put(flower('#ff7f9d', '#fff1b8'), fm, tries(fc, F(5), 0.25, 0), 0.8, 1.4, 0, false); put(flower('#7cc4ff', '#ffffff'), fm, tries(fc, F(9), 0.25, 0), 0.7, 1.3, 0, false)
  }

  private places() {
    const solid = paint(), A = SITES[0].n
    for (const p of PLACES) {
      const n = SITES.find((s) => s.id === p.id)!.n.clone(), g = new THREE.Group(), toward = A.clone().sub(n); stand(n, p.th > 60 ? SITES.find((s) => s.id === ({ better: 'mistake', forty: 'mistake', teach: 'level', exact: 'level', glide: 'shape' } as Record<string, string>)[p.id])!.n.clone().sub(n) : toward, g.quaternion)
      g.position.copy(n).multiplyScalar(R + height(n)); this.add(g)
      const k = new Kit(), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion)
      if (p.open) this.house(g, k, p); else this.site(g, k, p)
      const m = new THREE.Mesh(k.geometry(), solid); m.castShadow = m.receiveShadow = true; g.add(m)
      this.obstacles.push({ n, r: p.open ? 2.35 : 1.75 })
      this.spots.push({ place: p, n, door: n.clone().multiplyScalar(R).addScaledVector(fwd, p.open ? 3.1 : 2.6).normalize(), group: g })
    }
    // landing spot: a ring of stones and a signpost
    const k = new Kit(), h0 = height(A); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.35; k.add(puff(0.2, 2, 0.16, i, 0.7), '#7c93b5', [Math.cos(a) * 2.6, 0.03, Math.sin(a) * 2.6], [0, i, 0], 0.8 + (i % 3) * 0.3, '#e4edf7') }
    k.add(new THREE.CylinderGeometry(0.06, 0.075, 1.9, 8), '#6d5a78', [1.5, 0.95, 1.2]); [['#ff7f6b', 1.65, 0], ['#ffc64a', 1.3, 1.6], ['#3fb58f', 0.95, 3.1]].forEach(([c, y, r]) => k.add(rbox(0.85, 0.24, 0.07, 0.05), c as string, [1.5 + Math.sin(r as number) * 0.28, y as number, 1.2 + Math.cos(r as number) * 0.28], [0, (r as number) - Math.PI / 2, 0]))
    const m = new THREE.Mesh(k.geometry(), solid); m.position.y = R + h0; m.castShadow = m.receiveShadow = true; this.add(m); this.obstacles.push({ n: new THREE.Vector3(1.5, R, 1.2).normalize(), r: 0.15 })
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

  private air() {
    // sky
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { up: this.skyU.up, sun: this.skyU.sun, space: this.skyU.space, t: time }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); }', fragmentShader: /* glsl */ `varying vec3 p; uniform vec3 up, sun; uniform float space, t; ${GLSL_NOISE}
      void main(){ vec3 d = normalize(p); float y = dot(d, up); vec3 c = mix(vec3(1.,.66,.4), vec3(.96,.8,.6), smoothstep(-.45,-.18,y)); c = mix(c, vec3(.3,.7,.84), smoothstep(-.22,.14,y)); c = mix(c, vec3(.06,.33,.72), smoothstep(.08,.7,y));
        float s = dot(d, sun); c += vec3(1.,.75,.42) * pow(max(s,0.), 14.) * .38; c = mix(c, vec3(1.,.97,.86), smoothstep(.9945,.9955,s));
        float wisp = smoothstep(.5,.85, vn(d * vec3(5.,13.,5.) + t * .01) * .65 + vn(d * 21.) * .35) * smoothstep(-.05,.25,y); c = mix(c, vec3(1.), wisp * .38);
        vec3 deep = mix(vec3(0.,.075,.165), vec3(.01,.19,.32), smoothstep(-.9,.9,d.y + d.x * .5)); vec3 cell = floor(d * 90.); float st = nh(cell); vec3 f = fract(d * 90.) - .5; deep += step(.985, st) * smoothstep(.22,.0,length(f)) * (.55 + .45 * sin(t * 2. + st * 900.));
        gl_FragColor = vec4(mix(c, deep, space), 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }` })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.add(this.sky)
    // halo, seen from space
    const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.19, 64, 40), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { s: this.skyU.space }, vertexShader: 'varying vec3 n; varying vec3 v; void main(){ n = normalize(normalMatrix * normal); vec4 m = modelViewMatrix * vec4(position,1.); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 n; varying vec3 v; uniform float s; void main(){ float f = pow(clamp(-dot(n, v), 0., 1.), 2.6) * 3.; gl_FragColor = vec4(vec3(.35,.75,1.) * f * s * .55, 1.); }' })); this.add(halo)
    // clouds
    const k = new Kit(); for (const [x, y, z, r] of [[0, 0, 0, 1], [1.05, -0.16, 0.25, 0.7], [-1.0, -0.14, -0.2, 0.74], [0.3, -0.1, 0.95, 0.68], [-0.35, -0.12, -0.95, 0.66], [0.25, 0.34, -0.1, 0.62], [-0.9, -0.24, 0.75, 0.46], [1.0, -0.24, -0.7, 0.48]]) k.add(puff(r, this.hi ? 3 : 2, 0.14, x * 5, 0.62), '#a9cdea', [x, y, z], [0, 0, 0], 1, '#ffffff')
    const cm = paint({ rim: 0.5, grain: 0 }); cm.emissive = new THREE.Color('#6f9fc4'); cm.emissiveIntensity = 0.45
    const rand = rng(5), N = 17; this.clouds = new THREE.InstancedMesh(k.geometry(), cm, N); this.clouds.frustumCulled = false; this.add(this.clouds)
    for (let i = 0; i < N; i++) { const n = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(); this.cloudData.push({ n, ax: anyTangent(n, rand() * 6.3), h: R + 6.2 + rand() * 2.6, s: 0.65 + rand() * 0.7, v: 0.006 + rand() * 0.01 }) }
  }
  setLanterns(id: string, n: number) { const h = this.houses[id]; h.lanterns.forEach((l, i) => { const m = l.material as THREE.MeshStandardMaterial; m.emissive.set(i < n ? '#ffb02e' : '#000'); m.emissiveIntensity = i < n ? 1.6 : 0; m.color.set(i < n ? '#ffe3a0' : '#dfe9f5') }); h.window.color.set(n ? '#ffd27a' : '#38607f'); h.beam.visible = n >= 4 }
  /** a shout makes every small builder within reach jump and look up */
  shout(n: THREE.Vector3) { for (const w of this.workers) { const d = w.s.getWorldPosition(new THREE.Vector3()).normalize().distanceTo(n) * R; if (d < 9) { w.hop = 1.2; w.s.faceName = 'wow'; w.s.kick(7) } } }
  /** hidden glints: only a magnifier can see them */
  hide(found: number) { const rand = rng(77), g = new THREE.OctahedronGeometry(0.17), m = new THREE.MeshBasicMaterial({ color: '#ffe08a' }); while (this.glints.length < 12) { const n = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(), r = roadDist(n); if (height(n) < 0.25 || siteDist(n) < 4.5 || r < 1.6 || r > 6 || this.glints.some((o) => o.n.distanceTo(n) * R < 7)) continue; const x = new THREE.Mesh(g, m); x.visible = false; this.add(x); this.glints.push({ n, m: x, got: !!(found & (1 << this.glints.length)), k: 0 }) } }
  private tm = new THREE.Matrix4(); private tq = new THREE.Quaternion(); private tv = new THREE.Vector3(); private ts = new THREE.Vector3()
  update(dt: number, eye: THREE.Vector3) {
    const t = time.value, e = this.tv.copy(eye).normalize(), far = eye.length() > R * 2
    this.cull(e, far ? -0.12 : 0.5); this.chunks.forEach((c) => { c.visible = (c.userData.c as THREE.Vector3).dot(e) > (far ? 0.05 : 0.45) })
    this.spots.forEach((s) => { s.group.visible = s.n.dot(e) > (far ? -0.1 : 0.42) })
    this.emblems.forEach((m, i) => { m.rotation.y = Math.sin(t * 0.6 + i) * 0.5; m.scale.y = m.scale.x * (1 + 0.025 * Math.sin(t * 2 + i * 1.7)) })
    for (const w of this.workers) { if (!w.s.parent!.visible || (far && !this.hi)) continue; const h = Math.abs(Math.sin(t * 3.1 + w.ph)); if (w.hop) { w.hop = Math.max(0, w.hop - dt); if (!w.hop) w.s.faceName = 'joy' } w.s.position.y = w.base + h * (w.hop ? 0.5 : 0.16); if (h < 0.12) w.s.kick(-0.5); w.s.update(dt) }
    for (const h of Object.values(this.houses)) { if (!h.keeper.parent!.visible) continue; h.keeper.sand = (t * 0.12) % 1; h.keeper.update(dt); const bm = h.beam.material as THREE.ShaderMaterial; bm.uniforms.a.value += ((h.beam.visible ? 1 : 0) - bm.uniforms.a.value) * dt }
    for (const [i, x] of this.glints.entries()) { x.k += ((this.seek && !x.got && x.n.dot(e) > 0.8 ? 1 : 0) - x.k) * Math.min(1, dt * 5); x.m.visible = x.k > 0.02; if (x.m.visible) { x.m.position.copy(x.n).multiplyScalar(this.ground(x.n) + 0.75 + Math.sin(t * 2.4 + i) * 0.12); x.m.scale.setScalar(x.k * (1 + 0.2 * Math.sin(t * 5 + i))); stand(x.n, anyTangent(x.n, t * 1.5), x.m.quaternion) } }
    this.cloudData.forEach((c, i) => { c.n.applyAxisAngle(c.ax, c.v * dt); stand(c.n, c.ax, this.tq); this.clouds.setMatrixAt(i, this.tm.compose(this.tv.copy(c.n).multiplyScalar(c.h), this.tq, this.ts.setScalar(c.s))) }); this.clouds.instanceMatrix.needsUpdate = true
  }
}
