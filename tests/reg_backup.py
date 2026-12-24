import os
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2)
        await ctx.add_init_script("window.__noLogin=1;window.__noExplore=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:777000,rating:4.1,day:12,branch:1,owned:['kipas','tv'],tutorialDone:true,warungName:'WARMINDO BAROKAH'}));}")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: pg.evaluate(js)
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2500)
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Pengaturan')).click()"); await pg.wait_for_timeout(300); await ev("() => document.querySelector('[data-go=cadangan]').click()"); await pg.wait_for_timeout(600)
        await pg.screenshot(path='/tmp/warmindo-qa-bk1.png')
        code = await ev("() => document.getElementById('bkCode').value")
        print('code len', len(code), code[:30])
        # rusak: potong
        await ev("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Pulihkan')).click()"); await pg.wait_for_timeout(300)
        await pg.fill('#bkIn', code[:-20]); await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(400)
        print('err potong:', await ev("() => document.getElementById('bkErr').textContent"))
        await pg.fill('#bkIn', 'halo123'); await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(400)
        print('err asal:', await ev("() => document.getElementById('bkErr').textContent"))
        # simulasikan HP baru: hapus simpanan, pulihkan dari kode
        await ev("() => localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:50000,rating:3,day:1,owned:[],tutorialDone:true}))")
        await pg.fill('#bkIn', '  ' + code[:500] + '\n' + code[500:] + ' ')   # dengan spasi/baris baru
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(500)
        print('konfirmasi:', await ev("() => document.querySelector('#modal.show .lead').textContent"))
        await ev("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(3500)
        r = await ev("() => [window.__game.econ.day, window.__game.econ.money, window.__game.econ.branch, window.__game.econ.warungName, [...window.__game.econ.owned]]")
        print('setelah pulih:', r); assert r[0] == 12 and r[1] == 777000, 'pemulihan gagal'
        print(errs); await b.close()
        assert not errs
asyncio.run(main())
