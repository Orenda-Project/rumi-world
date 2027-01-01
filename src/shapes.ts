// dev only: every form on one sheet
import * as THREE from 'three'
import { FORMS, type FormName } from './sdf.ts'
import { Slime } from './slime.ts'
import { makeEnv } from './env.ts'
const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(1400, 880); r.toneMapping = THREE.NeutralToneMapping; document.body.append(r.domElement)
const s = new THREE.Scene(); s.background = new THREE.Color('#bfe6ee'); s.environment = makeEnv(r)
const d = new THREE.DirectionalLight('#fff3dc', 2.4); d.position.set(-6, 7, 4); s.add(d, new THREE.HemisphereLight('#cfeaff', '#4f9e8a', 0.6))
const c = new THREE.PerspectiveCamera(28, 1400 / 880, 0.1, 100); c.position.set(0, 1.5, 19); c.lookAt(0, 0, 0)
const cols = ['#8fd0ff', '#7fe0c0', '#ffb39a', '#ffd36b', '#ff9fc0', '#9fe070', '#8fd0ff']
Object.keys(FORMS).forEach((n, i) => { const a = new Slime({ color: cols[i % cols.length] }); a.setForm(n as FormName); a.position.set(((i % 5) - 2) * 3, 2.1 - Math.floor(i / 5) * 3, 0); a.rotation.y = (i % 5 - 2) * -0.1 + 0.15; s.add(a); a.update(0.016) })
const m = new Slime({ color: '#8fd0ff' }, true); m.morph('hourglass', 1); for (let i = 0; i < 12; i++) m.update(1 / 24); m.position.set(7, -3.9, 0)
r.render(s, c); document.title = 'ready'
