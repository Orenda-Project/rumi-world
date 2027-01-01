import * as THREE from 'three'
/** a small pool of droplets for splashes, sparks and morph spray */
export class Goo extends THREE.InstancedMesh {
  private p: { x: THREE.Vector3; v: THREE.Vector3; t: number; d: number; s: number; g: number }[] = []; private i = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new THREE.Vector3()
  up = new THREE.Vector3(0, 1, 0)
  constructor(n = 90) {
    super(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 0.25, emissive: '#ffffff', emissiveIntensity: 0.12 }), n); this.frustumCulled = false
    for (let i = 0; i < n; i++) { this.p.push({ x: new THREE.Vector3(), v: new THREE.Vector3(), t: 1, d: 1, s: 0, g: 9 }); this.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.setColorAt(i, new THREE.Color('#fff')) }
  }
  burst(at: THREE.Vector3, color: THREE.ColorRepresentation, n: number, speed = 2.6, size = 0.08, g = 9) {
    const c = new THREE.Color(color); for (let k = 0; k < n; k++) { const o = this.p[this.i]; o.x.copy(at); o.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.6)).addScaledVector(this.up, speed * 0.75); o.t = 0; o.d = 0.5 + Math.random() * 0.5; o.s = size * (0.5 + Math.random() * 0.8); o.g = g; this.setColorAt(this.i, c); this.i = (this.i + 1) % this.p.length } this.instanceColor!.needsUpdate = true
  }
  tick(dt: number) { this.p.forEach((o, i) => { if (o.t >= 1) { if (o.s) { o.s = 0; this.setMatrixAt(i, this.m.makeScale(0, 0, 0)) } return } o.t += dt / o.d; o.v.addScaledVector(this.up, -o.g * dt); o.x.addScaledVector(o.v, dt); this.setMatrixAt(i, this.m.compose(o.x, this.q, this.s.setScalar(o.s * Math.max(0, 1 - o.t * o.t)))) }); this.instanceMatrix.needsUpdate = true }
}
