import * as THREE from 'three';
import { Lot, V, M, std, surface, tour, clamp, lerp, doux, hasard, toile, grain, bruit, extrude, poly } from './outils.js';

/* Avion-cargo biréacteur gros-porteur (gabarit 777F), nez vers +X, porte cargo latérale à gauche (-Z).
   y = 0 au sol ; axe du fuselage à AXE. */
import { poser, photo } from './reel.js';
import { ombrer } from './cuit.js';
import { peintUse } from './port.js';
export const AXE = 5.75, PORTE_X = -8.9, SEUIL = AXE - 0.3;
const R = 3.1, LON = 62;

const rayon = (d) => (d < 9.5 ? R * Math.pow(1 - Math.pow(1 - d / 9.5, 2.1), 0.6) : d > 38 ? R * lerp(1, 0.1, Math.pow((d - 38) / 24, 1.55)) : R);
const axeY = (d) => (d < 9.5 ? -0.95 * Math.pow(1 - d / 9.5, 1.9) : d > 38 ? 2.55 * Math.pow((d - 38) / 24, 1.7) : 0);
const peau = (d, a, e = 0) => { const r = rayon(d) + e; return V(LON / 2 - d, AXE + axeY(d) + r * Math.cos(a), r * Math.sin(a)); }; // a : 0 = dessus, >pi = gauche

function profil(corde, ep, n = 20) { // profil d'aile fermé, bord de fuite -> extrados -> bord d'attaque -> intrados
  const o = [], y = (x) => 5 * ep * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4), cam = (x) => 0.018 * Math.sin(Math.PI * x);
  for (let i = 0; i <= n; i++) { const x = 0.5 + 0.5 * Math.cos(Math.PI * i / n); o.push([-x * corde, (cam(x) + y(x)) * corde]); }
  for (let i = 1; i <= n; i++) { const x = 0.5 - 0.5 * Math.cos(Math.PI * i / n); o.push([-x * corde, (cam(x) - y(x)) * corde]); }
  return o;
}
function voilure(sections, place) { // sections : {e: position, x: bord d'attaque, c: corde, h, ep}
  const P = sections.map((s) => profil(s.c, s.ep)), n = P[0].length - 1;
  return surface(n, sections.length - 1, (u, v) => { const j = Math.round(v * (sections.length - 1)), s = sections[j], p = P[j][Math.round((1 - u) * n)]; return place(s.x + p[0], s.h + p[1], s.e); });
}

/* tôles : joints, rivets, coulures d'huile et de pluie */
function toles(g, w, h, X, Yv) {
  const r = hasard(44); g.save();
  for (let d = 3.2; d < 61; d += 1.3) for (let a = 0.25; a < 6.2; a += 0.52) { const k = r(); g.fillStyle = k < 0.5 ? `rgba(60,66,72,${(0.09 * r()).toFixed(3)})` : `rgba(255,255,255,${(0.03 * r()).toFixed(3)})`; g.fillRect(X(d), Yv(a + 0.52), X(1.3), Yv(0) - Yv(0.52)); }
  for (let k = 0; k < 900; k++) { // coulures le long des flancs, plus denses vers le ventre
    const s = r() < 0.5 ? 1 : -1, a = 1.5 + r() * r() * 1.5, L = 0.15 + r() * 0.75, y = Yv(s > 0 ? a : 6.2832 - a), dy = (Yv(0) - Yv(L)) * (s > 0 ? -1 : 1), x = X(3 + r() * 57), q = g.createLinearGradient(0, y, 0, y + dy); q.addColorStop(0, `rgba(66,54,42,${(0.07 + r() * 0.2).toFixed(2)})`); q.addColorStop(1, 'rgba(66,54,42,0)'); g.fillStyle = q; g.fillRect(x, Math.min(y, y + dy), 1 + r() * 3.5, Math.abs(dy)); }
  g.strokeStyle = 'rgba(48,54,60,.42)'; g.lineWidth = 1.5; for (let d = 3.2; d < 61; d += 2.6) { g.beginPath(); g.moveTo(X(d), 0); g.lineTo(X(d), h); g.stroke(); } g.lineWidth = 1.2; for (let a = 0.25; a < 6.2; a += 0.52) { g.beginPath(); g.moveTo(X(3.2), Yv(a)); g.lineTo(w, Yv(a)); g.stroke(); }
  g.fillStyle = 'rgba(40,46,52,.34)'; for (let d = 3.2; d < 61; d += 2.6) for (let y = 4; y < h; y += 9) { g.fillRect(X(d) - 5, y, 1.6, 1.6); g.fillRect(X(d) + 4, y, 1.6, 1.6); } for (let a = 0.25; a < 6.2; a += 0.52) for (let x = X(3.2); x < w; x += 11) g.fillRect(x, Yv(a) + 4, 1.6, 1.6);
  poser(g, 'usure', w, h, 1024, 'overlay', 0.55); poser(g, 'coulures', w, h, 700, 'source-over', 0.1); g.restore();
}
const _voil = () => std(0xffffff, 0.38, 0.35, { map: toile(1024, 1024, (g, w, h) => { // aile : u = corde (extrados puis intrados), v = envergure
  const r = hasard(8); g.fillStyle = '#b4babd'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 64) { g.fillStyle = `rgba(${r() < 0.5 ? '40,46,52' : '255,255,255'},${(r() * 0.1).toFixed(3)})`; g.fillRect(x, y, 64, 32); }
  g.fillStyle = '#d9dddf'; g.fillRect(w * 0.44, 0, w * 0.12, h); g.strokeStyle = 'rgba(44,50,56,.45)'; g.lineWidth = 1.5; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (const x of [0.09, 0.17, 0.26, 0.35, 0.44, 0.56, 0.65, 0.74, 0.83, 0.91]) { g.beginPath(); g.moveTo(x * w, 0); g.lineTo(x * w, h); g.stroke(); }
  g.lineWidth = 4; g.strokeStyle = 'rgba(20,24,28,.6)'; for (const x of [0.13, 0.87]) { g.beginPath(); g.moveTo(x * w, h * 0.08); g.lineTo(x * w, h * 0.8); g.stroke(); } for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(50,42,34,${(r() * 0.2).toFixed(2)})`; g.fillRect(r() * w, r() * h, 30 + r() * 120, 1 + r() * 2.5); }
  poser(g, 'usure', w, h, 512, 'overlay', 0.5); }) });
const affiner = (S, n) => S.flatMap((a, i) => { const b = S[i + 1]; return b ? Array.from({ length: n }, (_, k) => Object.fromEntries(Object.keys(a).map((q) => [q, lerp(a[q], b[q], k / n)]))) : [a]; });

export function creerAvion(calcul) { // calcul : ombres préparées dans Blender (assets/reel/avion.bin)
  const G = new THREE.Group(), l = new Lot(), gris = std(0xc9ced2, 0.4, 0.3), blanc = std(0xe2e1dc, 0.36, 0.05, { map: photo('usure') }), voil = _voil(), bleu = std(0x12315f, 0.32, 0.05);
  // --- fuselage : stations serrées au nez, alignées sur la porte cargo
  const D = []; for (let i = 0; i <= 22; i++) D.push(9.5 * Math.pow(i / 22, 1.7)); for (let d = 10.4; d < 37.6; d += 1.15) D.push(d); D.push(38.04, 38.9, 39.9, 40.9, 41.76); for (let d = 42.7; d < 61.6; d += 0.95) D.push(d); D.push(62);
  D[0] = 0.0001; const i0 = D.indexOf(38.04), i1 = D.indexOf(41.76), NV = 80, j0 = 59, j1 = 73;
  const f = (dMin) => (u, v) => peau(D[Math.round(u * (D.length - 1))], v * Math.PI * 2, dMin);
  const peinture = std(0xffffff, 0.3, 0.06, { map: toile(4096, 1024, (g, w, h) => {
    const X = (d) => d / LON * w, Yv = (a) => h - a / (2 * Math.PI) * h; g.fillStyle = '#e6e5e0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9fa5a9'; g.fillRect(0, Yv(Math.PI + 0.72), w, Yv(Math.PI - 0.72) - Yv(Math.PI + 0.72)); // ventre
    for (const s of [1, -1]) { // bandeau bleu vers la dérive
      const y = (a) => Yv(s > 0 ? a : 2 * Math.PI - a);
      g.fillStyle = '#12315f'; g.beginPath(); g.moveTo(X(41), y(2.4)); g.bezierCurveTo(X(46), y(2.1), X(47), y(0.8), X(51), y(0)); g.lineTo(w, y(0)); g.lineTo(w, y(Math.PI)); g.lineTo(X(41), y(Math.PI)); g.fill();
      g.fillStyle = '#4aa8e0'; g.beginPath(); g.moveTo(X(39.4), y(2.4)); g.bezierCurveTo(X(44.6), y(2.1), X(45.6), y(0.8), X(49.6), y(0)); g.lineTo(X(50.4), y(0)); g.bezierCurveTo(X(46.4), y(0.8), X(45.4), y(2.1), X(40.4), y(2.4)); g.fill();
      g.strokeStyle = 'rgba(60,70,80,.55)'; g.lineWidth = 2.5; g.strokeRect(X(7.6), Math.min(y(1.0), y(1.75)), X(1.1), Math.abs(y(1.75) - y(1.0)));
    }
    toles(g, w, h, X, Yv);
  }) });
  const coque = surface(D.length - 1, NV, f(0), (i, j) => i >= i0 && i < i1 && j >= j0 && j < j1), U = coque.attributes.uv, P = coque.attributes.position;
  for (let i = 0; i < U.count; i++) U.setX(i, (LON / 2 - P.getX(i)) / LON);
  l.geo(peinture, coque);
  // intérieur visible par la porte
  const int = std(0xb9c2c6, 0.8, 0, { emissive: 0xffe0b0, emissiveIntensity: 0.09 });
  { const g = surface(1, 40, (u, v) => { const a = 4.55 + 3.45 * v; return V(lerp(4, -11.8, u), AXE + 2.95 * Math.cos(a), 2.95 * Math.sin(a)); }); const k = int.clone(); k.side = THREE.DoubleSide;
    const g2 = surface(1, 24, (u, v) => { const a = 0.05 + 1.65 * v; return V(lerp(4, -11.8, u), AXE + 2.95 * Math.cos(a), 2.95 * Math.sin(a)); }); l.geo(k, g2);
    for (const x of [4, -11.8]) l.cyl(int, 2.72, 0.04, x, AXE, 0, 'x', 40); l.boite(std(0x7d868c, 0.5, 0.6), 15.7, 0.1, 5.7, -3.9, SEUIL - 0.05, 0); for (let z = -2.6; z < 2.7; z += 0.65) l.boite(M.alu, 15.6, 0.03, 0.09, -3.9, SEUIL + 0.015, z); g.dispose(); }
  { const a0 = j0 / NV * Math.PI * 2, a1 = j1 / NV * Math.PI * 2, bord = std(0x59636b, 0.6, 0.3); // encadrement
    for (const d of [38.04, 41.76]) for (let k = 0; k < 14; k++) l.barre(bord, peau(d, lerp(a0, a1, k / 14), -0.05), peau(d, lerp(a0, a1, (k + 1) / 14), -0.05), 0.1, 0.14); for (const a of [a0, a1]) l.barre(bord, peau(38, a, -0.05), peau(41.8, a, -0.05), 0.12, 0.12); }
  // vitrage du poste de pilotage
  const vitre = (d0, d1, a0, a1, d2 = d0, d3 = d1) => { for (const s of [1, -1]) l.geo(M.verre, surface(5, 6, (u, v) => { const q = s > 0 ? u : 1 - u, a = lerp(a0, a1, v), d = lerp(lerp(d0, d2, v), lerp(d1, d3, v), q); return peau(d, s * a, 0.012); })); };
  vitre(2.55, 3.75, 0.05, 0.62, 2.5, 3.72); vitre(2.52, 3.75, 0.69, 1.06, 2.75, 3.85); vitre(2.95, 3.9, 1.1, 1.34, 3.25, 4.0);
  // --- ailes
  const ailes = [[2, 7.4, 13.6, -1.75, 0.13], [3.2, 6.6, 12.6, -1.62, 0.13], [9.8, 1.9, 8.4, -0.95, 0.115], [20, -4.6, 5.4, 0.35, 0.105], [28.4, -10, 2.9, 1.5, 0.1], [31.2, -12.7, 1.4, 1.95, 0.09], [32.3, -14.4, 0.4, 2.15, 0.08]].map(([e, x, c, h, ep]) => ({ e, x, c, h: h + AXE, ep }));
  const aile = voilure(affiner(ailes, 5), (x, y, e) => V(x, y, e));
  for (const s of [1, -1]) {
    l.geo(voil, aile, 0, 0, 0, 0, 0, 0, V(1, 1, s));
    for (const [z, x, y, L] of [[6.2, -4.6, -1.75, 4.2], [13.4, -6.2, -0.95, 3.6], [18, -8, -0.4, 3], [22.6, -10, 0.25, 2.5]]) l.geo(gris, new THREE.SphereGeometry(1, 14, 10), x, AXE + y, s * z, 0, 0, 0.04, V(L / 2, 0.26, 0.24));
    const emp = voilure([[0.5, -21.4, 6.6, 1.7, 0.1], [10.6, -28.6, 2.4, 2.75, 0.09]].map(([e, x, c, h, ep]) => ({ e, x, c, h: h + AXE, ep })).reduce((a, b, i, t) => i ? affiner(t, 6) : a, null), (x, y, e) => V(x, y, e)); l.geo(voil, emp, 0, 0, 0, 0, 0, 0, V(1, 1, s));
    // réacteur
    const X = 6.6, Y = AXE - 2.85, Z = s * 9.7;
    l.geo(blanc, tour([[1.3, -3.7], [1.5, -3.1], [1.78, -1.9], [1.95, -0.3], [1.97, 1.2], [1.9, 2.5], [1.84, 2.95]], 48), X, Y, Z, 0, 0, -Math.PI / 2);
    l.geo(M.chrome, tour([[1.84, 2.95], [1.78, 3.22], [1.69, 3.32], [1.6, 3.24], [1.56, 2.95]], 48), X, Y, Z, 0, 0, -Math.PI / 2);
    l.geo(M.sombre, tour([[1.56, 2.95], [1.6, 1.6]], 48), X, Y, Z, 0, 0, -Math.PI / 2);
    l.geo(M.sombre, tour([[1.6, 1.3], [0, 1.31]], 40), X, Y, Z, 0, 0, -Math.PI / 2); l.geo(M.sombre, tour([[0.95, -3.5], [1.3, -3.7]], 36), X, Y, Z, 0, 0, -Math.PI / 2);
    l.geo(M.acier, tour([[0, -5.6], [0.32, -5], [0.62, -4.2], [0.95, -4], [1.02, -3.4]], 36), X, Y, Z, 0, 0, -Math.PI / 2);
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; l.geo(std0(), pale(), X + 1.62, Y, Z, a, 0, 0); }
    l.geo(M.sombre, tour([[0.5, 1.5], [0.42, 1.85], [0.24, 2.15], [0, 2.3]], 28), X, Y, Z, 0, 0, -Math.PI / 2); l.geo(blanc, new THREE.TorusGeometry(0.2, 0.025, 6, 18, 4), X + 2.12, Y, Z, 0, Math.PI / 2);
    l.geo(blanc, extrude(poly([[2.2, 1.6], [-3.6, 1.2], [-6.4, 1.9], [-2.2, 2.35], [1.2, 2.2]]), 0.42, 0.12, 2), X, Y, Z);
    // train principal (bogies à 6 roues)
    const zt = s * 5.4; l.cyl(M.galva, 0.17, 3.2, -4.6, 2.5, zt, 'y', 16); l.barre(M.galva, V(-4.6, 2.2, zt), V(-3, 4, zt - s * 1.4), 0.1); l.ronde(M.galva, 3.2, 0.24, 0.24, 0.05, -4.6, 0.68, zt); l.boite(blanc, 1.8, 2, 0.06, -4.6, 3, zt + s * 0.62);
    for (const dx of [-1.45, 0, 1.45]) for (const q of [-0.55, 0.55]) pneuAvion(l, -4.6 + dx, 0.66, zt + q, 0.66, 0.48);
  }
  // dérive
  const derive = voilure([[0, -18.6, 9.6, 0, 0.1], [1, -20.5, 8.5, 0, 0.1], [9.9, -28.2, 3.7, 0, 0.09]].map(([e, x, c, h, ep]) => ({ e, x, c, h, ep })), (x, y, e) => V(x, AXE + 3 + e * 1.02, -y)); l.geo(bleu, derive);
  l.geo(bleu, extrude(poly([[-14, 2.95], [-19, 4.1], [-24, 4.1], [-24, 2.6]]), 0.3, 0.1, 2), 0, AXE, 0);
  // carénage, train avant, antennes
  l.geo(gris, new THREE.SphereGeometry(1, 28, 16), 0.2, AXE - 1.95, 0, 0, 0, 0, V(9.5, 1.65, 3.3));
  l.cyl(M.galva, 0.11, 2.6, 22.4, 1.9, 0, 'y', 14); l.barre(M.galva, V(22.4, 1.6, 0), V(24, 2.9, 0), 0.07); for (const z of [-0.36, 0.36]) pneuAvion(l, 22.4, 0.54, z, 0.54, 0.36); for (const z of [-0.6, 0.6]) l.boite(blanc, 2.2, 0.8, 0.04, 22.6, 2.5, z);
  for (const [x, y] of [[14, 3.2], [2, 3.2]]) l.geo(blanc, extrude(poly([[0, 0], [-0.6, 0], [-0.75, 0.45], [-0.4, 0.45]]), 0.06), x, AXE + y - 0.15, 0);
  const coq = l.groupe(); if (calcul) coq.children.forEach((m, i) => ombrer(m, calcul, i)); G.add(coq);
  // porte cargo relevée
  const pl = new Lot(), a0 = j0 / NV * Math.PI * 2, a1 = j1 / NV * Math.PI * 2, char = peau(39.9, a1);
  pl.geo(blanc, surface(4, 14, (u, v) => peau(lerp(38.06, 41.74, u), lerp(a0, a1, v), 0.01).sub(char))); pl.geo(gris, surface(4, 14, (u, v) => peau(lerp(41.74, 38.06, u), lerp(a0, a1, v), -0.16).sub(char)));
  for (let k = 0; k < 5; k++) for (let i = 0; i < 13; i++) { const d = lerp(38.2, 41.6, k / 4); pl.barre(gris, peau(d, lerp(a0, a1, i / 13), -0.18).sub(char), peau(d, lerp(a0, a1, (i + 1) / 13), -0.18).sub(char), 0.08, 0.1); }
  const porte = new THREE.Group(); porte.add(pl.groupe()); porte.position.copy(char); G.add(porte);
  return { groupe: G, porte: (t) => (porte.rotation.x = t * 2.25) };
}
let _s0, _pale; const std0 = () => (_s0 ||= std(0x6d757c, 0.35, 0.8, { side: THREE.DoubleSide }));
const pale = () => (_pale ||= surface(3, 6, (u, v) => { const r = lerp(0.45, 1.56, v), t = lerp(0.9, 0.35, v), w = (u - 0.5) * lerp(0.3, 0.5, v); return V(w * Math.sin(t) * 1.2, r, w * Math.cos(t)); }));
function pneuAvion(l, x, y, z, r, w) {
  l.geo(M.caoutchouc, tour([[r * 0.55, -w / 2], [r * 0.86, -w / 2], [r * 0.98, -w * 0.36], [r, -w * 0.15], [r, w * 0.15], [r * 0.98, w * 0.36], [r * 0.86, w / 2], [r * 0.55, w / 2]], 28), x, y, z, Math.PI / 2);
  l.cyl(M.galva, r * 0.56, w * 0.8, x, y, z, 'z', 22); l.cyl(M.sombre, r * 0.2, w * 0.9, x, y, z, 'z', 14);
}

/* ---------- Unités de chargement ---------- */
let _net;
export function creerULD(graine = 1) {
  _net ||= std(0xffffff, 0.6, 0, { map: photo('filet') });
  const l = new Lot(), H = 2.35; l.ronde(M.alu, 3.18, 0.05, 2.44, 0.02, 0, 0.03, 0);
  const g = extrude(poly([[-1.16, 0], [1.16, 0], [1.16, H - 0.5], [0.8, H], [-0.8, H], [-1.16, H - 0.5]]), 3.0, 0.05, 2), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { if (Math.abs(n.getZ(i)) > 0.7) u.setXY(i, p.getX(i) / 3 + 0.5, p.getY(i) / 2.4); else u.setXY(i, p.getZ(i) / 3 + 0.5, Math.abs(n.getY(i)) > 0.6 ? p.getX(i) / 2.4 : p.getY(i) / 2.4); }
  l.geo(_net, g, 0, 0.06, 0, 0, Math.PI / 2); for (const x of [-1.4, -0.5, 0.5, 1.4]) for (const s of [-1, 1]) l.boite(M.jaune, 0.05, H - 0.5, 0.012, x, H / 2 - 0.2, s * 1.168);
  return l.groupe();
}
export function creerAKE() { // conteneur aérien aluminium à pan coupé
  const l = new Lot(), t = toileAlu(); l.geo(t, extrude(poly([[-1.0, 0.06], [-0.56, 0.06], [1.0, 0.06], [1.0, 1.6], [-1.0, 1.6], [-1.0, 0.62]]), 1.5, 0.02, 1)); for (const z of [-0.74, 0.74]) { l.boite(M.galva, 2.04, 0.07, 0.05, 0, 0.09, z); l.boite(M.galva, 2.04, 0.06, 0.05, 0, 1.58, z); l.boite(M.galva, 0.06, 1.5, 0.05, 1, 0.83, z); l.boite(M.galva, 0.06, 1.5, 0.05, 0.05, 0.83, z); l.boite(M.galva, 0.06, 1, 0.05, -1, 1.1, z); }
  return l.groupe();
}
let _al; const toileAlu = () => { if (!_al) { _al = std(0xc9ced1, 0.34, 0.75); } return _al; };

/* ---------- Plateforme élévatrice ---------- */
export function creerElevateur() {
  const G = new THREE.Group(), b = new Lot(), j = peintUse('#c9c8c0', 0.12, 5), o = M.jaune;
  b.ronde(j, 3.9, 0.5, 8.2, 0.05, 0, 0.75, 0); for (const x of [-1.6, 1.6]) for (const z of [-3, 3]) { b.geo(M.caoutchouc, tour([[0.25, -0.17], [0.42, -0.17], [0.48, -0.1], [0.48, 0.1], [0.42, 0.17], [0.25, 0.17]], 24), x * 1.12, 0.48, z, 0, 0, Math.PI / 2); b.cyl(M.galva, 0.26, 0.26, x * 1.12, 0.48, z, 'x', 18); }
  for (const x of [-1.96, 1.96]) b.boite(o, 0.02, 0.1, 8, x, 0.93, 0);
  for (const s of [-1, 1]) { b.barre(o, V(2.3, 0.35, -3.6 + s * 0.24), V(2.3, 1.05, -3.6 + s * 0.24), 0.022); } for (let k = 0; k < 9; k++) b.boite(M.sombre, 0.012, 0.045, 0.86, 3.256, 1.08 + k * 0.07, 3); for (let k = 0; k < 9; k++) b.boite(M.sombre, 0.8, 0.045, 0.012, 2.65, 1.08 + k * 0.07, 2.345); for (const z of [-4.12, 4.12]) for (const x of [-1.5, 1.5]) b.ronde(M.feu, 0.22, 0.1, 0.03, 0.01, x, 0.8, z);
  b.ronde(j, 1.2, 0.8, 1.3, 0.06, 2.65, 1.35, 3); b.boite(M.galva, 0.05, 1.1, 0.05, 2.15, 2.2, 2.4); b.boite(M.galva, 0.05, 1.1, 0.05, 3.2, 2.2, 2.4); b.ronde(M.sombre, 0.5, 0.5, 0.5, 0.05, 2.65, 1.95, 3.2); b.ronde(M.sombre, 0.4, 0.4, 0.12, 0.03, 2.65, 2.05, 2.5);
  G.add(b.groupe());
  const plat = new THREE.Group(), p = new Lot(); p.ronde(j, 3.7, 0.3, 7.2, 0.04, 0, -0.2, 0); for (let z = -3.4; z <= 3.4; z += 0.31) p.cyl(M.galva, 0.05, 3.4, 0, -0.02, z, 'x', 10); for (const s of [-1, 1]) { p.boite(o, 0.1, 0.14, 7.2, s * 1.85, 0.0, 0); for (let z = -3.4; z <= 3.5; z += 1.7) p.barre(o, V(s * 1.95, -0.1, z), V(s * 1.95, 0.98, z), 0.026); for (const y of [0.5, 0.98]) p.barre(o, V(s * 1.95, y, -3.4), V(s * 1.95, y, 3.4), 0.026); for (const z of [-3.62, 3.62]) p.boite(M.noir, 3.7, 0.2, 0.05, 0, -0.18, z); }
  p.ronde(j, 3.4, 0.1, 1.5, 0.03, 0, -0.06, 4.2); plat.add(p.groupe()); G.add(plat);
  const bras = [], bg = new Lot().ronde(j, 0.16, 0.24, 6.4, 0.03, 0, 0, 0).groupe();
  for (const s of [-1.35, 1.35]) for (const k of [1, -1]) { const m = bg.clone(); m.position.x = s + k * 0.1; m.userData.k = k; G.add(m); bras.push(m); }
  return { groupe: G, monter: (y) => { plat.position.y = y; const h = Math.max(0.3, y - 1.35); bras.forEach((m) => { m.position.y = 1.0 + h / 2; m.rotation.x = m.userData.k * Math.asin(clamp(h / 6.4)); }); } };
}
