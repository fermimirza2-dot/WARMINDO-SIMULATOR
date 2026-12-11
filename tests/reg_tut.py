import os
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':int(os.environ.get('VW',390)),'height':int(os.environ.get('VH',844))}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        await pg.add_init_script("window.__noLogin=1;window.__noExplore=1")
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(1200)
        await pg.evaluate("() => { try{localStorage.clear()}catch(e){} }"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.tap('.mBtn.primary'); await pg.wait_for_timeout(500)   # menu
        await pg.tap('.mBtn.primary'); await pg.wait_for_timeout(500)   # news
        await pg.evaluate("() => { window.__game.timeScale = 2 }")
        step = lambda: pg.evaluate("() => window.__game.tutorial.active ? window.__game.tutorial.step : 'done'")
        shots = 0
        for i in range(80):
            st = await step()
            if st == 'done': break
            if st == 1 and await pg.is_visible('#btnKompor'):
                if shots == 0: await pg.screenshot(path='/tmp/warmindo-qa-tu1.png'); shots = 1
                await pg.tap('#btnKompor')
            elif st == 2 and await pg.is_visible('[data-b="0"][data-n="goreng"]'):
                await pg.tap('[data-b="0"][data-n="goreng"]')
            elif st == 3 and await pg.is_visible('[data-lift="0"]'):
                t = await pg.evaluate("() => window.__game.kitchen.burners[0].t")
                if shots == 1: await pg.screenshot(path='/tmp/warmindo-qa-tu2.png'); shots = 2
                if t >= 0.5: await pg.tap('[data-lift="0"]')
            elif st == 4 and await pg.is_visible('#btnSaji'):
                if shots == 2: await pg.screenshot(path='/tmp/warmindo-qa-tu3.png'); shots = 3
                await pg.tap('#btnSaji')
            elif st == 6 and await pg.is_visible('#tutMoney'):
                if shots == 3: await pg.screenshot(path='/tmp/warmindo-qa-tu4.png'); shots = 4
                await pg.locator('#tutMoney').tap(force=True)
            await pg.wait_for_timeout(300)
        print('final step', await step(), 'loop i', i)
        print(await pg.evaluate("() => JSON.stringify({done: window.__game.econ.tutorialDone, money: window.__game.econ.money, served: window.__game.econ.life.served, perfect: window.__game.econ.life.perfect, quests: window.__game.quests.list.map(q=>q.text+' '+q.progress+'/'+q.target)})"))
        await pg.wait_for_timeout(800)
        await pg.tap('#btnQuest'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/warmindo-qa-tu5.png')
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
