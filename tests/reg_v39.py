# v0.39: suara rekaman, latar cabang, modal cabang, pengingat & Cadangan Google (plugin Android ditiru)
import asyncio, json, os
from playwright.async_api import async_playwright
KEY='warmindo-sim-save-v1'
SAVE={'v':6,'money':9000000,'rating':4.2,'day':12,'branch':1,'branchSince':9,'tutorialDone':True,'exploreTipSeen':True,'life':{'served':90},'owned':['kornet','bakso'],'tokens':1}
MOCK="""window.__n={sched:null,cancel:0,chan:null,perm:'%s'};
const P={d:JSON.parse(sessionStorage.pref||'{}')};const S=()=>sessionStorage.pref=JSON.stringify(P.d);window.__pref=P;
window.Capacitor={Plugins:{Preferences:{get:async({key})=>({value:P.d[key]??null}),set:async({key,value})=>{P.d[key]=value;S()},remove:async({key})=>{delete P.d[key];S()}},
LocalNotifications:{requestPermissions:async()=>({display:__n.perm}),createChannel:async(c)=>{__n.chan=c},cancel:async()=>{__n.cancel++;__n.sched=null},schedule:async(o)=>{__n.sched=o.notifications.map(n=>({...n,at:n.schedule.at.getTime(),h:n.schedule.at.getHours(),d:n.schedule.at.toDateString()}))}}}};"""
fail=[]
def check(n,ok,x=''):
    print(('✅' if ok else '❌'),n,x)
    if not ok: fail.append(n)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None,args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    errs=[]
    async def buka(save,extra=''):
      c=await b.new_context(viewport={'width':844,'height':390})
      await c.add_init_script("window.__noTips=1;window.__noRegulars=1;window.__noRival=1;window.__noTraffic=1;window.__noLogin=1;window.__noExplore=1;"+extra+("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('%s',%s)}"%(KEY,json.dumps(json.dumps(save))) if save else ''))
      pg=await c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn',timeout=40000); await pg.wait_for_timeout(1200); return c,pg
    MULAI="()=>{const g=window.__game;g.ui.closeModal();g.startDay();g.openWarung();g.weather.set('cerah',true);g.events.timer=9999;g.customers.spawnTimer=9999}"
    # ---------- 1. suara
    c,pg=await buka(SAVE); ev=pg.evaluate
    s=await ev("""async()=>{const f=window.__game.sfx;f.unlock();const ok=await f.loadPack();await f.unpack('hujan');await f.unpack('jangkrik');await f.unpack('obrolan');await f.unpack('rebus');
      const w=(ms)=>new Promise(r=>setTimeout(r,ms));
      const src="registerProcessor('puncak',class extends AudioWorkletProcessor{constructor(){super();this.m=0;this.port.onmessage=()=>{this.port.postMessage(this.m);this.m=0}}process(i){for(const v of i[0][0]||[])this.m=Math.max(this.m,Math.abs(v));return true}})";
      await f.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));const an=new AudioWorkletNode(f.ctx,'puncak',{numberOfOutputs:0});   // tiap sampel diukur, tidak ada yang terlewat
      const ambil=()=>new Promise(r=>{an.port.onmessage=e=>r(+e.data.toFixed(3));an.port.postMessage(0)});const peak=async(ms)=>{await w(ms);return ambil()};
      f.musicBus.gain.value=0;f.musicBus.disconnect();f.master.connect(an);await w(300);await ambil();const out={ok,state:f.ctx.state,n:Object.keys(f.bank).length,diam:await peak(150),p:{}};
      const F={bel:()=>f.bell(),kasir:()=>f.cash(),koin:()=>f.coin(1),aduk:()=>f.stir(),saji:()=>f.serve(),seruput:()=>f.slurp(),topping:()=>f.plop(),api:()=>f.fwoosh(),petir:()=>f.thunder(),sorak:()=>f.cheer(),motor:()=>f.honk('motor'),mobil:()=>f.honk('mobil'),ting:()=>f.ting(),meong:()=>f.meow(),dengkur:()=>f.purr(),lap:()=>f.scrub(),kesal:()=>f.angry(),menang:()=>f.fanfare(),tabrak:()=>f.crash()};
      for(const k in F){const n0=f.bankN;F[k]();const v=await peak(900);out.p[k]=f.bankN>n0?v:-1;await w(120);await ambil()}
      return out}""")
    check('23 rekaman termuat', s['ok'] and s['n']==23 and s['state']=='running', (s['n'],s['state']))
    check('19 efek memakai rekaman, terdengar, tidak pecah', s['diam']<.02 and all(.03<v<=1 for v in s['p'].values()), s['p'])
    m=await ev("()=>{const f=window.__game.sfx;f.setEnabled(false);const n=f.bankN;f.cash();f.startBoil();const r=[f.bankN-n,!!f.boil];f.setEnabled(true);f.startBoil();r.push(!!f.boil&&f.boil.bubbles===0);f.stopBoil();r.push(f.boil);return r}")
    check('suara mati = benar-benar diam; rebusan memakai rekaman', m==[0,False,True,None], m)
    r=await ev("async()=>{const f=window.__game.sfx;f.setRain(2);await new Promise(r=>setTimeout(r,1500));const a=!!f.rainReal&&f.rainReal.gain.value>.4;f.setRain(0);await new Promise(r=>setTimeout(r,2500));return [a,f.rainReal.gain.value<.05]}")
    check('hujan: rekaman menyala & padam', r==[True,True], r)
    await ev(MULAI)
    await ev("()=>{const g=window.__game;g.customers.forceOrder={noodle:'kuah',toppings:[],drink:null};g.customers.trySpawn('reguler');window.__s=[];for(const k of ['serve','slurp']){const o=g.sfx[k].bind(g.sfx);g.sfx[k]=()=>{__s.push(k);o()}}}")
    await pg.wait_for_function("()=>window.__game.customers.list.some(c=>c.state==='waiting')",timeout=60000)
    await ev("()=>{const g=window.__game,c=g.customers.list.find(c=>c.state==='waiting');g.serveTray(c,{noodle:{type:'kuah',quality:'pas'},toppings:new Set(),drink:null})}")
    try: await pg.wait_for_function("()=>window.__s.includes('serve')&&window.__s.includes('slurp')",timeout=30000); ok=True
    except Exception: ok=False
    check('mangkuk mendarat + srupuut saat makan', ok, await ev("()=>window.__s"))
    # ---------- 2. latar cabang
    out=[]
    for i,k in [(1,'kampus'),(2,'stasiun'),(3,'kantor'),(0,None)]:
      await ev("i=>{window.__game.econ.branch=i;window.__game.resize()}",i)
      try: await pg.wait_for_function("k=>window.__game.backdrop.kota===k&&window.__game.backdrop.active",arg=k,timeout=20000)
      except Exception: pass
      out.append(await ev("()=>window.__game.backdrop.kota"))
    check('latar cabang 1–4 berbeda', out==['kampus','stasiun','kantor',None], out)
    # ---------- 3. modal cabang
    m=await ev("""async()=>{const S=await import('./js/setoran.js'),C=await import('./js/config.js'),e=window.__game.econ;e.branch=1;e.money=5e6;e.modal=0;e.setoranAt=Date.now();const a=S.setoranRate(e),c=S.modalCost(e),ok=S.buyModal(e),b=S.setoranRate(e),uang=e.money;
      e.modal=C.SETORAN.upMax;const max=S.buyModal(e);e.modal=1;e.money=10;const miskin=S.buyModal(e);e.money=uang;e.save();const j=JSON.parse(localStorage.getItem('%s'));return {a,b,c,ok,uang,max,miskin,sv:j.modal}}"""%KEY)
    check('modal cabang: bayar, setoran naik 30%, ada batas, tersimpan', m['ok'] and abs(m['b']/m['a']-1.3)<.01 and m['uang']==5e6-m['c'] and not m['max'] and not m['miskin'] and m['sv']==1, m)
    check('web: tidak ada saklar Pengingat', await ev("async()=>{const M=await import('./js/menus.js');M.settings(window.__game);return !document.querySelector('[data-sw=kabar]')}")); await c.close()
    # ---------- 4. pengingat (Android tiruan)
    c,pg=await buka(dict(SAVE,setoranAt=0),MOCK%'granted'); ev=pg.evaluate
    check('tawaran pengingat muncul di menu', await ev("()=>!!document.querySelector('#tawarNotif')"))
    await ev("()=>document.querySelector('[data-nt=\"1\"]').click()"); await pg.wait_for_timeout(600)
    check('Mau → menyala, tawaran hilang, kanal dibuat', await ev("()=>localStorage.getItem('warmindo-notif')==='1'&&!document.querySelector('#tawarNotif')&&__n.chan.id==='kabar'"))
    await ev("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"); await pg.wait_for_timeout(500)
    n=await ev("()=>__n.sched"); now=await ev("()=>Date.now()")
    check('ditutup → 1–3 pengingat, 1/hari, tidak malam hari, tidak minta alarm persis', n and 1<=len(n)<=3 and len({x['d'] for x in n})==len(n) and all(9<=x['h']<21 and x['at']>now and x['isExactNotification'] is False for x in n), [(x['title'],x['h']) for x in n or []])
    pr=await ev("k=>JSON.parse(__pref.d[k]||'{}').day",KEY); check('simpanan disalin ke penyimpanan Android', pr==12, pr)
    await ev("()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"); await pg.wait_for_timeout(400)
    check('dibuka lagi → pengingat dibatalkan', await ev("()=>__n.sched===null"))
    q=await ev("""async()=>{const N=await import('./js/notif.js');const T=(h)=>N.quiet(new Date(2027,0,31,h,30)).toString().slice(4,21);return [T(8),T(12),T(22),T(2)]}""")
    check('jam tenang benar (termasuk ganti bulan)', q==['Jan 31 2027 09:00','Jan 31 2027 12:30','Feb 01 2027 09:00','Jan 31 2027 09:00'], q)
    e=await ev("async()=>{const M=await import('./js/musim.js');const f=(id,d)=>{const x=M.seasonEnd(id,new Date(d+'T12:00'));return x&&x.toDateString()};return [f('tahunbaru','2026-12-25'),f('ramadan','2027-02-20'),f('imlek','2026-07-01')]}")
    check('tanggal akhir event benar', e==['Sun Jan 03 2027','Tue Mar 09 2027',None], e)
    await ev("async()=>{const M=await import('./js/menus.js');M.settings(window.__game)}"); await ev("()=>document.querySelector('[data-sw=kabar]').click()"); await pg.wait_for_timeout(400)
    check('saklar Pengaturan mematikan', await ev("()=>localStorage.getItem('warmindo-notif')==='0'&&document.querySelector('[data-sw=kabar]').getAttribute('aria-checked')==='false'"))
    # ---------- 5. pasang ulang: localStorage kosong, salinan Android ada
    await ev("()=>{window.addEventListener('pagehide',()=>localStorage.clear())}"); await pg.goto('http://localhost:8765/www/privacy.html'); await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn',timeout=40000); await pg.wait_for_timeout(800)
    r=await ev("()=>({d:window.__game.econ.day,m:window.__game.econ.money,t:document.body.innerText.includes('dipulihkan dari Cadangan Google')})")
    check('pasang ulang → progres kembali + pemberitahuan', r['d']==12 and r['m']==9000000 and r['t'], r)
    await ev("()=>window.__game.econ.wipe()"); await pg.wait_for_timeout(1800)
    check('Mulai dari awal → salinan ikut terhapus', await ev("k=>!__pref.d[k]",KEY)); await c.close()
    c,pg=await buka(SAVE,MOCK%'denied'); await pg.evaluate("()=>document.querySelector('[data-nt=\"1\"]').click()"); await pg.wait_for_timeout(500)
    check('izin ditolak → tetap mati, tidak menawarkan lagi', await pg.evaluate("()=>localStorage.getItem('warmindo-notif')==='0'&&!document.querySelector('#tawarNotif')")); await c.close()
    check('tanpa galat JS', not errs, errs[:3]); await b.close()
  print('LULUS' if not fail else 'GAGAL '+str(fail)); assert not fail
asyncio.run(main())
