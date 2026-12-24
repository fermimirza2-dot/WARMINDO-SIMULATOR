# v0.37: menu baru, Toko bertab, Tujuan, Jalur Juragan, misi mingguan, Tur Nusantara, setoran cabang, jatah iklan, izin UMP
import asyncio, json, os
from playwright.async_api import async_playwright
SAVE={'v':6,'money':19000000,'rating':4.2,'day':41,'branch':3,'ended':True,'endDay':36,'branchSince':30,'branchOmzet':7000000,'tutorialDone':True,'exploreTipSeen':True,'life':{'served':900},
  'owned':['burner2','burner3','koki','kornet','keju','bakso','asisten','pelayan'],'tokens':3,'setoranAt':1}
fail=[]
def check(n,ok,x=''):
    print(('✅' if ok else '❌'),n,x)
    if not ok: fail.append(n)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None,args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    errs=[]
    async def buka(save,extra='',vp=(844,390)):
      c=await b.new_context(viewport={'width':vp[0],'height':vp[1]})
      await c.add_init_script("window.__noLogin=1;window.__noTips=1;window.__noExplore=1;window.__noRegulars=1;window.__noRival=1;window.__noTraffic=1;"+extra+("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1',%s)}"%json.dumps(json.dumps(save)) if save else ''))
      pg=await c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn',timeout=40000); await pg.wait_for_timeout(1500); return c,pg
    clk=lambda pg,t:pg.evaluate("t=>{const b=[...document.querySelectorAll('#modal.show button')].find(b=>b.textContent.includes(t)&&!b.disabled); if(!b) return false; b.click(); return true}",t)
    # --- pemain baru: menu ringkas
    c,pg=await buka(None); n=await pg.evaluate("()=>document.querySelectorAll('#modal.show .mBtn').length"); check('pemain baru: hanya 2 tombol',n==2,n); await c.close()
    # --- menu & pengaturan
    c,pg=await buka(SAVE); ev=pg.evaluate
    check('menu: 7 tombol, 1 utama', await ev("()=>[document.querySelectorAll('.mBtn').length,document.querySelectorAll('.mBtn.primary').length].join()")=='7,1')
    # setoran
    m0=await ev("()=>window.__game.econ.money"); await clk(pg,'Ambil'); await pg.wait_for_timeout(200); m1=await ev("()=>window.__game.econ.money")
    check('setoran 8 jam × 3 cabang', m1-m0==144000, m1-m0); check('setoran tidak bisa dobel', not await ev("()=>!!document.querySelector('[data-set]')"))
    await clk(pg,'Pengaturan'); a=await ev("()=>window.__game.sfx.musicOn"); await ev("()=>document.querySelector('[data-sw=musik]').click()"); check('saklar musik', a!=await ev("()=>window.__game.sfx.musicOn"))
    for go in ['cara','statistik','cadangan','lapor','privasi','kredit']:
      await ev("g=>document.querySelector(`[data-go=${g}]`).click()",go); await pg.wait_for_function("()=>!document.querySelector('.setGrid')",timeout=15000); await pg.wait_for_timeout(300)
      ok=await clk(pg,'Kembali') or await clk(pg,'Tutup'); await pg.wait_for_timeout(150)
      check('pengaturan → '+go+' → kembali', ok and await ev("()=>!!document.querySelector('.setGrid')"))
    await clk(pg,'Kembali')
    # toko
    await clk(pg,'Toko'); check('toko: saran ≤3', 1<=await ev("()=>document.querySelectorAll('.shopGrid .shopItem').length")<=3)
    for t in ['dapur','menu','warung','pegawai','tema']:
      await ev("t=>document.querySelector(`[data-tab=${t}]`).click()",t); check('toko tab '+t, await ev("()=>document.querySelectorAll('.shopItem').length")>0)
    check('tema Batik terkunci', 'tingkat 20' in await ev("()=>document.querySelector('.shop').textContent")); await clk(pg,'Tutup toko')
    # tur
    await clk(pg,'Tujuan'); await ev("()=>document.querySelector('[data-tab=tur]').click()"); check('tur: 6 kota', await ev("()=>document.querySelectorAll('[data-city]').length")==6)
    m0=await ev("()=>window.__game.econ.money"); await ev("()=>document.querySelector('[data-city=\"1\"]').click()"); await clk(pg,'Berangkat'); await pg.wait_for_timeout(500)
    s=await ev("()=>{const g=window.__game,e=g.econ;return {c:g.tur.city.id,d:e.money,o:e.branchOmzet,r:e.recipes.has('lethek'),sp:g.bonus.spawn,badge:document.getElementById('stBranch').textContent}}")
    check('tur: pindah ke Jogja', s['c']=='jogja' and m0-s['d']==2500000 and s['o']==0 and s['r'] and s['sp']>=.25 and 'Yogyakarta' in s['badge'], s)
    khas=await ev("async()=>{const m=await import('./js/orders.js');let n=0;for(let i=0;i<4000;i++)if(m.randomOrder(41).special==='lethek')n++;return n/4000}"); check('menu khas sering dipesan', .12<khas<.4, round(khas,3))
    await ev("()=>{const g=window.__game;g.econ.branchOmzet=8e6;for(let i=0;i<60;i++)g.quests.track('serve',{c:{type:'reguler'},tray:{noodle:{type:'goreng'},toppings:i<16?['telur','sayur']:[],drink:null},stars:5})}")
    p0=await ev("()=>window.__game.econ.priceMult"); await clk(pg,'Kembali'); check('menu menyorot bintang', 'Ambil Bintang' in await ev("()=>document.querySelector('.goalCard').textContent"))
    await ev("()=>document.querySelector('[data-goal]').click()"); await clk(pg,'Ambil Bintang'); await pg.wait_for_timeout(200)
    s=await ev("()=>({s:window.__game.econ.tour.stars,p:window.__game.econ.priceMult,n:document.querySelectorAll('[data-city]').length})"); check('bintang & harga naik', s['s'][1]==1 and abs(s['p']/p0-1.08)<.001, s); check('kota selesai tidak bisa diulang di putaran ini', s['n']==5)
    # jalur & misi mingguan
    await ev("()=>{const j=window.__game.jalur;j.st.pts=1600;j.st.got=0;j.st.list.forEach(m=>m.p=j.tpl(m.id).n)}"); await ev("()=>document.querySelector('[data-tab=jalur]').click()")
    t0=await ev("()=>window.__game.econ.tokens"); await ev("()=>document.querySelector('[data-jalur]').click()"); s=await ev("()=>({b:window.__game.econ.skinsOwned.has('batik'),t:window.__game.econ.tokens,c:window.__game.jalur.claimable,a:window.__game.econ.achievements.has('jalur10')})")
    check('jalur: semua hadiah + tema Batik + gelar', s['b'] and s['c']==0 and s['a'] and s['t']-t0>20, s)
    old=await ev("()=>{const g=window.__game,j=g.jalur,q=j.st;q.season-=1;q.pts=170;q.got=0;const m=g.econ.money,t=g.econ.tokens;const s=j.st;return [g.econ.money-m>0,g.econ.tokens-t,s.pts,s.got]}"); check('ganti musim: hadiah lama tidak hangus', old==[True,2,0,0], old)
    # simpan–muat
    await ev("()=>window.__game.econ.save()"); await pg.reload(); await pg.wait_for_selector('#modal.show .mBtn',timeout=40000); await pg.wait_for_timeout(1200)
    s=await ev("()=>({c:window.__game.econ.tour.stars[1],b:window.__game.econ.skinsOwned.has('batik'),j:!!window.__game.econ.jalur})"); check('progres v0.37 tersimpan', s=={'c':1,'b':True,'j':True}, s)
    # iklan simulasi & jatah
    r=await ev("async()=>{const a=await import('./js/ads.js');const out=[];for(let i=0;i<3;i++){const p=a.showRewardedAd(()=>out.push(1),{place:'token'});await new Promise(r=>setTimeout(r,3300));const b=document.querySelector('#adClaim');b&&b.click();out.push(await p)}return [out,a.adLeft('token')]}")
    check('jatah iklan token 2/hari', r==[[1,True,1,True,False],0], r); await c.close()
    # tombol Buka Cabang: paling atas bila siap, dan isi terbawah tiap tab tidak tertutup tombol Tutup
    for siap in (True,False):
      c,pg=await buka(dict(SAVE,ended=False,branch=0,branchSince=1,branchOmzet=3300000 if siap else 900000,day=9)); await clk(pg,'Toko'); await pg.wait_for_timeout(300)
      r=await pg.evaluate("async()=>{const c=document.getElementById('modalCard'),t=e=>{const b=e.getBoundingClientRect();return b},x=document.querySelector('#btnExpand');const top=t(x).bottom<t(document.querySelector('.mBtns')).top+4;const out=[top];for(const k of ['saran','dapur','menu','warung','pegawai','tema']){document.querySelector(`[data-tab=${k}]`).click();c.scrollTop=9999;await new Promise(r=>setTimeout(r,120));const L=[...document.querySelectorAll('.shop button,.shop .shopItem')].pop();out.push(t(L).bottom<=t(document.querySelector('.mBtn.primary')).top+3)}return out}")
      check('toko: tombol tidak tertutup, siap='+str(siap), all(r[1:]) and (r[0] or not siap), r); await c.close()
    # AdMob tiruan: izin → muat → tampil → hadiah hanya sekali; ditolak → tanpa hadiah
    mock="window.__log=[];window.Capacitor={isNativePlatform:()=>true,Plugins:{AdMob:{requestConsentInfo:async()=>{__log.push('izin');return {canRequestAds:window.__izin!==0,isConsentFormAvailable:false,privacyOptionsRequirementStatus:'REQUIRED'}},initialize:async()=>__log.push('init'),prepareRewardVideoAd:async()=>__log.push('muat'),addListener:async(n,f)=>{window.__tutup=f;return {remove(){}}},showRewardVideoAd:async()=>{__log.push('tampil');if(window.__batal){const e=new Error('x');e.code='REWARDED_AD_CANCELLED';throw e}setTimeout(()=>{__log.push('tutup');window.__tutup()},300);return {amount:1}}}}};"
    c,pg=await buka(SAVE,mock)
    r=await pg.evaluate("async()=>{const a=await import('./js/ads.js');window.__izin=0;const x=await a.showRewardedAd(()=>__log.push('HADIAH'),{place:'laporan'});window.__izin=1;const y=await a.showRewardedAd(()=>__log.push('HADIAH'),{place:'laporan'});window.__batal=1;const z=await a.showRewardedAd(()=>__log.push('HADIAH'),{place:'laporan'});return [x,y,z,a.adLeft('laporan'),a.needsAdPrivacy(),__log.join()]}")
    check('AdMob: tanpa izin tidak ada iklan; hadiah setelah iklan ditutup; batal = tanpa hadiah', r[:5]==[False,True,False,5,True] and r[5].startswith('izin,izin,init,muat,tampil,tutup,HADIAH') and r[5].count('HADIAH')==1, r); await c.close()
    # HUD tidak tertutup & layar tidak meluber
    for vp in [(844,390),(667,375),(390,800),(1366,700)]:
      c,pg=await buka(SAVE,vp=vp); await pg.evaluate("()=>{const g=window.__game;g.ui.closeModal();g.startDay();g.openWarung()}"); await pg.wait_for_timeout(700)
      r=await pg.evaluate("()=>{const m=document.getElementById('hudMoney').getBoundingClientRect(),p=m.x+m.width/2,q=document.querySelector('.pill.money').getBoundingClientRect(),s=document.querySelector('.shift').getBoundingClientRect();const M=document.getElementById('hudMoney');return [m.bottom<=s.top+1,m.right<=q.right+1&&M.scrollWidth<=M.clientWidth+1]}")
      await pg.evaluate("()=>{window.__game.pause()}"); await clk(pg,'Toko'); await pg.wait_for_timeout(200)
      o=await pg.evaluate("()=>{const c=document.getElementById('modalCard'),r=c.getBoundingClientRect();return [r.left>=-1,r.right<=innerWidth+1,r.top>=-1,r.bottom<=innerHeight+1,c.scrollWidth<=c.clientWidth+2]}")
      check(f'HUD & toko pas di {vp[0]}x{vp[1]}', all(r) and all(o), (r,o)); await c.close()
    check('tanpa galat JS', not errs, errs[:3]); await b.close()
  print('LULUS' if not fail else 'GAGAL '+str(fail)); assert not fail
asyncio.run(main())
