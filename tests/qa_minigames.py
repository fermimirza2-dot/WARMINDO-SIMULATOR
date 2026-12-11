import os
import asyncio, json, time, sys
from playwright.async_api import async_playwright
SAVE="localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:3.5,day:3,owned:[],tutorialDone:true}));"
async def main():
    only = sys.argv[1:] 
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390})
        await ctx.add_init_script("window.__noLogin=1;window.__noTraffic=1;"+SAVE)
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        X="window.__game.explore"
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await ev("() => document.querySelector('.mBtn.primary').click()"); await pg.wait_for_timeout(5500)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(300)
        dbg = lambda: ev("() => window.__mgDbg ? window.__mgDbg() : null")
        h2 = lambda: ev("() => (document.querySelector('#modal.show h2')||{}).textContent")
        lead = lambda: ev("() => (document.querySelector('#modal.show .lead')||{}).textContent")
        ok = lambda: ev("() => { const b=document.querySelector('#modal.show .mBtn.primary'); b && b.click(); }")
        async def rect():
            return await ev("() => { const r=document.querySelector('#mg canvas').getBoundingClientRect(); return {x:r.left,y:r.top}; }")
        async def trigger(label_part, x, z, room=False):
            if room and not await ev(f"() => {X}.inRoom"): await ev(f"() => {X}.enterRoom()")
            if not room and await ev(f"() => {X}.inRoom"): await ev(f"() => {X}.exitRoom()")
            await ev(f"() => {{ {X}.energy = 100; {X}.econ.energy = 100; const p={X}.hero.group.position; p.set({x},0,{z}); {X}.snapCamera(); }}")
            await pg.wait_for_timeout(400)
            lbl = await ev("() => { const a=document.getElementById('actBtn'); return a.hidden ? null : a.textContent; }")
            if not lbl or label_part not in lbl: return f'TOMBOL SALAH: {lbl}'
            await pg.keyboard.press('e'); await pg.wait_for_timeout(500)
            shown = await ev("() => document.getElementById('mg') && document.getElementById('mg').classList.contains('show')")
            if not shown: return f'TIDAK TERBUKA (state {await ev("() => window.__game.state")}, modal {await h2()})'
            for i in range(120):
                d = await dbg()
                if d and d.get('started'): return 'ok'
                await pg.wait_for_timeout(150)
            return 'TIDAK MULAI'
        async def finish(maxs=60):
            for i in range(maxs*4):
                if not await ev("() => document.getElementById('mg').classList.contains('show')"): break
                await pg.wait_for_timeout(250)
            await pg.wait_for_timeout(400)
            r = (await h2(), await lead()); await ok(); await pg.wait_for_timeout(300); return r
        R = await ev(f"() => {X}.room")
        results = {}
        # ---------- SENAM
        if not only or 'senam' in only:
            st = await trigger('Senam', R['karpet']['x'], R['karpet']['z'], True)
            if st=='ok':
                rc = await rect(); pressed=set(); t0=time.time()
                while time.time()-t0 < 60:
                    d = await dbg()
                    if not d: break
                    for n in d['notes']:
                        k = round(n['x'])
                        if abs(n['x']-d['tx']) < d['win']*0.55:
                            key = {'up':'ArrowUp','down':'ArrowDown','left':'ArrowLeft','right':'ArrowRight'}[n['dir']]
                            await pg.keyboard.press(key); break
                    await pg.wait_for_timeout(15)
            results['senam'] = (st, await finish())
        # ---------- RAPIKAN
        if not only or 'rapikan' in only:
            st = await trigger('Rapikan', R['lemariFront']['x'], R['lemariFront']['z'], True)
            if st=='ok':
                rc = await rect()
                for k in range(14):
                    d = await dbg()
                    if not d or not d['items']: break
                    it = d['items'][0]; zr = d['zones'][it['zone']]
                    await pg.mouse.move(rc['x']+it['x'], rc['y']+it['y']); await pg.mouse.down()
                    await pg.mouse.move(rc['x']+zr['x']+zr['w']/2, rc['y']+zr['y']+zr['h']/2, steps=6); await pg.mouse.up()
                    await pg.wait_for_timeout(120)
            results['rapikan'] = (st, await finish())
        # ---------- TELUR
        if not only or 'telur' in only:
            st = await trigger('Pak Darto', -35.6, 1.6)
            if st=='ok':
                rc = await rect(); t0=time.time()
                while time.time()-t0 < 45:
                    d = await dbg()
                    if not d: break
                    good = [i for i in d['items'] if i['kind'] in ('egg','gold')]
                    if good:
                        tgt = max(good, key=lambda i: i['y'])
                        await pg.mouse.move(rc['x']+tgt['x'], rc['y']+300)
                    await pg.wait_for_timeout(60)
            results['telur'] = (st, await finish())
        # ---------- CUCI
        if not only or 'cuci' in only:
            st = await trigger('Cuci Motor', -13.8, 2.6)
            if st=='ok':
                rc = await rect(); need={'mud':'1','wet':'2','soap':'3'}; t0=time.time()
                while time.time()-t0 < 40:
                    d = await dbg()
                    if not d: break
                    todo=[s for s in d['spots'] if s['st']!='clean']
                    if not todo: break
                    s=todo[0]; await pg.keyboard.press(need[s['st']])
                    await pg.mouse.move(rc['x']+s['x']-20, rc['y']+s['y']); await pg.mouse.down()
                    for k in range(5):
                        await pg.mouse.move(rc['x']+s['x']+(25 if k%2==0 else -25), rc['y']+s['y'])
                    await pg.mouse.up()
            results['cuci'] = (st, await finish())
        # ---------- PENALTI
        if not only or 'penalti' in only:
            st = await trigger('Penalti', 36, 0.9)
            if st=='ok':
                rc = await rect()
                for k, (dx, dy) in enumerate([(-60, 90), (50, -90), (70, 100)]):   # tarik bawah, sentil atas, tarik bawah
                    for i in range(40):
                        d = await dbg()
                        if d and not d['busy']: break
                        await pg.wait_for_timeout(150)
                    hm = d['home']
                    await pg.mouse.move(rc['x']+hm['x'], rc['y']+hm['y']-10); await pg.mouse.down()
                    await pg.mouse.move(rc['x']+hm['x']+dx, rc['y']+hm['y']-10+dy, steps=8); await pg.mouse.up()
                    await pg.wait_for_timeout(1800)
                    print('  shot', k, await dbg())
            results['penalti'] = (st, await finish())
        # ---------- LAYANGAN
        if not only or 'layangan' in only:
            st = await trigger('Layangan', 40.5, -2.2)
            if st=='ok':
                rc = await rect(); t0=time.time()
                while time.time()-t0 < 50:
                    d = await dbg()
                    if not d: break
                    if d['foe'] and not d['foe']['fall']:
                        W = await ev("() => document.querySelector('#mg canvas').getBoundingClientRect().width"); H = await ev("() => document.querySelector('#mg canvas').getBoundingClientRect().height")
                        fx, fy = d['foe']['x'], d['foe']['y']; ax, ay = W*0.92, H
                        await pg.mouse.move(rc['x']+(fx*0.5+ax*0.5), rc['y']+(fy*0.5+ay*0.5))
                    await pg.wait_for_timeout(80)
            results['layangan'] = (st, await finish(70))
        bad = [k for k,v in results.items() if v[0] != 'ok' or not v[1][0]]
        for k,v in results.items(): print(('✅' if k not in bad else '❌'), k, v)
        print('errs', errs)
        await b.close()
        if bad or errs: sys.exit(1)
asyncio.run(main(), debug=False)
