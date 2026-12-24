# v0.38: render latar malam 6 kota. Sumber: WarmindoAssets/latar/warung_malam.blend (salin sebagai base.blend).
# Pakai: python3 render-kota.py bandung 80 44 raw_bandung.png  → lalu post-latar.py
import bpy,sys,math,random,bmesh
from mathutils import Vector
city,pct,spp,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
bpy.ops.wm.open_mainfile(filepath='/home/claude/kota/base.blend')
S=bpy.context.scene; S.cycles.device='CPU'; S.render.resolution_percentage=pct; S.cycles.samples=spp; S.render.filepath=out
random.seed(7)
K=bpy.data.collections.new('Kota'); S.collection.children.link(K)
M={}
def mat(c,e=0,rough=.8):
    k=(c,e)
    if k in M: return M[k]
    m=bpy.data.materials.new('K'+c); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    rgb=[(int(c[i:i+2],16)/255)**2.2 for i in (1,3,5)]+[1]
    b.inputs['Base Color'].default_value=rgb; b.inputs['Roughness'].default_value=rough
    if e: b.inputs['Emission Color'].default_value=rgb; b.inputs['Emission Strength'].default_value=e
    M[k]=m; return m
def add(me,name,m,loc=(0,0,0),rot=(0,0,0)):
    o=bpy.data.objects.new(name,me); me.materials.append(m); o.location=loc; o.rotation_euler=rot; K.objects.link(o); return o
def mesh(v,f,m,loc=(0,0,0),rot=(0,0,0)):
    me=bpy.data.meshes.new('k'); me.from_pydata(v,[],f); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); return add(me,'k',m,loc,rot)
def box(w,d,h,m,x,y,z,rz=0):   # z = alas
    a,b=w/2,d/2; v=[(-a,-b,0),(a,-b,0),(a,b,0),(-a,b,0),(-a,-b,h),(a,-b,h),(a,b,h),(-a,b,h)]
    return mesh(v,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,(x,y,z),(0,0,rz))
def cyl(r1,r2,h,m,x,y,z,n=12,rot=(0,0,0)):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r1,radius2=max(r2,1e-4),depth=h); bmesh.ops.translate(bm,verts=bm.verts,vec=(0,0,h/2))
    me=bpy.data.meshes.new('k'); bm.to_mesh(me); bm.free(); return add(me,'k',m,(x,y,z),rot)
def ball(r,m,x,y,z,sz=1,sub=2):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r); me=bpy.data.meshes.new('k'); bm.to_mesh(me); bm.free(); o=add(me,'k',m,(x,y,z)); o.scale=(1,1,sz); return o
def hip(w,d,h,m,x,y,z,ridge=.35,over=.25):   # atap limasan
    a,b=w/2+over,d/2+over; r=w*ridge/2
    return mesh([(-a,-b,0),(a,-b,0),(a,b,0),(-a,b,0),(-r,0,h),(r,0,h)],[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4),(0,1,2,3)],m,(x,y,z))
def pyr(w,d,h,m,x,y,z,top=.0):
    a,b,c,e=w/2,d/2,w/2*top,d/2*top
    return mesh([(-a,-b,0),(a,-b,0),(a,b,0),(-a,b,0),(-c,-e,h),(c,-e,h),(c,e,h),(-c,e,h)],[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,(x,y,z))
def arch(w,h,m,x,y,z,n=8,point=0):   # bidang lengkung menghadap -y
    v=[(-w/2,0,0),(w/2,0,0)]; r=w/2; top=h-r
    for i in range(n+1):
        a=math.pi*i/n; v.append((r*math.cos(a),0,top+r*math.sin(a)*(1+point*math.sin(a)**6)))
    return mesh(v,[tuple([0,1]+list(range(2,len(v))))],m,(x,y,z))
def lamp(x,y,z,p,c=(1,.72,.4),r=.3):
    L=bpy.data.lights.new('K','POINT'); L.energy=p*.36; L.color=c; L.shadow_soft_size=r; o=bpy.data.objects.new('K',L); o.location=(x,y,z); K.objects.link(o)
def text(t,size,m,x,y,z,ex=.12):
    c=bpy.data.curves.new('T','FONT'); c.body=t; c.size=size; c.extrude=ex; c.align_x='CENTER'
    try: c.font=bpy.data.fonts.load('/home/claude/kota/font.ttf',check_existing=True)
    except Exception as e: print('font',e)
    o=bpy.data.objects.new('T',c); c.materials.append(m); o.location=(x,y,z); o.rotation_euler=(math.pi/2,0,0); K.objects.link(o)
WARM=mat('#ffcf80',.95)
def cut(x0,x1,ymin=3.35,zmin=-1):
    """buang ruko (dan kanopi, tanaman, lampu hias) di rentang x"""
    for o in list(bpy.data.objects):
        if o.type not in('MESH','CURVE') or o.name.startswith(('k','T')) and K in o.users_collection: continue
        if o.users_collection and o.users_collection[0].name=='RT_Bayangan': continue
        if o.type=='CURVE': 
            continue
        me=o.data; W=o.matrix_world
        bm=bmesh.new(); bm.from_mesh(me); kill=[]
        # per pulau (bagian terhubung) supaya benda tidak terpotong
        seen=set()
        for f0 in bm.faces:
            if f0 in seen: continue
            st=[f0]; isl=[]; seen.add(f0)
            while st:
                f=st.pop(); isl.append(f)
                for e in f.edges:
                    for g in e.link_faces:
                        if g not in seen: seen.add(g); st.append(g)
            P=[W@v.co for f in isl for v in f.verts]; cx=(min(p.x for p in P)+max(p.x for p in P))/2; cy=(min(p.y for p in P)+max(p.y for p in P))/2; wid=max(p.x for p in P)-min(p.x for p in P)
            if x0<cx<x1 and cy>ymin and wid<9: kill+=isl
        if kill:
            bmesh.ops.delete(bm,geom=kill,context='FACES'); o.data=me.copy(); bm.to_mesh(o.data)
        bm.free()
def cutlights(x0,x1):
    for o in bpy.data.objects:
        if o.type=='MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name=='Material_122': o.hide_render=True
    for o in list(bpy.data.objects):
        if o.type=='LIGHT' and x0<o.location.x<x1 and o.location.y>3.6: bpy.data.objects.remove(o)
def recolor(d):
    for m in bpy.data.materials:
        n=m.name.split('.')[0]
        if n in d and m.use_nodes:
            for nd in m.node_tree.nodes:
                if nd.type=='BSDF_PRINCIPLED':
                    for l in list(nd.inputs['Base Color'].links): m.node_tree.links.remove(l)
                    c=d[n]; nd.inputs['Base Color'].default_value=[(int(c[i:i+2],16)/255)**2.2 for i in (1,3,5)]+[1]
def notree():
    for o in bpy.data.objects:
        if o.name.lower().startswith('pohon'): o.hide_render=True
def palm(x,y,h=3.6,lean=.25):
    for i in range(6):
        t=i/6; cyl(.13-.012*i,.12-.012*i,h/6*1.05,mat('#8a6a48'),x+lean*t*t*2,y,h*t,7)
    tx=x+lean*2
    for i in range(9):
        a=i*math.tau/9+.2; L=1.35; pts=[]
        for k in range(5):
            r=L*k/4; z=.35*math.sin(k/4*2.2)-.55*(k/4)**2; w=.17*(1-abs(k/4-.35))
            pts+= [(r*math.cos(a)-w*math.sin(a),r*math.sin(a)+w*math.cos(a),z),(r*math.cos(a)+w*math.sin(a),r*math.sin(a)-w*math.cos(a),z)]
        mesh(pts,[(2*k,2*k+1,2*k+3,2*k+2) for k in range(4)],mat('#3f7d3a' if i%2 else '#54933f'),(tx,y,h))
    for a in (0,2,4): ball(.13,mat('#7a5a2a'),tx+.17*math.cos(a),y+.17*math.sin(a),h-.1,1,1)
def pine(x,y,h=3.4):
    cyl(.12,.09,h*.3,mat('#5b3b22'),x,y,0,7)
    for i in range(4): cyl(.85-.18*i,.1,h*.34,mat('#24553a' if i%2 else '#2f6a45'),x,y,h*(.2+.19*i),8)
def lantern(x,y,z,c='#ffb34a'): ball(.13,mat(c,5),x,y,z,1.2,1)
def plaza(x0,x1,c='#8d8478'):   # lantai alun-alun sampai jauh
    c='#'+''.join('%02x'%int(int(c[i:i+2],16)*.62) for i in(1,3,5)); box(60,60,.05,mat(c),x0+30,34,-.03)
def fence(x0,x1,y,c='#e8e0cc'):
    n=int((x1-x0)/.9)
    for i in range(n+1): 
        x=x0+(x1-x0)*i/n; box(.14,.14,.55,mat(c),x,y,0); ball(.1,mat(c),x,y,.6,1,1)
    box(x1-x0,.06,.07,mat(c),(x0+x1)/2,y,.38)
CX=5.2
def bandung():
    cut(-1.4,14.5); cutlights(-1.4,14.5); plaza(-1.3,16,'#5f7a4a'); notree()
    recolor({'c:#2c3550':'#e9dcc0','c:#3b2f45':'#cfd8c4','c:#2d3f3a':'#e6c9a0','c:#40342a':'#d8c3a5'})
    w=mat('#f1ead8'); s=mat('#d9cfb8'); r=mat('#7a4a34'); g=mat('#4a5a50'); y=6.6
    box(9.6,2.2,.35,s,CX+.6,y,0); box(9,1.9,2.3,w,CX+.6,y,.35); box(9.2,2.05,.14,s,CX+.6,y,1.5); hip(9,1.9,.75,r,CX+.6,y,2.65,.8)
    for i in range(11):
        x=CX+.6-4.1+i*.82
        if abs(x-CX)<.95: continue
        arch(.5,.9,WARM if i%3 else mat('#33404a'),x,y-.965,.5); arch(.42,.7,WARM if i%4==1 else mat('#33404a'),x,y-.965,1.72)
    box(2.2,2.5,3.2,w,CX,y,.35); box(2.4,2.7,.15,s,CX,y,3.5); hip(2.2,2.5,.55,r,CX,y,3.65,.4,.2)
    arch(1.1,1.7,WARM,CX,y-1.27,.35,10)
    for k in(-.6,0,.6): arch(.32,.8,WARM,CX+k,y-1.27,2.45)
    box(1.1,1.1,.55,w,CX,y,4.1); pyr(1.7,1.7,.45,r,CX,y,4.65,.5); box(.7,.7,.4,w,CX,y,5.05); pyr(1.2,1.2,.45,r,CX,y,5.4,.3)
    cyl(.05,.03,1.1,mat('#d8d8d0'),CX,y,5.8,8)
    for i in range(6): ball(.1,mat('#e8c45a',1.2),CX,y,5.95+i*.15,.75,1)
    for x,yy in((3.0,4.9),(8.0,4.8),(9.6,5.0),(11.4,4.9),(-6.4,2.6)): pine(x,yy,3.0 if yy<4 else 2.5)
    fence(3.2,7.2,4.55); lamp(CX,4.6,2.2,260); lamp(CX+3.4,4.7,1.8,130); lamp(CX-2.4,4.7,1.8,110)
    for i in range(3): ball(9,mat('#1f3a40'),-6+i*13,34+i*3,-3,.75,3)
def jogja():
    cut(-1.4,14.5); cutlights(-1.4,14.5); plaza(-1.3,16,'#8a7f70')
    recolor({'c:#2c3550':'#e6ddc8','c:#3b2f45':'#d6c48e','c:#2d3f3a':'#efe6d2','c:#40342a':'#c9b083'})
    w=mat('#f5f0e4'); g=mat('#e0b040',.25,.4); b=mat('#6b4426'); r=mat('#8a4a30'); y=5.6;x=CX+.3
    box(2.6,2.6,.22,mat('#9c9488'),x,y,0); box(2.0,2.0,.3,w,x,y,.22); pyr(1.4,1.4,1.3,w,x,y,.52,.86); box(1.45,1.45,.12,g,x,y,1.8)
    pyr(1.05,1.05,.95,w,x,y,1.92,.82)
    for s in((0,-1),(1,0)): 
        o=box(.5 if s[0]==0 else .04,.04 if s[0]==0 else .5,.7,g,x+s[0]*.62,y+s[1]*.62,.8)
        box(.34 if s[0]==0 else .04,.04 if s[0]==0 else .34,.45,g,x+s[0]*.5,y+s[1]*.5,2.1)
    box(1.05,1.05,.1,g,x,y,2.85); pyr(.78,.78,.75,w,x,y,2.95,.75); box(.75,.75,.09,g,x,y,3.68); pyr(.55,.55,1.0,w,x,y,3.77,.25); cyl(.16,.02,.8,g,x,y,4.7,8)
    # pendopo joglo
    X,Y=9.0,7.0
    box(5.2,3,.35,mat('#b8ac98'),X,Y,0)
    for i in range(5):
        for j in range(2): cyl(.09,.09,1.9,b,X-2.3+i*1.15,Y-1.3+j*2.6,.35,8)
    pyr(6.2,4,.65,r,X,Y,2.2,.62); pyr(3.9,2.5,1.25,r,X,Y,2.85,.45); box(1.9,.12,.12,b,X,Y,4.1)
    box(4.6,.06,1.7,mat('#7a4c28'),X,Y+1.2,.35); arch(.9,1.4,WARM,X,Y+1.15,.35)
    for i in range(4): lantern(X-1.9+i*1.25,Y-1.4,1.8)
    lamp(X,Y-.4,1.7,190); lamp(x-1.2,y-1.6,1.4,150); lamp(x+1.3,y-1.5,2.6,120)
    # beringin kurung
    cyl(.25,.18,1.4,b,3.0,6.9,0,8); ball(1.15,mat('#2f5a34'),3.0,6.9,2.1,.8,1); box(1.5,1.5,.45,w,3.0,6.9,0)
def surabaya():
    cut(-1.4,14.5); cutlights(-1.4,14.5); plaza(-1.3,16,'#7d8478')
    recolor({'c:#2c3550':'#c9a08a','c:#3b2f45':'#e0d2b8','c:#2d3f3a':'#b86a50','c:#40342a':'#ead9b0'})
    w=mat('#ece8dc'); y=5.9; x=CX+.4
    cyl(1.9,1.9,.2,mat('#a8a294'),x,y,0,24); cyl(1.35,1.35,.22,w,x,y,.2,24)
    prof=[(0,.62),(1.2,.46),(2.6,.36),(4.0,.29),(5.2,.24)]
    for (z0,r0),(z1,r1) in zip(prof,prof[1:]):
        cyl(r0,r1,z1-z0,w,x,y,.42+z0,20)
        for k in range(10):
            a=k*math.tau/10; 
            v=[((r0+.03)*math.cos(a+d),(r0+.03)*math.sin(a+d),0) for d in(-.07,.07)]+[((r1+.03)*math.cos(a+d),(r1+.03)*math.sin(a+d),z1-z0) for d in(.07,-.07)]
            mesh(v,[(0,1,2,3)],mat('#b9b2a0'),(x,y,.42+z0))
    pyr(.6,.6,.9,mat('#e0c060',.6),x,y,5.6,.05)
    # jembatan merah
    rd=mat('#c8352c'); X=9.4; Y=6.6
    box(7.5,1.7,.22,mat('#5a5750'),X,Y,.55)
    for yy in(Y-.85,Y+.85):
        for i in range(9): box(.12,.1,.75,rd,X-3.6+i*.9,yy,.75)
        box(7.5,.1,.1,rd,X,yy,1.45); box(7.5,.07,.07,rd,X,yy,1.1)
    for i in(-3.4,0,3.4): box(.5,1.9,.75,mat('#7d766a'),X+i,Y,-.15)
    for i in(-3.6,-1.2,1.2,3.6):
        cyl(.05,.05,1.5,mat('#3a3d44'),X+i,Y-.95,.75,8); lantern(X+i,Y-.95,2.35,'#ffe0a0')
    box(9,.9,.03,mat('#1f4a5a',0,.1),X,Y-1.6,.0)
    for i in range(3): box(.05,.05,2.6,mat('#cfcfcf'),3.1+i*.0,4.8,0)
    box(.04,.9,.3,mat('#d62020'),3.1,4.35,2.3); box(.04,.9,.3,mat('#f5f5f5'),3.1,4.35,2.0)
    lamp(x-1.3,y-1.9,.9,190); lamp(x+1.5,y-1.8,1.0,150); lamp(X,Y-1.8,2.4,150); lamp(x,y-1.4,3.8,60)
def medan():
    cut(-1.4,14.5); cutlights(-1.4,14.5); plaza(-1.3,16,'#5f7a4a')
    recolor({'c:#2c3550':'#e8c86a','c:#3b2f45':'#d9e0c8','c:#2d3f3a':'#c98a4a','c:#40342a':'#f0dca0'})
    w=mat('#f2c93e'); t=mat('#3f7a4a'); d=mat('#3a4038'); wh=mat('#f7efd8'); y=6.7; x=CX+1.4
    box(9.4,2.3,.55,mat('#d8cdb0'),x,y,0); box(9,1.6,2.5,w,x,y+.3,.55); hip(9,1.6,.9,d,x,y+.3,3.05,.85,.35)
    n=11
    for i in range(n):
        X=x-4.2+i*.84
        if abs(X-x)<1.1: continue
        cyl(.07,.07,1.6,wh,X-.42,y-.85,.55,8); arch(.56,1.45,WARM if i%2 else mat('#c98a2a',.7),X,y-.52,.55,10,.35); arch(.4,.6,mat('#3a4a40') if i%3 else WARM,X,y-.52,2.25,8,.3)
    box(9,.5,.14,t,x,y-.75,2.12); 
    box(2.6,2.7,2.9,w,x,y-.05,.55); hip(2.6,2.7,.55,d,x,y-.05,3.45,.6,.25)
    mesh([(-1.45,0,0),(1.45,0,0),(0,0,1.15)],[(0,1,2)],w,(x,y-1.45,3.4)); mesh([(-1.6,0,0),(1.6,0,0),(1.6,0,.12),(0,0,1.42),(-1.6,0,.12)],[(0,1,2,3,4)],t,(x,y-1.42,3.36))
    for k in(-.75,0,.75): arch(.58,1.7,WARM,x+k,y-1.42,.55,10,.35); arch(.42,.75,WARM,x+k,y-1.42,2.5,8,.35)
    box(2.7,.06,.12,t,x,y-1.44,2.35)
    for k in(-1.35,1.35): cyl(.1,.1,3.2,wh,x+k,y-1.42,.55,8); ball(.17,mat('#e8c45a',.8),x+k,y-1.42,3.85,1.3,1)
    box(1.8,.9,.18,wh,x,y-1.8,0); box(1.8,.6,.36,wh,x,y-1.65,0)
    palm(3.0,5.0,3.0,.1); palm(9.7,4.9,3.2,-.12)
    lamp(x,y-2.4,1.8,260); lamp(x-3,y-1.9,1.5,130); lamp(x+3,y-1.9,1.5,130)
def makassar():
    cut(-1.4,14.5); cutlights(-1.4,14.5); 
    recolor({'c:#2c3550':'#bfe0da','c:#3b2f45':'#f0e2c4','c:#2d3f3a':'#8cc4c0','c:#40342a':'#e8c8a0'})
    sea=mat('#0f5a6a',0,.08); box(46,34,.04,sea,14,22,-.5)
    for i in range(60):
        box(random.uniform(.5,1.6),.05,.02,mat('#7ad0d0',.25),random.uniform(-1,15),random.uniform(5.8,16),-.44)
    box(17,.7,.7,mat('#c8bca4'),7,4.9,-.62); 
    for i in range(18): ball(random.uniform(.25,.42),mat(random.choice(['#6a6f74','#7d8288','#585d63'])),-1+i*.9,5.5,-.35,.7,1)
    n=18
    for i in range(n): box(.12,.12,.6,mat('#f2ead8'),-1.2+i*.9,4.75,.05)
    box(16,.08,.08,mat('#f2ead8'),6.8,4.75,.6)
    for i in range(4): x=-.6+i*3.6; cyl(.05,.05,2.0,mat('#3a3d44'),x,4.75,.05,8); lantern(x,4.75,2.2,'#ffe0a0'); lamp(x,4.4,2.0,55)
    # pinisi
    X,Y=5.6,7.6; hull=mat('#7a3f22'); deck=mat('#c08a50'); sail=mat('#f4ecd8',.12)
    prof=[(-2.9,.12,1.15),(-2.2,.5,.8),(-1,.72,.62),(.4,.76,.6),(1.6,.62,.72),(2.5,.3,1.05),(3.2,.04,1.55)]
    v=[];f=[]
    for x,wd,h in prof: v+=[(x,-wd,h),(x,-wd*.45,-.55),(x,wd*.45,-.55),(x,wd,h)]
    for i in range(len(prof)-1):
        a=4*i
        for k in range(3): f.append((a+k,a+k+1,a+k+5,a+k+4))
    f+= [(0,1,2,3),(24,25,26,27)]; mesh(v,f,hull,(X,Y,0)); mesh([(x,-wd*.96,h-.1) for x,wd,h in prof]+[(x,wd*.96,h-.1) for x,wd,h in reversed(prof)],[tuple(range(14))],deck,(X,Y,0))
    vv=[];ff=[]
    for x,wd,h in prof: vv+=[(x,-wd-.02,h),(x,-wd-.02,h-.16)]
    mesh(vv,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(6)],mat('#f2ead8'),(X,Y,0))
    box(1.3,.8,.6,mat('#e8dcc0'),X-1.5,Y,.6); box(1.5,1,.08,hull,X-1.5,Y,1.2); 
    for k in(-.35,.05,.4): box(.22,.03,.25,WARM,X-1.5+k,Y-.42,.8)
    for mx,h in((-.7,4.9),(1.1,5.3)):
        cyl(.07,.04,h,mat('#8a5a30'),X+mx,Y,.4,8)
        mesh([(0,0,1.1),(-1.45,0,1.25),(-1.1,0,h*.72),(0,0,h*.82)],[(0,1,2,3)],sail,(X+mx,Y,.4),(0,0,.18)); mesh([(-.95,0,h*.75),(0,0,h*.85),(0,0,h)],[(0,1,2)],sail,(X+mx,Y,.4),(0,0,.18))
    cyl(.05,.03,1.7,mat('#8a5a30'),X+3,Y,1.3,8,(0,1.15,0))
    for a,b in((.0,2.0),(.55,3.0)): mesh([(1.2,0,4.2-a),(4.4-b*.5,0,1.7),(2.1-a*.6,0,1.35)],[(0,1,2)],sail,(X,Y,.3),(0,0,.1))
    lamp(X-1.5,Y-1.1,1.6,90); lamp(X+.6,Y-1.8,2.4,220); lamp(X+2,Y-1.4,1.0,80)
    # perahu kecil
    for bx,by in((9.8,6.4),(1.2,7.2)):
        mesh([(-1,0,.15),(-.6,-.22,0),(.6,-.22,0),(1,0,.2),(.6,.22,0),(-.6,.22,0),(-.6,0,-.45),(.6,0,-.45)],[(0,1,6),(1,2,7,6),(2,3,7),(3,4,7),(4,5,6,7),(5,0,6),(0,1,2,3,4,5)],mat('#d8553a' if bx>5 else '#3a7ac0'),(bx,by,-.1),(0,0,.3))
    palm(2.6,4.2,3.4,.16); palm(9.9,4.3,3.7,-.15)
def denpasar():
    cut(-1.4,14.5); cutlights(-1.4,14.5); plaza(-1.3,16,'#6f7a55'); notree()
    recolor({'c:#2c3550':'#c87848','c:#3b2f45':'#e2d2b0','c:#2d3f3a':'#b5653c','c:#40342a':'#d8c49a'})
    br=mat('#b5562f'); st=mat('#c9bda6'); dk=mat('#8f8674'); th=mat('#3a322c'); gd=mat('#e0b040',.4,.4); y=5.7; x=CX+.1
    box(4.6,1.9,.18,st,x,y,0); box(3.6,1.6,.18,st,x,y,.18); box(1.5,1.9,.36,dk,x,y-.4,0)
    H=[(1.35,.8),(1.12,.75),(.92,.7),(.72,.65),(.52,.55),(.32,.55)]
    for s in(-1,1):
        z=.36
        for i,(w,h) in enumerate(H):
            X=x+s*(.52+w/2); box(w,1.0-.1*i,h*.72,br,X,y,z); box(w+.14*(1),1.12-.1*i,h*.28,st,X+s*.07,y,z+h*.72); 
            if i<5: ball(.11,gd,X+s*(w/2),y-.45+.04*i,z+h+.08,1.4,1)
            z+=h
        cyl(.09,.01,.5,gd,x+s*.62,y,z,8)
        box(2.0,.5,1.0,br,x+s*(2.9),y+.2,.0); box(2.1,.62,.16,st,x+s*2.9,y+.2,1.0)
        for k in range(3): box(.3,.06,.45,st,x+s*(2.3+k*.6),y-.07,.3)
        box(.5,.5,.55,st,x+s*1.6,y-1.1,0); ball(.27,dk,x+s*1.6,y-1.1,.8,1.1,1); ball(.18,dk,x+s*1.6,y-1.15,1.2,1,1); box(.5,.45,.14,mat('#f0f0f0'),x+s*1.6,y-1.1,.55)
        # payung tedung
        cyl(.025,.025,2.1,gd,x+s*2.15,y-.95,0,6); cyl(.5,.03,.3,mat('#f0c830' if s<0 else '#f5f0e0'),x+s*2.15,y-.95,2.0,12)
    # meru
    X,Y=9.6,7.0; box(2.6,2.6,.7,st,X,Y,0); box(1.5,1.5,1.0,br,X,Y,.7)
    z=1.7
    for i in range(5):
        w=2.9-.42*i; pyr(w,w,.55,th,X,Y,z,.55); z+=.55; box(w*.42,w*.42,.28,br if i%2 else gd,X,Y,z); z+=.26
    cyl(.08,.01,.5,gd,X,Y,z,8)
    # penjor
    for px,py in((3.2,4.5),(7.9,4.5)):
        P=[(0,0,0),(0,0,2.2),(.12,-.05,3.2),(.45,-.2,4.0),(1.0,-.4,4.4),(1.5,-.6,4.2)]
        for a,b in zip(P,P[1:]):
            d=Vector(b)-Vector(a); q=d.to_track_quat('Z','Y').to_euler(); cyl(.045,.035,d.length,mat('#d8c060'),px+a[0],py+a[1],a[2],7,q)
        for i in range(6): 
            t=i/5; a=Vector(P[2]).lerp(Vector(P[5]),t); box(.05,.05,.3+.12*(i%2),mat('#f0e29a',.4),px+a.x,py+a.y,2.75+1.2*t)
        ball(.16,mat('#f0c830',1),px+1.5,py-.6,3.9,1.3,1)
    # kamboja
    for fx,fy in((-6.4,2.6),(8.2,5.2)):
        cyl(.17,.1,1.5,mat('#8a7a68'),fx,fy,0,7)
        for i in range(8):
            a=i*.79; r=.65 if i%2 else .35; ball(.45,mat('#4f8a48' if i%2 else '#3f7a40'),fx+r*math.cos(a),fy+r*math.sin(a),1.9+.25*(i%3),.6,1)
        for i in range(12): ball(.09,mat('#fff2d8',.3),fx+random.uniform(-.8,.8),fy-.3+random.uniform(-.6,.4),2.1+random.uniform(-.1,.55),.7,1)
    lamp(x,y-2.0,1.4,230); lamp(x-2.6,y-1.5,1.0,90); lamp(x+2.6,y-1.5,1.0,100); lamp(X,Y-1.9,1.9,150); lamp(x,y+.6,1.5,90,(1,.6,.3))
{'bandung':bandung,'jogja':jogja,'surabaya':surabaya,'medan':medan,'makassar':makassar,'denpasar':denpasar}[city]()
# geser seluruh bangunan kota ke kiri supaya tampil di antara gerobak & lapak martabak
DX={'makassar':-1.2}.get(city,-2.5)
for o in K.objects:
    if o.location.y>20 or (o.type=='MESH' and max(o.dimensions)>13 and o.dimensions.y>5) or o.location.x<-3: continue
    o.location.x+=DX
if city!='makassar':
    for x,y in ((10.6,5.2),(12.3,5.6),(13.6,5.0)):
        (pine if city=='bandung' else palm if city in('denpasar','medan') else lambda a,b,h=3:(cyl(.2,.14,1.5,mat('#5b3b22'),a,b,0,8),ball(1.05,mat('#2f5a34'),a,b,2.2,.85,1)))(x,y,2.8)
NAMA={'jogja':'JOGJA'}.get(city,city.upper())
bpy.ops.render.render(write_still=True)
