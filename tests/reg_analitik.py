import os
import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390})
        await ctx.add_init_script("window.__noLogin=1;window.__noTraffic=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:3.5,day:4,owned:[],tutorialDone:true,exploreTipSeen:true}));")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await pg.click('.mBtn.primary'); await pg.wait_for_timeout(5000)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(500)
        await ev("() => window.__game.explore.goZone(window.__game.explore.zoneAt(36))"); await pg.wait_for_timeout(1200)
        await ev("() => window.__game.explore.penalty()"); await pg.wait_for_timeout(1500)
        await ev("() => document.querySelector('#mg .mgX').click()"); await pg.wait_for_timeout(1500)
        c = await ev("() => JSON.parse(localStorage.getItem('warmindo-analytics')).c")
        print(c)
        assert all(k in c for k in ['session_start','zone_enter','minigame_end']), 'event hilang'
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(300)
        await ev("() => window.__game.showBugReport(()=>{})"); await pg.wait_for_timeout(300)
        t = await ev("() => document.querySelector('.bugLog').value")
        assert 'Jejak bermain' in t and 'minigame_end' in t
        print('laporan ok', errs); await b.close()
        assert not errs
asyncio.run(main())
