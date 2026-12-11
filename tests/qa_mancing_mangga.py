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
        lead = lambda: ev("() => (document.querySelector('#modal.show .lead')||{}).textContent")
        ok = lambda: ev("() => { const b=document.querySelector('#modal.show .mBtn.primary'); b && b.click(); }")
        dbg = lambda: ev("() => window.__mgDbg ? window.__mgDbg() : null")
        mgOpen = lambda: ev("() => document.getElementById('mg').classList.contains('show')")
        async def go(x, z, want, shot):
            await ev(f"() => {{ {X}.econ.energy=100; {X}.clock.hour=9; {X}.hero.group.position.set({x},0,{z}); {X}.snapCamera(); }}"); await pg.wait_for_timeout(700)
            await pg.screenshot(path=f'/tmp/warmindo-qa-{shot}.png')
            lbl = await ev("() => document.getElementById('actBtn').hidden ? null : document.getElementById('actBtn').textContent")
            print('tombol', lbl); assert lbl and want in lbl, lbl
            await pg.keyboard.press('e'); await pg.wait_for_timeout(500)
            for i in range(120):
                d = await dbg()
                if d and d['started']: return
                await pg.wait_for_timeout(150)
            raise AssertionError('minigame tidak mulai')
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await pg.click('.mBtn.primary'); await pg.wait_for_timeout(5000)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }")
        await ev(f"() => {X}.exitRoom()"); await pg.wait_for_timeout(400)
        # server uji lambat (swiftshader): persingkat waktu main agar tes selesai wajar
        await ev("async () => { const m = await import('/www/js/config.js'); m.ACTIVITY.mancing.time = 22; m.ACTIVITY.mangga.time = 20; }")
        # ---- MANCING
        await go(-21, 1.7, 'Mancing', 'empang')
        holding=False; t0=time.time(); shot=False
        while time.time()-t0 < 200:
            d = await dbg()
            if not d:
                if not await mgOpen(): break
                await pg.wait_for_timeout(100); continue
            ph = d['phase']
            if ph == 'aim' and 0.55 < d['pow'] < 0.8: await pg.keyboard.press(' ')
            elif ph == 'bite': await pg.keyboard.press(' ')
            elif ph == 'reel':
                if not shot: await pg.screenshot(path='/tmp/warmindo-qa-mancing.png'); shot=True
                if d['tension'] < 0.5 and not holding: await pg.keyboard.down(' '); holding=True
                elif d['tension'] > 0.62 and holding: await pg.keyboard.up(' '); holding=False
            elif holding: await pg.keyboard.up(' '); holding=False
            await pg.wait_for_timeout(30)
        if holding: await pg.keyboard.up(' ')
        await pg.wait_for_timeout(800)
        r = (await h2(), await lead()); print('mancing', r); assert r[0], 'hasil mancing tidak muncul'
        await ok(); await pg.wait_for_timeout(400)
        # ---- MANGGA
        await go(24.6, 0.4, 'Mangga', 'pohon')
        rc = await ev("() => { const r=document.querySelector('#mg canvas').getBoundingClientRect(); return {x:r.left,y:r.top}; }")
        t0=time.time(); shot=False
        while time.time()-t0 < 150:
            d = await dbg()
            if not d:
                if not await mgOpen(): break
                await pg.wait_for_timeout(100); continue
            ripe=[f for f in d['fruits'] if f['ripe'] and ((f['x']-d['nest']['x'])**2+(f['y']-d['nest']['y'])**2) > 70**2]
            if ripe:
                f=ripe[0]; await pg.mouse.move(rc['x']+f['x'], rc['y']+f['y']); await pg.mouse.down(); await pg.wait_for_timeout(500); await pg.mouse.up()
                if not shot: await pg.screenshot(path='/tmp/warmindo-qa-mangga.png'); shot=True
            else: await pg.mouse.move(rc['x']+200, rc['y']+300); await pg.wait_for_timeout(200)
        await pg.wait_for_timeout(800)
        r = (await h2(), await lead()); print('mangga', r); assert r[0], 'hasil mangga tidak muncul'
        await ok(); await pg.wait_for_timeout(400)
        # ---- AYAM bisa diulang
        lbl = None
        await ev(f"() => {{ {X}.hero.group.position.set(-31,0,1.6); {X}.snapCamera(); }}"); await pg.wait_for_timeout(600)
        for k in range(2):
            await pg.keyboard.press('e'); await pg.wait_for_timeout(400)
            await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Kejar')).click()")
            for i in range(60):
                if not await ev(f"() => !!{X}.ayam"): break
                await ev(f"() => {{ const c={X}.chicken.position, p={X}.hero.group.position; p.set(c.x-0.4, 0, c.z); }}"); await pg.wait_for_timeout(250)
            await pg.wait_for_timeout(600); hh = await h2(); print('ayam', k+1, hh, (await lead())[-40:]); assert hh
            await ok(); await pg.wait_for_timeout(500)
            await ev(f"() => {{ {X}.hero.group.position.set(-31,0,1.6); {X}.snapCamera(); }}"); await pg.wait_for_timeout(600)
        print('errs', errs); await b.close()
        if errs: sys.exit(1)
asyncio.run(main())
