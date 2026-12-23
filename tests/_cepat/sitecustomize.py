# Dipakai run-qa.sh (PYTHONPATH): semua konteks browser uji memakai resolusi render 0,35× supaya hasil tes
# tidak bergantung pada kecepatan CPU (tanpa GPU, 1× hanya ±4 fps dan waktu game ikut melambat).
import os
if os.environ.get('QA_PR'):
    try:
        from playwright.async_api import Browser
        _asli = Browser.new_context
        async def new_context(self, *a, **k):
            c = await _asli(self, *a, **k); await c.add_init_script(f"window.__qaPR={os.environ['QA_PR']}"); return c
        Browser.new_context = new_context
    except Exception as e: print('sitecustomize', e)
