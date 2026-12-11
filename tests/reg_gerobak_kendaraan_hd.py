# v0.33: gerobak HD menggantikan gerobak lama (tema Klasik), tema lain kembali ke gerobak lama;
# kendaraan HD (angkot/bajaj/becak/mobil/van/motor) termuat & dipakai lalu lintas
import asyncio
from playwright.async_api import async_playwright
async def main():
    fails=[]
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390})
        await ctx.add_init_script("window.__noLogin=1;window.__noExplore=1;window.__noTips=1;window.__noRegulars=1;window.__noRival=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:3,tutorialDone:true,life:{served:120}}));}")
        pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(n, ok, x=''):
            print(('✅' if ok else '❌'), n, x); ok or fails.append(n)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Buka')).click()"); await pg.wait_for_timeout(3000)
        await pg.wait_for_function("() => window.__game.world.cartHDActive === true", timeout=40000, polling=500)
        w = await pg.evaluate("() => { const w=window.__game.world; let tri=0; w.cartHD.traverse(o=>{ if(o.isMesh) tri+=o.geometry.index?o.geometry.index.count/3:0; }); return [w.cartHD.visible, w.cartOld.visible, w.gasTank.visible, Math.round(tri)]; }")
        check('gerobak HD tampil, gerobak lama & gas lama sembunyi', w[0] and not w[1] and not w[2], str(w))
        check('gerobak HD ≤ 45 rb segitiga', 0 < w[3] <= 45000, str(w[3]))
        st = await pg.evaluate("() => { const k=['racik','minum','kompor']; let n=0; window.__game.world.cart.traverse(o=>{ if(o.userData && k.includes(o.userData.tap)) n++; }); return n; }")
        t = await pg.evaluate("async () => { const g=window.__game; const s=await import('/www/js/skins.js'); g.econ.skin='sultan'; s.applySkin(g); const a=[g.world.cartHD.visible, g.world.cartOld.visible]; g.econ.skin='klasik'; s.applySkin(g); return a.concat([g.world.cartHD.visible]); }")
        check('tema Sultan → gerobak lama, balik Klasik → HD', t == [False, True, True], str(t))
        await pg.wait_for_function("async () => { const P=await import('/www/js/props3d.js'); return ['angkot','bajaj','becak','mobil','van','motor'].every(n=>P.hasVehicleHD(n)); }", timeout=40000, polling=1000)
        check('6 kendaraan HD termuat', True)
        v = await pg.evaluate("""() => { const T=window.__game.traffic; const VC=T.vehicles[0].constructor; const out={};
            for (const t of ['bajaj','becak']) { const v=new VC(T,t,1); out[t]=[v.group.userData.hd||'old', Math.round(v.len*100)/100, v.wheels.length]; T.scene.remove(v.group); }
            return out; }""")
        check('bajaj & becak lalu lintas pakai model HD', v['bajaj'][0]=='bajaj' and v['becak'][0]=='becak', str(v))
        check('panjang kendaraan HD wajar (0.8–6 m)', all(0.8 < v[k][1] < 6 for k in v), str(v))
        await pg.wait_for_timeout(3000)
        check('tanpa error JS', not errs, str(errs[:2]))
        await b.close()
    print('HASIL:', 'LULUS' if not fails else 'GAGAL '+str(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
