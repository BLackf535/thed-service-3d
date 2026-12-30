import * as THREE from 'three';

/* Vraies matières (photos) : ciels et sols de Poly Haven (CC0), palmiers et forêt tirés des images du site. Dossier assets/reel. */
// Deux envois : ce qu'il faut pour le port (avant d'ouvrir le site), puis le reste
const LOTS = [[['beton', 'beton-relief', 'planches', 'usure', 'coulures', 'metal-relief', 'foret', 'cartons', 'port-sol'], ['ciel-port']], [['bitume', 'bitume-relief', 'laterite', 'laterite-relief', 'herbe', 'plantes', 'filet', 'cabine', 'avion-sol'], ['ciel-air', 'ciel-jour']]], I = {}, T = {};
export const ATLAS = {"arbre1": [0.00293, 0.68896, 0.2085, 0.30811], "arbre2": [0.21729, 0.68848, 0.40967, 0.30859], "arbre3": [0.63281, 0.68896, 0.28711, 0.30811], "palme0": [0.00293, 0.47803, 0.32227, 0.20361], "palme1": [0.33105, 0.47656, 0.31348, 0.20508], "palme2": [0.65039, 0.47656, 0.31689, 0.20508], "buis0": [0.00293, 0.26953, 0.22607, 0.2002], "buis1": [0.23486, 0.26953, 0.14941, 0.2002], "pach0": [0.39014, 0.26953, 0.10791, 0.2002], "pach1": [0.50391, 0.26953, 0.15381, 0.2002], "large0": [0.66357, 0.26953, 0.28174, 0.2002], "large1": [0.00293, 0.07715, 0.26074, 0.18555], "fern0": [0.26953, 0.07715, 0.25781, 0.18555], "fern1": [0.5332, 0.08887, 0.32227, 0.17383]};
const image = (n, f, essai = 0) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => { I[n] = i; ok(); }; i.onerror = () => (essai < 3 ? setTimeout(() => image(n, f, essai + 1).then(ok, ko), 400 * (essai + 1)) : ko(new Error(f))); i.src = `assets/reel/${f}.webp`; }); // réseau capricieux : trois nouveaux essais
export const chargerReel = (petit, lot) => Promise.all([...LOTS[lot][0].map((n) => image(n, n)), ...LOTS[lot][1].map((n) => image(n, petit ? n + '-petit' : n))]);

/* photo -> texture répétée */
export function photo(n, { srgb = true, aniso = 8, repete = true } = {}) {
  return (T[n] ||= (() => { const t = new THREE.Texture(I[n]); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t; })());
}
/* pose une photo dans un dessin : mode de mélange, taille d'une tuile, force */
export function poser(g, n, w, h, tuile, mode = 'overlay', force = 1, tuileH = tuile) {
  g.save(); g.globalCompositeOperation = mode; g.globalAlpha = force; for (let y = 0; y < h; y += tuileH) for (let x = 0; x < w; x += tuile) g.drawImage(I[n], x, y, tuile, tuileH); g.restore();
}
/* casse la répétition visible d'un sol : la même photo, relue en très grand, fait varier la teinte */
export function varier(m, ech = 0.137, force = 0.85) {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { float g1 = dot(texture2D(map, vMapUv * ${ech.toFixed(4)}).rgb, vec3(.333)), g2 = dot(texture2D(map, vMapUv.yx * ${(ech * 0.31).toFixed(4)} + .37).rgb, vec3(.333)), g0 = dot(texture2D(map, vMapUv, 12.).rgb, vec3(.333));
      diffuseColor.rgb *= clamp(1. + ${force.toFixed(2)} * ((g1 + g2) / max(g0, .02) - 2.), .55, 1.5); }`); };
  m.customProgramCacheKey = () => 'varier' + ech + force; return m;
}

/* ---------- Ciel photographié : dôme net + reflets ---------- */
export function creerCiels(renderer) {
  const dome = `vec3 photoCiel(vec3 D){ float a = atan(D.z, D.x) / 6.2831853; float u = fract(a - uAz + uU); return texture2D(uPhoto, vec2(u, clamp(asin(clamp(D.y,-1.,1.)) / 1.5707963, .004, .996))).rgb; }`;
  const pm = new THREE.PMREMGenerator(renderer);
  return (o) => {
    const t = photo(o.photo, { srgb: false, repete: false }); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping;
    const u = { uPhoto: { value: t }, uU: { value: o.u }, uAz: { value: Math.atan2(o.soleil.z, o.soleil.x) / (2 * Math.PI) }, uSol: { value: new THREE.Color(o.sol) }, uK: { value: o.reflets ?? 1 }, uHal: { value: o.eclat ?? 6 }, uLin: { value: 0 } }, tete = 'varying vec3 d; uniform sampler2D uPhoto; uniform float uU, uAz, uK, uHal, uLin; uniform vec3 uSol;\n' + dome;
    // reflets : la photo est remise en lumière linéaire, et ses zones brûlées retrouvent leur éclat
    const mEnv = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: tete + 'void main(){ vec3 D = normalize(d); vec3 c = pow(photoCiel(D), vec3(2.2)); float l = max(c.r, max(c.g, c.b)); c *= 1. + uHal * smoothstep(.72, 1., l); c = mix(c, uSol, smoothstep(.01, -.06, D.y)); gl_FragColor = vec4(c * uK, 1.); }' });
    const sc = new THREE.Scene(), boule = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mEnv); sc.add(boule);
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }); new THREE.CubeCamera(0.1, 50, rt).update(renderer, sc); const env = pm.fromCubemap(rt.texture).texture; rt.dispose();
    const mDome = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: tete + 'void main(){ vec3 c = photoCiel(normalize(d)); if (uLin > .5) c = pow(c, vec3(2.2)) * 1.25; gl_FragColor = vec4(c, 1.); }' });
    mDome.depthFunc = THREE.LessEqualDepth; const m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mDome); m.frustumCulled = false; m.renderOrder = 5;
    return { fond: new THREE.Color(o.brume), env, dome: m };
  };
}

/* ---------- Plantes photographiées : panneaux tournés vers la caméra ---------- */
let _mp; const matPlantes = () => {
  if (_mp) return _mp; const t = photo('plantes', { repete: false }); _mp = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.42, side: THREE.DoubleSide, toneMapped: false });
  _mp.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aZone;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = aZone.xy + uv * aZone.zw;')
    .replace('#include <project_vertex>', `vec4 ce = modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.); vec2 dv = normalize(cameraPosition.xz - ce.xz);
      vec3 pw = ce.xyz + vec3(dv.y, 0., -dv.x) * position.x * length(instanceMatrix[0].xyz) + vec3(0., position.y * length(instanceMatrix[1].xyz), 0.);
      vec4 mvPosition = viewMatrix * vec4(pw, 1.); gl_Position = projectionMatrix * mvPosition;`); };
  return _mp;
};
/* liste de [nom, x, y, z, largeur ou null, hauteur, teinte] */
export function plantes(liste, teinte = 0xffffff) {
  const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); const n = liste.length, Z = new Float32Array(n * 4), M = new THREE.InstancedMesh(g, matPlantes(), n), o = new THREE.Object3D(), c = new THREE.Color(), base = new THREE.Color(teinte);
  liste.forEach(([nom, x, y, z, w, h, k = 1], i) => { const [a, b, l, H] = ATLAS[nom], mir = (i * 7) % 2; Z.set(mir ? [a + l, b, -l, H] : [a, b, l, H], i * 4); o.position.set(x, y, z); o.scale.set(w || h * l / H, h, 1); o.updateMatrix(); M.setMatrixAt(i, o.matrix); M.setColorAt(i, c.copy(base).multiplyScalar(k)); });
  g.setAttribute('aZone', new THREE.InstancedBufferAttribute(Z, 4)); M.frustumCulled = false; return M;
}
/* Lisière de forêt : bande photographiée, droite (L) ou en couronne (rayon) */
const matsForet = {}; const matForet = (teinte) => (matsForet[teinte] ||= new THREE.MeshBasicMaterial({ map: photo('foret'), color: teinte, alphaTest: 0.45, side: THREE.DoubleSide, toneMapped: false }));
export function lisiere({ L = 540, tuile = 45, z = 0, x = 0, y = 0, decal = 0, teinte = 0xffffff, ry = 0 }) {
  const h = tuile * 770 / 2048, g = new THREE.PlaneGeometry(L, h); g.translate(0, h / 2, 0); const U = g.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, U.getX(i) * L / tuile + decal, 0.01 + U.getY(i) * 0.98);
  const m = new THREE.Mesh(g, matForet(teinte)); m.position.set(x, y, z); m.rotation.y = ry; return m;
}
export function horizon({ R = 600, tuile = 150, haut = 30, y = -1, teinte = 0xffffff }) {
  const n = Math.round(2 * Math.PI * R / tuile), g = new THREE.CylinderGeometry(R, R, haut, 96, 1, true); g.translate(0, haut / 2, 0); const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * n, 0.3 + U.getY(i) * 0.69);
  const m = new THREE.Mesh(g, matForet(teinte)); m.position.y = y; return m;
}
/* Ombre de contact douce sous un objet posé */
let _oc; export function contact(L, W, force = 0.6) {
  _oc ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const f = (v) => { const t = Math.min(1, (1 - Math.abs(v / 63.5 - 1)) / 0.34); return t * t * (3 - 2 * t); }; im.data[(y * 128 + x) * 4 + 3] = 255 * f(x) * f(y); } g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(L, W), new THREE.MeshBasicMaterial({ map: _oc, color: 0, transparent: true, opacity: force, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 1; return m;
}
