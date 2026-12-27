#!/bin/bash
# =====================================================================
# Gerbang QA Warmindo Simulator — WAJIB lolos sebelum build/kirim.
# Menjalankan semua minigame & kegiatan jelajah lewat alur pemain sungguhan
# (datangi tempat → tombol aksi → main dengan mouse/keyboard → cek hadiah),
# plus tes regresi utama. Gagal satu = exit 1.
#
# Butuh: python3 + playwright (pip install playwright && playwright install chromium)
# Opsional: CHROME_PATH=/path/ke/chrome  (mis. Chrome + swiftshader di server)
# Pakai:  npm run qa          (semua)
#         bash tests/run-qa.sh qa_minigames   (satu file, tanpa .py)
# =====================================================================
cd "$(dirname "$0")/.."
ROOT=$(pwd)
if ! curl -s -o /dev/null -m 2 http://localhost:8765/www/index.html; then
  (cd "$ROOT" && setsid nohup python3 -m http.server 8765 >/dev/null 2>&1 &)
  sleep 1
fi
LIST=${@:-qa_minigames qa_kegiatan3d qa_ulang_tabrakan reg_back reg_endt reg_hit reg_fresh reg_tut reg_chaos reg_t9 reg_t12 reg_prog reg_backup reg_musik reg_analitik qa_tinju_sewa qa_mancing_mangga reg_tutup reg_juragan reg_latar reg_nongkrong reg_aset_hd reg_aset_b2 reg_worldtex reg_tokoh_hd reg_gerobak_kendaraan_hd reg_minigame_visual reg_hemat_kredit reg_v37 reg_v38 reg_v39 reg_v41}
FAIL=0
export QA_PR=${QA_PR:-0.35} PYTHONPATH="$ROOT/tests/_cepat:$PYTHONPATH"   # v0.36: render resolusi rendah → tes stabil di mesin lambat
for t in $LIST; do
  start=$(date +%s)
  out=$(timeout 600 python3 "tests/$t.py" 2>&1); rc=$?
  bad=$(echo "$out" | grep -E "Traceback|pageerror|TypeError|ReferenceError|AssertionError|❌" | head -3)
  if [ $rc -ne 0 ] || [ -n "$bad" ]; then
    echo "❌ $t ($(( $(date +%s) - start ))s)"; echo "$out" | tail -12 | sed 's/^/     /'; FAIL=1
  else
    echo "✅ $t ($(( $(date +%s) - start ))s)"
  fi
done
[ $FAIL -eq 0 ] && echo "=== GERBANG QA LOLOS ===" || echo "=== GERBANG QA GAGAL — jangan rilis ==="
exit $FAIL
