import os
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2)
        await ctx.add_init_script("window.__noLogin=1;window.__noExplore=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:900000,rating:4.4,day:27,branch:3,branchOmzet:5990000,owned:['kipas','gerobak2'],tutorialDone:true,life:{served:950,earned:21000000}}));}")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        h2=lambda: ev("() => (document.querySelector('#modal.show h2')||{}).textContent")
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await ev("() => document.querySelector('.mBtn.primary').click()"); await pg.wait_for_timeout(1200)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(800)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(800)
        await ev("() => { const g=window.__game; g.econ.earn(20000,0); g.econ.stats.served=35; g.customers.clearAll(); g.showSummary(); }"); await pg.wait_for_timeout(1200)
        print('1', await h2()); await pg.screenshot(path='/tmp/warmindo-qa-end1.png')
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(600)
        print('2', await h2())
        await ev("() => { const b=[...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Lanjut')||b.textContent.includes('Buka')); b.click(); }"); await pg.wait_for_timeout(1500)
        print('news', await ev("() => (document.querySelector('#modal.show .newsItem.hot')||{}).textContent"))
        await pg.screenshot(path='/tmp/warmindo-qa-end2.png')
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(800)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(800)
        await ev("() => { const g=window.__game; Object.assign(g.econ.stats,{served:60,perfect:30,lost:0,online:9}); g.econ.earn(900000,0); g.customers.clearAll(); g.showSummary(); }"); await pg.wait_for_timeout(1200)
        print('ch', await ev("() => (document.querySelector('#modal.show .challenge')||{}).textContent"), await ev("() => [window.__game.econ.streak, window.__game.econ.ended, window.__game.econ.tokens]"))
        await pg.screenshot(path='/tmp/warmindo-qa-end3.png')
        print(errs); await b.close()
asyncio.run(main())
