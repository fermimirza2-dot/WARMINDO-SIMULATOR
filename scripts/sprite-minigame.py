import sys,json; import os; sys.path.insert(0,os.path.dirname(__file__)); from sprite_posekit import *
import bpy,bpy_extras
OUT='/home/claude/sprites/out'; import os; os.makedirs(OUT,exist_ok=True)
meta={}
def solid_mat(name,rgb):
    img=bpy.data.images.new(name,4,4); img.pixels=[*rgb,1]*16
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; b=nt.nodes['Principled BSDF']; nt.links.new(t.outputs[0],b.inputs['Base Color']); nt.nodes.active=t
    return m
def hand_px(rig,sc,bone):
    cam=sc.camera; pb=rig.pose.bones[bone]; wp=rig.matrix_world@pb.tail
    co=bpy_extras.object_utils.world_to_camera_view(sc,cam,wp); return [round(co.x,3),round(1-co.y,3)]
# ---------- SENAM (Pak Mirza, depan) ----------
rig,sc=load('pak_mirza')
S={
 'idle':{'upper_arm.L':(0,0,-12),'upper_arm.R':(0,0,12)},
 'up':{'upper_arm.L':(0,0,-168),'upper_arm.R':(0,0,168),'lower_arm.L':(0,0,-8),'lower_arm.R':(0,0,8)},
 'down':{'rootloc':(0,0,0),'thigh.L':(-75,0,-12),'thigh.R':(-75,0,12),'shin.L':(95,0,0),'shin.R':(95,0,0),'upper_arm.L':(-85,0,0),'upper_arm.R':(-85,0,0),'chest':(-12,0,0)},
 'left':{'chest':(0,-24,0),'upper_arm.L':(0,0,-160),'upper_arm.R':(0,0,25),'lower_arm.R':(-70,0,0),'thigh.R':(0,0,18)},
 'right':{'chest':(0,24,0),'upper_arm.R':(0,0,160),'upper_arm.L':(0,0,-25),'lower_arm.L':(-70,0,0),'thigh.L':(0,0,-18)},
}
for k,P in S.items():
    pose(rig,P)
    if k=='down':
        # turunkan badan sampai kaki menapak: cari z minimum mesh terdeformasi
        dg=bpy.context.evaluated_depsgraph_get(); ob=[o for o in bpy.data.objects if o.type=='MESH'][0].evaluated_get(dg)
        mz=min((ob.matrix_world@v.co).z for v in ob.data.vertices); rig.pose.bones['root'].location=(0,0,0)
        rig.location.z=-mz; bpy.context.view_layer.update()
    else: rig.location.z=0
    shoot(sc,f'{OUT}/senam_{k}.png',view=(0.18,-1,0.06),w=420,h=560,scale=2.15,center=(0,0,0.92))
# ---------- MANCING (Pak Mirza duduk, menghadap kanan) ----------
pose(rig,{'thigh.L':(-88,0,-6),'thigh.R':(-88,0,6),'shin.L':(70,0,0),'shin.R':(70,0,0),'upper_arm.L':(-62,0,8),'upper_arm.R':(-62,0,-8),'lower_arm.L':(-35,0,0),'lower_arm.R':(-35,0,0),'chest':(-6,0,0)})
dg=bpy.context.evaluated_depsgraph_get(); ob=[o for o in bpy.data.objects if o.type=='MESH'][0].evaluated_get(dg)
rig.location.z=0; bpy.context.view_layer.update()
shoot(sc,f'{OUT}/mancing_duduk.png',view=(-1,-0.25,0.12),w=420,h=480,scale=1.75,center=(0,-0.15,0.72))
meta['mancing_hand']=hand_px(rig,sc,'lower_arm.R')
# ---------- KIPER (Gojek, depan, tangan terbuka) ----------
rig,sc=load('gojek')
pose(rig,{'upper_arm.L':(0,0,-118),'upper_arm.R':(0,0,118),'lower_arm.L':(0,0,-25),'lower_arm.R':(0,0,25),'thigh.L':(-28,0,-14),'thigh.R':(-28,0,14),'shin.L':(45,0,0),'shin.R':(45,0,0)})
dg=bpy.context.evaluated_depsgraph_get(); ob=[o for o in bpy.data.objects if o.type=='MESH'][0].evaluated_get(dg)
mz=min((ob.matrix_world@v.co).z for v in ob.data.vertices); rig.location.z=-mz; bpy.context.view_layer.update()
shoot(sc,f'{OUT}/kiper.png',view=(0,-1,0.05),w=560,h=520,scale=2.1,center=(0,0,0.9))
# ---------- PETINJU Bang Kumis (Pak Bejo, sarung tinju merah) ----------
rig,sc=load('pak_bejo')
red=solid_mat('glove',(0.85,0.08,0.08))
for side in ('L','R'):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.095,segments=20,ring_count=12)
    g=bpy.context.active_object; g.scale=(1,1.25,1); g.data.materials.append(red)
    g.parent=rig; g.parent_type='BONE'; g.parent_bone=f'lower_arm.{side}'; g.location=(0,0.02,0)
    bpy.ops.object.shade_smooth()
B={
 'guard':{'upper_arm.L':(-55,0,22),'upper_arm.R':(-55,0,-22),'lower_arm.L':(-105,0,0),'lower_arm.R':(-105,0,0)},
 'windup':{'upper_arm.L':(-55,0,22),'lower_arm.L':(-105,0,0),'upper_arm.R':(35,0,-35),'lower_arm.R':(-110,0,0),'chest':(0,-18,0)},
 'punch':{'upper_arm.L':(-55,0,22),'lower_arm.L':(-105,0,0),'upper_arm.R':(-88,0,-12),'lower_arm.R':(-8,0,0),'chest':(-10,22,0)},
 'hurt':{'chest':(18,0,6),'head':(16,0,0),'upper_arm.L':(15,0,-40),'upper_arm.R':(15,0,40),'lower_arm.L':(-30,0,0),'lower_arm.R':(-30,0,0)},
 'dizzy':{'chest':(6,18,0),'head':(0,0,14),'upper_arm.L':(0,0,-14),'upper_arm.R':(0,0,14)},
}
for k,P in B.items():
    pose(rig,P); shoot(sc,f'{OUT}/tinju_{k}.png',view=(0,-1,0.04),w=480,h=560,scale=2.0,center=(0,0,1.0))
# ---------- MOTOR (samping, depan ke kanan) ----------
bpy.ops.wm.open_mainfile(filepath='/home/claude/kendaraan/kendaraan_hd.blend')
for o in bpy.data.objects:
    if o.type=='MESH' and o.name!='motor': o.hide_render=True
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sh=sc.display.shading; sh.light='STUDIO'; sh.color_type='TEXTURE'; sh.show_cavity=True; sh.show_object_outline=True; sh.object_outline_color=(0.12,0.08,0.16)
sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.camera=None
m=bpy.data.objects['motor']; import numpy as np
co=np.array([m.matrix_world@v.co for v in m.data.vertices]); mn=co.min(0); mx=co.max(0); c=(mn+mx)/2
shoot(sc,f'{OUT}/motor_samping.png',view=(0,-1,0.04),w=900,h=560,scale=float((mx-mn)[0])*1.08,center=tuple(c))
meta['motor_bbox']=[float(x) for x in (mx-mn)]
json.dump(meta,open(f'{OUT}/meta.json','w'))
