import os, sys, asyncio, json
from playwright.async_api import async_playwright
# v0.41: 11 efek visual (vfxmat.js + vfx.js)
JS = """async () => { const g=window.__game, R=g.renderer, gl=R.getContext(), V=g.vfx, out={}; R.setAnimationLoop(null);
  const M = await import('/www/js/vfxmat.js'), f=(n=3)=>{ for(let i=0;i<n;i++){ g.backdrop.update(); V.update(0.016); V.render(); } };
  const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight, grab=()=>{ V.render(); const p=new Uint8Array(W*H*4); gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p); return p; };
  const diff=(a,b)=>{ let s=0; for(let i=0;i<a.length;i+=4) s+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]); return s/(a.length/4*3); };
  g.applyGfx('tinggi'); g.weather.set('deras',true); V.cut=0; V.wet=1; f(6);
  out.level=M.VFX.level; out.noise=!!(M.U.uVN.value&&M.U.uVN.value.image.width===256); out.key=g.world.hemi&&[...R.info.programs].some(p=>/-v2/.test(p.cacheKey));
  out.moon=g.world.moon.castShadow; out.shad=V.shad.visible; out.refl=V.refl&&V.hasRefl; out.aces=R.toneMapping===4;
  const u=V.mat.uniforms, base=grab(); let a=0; for(let i=3;i<base.length;i+=4) if(base[i]<250) a++; out.alpha=a;
  const y=u.uK.value.y; u.uK.value.y=0; out.dRefl=diff(base,grab()); u.uK.value.y=y;
  const z=u.uK.value.z; u.uK.value.z=0; out.dAO=diff(base,grab()); u.uK.value.z=z;
  V.shad.visible=false; out.dShadow=diff(base,grab()); V.shad.visible=true;
  V.cut=2; const r=V.refl; out.dBloom=diff(base,grab()); V.cut=0; V.refl=r;
  const rim=M.U.uVRim.value.clone(); M.U.uVRim.value.setRGB(0,0,0); out.dRim=diff(base,grab()); M.U.uVRim.value.copy(rim);
  g.weather.set('cerah',true); V.wet=0.08; f(8); out.dryNoRefl=!V.refl;
  g.applyGfx('sedang'); f(4); out.sedang=M.VFX.level; g.applyGfx('rendah'); f(3); out.rendah=M.VFX.level; out.lowMoon=g.world.moon.castShadow; out.lowPud=V.pud.visible||V.shad.visible; out.lowCalls=R.info.render.calls;
  g.applyGfx('tinggi'); f(3); out.back=M.VFX.level===2&&g.world.moon.castShadow; out.cut=[V.degrade(),V.degrade(),V.degrade()]; f(2);
  out.gl=gl.getError(); return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        fails=[]
        def check(n, ok, x=''): print(('✅' if ok else '❌'), n, x); ok or fails.append(n)
        ctx = await b.new_context(viewport={'width':860,'height':395})
        await ctx.add_init_script("window.__noLogin=1;window.__noExplore=1;window.__noTips=1;localStorage.setItem('warmindo-gfx','tinggi');localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:3,tutorialDone:true,life:{served:120}}));")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' or 'shader' in m.text.lower() and 'error' in m.text.lower() else None)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=60000); await pg.wait_for_timeout(6000)
        r = await pg.evaluate(JS); print(json.dumps(r))
        check('noise, bahan & ACES aktif', r['level']==2 and r['noise'] and r['key'] and r['aces'])
        check('bayangan bulan malam', r['moon'] and r['shad'] and r['dShadow']>0.02, r['dShadow'])
        check('pantulan saat hujan', r['refl'] and r['dRefl']>0.3, r['dRefl']); check('AO lantai', r['dAO']>0.02, r['dAO'])
        check('bloom', r['dBloom']>0.2, r['dBloom']); check('rim', r['dRim']>0.02, r['dRim'])
        check('kanvas tetap buram (alpha)', r['alpha']==0, r['alpha']); check('malam kering tanpa pantulan', r['dryNoRefl'])
        check('Sedang/Hemat/Tinggi bisa diganti', r['sedang']==1 and r['rendah']==0 and not r['lowMoon'] and not r['lowPud'] and r['back'])
        check('HP lambat: lepas 2 tahap', r['cut']==[True,True,False]); check('tanpa error GL/JS', r['gl']==0 and not errs, str(errs[:3]))
        await b.close(); sys.exit(1 if fails else 0)
asyncio.run(main())
