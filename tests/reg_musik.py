import os
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width':844,'height':390})
        await ctx.add_init_script("window.__noLogin=1;window.__noTraffic=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:3.5,day:4,owned:[],tutorialDone:true,exploreTipSeen:true}));")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        sc=lambda: ev("() => [window.__game.sfx.scene, window.__game.sfx.layers && window.__game.sfx.layers.music && window.__game.sfx.layers.music.name, Object.keys(window.__game.sfx.tracks||{}).join(',')]")
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await pg.click('.mBtn.primary'); await pg.wait_for_timeout(5000)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(800)
        r = await sc(); assert r[0] == 'siang', ('kamar', r); print('kamar', r)
        await ev("() => window.__game.explore.goZone(window.__game.explore.zoneAt(-34))"); await pg.wait_for_timeout(1500)
        r = await sc(); assert r[0] == 'pasar', ('pasar', r); print('pasar', r)
        await ev("() => window.__game.explore.playTelur()"); await pg.wait_for_timeout(1500)
        r = await sc(); assert r[0] == 'minigame', ('minigame', r); print('minigame', r)
        await ev("() => document.querySelector('#mg .mgX').click()"); await pg.wait_for_timeout(600)
        await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(1000)
        r = await sc(); assert r[0] == 'pasar', ('balik pasar', r); print('balik pasar', r)
        await ev("() => { const g=window.__game; g.explore.end(); g.startDay(); }"); await pg.wait_for_timeout(1500)
        for i in range(3): await ev("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(500)
        print('malam', await sc())
        await ev("() => { const g=window.__game; g.customers.hooks.getRain = () => 0; for(let i=0;i<7;i++) g.customers.trySpawn(); }"); await pg.wait_for_timeout(2500)
        r = await sc(); assert r[0] == 'ramai', ('ramai', r); print('ramai', r, await ev("() => window.__game.customers.list.length"))
        await ev("() => { const g=window.__game; g.customers.hooks.getRain = () => 2; }"); await pg.wait_for_timeout(1200)
        print('hujan', await sc())
        print(errs); await b.close()
        assert not errs
asyncio.run(main())
