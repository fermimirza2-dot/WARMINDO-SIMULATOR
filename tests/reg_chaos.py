import os
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':int(os.environ.get('VW',390)),'height':int(os.environ.get('VH',844))}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await pg.add_init_script("window.__noLogin=1;window.__noExplore=1")
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('http://localhost:8765/www/index.html')
        await pg.wait_for_timeout(1500)
        await pg.click('.mBtn.primary'); await pg.wait_for_timeout(400)
        if await pg.is_visible('.paper'): await pg.click('.mBtn.primary')
        await pg.wait_for_timeout(300); await pg.evaluate('() => { const g=window.__game; if (g.tutorial.active) g.tutorial.finish(true); }')
        await pg.evaluate('() => { window.__game.timeScale = 2 }')
        await pg.evaluate("async () => { (await import('/www/js/config.js')).EVENTS.qrisChance = 0 }")   # QRIS diuji sendiri di bawah; yang acak menutupi layar
        await pg.evaluate("""() => { const g=window.__game; g.clock.hour=24.2; g.customers.spawnTimer=999;
          ['mahasiswa','ojol','vlogger','misterius'].forEach(t=>g.customers.trySpawn(t)); g.events.triggerPengamen(); }""")
        await pg.wait_for_timeout(12000)
        await pg.screenshot(path='/tmp/warmindo-qa-c1.png')
        info = await pg.evaluate("() => JSON.stringify(window.__game.customers.list.map(c=>[c.type,c.state,c.order&&c.order.label, c.order&&c.order.toppings]))")
        print(info, await pg.evaluate("() => window.__game.events.comfort.toFixed(2)"))
        # select vlogger & open racik to see grid3; then serve perfect
        await pg.wait_for_function("() => { const c=window.__game.customers.list.find(c=>c.type==='vlogger'); return c && c.order; }", timeout=30000)
        await pg.evaluate("""() => { const g=window.__game; const c=g.customers.list.find(c=>c.type==='vlogger'); g.select(c);
           g.kitchen.tray={noodle:{type:c.order.noodle,quality:'pas'},toppings:new Set(c.order.toppings),drink:c.order.drink}; g.serve(); }""")
        await pg.wait_for_timeout(700)
        await pg.screenshot(path='/tmp/warmindo-qa-c2.png')
        # gas event while boiling
        await pg.evaluate("() => { const g=window.__game; g.kitchen.open('kompor'); }")
        await pg.click('[data-n=kuah]'); await pg.wait_for_timeout(500)
        await pg.evaluate("() => window.__game.events.triggerGas()")
        await pg.wait_for_timeout(600)
        for i in range(2): await pg.click('#btnPutar'); await pg.wait_for_timeout(150)
        await pg.screenshot(path='/tmp/warmindo-qa-c3.png')
        # v0.35: jumlah putaran regulator dari config (dulu 6, kini 3)
        turns = await pg.evaluate("async () => (await import('/www/js/config.js')).EVENTS.gasTurns")
        for i in range(turns + 2):
            if not await pg.evaluate("() => window.__game.kitchen.gasOut"): break
            if await pg.is_visible('#btnPutar'): await pg.click('#btnPutar')
            else: await pg.evaluate("() => window.__game.kitchen.open('kompor')")
            await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(400)
        print('gasOut', await pg.evaluate("() => window.__game.kitchen.gasOut"), await pg.is_visible('[data-lift="0"]'))
        await pg.click('[data-lift="0"]'); await pg.wait_for_timeout(1200)
        # force QRIS
        await pg.evaluate("""() => { const g=window.__game; const c=g.customers.list.find(c=>c.type==='mahasiswa'&&c.state==='waiting');
            c.payout={amount:8000,tip:0,stars:4}; c.state='eating'; g.openQris(c); }""")
        await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/warmindo-qa-c4.png')
        await pg.click('.mBtn.primary'); await pg.wait_for_timeout(800)
        # pay pengamen via card
        if await pg.is_visible('.evBtn'): await pg.click('.evBtn')
        await pg.wait_for_timeout(600)
        print(await pg.evaluate("() => JSON.stringify([window.__game.econ.stats, window.__game.events.viral.toFixed(0), window.__game.state])"))
        await pg.evaluate("() => { window.__game.clock.hour = 26.99 }")
        await pg.wait_for_timeout(15000)
        await pg.screenshot(path='/tmp/warmindo-qa-c5.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
