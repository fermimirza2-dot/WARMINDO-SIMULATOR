# v0.29: ekspor kota siang (statis, tanpa tokoh/kendaraan) → Blender untuk render dasar latar per zona
import os, asyncio, json, base64
from playwright.async_api import async_playwright
OUT='/home/claude/bgday'
JS = r"""async () => {
  const THREE = await import('three');
  const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
  const g = window.__game, scene = g.scene, ex = g.explore;
  if (ex.inRoom) ex.exitRoom();
  // sembunyikan tokoh (grup berisi SkinnedMesh + sprite emote)
  const hasSkin = o => { let f = false; o.traverse(c => { if (c.isSkinnedMesh) f = true; }); return f; };
  let hid = 0; scene.traverse(o => { if (o !== scene && o.children && o.children.some(c => c.isSprite) && hasSkin(o)) { o.visible = false; hid++; } });
  scene.updateMatrixWorld(true);
  const vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const root = new THREE.Group(); root.name = 'KOTA';
  const lights = [];
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), M = new THREE.Matrix4(), W = new THREE.Matrix4();
  let n = 0, inst = 0, skip = 0;
  scene.traverse(o => {
    if (!vis(o)) return;
    if (o.isLight) { const L = { type: o.type, pos: o.getWorldPosition(new THREE.Vector3()).toArray(), color: '#' + o.color.getHexString(), intensity: o.intensity };
      if (o.groundColor) L.ground = '#' + o.groundColor.getHexString(); if (o.target) L.target = o.target.getWorldPosition(new THREE.Vector3()).toArray(); lights.push(L); return; }
    if (!o.isMesh || o.isSkinnedMesh || o.isSprite) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!mat || mat.isShadowMaterial || mat.isPointsMaterial || mat.isSpriteMaterial) { skip++; return; }
    if (o.userData.dynamic && o.name && o.name.startsWith('latar')) { skip++; return; }
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); W.multiplyMatrices(o.matrixWorld, M); W.decompose(v, q, s);
        const m = new THREE.Mesh(o.geometry, o.material); m.position.copy(v); m.quaternion.copy(q); m.scale.copy(s); m.name = (o.name || 'inst') + '_' + i; root.add(m); inst++; }
      return;
    }
    o.matrixWorld.decompose(v, q, s);
    const m = new THREE.Mesh(o.geometry, o.material); m.position.copy(v); m.quaternion.copy(q); m.scale.copy(s); m.name = o.name || o.parent?.name || 'm'; root.add(m); n++;
  });
  const exp = new GLTFExporter();
  const buf = await exp.parseAsync(root, { binary: true, onlyVisible: false, maxTextureSize: 2048 });
  let bin = ''; const u8 = new Uint8Array(buf);
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return { glb: btoa(bin), lights, n, inst, skip, hid, exposure: g.renderer.toneMappingExposure,
    zones: (await import('/www/js/config.js')).ZONES, bounds: (await import('/www/js/config.js')).DAY.bounds };
}"""
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':860,'height':395}, device_scale_factor=2)
        await ctx.add_init_script("window.__noLogin=1;window.__noTips=1;window.__noRegulars=1;window.__noRival=1;window.__noTraffic=1;window.__noVendors=1;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:3,tutorialDone:true,exploreTipSeen:true,life:{served:120}}));}")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_timeout(3000)
        for _ in range(2):
            await pg.evaluate("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(1500)
        await pg.wait_for_timeout(3000)
        await pg.evaluate("() => { const ex=window.__game.explore; ex.inRoom && ex.exitRoom(); window.__game.ui.closeModal && window.__game.ui.closeModal(); }")
        await pg.wait_for_timeout(2500)
        # referensi kamera game per zona
        for z in ['pasar','ojek','warung','kos','taman']:
            await pg.evaluate("(id) => { const ex=window.__game.explore; const Z=ex.zoneAt ? null:null; }", z)
        r = await pg.evaluate(JS)
        open(OUT+'/kota_siang.glb','wb').write(base64.b64decode(r.pop('glb')))
        json.dump(r, open(OUT+'/kota_siang.json','w'), indent=1)
        print('mesh', r['n'], 'inst', r['inst'], 'skip', r['skip'], 'tokoh disembunyikan', r['hid'], 'lampu', len(r['lights']))
        await pg.screenshot(path=OUT+'/ref_game.png')
        print(errs[:3]); await b.close()
asyncio.run(main())
