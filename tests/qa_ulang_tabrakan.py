import os
import asyncio, sys
from playwright.async_api import async_playwright
SAVE="localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:3.5,day:3,owned:[],tutorialDone:true}));"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':1280,'height':720})
        await ctx.add_init_script("window.__noLogin=1;"+SAVE)
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        X="window.__game.explore"
        h2 = lambda: ev("() => (document.querySelector('#modal.show h2')||{}).textContent")
        lead = lambda: ev("() => (document.querySelector('#modal.show .lead')||{}).textContent")
        ok = lambda: ev("() => { const b=document.querySelector('#modal.show .mBtn.primary'); b && b.click(); }")
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await pg.wait_for_selector('#modal.show .mBtn.primary', timeout=20000)
        await ev("() => document.querySelector('.mBtn.primary').click()"); await pg.wait_for_timeout(5500)
        # v0.33: aset HD dimuat di latar → modal tips siang bisa muncul sedikit lebih lambat; tutup sampai bersih
        for _ in range(12):
            await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(500)
            if not await ev("() => !!document.querySelector('#modal.show')") and await ev(f"() => {X}.active && window.__game.state !== 'exploreModal'"): break
        await ev(f"() => {X}.exitRoom()"); await pg.wait_for_timeout(300)
        await pg.keyboard.press('m'); await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/warmindo-qa-fx_map_laptop.png'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # --- penalti 2x
        for k in range(2):
            await ev(f"() => {{ {X}.econ.energy=100; {X}.clock.hour=9; {X}.hero.group.position.set(36,0,0.9); {X}.snapCamera(); }}"); await pg.wait_for_timeout(500)
            lbl = await ev("() => document.getElementById('actBtn').textContent")
            await pg.keyboard.press('e'); await pg.wait_for_timeout(500)
            await ev("() => document.querySelector('#mg .mgX').click()"); await pg.wait_for_timeout(800)
            hh = await h2(); print('penalti', k+1, lbl, '|', hh, '|', (await lead())[-60:]); assert hh, f'penalti ke-{k+1} tidak jalan'; await ok(); await pg.wait_for_timeout(300)
        # --- tabrakan jalan kaki: berdiri tepat di depan mobil melaju
        res = await ev(f"""async () => {{
          const T = window.__game.traffic; const v = T.vehicles.filter(v => v.on !== false && v.v > 3 && ['mobil','angkot','pickup'].includes(v.type))[0];
          if (!v) return 'no car';
          {X}.econ.energy = 100; {X}.clock.hour = 9;
          {X}.hero.group.position.set(v.x + v.dir * (v.len/2 + 0.6), 0, v.z); {X}.zone = {X}.zoneAt(v.x); {X}.snapCamera();
          await new Promise(r => setTimeout(r, 1200));
          return [v.type, !!{X}.down];
        }}""")
        print('ditabrak saat jalan', res); assert res[1] is True, 'jalan kaki tidak bisa ditabrak'
        await pg.wait_for_function("() => !window.__game.explore.down", timeout=30000)
        # --- ojek: ditabrak saat naik motor
        await ev(f"() => {{ {X}.econ.energy=100; {X}.clock.hour=9; {X}.hero.group.position.set(-15.6,0,2.7); {X}.snapCamera(); }}"); await pg.wait_for_timeout(500)
        await pg.keyboard.press('e'); await pg.wait_for_timeout(500)
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Gas')).click()"); await pg.wait_for_timeout(500)
        res = await ev(f"""async () => {{
          const T = window.__game.traffic; const v = T.vehicles.filter(v => v.on !== false && v.v > 3 && ['mobil','angkot','pickup'].includes(v.type))[0];
          const m0 = {X}.econ.money;
          {X}.hero.group.position.set(v.x + v.dir * (v.len/2 + 0.6), 0, v.z);
          await new Promise(r => setTimeout(r, 1200));
          return [v.type, !!{X}.down, !!{X}.ride, m0 - {X}.econ.money];
        }}""")
        print('ditabrak saat ngojek [kendaraan, jatuh, masih narik, denda]', res); assert res[1] and not res[2], 'ojek tidak bisa ditabrak'
        await pg.screenshot(path='/tmp/warmindo-qa-fx_crash.png')
        await pg.wait_for_function("() => !window.__game.explore.down", timeout=30000)
        # --- ojek: menabrak mobil dari belakang (ngebut)
        await ev(f"() => {{ {X}.econ.energy=100; {X}.hero.group.position.set(-15.6,0,2.7); {X}.snapCamera(); }}"); await pg.wait_for_timeout(500)
        await pg.keyboard.press('e'); await pg.wait_for_timeout(500)
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Gas')).click()"); await pg.wait_for_timeout(500)
        res = await ev(f"""async () => {{
          const T = window.__game.traffic; const v = T.vehicles.filter(v => v.on !== false && ['mobil','angkot','pickup'].includes(v.type))[0];
          v.stopT = 5; v.v = 0;
          const p = {X}.hero.group.position; p.set(v.x - (v.len/2 + 0.9), 0, v.z); {X}.vel = {{ x: 7, z: 0 }};
          {X}.tryMove(p, 0.75, 0);
          return [v.type, !!{X}.down, !!{X}.ride];
        }}""")
        print('menabrak saat ngojek [kendaraan, jatuh, masih narik]', res); assert res[1] and not res[2], 'ojek menabrak tidak jatuh'
        print('errs', errs); await b.close()
        if errs: sys.exit(1)
asyncio.run(main())
