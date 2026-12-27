// =====================================================================
// characters3d.js — Karakter chibi 3D (model Blender: assets/karakter.glb)
//
// Satu model dasar + rig + 9 animasi (idle, walk, sit, eat, cook, angry,
// happy, play, wave) + aksesori (rambut, hijab, helm, kacamata, dll).
// Tiap karakter = klon SkeletonUtils yang berbagi geometri; warnanya
// diatur lewat "palet" 16×1 piksel per karakter, sehingga seluruh tubuh
// + aksesori cukup memakai SATU material (hemat draw call di HP).
//
// API sama dengan CharacterSprite lama (group, sprite, anim, reset,
// setAnim, setMood, setEmote, update, dispose) → logika game tidak berubah.
// =====================================================================
import * as THREE from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from './vendor/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from './vendor/addons/utils/BufferGeometryUtils.js';
import { emoteTexture } from './textures.js';

const WORLD_H = 1.75;          // tinggi acuan (sama dengan sprite lama)
const MODEL_SCALE = 1.08;
const CULL_SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.4);   // dalam ruang lokal mesh (sebelum skala akar)      // v0.17: model manusia ±1,70 m → ±1,75 unit dunia
// slot palet = urutan material di Blender
const SLOTS = ['Skin', 'Shirt', 'Pants', 'Hair', 'Shoe', 'Eye', 'White', 'Cheek', 'Mouth', 'Acc', 'Dark', 'Metal', 'Glass', 'Wood', 'Glow', 'Paper'];
const SLOT = Object.fromEntries(SLOTS.map((n, i) => [n, i]));
const FIXED = { Shoe: '#26262b', Eye: '#141414', White: '#ffffff', Cheek: '#ff8a80', Mouth: '#5a1f1f', Dark: '#2b2b2b', Metal: '#b0bec5', Glass: '#9fd3e6', Wood: '#8d5a2b', Glow: '#e7b6ff', Paper: '#f5f0e1' };
const HAIRS = ['hair_hero', 'hair_short', 'hair_spiky', 'hair_long', 'cap', 'peci', 'hijab', 'beret', 'helmet', 'hood'];
const HAIR_NODE = { hero: 'hair_hero', short: 'hair_short', spiky: 'hair_spiky', long: 'hair_long', cap: 'cap', peci: 'peci', hijab: 'hijab', beret: 'beret', helmet: 'helmet', hood: 'hood' };
const EXTRAS = ['glasses', 'glow_eyes', 'mustache', 'backpack', 'towel', 'apron', 'camera', 'phone', 'notebook', 'laptop', 'guitar', 'bandana'];
const MOUTHS = ['mouth_happy', 'mouth_neutral', 'mouth_angry', 'brows_angry'];
const ACC_COLORS = { cap: ['#e53935', '#1e88e5', '#212121', '#fdd835', '#8e24aa'], beret: ['#7b1f2a'], helmet: ['#7b3fb5'], hijab: null, bandana: ['#c62828'] };
const ANIMS = ['idle', 'walk', 'sit', 'eat', 'cook', 'angry', 'happy', 'play', 'wave', 'carry', 'ride', 'talk', 'look', 'run'];   // v0.20.2: +lari   // v0.17.1: +4 klip

let TEMPLATE = null;   // Object3D siap klon
let CLIPS = {};        // nama → AnimationClip

/** Muat model sekali saat boot. @returns true jika berhasil */
export async function loadCharacterModel(url) {
  const gltf = typeof url === 'string' ? await new GLTFLoader().loadAsync(url) : await new GLTFLoader().parseAsync(url.data, '');   // v0.19.1: GLB dari memori
  const root = gltf.scene;
  // kumpulkan mesh dulu (jangan ubah pohon saat traverse)
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  // ----- ubah semua material jadi UV palet -----
  for (const m of meshes) {
    const slot = SLOT[m.material.name] ?? SLOT.Acc;
    const g = m.geometry;
    const n = g.attributes.position.count;
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[i * 2] = (slot + 0.5) / SLOTS.length; uv[i * 2 + 1] = 0.5; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k);
  }
  // ----- gabungkan primitif per objek Blender -----
  // glTF: objek multi-material = Group berisi beberapa mesh → digabung jadi 1 mesh
  const groups = new Set();
  for (const m of meshes) {
    const p = m.parent;
    if (p && !p.isBone && p.children.length > 1 && p.children.every(c => c.isMesh)) groups.add(p);
  }
  for (const node of groups) {
    const list = node.children.slice();
    const geo = mergeGeometries(list.map(m => m.geometry), false);
    const first = list[0];
    const merged = first.isSkinnedMesh ? new THREE.SkinnedMesh(geo) : new THREE.Mesh(geo);
    merged.name = node.name + '_mesh';
    if (first.isSkinnedMesh) merged.bind(first.skeleton, first.bindMatrix);
    for (const m of list) node.remove(m);
    node.add(merged);
  }
  root.scale.setScalar(MODEL_SCALE);
  TEMPLATE = root;
  CLIPS = Object.fromEntries(gltf.animations.map(c => [c.name, c]));
  return true;
}

export const modelReady = () => !!TEMPLATE;

// ===== v0.31: tokoh HD (Tencent → Blender: kerangka & nama tulang sama dengan karakter.glb) =====
const HD = {};            // nama → Object3D siap klon
const HD_MAT = {};        // nama → material bersama (tekstur 1024)
const HD_WAIT = new Set(); // CharacterModel yang menunggu model HD termuat
export const hdReady = (n) => !!HD[n];
export async function loadHDCharacter(name, url) {
  const gltf = typeof url === 'string' ? await new GLTFLoader().loadAsync(url) : await new GLTFLoader().parseAsync(url.data, '');
  const root = gltf.scene;
  let map = null;
  root.traverse(o => { if (o.isMesh && o.material && o.material.map) map = o.material.map; });
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
  HD_MAT[name] = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.16 }); HD_MAT[name].userData.vfx = 'char';
  root.traverse(o => { if (o.isMesh) o.material = HD_MAT[name]; });
  root.scale.setScalar(MODEL_SCALE);
  HD[name] = root;
  for (const c of [...HD_WAIT]) if (c.look && c.look.hd === name) { HD_WAIT.delete(c); c.rebuildModel(); }
  return true;
}

function hex(c) { const v = new THREE.Color(c); v.convertSRGBToLinear(); return v; }

let tmpV = new THREE.Vector3();

export class CharacterModel {
  constructor(look, shadowTex) {
    this.look = look;
    this.anim = 'idle';
    this.mood = 'neutral';
    this.t = Math.random() * 10;
    this.group = new THREE.Group();

    // ----- model (klon berbagi geometri); v0.31: bisa model HD -----
    this.pal = new Uint8Array(SLOTS.length * 4);
    this.palTex = new THREE.DataTexture(this.pal, SLOTS.length, 1);
    this.palTex.colorSpace = THREE.SRGBColorSpace;
    this.palTex.magFilter = this.palTex.minFilter = THREE.NearestFilter;
    this.mat = new THREE.MeshLambertMaterial({ map: this.palTex, emissiveMap: this.palTex, emissive: 0xffffff, emissiveIntensity: 0.28 }); this.mat.userData.vfx = 'char';
    this.buildModel();

    // ----- kotak sentuh tak terlihat (dipakai raycast "tap pelanggan") -----
    this.sprite = new THREE.Mesh(HIT_GEO, HIT_MAT);
    this.sprite.position.y = WORLD_H / 2;
    this.sprite.userData.character = this;
    this.group.add(this.sprite);

    // ----- bayangan blob -----
    const sh = new THREE.Mesh(SHADOW_GEO, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02;
    this.group.add(sh);
    this.shadow = sh;

    // ----- ikon emosi -----
    this.emote = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.emote.scale.set(0.55, 0.55, 1);
    this.emote.position.y = WORLD_H + 0.35;
    this.emote.visible = false;
    this.emote.renderOrder = 10;
    this.group.add(this.emote);
    this.emoteKind = null;
    this.emotePop = 0;

    // arah hadap (model menghadap +Z = ke kamera)
    this.yaw = 0; this.targetYaw = 0;
    this.lastX = 0; this.lastZ = 0;
    this.applyLook();
  }

  /** Bangun klon model (dasar atau HD) + mixer animasi. */
  buildModel() {
    const hd = this.look && this.look.hd;
    const useHD = hd && HD[hd];
    if (hd && !useHD) HD_WAIT.add(this); else HD_WAIT.delete(this);
    this.hdName = useHD ? hd : null;
    this.model = SkeletonUtils.clone(useHD ? HD[hd] : TEMPLATE);
    this.nodes = {};
    this.model.traverse(o => { if (o.name) this.nodes[o.name] = this.nodes[o.name] || o; });
    this.model.traverse(o => {
      if (!o.isMesh) return;
      o.material = useHD ? HD_MAT[hd] : this.mat; o.frustumCulled = true;
      if (o.isSkinnedMesh) o.boundingSphere = CULL_SPHERE.clone();
      else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.geometry.boundingSphere.radius = Math.max(o.geometry.boundingSphere.radius, 0.5); }
    });
    this.group.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    for (const n of ANIMS) if (CLIPS[n]) this.actions[n] = this.mixer.clipAction(CLIPS[n]);
    this.current = null;
    this.playAnim(this.anim || 'idle', 0);
  }

  /** Ganti model (mis. model HD baru selesai dimuat, atau look berganti dari pool). */
  rebuildModel() {
    if (!this.model) return;
    const anim = this.anim, s = this.model.scale.clone(), p = this.model.position.clone(), r = this.model.rotation.clone();
    this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model);
    this.group.remove(this.model);
    this.anim = anim; this.buildModel();
    this.model.scale.copy(s); this.model.position.copy(p); this.model.rotation.copy(r);
    this.applyLook();
  }

  /** Warna palet + aksesori sesuai look. */
  applyLook() {
    const L = this.look, P = this.pal;
    const set = (slot, col) => { const c = new THREE.Color(col); const i = SLOT[slot] * 4; P[i] = c.r * 255; P[i + 1] = c.g * 255; P[i + 2] = c.b * 255; P[i + 3] = 255; };
    for (const [k, v] of Object.entries(FIXED)) set(k, v);
    set('Skin', L.skin || '#d9a273');
    set('Shirt', L.shirt || '#3a7bd5');
    set('Pants', L.pants || '#2d3436');
    set('Hair', L.hairColor || '#1b1410');
    const hair = HAIR_NODE[L.hair] || 'hair_short';
    let acc = '#c0392b';
    if (hair === 'hijab') acc = L.hijab || L.hairColor || '#8e24aa';
    else if (ACC_COLORS[hair]) { const arr = ACC_COLORS[hair]; acc = arr[(this.seed = this.seed ?? Math.floor(Math.random() * 97)) % arr.length]; }
    else if (L.bandana) acc = '#c62828';
    else if (L.backpack) acc = '#455a64';
    set('Acc', acc);
    if (L.glowEyes) set('Eye', '#e7b6ff');
    this.palTex.needsUpdate = true;
    for (const n of HAIRS) this.show(n, n === hair);
    for (const n of EXTRAS) this.show(n, false);
    if (L.glasses) this.show('glasses', true);
    if (L.glowEyes) this.show('glow_eyes', true);
    if (L.mustache) this.show('mustache', true);
    if (L.backpack) this.show('backpack', true);
    if (L.towel) this.show('towel', true);
    if (L.apron) this.show('apron', true);
    if (L.camera) this.show('camera', true);
    if (L.laptop) this.show('laptop', true);
    else if (L.phone) this.show('phone', true);
    if (L.notebook) this.show('notebook', true);
    if (L.guitar) this.show('guitar', true);
    if (L.bandana) this.show('bandana', true);
    this.applyMood();
  }

  show(name, on) { const n = this.nodes[name]; if (n) n.visible = on; }

  applyMood() {
    const m = this.mood;
    this.show('mouth_happy', m === 'happy');
    this.show('mouth_neutral', m === 'neutral');
    this.show('mouth_angry', m === 'annoyed' || m === 'angry');
    this.show('brows_angry', m === 'angry');
  }

  /** Dipakai ulang dari pool. */
  reset(look) {
    const hdChange = ((look && look.hd) || null) !== (this.hdName || null) || HD_WAIT.has(this);
    this.look = look;
    if (hdChange) this.rebuildModel();
    this.mood = 'neutral';
    this.t = Math.random() * 10;
    this.setEmote(null);
    this.emote.position.set(0, WORLD_H + 0.35, 0);
    this.group.position.set(0, 0, 0);
    this.group.visible = true;
    this.lastX = 0; this.lastZ = 0;
    this.faceYaw = undefined;
    this.applyLook();
    this.anim = '';
    this.playAnim('idle', 0);
  }

  /** v0.13: variasi bentuk tubuh (skala model saja; ikon & hitbox tetap). */
  setBuild(kind = 'normal') {
    const B = { normal: [1, 1, 1], gemuk: [1.2, 0.97, 1.16], kurus: [0.88, 1.04, 0.88], tinggi: [1, 1.09, 1], anak: [0.72, 0.72, 0.72] }[kind] || [1, 1, 1];
    this.build = kind;
    this.model.scale.set(B[0], B[1], B[2]);
  }

  setAnim(a) { if (a !== this.anim) this.playAnim(a, 0.2); }

  playAnim(a, fade) {
    this.anim = a;
    const next = this.actions[a] || this.actions.idle;
    if (!next || next === this.current) return;
    next.reset();
    next.setEffectiveTimeScale(1).setEffectiveWeight(1);
    if (this.current && fade > 0) next.crossFadeFrom(this.current, fade, false);
    else if (this.current) this.current.stop();
    next.play();
    this.current = next;
  }

  setMood(m) { if (m !== this.mood) { this.mood = m; this.applyMood(); } }

  setEmote(kind) {
    if (kind === this.emoteKind) return;
    this.emoteKind = kind;
    if (!kind) { this.emote.visible = false; return; }
    this.emote.material.map = emoteTexture(kind);
    this.emote.material.needsUpdate = true;
    this.emote.visible = true;
    this.emotePop = 0;
  }

  /** v0.19.2: arah input pemain (radian) — diprioritaskan di atas arah dari selisih posisi (tidak goyang saat menyusur dinding). null = otomatis. */
  setMoveYaw(yaw) { this.moveYaw = yaw; }
  /** v0.19.2: kecepatan putar animasi yang sedang jalan (langkah kaki menyesuaikan kecepatan gerak). */
  setAnimSpeed(k) { if (this.current) this.current.setEffectiveTimeScale(k); }

  /** Paksa arah hadap (radian; 0 = ke kamera, π = ke gerobak). undefined = otomatis. */
  face(yaw) { this.faceYaw = yaw; }

  update(dt) {
    this.t += dt;
    this.mixer.update(dt);
    // ----- hadap arah gerak -----
    const p = this.group.position;
    const dx = p.x - this.lastX, dz = p.z - this.lastZ;
    this.lastX = p.x; this.lastZ = p.z;
    const seated = (this.anim === 'sit' || this.anim === 'eat') && !this.freeFacing;   // freeFacing: karakter utama / NPC jelajah
    if (seated) this.targetYaw = Math.PI;                       // duduk menghadap gerobak
    else if (this.moveYaw != null) this.targetYaw = this.moveYaw;
    else if (dx * dx + dz * dz > 1e-6 && dx * dx + dz * dz < 1) this.targetYaw = Math.atan2(dx, dz);
    else if (this.faceYaw !== undefined && this.anim !== 'walk') this.targetYaw = this.faceYaw;
    let d = this.targetYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * (1 - Math.exp(-dt * 12));   // v0.19.2: putar halus & tidak tergantung FPS
    this.model.rotation.y = this.yaw;
    // duduk: geser tubuh ke atas kursi (kursi ada di belakang titik duduk)
    this.model.position.z = seated ? -0.22 : 0;
    this.model.position.y = this.lift || 0;                     // naik motor (jelajah)

    // ----- efek "pop" ikon emosi -----
    if (this.emote.visible) {
      this.emotePop = Math.min(1, this.emotePop + dt * 5);
      const s = 0.55 * (this.emotePop < 1 ? 0.4 + 0.6 * Math.sin(this.emotePop * Math.PI * 0.75) / Math.sin(Math.PI * 0.75) : 1);
      this.emote.scale.set(s, s, 1);
      if (this.emoteAt) this.emote.position.set(this.emoteAt.x, this.emoteAt.y + Math.sin(this.t * 3) * 0.04, this.emoteAt.z);   // mis. terbaring
      else {
        this.emote.position.x = seated ? 0.55 : 0; this.emote.position.z = 0;
        this.emote.position.y = (seated ? WORLD_H - 0.15 : WORLD_H + 0.35) + Math.sin(this.t * 3) * 0.04;
      }
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.palTex.dispose();
    this.mat.dispose();
    this.emote.material.dispose();
    this.shadow.material.dispose();
  }
}

const HIT_GEO = new THREE.BoxGeometry(0.85, WORLD_H, 0.7);
const HIT_MAT = new THREE.MeshBasicMaterial({ visible: false });
const SHADOW_GEO = new THREE.PlaneGeometry(0.95, 0.5);
