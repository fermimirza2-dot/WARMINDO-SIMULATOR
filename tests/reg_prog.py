import os
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':int(os.environ.get('VW',390)),'height':int(os.environ.get('VH',844))}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        await pg.add_init_script("window.__noLogin=1;window.__noExplore=1")
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        url='http://localhost:8765/www/index.html'
        await pg.goto(url); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/tmp/warmindo-qa-p0.png')
        await pg.click('.mBtn.primary'); await pg.wait_for_timeout(400)
        if await pg.is_visible('.paper'): await pg.click('.mBtn.primary')
        await pg.wait_for_timeout(300); await pg.evaluate('() => { const g=window.__game; if (g.tutorial.active) g.tutorial.finish(true); }')
        await pg.evaluate("() => { window.__game.econ.money = 6000000; }")
        await pg.click('#btnShop'); await pg.wait_for_timeout(400)
        for i in range(30):
            btns = await pg.query_selector_all('[data-buy]:not([disabled])')
            if not btns: break
            await btns[0].click(); await pg.wait_for_timeout(250)
        await pg.fill('#warungName', 'Warung Mas Bro')
        await pg.click('#saveName'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/warmindo-qa-p1_shop.png')
        await pg.click('.mBtn.primary'); await pg.wait_for_timeout(400)
        if await pg.is_visible('.paper'): await pg.click('.mBtn.primary')
        await pg.evaluate("() => { const g=window.__game; g.customers.spawnTimer=999; for(let i=0;i<6;i++) g.customers.trySpawn('reguler'); }")
        await pg.wait_for_timeout(22000)
        await pg.screenshot(path='/tmp/warmindo-qa-p2_scene.png')
        # multi burner
        await pg.click('#btnKompor'); await pg.wait_for_timeout(300)
        await pg.click('[data-b="0"][data-n=goreng]'); await pg.wait_for_timeout(300)
        await pg.click('[data-b="1"][data-n=kuah]'); await pg.wait_for_timeout(300)
        await pg.click('[data-b="2"][data-n=kuah]'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/tmp/warmindo-qa-p3_burners.png')
        for i in range(3):
            if await pg.is_visible(f'[data-lift="{i}"]'): await pg.click(f'[data-lift="{i}"]'); await pg.wait_for_timeout(200)
        await pg.wait_for_timeout(800)
        if await pg.is_visible('#sheetClose'): await pg.click('#sheetClose')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/warmindo-qa-p4_tray.png')
        print('ready', await pg.evaluate("() => window.__game.kitchen.ready.length"), await pg.evaluate("() => !!window.__game.kitchen.tray.noodle"))
        await pg.evaluate("() => { window.__game.clock.hour = 26.99 }")
        await pg.wait_for_timeout(14000)
        await pg.screenshot(path='/tmp/warmindo-qa-p5_report.png')
        # reload -> persistence
        await pg.reload(); await pg.wait_for_timeout(2000)
        await pg.screenshot(path='/tmp/warmindo-qa-p6_reload.png')
        print(await pg.evaluate("() => JSON.stringify({day:window.__game.econ.day, name:window.__game.econ.warungName, owned:[...window.__game.econ.owned].length, seats:window.__game.customers.spots.length, burners:window.__game.kitchen.burners.length})"))
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
