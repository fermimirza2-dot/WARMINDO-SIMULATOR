import os, asyncio, sys, time
from playwright.async_api import async_playwright
SAVE="localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:3.5,day:4,owned:[],tutorialDone:true,exploreTipSeen:true}));"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2)
        await ctx.add_init_script("window.__noLogin=1;window.__noTraffic=1;window.__noTips=1;"+SAVE)
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        X="window.__game.explore"
        h2 = lambda: ev("() => (document.querySelector('#modal.show h2')||{}).textContent")
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await pg.click('.mBtn.primary'); await pg.wait_for_timeout(5000)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }")
        await ev(f"() => {X}.exitRoom()"); await pg.wait_for_timeout(400)
        # ---- sasana tinju
        await ev(f"() => {{ {X}.econ.energy=100; {X}.clock.hour=9; {X}.hero.group.position.set(44.2,0,2.6); {X}.snapCamera(); }}"); await pg.wait_for_timeout(800)
        await pg.screenshot(path='/tmp/warmindo-qa-sasana.png')
        lbl = await ev("() => document.getElementById('actBtn').hidden ? null : document.getElementById('actBtn').textContent")
        print('tombol', lbl); assert lbl and 'Tinju' in lbl
        await pg.keyboard.press('e'); await pg.wait_for_timeout(500)
        t0=time.time(); shot=False
        while time.time()-t0 < 90:
            d = await ev("() => window.__mgDbg ? window.__mgDbg() : null")
            if not d:
                if not await ev("() => document.getElementById('mg').classList.contains('show')"): break
                await pg.wait_for_timeout(100); continue
            if d['started']:
                if d['state']=='wind': await pg.keyboard.press('ArrowRight' if d['side']<0 else 'ArrowLeft')
                elif d['state']=='open': await pg.keyboard.press(' ')
                if not shot and d['state']=='open': await pg.screenshot(path='/tmp/warmindo-qa-tinju.png'); shot=True
            await pg.wait_for_timeout(40)
        await pg.wait_for_timeout(800)
        r = (await h2(), await ev("() => (document.querySelector('#modal.show .lead')||{}).textContent"))
        print('tinju', r); assert r[0], 'hasil tinju tidak muncul'
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(400)
        # ---- sewa motor
        await ev(f"() => {{ {X}.hero.group.position.set(-14.4,0,1.8); {X}.snapCamera(); }}"); await pg.wait_for_timeout(600)
        lbl = await ev("() => document.getElementById('actBtn').hidden ? null : document.getElementById('actBtn').textContent")
        print('tombol', lbl); assert lbl and 'Sewa' in lbl, lbl
        m0 = await ev(f"() => {X}.econ.money")
        await pg.keyboard.press('e'); await pg.wait_for_timeout(400)
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(500)
        st = await ev(f"() => [!!{X}.ride, {X}.ride && {X}.ride.free, {m0} - {X}.econ.money]")
        print('sewa', st); assert st[0] and st[1] and st[2] == 6000
        await pg.keyboard.down('d'); await pg.wait_for_timeout(2500); await pg.keyboard.up('d'); await pg.wait_for_timeout(300)
        z = await ev(f"() => [{X}.hero.group.position.x.toFixed(1), document.getElementById('actBtn').textContent]")
        print('setelah keliling', z); assert 'Turun' in z[1]
        await pg.keyboard.press('e'); await pg.wait_for_timeout(600)
        st = await ev(f"() => [!!{X}.ride, {X}.zone.id, {X}.hero.anim]")
        print('turun', st); assert not st[0]
        print('errs', errs); await b.close()
        if errs: sys.exit(1)
asyncio.run(main())
