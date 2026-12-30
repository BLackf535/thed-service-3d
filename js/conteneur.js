import { ombrerPile } from './cuit.js';
import * as THREE from 'three';
import { Lot, V, M, std, tole, onde, toile, relief, bruit, grain, hasard, extrude, rectRond, boiteRonde } from './outils.js';
import { photo, poser } from './reel.js';

/* Conteneurs ISO aux cotes réelles : 12,192 / 6,058 x 2,438 m, haut 2,896 (High Cube) ou 2,591 m.
   Les portes sont côté -X. Origine : centre, au sol. */
export const LARG = 2.438, HC = 2.896, STD = 2.591, L40 = 12.192, L20 = 6.058;

let H512;
const usure = () => (H512 ||= bruit(512, [[6, 1], [19, 0.7], [64, 0.5], [190, 0.35]], 5));

function peintureParoi(L, haut, couleur, logo, clair) {
  const W = L > 8 ? 2048 : 1024, h = 480, px = W / L;
  return toile(W, h, (g) => {
    g.fillStyle = couleur; g.fillRect(0, 0, W, h);
    const encre = clair ? '#0b2c5c' : '#ffffff';
    if (logo) {
      const d = h * 0.72, x0 = L > 8 ? 1.0 * px : 0.55 * px;
      g.globalAlpha = 0.95;
      if (clair) { g.drawImage(logo.couleur, x0, h * 0.14, d, d); } else g.drawImage(logo.blanc, x0, h * 0.14, d, d);
      g.fillStyle = encre; g.textBaseline = 'alphabetic';
      if (L > 8) {
        g.font = `800 ${h * 0.335}px "Plus Jakarta Sans", Arial, sans-serif`; g.fillText('THED SERVICE', x0 + d + 0.45 * px, h * 0.56);
        g.font = `600 ${h * 0.105}px "Plus Jakarta Sans", Arial, sans-serif`; g.fillText('TRANSIT  •  DOUANE  •  LOGISTIQUE', x0 + d + 0.5 * px, h * 0.76);
      } else {
        g.font = `800 ${h * 0.235}px "Plus Jakarta Sans", Arial, sans-serif`; g.fillText('THED', x0 + d + 0.25 * px, h * 0.46); g.fillText('SERVICE', x0 + d + 0.25 * px, h * 0.72);
      }
      g.font = `700 ${h * 0.06}px Arial, sans-serif`; g.textAlign = 'right'; g.fillText('THDU 237 000 1', W - 0.35 * px, h * 0.12); g.fillText(L > 8 ? '45G1' : '22G1', W - 0.35 * px, h * 0.2); g.textAlign = 'left';
      g.globalAlpha = 1;
    }
    // vie du métal : coulures, rayures, poussière au bas
    const r = hasard(Math.round(L * 10));
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = r() < 0.6 ? 0 : r() * h, l = 30 + r() * 190, gr = g.createLinearGradient(0, y, 0, y + l), a = (0.05 + r() * 0.13) * (clair ? 0.45 : 1);
      gr.addColorStop(0, `rgba(70,44,28,${a})`); gr.addColorStop(1, 'rgba(70,44,28,0)'); g.fillStyle = gr; g.fillRect(x, y, 1 + r() * 5, l);
    }
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '215,220,225' : '45,30,22'},${0.1 + r() * 0.25})`; g.lineWidth = 0.6 + r(); g.beginPath(); const x = r() * W, y = h * (0.15 + r() * 0.8); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 150, y + (r() - 0.5) * 14); g.stroke(); }
    const bas = g.createLinearGradient(0, h * 0.72, 0, h); bas.addColorStop(0, 'rgba(96,82,66,0)'); bas.addColorStop(1, 'rgba(96,82,66,.3)'); g.fillStyle = bas; g.fillRect(0, 0, W, h);
    poser(g, 'usure', W, h, 480, 'overlay', clair ? 0.3 : 0.7); poser(g, 'coulures', W, h, 512, 'source-over', clair ? 0.05 : 0.17, 480);
  });
}

const etiquette = (w, h, f, plus = {}) => { const t = toile(w, h, f); return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, ...plus }); };

/* Coin ISO : pièce moulée avec ses trous oblongs */
let coinGeo;
function coin() {
  if (coinGeo) return coinGeo;
  const l = new Lot(), a = 0.178, h = 0.118, b = 0.162, e = 0.028, ac = M.acier; // clé unique : la matière est remplacée ensuite
  const plaque = (w, H, tw, th) => { const s = rectRond(w, H, 0.008); s.holes.push(rectRond(tw, th, Math.min(tw, th) * 0.48)); return extrude(s, e, 0.004, 1, 6); };
  const cote = plaque(a, h, 0.079, 0.051), bout = plaque(b, h, 0.079, 0.051), haut = plaque(a, b, 0.124, 0.063);
  l.geo(ac, cote, 0, 0, b / 2 - e / 2); l.geo(ac, cote, 0, 0, -b / 2 + e / 2);
  l.geo(ac, bout, a / 2 - e / 2, 0, 0, 0, Math.PI / 2); l.geo(ac, bout, -a / 2 + e / 2, 0, 0, 0, Math.PI / 2);
  l.geo(ac, haut, 0, h / 2 - e / 2, 0, -Math.PI / 2); l.geo(ac, haut, 0, -h / 2 + e / 2, 0, -Math.PI / 2);
  return (coinGeo = l.fusions()[0][1]);
}

/* type : 'dry' | 'reefer' */
export function creerConteneur({ L = L40, H = HC, couleur = '#1a4f88', logo = null, type = 'dry', matieres } = {}) {
  const frigo = type === 'reefer', W = LARG, x0 = -L / 2, x1 = L / 2, z1 = W / 2;
  const peint = std(couleur, 0.5, 0.15), dedans = std(frigo ? 0xd9dde0 : 0xa9aeb0, 0.75, 0.1, { side: THREE.BackSide });
  const cadre = new Lot(), G = new THREE.Group();
  const paroiMat = std(0xffffff, frigo ? 0.38 : 0.5, 0.12, { map: peintureParoi(L, H, couleur, logo, frigo) });
  const hautRail = H - 0.06, yP = 0.165, hP = H - 0.06 - 0.03 - yP;

  // montants, longerons, traverses
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (L / 2 - 0.089), z = sz * (z1 - 0.081);
    cadre.geo(peint, coin(), x, 0.059, z); cadre.geo(peint, coin(), x, H - 0.059, z);
    cadre.ronde(peint, 0.12, H - 0.236, 0.13, 0.012, sx * (L / 2 - 0.066), H / 2, sz * (z1 - 0.071));
    cadre.boite(peint, 0.05, H - 0.236, 0.07, sx * (L / 2 - 0.15), H / 2, sz * (z1 - 0.045));
  }
  for (const s of [-1, 1]) {
    cadre.boite(peint, L - 0.35, 0.155, 0.045, 0, 0.0925, s * (z1 - 0.03));
    cadre.boite(peint, L - 0.35, 0.012, 0.1, 0, 0.02, s * (z1 - 0.07));
    cadre.ronde(peint, L - 0.35, 0.06, 0.06, 0.008, 0, hautRail + 0.01, s * (z1 - 0.034));
    cadre.boite(peint, 0.11, 0.13, W - 0.3, s * (L / 2 - 0.06), 0.09, 0);
    cadre.boite(peint, 0.11, 0.11, W - 0.3, s * (L / 2 - 0.06), H - 0.06, 0);
  }
  for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.305) cadre.boite(M.sombre, 0.045, 0.12, W - 0.1, x, 0.09, 0);
  if (L < 8) for (const s of [-1, 1]) for (const z of [-1, 1]) cadre.boite(M.noir, 0.36, 0.115, 0.012, s * 1.03, 0.085, z * (z1 - 0.004)); // passages de fourches
  // plancher
  const bois = matieres?.plancher || matPlancher();
  if (frigo) { cadre.boite(M.alu, L - 0.2, 0.02, W - 0.12, 0, 0.16, 0); for (let z = -1.1; z <= 1.1; z += 0.07) cadre.boite(M.alu, L - 0.9, 0.03, 0.02, -0.2, 0.18, z); } else cadre.boite(bois, L - 0.16, 0.028, W - 0.12, 0, 0.158, 0);
  const base = cadre.groupe(); G.add(base);

  // parois latérales (tôle ondulée, extérieur peint + intérieur gris)
  const prof = frigo ? onde(L - 0.35, 0.36, 0.008, 0.6, 0.08) : onde(L - 0.35, 0.278, 0.036);
  const parois = [1, -1].map((s) => {
    const g = new THREE.Group(), t = tole(prof, hP); t.translate(-(L - 0.35) / 2, 0, 0);
    const e = new THREE.Mesh(t, paroiMat), i = new THREE.Mesh(t, dedans); i.position.z = frigo ? -0.07 : -0.004;
    [e, i].forEach((m) => { m.castShadow = m.receiveShadow = true; g.add(m); });
    g.position.set(0, yP, s * (z1 - 0.012)); if (s < 0) g.rotation.y = Math.PI;
    const pivot = new THREE.Group(); pivot.add(g); G.add(pivot); return pivot;
  });

  // toit
  const toit = new THREE.Group();
  { const p = onde(L - 0.24, 0.209, 0.02, 0.35, 0.15), t = tole(p, W - 0.12); t.rotateX(-Math.PI / 2); t.translate(-(L - 0.24) / 2, 0, (W - 0.12) / 2);
    const matToit = peint.clone(); matToit.side = THREE.DoubleSide;
    const m = new THREE.Mesh(t, matToit); m.position.y = H - 0.012; m.castShadow = m.receiveShadow = true; toit.add(m);
    if (frigo) { const d = new THREE.Mesh(new THREE.BoxGeometry(L - 0.7, 0.06, W - 0.2), std(0xd9dde0, 0.7)); d.position.y = H - 0.09; toit.add(d); }
    G.add(toit); }

  // face avant (+X)
  const avant = new THREE.Group();
  if (frigo) avant.add(groupeFroid(W, H)); else {
    const t = tole(onde(W - 0.3, 0.25, 0.045), hP); t.translate(-(W - 0.3) / 2, 0, 0);
    const e = new THREE.Mesh(t, peint), i = new THREE.Mesh(t, dedans); [e, i].forEach((m) => { m.castShadow = m.receiveShadow = true; m.rotation.y = Math.PI / 2; m.position.set(L / 2 - 0.03, yP, 0); avant.add(m); });
  }
  G.add(avant);

  // portes (deux vantaux, charnières sur les montants)
  const lp = (W - 0.26) / 2, hp = H - 0.3, matMarq = marquages(L, H, frigo);
  const portes = [1, -1].map((s) => {
    const p = new Lot(), sg = (v) => -s * v; // le vantail part du montant (z = s*…) vers le centre
    const zc = sg(lp / 2);
    const bx = 0; // plan de la porte ; extérieur côté -x
    // cadre du vantail
    for (const e of [0.05, lp - 0.05]) p.ronde(peint, 0.05, hp, 0.1, 0.008, bx, hp / 2, sg(e));
    for (const y of [0.06, hp - 0.06]) p.ronde(peint, 0.05, 0.12, lp - 0.02, 0.008, bx, y, zc);
    // panneau embouti (cinq creux horizontaux)
    const ph = hp - 0.24, pr = tole(onde(ph, ph / 5, 0.034, 0.3, 0.07), lp - 0.18);
    // profil le long de x -> le dresser à la verticale, normale vers -x
    const m = new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(-1, 0, 0)); // x->y, y->z, z->-x
    const T = pr.clone().applyMatrix4(m); if (m.determinant() < 0) T.index.array.reverse();
    p.geo(peint, T, bx - 0.012, 0.12, zc - (lp - 0.18) / 2);
    p.boite(frigo ? std(0xd9dde0, 0.7) : dedansPlat(), 0.006, hp - 0.02, lp - 0.03, bx + 0.028, hp / 2, zc);
    // joint
    for (const z of [0.004, lp - 0.004]) p.boite(M.caoutchouc, 0.06, hp, 0.012, bx + 0.004, hp / 2, sg(z));
    for (const y of [-0.004, hp + 0.004]) p.boite(M.caoutchouc, 0.06, 0.014, lp, bx + 0.004, y, zc);
    // barres de verrouillage, cames, guides, poignées
    const barre = [0.27, lp - 0.2];
    barre.forEach((d, k) => {
      const z = sg(d), xb = bx - 0.062;
      p.cyl(M.galva, 0.017, hp + 0.17, xb, hp / 2, z, 'y', 14);
      for (const y of [0.12, hp * 0.27, hp * 0.5, hp * 0.75, hp - 0.12]) { p.ronde(M.galva, 0.05, 0.055, 0.105, 0.008, bx - 0.05, y, z); for (const b of [-1, 1]) p.cyl(M.acier, 0.008, 0.012, bx - 0.079, y, z + b * 0.038, 'x', 6); }
      for (const [y, q] of [[-0.075, 1], [hp + 0.075, -1]]) { p.ronde(M.acier, 0.05, 0.035, 0.07, 0.006, xb, y, z); p.boite(M.acier, 0.05, 0.022, 0.028, xb + 0.012, y + q * 0.02, z + 0.034); p.boite(peint, 0.045, 0.06, 0.13, bx - 0.028, y - q * 0.01, z); }
      const yh = 1.0 + (k ? 0.12 : 0), dir = sg(k ? -1 : 1) * 1, lh = 0.47; // poignée repliée contre la porte
      p.barre(M.galva, V(xb - 0.012, yh, z), V(xb - 0.012, yh, z + dir * lh), 0.012, 0.034);
      p.ronde(M.galva, 0.03, 0.06, 0.05, 0.006, xb - 0.008, yh, z);
      p.ronde(M.galva, 0.03, 0.09, 0.07, 0.006, bx - 0.05, yh, z + dir * (lh - 0.06)); // loquet
      p.cyl(M.acier, 0.012, 0.03, xb - 0.02, yh, z + dir * (lh - 0.06), 'x', 8);
    });
    // charnières
    for (let i = 0; i < 4; i++) { const y = 0.22 + i * (hp - 0.44) / 3; p.ronde(M.acier, 0.035, 0.09, 0.13, 0.006, bx - 0.034, y, sg(0.03)); p.cyl(M.acier, 0.016, 0.11, bx - 0.036, y, sg(-0.035), 'y', 10); }
    const g = p.groupe();
    const e = new THREE.Mesh(new THREE.PlaneGeometry(lp - 0.12, hp - 0.12), matMarq[s > 0 ? 0 : 1]); e.rotation.y = -Math.PI / 2; e.position.set(bx - 0.0265, hp / 2, zc); e.renderOrder = 1; g.add(e);
    const pivot = new THREE.Group(); pivot.position.set(x0 + 0.045, 0.15, s * (z1 - 0.13)); pivot.add(g); G.add(pivot);
    pivot.userData.sens = s; return pivot;
  });
  const ouvrir = (t, max = 2.4) => portes.forEach((p) => (p.rotation.y = p.userData.sens * t * max));
  return { groupe: G, base, parois, toit, avant, portes, ouvrir, L, H };
}
let _dp; const dedansPlat = () => (_dp ||= std(0xa9aeb0, 0.75, 0.1));

function marquages(L, H, frigo) {
  const c = frigo ? '#16273f' : '#f4f7fa';
  const lignes = (g, x, y, l, t, gras = 600) => { g.font = `${gras} ${t}px Arial, sans-serif`; l.forEach((s, i) => { g.textAlign = 'left'; g.fillText(s[0], x, y + i * t * 1.32); if (s[1]) { g.textAlign = 'right'; g.fillText(s[1], x + 278, y + i * t * 1.32); } }); g.textAlign = 'left'; };
  const gauche = etiquette(512, 1200, (g) => { // vantail côté +z
    g.fillStyle = c; g.save(); g.translate(256, 0);
    g.restore(); g.fillStyle = '#d9dde0'; g.fillRect(170, 930, 130, 170); g.fillStyle = '#23303f'; g.font = '700 12px Arial'; g.fillText('CSC', 180, 950); for (let i = 0; i < 9; i++) g.fillRect(180, 962 + i * 14, 60 + (i * 37) % 50, 4);
  });
  const droite = etiquette(512, 1200, (g) => {
    g.fillStyle = c; g.font = '700 56px Arial'; g.fillText('THDU', 134, 110); g.fillText('237 000', 134, 176); g.lineWidth = 4; g.strokeStyle = c; g.strokeRect(358, 128, 46, 58); g.fillText('1', 365, 176);
    g.fillText(L > 8 ? (frigo ? '45R1' : '45G1') : '22G1', 134, 246);
    lignes(g, 134, 330, L > 8 ? [['MAX. GROSS', '32 500 KG'], ['TARE', '3 800 KG'], ['NET', '28 700 KG'], ['CU. CAP.', '76,4 M³']] : [['MAX. GROSS', '30 480 KG'], ['TARE', '2 200 KG'], ['NET', '28 280 KG'], ['CU. CAP.', '33,2 M³']], 23);
    if (H > 2.7) { g.fillStyle = '#f0b323'; g.fillRect(134, 500, 150, 100); g.fillStyle = '#111'; g.font = '800 40px Arial'; g.fillText('2.9 m', 152, 545); g.font = '700 24px Arial'; g.fillText('HIGH CUBE', 142, 582); }
  });
  return [gauche, droite];
}

function groupeFroid(W, H) { // groupe frigorifique en façade
  const l = new Lot(), x = 0, bl = std(0xe6eaec, 0.42, 0.1);
  l.boite(bl, 0.05, H - 0.3, W - 0.3, x - 0.32, H / 2, 0);
  l.ronde(bl, 0.28, 0.75, W - 0.34, 0.02, x - 0.16, H - 0.6, 0);
  for (const z of [-0.5, 0.5]) { l.cyl(M.sombre, 0.27, 0.02, x - 0.012, H - 0.6, z, 'x', 32); for (let r = 0.06; r < 0.28; r += 0.05) l.geo(M.galva, new THREE.TorusGeometry(r, 0.005, 5, 32), x + 0.004, H - 0.6, z, 0, Math.PI / 2); for (let a = 0; a < 4; a++) l.boite(M.galva, 0.006, 0.55, 0.01, x + 0.004, H - 0.6, z, a * Math.PI / 4); }
  l.boite(M.noir, 0.04, 1.35, W - 0.4, x - 0.26, 0.98, 0);
  l.cyl(M.acier, 0.16, 0.6, x - 0.12, 0.5, -0.55, 'z', 20); l.cyl(M.galva, 0.1, 0.72, x - 0.1, 0.42, 0.4, 'z', 18);
  l.ronde(bl, 0.2, 0.75, 0.6, 0.015, x - 0.12, 1.2, 0.68); l.ronde(M.noir, 0.02, 0.12, 0.26, 0.005, x - 0.015, 1.38, 0.68);
  l.ronde(bl, 0.18, 0.4, 0.5, 0.015, x - 0.12, 1.35, -0.7);
  for (let i = 0; i < 5; i++) l.barre(i % 2 ? M.cable : M.galva, V(x - 0.14, 0.45 + i * 0.05, -0.3), V(x - 0.12, 1.4, -0.35 + i * 0.13), 0.014);
  for (let y = 0.35; y < 1.6; y += 0.09) l.boite(M.galva, 0.01, 0.012, 0.9, x - 0.23, y, 0);
  const g = l.groupe(); g.position.x = L40 / 2 - 0.02; return g;
}

/* ---------- Matières bois / carton ---------- */
let _pl, _bo, _ca;
export const matPlancher = () => { if (!_pl) { _pl = std(0xffffff, 0.8, 0, { map: photo('planches') }); _pl.userData.uvm = 1.6; } return _pl; };
export const matBois = () => (_bo ||= std(0xffffff, 0.85, 0, { userData: { uvm: 0.5 }, map: toile(256, 256, (g, w, h) => {
  g.fillStyle = '#c39a66'; g.fillRect(0, 0, w, h); const r = hasard(9); for (let k = 0; k < 130; k++) { g.strokeStyle = `rgba(105,66,30,${r() * 0.24})`; g.lineWidth = 0.5 + r() * 1.6; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + r() * 10 - 5, 170, y + r() * 10 - 5, w, y); g.stroke(); } for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(80,45,18,.45)'; g.beginPath(); g.ellipse(r() * w, r() * h, 6, 4, 0, 0, 7); g.fill(); }
}, { repete: true }) }));
export const matCarton = () => (_ca ||= std(0xffffff, 0.82, 0, { map: toile(512, 512, (g, w, h) => {
  g.fillStyle = '#a87a4a'; g.fillRect(0, 0, w, h); const r = hasard(31); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,58,28' : '235,200,150'},${r() * 0.1})`; g.fillRect(r() * w, r() * h, 20 + r() * 60, 1); }
  poser(g, 'usure', w, h, 512, 'soft-light', 0.8);
  g.fillStyle = 'rgba(196,164,112,.7)'; g.fillRect(0, h * 0.44, w, h * 0.12); g.strokeStyle = 'rgba(70,42,18,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  g.fillStyle = '#f5f3ee'; g.fillRect(320, 330, 140, 100); g.fillStyle = '#222'; for (let x = 332; x < 446; x += 3 + r() * 5) g.fillRect(x, 342, 1 + r() * 3, 44); g.fillRect(332, 396, 90, 4); g.fillRect(332, 408, 60, 4);
  g.strokeStyle = '#4a2f17'; g.lineWidth = 5; g.strokeRect(50, 340, 60, 74); g.beginPath(); g.moveTo(80, 402); g.lineTo(80, 356); g.moveTo(66, 372); g.lineTo(80, 354); g.lineTo(94, 372); g.stroke(); g.strokeRect(126, 340, 60, 74); g.beginPath(); g.arc(156, 368, 14, 0, Math.PI); g.moveTo(156, 382); g.lineTo(156, 402); g.moveTo(144, 402); g.lineTo(168, 402); g.stroke();
}) }));

let _pi, _mb; const matPile = () => (_pi ||= std(0xffffff, 0.42, 0, { map: photo('cartons') })), memoBoite = () => (_mb ||= new THREE.BoxGeometry(1, 1, 1)); // pile de cartons filmés photographiée
/* Palette bois 1,2 x 1,0 et son chargement : 'cartons' | 'sacs' | 'futs' */
export function palette(sorte = 'cartons', graine = 1) {
  const l = new Lot(), b = matBois(), r = hasard(graine);
  for (let i = 0; i < 7; i++) l.boite(b, 1.2, 0.02, 0.1, 0, 0.134, -0.45 + i * 0.15);
  for (const x of [-0.53, 0, 0.53]) { l.boite(b, 0.1, 0.02, 1, x, 0.113, 0); l.boite(b, 0.1, 0.02, 1, x, 0.01, 0); for (const z of [-0.43, 0, 0.43]) l.boite(b, 0.13, 0.085, 0.13, x, 0.0625, z); }
  if (sorte === 'bloc') l.geo(matPile(), memoBoite(), 0, 0.9, 0, 0, 0, 0, V(1.16, 1.5, 0.96));
  else if (sorte === 'cartons') {
    const m = graine % 2 ? 1 : -1; l.geo(matPile(), memoBoite(), 0, 0.955, 0, 0, m > 0 ? 0 : Math.PI, 0, V(1.16, 1.62, 0.98)); l.boite(matCarton(), 1.17, 0.012, 0.99, 0, 1.768, 0);
  } else if (sorte === 'sacs') {
    const toileSac = matSac();
    const s = boiteRonde(0.61, 0.165, 0.49, 0.078, 3);
    for (let y = 0; y < 7; y++) for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { const t = y % 2; l.geo(toileSac, s, (-0.29 + i * 0.58) * (t ? 0.98 : 1), 0.225 + y * 0.142, -0.245 + k * 0.49, (r() - 0.5) * 0.05, (r() - 0.5) * 0.1, (r() - 0.5) * 0.05); }
  } else {
    const f = tour0(), coul = [std(0x0c5a9e, 0.4, 0.3), std(0x0c5a9e, 0.4, 0.3)];
    for (const x of [-0.3, 0.3]) for (const z of [-0.25, 0.25]) { l.geo(coul[0], f, x * 0.98, 0.146, z * 1.02, 0, r() * 6, 0, V(0.84, 1, 0.84)); l.cyl(M.galva, 0.03, 0.02, x + 0.12, 1.02, z * 1.02, 'y', 12); }
  }
  return l;
}
let _f; const tour0 = () => (_f ||= new THREE.LatheGeometry([[0, 0], [0.285, 0], [0.295, 0.015], [0.285, 0.03], [0.283, 0.28], [0.294, 0.29], [0.294, 0.31], [0.283, 0.32], [0.283, 0.56], [0.294, 0.57], [0.294, 0.59], [0.283, 0.6], [0.283, 0.85], [0.295, 0.865], [0.285, 0.88], [0.275, 0.86], [0, 0.86]].map((p) => new THREE.Vector2(...p)), 28));
let _s; const matSac = () => (_s ||= std(0xffffff, 0.95, 0, { map: toile(256, 256, (g, w, h) => { g.fillStyle = '#94784e'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 3) { g.fillStyle = i % 2 ? 'rgba(80,55,25,.22)' : 'rgba(255,235,195,.16)'; g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } g.fillStyle = 'rgba(60,40,20,.7)'; g.font = '700 24px Arial'; g.textAlign = 'center'; g.fillText('CACAO', 128, 60); }) }));

/* ---------- Conteneurs lointains : une boîte texturée, répétée par instances ---------- */
let _loin;
function lointain() {
  if (_loin) return _loin;
  const S = 1024, h = new Float32Array(S * S), im = toile(S, S, (g) => {
    const r = hasard(3); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
    const ligne = (x, y, w, hh, a) => { g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(x, y, w, hh); };
    const bosse = (x0, y0, w, hh, pas, vert) => { for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) { const t = (((vert ? x - x0 : y - y0) / pas) % 1 + 1) % 1; h[y * S + x] = t < 0.13 || t > 0.87 ? 1 : t < 0.37 ? 1 - (t - 0.13) / 0.24 : t < 0.63 ? 0 : (t - 0.63) / 0.24; } };
    bosse(14, 24, S - 28, 448, (S - 28) / 43, true); for (let i = 0; i < 43; i++) ligne(14 + (i + 0.36) * (S - 28) / 43, 24, 8, 440, 0.2);
    bosse(0, 768, S, 256, S / 56, true);
    bosse(536, 540, 464, 200, 46, true);
    ligne(0, 0, S, 3, 0.4); ligne(0, 20, S, 4, 0.45); ligne(0, 470, S, 5, 0.5); ligne(0, 480, S, 32, 0.25); ligne(0, 0, 4, 512, 0.6); ligne(S - 4, 0, 4, 512, 0.6); ligne(14, 0, 3, 480, 0.35); ligne(S - 17, 0, 3, 480, 0.35);
    // portes
    for (const x of [16, 262]) { for (let i = 0; i < 5; i++) { ligne(x + 18, 560 + i * 36, 200, 14, 0.18); } ligne(x, 520, 3, 236, 0.6); }
    for (const x of [70, 180, 310, 430]) { g.fillStyle = 'rgba(225,230,233,.9)'; g.fillRect(x, 518, 7, 240); ligne(x + 7, 518, 4, 240, 0.4); }
    g.fillStyle = 'rgba(255,255,255,.95)'; g.font = '700 19px Arial'; g.fillText('MAX 32 500', 330, 575);
    ligne(0, 512, 512, 6, 0.5); ligne(0, 752, 512, 14, 0.4); ligne(512, 512, 512, 8, 0.5); ligne(512, 750, 512, 18, 0.4);
    for (let i = 0; i < 130; i++) { const x = r() * S, y = r() * S; ligne(x, y, 1 + r() * 4, 20 + r() * 90, r() * 0.13); }
    poser(g, 'usure', S, S, 512, 'overlay', 0.9); poser(g, 'coulures', S, 512, 340, 'source-over', 0.42, 512);
  });
  const g = new THREE.BoxGeometry(L40, HC, LARG).toNonIndexed(); g.translate(0, HC / 2, 0);
  const U = g.attributes.uv, zone = [[0.5, 0.25, 0.5, 0.25], [0, 0.25, 0.5, 0.25], [0, 0, 1, 0.25], [0, 0, 1, 0.25], [0, 0.5, 1, 0.5], [0, 0.5, 1, 0.5]];
  for (let i = 0; i < 36; i++) { const z = zone[(i / 6) | 0]; U.setXY(i, z[0] + U.getX(i) * z[2], z[1] + U.getY(i) * z[3]); }
  return (_loin = { g, m: std(0xffffff, 0.6, 0.1, { map: im, normalMap: relief(h, S, 1.4) }) });
}
export const TEINTES = ['#8f2f22', '#23415f', '#6d767c', '#3b6a4a', '#b8561f', '#c9ccca', '#1f6f86', '#7a1f28', '#d0a13a', '#2d3a46', '#99a4aa', '#a44a33'];
export function pile(liste, graine = 1, calcul = null, nom = '') { // liste de [x, y, z, ry?, couleur?]
  const { g, m } = lointain(), I = new THREE.InstancedMesh(g, m, liste.length), r = hasard(graine), o = new THREE.Object3D(), c = new THREE.Color();
  liste.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.y = p[3] || 0; o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, c.set(p[4] || TEINTES[(r() * TEINTES.length) | 0]).offsetHSL(0, 0, (r() - 0.5) * 0.05)); });
  I.castShadow = I.receiveShadow = true; I.computeBoundingSphere(); if (calcul) ombrerPile(I, calcul, nom, [L40, HC, LARG]); return I;
}

/* Plomb haute sécurité (scellé à boulon) */
export function creerScelle() {
  const l = new Lot(), o = std(0xf26a12, 0.35);
  l.cyl(M.chrome, 0.0055, 0.085, 0, 0, 0, 'y', 16); l.cyl(o, 0.0125, 0.022, 0, 0.045, 0, 'y', 20);
  l.cyl(o, 0.0115, 0.042, 0, -0.04, 0, 'y', 20, 0.0125); l.cyl(M.chrome, 0.0085, 0.006, 0, 0.058, 0, 'y', 16);
  const g = l.groupe();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0128, 0.0118, 0.03, 20, 1, true, -Math.PI / 2 - 1.2, 2.4), etiquette(256, 100, (c) => { c.fillStyle = '#fff'; c.font = '700 34px Arial'; c.textAlign = 'center'; c.fillText('EXEMPLE', 128, 45); c.fillText('000 001', 128, 82); }));
  t.position.y = -0.039; g.add(t); return g;
}
