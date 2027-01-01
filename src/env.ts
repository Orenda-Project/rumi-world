import * as THREE from 'three'
/** small painted sky used for reflections on the slime */
export function makeEnv(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 24)
  s.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 p; void main(){ vec3 c = mix(vec3(.25,.5,.42), vec3(1.,.9,.76), smoothstep(-.25,.05,p.y)); c = mix(c, vec3(.34,.66,.95), smoothstep(.05,.75,p.y));
      float w = smoothstep(.2,.17,abs(p.x+.35)) * smoothstep(.2,.24,p.y) * smoothstep(.8,.76,p.y) * step(0.,p.z); c += w * 3.2; c += 9. * smoothstep(.975,.99,dot(p,normalize(vec3(-.5,.7,.4)))); gl_FragColor = vec4(c,1.); }` })))
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.02).texture; p.dispose(); return t
}
