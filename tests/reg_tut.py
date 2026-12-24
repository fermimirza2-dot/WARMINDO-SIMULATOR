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
        assert await pg.evaluate("() => window.__game.state==='playing' && window.__game.tutorial.active"), 'pemain baru harus langsung masak'
        await pg.evaluate("() => { window.__game.timeScale = 2 }")
        step = lambda: pg.evaluate("() => window.__game.tutorial.active ? window.__game.tutorial.step : 'done'")
        shots = 0
        for i in range(200):
            st = await pg.evaluate("() => window.__game.tutorial.stepId")
            if not st: break
            if 'lift' in st:
                if shots == 0:   # terlalu cepat: ditolak halus, mie tidak gagal
                    shots = 1; await pg.evaluate("() => window.__game.tutorial.targetEl.click()"); assert await pg.evaluate("() => window.__game.kitchen.burners[0].busy && !window.__game.kitchen.tray.noodle")
                if await pg.evaluate("() => { const k=window.__game.kitchen; return k.burners[0].t > k.zone().greenStart+.02 }"): await pg.evaluate("() => window.__game.tutorial.targetEl?.click()")
            else: await pg.evaluate("() => window.__game.tutorial.targetEl?.click()")
            await pg.wait_for_timeout(300)
        print('final step', await step(), 'loop i', i)
        print(await pg.evaluate("() => JSON.stringify({done: window.__game.econ.tutorialDone, money: window.__game.econ.money, served: window.__game.econ.life.served, perfect: window.__game.econ.life.perfect, quests: window.__game.quests.list.map(q=>q.text+' '+q.progress+'/'+q.target)})"))
        assert await pg.evaluate("() => { const e=window.__game.econ; return e.tutorialDone && e.life.served>=1 && e.quests.list[0].tid==='layani' }")
        await pg.wait_for_timeout(800)
        await pg.tap('#btnQuest'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/warmindo-qa-tu5.png')
        print(errs or 'no errors'); assert not errs
        await b.close()
asyncio.run(main())
