# v0.34: visual minigame — sprite HD (render 3D) termuat & dipakai, latar lembut, tanpa error saat menggambar
import asyncio
from playwright.async_api import async_playwright
SPR=['senam_idle','senam_up','senam_down','senam_left','senam_right','kiper','pemancing','tinju_guard','tinju_windup','tinju_punch','tinju_hurt','tinju_dizzy','motor']
GAMES=['senamPagi','rapikanKamar','tangkapTelur','cuciMotor','penalti','aduLayangan','tinjuKampung','mancing','petikMangga','timbangPas']
async def main():
    fails=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        c=await b.new_context(viewport={'width':844,'height':390})
        await c.add_init_script("window.__noLogin=1;window.__noTips=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:3,tutorialDone:true,life:{served:120}}));}")
        pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        def check(n, ok, x=''):
            print(('✅' if ok else '❌'), n, x); ok or fails.append(n)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2000)
        await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(5000)
        for _ in range(6):
            await pg.evaluate("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(300)
        st = await pg.evaluate("async (L) => { const r=[]; for (const k of L) { const res=await fetch('assets/mg/spr/'+k+'.webp'); r.push(res.ok); } return r; }", SPR)
        check(f'{len(SPR)} sprite HD tersedia', all(st), str(st))
        for gname in GAMES:
            await pg.evaluate(f"async()=>{{ const M=await import('/www/js/minigames.js'); window.__game.explore.overlay(M.{gname}, r=>{{}}); }}")
            await pg.wait_for_timeout(2600)
            px = await pg.evaluate("()=>{ const cv=document.querySelector('#mg canvas'); const x=cv.getContext('2d').getImageData(cv.width/2|0, cv.height/2|0, 1, 1).data; return [x[0],x[1],x[2],x[3]]; }")
            check(f'{gname} tergambar', px[3] > 0, str(px))
            await pg.evaluate("()=>{ const x=document.querySelector('#mg .mgX'); x&&x.click(); }"); await pg.wait_for_timeout(600)
            await pg.evaluate("()=>{ for(let i=0;i<3;i++){const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click();} const g=window.__game; if(g.state==='exploreModal'&&!document.querySelector('#modal.show')&&!document.querySelector('#mg.show')) g.state='explore'; }"); await pg.wait_for_timeout(400)
        check('tanpa error JS', not errs, str(errs[:2]))
        await b.close()
    print('HASIL:', 'LULUS' if not fails else 'GAGAL '+str(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
