import os
import asyncio, sys
from playwright.async_api import async_playwright
SAVE="localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:3.5,day:3,owned:['kornet'],tutorialDone:true}));"
async def main():
    traffic = 'traffic' in sys.argv
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390})
        await ctx.add_init_script("window.__noLogin=1;" + ("" if traffic else "window.__noTraffic=1;") + SAVE)
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        X="window.__game.explore"
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await ev("() => document.querySelector('.mBtn.primary').click()"); await pg.wait_for_timeout(5500)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(300)
        h2 = lambda: ev("() => (document.querySelector('#modal.show h2')||{}).textContent")
        body = lambda: ev("() => ((document.querySelector('#modal.show .lead')||{}).textContent||'').slice(0,110)")
        click = lambda txt: ev(f"() => {{ const b=[...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes({txt!r})); if(b){{b.click(); return true}} return false; }}")
        ok = lambda: ev("() => { const b=document.querySelector('#modal.show .mBtn.primary'); b && b.click(); }")
        async def at(x, z, room=False):
            if room and not await ev(f"() => {X}.inRoom"): await ev(f"() => {X}.enterRoom()")
            if not room and await ev(f"() => {X}.inRoom"): await ev(f"() => {X}.exitRoom()")
            await ev(f"() => {{ {X}.econ.energy = 100; {X}.clock.hour = 9; const p={X}.hero.group.position; p.set({x},0,{z}); {X}.snapCamera(); }}")
            await pg.wait_for_timeout(500)
            return await ev("() => { const a=document.getElementById('actBtn'); return a.hidden ? null : a.textContent; }")
        async def act():
            await pg.keyboard.press('e'); await pg.wait_for_timeout(600)
        R = {}
        # ---- ruang kamar
        rm = await ev(f"() => {X}.room")
        for key, lbl in [('dispenser','Minum'),('meja','Cek HP'),('bed','Tidur')]:
            l = await at(rm[key]['x'], rm[key]['z'], True)
            if not l or lbl not in l: R[lbl]=f'TOMBOL: {l}'; continue
            await act(); R[lbl] = ('ok', await h2()); 
            if lbl=='Tidur': print('  tidur btns', await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].map(b=>b.textContent)")); await pg.keyboard.press('Escape')
            else: await ok()
            await pg.wait_for_timeout(300)
        # ---- warung
        l = await at(0.6, 3.6); await act(); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); R['warung'] = (l, 'setelah Esc:', await ev("() => window.__game.state"), await h2()); await pg.wait_for_timeout(300)
        # ---- ayam
        l = await at(-31, 1.6)
        if l and 'Ayam' in l:
            await act(); await click('Kejar')
            for i in range(60):
                if not await ev(f"() => !!{X}.ayam"): break
                await ev(f"() => {{ const c={X}.chicken.position, p={X}.hero.group.position; p.set(c.x-0.4, 0, c.z); }}")
                await pg.wait_for_timeout(250)
            await pg.wait_for_timeout(600); R['ayam'] = (await h2(), await body()); await ok()
        else: R['ayam'] = f'TOMBOL: {l}'
        # ---- lapak + tawar + bayar
        l = await at(-34, -1.4)
        await act(); h = await h2()
        print('  lapak', l, h, R)
        await ev("() => { const b=document.querySelector('#modal.show [data-p]'); b && b.click(); }"); await pg.wait_for_timeout(300)
        hag = await ev("() => { const b=document.getElementById('gHaggle'); if(b && !b.disabled){ b.click(); return true } return false }"); await pg.wait_for_timeout(400)
        if hag:
            print('  hag btns', await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].map(b=>b.textContent)"))
            for k in range(4):
                if await click('Deal'): break
                await click('Tawar'); await pg.wait_for_timeout(500)
            await pg.wait_for_timeout(400)
            print('  after deal', await h2(), await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].map(b=>b.textContent)"))
        await click('Bayar'); await pg.wait_for_timeout(400)
        R['lapak'] = (l, h, 'tawar' if hag else 'no-haggle', await h2(), await ev(f"() => {X}.econ.stock.telur"))
        if await ev("() => !!document.querySelector('#modal.show')"): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # ---- ojek
        l = await at(-15.6, 2.7)
        await act(); h=await h2(); await click('Gas')
        dest = await ev(f"() => {X}.ride && {{x:{X}.ride.d.x, z:{X}.ride.d.z}}")
        if dest:
            for k in range(10):
                await ev(f"() => {{ const p={X}.hero.group.position; p.x += ({dest['x']}-p.x)*0.35; p.z += ({dest['z']}-p.z)*0.35; }}"); await pg.wait_for_timeout(200)
            await ev(f"() => {{ const p={X}.hero.group.position; p.set({dest['x']},0,{dest['z']}); }}"); await pg.wait_for_timeout(800)
        R['ojek'] = (l, h, await h2(), await body()); await ok(); await pg.wait_for_timeout(300)
        await ev(f"() => {{ const p={X}.hero.group.position; window.__px=p.x; }}")
        await pg.keyboard.down('d'); await pg.wait_for_timeout(1200); await pg.keyboard.up('d'); await pg.keyboard.down('a'); await pg.wait_for_timeout(1200); await pg.keyboard.up('a')
        print('  bisa gerak setelah ojek?', await ev(f"() => [window.__px.toFixed(1), {X}.hero.group.position.x.toFixed(1), {X}.hero.group.position.z.toFixed(1)]"))
        print('  zona setelah ojek', await ev(f"() => {X}.zone.id"), await ev(f"() => {X}.hero.group.position.x.toFixed(1)"))
        # ---- gosip
        l = await at(-17.1, 2.0); await act(); R['gosip']=(l, await h2()); await ok(); await pg.wait_for_timeout(300)
        # ---- nenek
        await ev(f"() => {{ {X}.nenekAt.hour = 8; }}")
        l = await at(-4.6, 3.9)
        if l and 'Nenek' in l:
            await act(); await click('Ayo')
            for z in [5,6,7,8,9,10,10.8,11.2]:
                await ev(f"() => {{ {X}.hero.group.position.set(-4.6, 0, {z}); }}"); await pg.wait_for_timeout(450)
            for i in range(40):
                if not await ev(f"() => !!{X}.escort"): break
                await pg.wait_for_timeout(250)
            await pg.wait_for_timeout(500); R['nenek']=(await h2(), await body()); await ok()
        else: R['nenek']=f'TOMBOL: {l}'
        # ---- brosur
        l = await at(36, 4.7)
        if l and 'Brosur' in l:
            await act(); await click('Mulai')
            n = await ev(f"() => {X}.warga.length")
            for i in range(n):
                await ev(f"() => {{ const q={X}.warga[{i}].c.group.position; {X}.hero.group.position.set(q.x+0.5,0,q.z); }}"); await pg.wait_for_timeout(500)
            await pg.wait_for_timeout(800); R['brosur']=(await h2(), await body(), await ev(f"() => [{X}.brosur && {X}.brosur.got.size, {X}.flags.brosur, window.__game.townBuff]")); await ok()
        else: R['brosur']=f'TOMBOL: {l}'
        # ---- bakso (butuh lalu lintas)
        if traffic:
            for i in range(60):
                v = await ev("() => { const v=window.__game.traffic.vehicles.find(v=>v.type==='bakso'); return v && {x:v.x,z:v.z}; }")
                if v: break
                await pg.wait_for_timeout(500)
            if v:
                await ev(f"() => {{ const v=window.__game.traffic.vehicles.find(v=>v.type==='bakso'); v.stopT=10; }}")
                l = await at(v['x'], v['z']-0.9)
                await act(); h=await h2(); await click('Beli'); await pg.wait_for_timeout(400)
                R['bakso']=(l, h, await ev(f"() => {X}.econ.energy"))
            else: R['bakso']='gerobak bakso tak muncul 30 dtk'
        NEED_H2 = {'Cek HP','Tidur','ayam','gosip','nenek','ojek'}
        def bad(k, v):
            if isinstance(v, str): return True
            if k in NEED_H2 and k != 'ojek' and not v[1 if k in ('Cek HP','Tidur') else 0]: return True
            return False
        fails = [k for k,v in R.items() if bad(k,v)]
        if R.get('brosur') and not R['brosur'][2][1]: fails.append('brosur')
        if R.get('lapak') and R['lapak'][4] is None: fails.append('lapak')
        for k,v in R.items(): print(('❌' if k in fails else '✅'), k, v)
        print('errs', errs)
        await b.close()
        if fails or errs: sys.exit(1)
asyncio.run(main())
