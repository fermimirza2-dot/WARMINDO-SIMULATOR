import asyncio, json, sys
from playwright.async_api import async_playwright
D=float(sys.argv[1]); TS=float(sys.argv[2]) if len(sys.argv)>2 else 2
BOT=open('' + __import__('os').path.join(__import__('os').path.dirname(__file__),'warung-bot.js') + '').read()
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    c=await b.new_context(viewport={'width':844,'height':390})
    await c.add_init_script("window.__noLogin=1;window.__noExplore=1;window.__noTips=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:150000,rating:3.5,day:5,tutorialDone:true,life:{served:120}}));}")
    pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_selector('#modal.show .mBtn', timeout=25000); await pg.wait_for_timeout(2000)
    await pg.evaluate("() => document.querySelector('#modal.show .mBtn.primary').click()"); await pg.wait_for_timeout(1000)
    await pg.evaluate("() => [...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Buka')).click()"); await pg.wait_for_timeout(2500)
    await pg.evaluate(f"async () => {{ const O=await import('/www/js/orders.js'); window.__eff=O.effectiveOrder; window.__botD={D}; window.__stirTaps=(await import('/www/js/config.js')).STIR_TAPS; const g=window.__game; if(g.tutorial&&g.tutorial.active) g.tutorial.finish(true); g.timeScale={TS}; }}")
    await pg.evaluate(BOT)
    s0=await pg.evaluate("()=>({money:window.__game.econ.money, rating:window.__game.econ.rating})")
    # bot ticks driven from page rAF using game dt approximation
    await pg.evaluate("""()=>{ const g=window.__game; let lh=g.clock.hour; const SEC=420/9; function f(){ const h=g.clock.hour; let dt=(h-lh)*SEC; lh=h; if(dt<0||dt>2) dt=0; if(g.state!=='playing') dt=Math.max(dt, 1/60); try{window.__bot.tick(dt)}catch(e){console.error(e)} if(!window.__botStop) requestAnimationFrame(f);} requestAnimationFrame(f); }""")
    for k in range(400):
        await pg.wait_for_timeout(5000)
        st=await pg.evaluate("()=>[window.__game.state, window.__game.clock.hour, window.__bot.acts, window.__game.econ.stats.served, window.__game.econ.stats.lost]")
        dbg=await pg.evaluate("()=>{const g=window.__game,B=window.__bot,K=g.kitchen; return [B.q[0]&&B.q[0][0], B.cur&&B.cur.c.state, K.burners.map(b=>[b.busy,+((b.t||0).toFixed(2)),b.koki?1:0]), K.mode, !!K.tray.noodle, [...(K.tray.toppings||[])], K.tray.drink, g.customers.list.map(c=>c.state).join(','), g.selected&&g.selected.state, K.gasOut]}")
        print('prog', st, flush=True)
        if k>=8 and len(sys.argv)>3: break
        if st[1]>=27 or st[0] in ('summary','ended','report','title'): break
    await pg.wait_for_timeout(1500)
    r=await pg.evaluate("""()=>{ const g=window.__game, B=window.__bot, S=g.econ.stats; const o=B.orders;
      const by={}; for(const x of o){by[x.type]=(by[x.type]||0)+1;}
      return {jamAkhir:+g.clock.hour.toFixed(2), state:g.state, stats:S, uang:g.econ.money, rating:+g.econ.rating.toFixed(2), aksi:B.acts, gasAksi:B.gasActs||0, lap:B.clean||0, modal:B.modals, modalKinds:B.modalKinds,
        idle:+B.idle.toFixed(0), sibuk:+B.busy.toFixed(0), botT:+B.t.toFixed(0), pesanan:o.length, rata_detik:+(o.reduce((a,x)=>a+x.secs,0)/Math.max(1,o.length)).toFixed(1),
        rata_aksi:+(o.reduce((a,x)=>a+x.acts,0)/Math.max(1,o.length)).toFixed(1), per_tipe:by, log:B.log.slice(0,8)}; }""")
    r['awal']=s0; r['errs']=errs[:3]
    print(json.dumps(r, ensure_ascii=False))
    await pg.screenshot(path=f'/home/claude/qcwarung/akhir_{D}.png')
    await b.close()
asyncio.run(m())
