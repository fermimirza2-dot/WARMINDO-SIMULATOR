import sys, asyncio
from playwright.async_api import async_playwright
# v0.30: tekstur dunia (Gemini) terpasang lewat shader triplanar, ruko pastel, tanpa error shader
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':860,'height':395})
        await ctx.add_init_script("window.__noLogin=1;window.__noTips=1;window.__noRegulars=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:3,tutorialDone:true,exploreTipSeen:true,life:{served:120}}));}")
        pg = await ctx.new_page(); errs=[]; cons=[]; fails=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type=='error' and cons.append(m.text))
        def check(n, ok, x=''):
            print(('✅' if ok else '❌'), n, x); ok or fails.append(n)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_timeout(4000)
        for _ in range(3):
            await pg.evaluate("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(1500)
        await pg.wait_for_function("async () => (await import('/www/js/worldtex.js')).worldTexCount() > 5", timeout=40000, polling=1000)
        n = await pg.evaluate("async () => (await import('/www/js/worldtex.js')).worldTexCount()")
        check('material bertekstur', n > 5, n)
        r = await pg.evaluate("""() => { let past=0, dark=0; window.__game.scene.traverse(o=>{ if(!o.isMesh) return; const m=o.material; if(m && m.name && m.name.startsWith('c:#2c3550')) { (m.color.getHexString()==='2c3550') ? dark++ : past++; } }); return [past, dark]; }""")
        check('ruko gelap jadi pastel', r[1] == 0, r)
        await pg.wait_for_timeout(2500)
        check('shader tanpa error kompilasi', not [c for c in cons if 'shader' in c.lower() or 'program' in c.lower()], str(cons[:2]))
        check('tanpa error JS', not errs, str(errs[:2]))
        await b.close()
        print('HASIL:', 'LULUS' if not fails else 'GAGAL '+str(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
