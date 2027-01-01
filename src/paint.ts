import * as THREE from 'three'
import { time } from './slime.ts'
import { GLSL_NOISE } from './noise.ts'
import { air } from './sky.ts'
/** Matte painted surface. Shadows turn blue instead of grey, edges catch the sky. `sway` bends by local height.
 *  Outdoors: `snow` 1 takes snow in winter, 2 has it all year; `turn` leaves change with the seasons; `bud` flowers are gone in winter; `lit` glows at night; `near` fades right in front of the camera. */
export function paint(o: { sway?: number; rim?: number; grain?: number; double?: boolean; leafy?: boolean; snow?: number; turn?: boolean; bud?: boolean; lit?: number; near?: boolean } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.25, side: o.double ? THREE.DoubleSide : THREE.FrontSide })
  const sway = o.sway ?? 0, rim = o.rim ?? 0.35, grain = o.grain ?? 0.06
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time; s.uniforms.uS = air.uS; s.uniforms.uNight = air.uNight
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec4 uS; varying vec3 vP; varying vec3 vUp; varying vec3 vLo; varying vec3 vHi;').replace('#include <begin_vertex>', `vec3 transformed = position; vP = position * 3.0;
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3].x * .6 + instanceMatrix[3].z * .5; vP += instanceMatrix[3].xyz;
      #else
      float ph = 0.0;
      #endif
      float sw = ${sway.toFixed(3)} * max(position.y, 0.0); transformed.x += sin(uTime * 1.4 + ph) * sw; transformed.z += cos(uTime * 1.1 + ph * 1.3) * sw * .7;
      ${o.bud ? 'transformed *= 1.0 - .97 * uS.w - .45 * uS.z;' : ''}
      #ifdef USE_INSTANCING
      vUp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
      vUp = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif
      ${o.turn ? `float tr = fract(sin(dot(floor(instanceMatrix[3].xyz * 4.0), vec3(12.99, 78.23, 37.7))) * 4375.85);
      vec3 spA = tr < .5 ? vec3(.66,.07,.2) : vec3(.03,.34,.13), spB = tr < .5 ? vec3(1.,.5,.64) : vec3(.45,.84,.22), suA = vec3(.006,.17,.14), suB = tr > .82 ? vec3(.6,.72,.12) : vec3(.12,.62,.27);
      vec3 auA = tr < .34 ? vec3(.62,.05,.03) : tr < .7 ? vec3(.8,.19,.01) : vec3(.74,.34,.01), auB = tr < .34 ? vec3(1.,.27,.12) : tr < .7 ? vec3(1.,.54,.08) : vec3(1.,.78,.2), wiA = vec3(.12,.3,.4), wiB = vec3(.62,.8,.88);
      vLo = spA * uS.x + suA * uS.y + auA * uS.z + wiA * uS.w; vHi = spB * uS.x + suB * uS.y + auB * uS.z + wiB * uS.w;` : ''}`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vUp; varying vec3 vLo; varying vec3 vHi; uniform vec4 uS; uniform float uNight;' + GLSL_NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>\n ${o.turn ? 'if (vColor.g > vColor.r * 1.02 || vColor.b < .12) diffuseColor.rgb = mix(vLo, vHi, smoothstep(.1, .62, vColor.g));' : ''}
 diffuseColor.rgb *= 1.0 + ${grain.toFixed(3)} * (vn(vP * 2.0) * 2.0 - 1.0 + .5 * (vn(vP * 7.0) * 2.0 - 1.0));`)
      .replace('#include <normal_fragment_maps>', o.leafy ? `{ vec3 q = vP * 2.6; float e = .09; float c0 = vn(q) + .6 * vn(q * 2.3); vec3 gr = vec3(vn(q + vec3(e,0.,0.)) + .6 * vn((q + vec3(e,0.,0.)) * 2.3), vn(q + vec3(0.,e,0.)) + .6 * vn((q + vec3(0.,e,0.)) * 2.3), vn(q + vec3(0.,0.,e)) + .6 * vn((q + vec3(0.,0.,e)) * 2.3)) - c0;
        normal = normalize(normal - (viewMatrix * vec4(gr / e, 0.)).xyz * .24); diffuseColor.rgb *= .78 + .42 * smoothstep(.45, 1.1, c0);  }` : '#include <normal_fragment_maps>')
      .replace('#include <clipping_planes_fragment>', o.leafy || o.near ? `#include <clipping_planes_fragment>\n { float vd = length(vViewPosition), n0 = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); if (vd < 5. && n0 > smoothstep(1.8, 5., vd)) discard; }` : '#include <clipping_planes_fragment>')
      .replace('#include <emissivemap_fragment>', `${o.snow ? `{ float tp = dot(inverseTransformDirection(normal, viewMatrix), normalize(vUp)); float sn = smoothstep(.3, .62, tp + (vn(vP * 1.4) - .5) * .3) * ${o.snow > 1 ? '1.0' : 'smoothstep(.15, .9, uS.w)'}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.93,1.), sn); totalEmissiveRadiance += sn * vec3(.03,.06,.1); }` : ''} ${o.lit ? `totalEmissiveRadiance += vColor.rgb * uNight * ${o.lit.toFixed(2)};` : ''} float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); totalEmissiveRadiance += (diffuseColor.rgb * .6 + vec3(.25,.3,.35)) * fr * ${rim.toFixed(3)}; totalEmissiveRadiance += diffuseColor.rgb * vec3(.02,.06,.14);`)
  }
  m.customProgramCacheKey = () => `paint${sway}|${rim}|${grain}|${o.leafy}|${o.snow}|${o.turn}|${o.bud}|${o.lit}|${o.near}`
  return m
}
