import os, sys
import asyncio
from playwright.async_api import async_playwright
# v0.23: tutup sementara / buka lagi / selesai jualan lebih awal
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':860,'height':395}, device_scale_factor=2)
        await ctx.add_init_script("window.__noLogin=1;window.__noExplore=1;window.__noTips=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:200000,rating:4.0,day:5,tutorialDone:true,life:{served:60,earned:900000}}));}")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        h2=lambda: ev("() => (document.querySelector('#modal.show h2')||{}).textContent")
        fails=[]
        def check(name, ok):
            print(('✅' if ok else '❌'), name); ok or fails.append(name)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        for _ in range(3):
            await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(900)
        check('malam berjalan', await ev("() => window.__game.state") == 'playing')
        await pg.wait_for_timeout(4000)
        n0 = await ev("() => window.__game.customers.list.length")
        # buka dialog tutup
        await ev("() => document.getElementById('btnOpenClose').click()"); await pg.wait_for_timeout(500)
        check('dialog tutup muncul', 'Tutup warung' in (await h2() or ''))
        await pg.screenshot(path='/tmp/warmindo-qa-tutup1.png')
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('sementara')).click()"); await pg.wait_for_timeout(400)
        g = await ev("() => ({st:window.__game.state, shut:window.__game.customers.shut, ic:(document.querySelector('#btnOpenClose img')||{}).alt||document.getElementById('btnOpenClose').textContent, h:window.__game.clock.hour})")
        check('tutup sementara aktif', g['st']=='playing' and g['shut'] and g['ic']=='🔓')
        await ev("() => { const c=window.__game.customers; c.list.filter(x=>['waiting','queued','toQueue','arriving'].includes(x.state)).forEach(x=>c.startLeaving(x,0.1)); }")
        await pg.wait_for_timeout(6000)
        g2 = await ev("() => ({n:window.__game.customers.list.filter(x=>x.state==='arriving').length, h:window.__game.clock.hour})")
        check('tidak ada pelanggan baru saat tutup', g2['n']==0)
        check('waktu dipercepat', g2['h']-g['h'] > 0.0)
        await pg.screenshot(path='/tmp/warmindo-qa-tutup2.png')
        # buka lagi
        await ev("() => document.getElementById('btnOpenClose').click()"); await pg.wait_for_timeout(300)
        check('buka lagi', not await ev("() => window.__game.customers.shut") and (await h2()) is None)
        await pg.wait_for_timeout(7000)
        check('pelanggan datang lagi', await ev("() => window.__game.customers.list.length") > 0)
        # selesai jualan lebih awal
        await ev("() => document.getElementById('btnOpenClose').click()"); await pg.wait_for_timeout(400)
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Selesai jualan')).click()"); await pg.wait_for_timeout(500)
        check('state closing', await ev("() => window.__game.state") in ('closing','summary'))
        for _ in range(30):
            if await ev("() => window.__game.state") == 'summary': break
            await pg.wait_for_timeout(500)
        check('rekap muncul', await ev("() => window.__game.state") == 'summary')
        check('catatan tutup awal', 'Tutup awal' in (await ev("() => document.querySelector('#modal.show').textContent")))
        await pg.screenshot(path='/tmp/warmindo-qa-tutup3.png')
        check('hari maju', await ev("() => window.__game.econ.day") == 6)
        check('no js errors', not errs); print(errs)
        await b.close()
        sys.exit(1 if fails else 0)
asyncio.run(main())
