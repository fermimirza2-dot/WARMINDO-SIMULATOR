import os, sys, asyncio, json
from playwright.async_api import async_playwright
# v0.24: harga & andalan, langganan bercerita, warung saingan, musim, skill juragan
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':860,'height':395}, device_scale_factor=2)
        await ctx.add_init_script("window.__noLogin=1;window.__noExplore=1;window.__noTips=1;window.__season='tahunbaru';if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:8,tutorialDone:true,owned:['keju','bakso','kornet'],life:{served:120,earned:2000000}}));}")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        h2=lambda: ev("() => (document.querySelector('#modal.show h2')||{}).textContent")
        fails=[]
        def check(name, ok, extra=''):
            print(('✅' if ok else '❌'), name, extra); ok or fails.append(name)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        # menu awal punya tombol skill
        check('menu: tombol skill', await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].some(b=>b.textContent.includes('Skill'))"))
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(1500)
        news = await ev("() => document.querySelector('#modal.show').textContent")
        check('koran: musim tahun baru', 'Malam Tahun Baru' in news)
        check('koran: warung saingan (hari 8)', 'Mas Bro' in news)
        check('koran: langganan datang', 'Pak RT' in news)
        await pg.screenshot(path='/tmp/warmindo-qa-jr-news.png')
        check('rival mesh tampil', await ev("() => !!(window.__game.rival.mesh && window.__game.rival.mesh.parent)"))
        # atur harga
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Harga')).click()"); await pg.wait_for_timeout(500)
        check('modal harga', 'Harga' in (await h2() or ''))
        await ev("() => document.querySelector('[data-pl=\"-1\"]').click()"); await pg.wait_for_timeout(200)
        await ev("() => document.querySelector('[data-ft=\"keju\"]').click()"); await pg.wait_for_timeout(200)
        await pg.screenshot(path='/tmp/warmindo-qa-jr-harga.png')
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Simpan')).click()"); await pg.wait_for_timeout(500)
        g = await ev("() => { const g=window.__game; return {lvl:g.econ.priceLevel, ft:g.econ.featured, pm:g.pricing.priceMult, rs:g.rival.spawnMult, h:(document.querySelector('#modal.show h2')||{}).textContent} }")
        check('harga Hemat tersimpan', g['lvl']==-1 and g['ft']=='keju' and abs(g['pm']-0.9)<1e-9, json.dumps(g))
        # brosur
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Brosur')).click()"); await pg.wait_for_timeout(400)
        check('brosur aktif', await ev("() => window.__game.rival.promo"))
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Buka')).click()"); await pg.wait_for_timeout(800)
        st = await ev("() => window.__game.state")
        check('malam berjalan', st=='playing', st)
        check('saingan: spawn ditekan sesuai harga+brosur', abs(await ev("() => window.__game.rival.spawnMult") - 1.0) < 1e-9)
        # langganan datang
        await ev("() => { const g=window.__game; g.customers.clearAll(); g.regulars.at = 0; }"); await pg.wait_for_timeout(1500)
        c = await ev("() => { const c=window.__game.customers.list.find(c=>c.regular); return c && {t:c.type, r:c.regular, b:c.biasa, badge:c.arch.badge} }")
        check('Pak RT datang', c and c['r']=='pakrt' and c['badge']=='🧓' and c['b']==False, json.dumps(c))
        for _ in range(150):   # v0.35: beri waktu jalan lebih lama di emulator lambat
            if await ev("() => { const c=window.__game.customers.list.find(c=>c.regular); return c && c.state==='waiting' }"): break
            await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/warmindo-qa-jr-pakrt.png')
        # sajikan pesanan sempurna lewat nampan
        ok = await ev("""() => { const g=window.__game; const c=g.customers.list.find(c=>c.regular); if(!c||c.state!=='waiting') return 'notwaiting';
            g.selected=c; const t=g.kitchen.tray; t.noodle={type:c.order.noodle, quality:'pas'}; t.toppings=new Set(c.order.toppings); t.drink=c.order.drink; t.snack=null;
            g.serve(); return c.payout && c.payout.stars }""")
        check('Pak RT dilayani ⭐5', ok==5, str(ok))
        for _ in range(80):
            if await ev("() => window.__game.state") == 'story': break
            await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(300)
        check('kartu cerita muncul', 'Pak RT' in (await h2() or ''))
        await pg.screenshot(path='/tmp/warmindo-qa-jr-story.png')
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(300)
        r = await ev("() => ({st:window.__game.state, ch:window.__game.econ.regulars.pakrt.ch, xp:window.__game.skills.st.xp, lvl:window.__game.skills.st.lvl, fives:window.__game.econ.rival.fives})")
        check('cerita lanjut + XP + adu laris', r['st']=='playing' and r['ch']==1 and (r['xp']>0 or r['lvl']>1) and r['fives']>=1, json.dumps(r))
        # kunjungan berikut: "yang biasa"
        await ev("() => { const g=window.__game; g.econ.regulars.pakrt.next=0; g.regulars.plan(g.econ.day); g.regulars.at=0; g.customers.clearAll(); }"); await pg.wait_for_timeout(1200)
        bi = await ev("() => { const c=window.__game.customers.list.find(c=>c.regular); return c && c.biasa }")
        check('kunjungan ke-2: yang biasa', bi == True)
        for _ in range(60):
            if await ev("() => { const c=window.__game.customers.list.find(c=>c.regular); return c && c.state==='waiting' }"): break
            await pg.wait_for_timeout(400)
        await pg.wait_for_timeout(600)
        bubble = await ev("() => [...document.querySelectorAll('.bubble')].map(b=>b.textContent + (b.querySelector('img.bImg[src*=em_biasa]') ? '❓' : '')).join('|')")
        check('balon ❓ (harus hafal)', '❓' in bubble, bubble[:60])
        await pg.screenshot(path='/tmp/warmindo-qa-jr-biasa.png')
        # kembang api tahun baru
        await ev("() => { const g=window.__game; g.clock.hour = 23.8; g.seasons.fwT=0; }"); await pg.wait_for_timeout(1500)
        check('kembang api', await ev("() => window.__game.seasons.fw.length") > 0)
        await pg.screenshot(path='/tmp/warmindo-qa-jr-fw.png')
        # skill
        await ev("() => window.__game.skills.addXp(200)")
        pts = await ev("() => window.__game.skills.st.pts")
        check('naik level → poin', pts >= 2, str(pts))
        await ev("() => window.__game.pause()"); await pg.wait_for_timeout(300)
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Skill')).click()"); await pg.wait_for_timeout(400)
        await ev("() => document.querySelector('[data-sk=cepat]').click()"); await pg.wait_for_timeout(200)
        await ev("() => document.querySelector('[data-sk=hemat]').click()"); await pg.wait_for_timeout(200)
        await pg.screenshot(path='/tmp/warmindo-qa-jr-skill.png')
        sk = await ev("() => { const g=window.__game; return {bs:g.kitchen.boilSpeed, cm:g.econ.costMult, gm:g.kitchen.gasMult} }")
        check('skill aktif', abs(sk['bs']-1.1)<1e-9 and sk['cm']<1 and sk['gm']<1, json.dumps(sk))
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(300)
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(300)
        # buku langganan + bocoran
        await ev("() => window.__game.openBook()"); await pg.wait_for_timeout(400)
        await ev("() => document.querySelector('[data-tab=langganan]').click()"); await pg.wait_for_timeout(300)
        bk = await ev("() => document.querySelector('#modal.show').textContent")
        check('buku: tab langganan', 'Pak RT Darto' in bk and 'Kopi Hitam' in bk)
        await pg.screenshot(path='/tmp/warmindo-qa-jr-book.png')
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(300)
        # menang lawan saingan
        await ev("() => { const g=window.__game; g.econ.rival.fives = 12; g.customers.clearAll(); g.closeNight(true); }")
        for _ in range(30):
            if await ev("() => window.__game.state") == 'summary': break
            await pg.wait_for_timeout(400)
        print('state', await ev("() => window.__game.state"))
        sm = await ev("() => (document.querySelector('#modal.show')||{textContent:''}).textContent")
        check('rekap: Mas Bro kalah', 'gulung tikar' in sm)
        check('rekap: tombol skill', 'Skill' in sm)
        await pg.screenshot(path='/tmp/warmindo-qa-jr-sum.png')
        # simpan & muat ulang
        await pg.reload(); await pg.wait_for_timeout(2500)
        sv = await ev("() => { const e=window.__game.econ; return {pl:e.priceLevel, ft:e.featured, ch:e.regulars.pakrt&&e.regulars.pakrt.ch, lvl:e.skills&&e.skills.lvl, won:e.rival&&e.rival.won, ach:[...e.achievements].includes('rajalaris')} }")
        check('progres tersimpan', sv['pl']==-1 and sv['ft']=='keju' and sv['ch']==1 and sv['lvl']>=3 and sv['won']==1 and sv['ach'], json.dumps(sv))
        check('no js errors', not errs); print(errs[:3])
        await b.close(); sys.exit(1 if fails else 0)
asyncio.run(main())
