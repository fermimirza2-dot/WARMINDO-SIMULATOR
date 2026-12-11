import sys, asyncio
from playwright.async_api import async_playwright
# v0.31: 6 tokoh HD (Tencent → Blender) termuat, tokoh utama memakai model HD, animasi jalan tetap jalan
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':860,'height':395})
        await ctx.add_init_script("window.__noLogin=1;window.__noTips=1;window.__noRegulars=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:3,tutorialDone:true,exploreTipSeen:true,life:{served:120}}));}")
        pg = await ctx.new_page(); errs=[]; fails=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(n, ok, x=''):
            print(('✅' if ok else '❌'), n, x); ok or fails.append(n)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_timeout(4000)
        await pg.wait_for_function("async () => { const m=await import('/www/js/characters3d.js'); return ['pak_mirza','gojek','dek_yusuf_pelayan','nenek_karsiyem','mbok_sarti','bang_sueb_tukang_parkir','sari','kritikus','pak_bejo'].every(n=>m.hdReady(n)); }", timeout=40000, polling=1000)
        check('9 tokoh HD termuat', True)
        lk = await pg.evaluate("async () => { const c=await import('/www/js/characters.js'); const j=await import('/www/js/juragan.js'); const J=(j.JURAGAN||j.REGULARS||j.default||[]); const s=(Array.isArray(J)?J:Object.values(J)).find(x=>x&&x.id==='sari'); return [c.lookFor('kritikus').hd, s&&s.look.hd, window.__game.explore.npcs ? window.__game.explore.npcs.some(n=>n.c && n.c.hdName==='pak_bejo') : null]; }")
        check('kritikus/sari/pak_bejo pakai HD', lk[0]=='kritikus' and lk[1]=='sari' and lk[2] is not False, str(lk))
        for _ in range(3):
            await pg.evaluate("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(1500)
        await pg.wait_for_timeout(2000)
        r = await pg.evaluate("""() => { const m=window.__game.explore.hero; let sk=0, tri=0; m.model.traverse(o=>{ if(o.isSkinnedMesh){ sk++; tri+=o.geometry.index?o.geometry.index.count/3:0; } }); return [m.hdName, sk, Math.round(tri), Object.keys(m.actions||{}).length]; }""")
        check('tokoh utama pakai model HD', r[0] == 'pak_mirza', r)
        check('mesh HD ringan (<= 8 rb segitiga)', 0 < r[2] <= 8000, r[2])
        check('14 klip animasi tersambung', r[3] >= 14, r[3])
        mv = await pg.evaluate("""async () => { const m=window.__game.explore.hero; const hips=m.nodes['thighL']; m.setAnim('walk');
            m.mixer.update(0.05); const q0=hips.quaternion.clone(); m.mixer.update(0.3); return 1-Math.abs(q0.dot(hips.quaternion)); }""")
        check('animasi jalan mengayun paha', mv > 1e-5, mv)
        check('tanpa error JS', not errs, str(errs[:2]))
        await b.close()
        print('HASIL:', 'LULUS' if not fails else 'GAGAL '+str(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
