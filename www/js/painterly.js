// =====================================================================
// painterly.js — v0.26: gaya "dilukis" untuk semua objek 3D (Lambert).
//
// Disuntikkan sekali ke MeshLambertMaterial (onBeforeCompile), tanpa
// draw call tambahan:
//   • Sapuan kuas : tekstur goresan (kanvas) diproyeksikan di ruang dunia,
//                   memberi variasi warna seperti cat tangan.
//   • AO Blender  : material dengan userData.ao memakai warna vertex
//                   sebagai ambient occlusion (dilunakkan), bukan warna.
//   • Tinta tepi  : sisi yang miring terhadap kamera sedikit digelapkan,
//                   memberi kesan garis tepi lembut seperti latar lukisan.
// Matikan untuk uji/banding: window.__noPainterly = 1 (sebelum memuat).
// =====================================================================
import * as THREE from 'three';
import { AO_MIN } from './props3d.js';
import { vfxPatch, vfxKey } from './vfxmat.js';   // v0.41

/** Tekstur goresan kuas (abu-abu sekitar 0.5) — bisa diulang. */
function brushTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = 'rgb(128,128,128)'; x.fillRect(0, 0, S, S);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) {
    const v = Math.round(128 + (rnd() - 0.5) * 120);
    x.strokeStyle = `rgba(${v},${v},${v},${0.18 + rnd() * 0.25})`;
    x.lineWidth = 3 + rnd() * 9; x.lineCap = 'round';
    const cx = rnd() * S, cy = rnd() * S, a = (rnd() - 0.5) * 0.9 + 0.4, L = 14 + rnd() * 40;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {   // salin ke tepi → mulus saat diulang
      x.beginPath(); x.moveTo(cx + ox - Math.cos(a) * L, cy + oy - Math.sin(a) * L);
      x.quadraticCurveTo(cx + ox, cy + oy + (rnd() - 0.5) * 10, cx + ox + Math.cos(a) * L, cy + oy + Math.sin(a) * L); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return t;
}

export const PAINT = { brush: 0.2, ink: 0.32, aoMin: AO_MIN };

export function installPainterly() {
  if (window.__noPainterly) return;
  const U = {
    uBrush: { value: brushTexture() },
    uBrushK: { value: PAINT.brush },
    uInk: { value: PAINT.ink },
    uAoMin: { value: PAINT.aoMin },
  };
  const proto = THREE.MeshLambertMaterial.prototype;
  proto.onBeforeCompile = function (shader) {
    Object.assign(shader.uniforms, U);
    const ao = !!this.userData.ao;
    const tri = this.userData.tri;   // v0.30: tekstur dunia triplanar (Gemini) per material
    if (tri) {
      shader.defines = shader.defines || {}; shader.defines.TRI = '';
      if (tri.mode === 'mix') shader.defines.TRI_MIX = '';
      shader.uniforms.uTri = { value: tri.tex }; shader.uniforms.uTriS = { value: tri.scale };
      shader.uniforms.uTriK = { value: tri.k }; shader.uniforms.uTriN = { value: tri.norm };
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPWorld;\nvarying vec3 vNWorld;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvNWorld = normalize(mat3(modelMatrix) * objectNormal);')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 pw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          pw = instanceMatrix * pw;
        #endif
        #ifdef USE_SKINNING
          pw = vec4(transformed, 1.0);
        #endif
        vPWorld = (modelMatrix * pw).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPWorld;\nvarying vec3 vNWorld;\nuniform sampler2D uBrush;\nuniform float uBrushK, uInk, uAoMin;\n#ifdef TRI\nuniform sampler2D uTri; uniform float uTriS, uTriK; uniform vec3 uTriN;\n#endif')
      .replace('#include <color_fragment>', ao
        ? `#ifdef USE_COLOR
             diffuseColor.rgb *= uAoMin + (1.0 - uAoMin) * pow(max(vColor.rgb, vec3(0.0)), vec3(0.6));
           #endif`
        : '#include <color_fragment>')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float b1 = texture2D(uBrush, vPWorld.xz * 0.34 + vPWorld.y * vec2(0.21, 0.13)).r;
          float b2 = texture2D(uBrush, vPWorld.xy * 0.47 + vPWorld.z * vec2(0.17, 0.11)).r;
          diffuseColor.rgb *= 1.0 + (mix(b1, b2, 0.5) - 0.5) * uBrushK * 2.0;
        }
        #ifdef TRI
        {
          vec3 bw = pow(abs(normalize(vNWorld)), vec3(4.0)); bw /= (bw.x + bw.y + bw.z + 1e-4);
          vec3 tx = texture2D(uTri, vPWorld.zy * uTriS).rgb * bw.x
                  + texture2D(uTri, vPWorld.xz * uTriS).rgb * bw.y
                  + texture2D(uTri, vPWorld.xy * uTriS).rgb * bw.z;
          #ifdef TRI_MIX
            diffuseColor.rgb = mix(diffuseColor.rgb, tx, uTriK);
          #else
            diffuseColor.rgb *= mix(vec3(1.0), tx * uTriN, uTriK);
          #endif
        }
        #endif`)
      .replace('#include <opaque_fragment>', `{
          vec3 vdir = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
          float nd = abs(dot(normalize(normal), vdir));
          outgoingLight *= mix(1.0 - uInk, 1.0, smoothstep(0.06, 0.42, nd));
        }
        #include <opaque_fragment>`);
    vfxPatch(shader, this);   // v0.41: noise, bump, kilap, AO, SSS, rim, kabut
  };
  proto.customProgramCacheKey = function () {
    const t = this.userData.tri;
    return 'paint' + (this.userData.ao ? '-ao' : '') + (t ? (t.mode === 'mix' ? '-trimix' : '-tri') : '') + vfxKey();
  };
}
