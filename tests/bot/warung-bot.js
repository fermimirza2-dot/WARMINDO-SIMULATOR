// Bot pemain "manusia": satu aksi per D detik (waktu game), angkat mie di zona hijau.
(() => {
  const g = window.__game, K = g.kitchen;
  const B = window.__bot = { D: window.__botD || 0.6, acts: 0, idle: 0, busy: 0, orders: [], log: [], modals: 0, q: [], wait: 0, cur: null, t: 0 };
  const eff = (c) => window.__eff(c);
  const now = () => B.t;
  function plan(c) {
    const o = eff(c), steps = [];
    steps.push(['select', () => g.select(c)]);
    if (o.noodle) {
      steps.push(['kompor', () => K.open('kompor')]);
      steps.push(['boil', () => { const i = K.burners.findIndex(b => !b.busy); return i >= 0 && K.startBoil(i, o.noodle) ? (B.bi = i, true) : 'retry'; }]);
      steps.push(['lift', () => { const b = K.burners[B.bi]; if (!b || !b.busy) return true; const z = K.zone(); if (b.t < z.greenStart + 0.06) return 'retry'; K.lift(B.bi); return true; }, true]);
    }
    if (o.toppings && o.toppings.length) { steps.push(['racik', () => K.mode === 'racik' ? 'skip' : K.open('racik')]); steps.push(['racikAuto', () => { const w = K.wanted(); const av = new Set(o.toppings); K.autoRacik(w, av); }]); }
    if (o.drink) { steps.push(['minum', () => K.mode === 'minum' ? 'skip' : K.open('minum')]); steps.push(['saset', () => K.startStir(o.drink)]); for (let i = 0; i < (window.__stirTaps || 2); i++) steps.push(['aduk', () => K.stirTap()]); }
    steps.push(['sajikan', () => { if (c.state !== 'waiting') return true; g.select(c); g.serve(); }]);
    return steps;
  }
  B.tick = (dt) => {
    B.t += dt; B.wait -= dt;
    if (B.wait > 0) return;
    // modal / event / cek QRIS → pemain membaca (3× jeda) lalu memutuskan (1 aksi)
    const m = document.querySelector('#modal.show .okBtn') || document.querySelector('#modal.show .mBtn.primary') || document.querySelector('#modal.show .mBtn');
    if (m) { if (!B.reading) { B.reading = true; B.wait = B.D * 3; return; } B.reading = false; B.modalKinds = B.modalKinds || {}; const k = g.state; B.modalKinds[k] = (B.modalKinds[k] || 0) + 1; m.click(); B.modals++; B.acts++; B.wait = B.D; return; }
    if (g.state !== 'playing') return;
    // meja kotor: lap (1 aksi per meja) — sela di antara pesanan, atau segera bila ada yang antre
    const dirty = g.customers.dirtySeats();
    if (dirty.length && (!B.cur || g.customers.list.some(c => c.state === 'queued'))) { g.customers.cleanSeat(dirty[0]); B.clean = (B.clean || 0) + 1; B.acts++; B.wait = B.D; return; }
    // event gas habis: buka kompor, putar regulator sampai nyala (tiap putaran = 1 aksi)
    if (K.gasOut) { if (K.mode !== 'kompor') K.open('kompor'); K.turnRegulator(); B.gasActs = (B.gasActs || 0) + 1; B.acts++; B.wait = B.D; return; }
    if (!B.cur || !B.q.length) {
      if (B.cur && B.cur.c.state === 'waiting' && !B.q.length) { /* selesai tapi belum tersaji */ }
      const W = g.customers.list.filter(c => c.state === 'waiting' && !c.online && !B.orders.some(o => o.c === c && o.done));
      if (!W.length) { B.idle += dt; B.cur = null; return; }
      W.sort((a, b) => a.patience - b.patience);
      const c = W[0]; B.cur = { c, start: now(), acts: 0, pat0: c.patience / c.maxPatience }; B.q = plan(c);
    }
    if (B.cur.c.state !== 'waiting') { B.log.push('lost-mid ' + B.cur.c.type); B.cur = null; B.q = []; K.discard && K.tray.noodle && K.discard(); return; }
    const [name, fn, isLift] = B.q[0];
    const r = fn();
    if (r === 'retry') { B.wait = isLift ? 0.05 : B.D * 0.5; return; }
    if (r === 'skip') { B.q.shift(); return; }   // panel sudah terbuka otomatis → tidak perlu tap
    B.q.shift(); B.acts++; B.cur.acts++; B.busy += B.D; B.wait = B.D;
    if (!B.q.length) { B.orders.push({ c: B.cur.c, type: B.cur.c.type, secs: now() - B.cur.start, acts: B.cur.acts, done: true }); B.cur = null; }
  };
})();
