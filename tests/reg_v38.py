# v0.38: malam pertama, beruntun & efek, event musiman, latar per kota
import asyncio, json, os
from playwright.async_api import async_playwright
SAVE={'v':6,'money':900000,'rating':4.2,'day':8,'branch':0,'branchSince':1,'tutorialDone':True,'exploreTipSeen':True,'life':{'served':90},'owned':['kornet','bakso'],'tokens':1}
TUR=dict(SAVE,day=41,branch=3,ended=True,endDay=36,tour={'city':1,'stars':[0]*6,'khas':0,'five':0,'done':False})
fail=[]
def check(n,ok,x=''):
    print(('✅' if ok else '❌'),n,x)
    if not ok: fail.append(n)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None,args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    errs=[]
    async def buka(save,extra=''):
      c=await b.new_context(viewport={'width':844,'height':390})
      await c.add_init_script("window.__noTips=1;window.__noRegulars=1;window.__noRival=1;window.__noTraffic=1;"+extra+("window.__noLogin=1;window.__noExplore=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1',%s)}"%json.dumps(json.dumps(save)) if save else ''))
      pg=await c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn',timeout=40000); await pg.wait_for_timeout(1500); return c,pg
    MULAI="()=>{const g=window.__game;g.ui.closeModal();g.startDay();g.openWarung();g.weather.set('cerah',true);g.events.timer=9999;g.customers.spawnTimer=9999}"
    SAJI="async([bagus,by])=>{const g=window.__game;const c=g.customers.list.find(c=>c.state==='waiting');if(!c)return null;c.patience=c.maxPatience;const o=c.order;g.serveTray(c,{noodle:o.noodle?{type:o.noodle,quality:bagus?'pas':'lembek'}:null,toppings:new Set(bagus?o.toppings:['cabai','sayur']),drink:bagus?o.drink:'kopi',snack:o.snack},by);return [c.payout.stars,c.payout.tip,g.combo]}"
    async def tamu(pg,n):
      await pg.evaluate("n=>{const g=window.__game;for(let i=0;i<n;i++){g.customers.forceOrder={noodle:'goreng',toppings:['telur'],drink:null};g.customers.trySpawn('reguler')}}",n)
      for _ in range(60):
        if await pg.evaluate("n=>window.__game.customers.list.filter(c=>c.state==='waiting').length>=n",n): return
        await pg.wait_for_timeout(500)
    # --- pemain baru: 1 ketukan → masak (absen & koran tidak muncul)
    c,pg=await buka(None); ev=pg.evaluate
    check('pemain baru langsung ke menu (tanpa absen)', 'Mulai Main' in await ev("()=>document.querySelector('#modalCard').innerText"))
    await ev("()=>document.querySelector('.mBtn.primary').click()"); await pg.wait_for_timeout(500)
    s=await ev("()=>{const g=window.__game;return {st:g.state,t:g.tutorial.active,r:g.clock.rate,q:g.quests.list.map(q=>q.tid),sayur:g.econ.stock.sayur}}")
    check('1 ketukan langsung memasak', s['st']=='playing' and s['t'], s); check('misi awal mudah & malam lebih singkat', s['q'][0]=='layani' and s['r']>1 and s['sayur']==8, s)
    # keluar di tengah tutorial tidak mengunci fitur
    await ev("()=>{const e=window.__game.econ;e.life.served=1;e.tutorialDone=false;e.save()}"); await pg.reload(); await pg.wait_for_selector('#modal.show .mBtn',timeout=40000); await pg.wait_for_timeout(1000)
    await ev("()=>window.__game.startDay()"); check('keluar di tengah tutorial tetap aman', await ev("()=>window.__game.econ.tutorialDone")); await c.close()
    # --- QRIS baru mulai malam ke-5
    c,pg=await buka(dict(SAVE,day=4)); ev=pg.evaluate; await ev(MULAI)
    r=await ev("()=>{const g=window.__game,o=g.openQris,k=g.collect,m=g.night.maybeBon;let n=0;g.openQris=()=>n++;g.collect=()=>{};g.night.maybeBon=()=>false;for(let i=0;i<300;i++)g.onPay({type:'reguler',payout:{amount:1,tip:0}});const a=n;g.econ.day=5;for(let i=0;i<300;i++)g.onPay({type:'reguler',payout:{amount:1,tip:0}});g.openQris=o;g.collect=k;g.night.maybeBon=m;return [a,n]}"); check('QRIS mulai malam ke-5', r[0]==0 and r[1]>10, r); await c.close()
    # --- beruntun + efek
    c,pg=await buka(SAVE,"window.__season=null;"); ev=pg.evaluate; await ev(MULAI); await tamu(pg,3)
    a=await ev(SAJI,[True,None]); n=await ev("()=>window.__game.fx.P.length"); check('bintang 5 memunculkan efek', a[0]==5 and n>0, (a,n))
    await ev(SAJI,[True,'pelayan']); check('antaran pelayan tidak menambah beruntun', await ev("()=>window.__game.combo")==1)
    await ev("()=>{window.__game.combo=6}"); d=await ev(SAJI,[True,None]); check('beruntun naik & tampil', d[2]==7 and await ev("()=>document.getElementById('combo').className.includes('on')"), d)
    await tamu(pg,1); d=await ev(SAJI,[False,None]); check('sajian jelek memutus beruntun', d[0]<4 and d[2]==0 and not await ev("()=>document.getElementById('combo').className"), d)
    await ev("()=>{window.__game.fx.confetti(300)}"); check('partikel dibatasi', await ev("()=>window.__game.fx.P.length")<=160)
    await pg.wait_for_function('()=>!window.__game.fx.on',timeout=60000); check('efek berhenti sendiri (hemat baterai)', await ev("()=>!window.__game.fx.on"))
    # target selalu terlihat & bisa diklaim dari situ
    m0=await ev("()=>{const g=window.__game;g.quests.list[0].progress=g.quests.list[0].target;g.ui.renderQuests(g.quests);return g.econ.money}"); await ev("()=>document.getElementById('tgtChip').click()"); check('klaim misi dari papan target', await ev("()=>window.__game.econ.money")>m0); await c.close()
    # --- kalender musim
    c,pg=await buka(SAVE,"window.__season='agustusan';"); ev=pg.evaluate
    r=await ev("async()=>{const m=await import('./js/musim.js');return ['2026-12-24','2027-01-03','2027-02-03','2027-02-20','2027-03-12','2027-08-17','2027-05-05','2028-02-27'].map(d=>m.seasonAt(new Date(d+'T12:00:00')))}")
    check('kalender musim', r==['tahunbaru','tahunbaru','imlek','ramadan','lebaran','agustusan',None,'lebaran'], r)
    await ev(MULAI); r=await ev("()=>{const g=window.__game,s=g.seasons;const a=!!s.deco&&s.deco.children.length;for(let i=0;i<80;i++)g.quests.track('serve',{c:{type:'x'},tray:{},stars:5});for(let i=0;i<8;i++)g.jalur.onEvent('minigame');return [a,s.ready]}"); check('dekorasi 17-an & misi event selesai', r==[3,True], r)
    r=await ev("()=>{const g=window.__game;const a=g.seasons.claim(),b=g.seasons.claim();g.econ.skin='merdeka';g.applyUpgrades();g.econ.save();return [a,b,g.econ.skinsOwned.has('merdeka'),g.world.cartHDActive]}"); check('tema Merah Putih: sekali ambil, gerobak tetap HD', r==[True,False,True,True], r)
    await ev("()=>{for(const s of ['imlek','ramadan','lebaran','tahunbaru',null]){window.__season=s;window.__game.seasons.decorate()}}"); check('dekorasi ganti & bersih', await ev("()=>window.__game.seasons.deco===null&&!window.__game.scene.getObjectByName('dekorMusim')"))
    await pg.reload(); await pg.wait_for_selector('#modal.show .mBtn',timeout=40000); await pg.wait_for_timeout(1000); check('progres event tersimpan', await ev("()=>window.__game.econ.musim&&window.__game.econ.musim.got===true")); await c.close()
    # --- latar kota
    c,pg=await buka(TUR); ev=pg.evaluate; await ev(MULAI); out=[]
    for i,k in enumerate(['bandung','jogja','surabaya','medan','makassar','denpasar']):
      await ev("i=>{window.__game.econ.tour.city=i}",i)
      for _ in range(40):
        await pg.wait_for_timeout(300)
        if await ev("()=>window.__game.backdrop.kota")==k: break
      out.append(await ev("()=>window.__game.backdrop.kota")==k)
    check('6 latar kota termuat', all(out), out)
    await ev("()=>{window.__game.econ.tour.city=-1;window.__game.econ.branch=0}"); await pg.wait_for_timeout(1500); check('kembali ke kampung asal', await ev("()=>window.__game.backdrop.kota===null&&window.__game.backdrop.active")); await c.close()
    check('tanpa galat JS', not errs, errs[:3]); await b.close()
  print('LULUS' if not fail else 'GAGAL '+str(fail)); assert not fail
asyncio.run(main())
