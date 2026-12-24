# v0.36: halaman Kredit (CC-BY), identitas ojol fiktif, mode grafis Hemat (aset lite, 30 fps, turun otomatis)
import asyncio
from playwright.async_api import async_playwright
def init(q, extra=''): return f"window.__noLogin=1;window.__noExplore=1;window.__noTips=1;window.__noRegulars=1;window.__noRival=1;{extra}if(!sessionStorage.s){{sessionStorage.s=1;{q}localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({{v:6,money:300000,rating:4.0,day:3,tutorialDone:true,life:{{served:120}}}}));}}"
async def main():
    fails=[]
    def check(n, ok, x=''): print(('✅' if ok else '❌'), n, x); ok or fails.append(n)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        async def buka(q, extra=''):
            c = await b.new_context(viewport={'width':844,'height':390}); await c.add_init_script(init(q, extra)); pg = await c.new_page()
            pg.errs=[]; pg.urls=[]; pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.on('request', lambda r: pg.urls.append(r.url))
            await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=40000); await pg.wait_for_timeout(4000); return c, pg
        c, pg = await buka("localStorage.setItem('warmindo-gfx','rendah');")
        lite = [u for u in pg.urls if '/assets/lite/' in u]; penuh = [u for u in pg.urls if u.endswith(('assets/gerobak_hd.glb','assets/kendaraan_hd.glb')) or '/assets/tokoh/' in u]
        check('mode Hemat memuat 11 aset lite, tanpa versi penuh', len(set(lite))==11 and not penuh, f'{len(set(lite))} / {len(penuh)}')
        t = await pg.evaluate("()=>{const w=window.__game.world;let t=0;w.cartHD.traverse(o=>{if(o.isMesh)t+=o.geometry.index.count/3});return t}")
        check('gerobak lite ≤ 12 rb segitiga', 0 < t <= 12000, str(t))
        await pg.evaluate("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Pengaturan')).click()"); await pg.wait_for_timeout(300); await pg.evaluate("()=>document.querySelector('[data-go=kredit]').click()"); await pg.wait_for_timeout(500)
        tx = await pg.evaluate("()=>document.querySelector('.credits').innerText + [...document.querySelectorAll('.credits a')].map(a=>a.href).join(' ')")
        check('kredit CC-BY lengkap (judul, pembuat, sumber, lisensi, perubahan)', all(k in tx for k in ['24 urban cars','zairiq-123','sketchfab.com/3d-models/24-urban-cars','creativecommons.org/licenses/by/4.0','Diubah']))
        await pg.evaluate("()=>document.querySelector('.credits details').open=true"); await pg.wait_for_timeout(600)
        check('teks lisensi terbaca', 'MIT' in await pg.evaluate("()=>document.querySelector('.credits pre').textContent"))
        await pg.evaluate("()=>document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(400)
        check('Kembali → menu awal', await pg.evaluate("()=>window.__game.state") == 'menu')
        check('tanpa error (Hemat)', not pg.errs, str(pg.errs[:2])); await c.close()
        c, pg = await buka("localStorage.setItem('warmindo-gfx','sedang');", 'window.__autoGfx=1;')
        check('mode Sedang memuat aset penuh', not [u for u in pg.urls if '/assets/lite/' in u])
        r = await pg.evaluate("""()=>{const g=window.__game,s0=g.state;g.state='playing';const run=(ms,n)=>{g.perf.lastFrame=0;g.perf.acc=g.perf.n=0;let t=1e6;for(let i=0;i<n;i++)g.trackPerf(t+=ms)};
            g.pixelRatio=1; run(20,900); const cepat=g.gfx; run(60,460); const lambat=g.gfx; localStorage.setItem('warmindo-gfx-manual','1'); g.applyGfx('tinggi'); g.pixelRatio=1; run(60,900); const manual=g.gfx; g.state=s0; return [cepat,lambat,manual]}""")
        check('lancar → tetap; lambat → turun otomatis; pilihan pemain dihormati', r==['sedang','rendah','tinggi'], str(r))
        ok = await pg.evaluate("async()=>{const C=await import('/www/js/characters.js');const S=new Set();for(let i=0;i<30;i++){const l=C.lookFor('ojol');S.add(l.shirt+'|'+(l.hd||''))}return [...S]}")
        check('ojol ungu & model bernama ojol', all(s.startswith('#7b3fb5') for s in ok) and any(s.endswith('ojol') for s in ok), str(ok))
        check('tanpa error (Sedang)', not pg.errs, str(pg.errs[:2])); await b.close()
    print('HASIL:', 'LULUS' if not fails else 'GAGAL '+str(fails)); raise SystemExit(1 if fails else 0)
asyncio.run(main())
