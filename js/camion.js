import * as THREE from 'three';
import { Lot, V, M, std, surface, extrude, poly, rectRond, tour, toile, lerp } from './outils.js';

/* Tracteur 6x4 cabine avancée + châssis porte-conteneur 3 essieux.
   Avant vers +X, essieu directeur à x = 0. Le conteneur se pose en (POSE_X, POSE_Y). */
import { photo } from './reel.js';
import { peintUse } from './port.js';
export const POSE_X = -8.75, POSE_Y = 1.27;

function roue(l, z, face, motrice) { // face : +1 extérieur vers +z
  const pneu = tour([[0.3, -0.13], [0.36, -0.15], [0.44, -0.155], [0.485, -0.145], [0.502, -0.125], [0.504, -0.075], [0.492, -0.07], [0.492, -0.062], [0.504, -0.057], [0.505, -0.008], [0.493, -0.004], [0.493, 0.004], [0.505, 0.008], [0.504, 0.057], [0.492, 0.062], [0.492, 0.07], [0.504, 0.075], [0.502, 0.125], [0.485, 0.145], [0.44, 0.155], [0.36, 0.15], [0.3, 0.13]], 40);
  l.geo(M.caoutchouc, pneu, 0, 0, z, Math.PI / 2);
  const p = motrice ? [[0.31, 0.14], [0.29, 0.13], [0.275, 0.05], [0.24, -0.02], [0.17, -0.03], [0.14, 0.02], [0.13, 0.11], [0, 0.12]] : [[0.31, 0.14], [0.29, 0.13], [0.275, 0.06], [0.24, 0.05], [0.17, 0.085], [0.13, 0.1], [0.1, 0.14], [0, 0.145]];
  const j = tour(p, 40); l.geo(M.alu, j, 0, 0, z, face * Math.PI / 2, 0, 0); j.userData = 1;
  const zp = z + face * (motrice ? -0.0 : 0.075);
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, c = Math.cos(a), s = Math.sin(a); l.cyl(M.noir, 0.026, 0.02, c * 0.215, s * 0.215, zp - face * 0.004, 'z', 12); const b = a + Math.PI / 10; l.cyl(M.chrome, 0.014, 0.035, Math.cos(b) * 0.158, Math.sin(b) * 0.158, z + face * (motrice ? -0.01 : 0.1), 'z', 6); }
}
function essieu(jumele) {
  const l = new Lot();
  for (const s of [-1, 1]) { if (jumele) { roue(l, s * 1.07, s, true); roue(l, s * 0.73, s, true); } else roue(l, s * 1.04, s, false); }
  l.cyl(M.sombre, 0.075, 1.9, 0, 0, 0, 'z', 12); if (jumele) l.geo(M.sombre, new THREE.SphereGeometry(0.22, 16, 12));
  return l.fusions();
}

export function creerCamion({ teinte = 0xf0f2f3 } = {}) {
  const G = new THREE.Group(), l = new Lot(), c = peintUse('#eceeee', 0.05, 2.6), gr = std(0x33383e, 0.6, 0.2), n = M.noir;
  // --- cabine
  const pr = [[-0.85, 1.06], [1.36, 1.06], [1.42, 1.45], [1.4, 1.98], [1.215, 3.02], [1.04, 3.3], [0.6, 3.58], [-0.1, 3.86], [-0.85, 3.88]];
  l.geo(c, extrude(poly(pr), 2.48, 0.085, 4));
  // face avant photographiée, posée sur le volume de la cabine
  const pf = [[1.468, 0.36], [1.505, 0.62], [1.49, 1.04], [1.46, 1.5], [1.432, 2.0], [1.246, 3.02], [1.215, 3.17]], face0 = std(0xffffff, 0.3, 0.05, { map: photo('cabine', { repete: false }), envMapIntensity: 1.1 });
  l.geo(face0, surface(20, 24, (u, v) => { const y = lerp(0.36, 3.17, v); let k = 0; while (k < pf.length - 2 && y > pf[k + 1][1]) k++; const q = u * 2 - 1; return V(lerp(pf[k][0], pf[k + 1][0], (y - pf[k][1]) / (pf[k + 1][1] - pf[k][1])) + 0.03 - 0.075 * Math.pow(Math.abs(q), 5), y, -q * 1.235); }));
  for (const s of [-1, 1]) {
    const z = s * 1.243, face = (pts, mat, e = 0.006) => { const g = new THREE.ExtrudeGeometry(poly(pts), { depth: e, bevelEnabled: false }); l.geo(mat, g, 0, 0, s > 0 ? z - 0.001 : z - e + 0.001); };
    face([[-0.42, 2.02], [1.08, 1.9], [1.24, 2.02], [1.08, 2.86], [0.98, 2.95], [-0.42, 2.95]], n, 0.008); face([[-0.36, 2.09], [0.62, 2.02], [0.62, 2.89], [-0.36, 2.89]], M.verre, 0.012); face([[0.68, 2.015], [1.08, 1.985], [1.17, 2.05], [1.03, 2.89], [0.68, 2.89]], M.verre, 0.012);
    // joints de porte, poignée, marchepieds
    for (const [x, y, w, h] of [[-0.47, 2, 0.014, 1.86], [0.4, 1.09, 1.74, 0.014], [1.26, 1.5, 0.014, 0.8], [0.35, 3, 1.6, 0.014]]) l.boite(n, w, h, 0.012, x, y, z);
    l.ronde(gr, 0.24, 0.06, 0.04, 0.015, -0.28, 1.8, z + s * 0.012);
    for (const y of [0.42, 0.74]) { l.ronde(gr, 0.44, 0.05, 0.3, 0.015, 0.78, y, s * 1.13); }
    l.ronde(c, 0.3, 0.72, 0.3, 0.05, -0.72, 0.72, s * 1.08);
    // aile et passage de roue
    const arc = (r0, r1) => { const sh = new THREE.Shape(); sh.absarc(0, 0.5, r1, 0.05, Math.PI - 0.05, false); sh.absarc(0, 0.5, r0, Math.PI - 0.05, 0.05, true); return sh; };
    l.geo(gr, extrude(arc(0.56, 0.66), 0.34, 0.012, 1, 24), 0, 0, s * 1.08); l.boite(n, 1.2, 0.9, 0.04, 0, 1.02, s * 0.9);
    // rétroviseurs
    l.barre(gr, V(1.12, 2.95, s * 1.2), V(1.36, 2.92, s * 1.5), 0.05, 0.05); l.barre(gr, V(1.24, 2.05, s * 1.2), V(1.36, 2.1, s * 1.5), 0.05, 0.05); l.ronde(gr, 0.13, 0.78, 0.27, 0.05, 1.36, 2.5, s * 1.47); l.boite(M.chrome, 0.01, 0.62, 0.21, 1.293, 2.52, s * 1.47);
    l.ronde(M.clignot, 0.05, 0.04, 0.03, 0.01, 0.9, 1.25, z + s * 0.01);
  }
  // face avant : calandre, pare-chocs, pare-soleil, feux de gabarit
  l.ronde(c, 0.62, 0.7, 2.44, 0.09, 1.16, 0.72, 0); l.ronde(gr, 0.6, 0.2, 2.4, 0.06, 1.15, 0.39, 0);
  for (const z of [-0.85, -0.5, 0.5, 0.85]) l.ronde(M.clignot, 0.08, 0.05, 0.13, 0.02, 0.82, 3.49, z);
  l.boite(n, 0.02, 2.6, 2.2, -0.86, 2.4, 0);
  // --- châssis tracteur
  for (const s of [-1, 1]) { l.boite(M.sombre, 6.7, 0.28, 0.09, -2.1, 0.88, s * 0.4); }
  for (const x of [-1.3, -2.5, -4, -5.3]) l.boite(M.sombre, 0.12, 0.22, 0.8, x, 0.88, 0);
  for (const s of [-1, 1]) {
    l.ronde(M.alu, 1.15, 0.62, 0.62, 0.12, -1.6, 0.68, s * 0.92); for (const x of [-1.95, -1.25]) l.boite(M.galva, 0.05, 0.65, 0.65, x, 0.68, s * 0.92); l.cyl(n, 0.07, 0.05, -1.5, 1.0, s * 1.02);
    for (const x of [-3.3, -4.65]) { const sh = new THREE.Shape(); sh.absarc(0, 0.5, 0.6, 0.35, Math.PI - 0.35, false); sh.absarc(0, 0.5, 0.57, Math.PI - 0.35, 0.35, true); l.geo(n, extrude(sh, 0.62, 0, 1, 20), x, 0, s * 0.93); }
    l.ronde(M.feu, 0.05, 0.13, 0.42, 0.015, -5.48, 0.82, s * 0.85);
  }
  l.cyl(M.galva, 0.09, 1.9, -0.98, 2.0, 0.95, 'y', 16); l.ronde(M.sombre, 0.35, 0.8, 0.45, 0.05, -1.05, 1.45, 0.92);
  for (const z of [-0.12, 0, 0.12]) l.geo(z ? M.rouge : M.jaune, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.9, 1.9, z), V(-1.6, 1.35, z * 2), V(-2.3, 1.5, z), V(-2.7, 1.25, z)]), 20, 0.014, 6));
  l.geo(M.sombre, tour([[0, 0.06], [0.46, 0.06], [0.48, 0], [0, 0]].reverse(), 28), -3.75, 1.05, 0);
  // --- semi porte-conteneur
  const t = std(0x24528a, 0.5, 0.2);
  for (const s of [-1, 1]) {
    for (const [y, h, w] of [[1.13, 0.03, 0.16], [0.72, 0.03, 0.16], [0.92, 0.4, 0.02]]) l.boite(t, 9.6, h, w, -9.9, y, s * 0.5);
    l.boite(t, 2.7, 0.16, 0.16, -3.9, 1.14, s * 0.5); l.barre(t, V(-5.0, 0.85, s * 0.5), V(-5.7, 0.82, s * 0.5), 0.14, 0.3);
    l.ronde(t, 0.12, 0.85, 0.12, 0.01, -6.1, 0.62, s * 0.72); l.boite(t, 0.3, 0.04, 0.3, -6.1, 0.18, s * 0.72);
    for (const x of [-10.9, -12.25, -13.6]) { const sh = new THREE.Shape(); sh.absarc(0, 0.5, 0.58, 0.5, Math.PI - 0.5, false); sh.absarc(0, 0.5, 0.56, Math.PI - 0.5, 0.5, true); l.geo(n, extrude(sh, 0.62, 0, 1, 18), x, 0, s * 0.93); l.boite(M.sombre, 0.12, 0.3, 0.12, x, 0.62, s * 0.45); }
    l.boite(n, 0.02, 0.5, 0.6, -14.35, 0.5, s * 0.92); l.ronde(M.feu, 0.05, 0.14, 0.5, 0.015, -14.86, 0.86, s * 0.85); l.ronde(M.clignot, 0.052, 0.06, 0.5, 0.01, -14.86, 0.75, s * 0.85);
    l.cyl(M.galva, 0.055, 6, -8.4, 0.52, s * 1.12, 'x', 10); l.cyl(M.galva, 0.055, 6, -8.4, 0.82, s * 1.12, 'x', 10); for (const x of [-11.2, -8.4, -5.6]) l.boite(t, 0.06, 0.5, 0.06, Math.max(x, -11.2), 0.82, s * 1.1); // protections latérales
    for (let x = -13.8; x < -3; x += 2.6) l.ronde(M.clignot, 0.09, 0.04, 0.02, 0.006, x, 1.0, s * 0.6);
  }
  for (const x of [-2.72, -5.75, -8.75, -11.7, -14.75]) { l.boite(t, 0.18, 0.14, 2.44, x, 1.19, 0); for (const s of [-1, 1]) if (x === -2.72 || x === -14.75) { l.ronde(M.acier, 0.18, 0.09, 0.16, 0.01, x, 1.22, s * 1.13); l.cyl(M.acier, 0.03, 0.1, x, 1.3, s * 1.13); } }
  l.ronde(t, 0.12, 0.12, 2.4, 0.01, -14.85, 0.52, 0); l.boite(std(0xd9342b, 0.5), 0.01, 0.12, 1.1, -14.92, 0.52, 0);
  l.ronde(M.sombre, 1.3, 0.4, 0.4, 0.03, -7.2, 0.62, 0); l.cyl(M.sombre, 0.17, 0.9, -9.3, 0.66, 0.1, 'x', 18);
  G.add(l.groupe());
  // --- roues
  const f = essieu(false), d = essieu(true), roues = [];
  const pose = (fus, x) => { const g = new THREE.Group(); fus.forEach(([m, q]) => { const k = new THREE.Mesh(q, m); k.castShadow = k.receiveShadow = true; g.add(k); }); g.position.set(x, 0.503, 0); G.add(g); roues.push(g); };
  pose(f, 0); [-3.3, -4.65, -10.9, -12.25, -13.6].forEach((x) => pose(d, x));
  return { groupe: G, rouler: (dist) => roues.forEach((r) => (r.rotation.z = -dist / 0.503)) };
}

/* Transpalette électrique (fourches vers +X) */
export function creerTranspalette() {
  const l = new Lot(), o = std(0xe86f1c, 0.4);
  for (const z of [-0.27, 0.27]) { l.ronde(o, 1.2, 0.05, 0.17, 0.02, 0, 0.085, z); l.cyl(M.noir, 0.04, 0.12, 0.45, 0.045, z, 'z', 14); }
  l.ronde(o, 0.34, 0.62, 0.72, 0.06, -0.8, 0.42, 0); l.ronde(M.sombre, 0.28, 0.16, 0.6, 0.04, -0.8, 0.8, 0); l.ronde(o, 0.12, 1, 0.6, 0.03, -0.64, 0.6, 0);
  l.cyl(M.noir, 0.11, 0.09, -0.85, 0.11, 0, 'z', 18); for (const z of [-0.3, 0.3]) l.cyl(M.noir, 0.06, 0.05, -0.85, 0.06, z, 'z', 14);
  l.barre(M.sombre, V(-0.88, 0.75, 0), V(-1.25, 1.22, 0), 0.045, 0.045); l.geo(M.noir, new THREE.TorusGeometry(0.13, 0.02, 8, 20), -1.3, 1.28, 0, 0, Math.PI / 2, 0); l.ronde(o, 0.08, 0.09, 0.16, 0.02, -1.28, 1.26, 0);
  return l.groupe();
}
