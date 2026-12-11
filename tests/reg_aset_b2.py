import os, sys, asyncio
from playwright.async_api import async_playwright
# v0.29: aset HD batch 2 — ikon HUD/aksi/bahan, potret, logo, latar minigame, kartu zona
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':860,'height':395}, device_scale_factor=2)
        await ctx.add_init_script("window.__noLogin=1;window.__noTips=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:8,tutorialDone:true,owned:['keju','bakso','kornet'],life:{served:120,earned:2000000}}));}")
        pg = await ctx.new_page(); errs=[]; bad=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('response', lambda r: r.status>=400 and bad.append(r.url))
        ev=pg.evaluate; fails=[]
        def check(n, ok, x=''):
            print(('✅' if ok else '❌'), n, x); ok or fails.append(n)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=30000); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/tmp/b2-menu.png')
        check('logo HD di menu', await ev("() => { const i=document.querySelector('.logo.hdLogo img'); return !!(i && i.naturalWidth>0) }"))
        n = await ev("() => document.querySelectorAll('#hud img.hudIc, #sideBtns img.hudIc, #actions img.hudIc, .act img.hudIc').length")
        check('ikon HUD & aksi terpasang', n >= 10, n)
        broken = await ev("() => [...document.querySelectorAll('img')].filter(i=>i.complete && i.naturalWidth===0 && i.src.includes('assets')).map(i=>i.src)")
        check('tidak ada gambar rusak', not broken, str(broken[:3]))
        # ikon pesanan & dapur memakai gambar
        html = await ev("async () => { const o=await import('/www/js/orders.js'); return o.orderIcons({noodle:'kuah',toppings:['telur','keju'],drink:'esteh'}).join('') }")
        check('ikon pesanan HD', html.count('<img') == 4, html[:80])
        # resep semua bergambar
        cnt = await ev("async () => { const r=await import('/www/js/recipes.js'); const L=Object.values(r).find(v=>Array.isArray(v)&&v[0]&&v[0].id); return L.filter(x=>x.img).length+'/'+L.length }")
        check('10 resep bergambar', cnt.split('/')[0]==cnt.split('/')[1], cnt)
        # kartu zona & peta
        await ev("() => { const g=window.__game; g.ui.closeModal && g.ui.closeModal(); }")
        await ev("async () => { const m=await import('/www/js/explore.js'); const C=Object.values(m).find(v=>typeof v==='function'&&v.prototype&&v.prototype.zoneCard); C.prototype.zoneCard.call({}, {id:'pasar',icon:'🧺',name:'Pasar Tradisional'}) }")
        await pg.wait_for_function("() => { const c=document.querySelector('#zoneCard.show img'); return !!(c && c.naturalWidth>0) }", timeout=1500)
        check('kartu zona tampil', True)
        # toast dialog berpotret (HTML)
        await ev("() => window.__game.ui.toast('<img class=\"porIc xs\" src=\"assets/ui/por_ucok.png\"><b>Bang Ucok:</b> tes', 'html talk')")
        await pg.wait_for_timeout(1500)
        check('toast dialog render HTML', await ev("() => !!document.querySelector('#toast img.porIc') && !document.querySelector('#toast').textContent.includes('<b>')"))
        await pg.screenshot(path='/tmp/b2-toast.png')
        check('latar minigame HD termuat', await ev("async () => { const r=await fetch('/www/assets/mg/pasar.jpg'); return r.ok }"))
        check('tidak ada 404 aset', not [u for u in bad if '/assets/' in u], str(bad[:3]))
        check('tanpa error JS', not errs, str(errs[:2]))
        await b.close()
        print('HASIL:', 'LULUS' if not fails else 'GAGAL '+str(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
