import os, sys, asyncio
from playwright.async_api import async_playwright
# v0.28: aset HD Gemini — atlas emosi, UI kit, potret, ikon makanan, boot
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':860,'height':395}, device_scale_factor=2)
        await ctx.add_init_script("window.__noLogin=1;window.__noExplore=1;window.__noTips=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:8,tutorialDone:true,owned:['keju','bakso','kornet'],life:{served:120,earned:2000000}}));}")
        pg = await ctx.new_page(); errs=[]; bad=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('response', lambda r: r.status>=400 and bad.append(r.url))
        ev=lambda js: pg.evaluate(js); fails=[]
        def check(n, ok, x=''):
            print(('✅' if ok else '❌'), n, x); ok or fails.append(n)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/tmp/hd-menu.png')
        bi = await ev("() => getComputedStyle(document.querySelector('#modalCard')).borderImageSource")
        check('panel border-image', 'panel.png' in bi)
        check('tombol merah border-image', 'btn_red' in await ev("() => getComputedStyle(document.querySelector('#modal.show .mBtn.primary')).borderImageSource"))
        # buka koran (rival + potret)
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/tmp/hd-news.png')
        check('potret rival di koran', await ev("() => !!document.querySelector('#modal.show img[src*=por_rival]')"))
        # atlas HD termuat
        await ev("() => { window.__game.textures = 1 }")
        await pg.wait_for_timeout(500)
        # mulai jualan
        for _ in range(3):
            await ev("() => { const b=document.querySelector('#modal.show .mBtn.primary'); b && b.click(); }"); await pg.wait_for_timeout(1200)
        await pg.wait_for_timeout(6000)
        check('atlas emosi HD termuat', await ev("() => !!window.__emoteHD"))
        await pg.screenshot(path='/tmp/hd-play.png')
        check('tidak ada 404 aset', not [u for u in bad if '/assets/' in u], str(bad[:3]))
        check('tanpa error JS', not errs, str(errs[:2]))
        await b.close()
        print('HASIL:', 'LULUS' if not fails else 'GAGAL '+str(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
