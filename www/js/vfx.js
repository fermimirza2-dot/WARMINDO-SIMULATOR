// =====================================================================
// vfx.js — v0.41: efek layar & lantai.
//   04 AO lantai        : siluet benda dekat lantai (dilihat dari atas) diblur
//   05 Bayangan arah    : malam pun bulan menjatuhkan bayangan (dulu hanya siang)
//   07 Pantulan datar   : kamera cermin → genangan air & aspal basah
//   10 Bloom            : bagian paling terang (lampu, neon, api) berpendar
//   11 ACES             : tetap di shader (toneMapping renderer)
// Trik hemat: pantulan & bloom memakai salinan kanvas (copyFramebuffer),
// bukan render target HDR, jadi MSAA, ACES, dan program shader tidak berubah.
// Pantulan dirender 1 dari 2 frame & hanya saat lantai basah / kamar / siang mode Tinggi. Hemat: semua mati.
// =====================================================================
import * as THREE from 'three';
import { VFX, U, noiseTexture } from './vfxmat.js';
import { ROOM } from './config.js';

const L_REAL = 29, L_BG = 30;                          // 30 = lapisan benda latar yang disembunyikan (bg.js)
const AO = { x0: -9, x1: 9, z0: -4, z1: 7, w: 288, h: 176 };
const RAW = { toneMapped: false, depthTest: false, depthWrite: false, fog: false };
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const levelOf = (gfx) => (gfx === 'tinggi' ? 2 : gfx === 'sedang' ? 1 : 0);

export class Vfx {
  constructor(game) {
    this.g = game; this.r0 = game.renderer.render; this.cut = 0; this.t = 0; this.scan = 0; this.fr = 0; this.wet = 0;
    game.renderer.info.autoReset = false;
    this.off = !!window.__noVfx;
    this.setGfx(game.gfx);
  }
  get day() { const e = this.g.explore; return !!(e && e.active); }

  setGfx(gfx) {
    const l = this.off ? 0 : levelOf(gfx), changed = l !== VFX.level;
    VFX.level = l; this.cut = 0;
    if (changed) this.g.scene.traverse(o => { for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && m.isMeshLambertMaterial) m.needsUpdate = true; });
    if (!l && this.ready) { this.pud.visible = this.shad.visible = false; if (!this.day) this.g.world.moon.castShadow = false; this.g.renderer.shadowMap.autoUpdate = true; }
  }
  /** HP kewalahan: lepas efek termahal dulu (pantulan → bloom) sebelum menurunkan mutu. */
  degrade() { if (!window.__vfxNow && VFX.level && this.cut < 2) { this.cut++; return true; } return false; }

  build() {
    const g = this.g;
    if (!U.uVN.value) U.uVN.value = noiseTexture();
    // ---- lantai: AO + genangan ----
    this.mat = new THREE.ShaderMaterial({
      ...RAW, depthTest: true, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uN: U.uVN, uT: U.uVTime, uRefl: { value: null }, uM: { value: new THREE.Matrix4() }, uAO: { value: null }, uK: { value: new THREE.Vector4() },
        uRect: { value: new THREE.Vector4(AO.x0, AO.z0, 1 / (AO.x1 - AO.x0), 1 / (AO.z1 - AO.z0)) }, uZ: { value: new THREE.Vector4(-5, 12, 0, 0) }, uRain: { value: 0 }, uTint: { value: 1 } },
      vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      // uK: x basah (0..1), y kekuatan pantulan, z kekuatan AO, w lapisan licin merata
      fragmentShader: `uniform sampler2D uN, uRefl, uAO; uniform mat4 uM; uniform vec4 uK, uRect, uZ; uniform float uT, uRain, uTint; varying vec3 vP;
        void main(){
          vec2 p = vP.xz; float ao = 0.0;
          if (uK.z > 0.0) { vec2 a = (p - uRect.xy) * uRect.zw; if (a.x > 0.0 && a.x < 1.0 && a.y > 0.0 && a.y < 1.0) ao = texture2D(uAO, vec2(a.x, 1.0 - a.y)).r * uK.z; }
          vec3 col = vec3(0.0); float k = 0.0;
          if (uK.y > 0.0) {
            float n = texture2D(uN, p * 0.043 + 0.11).r * 0.72 + texture2D(uN, p * 0.19).r * 0.28;
            float th = mix(0.88, 0.50, uK.x);
            float pud = smoothstep(th, th + 0.045, n);
            float zone = smoothstep(uZ.x, uZ.x + 0.8, p.y) * (1.0 - smoothstep(uZ.y - 0.8, uZ.y, p.y));
            k = max(pud, uK.w * (0.55 + 0.45 * n)) * uK.y * zone;
            if (k > 0.004) {
              vec2 off = (texture2D(uN, p * 0.6 + vec2(uT * 0.05, uT * 0.03)).rg - 0.5) * mix(0.16, 0.05, pud);
              if (uRain > 0.0) {                                   // riak tetes hujan
                vec2 c = p * 1.7, id = floor(c); float h = texture2D(uN, id * 0.137).g, ph = fract(uT * 0.9 + h * 7.0);
                vec2 d = fract(c) - 0.5 - (vec2(h, fract(h * 13.0)) - 0.5) * 0.4; float r = length(d);
                off += d / max(r, 0.02) * sin((r - ph * 0.42) * 46.0) * exp(-abs(r - ph * 0.42) * 22.0) * (1.0 - ph) * 0.10 * uRain;
              }
              vec4 q = uM * vec4(vP.x + off.x, vP.y, vP.z + off.y, 1.0); vec2 uv = q.xy * 0.5 + 0.5;
              float b = mix(0.020, 0.004, pud);
              col = texture2D(uRefl, uv).rgb * 0.4 + texture2D(uRefl, uv + vec2(0.0, b)).rgb * 0.24 + texture2D(uRefl, uv - vec2(0.0, b)).rgb * 0.18
                  + texture2D(uRefl, uv + vec2(b * 0.4, -b * 2.0)).rgb * 0.10 + texture2D(uRefl, uv + vec2(-b * 0.4, b * 2.2)).rgb * 0.08;
            }
          }
          col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))), 0.25) * uTint; col = min(col, vec3(0.42) + col * 0.4);
          float aA = clamp(ao, 0.0, 0.7);
          gl_FragColor = vec4(col * k, 1.0 - (1.0 - aA) * (1.0 - k * 0.72));
        }`,
    });
    const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2);
    const mk = (m, y, o, n) => { const q = new THREE.Mesh(plane, m); q.position.y = y; q.renderOrder = o; q.frustumCulled = false; q.visible = false; q.userData.dynamic = q.userData.vfxOwn = true; q.raycast = () => {}; q.name = n; g.scene.add(q); return q; };
    this.pud = mk(this.mat, 0.012, -990, 'vfxLantai');
    this.shad = mk(new THREE.ShadowMaterial({ color: '#04060e', opacity: 0.42, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 0.010, -991, 'vfxBayangan');
    this.shad.receiveShadow = true;
    // ---- layar penuh (bloom & blur AO) ----
    this.cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.s2 = new THREE.Scene();
    this.fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fsq.frustumCulled = false; this.s2.add(this.fsq);
    this.mBright = new THREE.ShaderMaterial({ ...RAW, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0.75 } }, vertexShader: VS,
      fragmentShader: `uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv;
        vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; float m = max(c.r, max(c.g, c.b)); return c * smoothstep(th, 1.0, m); }
        void main(){ gl_FragColor = vec4((s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * 0.25, 1.0); }` });
    this.mBlur = new THREE.ShaderMaterial({ ...RAW, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: VS,
      fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
        void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0705; gl_FragColor = vec4(c, 1.0); }` });
    this.mAdd = new THREE.ShaderMaterial({ ...RAW, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { a: { value: null }, b: { value: null }, k: { value: 0.5 } }, vertexShader: VS,
      fragmentShader: 'uniform sampler2D a, b; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(min((texture2D(a, vUv).rgb * 0.55 + texture2D(b, vUv).rgb * 0.75) * k, vec3(0.9)), 1.0); }' });
    const rt = (w, h) => { const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); t.texture.generateMipmaps = false; return t; };
    this.rt = [rt(4, 4), rt(4, 4), rt(4, 4), rt(4, 4)];
    this.rtAO = new THREE.WebGLRenderTarget(AO.w, AO.h); this.rtAO2 = rt(AO.w, AO.h); this.mat.uniforms.uAO.value = this.rtAO.texture;
    this.mWhite = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false, side: THREE.DoubleSide });
    this.camAO = new THREE.OrthographicCamera((AO.x0 - AO.x1) / 2, (AO.x1 - AO.x0) / 2, (AO.z1 - AO.z0) / 2, (AO.z0 - AO.z1) / 2, 0.01, 0.75);
    this.camAO.position.set((AO.x0 + AO.x1) / 2, 0.77, (AO.z0 + AO.z1) / 2); this.camAO.rotation.x = -Math.PI / 2; this.camAO.layers.set(L_REAL);
    this.vcam = new THREE.OrthographicCamera(); this.size = new THREE.Vector2(); this.sz = ''; this.vp = new THREE.Vector4();
    this.ready = true;
  }

  resize(w, h) {
    const k = w + 'x' + h; if (k === this.sz) return; this.sz = k;
    for (const t of [this.fb, this.fr2]) if (t) t.dispose();
    const mk = (a, b) => { const t = new THREE.FramebufferTexture(a, b); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
    this.fb = mk(w, h); this.rw = Math.max(8, w >> 1); this.rh = Math.max(8, h >> 1); this.fr2 = mk(this.rw, this.rh);
    this.mat.uniforms.uRefl.value = this.fr2;
    const q = [Math.max(4, w >> 2), Math.max(4, h >> 2)], e = [Math.max(4, w >> 4), Math.max(4, h >> 4)];
    this.rt[0].setSize(...q); this.rt[1].setSize(...q); this.rt[2].setSize(...e); this.rt[3].setSize(...e);
  }

  /** ±1×/detik: tandai benda realtime (bukan latar lukisan) sebagai pelempar bayangan & sumber AO. */
  scanScene() {
    const night = !this.day;
    this.g.scene.traverse(o => {
      if (!o.isMesh || o.userData.bg || o.userData.vfxOwn || o === this.g.backdrop.quad || o === this.g.backdrop.proxy) return;
      const m = o.material; if (!m || Array.isArray(m) || m.transparent || m.isMeshBasicMaterial || m.visible === false) return;
      if (!o.isSkinnedMesh) o.layers.enable(L_REAL);
      if (night) { o.castShadow = !o.userData.noCast; o.receiveShadow = !o.isSkinnedMesh; }
    });
  }

  quad(m, target) { const R = this.g.renderer; this.fsq.material = m; R.setRenderTarget(target); this.r0.call(R, this.s2, this.cam2); }

  /** Kamera cermin: bidang dekat dibuat tepat di permukaan lantai (tanpa clipping plane → tanpa program shader baru). */
  mirror(y) {
    const c = this.g.camera, v = this.vcam, d = this._d || (this._d = new THREE.Vector3()), t = this._t || (this._t = new THREE.Vector3());
    c.updateMatrixWorld(); c.getWorldDirection(d);
    v.position.set(c.position.x, 2 * y - c.position.y, c.position.z); t.copy(v.position).add(d.set(d.x, -d.y, d.z));
    v.up.set(0, 1, 0); v.lookAt(t);
    v.left = c.left; v.right = c.right; v.top = c.top; v.bottom = c.bottom; v.near = c.near; v.far = c.far; v.zoom = c.zoom;
    v.updateProjectionMatrix(); v.updateMatrixWorld();
    // z klip = tinggi di atas lantai (0..14 m) → −1..1
    const e = v.matrixWorld.elements, P = v.projectionMatrix.elements, H = 14, a = 2 / H;
    P[2] = e[1] * a; P[6] = e[5] * a; P[10] = e[9] * a; P[14] = (e[13] - y) * a - 1;
    v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    this.mat.uniforms.uM.value.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse);
    return v;
  }

  update(dt) {
    const g = this.g, w = g.world, lv = VFX.level, day = this.day, room = day && !!g.explore.inRoom;
    this.t += dt; U.uVTime.value = this.t % 1000;
    const rain = day ? 0 : g.weather.rainLevel;
    this.wet += ((day ? 0.12 : rain === 2 ? 1 : rain === 1 ? 0.7 : 0.08) - this.wet) * Math.min(1, dt * (window.__vfxNow ? 1e3 : 0.35));   // basah & kering bertahap
    U.uVWet.value = day ? 0 : this.wet * 0.85;
    U.uVMist.value = day ? 0.25 : 0.35 + rain * 0.2;
    if (g.backdrop) g.backdrop.mist = this.off ? 0 : (0.16 + rain * 0.12);
    if (!lv) return;
    if (!this.ready) this.build();
    const dark = !day && g.night && g.night.blackout > 0;
    if (day) U.uVRim.value.setRGB(0.42, 0.46, 0.5); else U.uVRim.value.copy(w.moon.color).lerp(w.lampLight.color, 0.3).multiplyScalar(dark ? 0.35 : 0.8);
    this.scan -= dt; if (this.scan <= 0) { this.scan = 1; this.scanScene(); this.aoDirty = true; }
    // 05: bayangan bulan di malam hari
    const sm = g.renderer.shadowMap; this.fr++;
    if (!day) { const s = w.moon; if (!s.castShadow) { s.castShadow = true; } s.position.set(-7, 13, 6.5); s.target.position.set(0, 0, 2); }
    sm.autoUpdate = lv === 2; if (lv === 1 && this.fr % 2 === 0) sm.needsUpdate = true;
    this.shad.visible = !day; this.shad.scale.set(30, 1, 17); this.shad.position.set(0, 0.010, 4);
    // 04 + 07: lantai
    const refl = this.cut < 1 && (room || (day ? lv === 2 : this.wet > 0.2)), K = this.mat.uniforms.uK.value, p = this.pud;
    p.visible = true; this.refl = refl;
    if (room) { p.scale.set(ROOM.w, 1, ROOM.d); p.position.set(ROOM.x, 0.002, ROOM.z); K.set(0, 0.32, 0, 0.5); this.mat.uniforms.uZ.value.set(ROOM.z - 99, ROOM.z + 99, 0, 0); }
    else if (day) { p.scale.set(44, 1, 8); p.position.set(g.camera.position.x - 18.0, 0.012, 8.1); K.set(0.46, 0.75, 0, 0); this.mat.uniforms.uZ.value.set(4.1, 12.1, 0, 0); }
    else { p.scale.set(34, 1, 17.4); p.position.set(0, 0.012, 3.5); K.set(this.wet, 0.8, 0.5, Math.max(0, this.wet - 0.3) * 0.5); this.mat.uniforms.uZ.value.set(-5, 12.1, 0, 0); }
    if (!refl) K.y = 0;
    if (day && !room && !refl) p.visible = false;
    this.mat.uniforms.uRain.value = rain * 0.5; this.mat.uniforms.uTint.value = day && !room ? 0.8 : 1;
  }

  bakeAO() {
    const g = this.g, R = g.renderer, s = g.scene, bg = s.background, fog = s.fog; this.aoDirty = false;
    const cc = R.getClearColor(this._cc || (this._cc = new THREE.Color())), ca = R.getClearAlpha(), au = R.shadowMap.autoUpdate, nu = R.shadowMap.needsUpdate;
    s.background = null; s.fog = null; s.overrideMaterial = this.mWhite; R.setClearColor(0x000000, 1); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false;
    R.setRenderTarget(this.rtAO); this.r0.call(R, s, this.camAO);
    s.background = bg; s.fog = fog; s.overrideMaterial = null; R.setClearColor(cc, ca); R.shadowMap.autoUpdate = au; R.shadowMap.needsUpdate = nu;
    const b = this.mBlur.uniforms;
    for (const k of [1.6, 3.2]) {
      b.t.value = this.rtAO.texture; b.d.value.set(k / AO.w, 0); this.quad(this.mBlur, this.rtAO2);
      b.t.value = this.rtAO2.texture; b.d.value.set(0, k / AO.h); this.quad(this.mBlur, this.rtAO);
    }
    R.setRenderTarget(null);
  }

  /** Pengganti renderer.render di loop utama. */
  render() {
    const g = this.g, R = g.renderer, s = g.scene, c = g.camera;
    R.info.reset();
    if (!VFX.level || !this.ready || R.render !== this.r0) {
      if (this.ready) { this.pud.visible = false; }
      R.render(s, c); return;
    }
    R.getDrawingBufferSize(this.size); const W = this.size.x, H = this.size.y; this.resize(W, H);
    if (this.aoDirty && !this.day) this.bakeAO();
    // ---- 07: dunia dari bawah lantai, ½ resolusi, di pojok kanvas lalu disalin ----
    if (this.refl && (this.fr % 2 === 1 || !this.hasRefl)) {
      const v = this.mirror(this.day ? 0.01 : 0.0), hide = this._h || (this._h = []); hide.length = 0;
      for (const o of [g.backdrop && g.backdrop.quad, g.backdrop && g.backdrop.proxy, this.pud, this.shad, g.weather.rain]) if (o && o.visible) { o.visible = false; hide.push(o); }
      v.layers.set(0); if (VFX.level === 2 && g.backdrop && g.backdrop.active && !g.backdrop.kota) v.layers.enable(L_BG);
      const pr = R.getPixelRatio(), au = R.shadowMap.autoUpdate, nu = R.shadowMap.needsUpdate;
      R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false;
      R.getViewport(this.vp); R.setViewport(0, 0, this.rw / pr, this.rh / pr); R.setScissor(0, 0, this.rw / pr, this.rh / pr); R.setScissorTest(true);
      // benda latar 3D lebih terang daripada lukisannya → redupkan cahaya langit di cermin
      const hm = g.world.hemi, mn = g.world.moon, i0 = hm.intensity, i1 = mn.intensity; if (!this.day) { hm.intensity = i0 * 0.2; mn.intensity = i1 * 0.12; }
      R.render(s, v);
      hm.intensity = i0; mn.intensity = i1;
      R.copyFramebufferToTexture(this.fr2);
      R.setScissorTest(false); R.setViewport(this.vp); R.shadowMap.autoUpdate = au; R.shadowMap.needsUpdate = nu;
      for (const o of hide) o.visible = true; this.hasRefl = true;
    }
    R.render(s, c);
    // ---- 10: bloom ----
    if (this.cut < 2) {
      R.copyFramebufferToTexture(this.fb);
      const day = this.day, q = this.rt, b = this.mBlur.uniforms, bu = this.mBright.uniforms;
      bu.t.value = this.fb; bu.px.value.set(1 / W, 1 / H); bu.th.value = day ? 0.93 : 0.74; this.quad(this.mBright, q[0]);
      const blur = (src, tmp, k) => { b.t.value = src.texture; b.d.value.set(k / src.width, 0); this.quad(this.mBlur, tmp); b.t.value = tmp.texture; b.d.value.set(0, k / src.height); this.quad(this.mBlur, src); };
      blur(q[0], q[1], 1.2);
      b.t.value = q[0].texture; b.d.value.set(1.5 / q[0].width, 0); this.quad(this.mBlur, q[2]);
      blur(q[2], q[3], 1.3);
      const a = this.mAdd.uniforms; a.a.value = q[0].texture; a.b.value = q[2].texture; a.k.value = day ? 0.18 : 0.62;
      const ac = R.autoClear; R.autoClear = false; this.quad(this.mAdd, null); R.autoClear = ac;
    }
  }
}
