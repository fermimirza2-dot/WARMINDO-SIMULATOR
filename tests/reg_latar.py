import os, sys, asyncio, json
from playwright.async_api import async_playwright
# v0.26: latar malam pra-render (lukisan) + shader painterly + AO
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        fails=[]
        def check(name, ok, extra=''):
            print(('✅' if ok else '❌'), name, extra); ok or fails.append(name)
        for (W,H) in [(860,395),(390,844),(1100,395)]:
            ctx = await b.new_context(viewport={'width':W,'height':H}, device_scale_factor=1)
            await ctx.add_init_script("window.__noLogin=1;window.__noExplore=1;window.__noTips=1;window.__noRegulars=1;window.__noRival=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:3,tutorialDone:true,life:{served:120}}));}")
            pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
            await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(1000)
            await pg.evaluate("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Buka')).click()"); await pg.wait_for_timeout(4000)
            r = await pg.evaluate("""() => { const g=window.__game, bd=g.backdrop; const hid = bd.items.filter(o=>!o.layers.test(g.camera.layers)).length;
                const ao = []; g.scene.traverse(o => { if (o.isMesh && o.material && o.material.userData && o.material.userData.ao) ao.push(o); });
                return {active:bd.active, fits:bd.fits(), items:bd.items.length, hidden:hid, proxy:!!(bd.proxy&&bd.proxy.visible), quad:!!(bd.quad&&bd.quad.visible), tex:!!bd.tex, ao:ao.length, calls:g.renderer.info.render.calls} }""")
            if W == 1100:
                check(f'{W}x{H}: layar super lebar → 3D biasa', not r['active'] and not r['fits'], json.dumps(r))
            else:
                check(f'{W}x{H}: latar lukisan aktif', r['active'] and r['quad'] and r['proxy'] and r['tex'], json.dumps(r))
                check(f'{W}x{H}: objek latar asli disembunyikan', r['hidden'] == r['items'] and r['items'] > 50)
                check(f'{W}x{H}: AO Blender terpakai', r['ao'] > 10)
            # pelanggan tetap tertutup proxy (bukan di atas latar): cek depth via raycast proxy ada
            # matikan → kembali 3D
            await pg.evaluate("() => { window.__noPaintedBg = 1 }"); await pg.wait_for_timeout(400)
            off = await pg.evaluate("() => { const g=window.__game, bd=g.backdrop; return {active:bd.active, shown: bd.items.filter(o=>o.layers.test(g.camera.layers)).length, n: bd.items.length} }")
            if W != 1100: check(f'{W}x{H}: bisa kembali ke 3D', not off['active'] and off['shown'] == off['n'])
            check(f'{W}x{H}: tanpa error JS', not errs, str(errs[:2]))
            await ctx.close()
        await b.close(); sys.exit(1 if fails else 0)
asyncio.run(main())
