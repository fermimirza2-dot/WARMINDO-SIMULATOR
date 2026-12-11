import os
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390})
        await ctx.add_init_script("window.__noLogin=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:150000,rating:3.5,day:3,owned:[],tutorialDone:true}));")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        st=lambda: ev("() => [window.__game.state, document.getElementById('modal').classList.contains('show'), (document.querySelector('#modal.show h2')||{}).textContent, (document.getElementById('mg')||{classList:{contains:()=>0}}).classList.contains('show')]")
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        print('menu back', await ev("() => window.__game.handleBack()"), await st())
        print('batal', await ev("() => window.__game.handleBack()"), await st())
        await ev("() => document.querySelector('.mBtn.primary').click()"); await pg.wait_for_timeout(5000)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(300)
        print('explore', await st())
        print('back1', await ev("() => window.__game.handleBack()"), await st())
        print('back2', await ev("() => window.__game.handleBack()"), await st())
        await ev("() => window.__game.explore.playTelur()"); await pg.wait_for_timeout(1000)
        print('mg', await st())
        print('back mg', await ev("() => window.__game.handleBack()"), await st())
        await pg.wait_for_timeout(500)
        print('back result', await ev("() => window.__game.handleBack()"), await st())
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); print('esc', await st())
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); print('esc2', await st())
        print(errs); await b.close()
asyncio.run(main())
