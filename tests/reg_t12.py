import os
import asyncio, json
from playwright.async_api import async_playwright
SEED = """if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s','1');
 localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6, money:150000, rating:3.5, day:3, owned:['kornet'], tutorialDone:true, life:{served:30}}));}
window.__noLogin=1;"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':int(os.environ.get('VW',390)),'height':int(os.environ.get('VH',844))}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.add_init_script(SEED)
        pg = await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev = lambda js: pg.evaluate(js)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(1800)
        print('explore ready', await ev("() => !!window.__game.explore"))
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(800)
        print('state', await ev("() => window.__game.state"))
        await pg.screenshot(path='/tmp/warmindo-qa-x_tip.png')
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(600)
        await pg.screenshot(path='/tmp/warmindo-qa-x_start.png')
        # joystick drag: move left-up for 1.2s
        box = await pg.locator('#joyZone').bounding_box()
        sx, sy = box['x']+90, box['y']+box['height']-130
        async def drag(dx, dy, ms):
            await pg.mouse.move(sx, sy); await pg.mouse.down()
            await pg.mouse.move(sx+dx, sy+dy, steps=4)
            await pg.wait_for_timeout(ms); await pg.mouse.up()
        p0 = await ev("() => window.__game.explore.hero.group.position.toArray().map(v=>+v.toFixed(2))")
        await drag(-50, 0, 1200)
        p1 = await ev("() => window.__game.explore.hero.group.position.toArray().map(v=>+v.toFixed(2))")
        print('joystick move', p0, '->', p1)
        await pg.screenshot(path='/tmp/warmindo-qa-x_walk.png')
        async def tp(x, z):
            await ev(f"() => {{ const h=window.__game.explore.hero; h.group.position.set({x},0,{z}); }}")
            await pg.wait_for_timeout(500)
        await pg.wait_for_timeout(2500)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m && m.click(); window.__game.explore.wake=null; window.__game.explore.exitRoom(); window.__game.explore.resume(); }")
        # ---- pasar
        await tp(-34, 3.6); await pg.screenshot(path='/tmp/warmindo-qa-x_pasar.png')
        await tp(-34, -1.3)
        print('act', await ev("() => document.getElementById('actBtn').hidden ? null : document.getElementById('actBtn').textContent"))
        await pg.wait_for_selector('#actBtn:not([hidden])', timeout=10000); await pg.evaluate("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/warmindo-qa-x_lapak.png')
        await pg.locator('[data-p="telur"]').tap(); await pg.wait_for_timeout(100)
        m0 = await ev("() => window.__game.econ.money")
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(300)
        print('lapak bought', await ev("() => JSON.stringify({money:window.__game.econ.money, telur:window.__game.econ.stock.telur, st:window.__game.state})"), 'm0', m0)
        # ---- ojek
        await tp(-15.6, 2.7)
        print('act', await ev("() => document.getElementById('actBtn').textContent"))
        await pg.wait_for_selector('#actBtn:not([hidden])', timeout=10000); await pg.evaluate("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(300)
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(800)
        await pg.screenshot(path='/tmp/warmindo-qa-x_ride.png')
        r = await ev("() => { const x=window.__game.explore; return JSON.stringify({ride:!!x.ride, dest:x.ride&&x.ride.d, energy:window.__game.econ.energy}) }")
        print('ride', r)
        d = json.loads(r)['dest']
        mo = await ev("() => window.__game.econ.money")
        await tp(d['x'], d['z']); await pg.wait_for_timeout(400)
        print('ride done', await ev("() => JSON.stringify({ride:!!window.__game.explore.ride, money:window.__game.econ.money})"), 'before', mo)
        # ---- gosip
        await tp(-17.1, 2.0)
        print('act', await ev("() => document.getElementById('actBtn').textContent"))
        await pg.wait_for_selector('#actBtn:not([hidden])', timeout=10000); await pg.evaluate("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/warmindo-qa-x_gosip.png')
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(200)
        # ---- taman penalti
        await tp(36, 0.9)
        print('act', await ev("() => document.getElementById('actBtn').textContent"))
        await pg.wait_for_selector('#actBtn:not([hidden])', timeout=10000); await pg.evaluate("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/warmindo-qa-x_pk.png')
        await pg.wait_for_timeout(1500)
        await ev("() => document.querySelector('#mg .mgX').click()")
        await pg.wait_for_timeout(700)
        print('pk', await ev("() => JSON.stringify({buff:window.__game.townBuff, st:window.__game.state, pen:window.__game.explore.flags.penalti})"))
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(300)
        # ---- brosur
        await tp(36, 4.7)
        print('act', await ev("() => document.getElementById('actBtn').textContent"))
        await pg.wait_for_selector('#actBtn:not([hidden])', timeout=10000); await pg.evaluate("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(300)
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(300)
        for w in range(5):
            await ev(f"() => {{ const x=window.__game.explore; const q=x.warga[{w}].c.group.position; x.hero.group.position.set(q.x+0.3,0,q.z); }}")
            await pg.wait_for_timeout(250)
        await pg.screenshot(path='/tmp/warmindo-qa-x_taman.png')
        print('brosur', await ev("() => JSON.stringify({buff:window.__game.townBuff, active:!!window.__game.explore.brosur})"))
        # ---- kos
        await tp(19.0, 1.1)
        print('act', await ev("() => document.getElementById('actBtn').textContent"))
        await pg.wait_for_selector('#actBtn:not([hidden])', timeout=10000); await pg.evaluate("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(500)
        print('inRoom', await ev("() => window.__game.explore.inRoom"))
        await ev("() => { const x=window.__game.explore; x.hero.group.position.set(x.room.bed.x,0,x.room.bed.z); }"); await pg.wait_for_timeout(500)
        print('act', await ev("() => document.getElementById('actBtn').textContent"))
        await pg.wait_for_selector('#actBtn:not([hidden])', timeout=10000); await pg.evaluate("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(300)
        h0 = await ev("() => window.__game.explore.clock.hour")
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(500)
        await ev("() => window.__game.explore.exitRoom()")
        print('kos sleep', h0, '->', await ev("() => JSON.stringify({h:window.__game.explore.clock.hour, e:window.__game.econ.energy})"))
        await tp(19.0, 3.0); await pg.screenshot(path='/tmp/warmindo-qa-x_kos.png')
        # ---- warung buka
        await tp(0.6, 3.2)
        print('act', await ev("() => document.getElementById('actBtn').textContent"))
        await pg.wait_for_selector('#actBtn:not([hidden])', timeout=10000); await pg.evaluate("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(300)
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(600)
        print('after open', await ev("() => JSON.stringify({st:window.__game.state, explore:window.__game.explore.active, buff:window.__game.townBuff})"))
        await pg.screenshot(path='/tmp/warmindo-qa-x_news.png')
        await pg.locator('.mBtn', has_text='Buka').last.tap(); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/tmp/warmindo-qa-x_night.png')
        # end night -> summary -> next morning
        await ev("() => { const g=window.__game; g.clock.hour=26.99; g.timeScale=4; }")
        for i in range(40):
            if await ev("() => window.__game.state==='summary'"): break
            await pg.wait_for_timeout(300)
        print('summary btn', await ev("() => [...document.querySelectorAll('.mBtn')].map(b=>b.textContent).join(' | ')"))
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=40000); await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(800)
        print('morning', await ev("() => JSON.stringify({st:window.__game.state, day:window.__game.econ.day, h:window.__game.explore.clock.hour})"))
        # evening prompt -> libur
        await ev("() => { window.__game.explore.clock.hour = 17.49; }"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/tmp/warmindo-qa-x_evening.png')
        await pg.locator('.mBtn', has_text='Libur').tap(); await pg.wait_for_timeout(400)
        print('libur', await ev("() => JSON.stringify({st:window.__game.state, day:window.__game.econ.day, r:window.__game.econ.rating})"))
        print('errors', errs)
        await b.close()
asyncio.run(main())
