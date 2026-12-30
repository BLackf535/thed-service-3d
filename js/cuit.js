import * as THREE from 'three';

/* Décors préparés dans Blender (source/blender) : formes + lumière déjà calculée. Le navigateur n'a plus qu'à l'afficher. */
const img = (f) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(f)); i.src = `assets/reel/${f}.webp`; });
export async function chargerCuit(nom, petit) {
  const [info, bin, pano] = await Promise.all([fetch(`assets/reel/${nom}.json`).then((r) => r.json()), prendre(`assets/reel/${nom}.bin`).then((r) => r.arrayBuffer()), img(nom + '-pano')]);
  const cartes = await Promise.all(info.mailles.map((m) => img(`${nom}-${m.nom}${petit ? '-petit' : ''}`))); return { info, bin, pano, cartes };
}
/* panorama calculé -> reflets */
export function refletsCuits(R, { pano, info }, force = 1) {
  const w = pano.width, h = pano.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(pano, 0, 0); const d = g.getImageData(0, 0, w, h).data, o = new Uint16Array(w * h * 4), H = THREE.DataUtils.toHalfFloat, t256 = Array.from({ length: 256 }, (_, i) => H((i / 255) ** 2 * info.pano * force)), un = H(1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4; o[b] = t256[d[a]]; o[b + 1] = t256[d[a + 1]]; o[b + 2] = t256[d[a + 2]]; o[b + 3] = un; }
  const t = new THREE.DataTexture(o, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const p = new THREE.PMREMGenerator(R), e = p.fromEquirectangular(t).texture; t.dispose(); return e;
}
/* matières : { nom: [material, taille d'une tuile en mètres (0 = coordonnées d'origine)] } ; boite : [min, max, centre] de la salle, pour placer les reflets au bon endroit */
export function decorCuit({ info, bin, cartes }, matieres, { env, expo = 1, boite } = {}) {
  const G = new THREE.Group();
  info.mailles.forEach((m, k) => {
    const lm = new THREE.Texture(cartes[k]); lm.colorSpace = THREE.SRGBColorSpace; lm.channel = 1; lm.anisotropy = 4; lm.needsUpdate = true;
    m.pieces.forEach((q) => {
      const [base, tuile] = matieres[q.mat], mat = base.clone(); mat.lightMap = lm; mat.lightMapIntensity = Math.PI * info.max * expo; if (env) mat.envMap = env;
      const avant = base.onBeforeCompile; mat.onBeforeCompile = (s, r) => {
        avant?.call(mat, s, r);
        s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n reflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular = vec3(0.); irradiance = vec3(0.);')
          .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n iblIrradiance = vec3(0.); radiance *= smoothstep(0., .22, dot(lightMapTexel.rgb, vec3(.333)));');
        if (boite) { const v = (a) => `vec3(${a.map((x) => x.toFixed(3)).join(',')})`;
          s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMonde;').replace('#include <project_vertex>', '#include <project_vertex>\n vMonde = (modelMatrix * vec4(transformed, 1.)).xyz;');
          s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMonde;').replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', `reflectVec = inverseTransformDirection( reflectVec, viewMatrix ); { vec3 a = (${v(boite[0])} - vMonde) / reflectVec, b = (${v(boite[1])} - vMonde) / reflectVec, c = max(a, b); reflectVec = normalize(vMonde + reflectVec * max(min(min(c.x, c.y), c.z), .01) - ${v(boite[2])}); }`)); }
      }; mat.customProgramCacheKey = () => 'cuit' + !!boite + base.customProgramCacheKey();
      const A = (T, r, n, norm) => new THREE.BufferAttribute(new T(bin, r[0], r[1]), n, norm), g = new THREE.BufferGeometry();
      const P = new Uint16Array(bin, q.p[0], q.p[1]), pos = new Float32Array(q.p[1] / 4 * 3); for (let i = 0, j = 0; i < P.length; i += 4) for (let a = 0; a < 3; a++) pos[j++] = m.min[a] + P[i + a] / 65535 * m.etendue[a]; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', A(Int8Array, q.n, 4, true)); g.setAttribute('uv1', A(Uint16Array, q.l, 2, true));
      const u = new Int16Array(bin, q.u[0], q.u[1]), f = new Float32Array(u.length), e = 1 / 256 / (tuile || 1); for (let i = 0; i < f.length; i++) f[i] = u[i] * e; g.setAttribute('uv', new THREE.BufferAttribute(f, 2)); g.setIndex(A(q.g ? Uint32Array : Uint16Array, q.i, 1));
      const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = false; G.add(o);
    });
  }); return G;
}

/* ombres d'un objet éclairé en direct par le soleil : Blender a calculé, en chaque sommet, combien de ciel il voit (alpha non utilisé) */
const prendre = async (u, n = 0) => { try { const r = await fetch(u); if (!r.ok) throw new Error(u); return r; } catch (e) { if (n > 2) throw e; await new Promise((r) => setTimeout(r, 400 * (n + 1))); return prendre(u, n + 1); } };
export const chargerOmbres = async (nom) => { const [info, bin] = await Promise.all([prendre(`assets/reel/${nom}.json`).then((r) => r.json()), prendre(`assets/reel/${nom}.bin`).then((r) => r.arrayBuffer())]); return { info, bin }; };
const parCiel = (base, attributs, valeur, cle) => {
  const avant = base.onBeforeCompile, k = base.customProgramCacheKey(), mat = base.clone();
  mat.onBeforeCompile = (s, r) => { avant?.call(mat, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${attributs} varying vec3 vCiel;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n ${valeur}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCiel;').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n iblIrradiance *= vCiel; radiance *= mix(vec3(1.), vCiel, .3 + .7 * material.roughness) * smoothstep(.02, .4, vCiel.g);'); };
  mat.customProgramCacheKey = () => cle + k; return mat;
};
const communs = new Map(); // une même matière ombrée sert à toutes les pièces : moins de programmes à préparer
export function ombrer(m, { info, bin }, i) {
  const [d, n] = info.mailles[i] || []; if (n !== m.geometry.attributes.position.count || m.material.roughness < 0.2) return; // forme changée depuis le calcul : on garde l'éclairage simple
  m.geometry.setAttribute('ciel', new THREE.BufferAttribute(new Uint8Array(bin, d, n * 4), 4, true));
  if (!communs.has(m.material)) communs.set(m.material, parCiel(m.material, 'attribute vec4 ciel;', 'vCiel = ciel.rgb;', 'ciel')); m.material = communs.get(m.material);
}
/* conteneurs empilés : lumière du ciel aux quatre coins de chaque face, propre à chaque conteneur */
export function ombrerPile(I, { info, bin }, nom, [L, H, W]) {
  const [d, n] = info.mailles[nom] || []; if (n !== I.count) return; const g = new THREE.BufferGeometry(), o = I.geometry; for (const k in o.attributes) g.setAttribute(k, o.attributes[k]); g.setIndex(o.index); g.boundingSphere = o.boundingSphere; g.boundingBox = o.boundingBox;
  for (let f = 0; f < 5; f++) g.setAttribute('f' + f, new THREE.InstancedBufferAttribute(new Uint8Array(bin, d + f * n * 4, n * 4), 4, true)); I.geometry = g;
  I.material = parCiel(I.material, 'attribute vec4 f0, f1, f2, f3, f4;', `{ vec3 q = clamp(position / vec3(${L.toFixed(3)}, ${H.toFixed(3)}, ${W.toFixed(3)}) + vec3(.5, 0., .5), 0., 1.); vec4 c = normal.x > .5 ? f0 : normal.x < -.5 ? f1 : normal.y > .5 ? f2 : normal.z > .5 ? f3 : normal.z < -.5 ? f4 : vec4(.15); vec2 e = abs(normal.x) > .5 ? q.zy : abs(normal.y) > .5 ? q.xz : q.xy; vCiel = vec3(mix(mix(c.x, c.y, e.x), mix(c.z, c.w, e.x), e.y)); }`, 'pile');
}
