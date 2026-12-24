// 寄席 胡蝶亭 ── 写実の場（Blender の Cycles で光を計算した画を、同じ座標の粗い形に投影して見せる）
// 画は「目の場所」（木戸・通路・三つの席）ごとに、正面の細かい一枚と、見回し用の広い一枚。
// 灯りは 客席・高座・燭台 の三つの組に分けて描いてあり、ここで足し合わせる＝暗転と火の揺れがそのまま効く。
import { createHikari } from './photo_hikari.js?v=20261225b';
const VER = '?v=20261223a';   // 版の印（組み込みの道具が ?v=… を入れる）
// 読むとちゅうで切れることがある（電波の切れ目など）。少しずつ間をあけて、五回まで読み直す
export async function yomu(u, k = 'json') {
  let er; for (const ms of [0, 200, 400, 800, 1600]) { if (ms) await new Promise(r => setTimeout(r, ms)); try { const r = await fetch(u); if (r.ok) return await r[k](); er = new Error('届かない ' + r.status + ' ' + u); if (r.status < 500) break; } catch (e) { er = e; } }
  throw er;
}
export async function createPhoto({ THREE, renderer, scene, dir = 'yose/photo/', portrait }) {
  const need = async (f, k) => { const s = window.__saki?.[f]; if (s) { delete window.__saki[f]; try { return await s; } catch (_) { } } return yomu(dir + f + VER, k); };   // 頁の頭で取りはじめた物を先に待つ
  const kataP = (async () => { const z = typeof DecompressionStream === 'function', b = await need(z ? 'kata.bin' : 'kata_raw.bin', 'arrayBuffer'); return new Uint8Array(z ? await new Response(new Response(b).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b); })(), J = await need('nodes.json', 'json');
  let DEV = portrait ? 'sp' : 'pc'; const G = ['house', 'stage', 'candle'], EXTS = J.ext || ['avif', 'webp'], GAIN = J.gain || [1, 1, 1]; let ext = 0;
  const HK = createHikari({ THREE, J, need, K: window.__hikariK || {} }), US = { value: 0 }; let AOI = null, KEEP = null, CAMERA = new THREE.PerspectiveCamera();
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), blank1 = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = blank1.needsUpdate = true;
  const box = window.__phFirst || {};   // 縮んだままの画を持っておく（席を選んだらすぐ開けるように）
  const blob = f => box[f] ||= need(f, 'blob').catch(e => { delete box[f]; throw e; });
  const open = async f => {   // 画は別の糸で開く。AVIF を開けない端末は WebP に
    const pre = box[f + '#']; if (pre) { delete box[f + '#']; const bm = await pre.catch(() => null); if (bm) return bm; }   // 頁の頭で先に開いておいた画
    for (;;) { const e = ext; try { const b = await blob(/\.\w+$/.test(f) ? f : `${f}.${EXTS[e]}`); try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (_) { return await createImageBitmap(b); } } catch (err) { if (e + 1 >= EXTS.length) throw err; ext = Math.max(ext, e + 1); } }
  };
  const tex = async (f, mip) => {   // 描く前に GPU へ送っておく（押した瞬間に待たせない）
    const bm = await open(f), t = new THREE.Texture(bm); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    if (api.live) await new Promise(q => requestAnimationFrame(q)); renderer.initTexture(t); bm.close?.(); return t;
  };
  let N = {};
  const def = (k, part) => { const d = J.nodes[k]; if (!d) return null; return part === 'in' ? d[DEV] || d.pc : d['pano' + DEV] || d.pano; };
  const load = (k, part) => {   // part：'in'＝正面、'pano'＝見回し
    const n = N[k] ||= { k }, d = def(k, part); if (!d) return Promise.resolve(n);
    return n[part + 'P'] ||= Promise.all(G.map(g => d.f[g] ? tex(d.f[g][0], true) : blank)).then(t => { if (N[k] !== n || !n[part + 'P']) { t.forEach(x => x !== blank && x.dispose()); return n; } n[part] = t; if (B === k) put('B', k); if (A === k) put('A', k); return n; });
  };
  const drop = (k, part) => { const n = N[k]; if (!n) return; n[part + 'P'] = null; const t = n[part]; n[part] = null; if (t) t.forEach(x => x !== blank && x.dispose()); };
  const slot = () => ({ P: new THREE.Vector3(), Q: new THREE.Vector3(), R: new THREE.Matrix3(), T: new THREE.Vector2(1, 1), iG: new THREE.Vector3(), pG: new THREE.Vector3(), L: new THREE.Vector4(-1, 1, -1, 1), on: new THREE.Vector2() });
  const U = { uQ: { value: 0 }, uW: { value: 1 }, uTwo: { value: 0 }, uNr: { value: new THREE.Vector2(0, 1) }, uK: { value: new THREE.Vector4(1, 1, 1, 1) }, uSeat: US, uSk: { value: blank }, uA: { value: slot() }, uB: { value: slot() } };
  for (const s of 'AB') for (const p of 'ip') for (let i = 0; i < 3; i++) U[p + s + i] = { value: blank }; U.dA = { value: null }; U.dB = { value: null };
  const put = (s, k) => {
    const n = N[k], u = U['u' + s].value, d = def(k, 'in'), q = def(k, 'pano'); if (!d) return;
    u.P.fromArray(d.p); const f = new THREE.Vector3().fromArray(d.t).sub(u.P).normalize(), r = f.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), up = r.clone().cross(f);
    u.R.set(r.x, r.y, r.z, up.x, up.y, up.z, f.x, f.y, f.z); const th = Math.tan(d.fov * Math.PI / 360); u.T.set(th * d.w / d.h, th);
    u.iG.fromArray(G.map((g, i) => (d.f[g]?.[1] || 0) * GAIN[i])); if (q) { u.Q.fromArray(q.p); u.pG.fromArray(G.map((g, i) => (q.f[g]?.[1] || 0) * GAIN[i])); u.L.set(...[...q.lon, ...q.lat].map(x => x * Math.PI / 180)); }
    u.on.set(n?.in ? 1 : 0, n?.pano ? 1 : 0); for (let i = 0; i < 3; i++) { U[`i${s}${i}`].value = n?.in?.[i] || blank; U[`p${s}${i}`].value = n?.pano?.[i] || blank; }
  };
  // 目の場所から、その点が見えていたか（六方向の距離の画と比べる）。歩くあいだ、手前の物の画が奥の壁に貼り付かないように
  const CR = 512, cube = () => { const c = new THREE.WebGLCubeRenderTarget(CR, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace }); return { c, cam: new THREE.CubeCamera(.03, 120, c), k: null }; }, CB = [null, null], DSC = new THREE.Scene();
  const far6 = (i, k) => { const q = CB[i] ||= cube(), d = def(k, 'in'); U[i ? 'dB' : 'dA'].value = q.c.texture; if (q.k === k + DEV || !d) return; q.k = k + DEV; q.cam.position.fromArray(d.p); const t = renderer.toneMapping, x = renderer.xr?.enabled, sh = renderer.shadowMap.autoUpdate; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false; q.cam.update(renderer, DSC); renderer.toneMapping = t; renderer.shadowMap.autoUpdate = sh; };
  const see = s => `
    vec4 see${s}(vec3 w, float z){ vec3 c = u${s}.R * normalize(w - u${s}.P); vec2 q = c.xy / max(c.z, 1e-4) / u${s}.T; float e = c.z > 0.0 ? max(abs(q.x), abs(q.y)) : 9.0, a = u${s}.on.x * (1.0 - smoothstep(.95, 1.0, e)); vec3 o = vec3(0.0), K = kk(w) * seat(w);
      vec2 v = vec2(q.x, -q.y) * .5 + .5, dx = dFdx(v) * (1. + 40. * z), dy = dFdy(v) * (1. + 40. * z);   // z＝そこから見えていなかった所。まわりの色でぼかして埋める
      if (a > 0.0) o += a * (dec(textureGrad(i${s}0, v, dx, dy).rgb) * u${s}.iG.x * K.x + dec(textureGrad(i${s}1, v, dx, dy).rgb) * u${s}.iG.y * K.y + dec(textureGrad(i${s}2, v, dx, dy).rgb) * u${s}.iG.z * K.z);
      if (a < 1.0 && u${s}.on.y > .5) { vec3 d = normalize(w - u${s}.Q); v = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))); float y = v.y, f = smoothstep(0., .07, max(u${s}.L.z - y, y - u${s}.L.w)), l = max(5. * z, 6. * f); v = (v - u${s}.L.xz) / (u${s}.L.yw - u${s}.L.xz); v = clamp(vec2(v.x, 1.0 - v.y), .0005, .9995);   // f＝見回しの画の上下の外（足もとなど）。ふちの色をぼかして、弱く置く
        o += (1.0 - a) * (dec(textureLod(p${s}0, v, l).rgb) * u${s}.pG.x * K.x + dec(textureLod(p${s}1, v, l).rgb) * u${s}.pG.y * K.y + dec(textureLod(p${s}2, v, l).rgb) * u${s}.pG.z * K.z); a = mix(1. - .9 * f, 1., a); o *= a; }
      else if (a < 1.0 && u${s}.on.x > .5) { float g = .1 * (1. - a); v = clamp(v, .03, .97); o += g * (dec(textureLod(i${s}0, v, 6.).rgb) * u${s}.iG.x * K.x + dec(textureLod(i${s}1, v, 6.).rgb) * u${s}.iG.y * K.y + dec(textureLod(i${s}2, v, 6.).rgb) * u${s}.iG.z * K.z); a += g; }   // 見回しの画がまだ届いていないとき
      return vec4(o, a); }`;
  const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, toneMapped: true,
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `struct Nd { vec3 P; vec3 Q; mat3 R; vec2 T; vec3 iG; vec3 pG; vec4 L; vec2 on; };
    uniform Nd uA; uniform Nd uB; uniform float uW, uTwo, uSeat, uQ; uniform vec2 uNr; uniform sampler2D uSk; uniform samplerCube dA, dB; uniform vec4 uK; ${[...'AB'].map(s => [0, 1, 2].map(i => `uniform sampler2D i${s}${i}; uniform sampler2D p${s}${i};`).join('')).join('')} varying vec3 vW;
    vec3 dec(vec3 c){ return pow(c, vec3(2.4)); }
    vec3 kk(vec3 w){ return vec3(uK.x, uK.y, mix(uK.z, uK.w, smoothstep(-.9, 1.1, w.x))); }   // 燭台は左右で揺れをずらす
    vec3 seat(vec3 w){ if (uSeat <= 0.0 || w.y > .70 || w.y < .43) return vec3(1.0); vec2 q = w.xz / vec2(${(J.seki || [1.8, 1.44]).map(x => x.toFixed(3)).join()}) + .5; if (min(q.x, q.y) < .0 || max(q.x, q.y) > 1.0) return vec3(1.0); q.x = clamp(q.x, .006, .994) / 3.0; return mix(vec3(1.0), vec3(textureLod(uSk, q, 0.0).r, textureLod(uSk, q + vec2(.33333, 0.0), 0.0).r, textureLod(uSk, q + vec2(.66667, 0.0), 0.0).r) * 1.2, uSeat); }   // 碧が座っているとき、座布団と毛氈に落ちる影と、触れた所の暗がり（Blender で測った比）
    ${see('A')}${see('B')}
    float vis(samplerCube t, vec3 d, vec3 N){ float r = length(d); d /= r; float f = abs(dot(N, d)), g = r * .011 * min(sqrt(max(0., 1. - f * f)) / max(f, .05), 14.); vec3 u = normalize(cross(d, abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))) * .0055, v = cross(d, u); float o = textureCube(t, d).r, m = min(o, min(min(textureCube(t, d + u).r, textureCube(t, d - u).r), min(textureCube(t, d + v).r, textureCube(t, d - v).r))), a = .05 + .01 * r + g, b = .12 + .02 * r + g * 1.5, s = 1. - smoothstep(a, b, r - m); return s + (1. - s) * .3 * (1. - smoothstep(a, b, r - o)); }   // 物のふちのすぐ外は、弱く見えていたことにする（ふちに沿った暗い帯を出さない）
    float fine(vec3 d, vec3 N){ float r = max(.3, length(d)); return max(1e-4, abs(dot(N, d)) / (r * r * r)); }   // その場所から、どれだけ細かく写っているか（近くて正面なほど大きい）。細かい画へは早く、粗い画へは遅く替わる
    void main(){ vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); float n = uTwo > .5 ? max(uNr.y, vis(dB, vW - uB.P, N)) : 1.; vec4 b = seeB(vW, 1. - smoothstep(0., .28, n)); vec3 c = b.rgb / max(1e-4, b.a);
      if (uTwo > .5) { float m = max(uNr.x, vis(dA, vW - uA.P, N)), g = .45 * (.5 - .125 * clamp(log2(fine(vW - uB.P, N) / fine(vW - uA.P, N)), -4., 4.)), W = smoothstep(g, g + .4, uW), p = (1.002 - W) * m + 1e-6, q = (W + .002) * n + 1e-5; vec4 a = seeA(vW, 1. - smoothstep(0., .28, m)); c = (a.rgb * p + b.rgb * q) / max(1e-7, a.a * p + b.a * q); vec3 un = mix(vec3(.038, .0135, .0056), vec3(.080, .036, .0145), smoothstep(.6, .95, abs(N.y))) * uK.x; c = mix(mix(un, c, .18), c, smoothstep(.0, .25, max(m * a.a, n * b.a))); }   // 歩くあいだと、見回しの画が届くまでは、前の場所の画で補う（そこから見えていた所だけ）。どちらからも見えていなかった所（通りすぎる椅子の背など）は、暗い木の色で
      if (uQ > 0. && vW.z < -1. && vW.z > -1.4) c *= 1. - uQ * smoothstep(1.93, 1.86, abs(vW.x)) * smoothstep(1.98, 1.92, vW.y) * mix(.66, .42, smoothstep(.4, 2.1, length(vW.xy - vec2(0., 1.05))));   // 層が濃く出るあいだ、襖の金を静める（明るい金の上では、重ねた模様が見えない）
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  let A = null, B = null, moving = false;
  // 受け皿の形（粗い箱と面）。画の届かない所のために、大きな箱で外を囲む
  const b = await kataP, [nv, nf] = J.kata, pos = new Float32Array(nv * 3), ix = new Uint16Array(nf * 3); { let o = 0, s = 0; const rd = n => { const a = new Int16Array(n); for (let i = 0; i < n; i++) { const z = b[o + i] | b[o + n + i] << 8; a[i] = z >>> 1 ^ -(z & 1); } o += 2 * n; return a; }, p = rd(nv * 3), q = rd(nf * 3); for (let c = 0; c < 3; c++) { s = 0; for (let i = 0; i < nv; i++) { s += p[c * nv + i]; pos[i * 3 + c] = s / 1000; } } s = 0; for (let i = 0; i < ix.length; i++) { s += q[i]; ix[i] = s; } }   // 差分をもどす（kata.py）
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  const mesh = new THREE.Mesh(g, mat), far = new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60), mat); mesh.name = 'photo'; far.name = 'photo_far'; for (const o of [mesh, far]) { o.frustumCulled = false; o.matrixAutoUpdate = false; } scene.add(mesh, far);
  { const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 vP; void main(){ vP = position - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vP; void main(){ gl_FragColor = vec4(length(vP), 0.0, 0.0, 1.0); }' }); for (const o of [mesh, far]) { const c = new THREE.Mesh(o.geometry, m); c.frustumCulled = false; c.matrixAutoUpdate = false; DSC.add(c); } }
  const nodeOf = CAM => { const p = CAM.phaseName(); return p === 'kido' ? 'kido' : p === 'walk' || p === 'aisle' ? 'aisle' : CAM.seatName(); };
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  // ---- 動く物（炎・席の木札・券売機の釦）を、画になじむ姿にする
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const dots = (w, h, f) => paint(w, h, g => { const im = g.createImageData(w, h), a = im.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f((x + .5) / w * 2 - 1, 1 - (y + .5) / h); a.set([c[0] * 255, c[1] * 255, c[2] * 255, 255], (y * w + x) * 4); } g.putImageData(im, 0, 0); });
  const ss = (a, b, x) => THREE.MathUtils.smoothstep(x, Math.min(a, b), Math.max(a, b)) * (a < b ? 1 : -1) + (a < b ? 0 : 1);
  let flames = [];
  // 重い支度は小分けにして、あいだに画を進める（歩いているあいだに止まらない）
  let tb = 0; const breath = async () => { if (performance.now() - tb < 6) return; await new Promise(r => { const h = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(h); setTimeout(r); }); }); tb = performance.now(); };
  const twin = (o, deep = true) => { const L = []; o.traverse(q => { L.push([q, q.userData]); q.userData = {}; }); const c = o.clone(deep), X = []; for (const [q, u] of L) q.userData = u; c.traverse(q => { if (q.isLight) X.push(q); }); for (const q of X) q.removeFromParent(); return c; }, HOME = new Map(), off = o => { HOME.set(o, o.parent); o.userData.keep = true; o.removeFromParent(); }, on = async o => { await renderer.compileAsync(o, CAMERA, scene).catch(() => {}); HOME.get(o)?.add(o); await breath(); };   // 支度のための写し（覚え書きは写さない。材質や画まで書き出そうとして重くなる）
  const dress = async HL => {
    // 灯りは固定の組にする（主の灯の影と、札・釦を照らす二つ）。碧と道具の光は自前で計算するので、ほかは要らない。数が途中で変わると、全部の材質が組み立て直しになって止まる
    { const use = new Set([HL.stageLights?.[0], HL.hemi, HL.kidoLights?.[0]]); scene.traverse(o => { if (o.isLight && !use.has(o)) o.visible = false; }); }
    for (const g of [HL.mekuri.group, HL.particles, ...HL.kendai, ...HL.seatTags]) off(g);   // 木戸から見えない物は、支度が済んでから場に置く（席の札は下で、ほかは stage で）
    // 客席の灯り（左上の手前の提灯）を受ける物。明るさは roughness＝まわりから、metalness＝灯りの向きから、emissive＝自分の光（式はどれも同じ一つを使い回す）
    const hall = (m, a = .20, d = .62) => { m.map ||= blank1; m.emissiveMap ||= m.map; m.side = THREE.DoubleSide; m.roughness = a; m.metalness = d; return HK ? HK.mat(m, { glow: 'float h_ = dot(N_, vec3(-.28, .56, .78)); outgoingLight = totalEmissiveRadiance + alb_ * vec3(1., .80, .575) * (roughness + metalness * max(0., h_)) + vec3(1., .82, .6) * .035 * pow(max(0., dot(reflect(-V_, N_), vec3(-.28, .56, .78))), 14.);' }) : m; };
    // 炎：芯のまわりは暗く、根もとは青く、まん中から上が明るい涙の形。明るさは画の外（>1）まで持ち、にじみと色は仕上げの式にまかせる
    const ft = dots(48, 128, (x, v) => { const t = (v - .06) / .86; if (t <= 0 || t >= 1) return [0, 0, 0]; const w = .60 * Math.pow(Math.sin(Math.PI * Math.pow(t, .60)), .92) * (1 - .12 * t), d = Math.abs(x) / Math.max(w, 1e-3), body = ss(1.0, .35, d) * ss(1, .72, t), up = ss(.10, .42, t), core = 1 - .55 * ss(.32, .06, Math.abs(x)) * ss(.34, .10, t); const k = body * core; return [k * (.16 + .84 * up), k * (.20 + .66 * up), k * (.46 * (1 - up) + .40 * up)]; });
    const ht = dots(128, 128, (x, v) => { const y = v * 2 - 1, r = Math.min(1, Math.hypot(x, y)), e = Math.max(0, Math.exp(-r * r * 26) * .26 + Math.exp(-r * r * 6.5) * .13 - .0003) * (1 - r * r); return [e, e * .66, e * .34]; });
    const fg = new THREE.PlaneGeometry(2, 2.35); fg.translate(0, 1.02, 0); const fm = new THREE.MeshBasicMaterial({ map: ft, color: new THREE.Color(3.4, 2.7, 1.9), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
    flames = HL.flames.map(o => { o.f2.visible = false; o.f1.geometry = fg; o.f1.material = fm; o.f1.scale.set(.0125, .026, .0125); o.f1.position.y = .757; o.f1.rotation.order = 'YXZ'; o.halo.material.map = ht; o.halo.scale.setScalar(.62); o.halo.position.y = .79; return o; });
    // 券売機の釦：乳白の丸い釦に、奥の電球がにじむ
    const lens = dots(96, 96, (x, v) => { const y = v * 2 - 1, r = Math.hypot(x, y), q = Math.exp(-((x + .10) ** 2 + (y + .06) ** 2) * 1.9), edge = ss(1.0, .80, r), hi = Math.exp(-((x + .34) ** 2 * 22 + (y - .46) ** 2 * 60)) * .5; return [Math.min(1, (.50 + .50 * q) * (.55 + .45 * edge) + hi), Math.min(1, (.37 + .47 * q) * (.50 + .50 * edge) + hi), Math.min(1, (.215 + .355 * q) * (.45 + .55 * edge) + hi)]; });
    const cg = new THREE.LatheGeometry([[0, .031], [.012, .0305], [.022, .0285], [.030, .0245], [.0345, .019], [.036, .012], [.036, -.02]].reverse().map(p => new THREE.Vector2(...p)), 32), cp = cg.attributes.position, cu = cg.attributes.uv; for (let i = 0; i < cp.count; i++) cu.setXY(i, .5 + cp.getX(i) / .074, .5 - cp.getZ(i) / .074);
    for (const b of Object.values(HL.kbButtons || {})) { const m = b.cap.material; b.cap.geometry = cg; m.color.set(0x6a5c48); m.map = lens; m.emissive.set(0xffffff); m.emissiveMap = lens; m.emissiveIntensity = .62; hall(m, .05, .16); }
    for (const o of HL.kenbaiki.group.children) if (o.geometry?.type === 'PlaneGeometry' && o.material.emissiveMap) hall(o.material, .06, .20);   // 切符
    // 席の木札：檜の板（写真の木目）に墨の字。厚みと面取り、麻の紐。光は客席の提灯（左上の手前）から。指が乗ると少し明るくなる
    const S = new THREE.Shape(), W2 = .127, H2 = .197, R = .006; S.moveTo(-W2 + R, -H2); S.lineTo(W2 - R, -H2); S.quadraticCurveTo(W2, -H2, W2, -H2 + R); S.lineTo(W2, H2 - R); S.quadraticCurveTo(W2, H2, W2 - R, H2); S.lineTo(-W2 + R, H2); S.quadraticCurveTo(-W2, H2, -W2, H2 - R); S.lineTo(-W2, -H2 + R); S.quadraticCurveTo(-W2, -H2, -W2 + R, -H2);
    const tg = new THREE.ExtrudeGeometry(S, { depth: .010, bevelEnabled: true, bevelThickness: .0028, bevelSize: .0028, bevelSegments: 2, curveSegments: 4 }); { const p = tg.attributes.position, u = tg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + p.getX(i) / .262, .5 + p.getY(i) / .402); }
    // 札を下げる麻の紐（二本よりの縄目）と、手打ちの鉄の釘
    const twist = paint(16, 32, (g, w, h) => { g.fillStyle = '#6a5636'; g.fillRect(0, 0, w, h); for (let k = -2; k < 5; k++) { g.strokeStyle = k & 1 ? '#c2a878' : '#a48a5c'; g.lineWidth = 5; g.beginPath(); g.moveTo(-4, k * 16 + 12); g.lineTo(w + 4, k * 16 - 8); g.stroke(); g.strokeStyle = 'rgba(48,34,18,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-4, k * 16 + 16); g.lineTo(w + 4, k * 16 - 4); g.stroke(); } }); twist.wrapS = twist.wrapT = THREE.RepeatWrapping; twist.repeat.set(1, 30);
    const v3 = (...a) => new THREE.Vector3(...a), cg2 = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v3(-.084, .168, .0105), v3(-.083, .180, .0165), v3(-.078, .196, .0150), v3(-.041, .229, .0095), v3(-.0065, .2585, .0070), v3(0, .2632, .0070), v3(.0065, .2585, .0070), v3(.041, .230, .0095), v3(.078, .196, .0150), v3(.083, .180, .0165), v3(.084, .168, .0105)]), 60, .0027, 7);
    const ng = new THREE.LatheGeometry([[0, .0046], [.0030, .0043], [.0056, .0032], [.0072, .0012], [.0070, 0], [.0030, -.0006], [.0024, -.016]].reverse().map(p => new THREE.Vector2(...p)), 14); ng.rotateX(Math.PI / 2); { const p = ng.attributes.position; for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getY(k), p.getX(k)), r = 1 + .055 * Math.sin(a * 3 + .6) + .04 * Math.sin(a * 5 + 2); p.setXY(k, p.getX(k) * r, p.getY(k) * r); } ng.computeVertexNormals(); }
    const cord = hall(new THREE.MeshStandardMaterial({ map: twist })), iron = hall(new THREE.MeshStandardMaterial({ color: 0x5a5048 })), TXT = { sajiki: ['桟敷', '畳の横'], naka: ['中', '全体が見える'], mae: ['前', '高座の近く'] }, wood = open('fuda').catch(() => null); let i = 0;
    const tags = (async () => { for (const tag of HL.seatTags) { if (!tag.userData.mat || !tag.geometry?.parameters || tag.geometry.type !== 'PlaneGeometry') continue; const n = i++, [t, s2] = TXT[tag.userData.seat], m = tag.userData.mat;
      const T = paint(384, 576, () => {}), g = T.image.getContext('2d'), bm = await wood, w = 384, h = 576; if (bm) g.drawImage(bm, bm.width / 3 * n, 0, bm.width / 3, bm.height, 0, 0, w, h); else { g.fillStyle = '#b08a5a'; g.fillRect(0, 0, w, h); }
      const L = g.createLinearGradient(0, 0, w * .5, h); L.addColorStop(0, 'rgba(255,220,160,.22)'); L.addColorStop(.5, 'rgba(160,100,50,.05)'); L.addColorStop(1, 'rgba(50,24,8,.24)'); g.fillStyle = L; g.fillRect(0, 0, w, h);
      for (const [x, y, c] of [[-1, 0, .30], [1, 0, .30], [0, -1, .22], [0, 1, .34]]) { const e = g.createLinearGradient(x < 0 ? 0 : x > 0 ? w : 0, y < 0 ? 0 : y > 0 ? h : 0, x < 0 ? 26 : x > 0 ? w - 26 : 0, y < 0 ? 26 : y > 0 ? h - 26 : 0); e.addColorStop(0, `rgba(46,22,8,${c})`); e.addColorStop(1, 'rgba(46,22,8,0)'); g.fillStyle = e; g.fillRect(0, 0, w, h); }   // 手ずれで縁が焼ける
      for (const x of [w * .5 - 123, w * .5 + 123]) { const e = g.createRadialGradient(x, 47, 0, x, 47, 13); e.addColorStop(0, 'rgba(14,7,3,.96)'); e.addColorStop(.52, 'rgba(20,10,4,.92)'); e.addColorStop(.66, 'rgba(60,32,14,.42)'); e.addColorStop(1, 'rgba(60,32,14,0)'); g.fillStyle = e; g.fillRect(x - 14, 33, 28, 28); }   // 紐を通す穴
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(16,12,10,.93)'; const cs = [...t], fs = Math.min(150, 372 / cs.length); g.font = `400 ${fs}px PottaOne, serif`; cs.forEach((c, k) => g.fillText(c, w / 2, 122 + fs / 2 + k * fs * .98 - (cs.length > 1 ? 34 : 0)));
      g.fillStyle = 'rgba(16,10,8,.95)'; g.font = `400 ${Math.min(66, Math.floor((w - 44) / [...s2].length))}px PottaOne, serif`; g.fillText(s2, w / 2, h - 74);
      m.map?.dispose(); m.map = m.emissiveMap = T; m.emissive.setRGB(.30, .24, .17); m.emissiveIntensity = 0; hall(m); tag.geometry = tg;
      for (const o of [...tag.children]) if (o.geometry?.type === 'BoxGeometry' && o.geometry.parameters.height === .12) tag.remove(o);
      const nl = new THREE.Mesh(ng, iron); nl.position.set(0, .2595, .0085); nl.rotation.z = n * 1.3; tag.add(new THREE.Mesh(cg2, cord), nl);
    } for (const tag of HL.seatTags) await on(tag); })(); if (B === 'aisle') await tags; else tags.catch(e => console.warn(e));   // 木戸から始まるときは、札は待たずに裏で
  };
  // ---- めくり：和紙のむらと、木の枠（使い込んだ板の写真）。光は部屋の画と同じ灯り（photo_hikari.js）
  const kami = () => {   // 楮の繊維と地合いのむら（明るい所＝紙の薄い所）
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const T = paint(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, R = 10 + r() * r() * 90, a = .05 + .10 * r(), c = r() > .5 ? '255,255,255' : '0,0,0'; for (const ox of [0, x < R ? w : x > w - R ? -w : 0]) for (const oy of [0, y < R ? h : y > h - R ? -h : 0]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, R); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + ox - R, y + oy - R, 2 * R, 2 * R); } }
      g.lineCap = 'round'; for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, L = 8 + r() * r() * 70, a = r() * 6.283, c = (r() - .5) * 1.3; g.strokeStyle = r() > .45 ? `rgba(40,40,40,${.05 + .16 * r()})` : `rgba(235,235,235,${.05 + .15 * r()})`; g.lineWidth = .4 + r() * 1.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + c) * L * .5, y + Math.sin(a + c) * L * .5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } });
    T.colorSpace = THREE.NoColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; return T; };
  const bar = (w, h, d, n) => {   // 角を丸めた角材。木目は長いほうへ走る
    const s = [w, h, d], L = s.indexOf(Math.max(w, h, d)), a = (L + 1) % 3, b = (L + 2) % 3, r = Math.min(.0032, s[a] * .22, s[b] * .22), A = s[a] / 2 - .0008, C = s[b] / 2 - .0008, S = new THREE.Shape(); S.moveTo(-A + r, -C); S.lineTo(A - r, -C); S.quadraticCurveTo(A, -C, A, -C + r); S.lineTo(A, C - r); S.quadraticCurveTo(A, C, A - r, C); S.lineTo(-A + r, C); S.quadraticCurveTo(-A, C, -A, C - r); S.lineTo(-A, -C + r); S.quadraticCurveTo(-A, -C, -A + r, -C);
    const g = new THREE.ExtrudeGeometry(S, { depth: s[L] - .0024, steps: 4, bevelEnabled: true, bevelThickness: .0012, bevelSize: .0008, bevelSegments: 1, curveSegments: 3 }), p = g.attributes.position, u = g.attributes.uv, q = [0, 0, 0], k = n % 4, o = (n * .37) % .45;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i) - s[L] / 2 + .0012, t = z / s[L]; u.setXY(i, (k + .5) / 4 + Math.max(-.115, Math.min(.115, (x + y) * 2.6)), Math.min(.995, .5 + t * Math.min(.96, s[L] * 1.25) + (s[L] < .4 ? o - .2 : 0))); q[a] = x + .0005 * Math.sin(t * 5 + n); q[b] = y + .0006 * Math.sin(t * 4 + n * 2); q[L] = z; p.setXYZ(i, ...q); } g.computeVertexNormals(); return g; };
  const chiri = async P => {   // 主の灯の筋の中だけに見える、ごく細かい塵
    if (!P) return; const n = 64, p = new Float32Array(n * 3), q = new Float32Array(n * 4), L = new THREE.Vector3(2.3, 3.45, 2.7), X = new THREE.Vector3(-.1, .75, -.1).sub(L), a = X.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), b = a.clone().cross(X).normalize(), v = new THREE.Vector3(); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const t = .30 + .66 * r(), R = .98 * t * Math.sqrt(r()), h = r() * 6.283; v.copy(L).addScaledVector(X, t).addScaledVector(a, Math.cos(h) * R).addScaledVector(b, Math.sin(h) * R).toArray(p, i * 3); q.set([r() * 6.283, .4 + r(), r(), r()], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(q, 4)); P.geometry.dispose(); P.geometry = g; const m = P.material; m.uniforms.uK = U.uK;
    m.vertexShader = `attribute vec4 seed; uniform float uT, uScale; uniform vec4 uK; varying float vA; void main(){ vec3 p = position; float h = seed.x, k = seed.y; p += vec3(sin(uT * .05 * k + h) * .20 + sin(uT * .31 * k + h * 3.) * .012, sin(uT * .043 * k + h * 1.7) * .15, cos(uT * .047 * k + h * .6) * .18);
      vec3 L = vec3(${L.toArray().join()}), d = normalize(vec3(${X.toArray().map(x => x.toFixed(3)).join()})), e = p - L; float t = dot(e, d), o = length(e - d * t) / (t * .245); vec4 mv = modelViewMatrix * vec4(p, 1.); float z = (.0024 + .0022 * seed.w) * uScale / -mv.z; gl_PointSize = max(z, 1.8); float g = .5 + .5 * sin(uT * (.5 + .7 * k) + h * 5.); vA = .17 * uK.y * smoothstep(1.05, .55, o) * min(1., z * z / 3.24) * (.22 + .78 * g * g) * smoothstep(.5, 1.3, -mv.z); gl_Position = projectionMatrix * mv; }`;
    m.fragmentShader = 'varying float vA; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .79, .50) * smoothstep(.5, .06, r) * vA, 1.); }'; m.needsUpdate = true; await on(P); };
  const dressStage = async HL => {
    chiri(HL.particles).catch(() => {});
    const [key] = HL.stageLights || []; if (key) { key.position.set(2.3, 3.45, 2.7); key.target.position.set(0, .9, 0); key.shadow.radius = 5; }   // 影の向きを、画の主光にそろえる
    if (!HK) return; const bm = await open('ki').catch(() => null), WT = bm ? new THREE.CanvasTexture(bm) : null; if (WT) { WT.flipY = false; WT.colorSpace = THREE.SRGBColorSpace; WT.anisotropy = 4; }
    const KM = kami(), uni = { uKami: { value: KM } }, hd = '\nuniform sampler2D uKami;', wood = (c, rough) => HK.mat(new THREE.MeshStandardMaterial({ color: c, map: WT, roughness: rough }), { rough: 34, gloss: .030 }), lac = wood(0xc49c80, .4); let n = 9;
    const frame = (g, m) => { for (const o of g.children) if (o.isMesh && o.geometry.type === 'BoxGeometry' && o.material.visible !== false && o.material.color?.getHSL({}).l < .2) { const { width: w, height: h, depth: d } = o.geometry.parameters; o.geometry = bar(w, h, d, n++); o.material = m; } };
    frame(HL.mekuri.group, lac);
    // めくり：つるした紙のゆるいたわみと、下の端の反り。墨はわずかに光る
    const sheet = `vec2 t1 = dFdx(vMapUv), t2 = dFdy(vMapUv); vec3 d1 = dFdx(P_), d2 = dFdy(P_), T_ = normalize(d1 * t2.y - d2 * t1.y), B_ = normalize(d2 * t1.x - d1 * t2.x); float s_ = sign(t1.x * t2.y - t2.x * t1.y), u_ = vMapUv.x - .5, v_ = vMapUv.y; vec3 k_ = texture2D(uKami, vMapUv * vec2(.5, .92)).rgb - .5, k2 = texture2D(uKami, vMapUv * vec2(.11, .16) + .31).rgb - .5;
      N_ = normalize(N_ + s_ * T_ * (.30 * u_ + .10 * sin(u_ * 8. + v_ * 2.6 + .8) + k2.r * .55 + k_.r * .10) + s_ * B_ * (.10 * sin(v_ * 6.5 + u_ * 2.) - .34 * smoothstep(.20, 0., v_) + k2.g * .40)); vec2 e_ = min(vMapUv, 1. - vMapUv);
      float nj = 0.; for (int i = 0; i < 6; i++) { float a_ = float(i) * 1.0472 + k_.r * 9.; nj += 1. - smoothstep(.10, .42, dot(texture2D(map, vMapUv + vec2(cos(a_) * 1.6, sin(a_)) * (.0045 + .011 * max(0., k_.g + .10))).rgb, vec3(.333))); }
      float ink = 1. - smoothstep(.10, .42, dot(alb_, vec3(.333))), oc = .10 + .42 * smoothstep(.055, .0, 1. - v_) + .10 * smoothstep(.03, 0., e_.x); alb_ = mix(alb_ * vec3(.88, .785, .605) * (1. + k_.r * .28 + k2.r * .18) * mix(vec3(1.), vec3(.90, .82, .68), .55 * smoothstep(.05, 0., min(e_.x, e_.y))), alb_ * .7 + .004 + .010 * max(0., k_.r), ink); alb_ *= 1. - (1. - ink) * .055 * nj; outgoingLight = roomLit(alb_, N_, P_, V_, oc, key_, vec4(0., 0., 0., .12), vec2(.012 * ink, 12.)) + alb_ * roomE(-N_, clamp(P_ - vec3(0., 1., .02), -.45, .45)) * .22;`;
    const back = HL.mekuri.group.children.find(o => o.geometry?.type === 'BoxGeometry' && o.material.color?.getHSL({}).l > .5)?.material; if (back) { back.color.set(0xd2c5a8); HK.mat(back, { gloss: 0 }); }
    HL.mekuri.group.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material !== back && !o.material.map) o.material.map = paint(4, 4, (g, w, h) => { g.fillStyle = '#f6f1e4'; g.fillRect(0, 0, w, h); }); });   // めくる一枚も先に支度しておく（始めた瞬間に待たせない）
    HL.mekuri.group.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material !== back) HK.mat(o.material, { glow: `
      #ifdef USE_MAP
      ${sheet}
      #else
      outgoingLight = roomLit(alb_ * vec3(.80, .725, .60), N_, P_, V_, .1, key_, vec4(0.), vec2(0., 8.));
      #endif`, uni, head: hd }); });
  };
  // ---- 組み立てを裏で頼む（描く先＝仕上げの前の画と同じ形。影を測る式も、同じ条件で一緒に）
  let RT0 = null; const RT = () => RT0 ||= new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }), to = (t, f) => { const o = renderer.getRenderTarget(); renderer.setRenderTarget(t); try { return f(); } finally { renderer.setRenderTarget(o); } };
  const more = g => { const p = g.morphAttributes?.position; if (!p) return g; const q = new THREE.BufferGeometry(); q.attributes = g.attributes; q.index = g.index; q.morphTargetsRelative = g.morphTargetsRelative; for (const [k, v] of Object.entries(g.morphAttributes)) q.morphAttributes[k] = [...v, ...Array(8).fill(v[0])]; return q; };   // 顔の形は、このあと左右べつのまぶた 8 つが足される（yose/kit/aoi_motion.js）。その数で先に組む
  const ask = async (t, o, m, at, f) => { await breath(); const c = twin(o, false); c.material = m; if (f) c.geometry = more(o.geometry); return to(t, () => renderer.compileAsync(c, CAMERA, at)); };
  const pick = root => { const M = [], seen = new Set(); root.traverse(o => { if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || !o.layers.test(CAMERA.layers)) return; const m = [].concat(o.material); if (m.every(x => x.visible === false || seen.has(x))) return; for (const x of m) seen.add(x); M.push(o); }); return M; };
  const order = async (M, f) => {
    const jobs = [], DS = new THREE.Scene(), SD = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }; scene.traverseVisible(l => { if (l.isLight) { const c = l.clone(); c.castShadow = l.castShadow; DS.add(c); } });
    for (const o of M) for (const m of [].concat(o.material)) if (m.visible !== false) jobs.push(ask(RT(), o, m, scene, f)), await breath();
    for (const o of M) if (o.isMesh && o.castShadow) for (const m of [].concat(o.material)) if (m.visible !== false) jobs.push(ask(RT(), o, new THREE.MeshDepthMaterial({ side: m.shadowSide ?? SD[m.side], map: m.map ?? null, alphaMap: m.alphaMap ?? null, alphaTest: m.alphaToCoverage ? .5 : m.alphaTest }), DS, f)), await breath();
    return jobs; };
  // 一つずつ、小さな見えない画へ描いておく。前の仕事が GPU で終わるのを待ってから次へ（ためこむと、あとでまとめて止まる）
  const gl = renderer.getContext(), drawn = new Set(), clear = async () => { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 200; i++) { await new Promise(r => setTimeout(r, 4)); if (gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) break; } gl.deleteSync(s); };
  const draw = async (L, camera) => { for (const o of L) { const ms = [].concat(o.material); if (ms.every(m => drawn.has(m) || m.visible === false)) continue; for (let i = 0; i < 120 && moving; i++) await new Promise(r => requestAnimationFrame(r)); await breath();
    const V = new Map(), set = (q, v) => { if (!V.has(q)) V.set(q, q.visible); q.visible = v; }; scene.traverse(q => { if (q.isMesh || q.isSprite || q.isPoints || q.isLine) set(q, false); }); for (let p = o; p; p = p.parent) set(p, true); to(RT(), () => renderer.render(scene, camera)); for (const [q, v] of V) q.visible = v; for (const m of ms) drawn.add(m); await clear(); } };
  const api = {
    mesh, mat, U, J, live: false, get nodes() { return N; }, get dev() { return DEV; }, get at() { return B; }, get moving() { return moving; },
    dress, HK,
    async first(k) { B = k; await load(k, 'in'); put('B', k); },
    async rest(list) {   // 動き出してから：いまの場所の見回し → ほかの場所の正面 → 席の見回しは縮んだまま手元に
      api.live = true; HK?.begin(); far6(1, B); await load(B, 'pano'); for (const k of list) await load(k, 'in'); await load('aisle', 'pano');
      for (const k of list) { const d = def(k, 'pano'); if (d) await Promise.all(Object.values(d.f).map(x => blob(`${x[0]}.${EXTS[ext]}`))); } api.done = performance.now();
    },
    update(CAM, camera) {
      CAMERA = camera; const k = nodeOf(CAM);
      if (k !== B && N[k]?.in) { if (A && A !== k && A !== 'aisle') drop(A, 'pano'); A = B; B = k; put('A', A); put('B', B); CB.reverse(); far6(0, A); far6(1, B); moving = true; load(k, 'pano').catch(() => {}); }
      for (const o of flames) { const e = o.f1.parent.position; o.f1.rotation.y = Math.atan2(camera.position.x - e.x, camera.position.z - e.z); }   // 炎はいつも目のほうを向く
      HK?.update(camera); if (AOI && J.seki) US.value += ((AOI.visible && AOI.parent ? 1 : 0) - US.value) * .1;
      let w = 1; U.uNr.value.set(0, 1);
      if (moving) { pa.copy(U.uA.value.P); pb.copy(U.uB.value.P); const da = camera.position.distanceTo(pa), db = camera.position.distanceTo(pb), p = CAM.phaseName(); w = da / Math.max(1e-6, da + db); U.uNr.value.set(1 - THREE.MathUtils.smoothstep(da, .04, .32), 1 - THREE.MathUtils.smoothstep(db, .04, .32)); if (p !== 'walk' && p !== 'sit' && db < .12) moving = false; }
      U.uW.value = moving ? w : 1; U.uTwo.value = A && (moving || !N[B]?.pano) ? 1 : 0;
    },
    sou(slug, L) { U.uQ.value = slug === 'mimizu' ? 0 : THREE.MathUtils.smoothstep(L, .16, .92); },   // 噺に重ねる層の濃さ
    light(house, stage, l, r) { U.uK.value.set(house, stage, l, r); HK?.light(house, stage, l, r); },
    async stage(HL) { if (J.seki) tex('seki.webp', false).then(t => U.uSk.value = t).catch(e => console.warn(e)); await dressStage(HL); for (const g of [HL.mekuri.group, ...HL.kendai]) { HK?.prop(g, { rough: 34, gloss: .05 }); await on(g); } },   // めくりの支度（木戸が動きだしてから）
    async aoi(vrm) { AOI = vrm.scene; await HK?.aoi(vrm, breath); }, breath,
    // 木戸から歩いているあいだは、支度の途中の物（袖の写し・扇子など）を画に出さない
    hush(f) { KEEP ||= new Set(scene.children); const H = scene.children.filter(o => o.visible && !KEEP.has(o) && !o.userData.keep && !o.isLight); for (const o of H) o.visible = false; try { f(); } finally { for (const o of H) o.visible = true; } },
    // 碧・道具・仕上げの式を、画に出す前に支度する：陰影の組み立てはまとめて裏で頼み、そのあと一つずつ、小さな見えない画へ描いておく
    async pre(root) {   // 碧は、木戸で演目を選んでいるあいだに（着物は演目の色に染めたあとで）
      root.traverse(o => { if (o.isMesh && [].concat(o.material).every(m => /Eye|Mouth|Brow|Lash|line/i.test(m.name || ''))) o.castShadow = false; });   // 目や口は影を落とさない（顔の影に入っている）
      const M = pick(root); await Promise.allSettled(await order(M, true)); await draw(M.filter(o => !o.geometry.morphAttributes.position), CAMERA);
    },
    async prepare(root, composer, camera) {
      const P = composer.passes, last = P[P.length - 1], stub = { outputColorSpace: renderer.outputColorSpace, toneMapping: renderer.toneMapping, toneMappingExposure: renderer.toneMappingExposure, autoClear: true, setRenderTarget() {}, render() {}, clear() {} }, pg = new THREE.PlaneGeometry(2, 2), qm = new THREE.Mesh(pg), E = new THREE.Scene(), jobs = []; pg.deleteAttribute('normal');
      for (const p of P) { if (p.isOutputPass) p.render(stub, composer.writeBuffer, composer.readBuffer); for (const v of Object.values(p)) for (const m of [].concat(v)) if (m?.isMaterial) { jobs.push(ask(p === last ? null : RT(), qm, m, E)); await breath(); } }
      const M = pick(scene); jobs.push(...await order(M)); await Promise.race([Promise.allSettled(jobs), new Promise(r => setTimeout(r, 6000))]);
      await draw(M, camera);
      // 仕上げの式（にじみ・色）も、画に出さずに一つずつ通しておく
      for (const p of P) { if (!p.enabled || p === last) continue; await clear(); p.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false); if (p.needsSwap) composer.swapBuffers(); } renderer.setRenderTarget(null);
      await clear(); RT().dispose(); pg.dispose();
    },
    async resize(p) { const d = p ? 'sp' : 'pc'; if (d === DEV) return; const old = N, k = B; DEV = d; N = {}; A = null; await load(k, 'in'); put('B', k); for (const q of Object.keys(old)) for (const s of ['in', 'pano']) old[q][s]?.forEach(x => x !== blank && x.dispose()); api.rest(['aisle', 'naka', 'mae', 'sajiki', 'kido'].filter(x => x !== k)).catch(() => {}); },   // 縦と横を持ち替えたとき
  };
  return api;
}
