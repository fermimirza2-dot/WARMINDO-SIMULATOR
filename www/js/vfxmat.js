// =====================================================================
// vfxmat.js — v0.41: bahan benda 3D. Disuntikkan ke MeshLambertMaterial
// setelah painterly.js, tanpa draw call & tanpa berkas tekstur tambahan:
//   01 Noise prosedural : satu tekstur fBm 256² dibuat saat boot (noda, kusam)
//   02 Bump             : tinggi permukaan (noise + luminans tekstur) → normal
//   03 Roughness        : kilap Blinn-Phong per jenis bahan, dipecah noise,
//                         makin licin saat hujan
//   04 Ambient occlusion: gelap lembut dekat lantai (di atas AO Blender)
//   06 Subsurface       : kulit, daun, terpal, makanan: cahaya "tembus" halus
//   08 Fresnel rim      : tepi atas benda terkena cahaya langit / lampu
//   09 Kabut jarak      : + kabut rendah & gumpalan noise
// Mode Hemat (level 0): shader lama persis, tidak ada biaya baru.
// Matikan untuk banding: window.__noVfx = 1 (sebelum memuat).
// =====================================================================
import * as THREE from 'three';

export const VFX = { level: 0 };                        // 0 Hemat · 1 Sedang · 2 Tinggi
export const U = {                                      // seragam bersama (diubah vfx.js tiap frame)
  uVN: { value: null }, uVTime: { value: 0 }, uVWet: { value: 0 },
  uVRim: { value: new THREE.Color(0.2, 0.25, 0.4) }, uVMist: { value: 0 },
};

/** Tekstur noise yang mulus saat diulang. R = fBm, G = butiran halus, B = goresan (ridged). */
export function noiseTexture(S = 256) {
  const lat = new Float32Array(S * S); let seed = 1234567;
  for (let i = 0; i < lat.length; i++) { seed = (seed * 16807) % 2147483647; lat[i] = seed / 2147483647; }
  const val = (x, y, p, o) => {                         // value noise periodik p sel
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const h = (a, b) => lat[(((b % p) + p) % p) * S + (((a % p) + p) % p) + o * 131 & (S * S - 1)];
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
  };
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let f = 0, r = 0, a = 0.5, s = 0;
    for (let o = 0, p = 4; o < 5; o++, p *= 2) { const n = val(x / S * p, y / S * p, p, o); f += n * a; r += (1 - Math.abs(n * 2 - 1)) * a; s += a; a *= 0.5; }
    const i = (y * S + x) * 4;
    d[i] = Math.max(0, Math.min(255, ((f / s - 0.5) * 1.7 + 0.5) * 255)); d[i + 1] = val(x / S * 64, y / S * 64, 64, 9) * 255; d[i + 2] = r / s * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// kelas bahan: [kilap, kasar, bump, tembus cahaya], [logam, rim, kusam]
const C = {
  metal:  [[0.9, 0.34, 0.15, 0], [0.85, 0.5, 0.35]],
  gloss:  [[0.5, 0.30, 0.0, 0.0], [0, 0.6, 0.12]],
  car:    [[0.75, 0.24, 0.0, 0], [0.1, 0.55, 0]],
  cart:   [[0.35, 0.42, 0.0, 0], [0.1, 0.45, 0]],
  char:   [[0.05, 0.5, 0.0, 0.75], [0, 1.0, 0]],
  wood:   [[0.10, 0.5, 0.8, 0], [0, 0.35, 0.35]],
  stone:  [[0.012, 0.8, 0.8, 0], [0, 0.25, 0.30]],
  ground: [[0.008, 0.7, 0.45, 0], [0, 0, 0.22]],
  tile:   [[0.06, 0.4, 0.0, 0], [0, 0, 0.05]],
  cloth:  [[0.012, 0.8, 0.3, 0.5], [0, 0.5, 0.12]],
  leaf:   [[0.03, 0.5, 0.3, 0.7], [0, 0.4, 0.3]],
  food:   [[0.35, 0.36, 0.15, 0.7], [0, 0.5, 0.1]],
  def:    [[0.02, 0.6, 0.25, 0], [0, 0.35, 0.14]],
};
const RX = [
  [/^(Steel|Metal|Zinc|Pole|LampPole|LampHead|FanPole|Handle|Trafo|Goal|Rail|Gold|Lid|Thermos|Pot|Shutter|ShutterDark|Gate|AC|Toren|Kentongan)$/, 'metal'],
  [/^(Stool|Crate|Red|Blue|Galon|Dispenser|Body|BodyDark|Trim|Gas|Bottle|Glass|Ice|Kecap|Chili|Can|Bin|Dish|Seat|FanWhite|FanBlue|TVBody|Laptop|Basket|Cabinet|Insulator|Yellow|Orange|White|Black)$/, 'gloss'],
  [/^(CarBody|Moto|Bike|BecakPaint)$/, 'car'],
  [/^(Wood|WoodDark|DoorWood|Door|Bench|Lemari|LemariDark|Bamboo|Trunk|Frame)$/, 'wood'],
  [/^(Wall|WallDark|HouseWall|HouseWall2|RoofTile|Concrete|Gapura|PoleCon|Shelter|c:.*)$/, 'stone'],
  [/^(Tarp|TarpStripe|Towel2?|Clothes\d|Canopy|Curtain|Awning|Banner|Flag.*|Sack)$/, 'cloth'],
  [/^(Leaf\d?|Veg2?|Plant|Flower|Banana)$/, 'leaf'],
  [/^(Egg|Tomato|Carrot|Meat|Noodle|Bread|Kerupuk|Cream|Bakso|Chicken)$/, 'food'],
  [/^(Asphalt|Paving)$/, 'ground'], [/^Keramik$/, 'tile'],
];
export function classOf(m) {
  if (m.userData.vfx) return m.userData.vfx;
  if (m.name) for (const [r, c] of RX) if (r.test(m.name)) return c;
  return 'def';
}

export const vfxKey = () => (window.__noVfx || !VFX.level ? '' : '-v' + VFX.level);

export function vfxPatch(shader, m) {
  if (window.__noVfx || !VFX.level) return;
  if (!U.uVN.value) U.uVN.value = noiseTexture();
  const c = C[classOf(m)] || C.def;
  Object.assign(shader.uniforms, U);
  shader.uniforms.uVA = { value: new THREE.Vector4(...c[0]) };
  shader.uniforms.uVB = { value: new THREE.Vector3(...c[1]) };
  const hi = VFX.level >= 2;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform sampler2D uVN; uniform float uVTime, uVWet, uVMist; uniform vec3 uVRim, uVB; uniform vec4 uVA;
      float vRough, vSpec; vec3 vSss, vF0;`)
    .replace('#include <lights_lambert_pars_fragment>', `
      varying vec3 vViewPosition;
      struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
      void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
        float d = dot( geometryNormal, directLight.direction ), dotNL = saturate( d );
        reflectedLight.directDiffuse += dotNL * directLight.color * BRDF_Lambert( material.diffuseColor );
        // 06: cahaya membelok melewati batas gelap + tembus dari belakang
        float wrap = saturate( ( d + 0.5 ) / 1.5 ), back = pow( saturate( dot( geometryViewDir, -normalize( directLight.direction + geometryNormal * 0.35 ) ) ), 3.0 );
        reflectedLight.directDiffuse += ( max( wrap * wrap - dotNL, 0.0 ) * 0.9 + back * 0.5 ) * vSss * directLight.color * RECIPROCAL_PI;
        // 03: kilap sesuai kekasaran
        vec3 h = normalize( directLight.direction + geometryViewDir );
        float a = max( vRough * vRough, 0.02 ), n = 2.0 / ( a * a ) - 2.0;
        float D = ( n + 8.0 ) * 0.125 * pow( saturate( dot( geometryNormal, h ) ), n );
        reflectedLight.directSpecular += min( D * vSpec * dotNL, 1.1 ) * vF0 * directLight.color * RECIPROCAL_PI;
      }
      void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
        reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
      }
      #define RE_Direct RE_Direct_Lambert
      #define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec3 nw = normalize( vNWorld ), p = vPWorld;
        vec2 q = abs( nw.y ) > 0.6 ? p.xz : abs( nw.x ) > abs( nw.z ) ? p.zy : p.xy;
        vec3 n1 = texture2D( uVN, q * 0.21 ).rgb;
        ${hi ? 'vec3 n2 = texture2D( uVN, q * 0.83 + 0.37 ).rgb;' : 'vec3 n2 = n1.gbr;'}
        // 01: noda & kusam alami
        diffuseColor.rgb *= 1.0 + ( n1.r * 0.65 + n2.r * 0.35 - 0.5 ) * uVB.z;
        // 02: bump (Mikkelsen, dari turunan layar)
        if ( uVA.z > 0.0 ) {
          float hgt = ( n1.r * 0.030 + n2.r * 0.016 ) * uVA.z;
          #if defined( TRI ) || defined( USE_MAP )
            hgt += dot( diffuseColor.rgb, vec3( 0.3, 0.5, 0.2 ) ) * 0.030 * uVA.z;
          #endif
          vec3 sp = -vViewPosition, sx = dFdx( sp ), sy = dFdy( sp );
          vec3 R1 = cross( sy, normal ), R2 = cross( normal, sx );
          float det = dot( sx, R1 ) * faceDirection;
          vec3 g = sign( det ) * ( dFdx( hgt ) * R1 + dFdy( hgt ) * R2 );
          float lim = abs( det ) * 0.55 / max( length( g ), 1e-9 );
          normal = normalize( abs( det ) * normal - g * min( 1.0, lim ) );
        }
        float up = saturate( nw.y );
        vRough = clamp( uVA.y + ( n2.r - 0.5 ) * 0.30, 0.16, 1.0 );
        vRough = mix( vRough, vRough * 0.45, uVWet * ( 0.4 + 0.6 * up ) );
        vSpec = uVA.x + uVWet * up * 0.07;
        vF0 = mix( vec3( 1.0 ), diffuseColor.rgb * 1.6, uVB.x );
        // 06: hanya warna kulit pada tokoh (kelas char: rim = 1), bahan lain seluruhnya
        float skin = uVB.y > 0.99 ? smoothstep( 0.05, 0.2, diffuseColor.r - diffuseColor.b ) * step( diffuseColor.b, diffuseColor.g ) * smoothstep( 0.12, 0.3, diffuseColor.r ) : 1.0;
        vSss = diffuseColor.rgb * mix( vec3( 1.0 ), vec3( 1.25, 0.62, 0.42 ), uVB.y > 0.99 ? 1.0 : 0.25 ) * uVA.w * skin;
        diffuseColor.rgb *= 1.0 - uVWet * up * 0.16;
      }`)
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      {
        // 04: AO kontak lantai (permukaan tegak & bawah)
        float ny = normalize( vNWorld ).y, g = 1.0 - smoothstep( 0.0, 0.6, max( vPWorld.y, 0.0 ) );
        float ao = 1.0 - g * 0.38 * ( 1.0 - smoothstep( 0.5, 0.95, ny ) ) - 0.16 * saturate( -ny );
        reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix( 1.0, ao, 0.45 );
        reflectedLight.directDiffuse += reflectedLight.directSpecular;
      }`)
    .replace('#include <opaque_fragment>', `{
        // 08: rim — terkuat di sisi atas, dari arah langit
        vec3 vd = isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( vViewPosition );
        float f = pow( 1.0 - saturate( dot( normalize( normal ), vd ) ), 2.6 ), ny = normalize( vNWorld ).y;
        outgoingLight += uVRim * f * uVB.y * smoothstep( -0.35, 0.7, ny ) * ( 0.35 + diffuseColor.rgb );
      }
      #include <opaque_fragment>`)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
        // 09: jarak + kabut rendah bergumpal
        float ff = smoothstep( fogNear, fogFar, vFogDepth );
        float cl = texture2D( uVN, vPWorld.xz * 0.035 + vec2( uVTime * 0.008, 0.0 ) ).r;
        float low = uVMist * exp( -max( vPWorld.y, 0.0 ) * 0.7 ) * smoothstep( 27.0, 40.0, vFogDepth ) * cl;
        gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, clamp( ff + low, 0.0, 1.0 ) );
      #endif`);
}
