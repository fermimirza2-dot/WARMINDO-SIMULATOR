import os, sys, asyncio, json
from playwright.async_api import async_playwright
# v0.27: nongkrong pangkalan & pos kamling, minigame timbangan pasar, peta & popup kecil
SEED = "window.__noLogin=1;window.__noTips=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:200000,rating:4.0,day:3,tutorialDone:true,exploreTipSeen:true,energy:50,life:{served:60}}));}"
async def main():
    W, H = int(os.environ.get('VW', 860)), int(os.environ.get('VH', 395))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':W,'height':H}, device_scale_factor=2)
        await ctx.add_init_script(SEED)
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev = lambda js: pg.evaluate(js)
        fails=[]
        def check(name, ok, extra=''):
            print(('✅' if ok else '❌'), name, extra); ok or fails.append(name)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000)
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(2500)
        await ev("() => { const e=window.__game.explore; if (e.wake) { e.wake.t = 99; } }"); await pg.wait_for_timeout(1500)
        for _ in range(3):
            await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(500)
        st = await ev("() => [window.__game.state, window.__game.explore.active, window.__game.camera.zoom]")
        check('mode jelajah aktif, zoom out (≤1.05)', st[1] and st[2] <= 1.05, str(st))
        X = "window.__game.explore"
        async def goto(zone, x, z):
            await ev(f"() => {{ const e={X}; const Z=(window.__zones||null); e.goZone(e.zoneAt({x}), 'spawn', null); }}"); await pg.wait_for_timeout(1500)
            await ev(f"() => {{ const e={X}; e.hero.group.position.set({x},0,{z}); }}"); await pg.wait_for_timeout(700)
        # --- nongkrong pangkalan ---
        await goto('ojek', -16.3, 1.35)
        lbl = await ev("() => document.getElementById('actBtn').textContent")
        check('tombol duduk muncul di pangkalan', 'Duduk' in lbl, lbl)
        await ev(f"() => {{ {X}.econ.energy = 40; }}")
        e0 = await ev(f"() => [{X}.econ.energy, {X}.clock.hour]")
        await ev("() => document.getElementById('actBtn').click()")
        for _ in range(60):
            if await ev(f"() => {X}.clock.hour") > e0[1] + 0.35: break
            await pg.wait_for_timeout(500)
        s1 = await ev(f"() => ({{sit: !!{X}.sit, anim: {X}.hero.anim, e: {X}.econ.energy, h: {X}.clock.hour, lbl: document.getElementById('actBtn').textContent}})")
        check('duduk nongkrong (anim sit)', s1['sit'] and s1['anim'] == 'sit', json.dumps(s1))
        check('waktu berjalan & tenaga pulih', s1['h'] > e0[1] + 0.3 and s1['e'] > e0[0], f"{e0} -> {s1['e']},{s1['h']:.2f}")
        check('tombol berdiri', 'Berdiri' in s1['lbl'])
        await pg.screenshot(path='/tmp/warmindo-qa-nk1.png')
        await ev("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(500)
        check('berdiri lagi', await ev(f"() => !{X}.sit"))
        # --- pos kamling ---
        await ev(f"() => {{ {X}.hero.group.position.set(-12.0,0,-1.8); }}"); await pg.wait_for_timeout(700)
        lbl = await ev("() => document.getElementById('actBtn').textContent")
        check('tombol pos kamling', 'Kamling' in lbl, lbl)
        await ev("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(3500)
        k = await ev(f"() => ({{sit: {X}.sit && {X}.sit.id, y: {X}.hero.group.position.y}})")
        check('nongkrong di bale pos kamling', k['sit'] == 'kamling' and k['y'] > 0.3, json.dumps(k))
        await pg.screenshot(path='/tmp/warmindo-qa-nk2.png')
        await ev("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(400)
        # --- minigame timbangan pasar ---
        await goto('pasar', -31.9, -1.2)
        lbl = await ev("() => document.getElementById('actBtn').textContent")
        check('tombol bantu timbang', 'Timbang' in lbl, lbl)
        await ev("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(600)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }")
        for _ in range(60):
            d = await ev("() => window.__mgDbg && window.__mgDbg()")
            if d and d['started']: break
            await pg.wait_for_timeout(300)
        for r in range(5):
            d = await ev("() => window.__mgDbg && window.__mgDbg()")
            if not d: break
            need = d['target'] - d['sum']
            for w, key in [(250,'kentang'),(150,'tomat'),(100,'bawang'),(50,'cabai')]:
                while need >= w:
                    await ev(f"() => document.querySelector('#mg [data-i=\"{key}\"]').dispatchEvent(new PointerEvent('pointerdown', {{bubbles:true}}))"); need -= w
            await ev("() => document.querySelector('#mg [data-a=\"ok\"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}))"); await pg.wait_for_timeout(250)
        d = await ev("() => window.__mgDbg && window.__mgDbg()")
        check('timbangan: 5 pesanan pas', d and d['perfect'] >= 5, json.dumps(d))
        await pg.screenshot(path='/tmp/warmindo-qa-nk3.png')
        await ev("() => document.querySelector('#mg .mgX').click()"); await pg.wait_for_timeout(900)
        h2 = await ev("() => (document.querySelector('#modal.show h2')||{}).textContent")
        check('hasil timbangan', 'Timbangan' in (h2 or ''), h2)
        check('diskon pasar aktif', await ev(f"() => !!{X}.flags.diskonPasar"))
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(500)
        # --- peta (popup kecil) ---
        await ev(f"() => {X}.openMap()"); await pg.wait_for_timeout(500)
        mh = await ev("() => { const c=document.getElementById('modalCard'); const r=c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), innerWidth, innerHeight] }")
        check('peta muat di layar', mh[1] <= mh[3] and mh[0] <= mh[2] * 0.75, str(mh))
        await pg.screenshot(path='/tmp/warmindo-qa-nk4.png')
        check('tanpa error JS', not errs, str(errs[:2]))
        await b.close(); sys.exit(1 if fails else 0)
asyncio.run(main())
