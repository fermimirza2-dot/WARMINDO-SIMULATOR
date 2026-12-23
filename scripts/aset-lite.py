# v0.36: buat versi RINGAN semua model HD (mode grafis Rendah) + ganti warna jaket ojol hijau → ungu (merek fiktif).
# Pakai: python3 scripts/aset-lite.py   (butuh bpy; sumber .blend di /home/claude/{tokoh,gerobak,kendaraan,urban})
import bpy, os, numpy as np, colorsys, sys
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'www', 'assets'); L = A + '/lite'
os.makedirs(L + '/tokoh', exist_ok=True)
TOKOH = ['pak_mirza', 'gojek', 'dek_yusuf_pelayan', 'nenek_karsiyem', 'mbok_sarti', 'bang_sueb_tukang_parkir', 'sari', 'kritikus', 'pak_bejo']

def ungu(img):
    w, h = img.size; p = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(p); p = p.reshape(-1, 4); c = p[:, :3]
    mx = c.max(1); mn = c.min(1); d = mx - mn + 1e-6; s = d / (mx + 1e-6); r, g, b = c.T
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    k = np.clip((s - 0.08) / 0.14, 0, 1) * np.clip((hue - 72) / 14, 0, 1) * np.clip((178 - hue) / 10, 0, 1)
    H = 272 / 60; S = np.clip(s * 1.0, 0, .72); V = mx * .92          # rona ungu, terang mengikuti aslinya
    C = V * S; X = C * (1 - abs(H % 2 - 1)); m = V - C
    n = np.stack([X + m, m, C + m], 1)                                 # sektor 240–300°
    p[:, :3] = c * (1 - k[:, None]) + n * k[:, None]; img.pixels.foreach_set(p.ravel()); img.update(); img.pack()

def imgs():
    return [i for i in bpy.data.images if i.size[0] > 0 and i.type != 'RENDER_RESULT' and i.users]
def export(out, q=82):
    bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_animations=False, export_image_format='JPEG', export_jpeg_quality=q, export_yup=True)
def decim(o, target):
    n = sum(len(f.vertices) - 2 for f in o.data.polygons)
    if n > target:
        bpy.context.view_layer.objects.active = o; m = o.modifiers.new('lite', 'DECIMATE'); m.ratio = target / n
        while o.modifiers[0] != m: bpy.ops.object.modifier_move_up(modifier='lite')
        bpy.ops.object.modifier_apply(modifier='lite')
    return n, sum(len(f.vertices) - 2 for f in o.data.polygons)
def pilih(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.hide_set(False); o.select_set(True)

for n in TOKOH:
    bpy.ops.wm.open_mainfile(filepath=f'/home/claude/tokoh/out/{n}.blend')
    rig = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; ob = [o for o in bpy.data.objects if o.type == 'MESH' and o.find_armature() == rig]
    if rig.animation_data: rig.animation_data.action = None
    for pb in rig.pose.bones: pb.rotation_euler = (0, 0, 0); pb.location = (0, 0, 0)
    out = 'ojol' if n == 'gojek' else n
    if n == 'gojek':
        for i in imgs(): ungu(i)
        for o in ob: o.name = o.data.name = 'ojol'
        for m in bpy.data.materials: m.name = m.name.replace('gojek', 'ojol')
        pilih([rig] + ob); export(f'{A}/tokoh/ojol.glb', 85)
    t = [decim(o, 2600) for o in ob]
    for i in imgs(): i.scale(512, 512); i.pack()
    pilih([rig] + ob); export(f'{L}/tokoh/{out}.glb'); print('LITE', out, t)

for src, out, tex, tri in [('/home/claude/gerobak/gerobak_hd.blend', 'gerobak_hd', 1024, {'*': 11000}), ('/home/claude/kendaraan/kendaraan_hd.blend', 'kendaraan_hd', 768, {'*': 2600, 'motor': 1800})]:
    bpy.ops.wm.open_mainfile(filepath=src); ob = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in ob: o.hide_set(False)
    t = [(o.name, *decim(o, tri.get(o.name, tri['*']))) for o in ob]
    for i in imgs():
        if max(i.size) > tex: k = tex / max(i.size); i.scale(max(1, int(i.size[0] * k)), max(1, int(i.size[1] * k))); i.pack()
    pilih(ob); export(f'{L}/{out}.glb') if out != 'mobil_hd' else bpy.ops.export_scene.gltf(filepath=f'{L}/{out}.glb', use_selection=True, export_yup=True, export_image_format='AUTO')
    print('LITE', out, t[:6], [tuple(i.size) for i in imgs()][:6])
