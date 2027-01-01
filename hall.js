// Qualia/rakugo ── 3D の寄席の建物（2026-10-26 本人「落語の動画ではなく、落語の寄席のような感じで、3D ソフトにしてください。」）
// 木戸（入口）・まねき・のれん・提灯／客席（椅子の列と左右の桟敷）／高座（座布団・めくり・見台・膝隠し・襖・欄間）・灯り。
// 座標は高座の碧が原点（客席は +z）。舞台の板は y=0、客席の床は y=-0.75。
// 寄席の道具の言い方は 京都観光Navi「落語」（https://ja.kyoto.travel/traditionalculture/rakugo.php）で確かめた：
//   めくり＝出演者名の紙の札（江戸・上方とも）／見台・小拍子・膝隠し＝上方落語の道具。
// 実在の寄席の名前・意匠は写していない（提灯は紋だけ、まねきは演目名）。板の質感は Poly Haven の CC0、ほかは自作。
export async function buildHall(ctx) {
  const { THREE, scene, renderer, KOZA_Y, rnd, ENM, BASE } = ctx;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const LITE = !!ctx.lite;
  const PH = !!ctx.photo;   // 写実の場（photo.js）。建物・椅子・客・提灯は画のほうにあるので作らない。動く物と灯りだけを作る
  const out = { particles: null, audience: [], lanternMats: [], flickerLights: [], boards: [], boardHits: [], seats: {}, houseMats: [], seatTags: [] };
  const texL = new THREE.TextureLoader();
  // 板の質感は待たずに建物を出し、届いたら貼る（起動を速く）。clone した写しにも届いた絵を配る
  const loadTex = (p, srgb) => { const kids = []; const t = texL.load(BASE + p, () => { for (const k of kids) { k.image = t.image; k.needsUpdate = true; } });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    const c0 = t.clone.bind(t); t.clone = () => { const k = c0(); kids.push(k); return k; }; return t; };
  const pbr = name => ({
    map: loadTex(`sozai/${name}/${name}_diff_1k.jpg`, true),
    normalMap: loadTex(`sozai/${name}/${name}_nor_1k.jpg`, false),
    roughnessMap: loadTex(`sozai/${name}/${name}_rough_1k.jpg`, false),
  });
  const HINOKI = PH ? null : pbr('hinoki_planks'), SUGI = PH ? null : pbr('japanese_cedar_planks');
  // 2026-11-21 本人「木は歴史のひだを重ねた趣深いものに」：床と壁は年月を経た古材（Poly Haven CC0 の old_wood_floor・dark_wooden_planks）
  const OLD = PH ? null : pbr('old_wood_floor'), DARK = PH ? { map: new THREE.Texture(), normalMap: new THREE.Texture(), roughnessMap: new THREE.Texture() } : pbr('dark_wooden_planks');   // 写実の場では、この板はどこにも映らない（券売機の箱も画のほう）ので読まない（2027-01-01 起動を軽く）
  function texMat(T, rx, ry, color, rough = 0.6, gloss = 0) {
    // 古材の艶（手と足に磨かれた上澄み）は薄い clearcoat で。スマホは軽い材質のまま
    const m = gloss && !LITE ? new THREE.MeshPhysicalMaterial({ color, roughness: rough, envMapIntensity: 0.5, normalScale: new THREE.Vector2(1.0, 1.0), clearcoat: gloss, clearcoatRoughness: 0.42 })
      : new THREE.MeshStandardMaterial({ color, roughness: rough, envMapIntensity: 0.5, normalScale: new THREE.Vector2(0.9, 0.9) });
    for (const k of ['map', 'normalMap', 'roughnessMap']) { m[k] = T[k].clone(); m[k].repeat.set(rx, ry); m[k].needsUpdate = true; }
    return m;
  }
  const canvasTex = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t;
  };
  const box = (w, h, d, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
  const HALL_Y = -0.5, STAGE_Z1 = 1.55, BACK_Z = 8.5, WALL_X = 5.5, CEIL_Y = 3.7;
  out.HALL_Y = HALL_Y; out.BACK_Z = BACK_Z;
  const lacq = new THREE.MeshStandardMaterial({ color: 0x140c08, roughness: 0.32 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.55 });
  // 2026-11-21 本人「演目の紙もかっこよく」：めくり・まねきの字＝Yuji Boku（OFL・太い筆の字。既存の寄席文字の意匠は写さず、
  // 太らせて詰めた縦組みと墨のにじみで寄席の札らしく）。紙は楮の繊維とむらを描いた和紙
  const YF = 'YujiBoku';
  let fl = null; try { const ff = new FontFace(YF, `url(${BASE}fonts/yuji-boku.woff2?v=20261223b)`); fl = ff.load(); document.fonts.add(await Promise.race([fl, new Promise((_, rj) => setTimeout(rj, 450))])); }   /* 2026-11-24 起動を待たせない（index.html で先に読み始める・遅ければ PottaOne） */ catch (e) { /* 読めなければ PottaOne。遅れて届いたら、紙を書き直す（yose.js） */ out.fontLate = fl && fl.then(f => { document.fonts.add(f); }); }
  const washi = (g, w, h, s0, base = '#f0e7d2') => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) { const x = rnd(s0 + i) * w, y = rnd(s0 + i + 50) * h, r = (0.12 + rnd(s0 + i + 99) * 0.3) * w, a = 0.03 + 0.05 * rnd(s0 + i + 7);
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd(s0 + i + 3) > 0.5 ? `rgba(150,118,76,${a})` : `rgba(255,252,242,${a * 1.5})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.lineCap = 'round';
    const N = Math.round(w * h / 240);
    for (let i = 0; i < N; i++) { const x = rnd(s0 + i * 3 + 1) * w, y = rnd(s0 + i * 3 + 2) * h, L = 6 + rnd(s0 + i * 3 + 3) ** 2 * 46, a = rnd(s0 + i * 7) * 6.28, c = (rnd(s0 + i * 5) - 0.5) * 0.9;
      g.strokeStyle = rnd(s0 + i * 11) > 0.3 ? 'rgba(255,253,246,0.38)' : 'rgba(118,94,60,0.11)'; g.lineWidth = 0.5 + rnd(s0 + i * 13) * 0.9;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + c) * L * 0.5, y + Math.sin(a + c) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(112,80,40,0.24)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  };
  // 縦組みの太い筆の字（太らせ＝同じ色の縁取り・墨のにじみ＝わずかな影・少し横に張って詰める）
  const yoseText = (g, text, cx, y0, y1, maxFs, color = '#0e0b09', maxW = 1e9, wt = 0.06, sx = 1.14) => {
    const cs = [...text], n = cs.length, fs = Math.min(maxFs, (y1 - y0) / (n * 0.9 + 0.12), maxW / sx), step = fs * 0.9, yc = (y0 + y1) / 2 - (n - 1) * step / 2;
    g.save(); g.font = `400 ${fs}px ${YF}, PottaOne, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = color; g.strokeStyle = color; g.lineJoin = 'round'; g.lineWidth = fs * wt;
    cs.forEach((ch, i) => { g.save(); g.translate(cx, yc + i * step); g.scale(sx, 1);
      if (ch === '欅') g.font = `400 ${fs * 0.94}px PottaOne, serif`;   /* 筆の字形では「樗」に見えるため、この字だけ読みやすい書体に */
      g.shadowColor = 'rgba(24,16,10,0.6)'; g.shadowBlur = fs * 0.035; g.strokeText(ch, 0, 0); g.shadowBlur = 0; g.fillText(ch, 0, 0); g.restore(); });
    g.restore(); return fs;
  };
  const yoseLine = (g, text, cx, cy, fs, color) => { g.save(); g.font = `400 ${fs}px ${YF}, PottaOne, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.strokeStyle = color; g.lineWidth = fs * 0.05; g.lineJoin = 'round'; g.strokeText(text, cx, cy); g.fillText(text, cx, cy); g.restore(); };

  // ---- 環境光（部屋の反射だけ。暗い寄席なので弱く）
  {
    const { RoomEnvironment } = ctx.RoomEnvironment;
    const pm = new THREE.PMREMGenerator(renderer);
    if (!PH) scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.12;
  }
  scene.background = new THREE.Color(0x05060a);
  // 2026-11-21：画の四隅を夜の暗さに沈める（灯の届く高座が浮かぶように。押す操作はさえぎらない）
  { const st = document.getElementById('stage'); if (st && !st.querySelector('.yose-vig')) { const v = document.createElement('div'); v.className = 'yose-vig';
      v.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 75% 70% at 50% 52%,rgba(0,0,0,0) 42%,rgba(3,2,1,'+(PH?0:.72)+') 100%)'; st.appendChild(v); } }
  scene.fog = new THREE.Fog(0x060403, 7, 21);

  // ==== 舞台と高座 ===========================================================================
  if (!PH) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * WALL_X, STAGE_Z1 + 3.2), texMat(OLD, 3.2, 1.6, 0x8a6a4c, 0.62, 0.35));
    fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, (STAGE_Z1 - 3.2) / 2); fl.receiveShadow = true; scene.add(fl);
    box(2 * WALL_X, -HALL_Y, 0.08, texMat(DARK, 5, 0.4, 0x5a4636, 0.7), 0, HALL_Y / 2, STAGE_Z1 + 0.04);
    // 高座（檜の台）
    const top = texMat(OLD, 0.9, 0.7, 0x7a5a3e, 0.5, 0.4), side = texMat(DARK, 1.2, 0.3, 0x6a5240, 0.6, 0.3);
    const k = new THREE.Mesh(new THREE.BoxGeometry(2.0, KOZA_Y, 1.6), [side, side, top, side, side, side]);
    k.position.set(0, KOZA_Y / 2, -0.05); k.receiveShadow = true; k.castShadow = true; scene.add(k);
    box(2.04, 0.05, 0.06, new THREE.MeshStandardMaterial({ color: 0x24170e, roughness: 0.35 }), 0, KOZA_Y - 0.025, 0.76);
    // 2026-11-21：高座に緋毛氈（毛羽の粒と光沢の弱いフェルト。前の縁へ少し垂らす）
    const mosen = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#7c1a15'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 30000; i++) { g.fillStyle = rnd(i + 1200) > 0.5 ? `rgba(236,96,70,${0.05 + 0.09 * rnd(i + 1300)})` : `rgba(36,2,2,${0.07 + 0.12 * rnd(i + 1400)})`; g.fillRect(rnd(i + 1500) * w, rnd(i + 1600) * h, 1.4, 1.4); }
    });
    mosen.wrapS = mosen.wrapT = THREE.RepeatWrapping; mosen.repeat.set(2.5, 2);
    const mm = new THREE.MeshPhysicalMaterial({ map: mosen, roughness: 0.95, sheen: 0.45, sheenColor: new THREE.Color(0xd8604a), sheenRoughness: 0.7 });
    const mt = new THREE.Mesh(new THREE.PlaneGeometry(2.03, 1.62), mm); mt.rotation.x = -Math.PI / 2; mt.position.set(0, KOZA_Y + 0.003, -0.05); mt.receiveShadow = true; scene.add(mt);
    const md = new THREE.Mesh(new THREE.PlaneGeometry(2.03, 0.075), mm); md.position.set(0, KOZA_Y - 0.035, 0.792); md.receiveShadow = true; scene.add(md);
    const mr = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 2.03, 8, 1, false, 0, Math.PI / 2), mm); mr.rotation.z = Math.PI / 2; mr.position.set(0, KOZA_Y - 0.005, 0.784); scene.add(mr);
    // 高座の前に掛けた紫の布（台の前の面を隠す・寄席の高座の前幕に見立てたもの）
    const cloth = canvasTex(512, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3b2238'); gr.addColorStop(1, '#22121f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.18; for (let x = 0; x < w; x += 3) { g.fillStyle = x % 6 ? '#000' : '#6a4a66'; g.fillRect(x, 0, 1, h); } g.globalAlpha = 1;
      g.fillStyle = '#b8a070'; g.fillRect(0, 6, w, 3);
    });
    const mae = new THREE.Mesh(new THREE.PlaneGeometry(2.02, KOZA_Y - 0.03), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.92 }));
    mae.position.set(0, (KOZA_Y - 0.03) / 2, 0.755); scene.add(mae);
  }
  // ---- 見台と膝隠し（上方の道具。?kendai=0 で外せる＝江戸の高座）
  {
    const g = new THREE.Group();
    const lq = new THREE.MeshPhysicalMaterial({ color: 0x1a0a06, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.25 });
    // 見台：天板（手前へ少し傾けた書見台）と二本の脚
    const tp = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.022, 0.2), lq); tp.position.set(0, 0.24, 0); tp.rotation.x = 0.16; tp.castShadow = true; g.add(tp);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.23, 0.13), lq); leg.position.set(sx * 0.18, 0.115, 0); leg.castShadow = true; g.add(leg);
      const ft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.2), lq); ft.position.set(sx * 0.18, 0.01, 0); g.add(ft);
    }
    // 小拍子（見台の上に二本）
    const kb = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.5 });
    for (const dx of [-0.04, 0.04]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.022), kb); s.position.set(0.12 + dx * 0.3, 0.262, 0.01 + dx); s.rotation.set(0.16, 0.2, 0); g.add(s); }
    g.position.set(0, KOZA_Y, 0.6);
    // 膝隠し：見台の前に立てる低い衝立（二枚の板を蝶番でつないだ形）
    const kk = new THREE.Group();
    const pan = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#1a0c08'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a3a'; c.lineWidth = 3; c.strokeRect(10, 10, w - 20, h - 20);
      c.globalAlpha = .25; c.fillStyle = '#c9a24e'; for (let i = 0; i < 70; i++) c.fillRect(20 + rnd(i + 900) * (w - 40), 20 + rnd(i + 950) * (h - 40), 2, 2); });
    const pm = new THREE.MeshPhysicalMaterial({ map: pan, roughness: 0.3, clearcoat: 0.6 });
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.17, 0.018), pm); p.position.set(sx * 0.175, 0.085, sx * -0.015); p.rotation.y = sx * -0.12; p.castShadow = true; kk.add(p); }
    kk.position.set(0, KOZA_Y, 0.73);
    scene.add(g, kk); out.kendai = [g, kk];
  }
  // ---- 高座の後ろ：襖（鳥の子に金の砂子）と欄間、奥の杉の板壁・袖の幕
  if (PH) { out.fusumaZ = -1.15; out.fusumaW = 3.8; out.fusumaH = 1.95; } else {
    // 2026-11-21 本人「もっと雰囲気のある場所で」：高座の後ろを古びた金屏風に（箔一枚ずつの色むら・箔足の線・くもり）
    const fusuma = canvasTex(512, 1024, (g, w, h) => {
      // 箔は少しずつずらして重ねて貼る（段ごとに横へずれ、継ぎ目は細く不揃い）。一枚ごとに淡い斜めの照りと色の差
      g.fillStyle = '#a98236'; g.fillRect(0, 0, w, h);
      const S = 58;
      for (let r = 0, y = 0; y < h; r++, y += S - 2) { const off = (rnd(r + 701) * S) | 0;
        for (let x = -off; x < w; x += S - 1.5) { const k = rnd(x * 7.1 + y * 13.3 + 5), k2 = rnd(x * 3.3 + y * 5.7 + 9), dx = (rnd(x + y * 3 + 17) - 0.5) * 2.2, dy = (rnd(x * 5 + y + 19) - 0.5) * 2.2;
          const gr = g.createLinearGradient(x, y, x + S, y + S); const c0 = [176 + k * 10 - k2 * 5, 136 + k * 8 - k2 * 6, 56 + k * 6], c1 = [164 + k * 8, 124 + k * 7 - k2 * 4, 50 + k * 5];
          gr.addColorStop(0, `rgb(${c0.map(v => v | 0)})`); gr.addColorStop(1, `rgb(${c1.map(v => v | 0)})`); g.fillStyle = gr; g.fillRect(x + dx, y + dy, S, S);
          g.strokeStyle = `rgba(92,62,20,${0.03 + 0.05 * k2})`; g.lineWidth = 0.6 + k * 0.8; g.strokeRect(x + dx + 0.5, y + dy + 0.5, S, S); } }
      // 細かい粒（箔の皺・擦れ）
      for (let i = 0; i < 22000; i++) { g.fillStyle = rnd(i + 21) > 0.55 ? `rgba(255,232,165,${0.07 * rnd(i + 23)})` : `rgba(60,38,10,${0.09 * rnd(i + 25)})`; const x = rnd(i + 27) * w, y = rnd(i + 29) * h; g.fillRect(x, y, 1 + rnd(i + 31) * 2.5, 1); }
      // くすみ（大小の雲のような曇り・下ほど煤ける）
      for (let i = 0; i < 60; i++) { const x = rnd(i + 41) * w, y = rnd(i + 43) * h, r = 30 + rnd(i + 45) * 220; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd(i + 49) > 0.3 ? `rgba(52,32,10,${0.06 + 0.12 * rnd(i + 47)})` : `rgba(255,226,150,${0.05 + 0.06 * rnd(i + 47)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      const b = g.createLinearGradient(0, h * 0.55, 0, h); b.addColorStop(0, 'rgba(36,22,8,0)'); b.addColorStop(1, 'rgba(36,22,8,0.42)'); g.fillStyle = b; g.fillRect(0, 0, w, h);
    });
    const fm = new THREE.MeshStandardMaterial({ map: fusuma, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.55, color: 0xb8a890 });   /* 2026-11-24 金屏風を一段落とし、碧を浮かせる */
    // 袖の障子（向こうの灯が透ける）
    const shoji = canvasTex(256, 512, (g, w, h) => {
      const gr = g.createRadialGradient(w * 0.5, h * 0.62, 10, w * 0.5, h * 0.62, h * 0.75); gr.addColorStop(0, '#ffdca4'); gr.addColorStop(0.6, '#c98f4c'); gr.addColorStop(1, '#5a3418'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.25; for (let i = 0; i < 600; i++) { g.strokeStyle = '#fff6e0'; g.lineWidth = 0.6; const x = rnd(i + 61) * w, y = rnd(i + 63) * h, a = rnd(i + 65) * 6.28, L = 4 + rnd(i + 67) * 20; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = '#20140c'; for (let i = 1; i < 3; i++) g.fillRect(i * w / 3 - 3, 0, 6, h); for (let i = 1; i < 7; i++) g.fillRect(0, i * h / 7 - 3, w, 6);
      g.fillRect(0, 0, w, 12); g.fillRect(0, h - 16, w, 16); g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h);
    });
    const shm = new THREE.MeshStandardMaterial({ map: shoji, emissive: 0xffffff, emissiveMap: shoji, emissiveIntensity: 0.2, roughness: 0.9 }); shm.userData.k = 0.2;   /* 2026-11-27 本人「部屋を暗めに」 */ out.lanternMats.push(shm);
    const PW = 0.76, PH = 1.95, Z = -1.15, N = 5;   /* 2026-11-23 四枚だと真ん中の継ぎ目が碧の頭を縦に割って見えた → 五枚（幅は同じ） */
    for (let i = 0; i < N; i++) {
      const x = (i - (N - 1) / 2) * PW;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.02, PH), fm); p.position.set(x, PH / 2, Z); p.receiveShadow = true; scene.add(p);
      box(0.03, PH, 0.035, lacq, x - PW / 2, PH / 2, Z + 0.01);
      const hk = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), new THREE.MeshStandardMaterial({ color: 0x8a6a30, metalness: 0.7, roughness: 0.4 }));
      hk.position.set(x + (i % 2 ? -1 : 1) * (PW / 2 - 0.09), PH * 0.48, Z + 0.006); scene.add(hk);
    }
    box(0.03, PH, 0.035, lacq, N * PW / 2, PH / 2, Z + 0.01);
    for (const y of [0.015, PH]) box(N * PW + 0.06, 0.04, 0.04, lacq, 0, y, Z + 0.01);
    // 欄間（格子）
    const rm = darkWood;
    box(N * PW + 0.4, 0.07, 0.08, rm, 0, PH + 0.5, Z);
    for (let i = 0; i <= 24; i++) box(0.018, 0.46, 0.03, rm, -N * PW / 2 + i * (N * PW / 24), PH + 0.25, Z);
    box(N * PW, 0.018, 0.03, rm, 0, PH + 0.25, Z);
    out.fusumaZ = Z; out.fusumaW = N * PW; out.fusumaH = PH;
    // 2026-11-23 本人「歴史的な寄席、特に新宿の木造の寄席の内装をイメージして」：欄間の上に扁額（古い木の額に墨の四字・どこかの額の写しではない）
    { const gaku = canvasTex(1024, 300, (g, w, h) => {
        g.fillStyle = '#3b2616'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${rnd(i + 301) > 0.5 ? '90,60,34' : '24,14,8'},${0.18 + 0.2 * rnd(i + 303)})`; g.lineWidth = 0.6 + rnd(i + 305) * 1.6; const y = rnd(i + 307) * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (rnd(i + 309) - 0.5) * 14, w * 0.7, y + (rnd(i + 311) - 0.5) * 14, w, y + (rnd(i + 313) - 0.5) * 8); g.stroke(); }
        g.fillStyle = '#c4a774'; g.globalAlpha = 0.82; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 170px "Yuji Boku","Hiragino Mincho ProN","Yu Mincho",serif`; const t = '笑門来福'; for (let i = 0; i < 4; i++) g.fillText(t[i], w * (0.86 - i * 0.24), h * 0.53);
        g.globalAlpha = 1; for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(20,12,6,${0.25 * rnd(i + 331)})`; g.fillRect(rnd(i + 333) * w, rnd(i + 335) * h, 1 + rnd(i + 337) * 3, 1); }
      });
      const gm = new THREE.MeshStandardMaterial({ map: gaku, roughness: 0.55, metalness: 0.05 });
      const gp = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.5), gm); gp.position.set(0, PH + 0.78, Z + 0.06); gp.rotation.x = 0.12; scene.add(gp);
      for (const [w, h, x, y] of [[1.84, 0.06, 0, 0.28], [1.84, 0.06, 0, -0.28], [0.06, 0.62, -0.89, 0], [0.06, 0.62, 0.89, 0]]) { const f = box(w, h, 0.05, lacq, x, PH + 0.78 + y * Math.cos(0.12), Z + 0.07 - y * Math.sin(0.12)); f.rotation.x = 0.12; }
    }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(2 * WALL_X, 4.6), texMat(DARK, 3, 1.6, 0x6a5444, 0.78)); wall.position.set(0, 2.3, -3.2); scene.add(wall);
    box(2 * WALL_X, 0.34, 0.36, darkWood, 0, 3.3, 1.2);   // 舞台の上の梁
    for (const sx of [-1, 1]) {
      box(0.24, 3.3 - HALL_Y, 0.24, darkWood, sx * 3.15, (3.3 + HALL_Y) / 2, 1.35);   // 舞台の柱
      const cur = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.4), new THREE.MeshStandardMaterial({ color: 0x1a0d0b, roughness: 0.95 }));
      cur.position.set(sx * 4.3, 1.7, 1.1); scene.add(cur);
      const w2 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.0), shm); w2.position.set(sx * 2.85, 1.0, Z - 0.3); scene.add(w2);
      const sl = new THREE.PointLight(0xffb870, 0.35, 2.6, 2); sl.position.set(sx * 2.6, 1.1, Z - 0.1); scene.add(sl); out.flickerLights.push([sl, 0.04]);
    }
  }
  // ---- めくり（上手＝客席から見て右。紙の札をめくって演目名を出す）
  {
    const W_ = 448, H_ = 822;
    const cv = document.createElement('canvas'); cv.width = W_; cv.height = H_;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
    const draw = (main, small) => {
      const g = cv.getContext('2d');
      washi(g, W_, H_, 400 + main.length * 17, '#f6f1e4');
      // 2026-11-23 本人「実際の寄席のめくりに近づける」：実物のめくりは、無地の白い和紙に墨一色の太い字を紙いっぱいに書いたもの（罫・朱の帯は付けない）。紙の縁はわずかに焼ける
      { const e = g.createLinearGradient(0, 0, W_, 0); e.addColorStop(0, 'rgba(90,60,25,.16)'); e.addColorStop(0.05, 'rgba(0,0,0,0)'); e.addColorStop(0.95, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(90,60,25,.16)'); g.fillStyle = e; g.fillRect(0, 0, W_, H_); }
      if (main) yoseText(g, main, W_ / 2, 70, small ? H_ - 150 : H_ - 40, 300, '#0b0907', W_ * 0.86, 0.1, 1.22);
      if (small) yoseLine(g, small, W_ / 2, H_ - 82, 58, '#1a1410');
      tex.needsUpdate = true;
    };
    const grp = new THREE.Group();
    const pm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xfff4e0, emissiveMap: tex, emissiveIntensity: 0.32 });   // 2026-11-23 紙が灰色に沈む → 白く
    const back = new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.95 });
    const PWm = 0.36, PHm = 0.66;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(PWm, PHm), pm); paper.position.set(0, 0.6, 0.012); grp.add(paper);
    // めくる一枚（上の端を軸に回る）
    const flipG = new THREE.Group(); flipG.position.set(0, 0.6 + PHm / 2, 0.016); grp.add(flipG);
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(PWm, PHm), [pm][0]); fp.position.y = -PHm / 2;
    const fpb = new THREE.Mesh(new THREE.PlaneGeometry(PWm, PHm), back); fpb.position.y = -PHm / 2; fpb.rotation.y = Math.PI; fpb.position.z = -0.001;
    const oldTex = new THREE.CanvasTexture(document.createElement('canvas')); const oldMat = new THREE.MeshStandardMaterial({ roughness: 0.9 }); fp.material = oldMat;
    flipG.add(fp, fpb); flipG.visible = false;
    box(PWm, PHm, 0.026, back, 0, 0.6, -0.003, grp);   // 重ねた紙の束の厚み
    for (const sx of [-1, 1]) { box(0.032, 1.0, 0.032, lacq, sx * 0.2, 0.5, 0, grp); box(0.06, 0.02, 0.3, lacq, sx * 0.2, 0.01, -0.06, grp); }
    box(0.46, 0.036, 0.042, lacq, 0, 0.96, 0, grp);
    // 2026-11-23：めくり台の上で紙の束をはさむ押さえの木（両端をつまみで締める）と、台の足もとの板
    box(0.44, 0.05, 0.016, darkWood, 0, 0.935, 0.03, grp);
    for (const sx of [-1, 1]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10), lacq); k.rotation.x = Math.PI / 2; k.position.set(sx * 0.2, 0.935, 0.05); grp.add(k); }
    box(0.5, 0.02, 0.2, lacq, 0, 0.01, -0.06, grp);
    // 2026-11-21：めくりを高座の上手の角の前へ寄せた（PC の席から観た画に入るように。前は画面の外だった）
    grp.position.set(0.74, KOZA_Y, 0.38); grp.rotation.y = -0.3; grp.scale.setScalar(0.78); if (innerWidth < innerHeight) { grp.position.set(0.5, KOZA_Y, -0.12); grp.scale.setScalar(0.56); }   /* スマホの縦の画角では内へ寄せて小さく */   /* 2026-11-23：実際の寄席にならい、高座の上手の脇に台ごと据える（床の高さ＝高座の上） */   // 2026-11-22：座った画で右の縁に切れないよう少し内へ
    scene.add(grp);   // 2026-11-23：前の行の注に scene.add が入りこみ、めくりが出ていなかった
    let cur = null;
    out.mekuri = {
      group: grp,   // 2026-11-29：終わりに、めくりから線の生き物が抜け出す位置
      set(main, small) { cur = [main, small]; draw(main, small); flipG.visible = false; },
      // 前の札を写しにして、上へめくり上げる（u: 0→1）
      flipTo(main, small) {
        const snap = document.createElement('canvas'); snap.width = W_; snap.height = H_; snap.getContext('2d').drawImage(cv, 0, 0);
        oldMat.map && oldMat.map.dispose(); oldMat.map = new THREE.CanvasTexture(snap); oldMat.map.colorSpace = THREE.SRGBColorSpace; oldMat.needsUpdate = true;
        draw(main, small); flipG.visible = true; flipG.rotation.x = 0; this.at = performance.now() / 1000;
      },
      flip(u) { if (!flipG.visible) return; const e = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u); flipG.rotation.x = -e * Math.PI * 0.92; if (u >= 1) flipG.visible = false; },
      group: grp,
    };
  }
  // ---- 燭台（2026-11-21 本人「照明はゆらめく火の照明に」）：高座の左右の前に二基。炎は芯から立つ涙形の光、灯は火のゆらぎで揺れる
  {
    out.flames = [];
    const fg = new THREE.SphereGeometry(1, 14, 10); fg.translate(0, 1, 0);
    const fcol = new THREE.Color(0xffa040);
    const flameMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const brass = new THREE.MeshStandardMaterial({ color: 0x3a2412, metalness: 0.6, roughness: 0.45 });
    const wax = new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.6, emissive: 0x6a3a10, emissiveIntensity: 0.35 });
    for (const sx of [-1, 1]) {
      const g = new THREE.Group();
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.62, 10), brass); st.position.y = 0.31; g.add(st);
      const ft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.03, 18), brass); ft.position.y = 0.015; g.add(ft);
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.025, 18), brass); dish.position.y = 0.63; g.add(dish);
      const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.12, 12), wax); cd.position.y = 0.70; g.add(cd); if (PH) g.remove(st, ft, dish, cd);
      const f1 = new THREE.Mesh(fg, flameMat(0xffd890, 0.95)); f1.scale.set(0.009, 0.026, 0.009); f1.position.y = 0.765;
      const f2 = new THREE.Mesh(fg, flameMat(fcol, 0.35)); f2.scale.set(0.02, 0.05, 0.02); f2.position.y = 0.755;
      g.add(f1, f2);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, (c, w, h) => { const r = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,190,110,.55)'); r.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      halo.scale.setScalar(0.32); halo.position.y = 0.79; g.add(halo);
      const pl = new THREE.PointLight(0xff9a48, 0.9, 3.6, 2); pl.position.y = 0.82; g.add(pl);
      g.position.set(sx < 0 ? -1.26 : 1.5, 0, 0.55); scene.add(g);   // 2026-11-22：上手の燭台はめくりの陰に隠れていた→めくりの外側（上手寄り）へ
      out.flames.push({ f1, f2, halo, pl, base: 0.9, s: sx * 3.1 + 7 });
    }
  }
  // ---- 舞台の灯（上手前の主光・下手前の補い・後ろ上の縁・襖を洗う灯）
  {
    const key = new THREE.SpotLight(0xffc584, 1.45, 0, THREE.MathUtils.degToRad(15), 0.6, 0);
    key.position.set(2.6, 3.9, 2.9);   /* 2026-11-24 本人の参考画像：上手の斜め上から、碧だけにあたたかい光 */ key.target.position.set(0, 1.0, 0); scene.add(key, key.target);
    key.castShadow = true; key.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02;
    const fill = new THREE.SpotLight(0xffd8b0, 0.17, 0, THREE.MathUtils.degToRad(24), 0.8, 0); fill.position.set(-2.4, 2.6, 3.2); fill.target.position.set(0, 1.0, 0); scene.add(fill, fill.target);
    const back = new THREE.SpotLight(0xffe2bd, 0.75, 0, THREE.MathUtils.degToRad(20), 0.6, 0); back.position.set(0.3, 3.6, -1.0); back.target.position.set(0, 1.2, 0.1); scene.add(back, back.target);
    const wash = new THREE.SpotLight(0xffc888, 0.04, 0, THREE.MathUtils.degToRad(36), 0.9, 0); wash.position.set(0, 3.0, 1.6); wash.target.position.set(0, 0.9, -1.15); scene.add(wash, wash.target);
    const mk = new THREE.SpotLight(0xffe6c0, 0.5, 0, THREE.MathUtils.degToRad(12), 0.6, 0); mk.position.set(2.0, 3.2, 3.0); mk.target.position.set(1.12, 0.6, 0.98); scene.add(mk, mk.target);
    out.stageLights = [key, fill, back, wash, mk]; for (const l of out.stageLights) l.userData.k0 = l.intensity;
    out.keyLight = key;
  }

  // ==== 客席 =================================================================================
  if (!PH) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * WALL_X, BACK_Z - STAGE_Z1), texMat(OLD, 3, 2.4, 0x5a4634, 0.7, 0.25));
    fl.rotation.x = -Math.PI / 2; fl.position.set(0, HALL_Y, (BACK_Z + STAGE_Z1) / 2); fl.receiveShadow = true; scene.add(fl);
    if (fl.material.isMeshPhysicalMaterial) { fl.material.clearcoat = 0.6; fl.material.clearcoatRoughness = 0.16; }   /* 2026-11-24 本人の参考画像：磨かれた木の床に灯が映る（スマホは軽い材質のまま） */
    // 左右の壁（杉の板）・腰板・天井（格天井）
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(BACK_Z - 1.0, CEIL_Y - HALL_Y), texMat(DARK, 3, 1.6, 0x6a5444, 0.8));
      w.rotation.y = -sx * Math.PI / 2; w.position.set(sx * WALL_X, (CEIL_Y + HALL_Y) / 2, (BACK_Z + 1.0) / 2); scene.add(w);
      box(0.06, 0.12, BACK_Z - 1.0, darkWood, sx * (WALL_X - 0.03), 1.55, (BACK_Z + 1.0) / 2);   // 長押
      for (let z = 1.6; z < BACK_Z; z += 1.4) box(0.14, CEIL_Y - HALL_Y, 0.14, darkWood, sx * (WALL_X - 0.07), (CEIL_Y + HALL_Y) / 2, z);   // 柱
    }
    // 格天井：格縁の間に杉の鏡板（Poly Haven CC0 japanese_cedar_planks）。煤けた古い色
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * WALL_X, BACK_Z - 1.0), texMat(SUGI, 6, 4, 0x6e5238, 0.75));
    // 2026-11-23 格天井が暗くて見えない → 客席の上に、天井を照らす灯（吊り行灯の上へ漏れる光）を一つ
    { const up = new THREE.PointLight(0xffb878, 0.4, 7.5, 1.6); up.position.set(0, CEIL_Y - 0.55, (BACK_Z + STAGE_Z1) / 2); scene.add(up); out.flickerLights.push([up, 0.05]); }
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, CEIL_Y, (BACK_Z + 1.0) / 2); scene.add(ceil); out.ceiling = ceil;
    for (let x = -WALL_X + 0.9; x < WALL_X; x += 0.9) box(0.08, 0.1, BACK_Z - 1.0, darkWood, x, CEIL_Y - 0.05, (BACK_Z + 1.0) / 2);
    for (let z = 1.5; z <= BACK_Z; z += 0.9) box(2 * WALL_X, 0.1, 0.08, darkWood, 0, CEIL_Y - 0.05, z);
    // 後ろの壁（真ん中が木戸からの入口）
    const bw = texMat(DARK, 2, 2, 0x5a4636, 0.8);
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X - 0.75, CEIL_Y - HALL_Y), bw); p.rotation.y = Math.PI; p.position.set(sx * (WALL_X + 0.75) / 2, (CEIL_Y + HALL_Y) / 2, BACK_Z); scene.add(p); }
    { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, CEIL_Y - 1.4), bw); p.rotation.y = Math.PI; p.position.set(0, (CEIL_Y + 1.4) / 2, BACK_Z); scene.add(p); }
  }
  // 2026-11-23 本人の参考画像：奥の灯は大きくぼけた光の玉に（被写界深度の模式。光る板を重ねるだけ・スマホは数を減らす）
  if (!PH) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,214,150,.95)'); gr.addColorStop(.55, 'rgba(255,196,120,.55)'); gr.addColorStop(.8, 'rgba(255,186,110,.18)'); gr.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const bm = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.32, fog: false });
    const P = [[-4.9, 2.5, 7.6, 1.1], [4.9, 2.4, 7.2, 1.0], [-5.0, 2.1, 5.2, 0.8], [5.0, 2.2, 4.6, 0.85], [-1.6, 3.0, 8.2, 1.3], [1.9, 2.8, 8.3, 1.2], [-3.2, 0.9, -2.6, 0.9], [3.4, 1.1, -2.7, 1.0], [0.0, 3.2, -2.9, 1.4]];
    for (const [x, y, z, s0] of (LITE ? P.slice(0, 5) : P)) { const sp = new THREE.Sprite(bm); sp.position.set(x, y, z); sp.scale.setScalar(s0); scene.add(sp); } }
  // ---- 提灯（左右の壁に一列。紋だけ・字は書かない）
  const paperLantern = (seed, accent) => canvasTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7); gr.addColorStop(0, '#fff6dc'); gr.addColorStop(1, '#e9c88e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,80,40,.25)'; for (let y = 8; y < h; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = accent; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 22, w, 22);
    // 紋（丸に横一文字・三つ巴ふうの点・丸に菱のいずれか。どこかの家紋の写しではない単純な形）
    g.save(); g.translate(w / 2, h / 2); g.strokeStyle = accent; g.fillStyle = accent; g.lineWidth = 9;
    g.beginPath(); g.arc(0, 0, 50, 0, Math.PI * 2); g.stroke();
    const k = Math.floor(seed * 3);
    if (k === 0) g.fillRect(-36, -8, 72, 16);
    else if (k === 1) { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(Math.cos(i * 2.094 - 1.57) * 20, Math.sin(i * 2.094 - 1.57) * 20, 11, 0, Math.PI * 2); g.fill(); } }
    else { g.beginPath(); g.moveTo(0, -30); g.lineTo(26, 0); g.lineTo(0, 30); g.lineTo(-26, 0); g.closePath(); g.fill(); }
    g.restore();
  });
  const lanternGeo = PH ? null : (() => { const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16; pts.push(new THREE.Vector2(Math.sin(a * Math.PI) * 0.17 + 0.03, (a - 0.5) * 0.46)); } return new THREE.LatheGeometry(pts, 24); })();
  function chochin(x, y, z, k, accent, seed, scale = 1) {
    const t = paperLantern(seed, accent);
    const m = new THREE.MeshStandardMaterial({ color: 0x2a1a0c, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k, roughness: 0.9, map: t });
    m.userData.k = k; out.lanternMats.push(m);
    const g = new THREE.Group(); const b = new THREE.Mesh(lanternGeo, m); g.add(b);
    for (const yy of [0.25, -0.25]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.035, 20), lacq); r.position.y = yy; g.add(r); }
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 6), lacq); cord.position.y = 0.41; g.add(cord);
    g.position.set(x, y, z); g.scale.setScalar(scale); scene.add(g); return g;
  }
  {
    let i = 0;
    if (!PH) for (const sx of [-1, 1]) for (let z = 2.2; z < BACK_Z - 0.4; z += 1.05) chochin(sx * (WALL_X - 0.38), 2.65, z, 0.9, i % 2 ? '#7a1e1e' : '#1e1e1e', rnd(i++ + 70), 0.9);
    if (!PH) for (const sx of [-1, 1]) chochin(sx * 2.7, 2.5, 1.55, 1.1, '#7a1e1e', rnd(sx + 90), 1.15);   // 舞台の左右の大きい提灯
    for (const [x, z] of [[-3.6, 4.5], [3.6, 4.5]]) { const p = new THREE.PointLight(0xffa860, 0.5, 6, 2); p.position.set(x, 2.4, z); scene.add(p); out.flickerLights.push([p, 0.12]); }
    const hemi = new THREE.HemisphereLight(0xa88a68, 0x120c06, 0.07); scene.add(hemi); out.hemi = hemi; hemi.userData.k0 = hemi.intensity;
  }
  // ---- 椅子の列（真ん中に通路）と、左右の桟敷（畳に座布団）。客は黒い影（舞台を向いて座る）
  const tatami = PH ? null : canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#8f8a5a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(${y % 6 ? '60,58,30' : '170,165,110'},.35)`; g.fillRect(0, y, w, 1); }
    g.fillStyle = '#1e2430'; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
  });
  {
    const seatM = new THREE.MeshStandardMaterial({ color: 0x3a1512, roughness: 0.85 });
    const shadowM = new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.7, envMapIntensity: 0.35, transparent: true, opacity: 1 });
    out.audMat = shadowM;
    const prof = [[0, 0], [0.21, 0], [0.23, 0.16], [0.22, 0.38], [0.19, 0.5], [0.11, 0.57], [0.05, 0.6], [0.045, 0.64], [0, 0.64]].map(([x, y]) => new THREE.Vector2(x, y));
    const torso = new THREE.LatheGeometry(prof, 20); torso.scale(1, 1, 0.62);
    const head = new THREE.SphereGeometry(0.1, 18, 12);
    const person = (x, y, z, n, sit) => {
      const p = new THREE.Group(); const s = 0.92 + 0.14 * rnd(n + 200);
      p.add(new THREE.Mesh(torso, shadowM)); const h = new THREE.Mesh(head, shadowM); h.position.set(0, 0.73, 0); h.scale.set(1, 1.12, 1.05); p.add(h);
      p.position.set(x + (rnd(n + 220) - 0.5) * 0.06, y, z + 0.02); p.scale.setScalar(s); p.rotation.y = Math.PI + x * 0.03 * (sit ? 0 : 1) + (sit ? -Math.sign(x) * 0.5 : 0);
      p.userData.ph = rnd(n + 280) * 6.28; p.userData.h = h; p.userData.h0 = 0.73; scene.add(p); out.audience.push(p); return p;
    };
    const chairGeoBack = new THREE.BoxGeometry(0.5, 0.5, 0.07), chairGeoCush = new THREE.BoxGeometry(0.48, 0.1, 0.45);
    const rows = [2.7, 3.5, 4.3, 5.1, 5.9, 6.7], cols = [0.75, 1.35, 1.95, 2.55, 3.15];
    const keep = new Set(['0.75,2.7', '-0.75,4.3', '-0.75,3.5', '-1.35,3.5', '-0.75,2.7']);   // 選べる席（前・まん中）は空けておく
    let n = 0;
    for (const z of PH ? [] : rows) for (const sx of [-1, 1]) for (const cx of cols) {
      const x = sx * cx;
      const back = new THREE.Mesh(chairGeoBack, seatM); back.position.set(x, HALL_Y + 0.68, z + 0.28); scene.add(back);
      const cu = new THREE.Mesh(chairGeoCush, seatM); cu.position.set(x, HALL_Y + 0.42, z + 0.05); scene.add(cu);
      if (!keep.has(`${x},${z}`) && !(x < -2 && z < 3.4) && rnd(n + 400) < 0.62)   /* 2026-11-23 桟敷から観ると左端の前の客の頭がめくりを隠した */ person(x, HALL_Y + 0.46, z, n, false);
      n++;
    }
    // 桟敷
    for (const sx of PH ? [] : [-1, 1]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 5.6), texMat(HINOKI, 0.8, 3, 0x4a3524, 0.6)); deck.position.set(sx * 4.75, HALL_Y + 0.175, 5.0); scene.add(deck);
      const tm = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 5.56), new THREE.MeshStandardMaterial({ map: tatami, roughness: 0.9 })); tm.rotation.x = -Math.PI / 2; tm.position.set(sx * 4.75, HALL_Y + 0.352, 5.0); scene.add(tm);
      box(1.4, 0.06, 0.06, darkWood, sx * 4.75, HALL_Y + 0.38, 2.2);
      for (let z = 2.6; z < 7.8; z += 0.75) {
        const zb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.52), new THREE.MeshStandardMaterial({ color: 0x4a2030, roughness: 0.9 })); zb.position.set(sx * 4.55, HALL_Y + 0.38, z); scene.add(zb);
        if (!(sx < 0 && z < 3.4) && rnd(n + 500) < 0.55)   /* 2026-11-23 桟敷の席の一つ前の客の頭がめくりを隠した → 空ける */ person(sx * 4.55, HALL_Y + 0.37 - 0.12, z, n, true);
        n++;
      }
    }
    const eye = (x, y, z) => new THREE.Vector3(x, y, z);
    out.seats = {   // 2026-11-22 PC で前の客の頭が手前に大きく入り碧の顔が隠れた → 目の高さを少し上げる
      mae: { pos: eye(0.75, HALL_Y + 1.3, 2.78), name: '前の席' },
      naka: { pos: eye(-0.75, HALL_Y + 1.32, 4.38), name: 'まん中の席' },
      sajiki: { pos: eye(-4.55, HALL_Y + 0.38 + 0.78, 3.35), name: '桟敷' },
    };
    out.aisle = eye(0, HALL_Y + 1.58, 6.2);
    // 2026-11-19：席を 3D の木札で選ぶ（通路に立つと、座れる席の上に札が下がる。押すとそこへ座る）
    const tagTex = (t, s2) => canvasTex(256, 384, (g, w, h) => {
      g.fillStyle = '#d8c4a0'; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.22; for (let y = 0; y < h; y += 2) { g.fillStyle = rnd(y + 9) > 0.5 ? '#8a6a40' : '#efe2c8'; g.fillRect(0, y, w, 1 + rnd(y + 1) * 2); } g.globalAlpha = 1;
      g.strokeStyle = '#3a2416'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#121010'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const cs = [...t], fs = Math.min(92, 250 / cs.length); g.font = `400 ${fs}px PottaOne, serif`; cs.forEach((c, i) => g.fillText(c, w / 2, 70 + fs / 2 + i * fs * 0.98));
      g.fillStyle = '#3a0606'; g.font = `400 ${Math.min(44, Math.floor((w - 44) / [...s2].length))}px PottaOne, serif`; g.fillText(s2, w / 2, h - 40);   /* 2026-11-28 長い説明（全体が見える）が札の枠で切れた → 枠の内に収まる大きさに */   /* 2026-11-24 小さい説明がつぶれて読めなかった → 大きく濃く */
    });
    const string = new THREE.MeshBasicMaterial({ color: 0x2a1a10 });
    for (const [k, t, s2, tx] of [['sajiki', '桟敷', '畳の横', -0.4], ['naka', '中', '全体が見える', 0], ['mae', '前', '高座の近く', 0.4]]) {   // 通路に立った目の前に、左から桟敷・中・前（席のある向きの順）
      const S = out.seats[k], m = new THREE.MeshStandardMaterial({ map: tagTex(t, s2), roughness: 0.8, emissive: 0xffe2b0, emissiveIntensity: 0.18 }); m.emissiveMap = m.map;
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.4), m); tag.position.set(tx, out.aisle.y - 0.47, 4.45);   /* 2026-11-22 札が高座の碧の顔を隠していた → 少し下げる */ tag.lookAt(out.aisle.x, out.aisle.y, out.aisle.z);
      const cord = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.12, 0.008), string); cord.position.set(0, 0.26, 0);   /* 2026-11-24 長い紐が襖の両端の謎の細い棒に見えた → 札の上に短く */ cord.visible = Math.abs(tx - out.aisle.x) > 0.05; tag.add(cord);   /* 2026-11-23 真ん中の札の紐が高座の碧を縦に貫いて見えた → 真ん中だけ紐を見せない */
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.6, 0.2), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, -0.03, 0); tag.add(hit);
      if (innerWidth / innerHeight < .8) tag.scale.setScalar(.72); else { tag.scale.setScalar(.62); tag.position.y += 0.085; }   /* 2026-11-24 PC で下の案内が「中」の札に重なった → 札を小さく上げる */   /* 2026-11-23 PC で札の下が画面で切れた */   /* 2026-11-22 スマホで席の札が高座を大きく隠した → 小さく（押せる範囲 hit はそのまま） */ tag.userData.seat = k; hit.userData.seat = k; tag.userData.mat = m; hit.userData.mat = m; tag.visible = false; scene.add(tag); out.seatTags.push(tag, hit);
    }
  }
  // ==== 木戸（外） ===========================================================================
  {
    const FZ = BACK_Z + 0.04;
    if (!PH) {
    const ext = texMat(SUGI, 3, 2, 0x3e2e22, 0.8);
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X - 0.75 + 1.5, 5.2), ext); p.position.set(sx * (WALL_X + 0.75 + 1.5) / 2, HALL_Y + 2.6, FZ); scene.add(p); }
    { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 5.2 - 2.15), ext); p.position.set(0, HALL_Y + 2.15 + (5.2 - 2.15) / 2, FZ); scene.add(p); }
    // 入口の枠
    box(0.14, 2.2, 0.16, darkWood, -0.78, HALL_Y + 1.1, FZ + 0.04); box(0.14, 2.2, 0.16, darkWood, 0.78, HALL_Y + 1.1, FZ + 0.04); box(1.7, 0.16, 0.16, darkWood, 0, HALL_Y + 2.2, FZ + 0.04);
    // 庇（ひさし）
    const roofM = new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.6, metalness: 0.2 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2 * WALL_X + 3, 0.06, 1.3), roofM); roof.position.set(0, HALL_Y + 2.55, FZ + 0.6); roof.rotation.x = 0.28; scene.add(roof);
    for (let x = -WALL_X - 1.4; x <= WALL_X + 1.4; x += 0.22) box(0.03, 0.03, 1.32, roofM, x, HALL_Y + 2.59, FZ + 0.6).rotation.x = 0.28;
    }
    out.noren = []; if (!PH) {
    // のれん（藍・三枚。字は白で Qualia/rakugo）
    const noren = canvasTex(512, 384, (g, w, h) => {
      g.fillStyle = '#1b2a44'; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.12; for (let i = 0; i < 4000; i++) { g.fillStyle = rnd(i + 51) > 0.5 ? '#000' : '#4a6a9a'; g.fillRect(rnd(i + 53) * w, rnd(i + 55) * h, 2, 2); } g.globalAlpha = 1;
      g.fillStyle = '#efe9da'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 500 58px "Cormorant Garamond", serif'; g.fillText('Qualia/yose', w / 2, h * 0.42);  // 2026-11-19：yose を rakugo に統合（名は一つ）
      g.font = '400 30px PottaOne, serif'; g.fillText('寄 席', w / 2, h * 0.68);
    });
    out.norenTex = noren;
    const nm = new THREE.MeshStandardMaterial({ map: noren, roughness: 0.95, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const g = new THREE.PlaneGeometry(0.5, 1.0, 1, 8); const uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, (uv.getX(j) + i) / 3);
      const p = new THREE.Mesh(g, nm); p.position.set((i - 1) * 0.505, HALL_Y + 2.12 - 0.5, FZ + 0.12); p.visible = false; /* 2026-11-27 本人「碧ののれんは削除」 */ scene.add(p); out.noren.push(p);
    }
    // まねき（演目名の木の札を、入口の上に横一列）
    const boardTex = (title, mins) => canvasTex(160, 640, (g, w, h) => {
      g.fillStyle = '#d8c4a0'; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.25; for (let y = 0; y < h; y += 2) { g.fillStyle = rnd(y + 3) > 0.5 ? '#8a6a40' : '#efe2c8'; g.fillRect(0, y, w, 1 + rnd(y) * 2); } g.globalAlpha = 1;
      g.fillStyle = '#121010'; g.textAlign = 'center'; g.textBaseline = 'middle';
      yoseText(g, title, w / 2, 16, h - 86, 140, '#110d0b', w * 0.94, 0.018, 1.0);   // 2026-11-21：筆の字に（小さい画面で読めるよう、太らせを弱め字を大きく）
      if (mins) { g.save(); g.fillStyle = '#8a2216'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 38px PottaOne, serif'; g.fillText(`約${mins}分`, w / 2, h - 42); g.restore(); }   /* 2026-11-19：一席の長さ */
      g.strokeStyle = '#3a2416'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    });
    const bw = 0.42, gap = 0.12, total = ENM.length * bw + (ENM.length - 1) * gap;
    ENM.forEach((e, i) => {
      const m = new THREE.MeshStandardMaterial({ map: boardTex(e.t, Math.round(e.d / 60)), roughness: 0.75, emissive: 0xffffff, emissiveIntensity: 0.0 });
      m.emissiveMap = m.map;
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.6, 0.05), [darkWood, darkWood, darkWood, darkWood, m, darkWood]);
      b.position.set(-total / 2 + bw / 2 + i * (bw + gap), HALL_Y + 3.65, FZ + 0.2); b.rotation.x = -0.08; b.userData.slug = e.slug; b.userData.mat = m; b.visible = false; /* 2026-11-27 本人「演目名は削除」（演目は券売機とめくりで） */ scene.add(b); out.boards.push(b);
      // 2026-11-19：押しやすさのため、札のすき間まで覆う見えない当たり（375px でも一枚 44px 前後）
      const hit = new THREE.Mesh(new THREE.BoxGeometry(bw + gap, 1.9, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
      /* 2026-11-27 演目は券売機で選ぶ（まねきは看板として見せるだけ） */
    });
    /* まねきの桟も外した（2026-11-27） */
    }
    // 提灯（庇の下に一列）と、まねきを照らす灯
    if (!PH) for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 1.15; if (Math.abs(x) < 0.9 || Math.abs(x - 1.62) < 0.7) continue; /* 2026-11-27 券売機の真上の提灯が画にかぶった → 外す */ chochin(x, HALL_Y + 2.1, FZ + 0.85, 1.25, i % 2 ? '#7a1e1e' : '#1e1e1e', rnd(i + 300), 0.95); }
    const lp = new THREE.PointLight(0xffc98a, 2.2, 9, 2); lp.position.set(0, HALL_Y + 1.9, FZ + 1.6); scene.add(lp); out.flickerLights.push([lp, 0.05]);
    const sp = new THREE.SpotLight(0xffe0b0, 3.0, 0, THREE.MathUtils.degToRad(30), 0.7, 0); sp.position.set(0, HALL_Y + 1.2, FZ + 4.2); sp.target.position.set(0, HALL_Y + 3.6, FZ); scene.add(sp, sp.target);
    out.kidoLights = [lp, sp];
    { const al = new THREE.PointLight(0xffc28a, 2.4, 9, 2); al.position.set(0, HALL_Y + 2.1, FZ - 1.6); scene.add(al); out.kidoLights.push(al); }   /* 2026-11-27 木戸の奥の通路が暗すぎて奥行きが読めなかった → 通路の天井に弱い灯 */
    if (!PH) {
    // 通り（石畳ふうの暗い地面）と夜空
    const road = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#1d1c1e'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 128) { const o = (y / 64) % 2 ? 64 : 0; g.fillStyle = `rgb(${38 + rnd(x + y) * 18},${36 + rnd(x + y) * 16},${38 + rnd(x + y) * 16})`; g.fillRect(x + o + 3, y + 3, 122, 58); }
    });
    road.wrapS = road.wrapT = THREE.RepeatWrapping; road.repeat.set(6, 4);
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), new THREE.MeshStandardMaterial({ map: road, roughness: 0.55, metalness: 0.05 }));
    rd.rotation.x = -Math.PI / 2; rd.position.set(0, HALL_Y - 0.001, FZ + 7); rd.receiveShadow = true; scene.add(rd);
    // 向かいの町並み（暗い板塀と屋根の線だけ）
    for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 4; box(3.8, 3 + rnd(i + 600) * 1.2, 0.3, new THREE.MeshStandardMaterial({ color: 0x0d0c0e, roughness: 0.9 }), x, HALL_Y + 1.6, FZ + 13); }
    const sky = canvasTex(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#05070f'); gr.addColorStop(0.7, '#0b1022'); gr.addColorStop(1, '#141a2c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const sk = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 12), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, depthWrite: false }));
    sk.position.set(0, 0, FZ + 6); scene.add(sk); out.sky = sk;
    }
    // ---- 券売機（2026-11-27 本人「ボタンはデジタル上でなく、昔ながらの券売機で、演目を選ぶようなデザインに」）
    // 木戸の上手脇に立つ、木の箱に真鍮の押しボタンが並んだ古い切符の機械（特定の製品・寄席の意匠は写さない自作）。
    // ボタンを押すと沈み、下の口から演目名を刷った紙の切符が出る → 木戸のもぎりで半券をもぎって客席へ。
    {
      const KX = 1.62, KZ = FZ + 0.55, KW = 0.86, KH = 1.62, KD = 0.48;
      const kb = new THREE.Group(); kb.position.set(KX, HALL_Y, KZ); kb.rotation.y = -0.32; scene.add(kb);
      const body = texMat(DARK, 1, 2, 0x5a2a1c, 0.5, 0.35);   // 弁柄の漆を塗り重ねた古い木の箱
      const brass = new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.38, metalness: 0.85 });
      const iron = new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.5, metalness: 0.6 });
      box(KW, KH, KD, body, 0, KH / 2 + 0.1, 0, kb);
      box(KW + 0.06, 0.1, KD + 0.06, darkWood, 0, 0.05, 0, kb);                    // 台
      box(KW + 0.08, 0.05, KD + 0.08, darkWood, 0, KH + 0.125, 0, kb);             // 天板
      for (const sx of [-1, 1]) box(0.03, KH, 0.03, brass, sx * (KW / 2 + 0.005), KH / 2 + 0.1, KD / 2 + 0.005, kb);   // 角の真鍮
      // 頭の看板（灯の入る擦りガラスに墨の字）
      const GO = '"Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
      const signTex = PH ? null : canvasTex(512, 160, (g, w, h) => { g.fillStyle = '#16181a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a8e90'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6);
        g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#e9ecee'; g.font = `700 64px ${GO}`; g.fillText('入場券', 22, h * 0.36);
        g.font = `500 22px ${GO}`; g.fillStyle = '#aeb4b8'; g.fillText('ご希望の演目を押してください', 24, h * 0.8);
        g.fillStyle = '#080404'; g.fillRect(268, 22, 222, 70); g.strokeStyle = '#555'; g.lineWidth = 2; g.strokeRect(268, 22, 222, 70);
        g.fillStyle = '#ff8a2a'; g.shadowColor = '#ff7a10'; g.shadowBlur = 8; g.textAlign = 'left'; g.font = `700 28px ${GO}`; g.fillText('木戸銭', 280, 42); g.textAlign = 'right'; g.font = `700 40px ${GO}`; g.fillText('¥ 0', 478, 68); g.shadowBlur = 0; });
      const signM = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffd9a0, emissiveMap: signTex, emissiveIntensity: 0.7, roughness: 0.6 });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(KW - 0.1, 0.25), signM); sign.position.set(0, KH - 0.08, KD / 2 + 0.004); kb.add(sign);
      // 押しボタンの盤（八席は二列×四段、九席は三列×三段）。札に演目名、下に真鍮の輪と象牙色の釦
      const panelTex = PH ? null : canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#2a1712'; g.fillRect(0, 0, w, h); g.globalAlpha = 0.18; for (let y = 0; y < h; y += 2) { g.fillStyle = rnd(y + 801) > 0.5 ? '#000' : '#6a3a28'; g.fillRect(0, y, w, 1); } g.globalAlpha = 1; });
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(KW - 0.12, 0.98), new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.55 })); panel.position.set(0, 0.98, KD / 2 + 0.003); kb.add(panel);
      const capGeo = new THREE.CylinderGeometry(0.036, 0.04, 0.05, 28), ringGeo = new THREE.TorusGeometry(0.046, 0.01, 10, 32);
      out.kbButtons = {};
      ENM.forEach((e, i) => {
        const C3 = ENM.length > 8, ST = 0.235;   /* 2026-12-01 九席：三列×三段にそろえる */
        const col = C3 ? i % 3 : i % 2, row = Math.floor(i / (C3 ? 3 : 2)), cx = C3 ? (col - 1) * 0.245 : (col ? 1 : -1) * 0.185, cy = 1.36 - row * ST;
        const ltf = () => canvasTex(512, C3 ? 250 : 192, (g, w, h) => { g.scale(2, 2); w = 256; h = C3 ? 125 : 96;   /* 2026-12-09 券売機の印字：白地・ゴシック・番号の黒帯 */
          g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2a2a'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
          const nf = C3 ? 46 : 32; g.fillStyle = '#17181a'; g.fillRect(0, 0, w, nf + 8); g.fillStyle = '#f4f2ea'; g.font = `700 ${nf}px ${GO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e.no.replace(/ /g, ''), w / 2, (nf + 8) / 2 + 1);
          g.fillStyle = '#101010'; let fs = C3 ? 46 : 38; const ty = nf + 8 + (h - nf - 8) / 2; g.font = `900 ${fs}px ${GO}`; while (g.measureText(e.t).width > w - 20 && fs > 22) { fs -= 2; g.font = `900 ${fs}px ${GO}`; } g.fillText(e.t, w / 2, ty); });
        const lt = PH ? null : ltf(), lab = new THREE.Mesh(new THREE.PlaneGeometry(C3 ? 0.235 : 0.34, C3 ? 0.108 : 0.1), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.85, emissive: 0xffe2b0, emissiveMap: lt, emissiveIntensity: 0.12 }));
        lab.userData.draw = () => { const t = ltf(); lab.material.map = lab.material.emissiveMap = t; lab.material.needsUpdate = true; };
        lab.position.set(cx, cy + (C3 ? 0.003 : 0), KD / 2 + 0.006); kb.add(lab);
        const ring = new THREE.Mesh(ringGeo, brass); ring.position.set(cx, cy - 0.11, KD / 2 + 0.006); kb.add(ring);
        const capM = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.35, emissive: 0xff9a40, emissiveIntensity: 0.18 });
        const cap = new THREE.Mesh(capGeo, capM); cap.rotation.x = Math.PI / 2; cap.position.set(cx, cy - 0.11, KD / 2 + 0.02); kb.add(cap);
        // 押しやすさ：札と釦をまとめた見えない当たり（一段 0.235 の高さ＝スマホの画で 44px 以上になるよう木戸の目を寄せる）
        const hit = new THREE.Mesh(new THREE.BoxGeometry(C3 ? 0.24 : 0.36, 0.23, 0.12), new THREE.MeshBasicMaterial({ visible: false }));
        hit.position.set(cx, cy - 0.04, KD / 2 + 0.05); hit.userData.slug = e.slug; hit.userData.mat = capM; kb.add(hit); out.boardHits.push(hit);
        out.kbButtons[e.slug] = { cap, z0: cap.position.z, t: -1, title: e.t, no: e.no.replace(/ /g, '') };
      });
      // 銭の口と、切符の出る口（真鍮の縁）
      box(0.1, 0.012, 0.01, iron, 0.26, 0.37, KD / 2 + 0.014, kb); box(0.14, 0.05, 0.012, brass, 0.26, 0.37, KD / 2 + 0.008, kb);   // 銭の口（出口の右）
      box(0.3, 0.07, 0.02, brass, -0.08, 0.36, KD / 2 + 0.01, kb); box(0.26, 0.025, 0.03, iron, -0.08, 0.36, KD / 2 + 0.012, kb);
      // 足もとの灯（箱の正面を下から照らす。スマホは足さない）
      if (!LITE) { const kl = new THREE.PointLight(0xffc888, 1.1, 2.6, 2); kl.position.set(KX - 0.1, HALL_Y + 1.25, KZ + 0.75); scene.add(kl); out.kidoLights.push(kl); }
      // 切符（紙）。押すと口から出て、手前へ浮かぶ
      const tkCanvas = document.createElement('canvas'); tkCanvas.width = 384; tkCanvas.height = 160;
      const tkTex = new THREE.CanvasTexture(tkCanvas); tkTex.colorSpace = THREE.SRGBColorSpace;
      const drawTicket = (e) => { const g = tkCanvas.getContext('2d'), w = 384, h = 160; washi(g, w, h, 1234, '#efe0c0');
        g.strokeStyle = '#8a2216'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16); g.setLineDash([6, 6]); g.beginPath(); g.moveTo(w * 0.72, 10); g.lineTo(w * 0.72, h - 10); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#8a2216'; g.font = '400 22px "Klee One", serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('木戸札　' + e.no, 22, 34);
        g.fillStyle = '#100c0a'; g.font = `400 56px ${YF}, PottaOne, serif`; g.fillText(e.title, 22, 98);
        g.save(); g.translate(w * 0.86, h / 2); g.fillStyle = '#5a2216'; g.font = '400 26px "Klee One", serif'; g.textAlign = 'center'; g.fillText('半券', 0, -16); g.fillText('入場', 0, 22); g.restore(); tkTex.needsUpdate = true; };
      const tkM = new THREE.MeshStandardMaterial({ map: tkTex, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffe6c0, emissiveMap: tkTex, emissiveIntensity: PH ? 0.42 : 0.25 });
      const ticket = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.12), tkM); ticket.visible = false; kb.add(ticket);
      if (!PH) {
      // もぎり（木戸の内側の小さな台。もいだ半券が箱にたまる）
      const mg = new THREE.Group(); mg.position.set(-0.95, HALL_Y, BACK_Z - 0.55); scene.add(mg);
      box(0.7, 0.72, 0.42, texMat(OLD, 1, 1, 0x6a4a30, 0.6), 0, 0.36, 0, mg);
      box(0.24, 0.07, 0.16, darkWood, 0.12, 0.755, 0, mg);
      const stubs = []; for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.11), tkM); s.rotation.x = -Math.PI / 2 + 0.1; s.rotation.z = rnd(i + 70) * 3; s.position.set(0.12 + (rnd(i + 71) - 0.5) * 0.12, 0.792 + i * 0.002, (rnd(i + 72) - 0.5) * 0.08); mg.add(s); stubs.push(s); }
      chochin(-0.95, HALL_Y + 1.85, BACK_Z - 0.55, 0.7, '#7a1e1e', rnd(333), 0.7);
      }
      out.kbLabels = [];   // 写実の場：箱・看板・札は画のほうにある。釦・切符・押す当たりだけを残す（演目が画と違うときは札を 3D で出す）
      if (PH) { const keep = new Set([ticket, ...out.boardHits, ...Object.values(out.kbButtons).map(b => b.cap)]); for (const o of [...kb.children]) if (!keep.has(o)) { if (o.geometry.type === 'PlaneGeometry' && o !== sign && o !== panel) out.kbLabels.push(o); kb.remove(o); } }
      // はじめの一手の目じるし：其の一の釦の奥の電球が、息をするように灯る（4 秒で一回。動きを減らす設定では灯したまま）
      const F1 = out.kbButtons[ENM[0].slug], still = matchMedia('(prefers-reduced-motion: reduce)').matches; let F0 = null;
      const F2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, (c, w, h) => { const r = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); for (let i = 0; i <= 8; i++) { const u = i / 8, v = Math.exp(-u * u * 5) * (1 - u * u); r.addColorStop(u, `rgb(${Math.round(255 * v)},${Math.round(168 * v)},${Math.round(74 * v)})`); } c.fillStyle = r; c.fillRect(0, 0, w, h); }), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
      F2.scale.setScalar(0.27); F2.position.set(F1.cap.position.x, F1.cap.position.y, KD / 2 + 0.075); kb.add(F2);
      out.kenbaiki = {
        group: kb,
        press(slug, now) { const b = out.kbButtons[slug]; if (!b) return; b.t = now; drawTicket(b); ticket.visible = true; ticket.userData.t0 = now; },
        update(now) {
          { const m = F1.cap.material, k = still ? 0.6 : Math.pow(0.5 - 0.5 * Math.cos(now * Math.PI / 2), 1.4); F0 ||= m.emissive.clone(); m.emissive.setRGB(F0.r * (1 + 1.55 * k), F0.g * (1 + 0.85 * k), F0.b * (1 + 0.25 * k)); F2.material.opacity = 0.62 * k; }
          for (const b of Object.values(out.kbButtons)) { if (b.t < 0) continue; const u = (now - b.t) / 0.35; b.cap.position.z = b.z0 - 0.022 * Math.max(0, Math.sin(Math.min(1, u) * Math.PI)); if (u > 1) b.t = -1; }
          if (ticket.visible) { const u = Math.min(1, Math.max(0, (now - ticket.userData.t0 - 0.25) / 1.1)), e = u * u * (3 - 2 * u);
            ticket.position.set(-0.08 + 0.08 * e, 0.34 + 1.2 * e, KD / 2 + 0.02 + 0.3 * e);   /* 2026-11-27 切符は上の『きっぷ』の看板の前へ浮かぶ（札にも字幕にも重ならない） */   /* 2026-11-27 375px で切符が札に重なった → 口の高さのまま手前へ */ ticket.scale.setScalar(1 + (innerWidth / innerHeight < 0.8 ? 0.9 : 1.5) * e);   /* 2026-11-28 スマホで切符が出たこまに券売機の右端が切れた */   /* 看板を覆い切る大きさ */ ticket.rotation.set(-1.2 * (1 - e) + 0.12, 0.25 * e, 0.04 * Math.sin(now * 3) * e); }
        },
      };
    }
    out.kidoCam = { pos: new THREE.Vector3(0.8, HALL_Y + 1.5, FZ + 3.6), look: new THREE.Vector3(0.9, HALL_Y + 1.25, FZ + 0.4) };   // 2026-11-27 木戸と券売機を正面に
    out.FZ = FZ;
  }

  // ==== 灯の中の塵（ごくわずか） ==============================================================
  {
    const PN2 = 18, g = new THREE.BufferGeometry(), pos = new Float32Array(PN2 * 3), seed = new Float32Array(PN2 * 4);
    for (let i = 0; i < PN2; i++) { pos[i * 3] = (rnd(i + 31) - 0.5) * 2.4; pos[i * 3 + 1] = 0.9 + rnd(i + 5031) * 2.2; pos[i * 3 + 2] = -0.6 + rnd(i + 9031) * 2.4;
      seed[i * 4] = rnd(i + 13031) * 6.28; seed[i * 4 + 1] = 0.3 + rnd(i + 17031); seed[i * 4 + 3] = rnd(i + 21031); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uScale: { value: 400 } },
      vertexShader: `attribute vec4 seed; uniform float uT; uniform float uScale; varying float vA;
        void main(){ vec3 p = position; float ph = seed.x, sp = seed.y;
          p.x += sin(uT * 0.06 * sp + ph) * 0.25; p.y += sin(uT * 0.05 * sp + ph * 1.3) * 0.18; p.z += cos(uT * 0.05 * sp + ph) * 0.2;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (0.006 + 0.004 * seed.w) * ${PH ? '1.7' : '1.0'} * uScale / -mv.z;
          vA = 0.10 + 0.06 * sin(uT * 0.7 + ph); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.1, 1.0, 0.85) * ${PH ? 'vec3(0.42, 0.32, 0.20)' : '1.0'} * smoothstep(0.5, 0.0, r) * vA, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    out.particles = new THREE.Points(g, mat); out.particles.frustumCulled = false; scene.add(out.particles);
  }
  // 客席の明かり（0＝暗転して高座だけ、1＝開演前の明るさ）・舞台の灯（0〜1）
  out.house = k => { out.hemi.intensity = out.hemi.userData.k0 * (0.55 + 0.9 * k); for (const [p] of out.flickerLights) { if (p.userData.base === undefined) p.userData.base = p.intensity; } };
  out.stage = k => { for (const l of out.stageLights) l.intensity = l.userData.k0 * k; };
  // 2026-11-24 本人の参考画像「奥の行灯や提灯は大きくぼけた光」：高座の左右の奥に、ぼけた灯の玉（縁が少し明るい丸）。加算で描くだけで光源は足さない（重さはほぼ変えない）
  if (!PH) {
    const orbTex = canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,196,120,.30)'); r.addColorStop(0.6, 'rgba(255,184,110,.30)'); r.addColorStop(0.8, 'rgba(255,196,128,.16)'); r.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
    const om = new THREE.SpriteMaterial({ map: orbTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.14 });   /* 2026-11-27 埃に見えた → 薄く */
    const P = [[-2.45, 2.35, -0.95, 0.5], [-3.0, 1.75, -0.9, 0.38], [2.5, 2.3, -0.95, 0.48], [3.05, 1.65, -0.9, 0.4], [-4.6, 2.7, -0.8, 0.6], [4.6, 2.65, -0.8, 0.6]];
    out.orbs = [];
    for (const [x, y, z, sc] of (LITE ? P.slice(0, 4) : P)) { const o = new THREE.Sprite(om); o.position.set(x, y, z); o.scale.setScalar(sc); o.renderOrder = 5; scene.add(o); out.orbs.push(o); }
  }
  return out;
}

// ==== 噺に重ねる Qualia の層（演目ごと。噺のじゃまをしない・模式であることを札に書く） ========
// level：0〜1（まくらは 0、本題で薄く、その層に触れる台詞で少し上がる）
export function buildQualia(ctx, H, slug) {
  const { THREE, scene, rnd } = ctx, KQ = ctx.photo ? ({ hachi: 1.9, kumo: 1.5, keyaki: 1.7, ga: 1.5, shashin: 1.5 }[slug] || 1) : 1, UP = ctx.photo ? 0.014 : 0;
  const Z = H.fusumaZ + (ctx.photo ? 0.03 : 0.02), FW = H.fusumaW, FH = H.fusumaH;
  const grp = new THREE.Group(); scene.add(grp);
  const add = (THREE_obj) => { grp.add(THREE_obj); return THREE_obj; };
  const uni = { uT: { value: 0 }, uL: { value: 0 } };
  const addBlend = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  let update = () => {};
  const fusumaPlane = frag => { const m = new THREE.ShaderMaterial({ uniforms: uni, ...addBlend,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`, fragmentShader: frag });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), m); p.position.set(0, FH / 2, Z); return add(p); };
  // 九席の層。どれも「実際に起きていること」を、襖に映る淡い光・舞うほこり・煙のように、形のそろわない姿で見せる（同じ図形を敷きつめない）
  // 席と画面の向きで、碧にも、めくりにも隠れない襖の空いた所へ寄せる（横・縦の中心と、大きさ）。もとの置き場＝中の席の左上
  const AN = Object.assign({ pnaka: [-0.80, 0.34, 1], psajiki: [0.05, 0.34, 0.95], pmae: [1.50, 0.36, 0.56], snaka: [0.86, 0.47, 0.60], smae: [-0.66, 0.36, 0.47], ssajiki: [0.48, 0.38, 0.80] }, {
    keyaki: { psajiki: [0.05, 0.34, 1], pmae: [1.56, 0.094, 0.80], snaka: [0.83, 0.569, 0.62], smae: [-0.61, 0.054, 0.62], ssajiki: [0.48, 0.094, 0.80] },
    inu: { snaka: [0.87, 0.58, 0.50] }, hae: { snaka: [0.92, 0.55, 0.55] },
    ga: { psajiki: [0.55, 0.34, 1], pmae: [1.385, 0.36, -0.45, 0.56], snaka: [0.67, 0.45, -0.50, 0.60], smae: [-0.55, 0.36, 0.40, 0.50], ssajiki: [0.675, 0.38, 0.75] },
    hoshi: { psajiki: [0.05, 0.34, 1], pmae: [1.41, 0.40, 0.70], snaka: [0.64, 0.468, 0.80], smae: [-0.76, 0.40, 0.70], ssajiki: [0.50, 0.42, 0.90] } }[slug]);
  uni.uR = { value: 0 }; uni.uF = { value: 1 }; uni.uAn = { value: new THREE.Vector4(-0.80, 0.34, 1, 1) }; const anc = new THREE.Group(); grp.add(anc); let SK = '', NX = 'pnaka', F = 1, TT = 0;
  const yose = k => { const [x, y, sx, sy = Math.abs(sx)] = AN[SK = k] || AN.pnaka; uni.uAn.value.set(x, y, sx, sy); anc.scale.set(sx, sy, sy); anc.position.set(x + 0.80 * sx, FH / 2 + y - sy * (FH / 2 + 0.34), Z * (1 - sy)); };
  grp.userData.put = (seat, tate) => { NX = (tate ? 's' : 'p') + (seat || 'naka'); };
  const koshi = (t, L) => { const d = Math.min(0.1, Math.max(0, t - TT)); TT = t; if (NX !== SK) { F -= d * 6; if (!SK || d === 0 || F <= 0 || L < 0.02) { F = SK && d ? 0 : 1; yose(NX); } } else F = Math.min(1, F + d * 2.5); uni.uF.value = F * F * (3 - 2 * F); uni.uR.value = L; };   // 席を替えると、いちど消えて、新しい場所に浮かぶ
  update = koshi;
  const HEAD = `uniform float uT, uL, uR, uF; uniform vec4 uAn; varying vec2 vUv; vec2 P0(){ return ((vUv - 0.5) * vec2(${FW.toFixed(3)}, ${FH.toFixed(3)}) - uAn.xy) / uAn.zw + vec2(-0.80, 0.34); }
      float h1(float n){ return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fb(vec2 p){ return 0.55 * ns(p) + 0.30 * ns(p * 2.1 + 7.0) + 0.15 * ns(p * 4.3 + 19.0); }`;
  if (slug === 'hachi') {
    // 蜂の目：はじめは、ただの黄色い花。噺が紫外に触れると、花びらの先は紫外をはね返して明るく、蜜のある中ほどは吸って暗い、という看板が浮かぶ（紫外を紫に置きかえた）。細かい形は、やわらかくぼける
    fusumaPlane(`${HEAD}
      vec2 hana(vec2 p, float sd, float bl){ float R = length(p); if (R > 1.35) return vec2(0.0); p += (vec2(ns(p * 2.2 + sd), ns(p * 2.2 + sd + 9.0)) - 0.5) * 0.15; float al = 0.0, tw = sd + 0.03 * sin(uT * 0.45 + sd);
        for (int i = 0; i < 5; i++) { float m = float(i), th = (m + (h1(m + sd) - 0.5) * 0.36) * 1.25664 + tw, L = 0.90 + 0.26 * h1(m * 3.0 + sd), w = 0.60 + 0.17 * h1(m * 5.0 + sd); vec2 q = vec2(cos(th) * p.x + sin(th) * p.y, cos(th) * p.y - sin(th) * p.x); float s = q.x / L; if (s < -0.1 || s > 1.4) continue;
          q.y += 0.12 * (h1(m * 7.0 + sd) - 0.5) * s * s; float c = clamp(s, 0.0, 1.0), W = w * pow(c, 0.70) * sqrt(max(0.0, 1.0 - pow(c, 4.4))) * 1.06, d = abs(q.y) - W, e = smoothstep(bl, -bl, d) * smoothstep(0.0, 0.14, s) * smoothstep(1.0 + bl, 1.0 - bl, s);
          float b = (0.74 + 0.30 * h1(m + sd + 4.0)) * (1.0 - 0.30 * q.y * q.y / (w * w)) * (0.62 + 0.70 * ns(vec2(q.y / max(W, 0.06) * 4.2 + m * 9.0, s * 1.4))) * mix(0.72, 1.06, c); al = mix(al * (1.0 - 0.42 * smoothstep(bl + 0.13, -0.02, d) * smoothstep(0.0, 0.2, s)), b, e); }
        float g = smoothstep(0.70, 0.26, R + 0.34 * (ns(vec2(atan(p.y, p.x) * 5.0 + sd, R * 1.3)) - 0.5) + 0.10 * (ns(vec2(atan(p.y, p.x) * 13.0, sd)) - 0.5)); return vec2(al, g); }
      void main(){ vec2 p = P0(); float uv = smoothstep(0.42, 0.74, uR); vec3 c = vec3(0.0);
        vec2 a = hana((p - vec2(-0.76, 0.33)) / 0.52, 1.35, 0.075), b = hana((p - vec2(0.80, 0.66)) / 0.25, 4.10, 0.20);
        vec3 V = mix(vec3(0.50, 0.40, 1.0), vec3(0.78, 0.56, 1.0), smoothstep(0.1, 0.6, length(p - vec2(-0.76, 0.33)))); c += mix(vec3(1.0, 0.80, 0.34) * a.x * 0.50, V * a.x * (1.0 - 0.95 * a.y), uv); c += 0.55 * mix(vec3(1.0, 0.80, 0.34) * b.x * 0.50, vec3(0.64, 0.50, 1.0) * b.x * (1.0 - 0.90 * b.y), uv);
        gl_FragColor = vec4(c * smoothstep(0.0, 0.8, uR) * 0.40 * (0.80 + 0.40 * fb(p * vec2(9.0, 6.0))) * uF, 1.0); }`);
  } else if (slug === 'kumo') {
    // 蜘蛛の留守番：軒先の丸い網。糸の張り方も間も一本ずつちがい、ところどころ切れている。どこかに虫がかかると、その糸の揺れが、まん中へ届く
    fusumaPlane(`${HEAD}
      const float N = 25.0; float jt(float i){ return 0.62 * (h1(mod(i, N) + 11.0) - 0.5); } float of(float i){ return floor(i / N) + mod(i, N) / N + 0.8 * h1(mod(i, N) + 41.0); }
      void main(){ vec2 p = P0(), q = p - vec2(-0.80, 0.36); float px = 0.5 * (fwidth(p.x) + fwidth(p.y)), n = floor(uT / 4.6), ta = fract(uT / 4.6) * 4.6, an = h1(n + 3.0) * 6.28318, r0 = 0.24 + 0.22 * h1(n + 5.0);
        vec2 dv = vec2(cos(an), sin(an)); float al = dot(q, dv), ac = dot(q, vec2(-dv.y, dv.x)), yu = exp(-ac * ac / 0.0036) * smoothstep(-0.02, 0.06, al) * smoothstep(r0 + 0.10, r0, al) * exp(-ta * 1.5); q += vec2(-dv.y, dv.x) * yu * 0.007 * sin(uT * 31.0);
        q += (vec2(ns(p * 4.0), ns(p * 4.0 + 5.0)) - 0.5) * 0.022; float r = length(q), a = atan(q.y, q.x) + 3.14159, k = a / 6.28318 * N, b = floor(k); if (k < b + jt(b)) b -= 1.0; else if (k > b + 1.0 + jt(b + 1.0)) b += 1.0;
        float ka = b + jt(b), kb = b + 1.0 + jt(b + 1.0), h = (kb - ka) / N * 6.28318, u = clamp((k - ka) / (kb - ka), 0.0, 1.0), Rm = 0.40 + 0.20 * ns(vec2(cos(a), sin(a)) * 1.4 + 3.0), Rf = mix(h1(mod(b, N) + 61.0), h1(mod(b + 1.0, N) + 61.0), u) * 0.13 + Rm + 0.05;
        float re = r * cos((u - 0.5) * h) / cos(0.5 * h) + 0.05 * r * u * (1.0 - u), near = u < 0.5 ? b : b + 1.0, ank = step(0.72, h1(mod(near, N) + 71.0)), dr = r * min(sin(u * h), sin((1.0 - u) * h)), o = 0.0;
        #define LN(d, w) (smoothstep(px * 1.35 + w, w * 0.4, d) * clamp((w * 2.0 + 0.0007) / px, 0.30, 1.0))
        o = LN(dr, 0.0007) * smoothstep(Rf + 0.004, Rf - 0.004, r); o = max(o, LN(dr, 0.0007) * ank * smoothstep(1.15, 0.9, r)); o = max(o, LN(abs(re - Rf), 0.0008) * step(0.10, h1(mod(b, N) + 81.0)));
        float f = re / mix(0.021, 0.030, smoothstep(0.1, 0.5, re)) - mix(of(b), of(b + 1.0), u), j = floor(f), dc = abs(fract(f) - 0.5) * 0.026, nai = step(0.06 + 0.30 * smoothstep(0.55, 1.0, re / Rm), h2(vec2(mod(b, N), j)));
        o = max(o, 0.85 * LN(dc, 0.0005) * nai * smoothstep(0.075, 0.095, re) * step(re, Rm)); o = max(o, 0.8 * LN(abs(fract(re / 0.0085 - u * 0.5) - 0.5) * 0.0085, 0.0004) * step(re, 0.036));
        float hi = 0.30 + 1.25 * pow(ns(p * vec2(9.0, 7.0) + vec2(uT * 0.05, 3.0)), 2.4), ry = r0 * (1.0 - smoothstep(0.0, 0.9, ta)), nm = exp(-ac * ac / 0.0016) * exp(-pow((al - ry) / 0.055, 2.0)) * smoothstep(1.5, 0.7, ta) + 0.5 * exp(-r * r / 0.004) * smoothstep(0.7, 1.0, ta) * exp(-(ta - 0.9) * 1.4);
        gl_FragColor = vec4((vec3(0.92, 0.89, 0.82) * hi + vec3(1.0, 0.86, 0.60) * nm * 3.0) * o * uR * mix(0.78, 0.50, smoothstep(0.55, 0.95, uAn.w)) * uF, 1.0); }`);
  } else if (slug === 'keyaki') {
    // 欅の目方：空気の粒（二酸化炭素の模式）が葉へ吸い寄せられ、枝から幹へ、木が少しずつ満ちる。欅らしく、低い所から箒のように分かれる
    const CW = 1000, CH = 900, c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter'; let n = 0; const tip = [];
    const br = (x, y, a, l, w, d) => { n++; const a2 = a + (rnd(n + 1201) - 0.5) * 0.36, x2 = x + Math.cos(a2) * l, y2 = y - Math.sin(a2) * l, mx = (x + x2) / 2 + (rnd(n + 1301) - 0.5) * l * 0.20, my = (y + y2) / 2, sen = (o, ww, k) => { g.strokeStyle = `rgba(255,0,0,${k})`; g.lineWidth = ww; g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(mx + o, my, x2 + o * 0.6, y2); g.stroke(); };
      if (w > 3) { sen(0, w, 0.34); sen(w * 0.16, w * 0.50, 0.26); sen(w * 0.24, w * 0.20, 0.24); } else sen(0, Math.max(0.8, w), 0.66 - d * 0.045);
      if (d >= 6) tip.push([x2, y2]); if (d > 9 || l < 7) return; const m = d < 1 ? 4 : rnd(n + 1401) > 0.76 ? 3 : 2; for (let i = 0; i < m; i++) br(x2, y2, a2 + ((i + 0.5) / m - 0.5) * (d < 1 ? 1.05 : 0.86) + (rnd(n * 3 + i + 1501) - 0.5) * 0.34 + (Math.PI / 2 - a2) * 0.06, l * (0.64 + 0.24 * rnd(n * 5 + i + 1601)), w * (m > 2 ? 0.52 : 0.62), d + 1); };
    br(CW / 2, CH + 8, Math.PI / 2 + 0.04, 232, 27, 0); for (let i = 0; i < tip.length; i++) for (let j = 0; j < 3; j++) { const q = i * 7 + j; g.fillStyle = `rgba(0,255,0,${(0.07 + 0.13 * rnd(q + 2151)).toFixed(3)})`; g.beginPath(); g.ellipse(tip[i][0] + (rnd(q + 1701) - 0.5) * 30, tip[i][1] + (rnd(q + 1801) - 0.5) * 26, 1.6 + 2.4 * rnd(q + 1901), 1.0 + 1.3 * rnd(q + 2001), rnd(q + 2101) * 3, 0, 6.3); g.fill(); }
    const t = new THREE.CanvasTexture(c), X0 = -0.88, PW = 1.90, PH = 1.71, m = new THREE.ShaderMaterial({ uniforms: { ...uni, uMap: { value: t } }, ...addBlend,
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D uMap; varying vec3 vW; ${HEAD} void main(){ if (abs(vW.x) > ${(FW / 2 - 0.02).toFixed(3)} || vW.y > ${(FH - 0.01).toFixed(3)}) discard; vec2 v = vUv; float up = v.y * v.y; v += up * 0.006 * vec2(sin(uT * 0.7 + v.y * 5.0) + (ns(v * 9.0 + uT * 0.35) - 0.5) * 1.6, (ns(v * 9.0 - uT * 0.3 + 4.0) - 0.5) * 1.2); vec4 m = texture2D(uMap, v);
        float mi = smoothstep(0.0, 0.35, uR * 1.25 - (1.0 - vUv.y) * 0.75 + 0.05 * sin(uT * 0.5)), ha = m.g * (0.45 + 1.0 * ns(vUv * 26.0 + uT * 0.12)) * (0.6 + 0.8 * smoothstep(0.9, 0.2, length(vUv - vec2(0.35, 0.8)))); float cx = abs(vUv.x - 0.5) * 2.0, fu = smoothstep(0.0, 0.13, 0.985 - 0.30 * cx * cx * cx - vUv.y + 0.13 * (fb(vUv * vec2(9.0, 7.0)) - 0.5)) * smoothstep(0.0, 0.16, vUv.y), hd = 0.55 + 0.75 * ns(vUv * vec2(120.0, 13.0));
        gl_FragColor = vec4((vec3(1.0, 0.72, 0.40) * m.r * hd * (0.10 + 0.27 * mi) + vec3(0.50, 0.80, 0.24) * ha * 0.46) * uR * uF * fu * smoothstep(0.0, 0.10, vUv.x + 0.03 * (ns(vUv * 14.0) - 0.5)) * smoothstep(1.0, 0.88, vUv.x + 0.04 * (ns(vUv * 14.0 + 5.0) - 0.5)), 1.0); }` });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), m); pl.position.set(X0, FH - PH / 2 + 0.02, Z); anc.add(pl);
    const K = 190, pos = new Float32Array(K * 3), sd = new Float32Array(K * 3); for (let i = 0; i < K; i++) { const q = tip[Math.floor(rnd(i + 701) * tip.length)]; pos.set([X0 + (q[0] / CW - 0.5) * PW, FH + 0.02 - q[1] / CH * PH, Z + 0.01], i * 3); sd.set([rnd(i + 703), rnd(i + 705), rnd(i + 707)], i * 3); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('sd', new THREE.BufferAttribute(sd, 3));
    const pm = new THREE.ShaderMaterial({ uniforms: uni, ...addBlend, vertexShader: `attribute vec3 sd; uniform float uT, uR, uF; varying float vA; void main(){ float k = fract(uT * (0.05 + 0.03 * sd.y) + sd.x), e = 1.0 - (1.0 - k) * (1.0 - k); vec3 fr = position + vec3((sd.y - 0.5) * 2.2, (sd.z - 0.35) * 0.9, 0.25 + sd.x * 0.6), p = mix(fr, position, e); p.x += 0.05 * sin(uT * 0.6 + sd.z * 40.0) * (1.0 - k); p.y += 0.04 * sin(uT * 0.8 + sd.y * 40.0) * (1.0 - k);
        vA = uR * uF * smoothstep(0.0, 0.25, k) * smoothstep(1.0, 0.86, k) * (0.35 + 0.65 * sd.y); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (0.006 + 0.008 * sd.z) * projectionMatrix[1][1] * ${(innerHeight * Math.min(2, devicePixelRatio || 1) / 2).toFixed(1)} / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.86, 0.95, 0.80) * smoothstep(0.5, 0.0, r) * vA * 0.55, 1.0); }` });
    const ps = new THREE.Points(pg, pm); ps.frustumCulled = false; anc.add(ps);
  } else if (slug === 'mimizu') {
    // みみずの耳：床を伝わる震え。輪を描かずに、震えの通る所だけ、毛氈や床板のほこりが小さく跳ねる（とん、と、とん）
    const K = 2600, KY = 0.45, pos = new Float32Array(K * 3), sd = new Float32Array(K * 3); let n = 0;
    for (let i = 0; n < K && i < K * 6; i++) { const r1 = rnd(i + 2201), r2 = rnd(i * 3 + 2203), w = rnd(i + 2205); let x, y, z; if (w < 0.55) { x = (r1 - 0.5) * 1.9; z = -0.78 + r2 * 1.5; y = KY + 0.016; if (Math.abs(x) < 0.40 && Math.abs(z) < 0.40) continue; } else if (w < 0.80) { x = (r1 - 0.5) * 6.4; z = -1.0 + r2 * 2.5; y = 0.012; if (Math.abs(x) < 1.03 && z < 0.80) continue; } else { x = (r1 - 0.5) * 9; z = 1.65 + r2 * 5.4; y = H.HALL_Y + 0.012; }
      pos.set([x, y, z], n * 3); sd.set([rnd(i + 2207), rnd(i + 2209), rnd(i + 2211)], n * 3); n++; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('sd', new THREE.BufferAttribute(sd, 3)); pg.setDrawRange(0, n);
    const pm = new THREE.ShaderMaterial({ uniforms: uni, ...addBlend, vertexShader: `attribute vec3 sd; uniform float uT, uR; varying float vA; void main(){ float r = length(position.xz) * (0.86 + 0.28 * sd.x), P = 1.9, ta = mod(uT - r / 3.4, P), tb = ta > 0.52 ? ta - 0.52 : 9.0, D = 0.34 + 0.20 * sd.y, A = (0.030 + 0.075 * sd.z * sd.z) / (1.0 + 0.30 * r);
        float ka = clamp(ta / D, 0.0, 1.0), kb = clamp(tb / D, 0.0, 1.0), ha = 4.0 * ka * (1.0 - ka), hb = 4.0 * kb * (1.0 - kb) * 0.62, h = max(ha, hb); vec3 p = position + vec3((sd.x - 0.5) * 0.05 * h, A * h, (sd.y - 0.5) * 0.05 * h);
        vA = uR * (0.03 + smoothstep(0.0, 0.5, h)) * (0.15 + 0.85 * sd.z * sd.z); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = max(${(1.4 * Math.min(2, devicePixelRatio || 1)).toFixed(2)}, (0.0040 + 0.0062 * sd.y * sd.y) * projectionMatrix[1][1] * ${(innerHeight * Math.min(2, devicePixelRatio || 1) / 2).toFixed(1)} / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.76, 0.48) * smoothstep(0.5, 0.05, r) * vA * 1.05, 1.0); }` });
    const ps = new THREE.Points(pg, pm); ps.frustumCulled = false; add(ps);
  } else if (slug === 'inu') {
    // 犬の道しるべ：道に残る匂いの足跡。夜道を先へ歩いて、途中で二手に分かれる。先へ行くほど新しく、濃い。だれの匂いかは、色のちがいに置きかえた
    fusumaPlane(`${HEAD}
      vec2 ku(vec2 p, vec2 c, float an, float z, float bl, float sd){ vec2 d = p - c; if (dot(d, d) > z * z * 1.7) return vec2(0.0); float ca = cos(an), sa = sin(an); d = vec2(ca * d.x + sa * d.y, ca * d.y - sa * d.x) / z; d += (vec2(ns(p * 21.0 + sd), ns(p * 21.0 + sd + 5.0)) - 0.5) * 0.15; d.x += 0.10 * d.y * d.y;
        float s = length((d - vec2(0.0, 0.17)) / vec2(0.19, 0.31)), k = length((d - vec2(0.0, -0.36)) / vec2(0.145, 0.15)); return vec2(max(smoothstep(1.0 + bl, 1.0 - bl, s) * (0.74 + 0.5 * ns(p * 34.0 + sd)), 0.9 * smoothstep(1.0 + bl, 1.0 - bl, k)), exp(-dot(d, d) * 2.4)); }
      void main(){ vec2 p = P0(); vec3 o = vec3(0.0); vec3 A = vec3(1.0, 0.70, 0.34), B = vec3(0.62, 0.78, 0.92); float ke = 0.55 + 0.9 * fb(p * 5.0 - vec2(0.0, uT * 0.10));
        for (int i = 0; i < 17; i++) { float m = float(i), e = m < 6.0 ? 0.0 : mod(m, 2.0) < 1.0 ? 1.0 : -1.0, t = m < 6.0 ? m / 6.0 : 1.0 + floor((m - 6.0) / 2.0) / 6.0, y = 1.0 - exp(-0.95 * t), z = mix(0.215, 0.050, y / 0.86);
          float j = m < 6.0 ? m : floor((m - 6.0) / 2.0), sx = mod(j, 2.0) < 1.0 ? -1.0 : 1.0, b = max(0.0, t - 0.92); vec2 c = vec2(-0.93 + 0.16 * y + e * (0.62 * b + 0.10 * b * b), -0.62 + 1.86 * y) + vec2(sx * z * 0.42, 0.0) + (vec2(h1(m + 2.0), h1(m + 5.0)) - 0.5) * z * 0.34;
          vec2 k = ku(p, c, -e * 0.55 * smoothstep(0.0, 0.3, b) - 0.08 + (h1(m + 8.0) - 0.5) * 0.28, z, mix(0.62, 0.20, t * 0.5), m); float ko = (0.20 + 0.80 * smoothstep(0.0, 1.75, t)) * (0.75 + 0.5 * h1(m + 12.0)); vec3 cl = e > 0.0 ? A : e < 0.0 ? B : mix(A, B, 0.25 + 0.5 * h1(m + 3.0)); o += cl * ko * (k.x * 0.85 + k.y * 0.20 * ke); }
        gl_FragColor = vec4(o * uR * 0.62 * uF, 1.0); }`);
  } else if (slug === 'ga') {
    // 蛾の恋文：匂いは、煙のように細い筋になって、切れ切れに風へのる
    fusumaPlane(`${HEAD}
      void main(){ vec2 p = P0(); float s = (-0.30 - p.x) / 1.55; if (s < 0.0 || s > 1.06) discard; float yc = 0.20 + 0.34 * s + 0.13 * s * sin(5.2 * s - uT * 0.42) + 0.05 * s * sin(12.0 * s - uT * 0.75 + 1.0), wd = 0.018 + 0.22 * pow(s, 0.85), v = (p.y - yc) / wd;
        if (abs(v) > 2.6) discard; vec2 q = vec2(s * 5.5 - uT * 0.36, v * 0.85); q += (vec2(fb(q * 1.1 + 3.0), fb(q * 1.1 + 11.0)) - 0.5) * vec2(1.5, 1.15) * smoothstep(0.02, 0.45, s); float a = 1.0 - abs(2.0 * fb(q * vec2(0.75, 1.9)) - 1.0), b = 1.0 - abs(2.0 * fb(q * vec2(1.2, 3.1) + 23.0) - 1.0), f = pow(a, 11.0) + 0.55 * pow(b, 14.0) + 0.10 * fb(q * 1.6);
        float en = exp(-v * v * 1.05) * smoothstep(0.0, 0.05, s) * smoothstep(1.06, 0.55, s), ki = smoothstep(0.24, 0.62, ns(vec2(s * 4.2 - uT * 0.30, 3.0)) + 0.35 * (1.0 - s)); gl_FragColor = vec4(vec3(0.90, 0.80, 0.98) * f * en * mix(0.35, 1.0, ki) * (0.55 + 0.75 * (1.0 - s)) * uR * 0.62 * uF, 1.0); }`);
  } else if (slug === 'hoshi') {
    // 遅れて届く星：冬の南の空。明るい星は、実際の位置と明るさ。近い星の光から先に灯り、遠い星ほどあとに届く（赤経・赤緯・等級・距離〔光年〕）
    const HS = [[6.7525, -16.72, -1.46, 8.6, 1], [7.655, 5.22, 0.34, 11.5, 2], [4.5987, 16.51, 0.86, 65, 4], [5.4382, 28.61, 1.65, 134, 1], [5.4189, 6.35, 1.64, 250, 0], [5.9195, 7.41, 0.5, 550, 5], [5.2423, -8.20, 0.13, 860, 0], [5.7959, -9.67, 2.09, 650, 0], [5.6793, -1.94, 1.77, 1260, 0], [5.6036, -1.20, 1.69, 1500, 0], [5.5334, -0.30, 2.23, 1200, 0], [6.9771, -28.97, 1.50, 430, 0], [7.1399, -26.39, 1.84, 1600, 2], [6.3783, -17.96, 1.98, 490, 0], [7.4016, -29.30, 2.45, 2000, 0], [6.6285, 16.40, 1.93, 109, 1], [5.5455, -17.82, 2.58, 2200, 2], [5.4708, -20.76, 2.84, 160, 3], [5.5856, 9.93, 3.33, 1100, 0]];
    const COL = [[0.72, 0.82, 1.0], [0.84, 0.90, 1.0], [1.0, 0.98, 0.92], [1.0, 0.92, 0.74], [1.0, 0.78, 0.52], [1.0, 0.68, 0.42]], K = 620, k = 0.0262; let pos = [], sd = [], col = [];
    for (const s of HS) { if (0.40 + s[1] * k > FH / 2 - 0.03) continue; pos.push(-0.60 - (s[0] - 5.6) * 15 * Math.cos((s[1] - 4) * Math.PI / 180) * k, FH / 2 + 0.40 + s[1] * k, Z); sd.push(Math.pow(2.512, -(s[2] + 1.46) * 0.62), Math.log10(s[3]) / 3.4, rnd(pos.length)); col.push(...COL[s[4]]); }
    const ten = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('sd', new THREE.Float32BufferAttribute(sd, 3)); g.setAttribute('cl', new THREE.Float32BufferAttribute(col, 3)); return g; }, G1 = ten(); pos = []; sd = []; col = [];
    for (let i = 0; i < K; i++) { const u = rnd(i + 2601), v = rnd(i + 2603), b = i < K * 0.42; const x = (u - 0.5) * FW, y = b ? FH * 0.5 + 0.55 * x + (rnd(i + 2605) + rnd(i + 2607) - 1) * 0.62 : 0.30 + v * (FH - 0.30); if (y < 0.62 + 0.45 * rnd(i + 2617) || y > FH - 0.01) continue; pos.push(x, y, Z); sd.push(0.004 + 0.060 * Math.pow(rnd(i + 2609), 5), 0.45 + 0.55 * rnd(i + 2611), rnd(i + 2613)); col.push(...COL[Math.floor(rnd(i + 2615) * 5)]); }
    const pm = new THREE.ShaderMaterial({ uniforms: uni, ...addBlend, vertexShader: `attribute vec3 sd, cl; uniform float uT, uR, uF; varying vec4 vC; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); float on = smoothstep(sd.y * 0.62, sd.y * 0.62 + 0.10, uR), m = sd.x; vC = vec4(cl * on * (abs(w.x) < ${(FW / 2 - 0.03).toFixed(3)} ? 1.0 : 0.0) * uF * (0.86 + 0.14 * sin(uT * (1.6 + 2.4 * sd.z) + sd.z * 40.0)) * (0.10 + 1.15 * pow(m, 0.45)), smoothstep(0.05, 0.22, m)); vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(${(1.5 * Math.min(2, devicePixelRatio || 1)).toFixed(2)}, (0.0035 + 0.092 * pow(m, 0.60)) * projectionMatrix[1][1] * ${(innerHeight * Math.min(2, devicePixelRatio || 1) / 2).toFixed(1)} / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float c = mix(smoothstep(1.0, 0.1, r), exp(-r * r * 30.0) * 2.4 + 0.16 * exp(-r * r * 5.0), vC.w); gl_FragColor = vec4(vC.rgb * c * smoothstep(1.0, 0.8, r) * 0.85, 1.0); }` });
    for (const [g, o] of [[G1, anc], [ten(), grp]]) { const ps = new THREE.Points(g, pm); ps.frustumCulled = false; o.add(ps); }
  } else if (slug === 'shashin') {
    // 写真の留守：露光の長い、古い写真。通りを行き来する人は流れて消えていき、じっとしていた二人だけが残る
    fusumaPlane(`${HEAD}
      float el(vec2 d, vec2 c, vec2 r, float b){ return smoothstep(1.0 + b, 1.0 - b, length((d - c) / r)); }
      float hito(vec2 p, vec2 c, float h, float b){ vec2 d = (p - c) / h; if (abs(d.x) > 0.6 || d.y < -0.15 || d.y > 1.2) return 0.0; float w = mix(0.120, 0.165, smoothstep(0.75, 0.05, d.y)); float m = el(d, vec2(0.0, 0.915), vec2(0.062, 0.078), b * 1.4); m = max(m, el(d, vec2(0.0, 0.66), vec2(0.155, 0.20), b)); return max(m, smoothstep(b * 0.12, -b * 0.12, abs(d.x) - w) * smoothstep(-0.03, 0.05, d.y) * smoothstep(0.80, 0.62, d.y)); }
      void main(){ vec2 p = P0(); p += (vec2(ns(p * 3.0), ns(p * 3.0 + 9.0)) - 0.5) * 0.02; vec2 e = (p - vec2(-0.80, 0.34)) / vec2(0.66, 0.54); float r = length(e) + 0.10 * (fb(p * 3.2) - 0.5), v = smoothstep(1.02, 0.42, r); if (v <= 0.0) discard; float th = smoothstep(0.34, 0.78, uR), y = p.y;
        // 通り：遠くの一点へ、道の両ふちと、両側の家並みの軒が集まる
        float dx = p.x + 0.80, d = max(abs(dx), 0.012), s = dx < 0.0 ? -1.0 : 1.0, g = (y - 0.075) / d, c = log(d) * 3.1 + s * 3.0, k = floor(c), ya = 0.86 + 0.30 * h1(k * 3.1 + s * 7.0) + 0.05 * (ns(vec2(c * 3.0, s + 3.0)) - 0.5);
        float ie = smoothstep(ya + 0.05, ya - 0.05, g) * smoothstep(-0.40, -0.30, g) * smoothstep(0.012, 0.05, abs(dx)), ma = smoothstep(0.48, 0.80, ns(vec2(c * 9.0 + k * 3.0, g * 7.5 + k))) * smoothstep(0.05, 0.18, g) * smoothstep(ya - 0.05, ya - 0.16, g);
        float ka = mix(0.42, 0.58, h1(k * 5.3 + s)) * (0.86 + 0.28 * fb(vec2(c * 5.0, g * 3.0))) * (1.0 - 0.24 * ma) * (1.0 - 0.35 * smoothstep(0.12, -0.10, g) * smoothstep(-0.42, -0.20, g)) * mix(0.80, 1.05, smoothstep(0.02, 0.45, d));
        float mc = mix(0.62, 0.80, smoothstep(0.0, -0.30, y)) * (0.90 + 0.20 * fb(p * vec2(7.0, 22.0))), mi = mix(mix(mc, mix(0.76, 0.94, smoothstep(0.1, 0.6, y)), smoothstep(0.06, 0.09, y)), ka, ie), ki = smoothstep(0.42, 0.62, fb(p * vec2(15.0, 13.0))) * smoothstep(0.20, 0.10, abs(g - 0.20)) * smoothstep(0.05, 0.16, abs(dx)) * smoothstep(0.62, 0.40, abs(dx));
        mi *= (1.0 - 0.30 * ki) * (0.90 + 0.20 * fb(p * vec2(6.0, 5.0) + 3.0)); mi *= 1.0 - 0.18 * smoothstep(0.66, 0.86, ns(p * vec2(3.0, 90.0) + 7.0)) * ns(p * 5.0);
        float no = max(hito(p, vec2(-0.955, -0.085), 0.215, 0.22), max(el(p, vec2(-0.888, -0.030), vec2(0.040, 0.052), 0.30), el(p, vec2(-0.908, 0.036), vec2(0.0155, 0.0190), 0.40))); float na = 0.0;
        for (int i = 0; i < 6; i++) { float m = float(i), sp = h1(m + 2.0) - 0.5, x = -0.80 + 1.1 * (fract(uT * (0.03 + 0.05 * abs(sp)) * sign(sp) + h1(m + 5.0)) - 0.5); vec2 q = (p - vec2(x, -0.13 + 0.13 * h1(m + 7.0))) * vec2(mix(0.85, 0.13, th), 1.0); na += hito(q, vec2(0.0), 0.16 + 0.11 * h1(m + 9.0), mix(0.35, 0.9, th)) * (0.5 + 0.4 * h1(m + 11.0)); }
        mi *= (1.0 - 0.88 * no) * (1.0 - min(0.75, na) * mix(0.75, 0.08, th)); gl_FragColor = vec4(mix(vec3(0.92, 0.70, 0.44), vec3(0.84, 0.76, 0.64), th) * mi * v * uR * 0.21 * uF, 1.0); }`);
    update = (t, L) => { koshi(t, L); if (H.audMat) { const o = 1 - 0.8 * L; if (Math.abs(H.audMat.opacity - o) > 0.003) { H.audMat.opacity = o; H.audMat.depthWrite = o > 0.9; } } };
  } else if (slug === 'hae') {
    // 蠅と亀の一日：同じ葉が、同じ速さで落ちる。こまを細かく刻む目には一枚の葉、粗く刻む目には流れた筋（刻みの比は、およそ十六対一）
    fusumaPlane(`${HEAD}
      vec2 mt(float t){ return vec2(0.15 * sin(t * 2.3) + 0.05 * sin(t * 4.1 + 1.0), 0.88 - 0.235 * t - 0.035 * sin(t * 4.6)); }
      float ha(vec2 p, float t){ vec2 d = p - mt(t); float a = 0.75 * cos(t * 2.3) + 0.5, ca = cos(a), sa = sin(a); d = vec2(ca * d.x + sa * d.y, ca * d.y - sa * d.x) / vec2(0.086, 0.036 * (0.50 + 0.50 * abs(cos(t * 1.9)))); float u = clamp(d.x, -1.0, 1.0), w = pow(max(0.0, 1.0 - u * u), 0.72) * (1.0 - 0.22 * u); return smoothstep(0.10, -0.10, abs(d.y) - w) * step(abs(d.x), 1.0) * (0.75 + 0.35 * smoothstep(0.02, 0.16, abs(d.y))); }
      void main(){ vec2 p = P0(); float t = mod(uT * 0.80, 5.2), f = smoothstep(0.0, 0.3, t) * smoothstep(5.2, 4.6, t), a = 0.0, b = 0.0; vec2 q = p - vec2(-1.18, 0.0), s = p - vec2(-0.62, 0.0);
        if (abs(q.x) < 0.42) for (int i = 0; i < 3; i++) a += ha(q, t - float(i) * 0.009) / 3.0; if (abs(s.x) < 0.42) for (int i = 0; i < 14; i++) b += ha(s, t - (float(i) + h2(p * 300.0) * 0.9) * 0.0312) / 14.0;
        gl_FragColor = vec4((vec3(1.0, 0.66, 0.20) * a + vec3(1.0, 0.70, 0.28) * b * 1.9) * f * uR * 0.52 * uF, 1.0); }`);
  }
  return {
    group: grp,
    set(t, L) { uni.uT.value = t; uni.uL.value = L * KQ; grp.visible = L > 0.003; update(t, L); },
  };
}
// 終わりに、噺の生き物の影が、灯りに照らされた金襖をよぎる（影絵。線の絵はやめた）。影なので襖の上だけに出て、碧やめくりの後ろへまわる
export function buildKage({ THREE, scene }, H, slug) {
  const E = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }, S = (g, d, w) => { g.lineWidth = w; g.stroke(new Path2D(d)); }, F = (g, d) => g.fill(new Path2D(d));
  // [胴, 羽] の二枚。羽は光を少し通すので薄い
  const D = {
    hachi: { s: .62, wing: .50, body: g => { E(g, 50, 40, 6, 6); E(g, 50, 52, 7.4, 8.2); E(g, 50, 71, 8, 13.5); S(g, 'M47 35q-3-6-8-8M53 35q3-6 8-8M44 55l-9 6l-3 9M56 55l9 6l3 9M44 58l-7 12l0 9M56 58l7 12l0 9M45 49l-10-2l-6-6M55 49l10-2l6-6', 2.3); }, wings: g => { F(g, 'M44 48C32 34 14 32 9 40C8 50 30 56 44 52Z'); F(g, 'M56 48C68 34 86 32 91 40C92 50 70 56 56 52Z'); F(g, 'M44 54C32 54 22 60 21 67C28 71 40 65 45 58Z'); F(g, 'M56 54C68 54 78 60 79 67C72 71 60 65 55 58Z'); } },
    ga: { s: .68, wing: .84, body: g => { E(g, 50, 54, 4.6, 18); E(g, 50, 34, 4, 4); S(g, 'M48 31q-6-11-15-14M52 31q6-11 15-14', 2.6); }, wings: g => { F(g, 'M47 42C34 24 14 22 7 34C8 50 28 58 47 54Z'); F(g, 'M53 42C66 24 86 22 93 34C92 50 72 58 53 54Z'); F(g, 'M47 54C32 54 20 64 20 77C32 82 44 72 48 62Z'); F(g, 'M53 54C68 54 80 64 80 77C68 82 56 72 52 62Z'); } },
    hae: { s: .46, wing: .46, body: g => { E(g, 50, 55, 7.4, 14); E(g, 50, 37, 6.4, 5); S(g, 'M44 50l-10-4l-4-7M56 50l10-4l4-7M43 56l-11 3l-5 8M57 56l11 3l5 8M45 62l-7 10l-1 8M55 62l7 10l1 8', 2.3); }, wings: g => { F(g, 'M46 48C36 50 18 66 16 80C28 84 42 70 48 56Z'); F(g, 'M54 48C64 50 82 66 84 80C72 84 58 70 52 56Z'); } },
    kumo: { s: .60, wing: 0, body: g => { E(g, 50, 42, 7.6, 6.8); E(g, 50, 59, 10.6, 12.6); S(g, 'M44 40Q28 26 24 8M43 43Q22 32 10 26M43 46Q22 48 10 66M45 48Q32 60 27 84M56 40Q72 26 76 8M57 43Q78 32 90 26M57 46Q78 48 90 66M55 48Q68 60 73 84', 3); } },
    keyaki: { s: .38, wing: 0, body: g => { F(g, 'M50 82C30 70 26 48 34 30C38 20 46 14 51 8C56 16 66 24 69 38C73 56 66 72 50 82Z'); S(g, 'M50 80Q49 88 45 94', 2); } },
  }[slug];
  if (!D || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const N = 256, U = { uK: { value: 0 } }, grp = new THREE.Group(), body = new THREE.Group(); grp.visible = false; scene.add(grp); grp.add(body);
  const sheet = (draw, k, w = 1, h = 1) => {   // 影は、白黒の画（赤＝影の濃さ）。ふちは、画の外で描いた影のにじみを使ってやわらかく（どのブラウザでも同じ）
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.shadowColor = '#fff'; g.shadowBlur = 5.5; g.shadowOffsetX = N * 4; g.translate(-N * 4, 0); g.scale(N / 128, N / 128); g.translate(14, 14); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; draw(g);
    const t = new THREE.CanvasTexture(c), m = new THREE.ShaderMaterial({ uniforms: { uK: U.uK, uT: { value: t }, uW: { value: k } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D uT; uniform float uK, uW; varying vec2 vU; void main(){ gl_FragColor = vec4(mix(vec3(1.), vec3(.17, .11, .085), texture2D(uT, vU).r * uK * uW), 1.); }' });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(D.s * 1.28 * w, D.s * 1.28 * h), m); o.renderOrder = 4; return o; };
  const B = sheet(D.body, 1); body.add(B); const G = D.wings ? sheet(D.wings, D.wing) : null; if (G) body.add(G);
  const Z = H.fusumaZ + .034, TOP = H.fusumaH; let line = null; if (slug === 'kumo') { line = sheet(g => { g.fillRect(48.6, -20, 2.8, 140); }, .8, .5, 1); grp.add(line); }
  let t0 = -1; const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const P = {   // 秒 → [横, 縦, 向き, 羽のひらき]
    hachi: t => [1.05 - .44 * t, 1.40 + .13 * Math.sin(t * 1.9 + .6) + .035 * Math.sin(t * 5.1), 1.35 + .30 * Math.cos(t * 1.9 + .6), 1],
    hae: t => [.95 - .50 * t, 1.42 + .10 * Math.sin(t * 2.7) + .05 * Math.sin(t * 7.3), 1.45 + .35 * Math.cos(t * 2.7), 1],
    ga: t => [.75 - .34 * t + .10 * Math.sin(t * 2.3), 1.34 + .19 * Math.sin(t * 1.5) + .08 * Math.sin(t * 4.1), .75 + .45 * Math.sin(t * 1.5 + 1.2), .42 + .58 * Math.abs(Math.cos(t * 11))],
    kumo: t => [-.98 + .012 * Math.sin(t * 1.3), TOP - .12 - .52 * ss(0, 3.2, t) + .30 * ss(4.6, 7, t), Math.PI + .06 * Math.sin(t * 1.3), 1],
    keyaki: t => [-.92 + .24 * Math.sin(t * 1.55), TOP - .08 - .205 * t, 2.6 + .75 * Math.sin(t * 1.55 + .7), 1],
  }[slug], LEN = { hachi: 6.4, hae: 5.4, ga: 7, kumo: 7, keyaki: 6.6 }[slug];
  return { group: grp, start() { t0 = performance.now() / 1000; }, stop() { t0 = -1; grp.visible = false; },
    update(now) { if (t0 < 0) return; const t = now - t0; if (t > LEN) { this.stop(); return; } if (t < 0) return; const [x, y, r, w] = P(t), f = 1 + .05 * Math.sin(now * 7.1) * Math.sin(now * 3.3); grp.visible = true;
      U.uK.value = .86 * f * ss(0, .9, t) * ss(LEN, LEN - 1.1, t); body.position.set(x, y, Z); body.rotation.z = r; body.scale.setScalar(1 + .012 * Math.sin(now * 5.7)); if (G) G.scale.x = w;
      if (line) { const h = Math.max(.02, TOP - y - .06); line.position.set(x, y + .06 + h / 2, Z); line.scale.set(.5, h / (D.s * 1.28), 1); } } };
}
