# Pipeline tokoh Tencent → tokoh game (kerangka & animasi karakter.blend)
import bpy, bmesh, sys, math, time
import numpy as np
from mathutils import Vector, Matrix
SRC, OUT, NAME = sys.argv[-3], sys.argv[-2], sys.argv[-1]
TARGET_H = 1.69; TRIS = 7000
log = lambda *a: print('[rig]', *a, flush=True)

# ---------- 1. impor, ambil tokoh paling kiri (hadap depan) ----------
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = ob.data
co = np.array([v.co[:] for v in me.vertices])
# cari celah antar-figur di histogram x
h, edges = np.histogram(co[:, 0], bins=400)
occ = h > 0; gaps = []
i = 0
while i < len(occ):
    if not occ[i]:
        j = i
        while j < len(occ) and not occ[j]: j += 1
        if i > 0 and j < len(occ): gaps.append((edges[i], edges[j]))
        i = j
    else: i += 1
split = gaps[0][1] if gaps else co[:, 0].min() + (co[:, 0].max() - co[:, 0].min()) / 3
log('celah', [(round(a, 3), round(b, 3)) for a, b in gaps], 'potong di x <', round(split, 3))
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().x > split], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
bm.to_mesh(me); bm.free()
# ---------- 2. normalisasi: kaki di z=0, tengah x/y=0, tinggi TARGET_H ----------
co = np.array([v.co[:] for v in me.vertices])
mn, mx = co.min(0), co.max(0); H = mx[2] - mn[2]
s = TARGET_H / H
for v in me.vertices:
    v.co = Vector(((v.co.x - (mn[0] + mx[0]) / 2) * s, (v.co.y - (mn[1] + mx[1]) / 2) * s, (v.co.z - mn[2]) * s))
me.update()
co = np.array([v.co[:] for v in me.vertices])
# ---------- 4. ukur sendi (dari profil irisan horizontal mesh penuh) ----------
Z = co[:, 2]; X = co[:, 0]
def slab(z0, z1): return co[(Z >= z0) & (Z < z1)]
def segs_at(f, gap=0.012):
    z = f * TARGET_H; sl = slab(z - 0.008, z + 0.008)
    if len(sl) == 0: return []
    xs = np.sort(sl[:, 0]); cuts = np.where(np.diff(xs) > gap)[0]
    return [(g[0], g[-1]) for g in np.split(xs, cuts + 1)]
prof = {round(f, 3): segs_at(f) for f in np.linspace(0.20, 0.95, 76)}
def center(sg):
    for a_, b_ in sg:
        if a_ <= 0.0 <= b_: return (a_, b_)
    return None
# baris dengan 3 segmen = lengan terpisah dari badan
arm_rows = []
for f, sg in prof.items():
    if len(sg) >= 3 and center(sg):
        c = center(sg); L = [g for g in sg if g[0] > c[1]]; R = [g for g in sg if g[1] < c[0]]
        if L and R: arm_rows.append((f, c, L[0], R[-1]))
assert arm_rows, 'lengan tidak terdeteksi'
torso_half = float(np.median([max(-c[0], c[1]) for f, c, l, r in arm_rows]))
fa = np.array([r[0] for r in arm_rows]) * TARGET_H
xl = np.array([(r[2][0] + r[2][1]) / 2 for r in arm_rows]); xr = np.array([(r[3][0] + r[3][1]) / 2 for r in arm_rows])
# leher: lebar tersempit 0.74H–0.90H
nk = min(((f, max(-center(sg)[0], center(sg)[1])) for f, sg in prof.items() if 0.74 <= f <= 0.90 and center(sg)), key=lambda r: r[1])
neck = nk[0] * TARGET_H
# bahu: baris tertinggi di bawah leher yang lebarnya > 1.15 × pinggang
shf = max([f for f, sg in prof.items() if f < nk[0] and center(sg) and max(-center(sg)[0], center(sg)[1]) > torso_half * 1.15] or [0.74])
shz = shf * TARGET_H - 0.05
# selangkangan: baris tertinggi (di bawah lengan) yang masih terbelah di x=0
cr = [f for f, sg in prof.items() if f < 0.6 and len(sg) >= 2 and not center(sg)]
crotch = (max(cr) + 0.01) * TARGET_H if cr else 0.45 * TARGET_H
legs = slab(0.10 * TARGET_H, crotch - 0.03); lx = float(np.median(np.abs(legs[:, 0]))) if len(legs) else 0.09
hipz = crotch + 0.06
J = {}
for sfx, xs_ in (('L', xl), ('R', xr)):
    k, c0 = np.polyfit(fa, xs_, 1)            # x = k·z + c0 (garis tengah lengan)
    zt = fa.min() + 0.06                      # pergelangan ≈ 6 cm di atas ujung terbawah
    wr = np.array([k * zt + c0, 0, zt])
    shx = k * shz + c0
    shx = np.sign(shx) * min(abs(shx), torso_half * 1.25)
    sh = np.array([shx, 0, shz])
    J['sh' + sfx], J['wr' + sfx] = sh, wr; J['el' + sfx] = sh + (wr - sh) * 0.47
log('pinggang', round(torso_half, 3), 'leher', round(neck, 3), 'bahu', round(shz, 3), 'selangkangan', round(crotch, 3), 'kaki x', round(lx, 3))
for k_ in ('shL', 'elL', 'wrL', 'shR', 'wrR'): log(k_, np.round(J[k_], 3))
# ---------- 3. decimate ----------
n0 = len(me.polygons)
md = ob.modifiers.new('dec', 'DECIMATE'); md.ratio = TRIS / max(n0, 1); md.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='dec')
log('poligon', n0, '->', len(me.polygons))

# ---------- 5. turunkan lengan ke posisi lurus (rest kerangka game) ----------
# rig sementara: lengan mengikuti model; bobot jarak; pose lengan vertikal; terapkan
def seg_dist(p, a, b):
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + np.outer(t, ab)), axis=1)
def straighten(side, sfx):
    sh, wr = J['sh' + sfx], J['wr' + sfx]
    pts = np.array([v.co[:] for v in me.vertices])
    d_arm = seg_dist(pts, sh, wr)
    d_body = seg_dist(pts, np.array([0, 0, hipz]), np.array([0, 0, neck]))
    on_arm = (side * pts[:, 0] > torso_half * 0.85) & (pts[:, 2] < sh[2] + 0.08) & (pts[:, 2] > wr[2] - 0.25)
    # bobot lengan: 1 jauh dari bahu, melembut 8 cm di sekitar bahu
    along = ((pts - sh) @ (wr - sh)) / np.linalg.norm(wr - sh)
    w = np.clip(along / 0.06 + 0.35, 0, 1) * ARM[sfx]
    # rotasi di bidang frontal agar arah bahu→pergelangan vertikal
    cur = wr - sh; ang = math.atan2(cur[0], -cur[2])     # sudut dari vertikal ke bawah
    R = Matrix.Rotation(ang, 3, 'Y')
    R = np.array(R)
    for i, v in enumerate(me.vertices):
        if w[i] <= 0: continue
        p = np.array(v.co[:]); q = sh + R @ (p - sh)
        v.co = Vector(p * (1 - w[i]) + q * w[i])
    J['wr' + sfx] = sh + R @ (wr - sh); J['el' + sfx] = sh + R @ (J['el' + sfx] - sh)
    log('lengan', sfx, 'diturunkan', round(math.degrees(ang), 1), 'derajat')
pts0 = np.array([v.co[:] for v in me.vertices])
ARM = {}
for sfx, side in (('L', 1), ('R', -1)):
    sh, wr = J['sh' + sfx], J['wr' + sfx]
    tip = wr + (wr - sh) / np.linalg.norm(wr - sh) * 0.16          # ujung jari
    da = seg_dist(pts0, sh, tip)
    dt = seg_dist(pts0, np.array([0, 0, 0.0]), np.array([0, 0, neck]))
    ARM[sfx] = (side * pts0[:, 0] > torso_half * 0.80) & (da < dt) & (pts0[:, 2] < sh[2] + 0.05)
    log('titik lengan', sfx, int(ARM[sfx].sum()))
straighten(1, 'L'); straighten(-1, 'R'); me.update()

# ---------- 6. kerangka game, sendi digeser ke model ----------
bpy.ops.wm.append(directory='/mnt/user-data/uploads/Desktop--WarmindoAssets/blend/karakter.blend/Object/', filename='Rig')
rig = bpy.data.objects['Rig']
for a in list(bpy.data.actions): pass
bpy.context.view_layer.objects.active = rig; rig.select_set(True); ob.select_set(False)
bpy.ops.object.mode_set(mode='EDIT')
eb = rig.data.edit_bones
def put(n, head, tail):
    b = eb[n]; roll = b.roll; b.head = Vector(head); b.tail = Vector(tail); b.roll = roll
headz = TARGET_H * 1.0
put('hips', (0, 0, hipz), (0, 0, hipz + 0.12))
put('chest', (0, 0, hipz + 0.12), (0, 0, neck - 0.03))
put('head', (0, 0, neck), (0, 0, headz + 0.05))
for sfx, side in (('L', 1), ('R', -1)):
    sh, el, wr = J['sh' + sfx], J['el' + sfx], J['wr' + sfx]
    put('upper_arm.' + sfx, (sh[0], 0, sh[2]), (el[0], 0, el[2]))
    put('lower_arm.' + sfx, (el[0], 0, el[2]), (wr[0], 0, wr[2]))
    kx = side * lx
    put('thigh.' + sfx, (kx, 0, hipz), (kx, 0, (hipz + 0.06) / 2))
    put('shin.' + sfx, (kx, 0, (hipz + 0.06) / 2), (kx, 0, 0.06))
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- 7. bobot kulit (jarak ke ruas tulang, 2 tulang terdekat) ----------
pts = np.array([v.co[:] for v in me.vertices])
bones = [b for b in rig.data.bones if b.name != 'root']
D = np.stack([seg_dist(pts, np.array(b.head_local[:]), np.array(b.tail_local[:])) for b in bones], 1)
# kepala menang untuk semua titik di atas leher; kaki tidak boleh menarik badan atas
names = [b.name for b in bones]
D[pts[:, 2] > neck + 0.02, :] = np.where(np.array(names) == 'head', 0.0, 9.0)
for i, n in enumerate(names):
    if n.startswith(('thigh', 'shin')): D[pts[:, 2] > hipz + 0.05, i] = 9.0
    if n.startswith(('upper_arm', 'lower_arm')): D[np.abs(pts[:, 0]) < torso_half * 0.9, i] = 9.0
    if n.endswith('.L'): D[pts[:, 0] < -0.01, i] = 9.0
    if n.endswith('.R'): D[pts[:, 0] > 0.01, i] = 9.0
for sfx in ('L', 'R'):
    m_ = ARM[sfx]
    for i, n in enumerate(names):
        if n in ('upper_arm.' + sfx, 'lower_arm.' + sfx): D[~m_ & (pts[:, 2] < J['sh' + sfx][2] - 0.10), i] = 9.0
        elif n == 'chest': D[m_ & (pts[:, 2] < J['sh' + sfx][2] - 0.10), i] = 9.0
        else: D[m_, i] = 9.0 if n != 'chest' else D[m_, i]
order = np.argsort(D, 1)[:, :2]
for n in names: ob.vertex_groups.new(name=n)
for i in range(len(pts)):
    a, b = order[i]; da, db = D[i, a] + 1e-4, D[i, b] + 1e-4
    wa, wb = 1 / da ** 4, 1 / db ** 4; s_ = wa + wb
    ob.vertex_groups[names[a]].add([i], wa / s_, 'REPLACE')
    if wb / s_ > 0.02: ob.vertex_groups[names[b]].add([i], wb / s_, 'REPLACE')
ob.parent = rig
mod = ob.modifiers.new('Armature', 'ARMATURE'); mod.object = rig
ob.name = NAME; me.name = NAME
# ---------- 8. material: base color saja, 1024 px ----------
m = ob.active_material; nt = m.node_tree
for n in list(nt.nodes):
    if n.type == 'TEX_IMAGE' and not any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links): nt.nodes.remove(n)
    elif n.type == 'NORMAL_MAP': nt.nodes.remove(n)
for n in nt.nodes:
    if n.type == 'TEX_IMAGE': n.image.scale(1024, 1024); n.image.pack()
    if n.type == 'BSDF_PRINCIPLED': n.inputs['Metallic'].default_value = 0; n.inputs['Roughness'].default_value = 0.9
m.name = NAME + '_mat'
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace('.glb', '.blend'))
# ---------- 9. ekspor GLB (tanpa animasi: game memakai klip karakter.glb) ----------
bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_animations=False, export_image_format='JPEG', export_jpeg_quality=85, export_yup=True)
log('selesai', OUT)
