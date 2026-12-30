import * as THREE from 'three';
import { Lot, V, M, std, surface, toile, bruit, grain, hasard, lerp, extrude, poly, boiteRonde } from './outils.js';
import { matBeton } from './port.js';
import { decorCuit } from './cuit.js';
import { palette } from './conteneur.js';
import { photo, varier, poser, plantes, lisiere, horizon } from './reel.js';

/* ================= VÉGÉTATION ================= */
const feuillage = (dessin, teinte = 0xffffff) => {
  const m = std(teinte, 0.8, 0, { map: toile(512, 512, dessin), alphaTest: 0.45, side: THREE.DoubleSide });
  m.onBeforeCompile = (k) => { k.fragmentShader = k.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; // même éclairage recto verso
  return m;
};
function instances(geo, mat, n, f, ombre = true) {
  const I = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { o.rotation.set(0, 0, 0); o.scale.setScalar(1); c.set(0xffffff); f(i, o, c); o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, c); }
  I.castShadow = ombre; I.receiveShadow = true; I.frustumCulled = false; return I;
}
let _tronc;
function palmier() {
  if (_tronc) return;
  const t = surface(9, 10, (u, v) => { const a = -u * Math.PI * 2, R = lerp(0.3, 0.19, v) + (v < 0.06 ? 0.1 : 0) + (v > 0.9 ? 0.09 : 0); return V(Math.cos(a) * R + 0.5 * v * v, v * 7.2, Math.sin(a) * R); });
  _tronc = { g: t, mat: std(0xffffff, 0.95, 0, { map: toile(128, 512, (g, w, h) => { g.fillStyle = '#7b6a55'; g.fillRect(0, 0, w, h); const q = hasard(2); for (let y = 0; y < h; y += 13) { g.fillStyle = `rgba(35,25,16,${0.3 + q() * 0.3})`; g.fillRect(0, y, w, 4); for (let x = 0; x < w; x += 14) { g.fillStyle = `rgba(${q() < 0.5 ? '40,30,20' : '180,160,130'},.25)`; g.fillRect(x + (y % 26 ? 7 : 0), y + 4, 8, 8); } } }) }) };
}
export function palmiers(places, teinte = 0xffffff) { palmier(); const G = new THREE.Group(); G.add(instances(_tronc.g, _tronc.mat, places.length, (i, o) => { const [x, z, s, a] = places[i]; o.rotation.y = a; o.scale.setScalar(s); o.position.set(x, 0, z); }));
  G.add(plantes(places.map(([x, z, s, a], i) => ['palme' + (i % 3), x + Math.cos(a) * 0.5 * s, 7.15 * s - 1.05 * s, z - Math.sin(a) * 0.5 * s, 8.6 * s, 5.5 * s, 0.82 + ((i * 37) % 10) / 45]), teinte)); return G; }
const BAS = ['fern0', 'large0', 'pach1', 'fern1', 'large1', 'pach0', 'buis1'], HAUTS = ['arbre2', 'arbre1', 'arbre3', 'arbre2'];
export function buissons(places, teinte = 0xffffff) { return plantes(places.map(([x, y, z, s], i) => (s < 2.8 ? [BAS[i % 7], x, y - 0.08 * s, z, null, s * (i % 7 === 5 || i % 7 === 6 ? 1.5 : 0.85), 0.85 + ((i * 29) % 10) / 40] : [HAUTS[i % 4], x, y - 0.3, z, null, s * 1.35, 0.75 + ((i * 29) % 10) / 40])), teinte); }

const sol = (n, uvm, plus = {}, relief = true) => { const m = varier(std(0xffffff, 0.95, 0, { map: photo(n, { aniso: 16 }), ...(relief ? { normalMap: photo(n + '-relief', { srgb: false }) } : {}), ...plus })); m.userData.uvm = uvm; return m; };
const matHerbe = () => sol('herbe', 5, {}, false);

/* ================= ROUTE BORDÉE DE PALMIERS (défile par pas de P mètres) ================= */
export const PAS_ROUTE = 180;
export function creerRoute() {
  const G = new THREE.Group(), mobile = new THREE.Group(), P = PAS_ROUTE, l = new Lot(), r = hasard(61);
  const bit = sol('bitume', 4.6, { roughness: 0.82 }), lat = sol('laterite', 3.4);
  const L = 3 * P, bl = std(0xe9e7df, 0.7), herbe = matHerbe();
  l.boite(herbe, L, 0.2, 360, 0, -0.18, 0); l.boite(lat, L, 0.2, 13.4, 0, -0.13, 0); l.boite(bit, L, 0.2, 8.4, 0, -0.1, 0);
  for (const z of [-3.85, 3.85]) l.boite(bl, L, 0.01, 0.14, 0, 0.004, z); for (let x = -L / 2; x < L / 2; x += 12) l.boite(bl, 4, 0.01, 0.14, x + 2, 0.004, 0);
  for (let k = -1; k <= 1; k++) for (let x = -P / 2; x < P / 2; x += 30) for (const s of [-1, 1]) { l.ronde(M.blanc, 0.14, 0.9, 0.14, 0.03, k * P + x, 0.45, s * 5.4); l.boite(M.rouge, 0.145, 0.16, 0.145, k * P + x, 0.72, s * 5.4); }
  const g0 = l.groupe(); g0.children.forEach((m) => (m.castShadow = false)); mobile.add(g0);
  const pal = [], bui = [], mot = [];
  for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1; mot.push([-P / 2 + (i + r() * 0.8) * P / 30, s * ((s > 0 ? 15 : 9) + r() * 9 + (i % 3) * 9), 0.95 + r() * 0.55, r() * 6.28]); }
  const mb = []; for (let i = 0; i < 260; i++) { const s = i % 2 ? 1 : -1, d = (s > 0 ? 13 : 7.4) + Math.pow(r(), 1.6) * 13; mb.push([r() * P - P / 2, -0.1, s * d, 0.7 + r() * 1.7, 0]); }
  for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1; mb.push([-P / 2 + (i + r()) * P / 22, 0, s * (23 + r() * 8), 6 + r() * 4, 0]); }
  for (let k = -1; k <= 1; k++) { mot.forEach((p) => pal.push([p[0] + k * P, p[1], p[2], p[3]])); mb.forEach((p) => bui.push([p[0] + k * P, p[1], p[2], p[3], p[4]])); }
  for (const s of [-1, 1]) mobile.add(lisiere({ L, tuile: 36, z: s * 24, y: -0.3, decal: s * 0.2 }), lisiere({ L, tuile: 60, z: s * 37, y: -0.3, decal: 0.35, teinte: 0xd2dade }));
  mobile.add(palmiers(pal), buissons(bui)); G.add(mobile, horizon({ R: 330, tuile: 190, haut: 46, teinte: 0xaebcc4 }));
  return { groupe: G, avancer: (d) => (mobile.position.x = -(((d % P) + P) % P) + P / 2) };
}
/* ================= TARMAC ================= */
export function creerTarmac(creerULD, creerAKE) {
  const G = new THREE.Group(), l = new Lot(), b = matBeton('#8a8d90', 14, 0.6), ja = std(0xe5b32c, 0.75), ro = std(0xb8332a, 0.75);
  l.boite(b, 900, 1, 700, 0, -0.5, 0); l.boite(ja, 140, 0.012, 0.3, -10, 0.006, 0); l.boite(ja, 0.3, 0.012, 60, 24, 0.006, 0);
  for (const s of [-1, 1]) l.boite(ro, 110, 0.012, 0.3, -5, 0.006, s * 40);
  const V1 = (x, z, ry = 0) => { l.ronde(M.jaune, 1.5, 0.7, 2.9, 0.12, x, 0.65, z, 0, ry); l.ronde(M.sombre, 1.2, 0.5, 0.7, 0.05, x, 1.1, z + 0.6); for (const a of [-0.65, 0.65]) for (const c of [-0.95, 0.95]) l.cyl(M.caoutchouc, 0.33, 0.24, x + a, 0.33, z + c, 'x', 20); };
  V1(-24, -17);
  for (const x of [-20.5, -24, -27.5]) for (let i = 0; i < 1; i++) { l.ronde(M.galva, 3.3, 0.14, 2.6, 0.03, x, 0.42, -24); for (const a of [-1.2, 1.2]) for (const c of [-1.1, 1.1]) l.cyl(M.caoutchouc, 0.2, 0.16, x + a, 0.2, -24 + c, 'z', 16); }
  for (const [x, z] of [[-31, -30], [33, 0], [6, -34], [6, 34], [-13, -14.5], [-3.5, -14.5]]) { l.cyl(M.orange, 0.17, 0.62, x, 0.34, z, 'y', 14, 0.03); l.boite(M.orange, 0.42, 0.04, 0.42, x, 0.02, z); l.cyl(M.blanc, 0.125, 0.12, x, 0.36, z, 'y', 14, 0.1); }
  // aérogare fret + tour + mâts
  const t = std(0xaab4bb, 0.65, 0.2), vi = std(0x27435c, 0.12, 0.3, { emissive: 0xffc37a, emissiveIntensity: 0.22 });
  l.boite(t, 170, 13, 34, 10, 6.5, 118); l.boite(M.blanc, 174, 1.2, 38, 10, 13.4, 118); for (let x = -68; x < 92; x += 14) { l.boite(M.sombre, 9, 7, 0.2, x, 3.5, 100.9); l.boite(vi, 9, 2.2, 0.2, x, 10, 100.9); }
  l.cyl(M.blanc, 3.2, 32, -105, 16, 112, 'y', 24, 2.6); l.cyl(vi, 5, 4, -105, 34, 112, 'y', 10, 5.8); l.cyl(M.blanc, 6.2, 0.8, -105, 36.4, 112, 'y', 10); l.cyl(M.blanc, 5, 0.8, -105, 31.7, 112, 'y', 10); l.cyl(M.galva, 0.1, 6, -105, 40, 112);
  const la = std(0xffffff, 0.4, 0, { emissive: 0xfff0cf, emissiveIntensity: 3 }); for (const [x, z] of [[-55, 62], [0, 66], [55, 62]]) { l.cyl(M.galva, 0.35, 24, x, 12, z, 'y', 12, 0.18); for (const q of [-1.6, -0.55, 0.55, 1.6]) l.boite(la, 0.8, 0.5, 0.12, x + q, 23.6, z - 0.4, 0.5); }
  for (let i = -20; i <= 20; i++) l.geo(std1(), boiteRonde(0.3, 0.12, 0.3, 0.04), i * 16, 0.07, -62);
  const g = l.groupe(); g.children.forEach((m) => { if (m.material === b) m.castShadow = false; }); G.add(g);
  [[-20.5, 1], [-24, 2], [-27.5, 3]].forEach(([x, k]) => { const u = creerULD(k); u.position.set(x, 0.5, -24); G.add(u); });
  for (let i = 0; i < 3; i++) { const u = creerAKE(); u.position.set(12.6 + i * 2.5, 0.02, -23); G.add(u); }
  const r = hasard(2), arb = []; for (let i = 0; i < 90; i++) arb.push([-260 + i * 6 + r() * 4, -1, 160 + r() * 30, 13 + r() * 9, r() * 6]); G.add(buissons(arb, 0x8a7468), horizon({ R: 420, tuile: 130, haut: 20, teinte: 0x6b574e }));
  return G;
}
let _s1; const std1 = () => (_s1 ||= std(0x3f8cff, 0.3, 0, { emissive: 0x3f8cff, emissiveIntensity: 1.5 }));

/* ================= ENTREPÔT (mur à x = 0, intérieur côté -X) ================= */
export const QUAI = 1.27;
export function creerEntrepot(salle) { // salle : intérieur préparé dans Blender (js/cuit.js)
  const G = new THREE.Group(), l = new Lot(), W = 56, P = 34, H = 11;
  const bard = std(0xffffff, 0.55, 0.25, { map: toile(512, 512, (g, w, h) => { g.fillStyle = '#d3d9dd'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const x = i * 32, q = g.createLinearGradient(x, 0, x + 32, 0); q.addColorStop(0, 'rgba(40,55,70,.45)'); q.addColorStop(0.14, 'rgba(255,255,255,.35)'); q.addColorStop(0.55, 'rgba(255,255,255,0)'); q.addColorStop(0.92, 'rgba(40,55,70,.12)'); q.addColorStop(1, 'rgba(40,55,70,.45)'); g.fillStyle = q; g.fillRect(x, 0, 32, h); } poser(g, 'usure', w, h, 512, 'overlay', 0.45); poser(g, 'coulures', w, h, 512, 'source-over', 0.1); }, { repete: true }) }); bard.userData.uvm = 4;
  const bleu = std(0x14457d, 0.5, 0.15), cour = matBeton('#87847d', 11), bet = std(0xa5a39c, 0.9), portes = [-15, -10, -5, 0, 5, 10, 15], lo = 2.75, ho = 2.95;
  l.boite(cour, 420, 1, 420, 210, -0.5, 0); l.boite(bet, 0.3, QUAI, W, -0.14, QUAI / 2, 0);
  // façade percée
  const yh = QUAI + ho; l.boite(bard, 0.3, H - yh, W, -0.15, yh + (H - yh) / 2, 0); let z0 = -W / 2; [...portes, null].forEach((z) => { const z1 = z === null ? W / 2 : z - lo / 2; l.boite(bard, 0.3, ho, z1 - z0, -0.15, QUAI + ho / 2, (z0 + z1) / 2); z0 = z + lo / 2; });
  l.boite(bleu, 0.36, 1.5, W + 0.2, -0.12, H - 0.75, 0); l.boite(bleu, 1.8, 0.16, 38, 0.9, yh + 1.1, 0); for (let z = -17.5; z <= 17.6; z += 5) l.barre(M.galva, V(0.02, yh + 2.3, z), V(1.7, yh + 1.2, z), 0.035);
  portes.forEach((z, i) => {
    for (const s of [-1, 1]) { l.ronde(M.noir, 0.42, ho + 0.25, 0.34, 0.05, 0.2, QUAI + ho / 2, z + s * (lo / 2 + 0.17)); l.boite(M.jaune, 0.02, 1.6, 0.06, 0.415, QUAI + 1, z + s * (lo / 2 + 0.17)); l.ronde(M.noir, 0.18, 0.55, 0.28, 0.03, 0.1, QUAI - 0.35, z + s * 0.85); l.cyl(M.jaune, 0.09, 1.1, 2.1, 0.55, z + s * 2.05, 'y', 16); }
    l.ronde(M.noir, 0.42, 0.42, lo + 0.7, 0.05, 0.2, yh + 0.2, z);
    if (![0, 5].includes(z)) { for (let k = 0; k < 6; k++) l.boite(M.blanc, 0.06, ho / 6 - 0.02, lo, -0.22, QUAI + ho / 12 + k * ho / 6, z); }
    for (const s of [-1, 1]) l.boite(M.jaune, 13, 0.012, 0.12, 8, 0.006, z + s * 1.75);
    const et = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ map: toile(128, 128, (g) => { g.fillStyle = '#14457d'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.font = '800 92px Arial'; g.textAlign = 'center'; g.fillText(i + 1, 64, 97); }), roughness: 0.6 })); et.position.set(0.02, yh + 0.72, z); et.rotation.y = Math.PI / 2; et.position.x = 0.05; et.position.y = yh + 1.75; G.add(et);
  });
  // structure et enveloppe intérieure
  l.boite(bard, 0.3, H, W, -P, H / 2 + 0.6, 0); for (const s of [-1, 1]) l.boite(bard, P, H, 0.3, -P / 2, H / 2, s * W / 2); l.boite(std(0x9aa3a9, 0.8, 0.1), P + 0.6, 0.25, W + 0.6, -P / 2, H + 0.1, 0);
  const nerv = std(0xc9ced2, 0.6, 0.1, { map: photo('usure') }), uni = (c, ru, me = 0) => std(c, ru, me);
  G.add(decorCuit(salle, { sol: [varier(std(0xb9b7b0, 0.3, 0, { map: photo('beton'), roughnessMap: photo('beton-relief', { srgb: false }), envMapIntensity: 1.1 }), 0.21, 0.22), 5], mur: [uni(0xdcd8cd, 0.62), 4], socle: [std(0xb8b5ad, 0.85, 0, { map: photo('beton') }), 3], toit: [nerv, 4], acier: [uni(0xa3a9ae, 0.42, 0.55), 1], gris: [uni(0x3b3f45, 0.5, 0.3), 1], bleu: [uni(0x1c4a86, 0.42, 0.1), 1], orange: [uni(0xd95f16, 0.42, 0.05), 1], jaune: [uni(0xe8ab1c, 0.5), 1], porte: [uni(0xdadddd, 0.45, 0.05), 1], cartons: [std(0xffffff, 0.45, 0, { map: photo('cartons') }), 0], bois: [std(0xe0c49a, 0.8, 0, { map: photo('planches') }), 1.2], noir: [uni(0x15171a, 0.6), 1], rouge: [uni(0xb8161c, 0.32), 1] }, { env: salle.env, expo: salle.expo, boite: [[-P, QUAI, -W / 2], [0, H, W / 2], [-7, 2.65, -1]] }));
  const lum = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.96, 0.88).multiplyScalar(3) }), jour = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.86, 0.94, 1).multiplyScalar(1.6) }), ecl = new Lot();
  for (const z of [-22, -12.5, -7.5, 2.5, 7.5, 12.5, 22]) for (const x of [-5.5, -14, -22.5, -30]) ecl.boite(lum, 1.36, 0.01, 0.32, x, H - 1.945, z); for (let j = 0; j < 56; j++) if (j % 14 === 6 || j % 14 === 7) for (const x of [-23, -11]) ecl.boite(jour, 6, 0.01, 0.8, x, H - 0.03, -W / 2 + j + 0.4);
  G.add(ecl.groupe({ ombre: false }));
  const g = l.groupe(); g.children.forEach((m) => { if (m.material === cour) m.castShadow = false; }); G.add(g);
  const q = hasard(33), b = [], p = []; for (let i = 0; i < 60; i++) b.push([-80 + q() * 28, -0.5, -110 + i * 3.8, 6 + q() * 7, q() * 6]); for (const s of [-1, 1]) for (let i = 0; i < 14; i++) p.push([4 + i * 9 + q() * 4, s * (38 + q() * 10), 1.1 + q() * 0.4, q() * 6]); for (let i = 0; i < 40; i++) b.push([130 + q() * 25, -0.5, -90 + i * 4.6, 9 + q() * 8, q() * 6]); for (const s of [-1, 1]) for (let i = 0; i < 50; i++) b.push([i * 4, -0.2, s * (46 + q() * 16), 4 + q() * 6, q() * 6]);
  for (const s of [-1, 1]) G.add(lisiere({ L: 432, tuile: 48, x: 140, z: s * 66, y: -0.4, decal: s * 0.3 })); G.add(lisiere({ L: 240, tuile: 48, x: 190, y: -0.4, ry: Math.PI / 2 }), horizon({ R: 330, tuile: 190, haut: 44, teinte: 0xaebcc4 }));
  G.add(buissons(b), palmiers(p)); return G;
}
