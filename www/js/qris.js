// =====================================================================
// qris.js — Mini-game cek bukti transfer QRIS.
// Pelanggan menunjukkan layar HP "bukti transfer". Pemain mencocokkan
// NOMINAL dan NAMA WARUNG. Bukti palsu punya salah satu kejanggalan:
// nominal beda, nama penerima beda, atau status masih "Diproses".
// Semua tampilan di sini fiktif (bukan aplikasi bank sungguhan).
// =====================================================================
import { rp } from './economy.js';

const SENDERS = ['ANDI PRATAMA', 'SITI RAHMA', 'BUDI SANTOSO', 'DEWI LESTARI', 'RIZKY FAUZAN', 'NUR AINI', 'AGUS SETIAWAN', 'PUTRI AMALIA'];
/** Nama penerima palsu yang mirip nama warung asli. */
function fakeName(name) {
  const words = name.split(' ');
  const last = words[words.length - 1];
  const opts = [name + ' JAYA', name + ' 2', 'WARUNG ' + last + ' SEJAHTERA', 'TOKO SEMBAKO ' + last];
  if (name.includes('I')) opts.push(name.replace('I', '1'));
  if (name.includes('O')) opts.push(name.replace(/O(?!.*O)/, '0'));
  return opts[Math.floor(Math.random() * opts.length)];
}

/**
 * Buat data bukti transfer.
 * @returns {{fake:boolean, flaw:string|null, amount:number, name:string, status:string, sender:string, ref:string}}
 */
export function makeReceipt(due, fake, warungName) {
  const r = {
    fake, flaw: null, amount: due, name: warungName, status: 'Berhasil',
    sender: SENDERS[Math.floor(Math.random() * SENDERS.length)],
    ref: String(Math.floor(1e9 + Math.random() * 9e9)),
  };
  if (fake) {
    const flaws = ['amount', 'name', 'status'];
    r.flaw = flaws[Math.floor(Math.random() * flaws.length)];
    if (r.flaw === 'amount') {
      // nominal dikurangi satu nol atau dipotong
      r.amount = Math.random() < 0.5 ? Math.round(due / 10 / 100) * 100 : due - (Math.floor(Math.random() * 3) + 1) * 2000;
      if (r.amount <= 0 || r.amount === due) r.amount = Math.max(500, due - 3000);
    } else if (r.flaw === 'name') {
      r.name = fakeName(warungName);
    } else {
      r.status = 'Diproses';
    }
  }
  return r;
}

/** HTML mockup layar HP + info tagihan. */
export function receiptHTML(r, due, table, timeLabel, warungName) {
  const ok = r.status === 'Berhasil';
  return `
  <h2>Bayar pakai QRIS</h2>
  <p class="lead">Meja ${table} menunjukkan bukti transfer. Cocokkan dulu!</p>
  <div class="qrisCheck">
    <div class="bill"><span>Tagihan</span><b>${rp(due)}</b><span>Penerima seharusnya</span><b>${warungName}</b></div>
    <div class="phone"><div class="notch"></div>
      <div class="scr">
        <div class="appBar">m-Banking · QRIS</div>
        <div class="stat ${ok ? 'ok' : 'wait'}">${ok ? '✓' : '⏳'}</div>
        <div class="stTxt">Transaksi ${r.status}</div>
        <div class="amt">${rp(r.amount)}</div>
        <dl>
          <dt>Penerima</dt><dd>${r.name}</dd>
          <dt>Dari</dt><dd>${r.sender}</dd>
          <dt>Waktu</dt><dd>Hari ini, ${timeLabel} WIB</dd>
          <dt>No. Ref</dt><dd>${r.ref}</dd>
        </dl>
      </div>
    </div>
  </div>`;
}

/** Penjelasan kejanggalan, ditampilkan setelah pemain memutuskan. */
export function flawText(r, due, warungName) {
  if (r.flaw === 'amount') return `Nominalnya ${rp(r.amount)}, padahal tagihannya ${rp(due)}`;
  if (r.flaw === 'name') return `Penerimanya "${r.name}", bukan ${warungName}`;
  if (r.flaw === 'status') return 'Statusnya masih "Diproses", belum masuk';
  return '';
}
