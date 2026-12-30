import * as THREE from 'three';
import { Lot, V, M, std, clamp, doux, lerp, hasard, surface, toile, bruit, grain, relief, extrude, rectRond, poly } from './outils.js';
import { pile, TEINTES, L40, HC } from './conteneur.js';
import { photo, poser, varier, horizon } from './reel.js';
import { ombrer } from './cuit.js';

/* ================= PORTE-CONTENEURS (172 x 30 m, gabarit des navires qui remontent à Douala) ================= */
export const NAV = { L: 172, B: 30, pontCales: 10.45, pas: 13.6, rang: 2.52 };

export function creerNavire(heroZ = 0, heroEtage = 4, calcul = null) { // calcul : ombres préparées dans Blender
  const { L, B, pas, rang } = NAV, G = new THREE.Group(), l = new Lot();
  const blanc = std(0xe7e9e8, 0.5), ocre = std(0x7d3a2b, 0.75), gris = std(0x59636b, 0.7, 0.2), vert = std(0x5d6b66, 0.8);
  const pont = (s) => 8.5 + 3.4 * doux((s - 0.86) / 0.07);
  const bPont = (s) => B / 2 * Math.min(lerp(0.88, 1, doux(s / 0.12)), s < 0.76 ? 1 : Math.pow(1 - Math.pow(clamp((s - 0.76) / 0.24), 2.3), 0.72));
  const bEau = (s) => B / 2 * Math.min(Math.pow(doux(s / 0.3), 0.6), s < 0.64 ? 1 : Math.pow(1 - clamp((s - 0.64) / 0.315), 0.85));
  const elan = (s, y) => 7.5 * doux((s - 0.86) / 0.14) * clamp((y + 1) / 13) + 2.6 * doux((s - 0.93) / 0.07) * clamp((0.2 - y) / 3); // étrave élancée, bulbe sous l'eau
  const coque = (cote) => (u, v) => {
    const s = cote > 0 ? u : 1 - u, h = pont(s), y = -4 + (h + 4) * v;
    const k = Math.pow(clamp((y + 0.5) / (h + 0.5)), s > 0.6 ? 1.5 : 0.8);
    return V((s - 0.5) * L + elan(s, y), y, cote * lerp(bEau(s), bPont(s), k));
  };
  const peinture = std(0xffffff, 0.45, 0.15, { map: toile(4096, 768, (g, w, h) => {
    const Y = (y) => h - (y + 4) / 16 * h;
    g.fillStyle = '#1b3a66'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a3227'; g.fillRect(0, Y(1.5), w, h); g.fillStyle = '#d6d9d9'; g.fillRect(0, Y(1.72), w, 9);
    { const q = hasard(3); for (let x = 0; x < w; x += w / 40) for (const [a, b] of [[1.7, 4], [4, 6.5], [6.5, 12]]) { g.fillStyle = q() < 0.5 ? `rgba(8,14,24,${(q() * 0.2).toFixed(2)})` : `rgba(190,205,220,${(q() * 0.07).toFixed(3)})`; g.fillRect(x, Y(b), w / 40, Y(a) - Y(b)); }
      const e = g.createLinearGradient(0, Y(2.6), 0, Y(1.2)); e.addColorStop(0, 'rgba(70,64,48,0)'); e.addColorStop(0.7, 'rgba(70,64,48,.5)'); e.addColorStop(1, 'rgba(70,64,48,.1)'); g.fillStyle = e; g.fillRect(0, Y(2.6), w, Y(1.2) - Y(2.6)); // trace d'eau
      g.fillStyle = 'rgba(235,238,238,.9)'; g.font = '700 13px Arial'; g.textAlign = 'center'; for (const f of [0.03, 0.5, 0.965]) for (let d = 0; d < 9; d++) g.fillText(String(4 + d * 2), f * w, Y(-1 + d * 0.62)); // tirant d'eau
      for (let k = 0; k < 90; k++) { const x = q() * w, y = lerp(Y(2), 0, q()), n = 20 + q() * 130; g.fillStyle = `rgba(12,20,34,${(q() * 0.3).toFixed(2)})`; g.fillRect(x, y, n, 2 + q() * 5); } }
    const r = hasard(8);
    for (let i = 0; i < 420; i++) { const x = r() * w, y = r() * Y(2), H = 30 + r() * 230, q = g.createLinearGradient(0, y, 0, y + H), a = 0.08 + r() * 0.22; q.addColorStop(0, `rgba(126,72,42,${a})`); q.addColorStop(1, 'rgba(126,72,42,0)'); g.fillStyle = q; g.fillRect(x, y, 1 + r() * 2.5, H); }
    g.strokeStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(i * w / 40, 0); g.lineTo(i * w / 40, h); g.stroke(); } for (const y of [1.5, 4, 6.5]) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(w, Y(y)); g.stroke(); }
    poser(g, 'usure', w, h, 340, 'overlay', 0.75, 256); poser(g, 'coulures', w, h, 300, 'source-over', 0.2, 420);
  }) });
  for (const c of [1, -1]) {
    const g = surface(110, 18, coque(c)), U = g.attributes.uv, P = g.attributes.position;
    for (let i = 0; i < U.count; i++) U.setXY(i, P.getX(i) / L + 0.5, (P.getY(i) + 4) / 16);
    l.geo(peinture, g);
  }
  const tableau = surface(12, 10, (u, v) => { const p = coque(1)(0, v); return V(p.x, p.y, lerp(-p.z, p.z, u)); });
  { const U = tableau.attributes.uv, P = tableau.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, 0.01, (P.getY(i) + 4) / 16); } l.geo(peinture, tableau);
  l.geo(vert, surface(90, 2, (u, v) => V((u - 0.5) * L + elan(u, pont(u)), pont(u) - 0.02, lerp(bPont(u), -bPont(u), v))));
  // pavois avant
  for (const c of [1, -1]) l.geo(peinture, surface(24, 1, (u, v) => { const s = c > 0 ? lerp(0.88, 1, u) : lerp(1, 0.88, u); return V((s - 0.5) * L + elan(s, pont(s) + v * 1.2), pont(s) + v * 1.2, c * bPont(s) * (1 + v * 0.02)); }));
  for (const c of [1, -1]) for (let k = 0; k < 20; k++) { const f = (q) => { const s = lerp(0.88, 0.999, q / 20); return V((s - 0.5) * L + elan(s, pont(s) + 1.2), pont(s) + 1.22, c * bPont(s) * 1.02); }; l.barre(blanc, f(k), f(k + 1), 0.28, 0.08); }
  // garde-corps
  const lisse = (pts, y, h = 1.05, n = 3) => { for (let i = 0; i < pts.length - 1; i++) for (let k = 1; k <= n; k++) l.barre(blanc, V(pts[i][0], y + h * k / n, pts[i][1]), V(pts[i + 1][0], y + h * k / n, pts[i + 1][1]), 0.035, 0.035); pts.forEach((p) => l.boite(blanc, 0.045, h, 0.045, p[0], y + h / 2, p[1])); };
  for (const c of [1, -1]) { const p = []; for (let s = 0.005; s < 0.88; s += 0.012) p.push([(s - 0.5) * L, c * (bPont(s) - 0.25)]); lisse(p, 8.5); }
  // panneaux de cale, surbaux, ponts de saisissage
  const baies = []; for (let i = -3; i <= 5; i++) baies.push(i * pas);
  baies.forEach((x) => {
    const b = 2 * bPont(x / L + 0.5 + 0.03) - 3.2;
    l.boite(gris, 12.6, 1.5, b, x, 9.2, 0); l.ronde(ocre, 12.9, 0.42, b + 0.5, 0.05, x, 10.2, 0);
    for (let z = -Math.floor(b / 5) * 2.5; z <= b / 2; z += 2.5) { l.boite(ocre, 12.9, 0.05, 0.12, x, 10.43, z); }
    const xp = x - pas / 2, w = Math.min(B - 1.5, b + 2.6);
    for (let z = -w / 2; z <= w / 2 + 0.1; z += w / 11) l.boite(blanc, 0.16, 5.2, 0.16, xp, 11.1, z);
    for (const y of [10.9, 13.6]) { l.boite(blanc, 0.75, 0.12, w, xp, y, 0); for (const q of [-0.35, 0.35]) l.boite(blanc, 0.04, 0.04, w, xp + q, y + 1, 0); }
  });
  // château : ponts successifs, passerelle vitrée, ailerons
  const cx = -60.5, vitre = M.verre;
  for (let i = 0; i < 7; i++) {
    const w = i < 2 ? 27 : 22.5 - i * 0.35, d = 12.5 - i * 0.45, y = 8.5 + i * 2.75;
    l.ronde(blanc, d, 2.75, w, 0.08, cx, y + 1.37, 0); l.boite(blanc, d + 1.5, 0.12, w + 1.4, cx - 0.4, y + 2.72, 0);
    const p = [[cx + d / 2 + 0.3, w / 2 + 0.6], [cx - d / 2 - 1.1, w / 2 + 0.6]]; lisse(p, y + 2.78, 1, 2); lisse(p.map((q) => [q[0], -q[1]]), y + 2.78, 1, 2);
    for (let z = -w / 2 + 1.3; z < w / 2 - 0.7; z += 1.75) { l.ronde(vitre, 0.05, 0.82, 0.62, 0.02, cx + d / 2 + 0.005, y + 1.55, z); l.boite(gris, 0.03, 0.9, 0.7, cx + d / 2 - 0.004, y + 1.55, z); }
    for (const s of [-1, 1]) for (let x = -d / 2 + 1.2; x < d / 2 - 0.6; x += 2) l.ronde(vitre, 0.62, 0.8, 0.05, 0.02, cx + x, y + 1.55, s * (w / 2 + 0.004));
    if (i < 6) for (const s of [-1, 1]) l.barre(blanc, V(cx - d / 2 - 0.9, y + 0.1, s * 5), V(cx - d / 2 - 0.9, y + 2.7, s * 8), 0.8, 0.12);
  }
  const yb = 8.5 + 7 * 2.75;
  l.ronde(blanc, 8, 3, 17, 0.1, cx + 0.8, yb + 1.5, 0); l.boite(blanc, 3.4, 0.25, B + 0.6, cx + 2.6, yb + 0.05, 0);
  for (const s of [-1, 1]) { l.boite(blanc, 3.4, 1.15, 0.1, cx + 2.6, yb + 0.7, s * (B / 2 + 0.2)); l.boite(blanc, 0.1, 1.15, 6.8, cx + 4.3, yb + 0.7, s * 11.8); l.boite(blanc, 0.1, 1.15, 6.8, cx + 0.9, yb + 0.7, s * 11.8); }
  l.boite(vitre, 0.12, 1.25, 16.4, cx + 4.83, yb + 1.85, 0); for (let z = -8; z <= 8; z += 1.6) l.boite(blanc, 0.16, 1.3, 0.12, cx + 4.84, yb + 1.85, z);
  for (const s of [-1, 1]) l.boite(vitre, 6, 1.2, 0.1, cx + 1.2, yb + 1.85, s * 8.52);
  l.boite(blanc, 8.8, 0.18, 18, cx + 0.9, yb + 3.05, 0); lisse([[cx + 5, 8.8], [cx - 3, 8.8]], yb + 3.1, 1, 2); lisse([[cx + 5, -8.8], [cx - 3, -8.8]], yb + 3.1, 1, 2);
  l.barre(blanc, V(cx, yb + 3, 0), V(cx, yb + 11, 0), 0.24); l.boite(blanc, 0.3, 0.2, 5, cx, yb + 8, 0); l.boite(blanc, 0.35, 0.25, 3.4, cx + 0.4, yb + 9.2, 0.3, 0, 0.6, 0); l.boite(blanc, 0.3, 0.2, 2.4, cx + 0.4, yb + 6.6, 0, 0, -0.4, 0);
  for (const z of [-5, 5]) l.geo(blanc, new THREE.SphereGeometry(0.8, 20, 14), cx - 1.5, yb + 4.6, z), l.cyl(blanc, 0.18, 1, cx - 1.5, yb + 3.4, z);
  // cheminée
  l.ronde(std(0x1b3f73, 0.5), 5.5, 9.5, 6, 0.4, cx - 11, 8.5 + 15.5, 0); l.ronde(blanc, 6.2, 11, 9, 0.12, cx - 11, 8.5 + 5.5, 0); l.boite(blanc, 5.54, 1.6, 6.04, cx - 11, 8.5 + 17.5, 0);
  for (const [x, z] of [[-10, -1.3], [-10, 1.3], [-12.2, 0]]) l.cyl(M.noir, 0.42, 2.6, cx + x, 8.5 + 21, z, 'y', 18);
  // canot orange
  const can = std(0xea5a1a, 0.45); l.geo(can, surface(18, 12, (u, v) => { const a = v * Math.PI * 2, q = Math.pow(Math.sin(Math.PI * clamp(u, 0.001, 0.999)), 0.4); return V((u - 0.5) * 8.5, 1.35 * q * Math.sin(a), -1.4 * q * Math.cos(a)); }), cx - 20, 14.5, 0, 0, 0, 0.5);
  l.boite(can, 1.8, 0.9, 1.6, cx - 21.8, 14.7, 0, 0, 0, 0.5); l.barre(blanc, V(cx - 17, 14.8, 1.7), V(cx - 24, 11, 1.7), 0.25, 0.3); l.barre(blanc, V(cx - 17, 14.8, -1.7), V(cx - 24, 11, -1.7), 0.25, 0.3); for (const s of [-1.7, 1.7]) { l.boite(blanc, 0.25, 6, 0.25, cx - 17.5, 11.5, s); l.boite(blanc, 0.25, 3, 0.25, cx - 23, 10, s); }
  // plage avant
  l.barre(blanc, V(77, 11.9, 0), V(77, 22, 0), 0.22); l.boite(blanc, 0.2, 0.2, 2.6, 77, 19, 0);
  for (const z of [-2.4, 2.4]) { l.cyl(gris, 0.7, 1.7, 72.5, 12.9, z, 'z', 18); l.ronde(gris, 1.8, 1, 0.6, 0.08, 72.5, 12.4, z + 1.2); }
  for (const c of [1, -1]) { l.ronde(M.noir, 1.5, 2, 0.45, 0.15, 74.6, 7.6, c * (bPont(0.927) * 0.72 + 0.75), 0, c * 0.5, 0); l.barre(M.sombre, V(74.6, 7.4, c * (bPont(0.927) * 0.72 + 1)), V(74.7, 9.2, c * (bPont(0.927) * 0.72 + 1.1)), 0.18); for (const x of [-79, -74, 66, 70]) l.cyl(gris, 0.28, 0.9, x, pont(x / L + 0.5) + 0.45, c * (bPont(x / L + 0.5) - 1.2)); }
  { const q = l.groupe(); if (calcul) q.children.forEach((m, i) => ombrer(m, calcul, 'navire' + i)); G.add(q); }

  // cargaison : 9 baies, jusqu'à 11 rangées ; l'emplacement du conteneur THED reste libre
  const r = hasard(21), liste = [];
  baies.forEach((x, i) => {
    const n = Math.floor((2 * bPont(x / L + 0.5 + 0.04) - 1.6) / rang), haut = i === 3 ? 3 : [3, 5, 5, 3, 4, 5, 5, 4, 3][i];
    for (let k = 0; k < n; k++) { const z = (k - (n - 1) / 2) * rang; let h = haut - (r() < 0.25 ? 1 : 0); if (i === 3) { h = Math.abs(z - heroZ) < 1 ? heroEtage - 1 : 3; }
      for (let y = 0; y < h; y++) liste.push([x + (r() - 0.5) * 0.04, NAV.pontCales + y * (HC + 0.02), z]); }
  });
  G.add(pile(liste, 5, calcul, 'cargaison'));
  return G;
}

/* Peinture industrielle : vraie usure photographiée, coulures de rouille */
const _pu = {}; export const peintUse = (teinte, rouille = 0.22, uvm = 3.2) => (_pu[teinte] ||= (() => { const m = std(0xffffff, 0.52, 0.12, { map: toile(1024, 1024, (g, w, h) => { g.fillStyle = teinte; g.fillRect(0, 0, w, h); poser(g, 'usure', w, h, 1024, 'overlay', rouille > 0.08 ? 0.5 : 0.24); if (rouille > 0.05) poser(g, 'coulures', w, h, 512, 'source-over', rouille); else { const r = hasard(17); for (let k = 0; k < 150; k++) { const x = r() * w, y = r() * h, R = 2 + r() * r() * 26, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(92,50,24,${(0.12 + r() * 0.4).toFixed(2)})`); q.addColorStop(1, 'rgba(92,50,24,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); } for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(80,48,26,${(r() * 0.16).toFixed(2)})`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 30 + r() * 120); } } }, { repete: true }), normalMap: photo('metal-relief', { srgb: false }), normalScale: new THREE.Vector2(0.18, 0.18) }); m.userData.uvm = uvm; return m; })());

/* ================= PORTIQUE DE QUAI ================= */
export function creerPortique({ detail = true, calcul = null } = {}) {
  const G = new THREE.Group(), l = new Lot(), c = peintUse('#dca01c', 0.02, 7), g = M.galva, H = 34, X = 8.6, Z1 = 4, Z2 = 24;
  const lisse = (a, b, h = 1.1) => { const n = Math.max(1, Math.round(a.distanceTo(b) / 2)); for (const k of [0.5, 1]) l.barre(g, a.clone().setY(a.y + h * k), b.clone().setY(b.y + h * k), 0.045, 0.045); for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); l.boite(g, 0.045, h, 0.045, p.x, p.y + h / 2, p.z); } };
  for (const z of [Z1, Z2]) {
    l.ronde(c, 2 * X + 4, 1.5, 1.2, 0.05, 0, 2.6, z);
    for (const s of [-1, 1]) { // chariots de roulement
      const x = s * (X + 0.2); l.ronde(c, 5, 0.7, 0.7, 0.05, x, 1.55, z);
      for (const q of [-1.5, 1.5]) { l.ronde(c, 2.5, 0.65, 0.62, 0.05, x + q, 0.95, z); for (const w of [-0.65, 0.65]) l.cyl(M.acier, 0.36, 0.16, x + q + w, 0.36, z, 'z', 20); l.ronde(M.sombre, 0.5, 0.4, 0.4, 0.04, x + q, 1.1, z + 0.5); }
      l.ronde(M.orange, 0.4, 0.4, 0.5, 0.05, x + s * 3.1, 1.2, z);
      l.ronde(c, 1.25, H - 3, 1.35, 0.06, s * X, 3 + (H - 3) / 2, z);
      for (let y = 9; y < H; y += 6) l.boite(c, 1.33, 0.1, 1.43, s * X, y, z);
    }
    l.ronde(c, 2 * X, 1.6, 1.1, 0.05, 0, H - 0.4, z);
  }
  l.ronde(c, 2 * X, 1.3, 1, 0.05, 0, 17, Z2); // entretoise côté terre
  for (const s of [-1, 1]) {
    l.ronde(c, 1.1, 1.5, Z2 - Z1, 0.05, s * X, 17, (Z1 + Z2) / 2);
    l.barre(c, V(s * X, 17.4, Z1 + 0.4), V(s * X, H - 1, Z2 - 0.4), 0.7, 0.7); l.ronde(c, 1, 1.4, Z2 - Z1, 0.05, s * X, H - 0.4, 14);
    l.boite(g, 1, 0.06, Z2 - Z1, s * (X + 1.05), 17.8, 14); lisse(V(s * (X + 1.5), 17.8, Z1), V(s * (X + 1.5), 17.8, Z2));
    // poutres et flèche
    l.ronde(c, 1.15, 2, 76, 0.05, s * 3.3, H + 1.6, -1); l.boite(M.acier, 0.14, 0.16, 75.6, s * 2.65, H + 0.75, -1);
    for (let z = -37; z < 36; z += 3.6) l.boite(c, 1.22, 2.04, 0.08, s * 3.3, H + 1.6, z);
    l.boite(g, 0.85, 0.05, 75, s * 4.4, H + 2.3, -1); lisse(V(s * 4.8, H + 2.32, -38), V(s * 4.8, H + 2.32, 36));
    l.barre(c, V(s * X, H, Z1), V(s * 3, H + 21, Z1 + 1), 0.95, 0.95); l.barre(c, V(s * X, H, Z2), V(s * 3, H + 21, Z1 + 1.6), 0.7, 0.7);
    for (const z of [-15, -34]) for (const q of [-0.13, 0.13]) l.barre(M.acier, V(s * 3.1 + q, H + 20.6, Z1 + 1), V(s * 3.3 + q, H + 2.6, z), 0.075);
    for (const q of [-0.13, 0.13]) l.barre(M.acier, V(s * 3.1 + q, H + 20.6, Z1 + 1.4), V(s * 3.3 + q, H + 2.6, 34), 0.075);
  }
  l.ronde(c, 7.6, 1.1, 1.1, 0.05, 0, H + 21, Z1 + 1); l.ronde(c, 9.6, 0.8, 0.8, 0.05, 0, H + 11, Z1 + 0.6);
  for (const z of [-38.5, -26, -13, 36.5]) l.ronde(c, 7.8, 1.1, 0.9, 0.05, 0, H + 2, z);
  // salle des machines
  l.ronde(M.blanc, 8.4, 4.4, 10, 0.08, 0, H + 5, 28.5); l.boite(c, 8.9, 0.25, 10.6, 0, H + 2.75, 28.5); l.boite(M.galva, 8.7, 0.2, 10.3, 0, H + 7.3, 28.5);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { l.boite(M.sombre, 0.06, 1, 1.3, s * 4.22, H + 5.6, 25 + i * 2.4); for (let k = 0; k < 6; k++) l.boite(M.galva, 0.08, 0.04, 1.3, s * 4.25, H + 5.2 + k * 0.16, 25 + i * 2.4); }
  if (detail) for (const s of [-1, 1]) for (const [z, y] of [[Z1, 11], [Z1, 17.9], [Z1, 26], [Z2, 26]]) { // paliers de visite et échelles sur les pieds
    const x = s * X, a = 1.75; for (const [dx, dz, w, d] of [[0, -1.25, 2 * a, 0.9], [0, 1.25, 2 * a, 0.9], [-1.2, 0, 0.95, 1.7], [1.2, 0, 0.95, 1.7]]) l.boite(g, w, 0.06, d, x + dx, y, z + dz); for (const y2 of [0.5, 1.05]) { for (const e of [-1, 1]) { l.boite(c, 2 * a, 0.05, 0.05, x, y + y2, z + e * 1.7); l.boite(c, 0.05, 0.05, 3.4, x + e * a, y + y2, z); } } for (const i of [-1, 0, 1]) for (const e of [-1, 1]) { l.boite(c, 0.05, 1.05, 0.05, x + i * a, y + 0.53, z + e * 1.7); if (!i) l.boite(c, 0.05, 1.05, 0.05, x + e * a, y + 0.53, z); }
    if (z === Z1) { const h = y === 11 ? 7 : y === 17.9 ? 6.9 : 8.1, yb = y - h; for (const e of [-0.24, 0.24]) l.boite(c, 0.05, h + 1, 0.05, x + s * 0.85, yb + h / 2 + 0.5, z + e); for (let k = 0; k < h / 0.35; k++) l.boite(c, 0.03, 0.03, 0.48, x + s * 0.85, yb + k * 0.35, z); }
  }
  for (const z of [Z1, Z2]) for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) l.boite(k % 2 ? M.jaune : M.noir, 0.32, 0.72, 0.02, s * (X + 0.2) - 0.8 + k * 0.32, 1.55, z - 0.36); for (const y of [4.2, H - 2]) for (const q of [-0.45, 0, 0.45]) { l.boite(M.galva, 0.09, 0.09, 1.44, s * X + q, y, z); } }
  if (detail) { // escalier en zigzag + projecteurs
    let y = 3.4; for (let i = 0; y < H - 1; i++, y += 3) { const a = i % 2, z = [Z2 - 3.4, Z2 - 0.4], q = -X - 1.4; l.barre(g, V(q, y, z[a]), V(q, y + 3, z[1 - a]), 0.8, 0.1); for (const e of [-0.4, 0.4]) { l.barre(g, V(q + e, y + 1, z[a]), V(q + e, y + 4, z[1 - a]), 0.04, 0.04); } for (let k = 0; k < 11; k++) l.boite(g, 0.8, 0.03, 0.26, q, y + 0.14 + k * 0.272, lerp(z[a], z[1 - a], k / 10.4)); l.boite(g, 1.9, 0.07, 1.1, q + 0.4, y + 3, z[1 - a] + (a ? -0.5 : 0.5)); }
    for (const s of [-1, 1]) for (const z of [-30, -8, 12, 30]) { l.ronde(M.sombre, 0.5, 0.35, 0.3, 0.03, s * 4.6, H + 0.4, z, 0.5, 0, 0); l.boite(std(0xfff4d6, 0.3, 0, { emissive: 0xffe2a4, emissiveIntensity: 1.2 }), 0.42, 0.03, 0.24, s * 4.6, H + 0.22, z + 0.06, 0.5, 0, 0); }
  }
  { const q = l.groupe(); if (calcul) q.children.forEach((m, i) => ombrer(m, calcul, (detail ? 'grue' : 'grueb') + i)); G.add(q); }

  // chariot + cabine
  const chariot = new THREE.Group(), t = new Lot();
  t.ronde(c, 5, 0.5, 5.2, 0.05, 0, H + 1.1, 0); for (const s of [-1, 1]) for (const z of [-2, 2]) t.cyl(M.acier, 0.32, 0.16, s * 2.62, H + 1.1, z, 'x', 18);
  for (const s of [-1, 1]) for (const z of [-1.1, 1.1]) t.cyl(M.sombre, 0.42, 0.22, s * 1.7, H + 0.7, z, 'x', 20);
  t.boite(c, 0.25, 1.8, 0.25, 2.2, H, 3.2); t.boite(c, 0.25, 1.8, 0.25, 0.9, H, 3.2);
  t.ronde(M.blanc, 2.2, 0.9, 2.3, 0.06, 1.6, H - 3, 3.6); t.ronde(M.verre, 2.12, 1.35, 2.22, 0.06, 1.6, H - 1.95, 3.6); t.ronde(M.blanc, 2.25, 0.25, 2.35, 0.05, 1.6, H - 1.15, 3.6); for (const a of [-1, 1]) for (const b of [-1, 1]) t.boite(M.blanc, 0.09, 1.5, 0.09, 1.6 + a * 1.05, H - 1.95, 3.6 + b * 1.1);
  chariot.add(t.groupe()); G.add(chariot);

  // palonnier télescopique 40 pieds (origine : dessus du conteneur)
  const pal = new THREE.Group(), p = new Lot(), j = std(0xe86f1c, 0.45, 0.1);
  p.ronde(j, 5.4, 0.42, 1.5, 0.04, 0, 0.72, 0); for (const z of [-0.45, 0.45]) p.ronde(M.galva, 11.7, 0.26, 0.24, 0.02, 0, 0.6, z);
  for (const s of [-1, 1]) { p.ronde(j, 0.36, 0.36, 2.42, 0.03, s * (L40 / 2 - 0.12), 0.32, 0); p.barre(j, V(s * 5.2, 0.55, 0.4), V(s * 5.95, 0.4, 1), 0.16, 0.18); p.barre(j, V(s * 5.2, 0.55, -0.4), V(s * 5.95, 0.4, -1), 0.16, 0.18);
    for (const z of [-1, 1]) { p.boite(M.acier, 0.2, 0.16, 0.2, s * (L40 / 2 - 0.12), 0.09, z * 1.13); p.cyl(M.chrome, 0.045, 0.14, s * (L40 / 2 - 0.12), -0.01, z * 1.13); p.barre(j, V(s * (L40 / 2 - 0.4), 0.3, z * 1.2), V(s * (L40 / 2 - 0.42), -0.32, z * 1.36), 0.22, 0.03); } }
  p.ronde(j, 3, 0.3, 1.1, 0.04, 0, 1.25, 0); for (const s of [-1, 1]) { p.cyl(M.sombre, 0.4, 0.2, s * 1.1, 1.65, -0.32, 'x', 22); p.cyl(M.sombre, 0.4, 0.2, s * 1.1, 1.65, 0.32, 'x', 22); p.ronde(j, 0.5, 0.55, 0.9, 0.04, s * 1.1, 1.45, 0); }
  p.ronde(M.sombre, 1.4, 0.5, 0.7, 0.04, 0, 1.6, 0);
  pal.add(p.groupe()); G.add(pal);
  const cables = []; const cg = new THREE.CylinderGeometry(0.028, 0.028, 1, 6);
  for (const s of [-1, 1]) for (const z of [-0.72, 0.72]) for (const e of [-0.07, 0.07]) { const m = new THREE.Mesh(cg, M.cable); m.userData = { x: s * 1.1 + e, z }; G.add(m); cables.push(m); }
  const regler = (z, y) => { // z du chariot, y du dessus du conteneur tenu
    chariot.position.z = z; pal.position.set(0, y, z); const a = y + 1.6, h = H + 0.7 - a;
    cables.forEach((m) => { m.scale.y = h; m.position.set(m.userData.x, a + h / 2, z + m.userData.z); });
  };
  regler(-6, 24);
  return { groupe: G, regler, palonnier: pal };
}

/* ================= QUAI, TERRE-PLEIN, MER ================= */
export function matBeton(teinte = '#8f8c86', pas = 10, fonce = 0.5) {
  const n = 1024, H = bruit(512, [[4, 1], [11, 0.8], [40, 0.6], [150, 0.5]], 12);
  const m = std(0xffffff, 0.9, 0, { map: toile(n, n, (g) => {
    g.fillStyle = teinte; g.fillRect(0, 0, n, n); poser(g, 'beton', n, n, 512, 'hard-light', 0.55); const r = hasard(6);
    for (let i = 0; i < 26; i++) { const x = r() * n, y = r() * n, R = 14 + r() * 60, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(30,28,26,${0.08 + r() * 0.2})`); q.addColorStop(1, 'rgba(30,28,26,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    g.strokeStyle = `rgba(35,33,30,${fonce})`; g.lineWidth = 3; for (const k of [0, 512]) { g.beginPath(); g.moveTo(k + 1, 0); g.lineTo(k + 1, n); g.moveTo(0, k + 1); g.lineTo(n, k + 1); g.stroke(); }
    for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(30,30,30,${0.05 + r() * 0.08})`; g.lineWidth = 10 + r() * 12; const y = r() * n; g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); }
    grain(g, n, n, H, 512, 0.34);
  }, { repete: true, aniso: 16 }) });
  m.userData.uvm = pas; return varier(m, 0.171, 0.6);
}

/* Mer : photo du ciel en reflet, et vrai reflet du navire et des grues (image rendue depuis sous l'eau) */
export function creerMer(couleur = 0x2f3a36, refletVrai = true) {
  const n = 256, H = bruit(n, [[5, 1], [13, 0.7], [31, 0.45], [70, 0.22]], 77), nm = relief(H, n, 5);
  const m = std(couleur, 0.2, 0, { normalMap: nm, envMapIntensity: refletVrai ? 0.25 : 1.15 }), u = { value: 0 }, uR = { value: null }, uM = { value: new THREE.Matrix4() }, uF = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = u; s.uniforms.uR = uR; s.uniforms.uM = uM; s.uniforms.uF = uF;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMer;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMer = (modelMatrix * vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMer; uniform float uT, uF; uniform sampler2D uR; uniform mat4 uM; vec2 ondeMer;')
      .replace('#include <opaque_fragment>', `if (uF > .5) { vec4 q = uM * vec4(vMer.x, -3., vMer.y, 1.); float pf = 1. / (1. + length(vViewPosition) * .012); vec2 e = q.xy / q.w + ondeMer * vec2(.03, .085); float co = max(dot(normalize(vViewPosition), normal), 0.); float fr = .1 + .82 * pow(1. - co, 3.2);
        vec3 r1 = texture2D(uR, clamp(e, .002, .998)).rgb * .5 + texture2D(uR, clamp(e + ondeMer * vec2(.0, .05), .002, .998)).rgb * .5; outgoingLight = mix(outgoingLight, r1 * 1.15, fr); }
#include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', `
        vec2 a = texture2D(normalMap, vMer*.052 + vec2(uT*.011, uT*.006)).xy*2.-1.;
        vec2 b = texture2D(normalMap, vMer.yx*.021 - vec2(uT*.005, uT*.008)).xy*2.-1.;
        vec2 c = texture2D(normalMap, vMer*.0062 + uT*.0012).xy*2.-1.;
        float d = 1./(1.+length(vViewPosition)*.0035);
        vec2 e4 = texture2D(normalMap, vMer*.19 - vec2(uT*.03, uT*.021)).xy*2.-1., w = (a*.5 + b*.45 + e4*.55*d)*d + c*.2; ondeMer = w;
        normal = normalize((viewMatrix * vec4(normalize(vec3(w.x*.32, 1., w.y*.32)), 0.)).xyz);`);
  };
  const me = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), m); me.rotation.x = -Math.PI / 2; me.receiveShadow = true;
  me.geometry.setAttribute('uv', me.geometry.attributes.uv); const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 0 }), vc = new THREE.PerspectiveCamera(), N = V(0, 1, 0), a = V(), b = V(), rot = new THREE.Matrix4(), pl = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4();
  let tour = 0; const refleter = (R, scene, cam, dome) => { // caméra symétrique sous la surface, coupée au niveau de l'eau
    if (!refletVrai || (++tour % 2 && uF.value)) return; const y = me.position.y, W = Math.round(R.domElement.width * 0.36), H2 = Math.round(R.domElement.height * 0.36); if (rt.width !== W || rt.height !== H2) rt.setSize(W, H2);
    cam.updateMatrixWorld(); rot.extractRotation(cam.matrixWorld); vc.position.copy(cam.position); vc.position.y = 2 * y - cam.position.y; a.set(0, 0, -1).applyMatrix4(rot).add(cam.position); a.y = 2 * y - a.y; b.set(0, 1, 0).applyMatrix4(rot); b.y *= -1; b.negate(); vc.up.copy(b).negate(); vc.lookAt(a); vc.updateMatrixWorld();
    const p = vc.projectionMatrix.copy(cam.projectionMatrix), E = p.elements; E[8] *= -1; vc.projectionMatrixInverse.copy(p).invert();
    uM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(p).multiply(vc.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(N, a.set(0, y + 0.02, 0)).applyMatrix4(vc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); q.set((Math.sign(cp.x) + E[8]) / E[0], (Math.sign(cp.y) + E[9]) / E[5], -1, (1 + E[10]) / E[14]); cp.multiplyScalar(2 / cp.dot(q)); E[2] = cp.x; E[6] = cp.y; E[10] = cp.z + 1; E[14] = cp.w;
    const maj = R.shadowMap.needsUpdate; me.visible = false; dome.material.uniforms.uLin.value = 1; R.setRenderTarget(rt); R.clear(); R.render(scene, vc); R.setRenderTarget(null); dome.material.uniforms.uLin.value = 0; me.visible = true; R.shadowMap.needsUpdate = false; if (!maj) R.shadowMap.needsUpdate = false; uR.value = rt.texture; uF.value = 1;
  };
  return { mesh: me, temps: u, refleter, cible: refletVrai ? rt : null };
}

export function creerTerrePlein(calcul = null) {
  const G = new THREE.Group(), l = new Lot(), bet = matBeton('#98948c', 12), bl = std(0xe4e2da, 0.8), ja = std(0xe0a92a, 0.8);
  l.boite(bet, 700, 6, 420, 0, -3, 210); l.boite(std(0x7a766f, 0.95), 700, 0.5, 1.2, 0, 0.05, 0.55);
  for (let x = -120; x <= 120; x += 12) { // défenses, bollards
    l.ronde(M.noir, 2.2, 3, 0.5, 0.1, x, -1.6, -1.2); l.cyl(M.noir, 0.55, 0.9, x, -1.6, -0.5, 'z', 18);
    l.cyl(ja, 0.24, 0.55, x + 6, 0.5, 0.8, 'y', 18, 0.2); l.geo(ja, new THREE.SphereGeometry(0.3, 16, 8), x + 6, 0.8, 0.8, 0, 0, 0, V(1.25, 0.5, 1));
  }
  for (const z of [4, 24]) for (const e of [-0.2, 0.2]) l.boite(e < 0 ? M.sombre : M.acier, 300, 0.05, 0.09, 0, 0.01, z + (e < 0 ? 0 : 0));
  for (const z of [7.2, 11.1, 15, 18.9]) l.boite(bl, 260, 0.012, 0.16, 0, 0.006, z);
  // zone de visite : marquage au sol
  const x0 = 11, z0 = 27.5, z1 = 44; for (const z of [z0, z1]) l.boite(ja, 2 * x0, 0.014, 0.22, 0, 0.007, z); for (const x of [-x0, x0]) l.boite(ja, 0.22, 0.014, z1 - z0, x, 0.007, (z0 + z1) / 2);
  // mâts d'éclairage
  for (const [x, z] of [[-34, 48], [34, 48], [-90, 60], [90, 60], [-34, 120], [50, 120]]) { l.cyl(M.galva, 0.32, 30, x, 15, z, 'y', 14, 0.16); l.boite(M.sombre, 3, 0.2, 0.2, x, 29.5, z); for (const q of [-1.2, -0.4, 0.4, 1.2]) l.ronde(M.sombre, 0.5, 0.3, 0.5, 0.03, x + q, 29.3, z - 0.3, 0.5); l.ronde(std(0xb9b5ab, 0.9), 1.6, 1, 1.6, 0.05, x, 0.5, z); }
  const fixe = l.groupe(); G.add(fixe);
  fixe.children.find((m) => m.material === bet).castShadow = false;
  // parc à conteneurs
  const r = hasard(44), li = [];
  for (let b = -7; b <= 7; b++) for (let k = 0; k < 6; k++) for (const Z of [58, 92]) { const h = 1 + Math.floor(r() * 4.2); for (let y = 0; y < h; y++) li.push([b * 13.4 + (b > 0 ? 3 : b < 0 ? -3 : 0) + (r() - 0.5) * 0.1, y * (HC + 0.01), Z + k * 2.75]); }
  G.add(pile(li, 9, calcul, 'parc'));
  // hangars au loin
  const h = new Lot(), t1 = std(0xb9bfc2, 0.7, 0.2), t2 = std(0x7d8d99, 0.7, 0.2);
  for (const [x, w, z] of [[-130, 80, 165], [-30, 90, 172], [80, 70, 165]]) { h.boite(t1, w, 10, 36, x, 5, z); h.geo(t2, extrude(poly([[-19, 0], [19, 0], [0, 4.5]]), w + 1), x, 10, z, 0, Math.PI / 2); for (let i = -w / 2 + 6; i < w / 2; i += 9) h.boite(M.sombre, 4.5, 5, 0.1, x + i, 2.5, z - 18.05); }
  G.add(h.groupe({ ombre: false }), horizon({ R: 760, tuile: 210, haut: 26, y: -4, teinte: 0x7d6a5e }));
  return G;
}
