import os
import asyncio, json
from playwright.async_api import async_playwright
SEED = """if (!sessionStorage.getItem('seeded9')) { sessionStorage.setItem('seeded9','1');
 localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:5, money:300000, rating:3.5, day:5, owned:['panggangan','wajan','genset','kornet'], warungName:'WARUNG UJI', tutorialDone:true, life:{served:20}}));
 localStorage.setItem('warmindo-settings-v1', JSON.stringify({}));
}
window.__noLogin=1;window.__noExplore=1;"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':int(os.environ.get('VW',390)),'height':int(os.environ.get('VH',844))}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.add_init_script(SEED)
        pg = await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev = lambda js: pg.evaluate(js)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(1500)
        print('migrated stock', await ev("() => JSON.stringify(window.__game.econ.stock)"))
        await pg.tap('.mBtn.primary'); await pg.wait_for_timeout(600)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_news.png')
        await pg.locator('.mBtn', has_text='Grosir').tap(); await pg.wait_for_timeout(400)
        m0 = await ev("() => window.__game.econ.money")
        await pg.locator('[data-p="goreng"]').tap(); await pg.locator('[data-p="goreng"]').tap(); await pg.locator('[data-p="telur"]').tap()
        await pg.wait_for_timeout(200)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_grosir.png')
        await pg.tap('#gHaggle'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_haggle.png')
        # negosiasi: tawar 6% (selalu di bawah batas penjual 8–22%)
        await ev("() => { const s=document.getElementById('hagSlide'); s.value=6; s.oninput(); document.querySelector('#modal .mBtn.primary').click(); }")
        await pg.wait_for_timeout(800)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_grosir2.png')
        await pg.tap('.mBtn.primary'); await pg.wait_for_timeout(400)
        print('after grosir', await ev("() => JSON.stringify({money:window.__game.econ.money, stock:window.__game.econ.stock, grosir:window.__game.econ.stats.grosir})"), 'm0', m0)
        await pg.tap('.mBtn.primary'); await pg.wait_for_timeout(400)   # buka warung
        await ev("() => { const g=window.__game; g.events.timer=999; g.weather.set('cerah',true); g.weather.timer=999; g.customers.spawnTimer=999; g.online.timer=999; }")
        print('state', await ev("() => window.__game.state"), 'camilan btn visible', await pg.is_visible('#btnCamilan'))
        await pg.screenshot(path='/tmp/warmindo-qa-v9_play.png')
        # ---- snacks
        await pg.tap('#btnCamilan'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_snack0.png')
        await pg.locator('[data-s="rotibakar"]').tap(); await pg.wait_for_timeout(300)
        await ev("() => window.__game.kitchen.snack.t = 0.62"); await pg.wait_for_timeout(50)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_snack1.png')
        await ev("() => { window.__game.kitchen.snack.t = 0.62; window.__game.kitchen.snackTap(); }"); await pg.wait_for_timeout(100)
        await ev("() => { window.__game.kitchen.snack.t = 0.62; window.__game.kitchen.snackTap(); }"); await pg.wait_for_timeout(700)
        print('tray snack', await ev("() => JSON.stringify(window.__game.kitchen.tray.snack)"), 'stock roti', await ev("() => window.__game.econ.stock.roti"))
        await ev("() => window.__game.kitchen.discard()")
        await pg.tap('#btnCamilan'); await pg.wait_for_timeout(300)
        await pg.locator('[data-s="pisgor"]').tap(); await pg.wait_for_timeout(300)
        await ev("() => { window.__game.kitchen.snack.t = 0.6; window.__game.kitchen.snackTap(); }"); await pg.wait_for_timeout(200)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_snack2.png')
        for i in range(3): await pg.tap('#btnSnack'); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(600)
        print('tray pisgor', await ev("() => JSON.stringify(window.__game.kitchen.tray.snack)"))
        await ev("() => window.__game.kitchen.discard()")
        # ---- online
        await ev("() => { window.__game.online.timer = 0 }"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_online0.png')
        await pg.locator('.ctxBtn.online').tap(force=True); await pg.wait_for_timeout(5000)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_online1.png')
        o = await ev("""() => { const g=window.__game, a=g.online.active; const t=g.kitchen.tray;
            t.noodle={type:a.order.noodle, quality:'pas'}; t.toppings=new Set(a.order.toppings); t.drink=a.order.drink||null;
            t.snack=a.order.snack?{id:a.order.snack,quality:'pas'}:null; g.kitchen.onTrayChange(); return JSON.stringify({sel: g.selected===a, order:a.order}); }""")
        print('online', o)
        m1 = await ev("() => window.__game.econ.money")
        await pg.tap('#btnSaji'); await pg.wait_for_timeout(600)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_online2.png')
        print('online served', await ev("() => JSON.stringify({online:window.__game.econ.stats.online, active:!!window.__game.online.active})"), 'gain', await ev("() => window.__game.econ.money") - m1)
        # ---- blackout
        await ev("() => window.__game.night.triggerBlackout()"); await pg.wait_for_timeout(800)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_dark.png')
        await pg.locator('#eventCard .evBtn', has_text='Lilin').tap(); await pg.wait_for_timeout(700)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_candle.png')
        for i in range(4):
            await pg.locator('#eventCard .evBtn', has_text='Genset').tap(); await pg.wait_for_timeout(150)
        print('blackout after genset', await ev("() => JSON.stringify({b:window.__game.night.blackout, k:window.__game.night.lightK, lilin:window.__game.econ.stats.lilin})"))
        # ---- razia
        await ev("() => window.__game.night.triggerRazia()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_razia.png')
        for i in range(7):
            await pg.locator('#eventCard .evBtn').first.tap(); await pg.wait_for_timeout(100)
        print('razia', await ev("() => JSON.stringify({r:!!window.__game.night.razia, ok:window.__game.econ.life.raziaOk, quiet:window.__game.night.quiet})"))
        # ---- bon
        await ev("() => { const g=window.__game; g.night.quiet=0; g.customers.trySpawn('mahasiswa'); g.timeScale=4; }")
        for i in range(40):
            if await ev("() => window.__game.customers.list.some(c=>c.state==='waiting')"): break
            await pg.wait_for_timeout(200)
        await ev("""() => { const g=window.__game; g.timeScale=1; const c=g.customers.list.find(c=>c.state==='waiting'); c.payout={amount:12000,tip:0,stars:4,perfect:false};
            const R=Math.random; Math.random=()=>0.01; g.night.maybeBon(c, ()=>{ window.__bonDone=1; g.collect(c); g.customers.finishPay(c); }); Math.random=R; }""")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_bon.png')
        await pg.locator('.mBtn', has_text='Catat').tap(); await pg.wait_for_timeout(300)
        print('bon', await ev("() => JSON.stringify({bon:window.__game.econ.bon, done:window.__bonDone, state:window.__game.state})"))
        # ---- end day -> summary
        await ev("() => { const g=window.__game; g.clock.hour=26.99; g.timeScale=4; }")
        for i in range(40):
            if await ev("() => window.__game.state==='summary'"): break
            await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/warmindo-qa-v9_summary.png')
        # next day: bon repaid (stub random)
        await ev("() => { window.__R=Math.random; Math.random=()=>0.3; }")
        await pg.locator('.mBtn.primary').tap(); await pg.wait_for_timeout(500)
        await ev("() => { Math.random=window.__R; }")
        await pg.screenshot(path='/tmp/warmindo-qa-v9_news2.png')
        print('day2 bon', await ev("() => JSON.stringify({bon:window.__game.econ.bon.length, paid:window.__game.econ.stats.bonPaid, stock:window.__game.econ.stock})"))
        await ev("() => window.__game.econ.save()")
        await pg.reload(); await pg.wait_for_timeout(1500)
        print('reload', await ev("() => JSON.stringify({stock:window.__game.econ.stock, bon:window.__game.econ.bon.length, day:window.__game.econ.day})"))
        print('errors', errs)
        await b.close()
asyncio.run(main())
