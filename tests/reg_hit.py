import os
import asyncio
from playwright.async_api import async_playwright
SEED = """if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s','1');
 localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6, money:150000, rating:3.5, day:3, owned:['kornet'], tutorialDone:true, exploreTipSeen:true, life:{served:30}}));}
window.__noLogin=1;"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':int(os.environ.get('VW',390)),'height':int(os.environ.get('VH',844))}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.add_init_script(SEED)
        pg = await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        ev = lambda js: pg.evaluate(js)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await pg.tap('.mBtn.primary'); await pg.wait_for_timeout(1200)
        # tunggu mobil di lajur dekat, lalu lompat tepat di depannya
        for i in range(30):
            r = await ev("""() => { const g=window.__game, t=g.traffic, h=g.explore.hero.group.position;
              const v=t.vehicles.find(v=>v.dir<0 && v.type!=='bakso' && v.type!=='becak' && v.v>3 && v.x>-30 && v.x<30);
              if(!v) return null; h.set(v.x + v.dir*(v.len/2+0.6), 0, v.z); g.explore.hero.lastX=h.x; g.explore.hero.lastZ=h.z; return [v.type, v.x, v.v]; }""")
            if r: break
            await pg.wait_for_timeout(500)
        print('placed in front of', r)
        await pg.wait_for_timeout(250)
        await pg.screenshot(path='/tmp/warmindo-qa-hit1.png')
        print('down', await ev("() => !!window.__game.explore.down"))
        await pg.wait_for_timeout(700)
        await pg.screenshot(path='/tmp/warmindo-qa-hit2.png')
        await pg.wait_for_timeout(8000)
        print('after', await ev("() => [!!window.__game.explore.down, window.__game.explore.hero.model.rotation.x, window.__game.econ.energy, window.__game.traffic.heroDown]"))
        # berdiri lama di jalan: tidak boleh ketabrak
        await ev("() => { const h=window.__game.explore.hero.group.position; h.set(0,0,9.6); }")
        await pg.wait_for_timeout(12000)
        print('stand long, life', await ev("() => window.__game.econ.life.ketabrak"))
        print('errs', errs[:4])
        await b.close()
asyncio.run(main())
