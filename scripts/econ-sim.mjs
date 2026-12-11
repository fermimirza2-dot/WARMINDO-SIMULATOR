import * as C from '../www/js/config.js';
const {NOODLES:N,TOPPINGS:T,DRINKS:D,SHOP,TIME,CUSTOMER,RUSH_CURVE,ECONOMY,PRESTIGE,STOCK,ARCHETYPES:A}=C;
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(42);
const P={casual:{serve:0.62,score:0.72,secPerBowl:16,buyRate:0.6},
         rata2:{serve:0.8,score:0.85,secPerBowl:12,buyRate:0.85},
         jago:{serve:0.94,score:0.95,secPerBowl:9,buyRate:1}};
const shopOrder=['burner2','asisten','kornet','kipas','esteh'.replace('esteh','estehjumbo'),'telur','bakso','koki','burner3','keju','kopisusu','tenda','tv','pelayan','terpalsamping','panggangan','wajan','genset','spanduk','speaker','gerobak2','neon','kipas2','freezer','gerobak3','gerobak4'];
function order(type,owned,day){
  const av=t=>!t.locked||owned.has(t.id);
  if(type==='mahasiswa')return{n:1,t:[],d:rnd()<.4?'esteh':null};
  if(type==='ojol')return{n:1,t:['telur','sayur'],d:'kopi'};
  if(type==='skripsi')return{n:0,t:[],d:'esteh'};
  const o={n:0,t:[],d:null};const ex=Math.min(.2,(day-1)*.04);
  if(rnd()<.78){o.n=1;const ch={telur:.55,cabai:.35,sayur:.28,kornet:.22,keju:.22,bakso:.25};
    for(const k in ch)if(av(T[k])&&rnd()<ch[k]+ex&&o.t.length<3)o.t.push(k);
    if(rnd()<.6)o.d=owned.has('kopisusu')&&rnd()<.3?'kopisusu':owned.has('estehjumbo')&&rnd()<.3?'estehjumbo':'esteh';}
  else o.d='esteh';return o;}
const price=o=>(o.n?8000:0)+o.t.reduce((s,k)=>s+T[k].price,0)+(o.d?D[o.d].price:0);
const stockCost=o=>(o.n?2000:0)+o.t.reduce((s,k)=>s+({telur:1200,sayur:600,kornet:1800,keju:1600,bakso:2000,cabai:400}[k]),0)+(o.d?800:0);
function pickType(h){const w=Object.values(A).filter(a=>a.weight&&(!a.fromHour||h>=a.fromHour));let s=w.reduce((a,b)=>a+b.weight,0)*rnd();for(const a of w){if((s-=a.weight)<=0)return a.id}return'reguler'}
function run(name,days=40){const p=P[name];let since=1,endDay=0,r_b=null,money=ECONOMY.startMoney,rating=3,owned=new Set(),omzet=0,log=[],branches=0,firstBranch=null;
 for(let day=1;day<=days;day++){let rev=0,cost=0,tips=0,served=0,arr=0;
  const burners=owned.has('burner3')?3:owned.has('burner2')?2:1;const koki=owned.has('koki');
  const cap=TIME.realSecondsPerShift/(p.secPerBowl/(burners*(koki?1.6:1)*(owned.has('asisten')?1.15:1)));
  const pat=owned.has('kipas')?1.2:1;
  for(let h=18;h<26.5;h+=0.1){const rush=RUSH_CURVE[Math.floor(h)]??1;const tv=(owned.has('tv')&&h>=21?1.5:1)*(owned.has('neon')?1.15:1);
   const rate=CUSTOMER.baseSpawnPerSec*rush*(0.6+rating/5*0.8)*tv;const secs=TIME.realSecondsPerShift/9*0.1;
   let lam=rate*secs; while(rnd()<lam){lam-=1;arr++;
    const seats=owned.has('tenda')?1:0.93;
    if(rnd()>Math.min(.99,p.serve*seats*(pat>1?1.06:1))||served>=cap)continue;
    const ty=pickType(h);const o=order(ty,owned,day);const sc=Math.min(1,p.score+(rnd()-.5)*.15);
    const amt=Math.round(price(o)*(1+0.3*branches)*(1+(owned.has('gerobak4')?.35:owned.has('gerobak3')?.2:owned.has('gerobak2')?.1:0))*(0.5+0.5*sc)/500)*500;
    const stars=sc>=.95?5:sc>=.8?4:sc>=.6?3:2;
    let tip=0;const base=1000+rnd()*2000*rating/5;
    if(ty==='ojol'&&sc>=.8)tip=3000;else if(ty==='mahasiswa')tip=stars===5?500:0;else if(stars===5)tip=base*A[ty].tipMult;
    if(owned.has('speaker'))tip*=1.2;rev+=amt;tips+=tip;cost+=stockCost(o);served++;rating+=(stars-rating)*0.12;}}
  const wages=SHOP.filter(s=>s.wage&&owned.has(s.id)).reduce((a,s)=>a+s.wage,0);
  const other=6000; // gas/sawer/sayur layu
  const net=rev+tips-cost-wages-other;money+=net;omzet+=rev+tips;
  // belanja upgrade
  for(const id of shopOrder){const it=SHOP.find(s=>s.id===id);if(!it||owned.has(id))continue;if(it.requires&&!owned.has(it.requires))break;if(it.minBranch&&branches<it.minBranch)continue;
   if(money-it.price>=60000&&rnd()<p.buyRate){money-=it.price;owned.add(id)}else break;}
  const need=Math.round(PRESTIGE.omzetNeeded*(1+(PRESTIGE.needGrow||0)*branches))*(1-Math.min(0.2,Math.max(0,day-since-(PRESTIGE.assistAfter||99))*0.02));if(branches>=3&&!endDay&&omzet>=(C.ENDING?.omzet||6e6)&&day-since>=(C.ENDING?.minDays||0))endDay=day;if(branches<3&&omzet>=need&&day-since>=(PRESTIGE.minDays||0)){since=day;branches++;omzet=0;money=ECONOMY.startMoney;owned.delete('burner2');owned.delete('burner3');(r_b||(r_b=[])).push(day);if(!firstBranch)firstBranch=day;}
  log.push({day,arr,served,rev,tips,net,money,rating:+rating.toFixed(2),owned:owned.size});}
 const allDay=L=>L.findIndex(x=>x.owned>=SHOP.length-3)+1;return{name,log,firstBranch,branches,bdays:r_b,allItems:allDay(log),endDay};}
for(const n of Object.keys(P)){const r=run(n);const L=r.log;
 const pick=[1,3,5,7,10,14,20,30].map(d=>L[d-1]);
 console.log(`\n== ${n} | cabang di hari ${r.bdays} | semua item hari ${r.allItems} | TAMAT hari ${r.endDay||'>'+40}`);
 for(const x of pick)console.log(`H${x.day} datang ${x.arr} layani ${x.served} net ${Math.round(x.net/1000)}k uang ${Math.round(x.money/1000)}k ★${x.rating} item ${x.owned}`);}
