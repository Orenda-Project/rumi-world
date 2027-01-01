import * as THREE from 'three'
import { time } from './slime.ts'
import { GLSL_NOISE } from './noise.ts'
/** Matte painted surface. Shadows turn blue instead of grey, edges catch the sky. `sway` bends by local height. */
export function paint(o: { sway?: number; rim?: number; grain?: number; double?: boolean; leafy?: boolean } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.25, side: o.double ? THREE.DoubleSide : THREE.FrontSide })
  const sway = o.sway ?? 0, rim = o.rim ?? 0.35, grain = o.grain ?? 0.06
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vP;').replace('#include <begin_vertex>', `vec3 transformed = position; vP = position * 3.0;
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3].x * .6 + instanceMatrix[3].z * .5; vP += instanceMatrix[3].xyz;
      #else
      float ph = 0.0;
      #endif
      float sw = ${sway.toFixed(3)} * max(position.y, 0.0); transformed.x += sin(uTime * 1.4 + ph) * sw; transformed.z += cos(uTime * 1.1 + ph * 1.3) * sw * .7;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;' + GLSL_NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb *= 1.0 + ${grain.toFixed(3)} * (vn(vP * 2.0) * 2.0 - 1.0 + .5 * (vn(vP * 7.0) * 2.0 - 1.0));`)
      .replace('#include <normal_fragment_maps>', o.leafy ? `{ vec3 q = vP * 2.6; float e = .09; float c0 = vn(q) + .6 * vn(q * 2.3); vec3 gr = vec3(vn(q + vec3(e,0.,0.)) + .6 * vn((q + vec3(e,0.,0.)) * 2.3), vn(q + vec3(0.,e,0.)) + .6 * vn((q + vec3(0.,e,0.)) * 2.3), vn(q + vec3(0.,0.,e)) + .6 * vn((q + vec3(0.,0.,e)) * 2.3)) - c0;
        normal = normalize(normal - (viewMatrix * vec4(gr / e, 0.)).xyz * .24); diffuseColor.rgb *= .78 + .42 * smoothstep(.45, 1.1, c0); float vd = length(vViewPosition); if (vd < 3.4 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5) > smoothstep(1.6, 3.4, vd)) discard; }` : '#include <normal_fragment_maps>')
      .replace('#include <emissivemap_fragment>', `float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); totalEmissiveRadiance += (diffuseColor.rgb * .6 + vec3(.25,.3,.35)) * fr * ${rim.toFixed(3)}; totalEmissiveRadiance += diffuseColor.rgb * vec3(.02,.06,.14);`)
  }
  m.customProgramCacheKey = () => `paint${sway}|${rim}|${grain}|${o.leafy}`
  return m
}
