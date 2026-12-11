import os, asyncio, json, base64, sys
from playwright.async_api import async_playwright
OUT='/home/claude/bgwork'
JS = r"""async () => {
  const THREE = await import('three');
  const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
  const g = window.__game, scene = g.scene;
  g.customers.clearAll(); g.customers.shut = true;
  if (g.cat && g.cat.group) g.cat.group.visible = false;
  scene.updateMatrixWorld(true);
  const vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const BG = new THREE.Group(); BG.name = 'BG';
  const RT = new THREE.Group(); RT.name = 'RT';
  const lights = [], glows = [];
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  let nb = 0, nr = 0, skipped = 0;
  scene.traverse(o => {
    if (!vis(o)) return;
    if (o.isLight) {
      const L = { type: o.type, pos: o.getWorldPosition(new THREE.Vector3()).toArray(), color: '#' + o.color.getHexString(), intensity: o.intensity, distance: o.distance || 0, decay: o.decay ?? 2, rt: !o.userData.bg };
      if (o.groundColor) L.ground = '#' + o.groundColor.getHexString();
      if (o.target) L.target = o.target.getWorldPosition(new THREE.Vector3()).toArray();
      let inRt = false; for (let p = o; p; p = p.parent) if (p.userData.rt) inRt = true; L.inRt = inRt;
      lights.push(L); return;
    }
    if (o.isSprite) {
      const t = o.material.map;
      if (t && t.userData.glow) glows.push({ pos: o.getWorldPosition(new THREE.Vector3()).toArray(), color: t.userData.glow, scale: o.getWorldScale(new THREE.Vector3()).x, bg: !!o.userData.bg, opacity: o.material.opacity });
      return;
    }
    if (!o.isMesh || o.isSkinnedMesh) return;
    if (o.material && (Array.isArray(o.material) ? false : (o.material.isShadowMaterial || o.material.isPointsMaterial))) return;
    o.matrixWorld.decompose(v, q, s);
    const m = new THREE.Mesh(o.geometry, o.material);
    m.position.copy(v); m.quaternion.copy(q); m.scale.copy(s); m.name = o.name || o.parent?.name || 'm';
    if (o.isInstancedMesh) { skipped++; return; }
    if (o.userData.bg) { BG.add(m); nb++; }
    else {
      // objek realtime dekat warung: hanya untuk bayangan di render latar
      if (Math.abs(v.x) < 12 && v.z > -6 && v.z < 6) { RT.add(m); nr++; } else skipped++;
    }
  });
  const root = new THREE.Group(); root.add(BG); root.add(RT);
  const ex = new GLTFExporter();
  const buf = await ex.parseAsync(root, { binary: true, onlyVisible: false, maxTextureSize: 2048 });
  let bin = ''; const u8 = new Uint8Array(buf);
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return { glb: btoa(bin), lights, glows, nb, nr, skipped,
    bgColor: scene.background && scene.background.isColor ? '#' + scene.background.getHexString() : null,
    fog: scene.fog ? { color: '#' + scene.fog.color.getHexString(), near: scene.fog.near, far: scene.fog.far } : null,
    exposure: g.renderer.toneMappingExposure, cam: { pos: g.camera.position.toArray(), quat: g.camera.quaternion.toArray(), left: g.camera.left, right: g.camera.right, top: g.camera.top, bottom: g.camera.bottom } };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':860,'height':395}, device_scale_factor=2)
        await ctx.add_init_script("window.__noLogin=1;window.__noTips=1;window.__noRegulars=1;window.__noRival=1;window.__season=null;if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('warmindo-sim-save-v1', JSON.stringify({v:6,money:300000,rating:4.0,day:3,tutorialDone:true,exploreTipSeen:true,life:{served:120}}));}")
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/www/index.html'); await pg.wait_for_timeout(3000)
        for _ in range(2):
            await pg.evaluate("() => { const m=document.querySelector('#modal.show .mBtn.primary'); m&&m.click(); }"); await pg.wait_for_timeout(1200)
        await pg.evaluate("() => { const g=window.__game; g.explore.end(); g.showNews ? g.showNews() : null; }"); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { const b=[...document.querySelectorAll('#modal.show .mBtn')].find(b=>b.textContent.includes('Buka')); b&&b.click(); }"); await pg.wait_for_timeout(1500)
        print('state', await pg.evaluate("() => [window.__game.state, window.__game.explore && window.__game.explore.active]"))
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=OUT+'/ref_threejs.png')
        r = await pg.evaluate(JS)
        open(OUT+'/scene.glb','wb').write(base64.b64decode(r.pop('glb')))
        json.dump(r, open(OUT+'/scene.json','w'), indent=1)
        print('bg', r['nb'], 'rt', r['nr'], 'skip', r['skipped'], 'lights', len(r['lights']), 'glows', len(r['glows']))
        print(errs[:3])
        await b.close()
asyncio.run(main())
