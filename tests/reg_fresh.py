import os
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':int(os.environ.get('VW',390)),'height':int(os.environ.get('VH',844))}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.add_init_script("window.__noLogin=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1',JSON.stringify({v:6,money:150000,rating:3.4,day:2,tutorialDone:true,exploreTipSeen:false,life:{served:9}}))}")
        pg = await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        ev = lambda js: pg.evaluate(js)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await ev("() => document.querySelector('.mBtn.primary').click()"); await pg.wait_for_timeout(700)
        await pg.screenshot(path='/tmp/warmindo-qa-f_wake.png')
        st = lambda: ev("() => { const x=window.__game.explore; return [window.__game.state, x.inRoom, !!x.wake, x.guide, document.getElementById('actBtn').hidden ? '' : document.getElementById('actBtn').textContent] }")
        print('wake', await st())
        await pg.wait_for_timeout(4000)
        print('after wake', await st())
        await pg.screenshot(path='/tmp/warmindo-qa-f_firstday.png')
        await ev("() => document.querySelector('#modal .mBtn.primary').click()"); await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/warmindo-qa-f_room.png')
        # ke karpet → senam
        R = "window.__game.explore.room"
        await ev(f"() => {{ const h=window.__game.explore.hero.group.position; h.set({R}.karpet.x, 0, {R}.karpet.z); }}"); await pg.wait_for_timeout(600)
        print('karpet', await st())
        await ev(f"() => {{ const h=window.__game.explore.hero.group.position; h.set({R}.door.x+0.3, 0, {R}.door.z); }}"); await pg.wait_for_timeout(600)
        print('door', await st())
        await ev("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(800)
        print('outside', await st())
        await pg.screenshot(path='/tmp/warmindo-qa-f_out.png')
        vh = await ev("() => { const v=window.__game.vendors; return v ? v.root.visible : 'none' }")
        print('vendors siang', vh); assert vh in (False, 'none'), 'pedagang harus sembunyi saat siang'
        await ev("() => { const h=window.__game.explore.hero.group.position; h.set(1.6,0,3.4); }"); await pg.wait_for_timeout(600)
        print('warung', await st())
        await ev("() => document.getElementById('actBtn').click()"); await pg.wait_for_timeout(500)
        print(await ev("() => [...document.querySelectorAll('#modal .mBtn')].map(b=>b.textContent)"))
        await ev("() => document.querySelector('#modal .mBtn.primary').click()"); await pg.wait_for_timeout(1500)
        print('night', await ev("() => window.__game.state"))
        await ev("() => document.querySelector('#modal .mBtn.primary') && document.querySelector('#modal .mBtn.primary').click()"); await pg.wait_for_timeout(1500)
        print('malam', await ev("() => [window.__game.state, window.__game.tutorial.active]"))
        await pg.wait_for_timeout(500)
        vn = await ev("() => { const v=window.__game.vendors; return v ? [v.root.visible, v.chars.length] : null }")
        print('vendors malam', vn); assert vn and vn[0] and vn[1] >= 6, 'pedagang harus tampil malam'
        await pg.screenshot(path='/tmp/warmindo-qa-f_night.png')
        print('errs', errs[:5])
        await b.close()
asyncio.run(main())
