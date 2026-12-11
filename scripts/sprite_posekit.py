import bpy,math,mathutils,sys
def load(name):
    bpy.ops.wm.open_mainfile(filepath=f'/home/claude/tokoh/out/{name}.blend')
    rig=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    if rig.animation_data: rig.animation_data.action=None
    sc=bpy.context.scene
    sc.render.engine='BLENDER_WORKBENCH'; sh=sc.display.shading
    sh.light='STUDIO'; sh.color_type='TEXTURE'; sh.show_cavity=True; sh.cavity_type='BOTH'; sh.cavity_ridge_factor=0.6; sh.cavity_valley_factor=1.0
    sh.show_object_outline=True; sh.object_outline_color=(0.12,0.08,0.16)
    sc.render.film_transparent=True; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
    sc.view_settings.view_transform='Standard'
    return rig,sc
def pose(rig,P):
    for pb in rig.pose.bones: pb.rotation_mode='XYZ'; pb.rotation_euler=(0,0,0); pb.location=(0,0,0)
    for b,(x,y,z) in P.items():
        if b=='rootloc': rig.pose.bones['root'].location=(x,y,z); continue
        rig.pose.bones[b].rotation_euler=(math.radians(x),math.radians(y),math.radians(z))
    bpy.context.view_layer.update()
def shoot(sc,path,view=(0,-1,0.08),w=512,h=640,scale=2.1,center=(0,0,0.9),rot=None):
    cam=sc.camera
    if cam is None:
        cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
    cam.data.type='ORTHO'; cam.data.ortho_scale=scale
    d=mathutils.Vector(view).normalized(); c=mathutils.Vector(center); cam.location=c+d*6
    cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.filepath=path; bpy.ops.render.render(write_still=True)
