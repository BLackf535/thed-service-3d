import * as THREE from 'three';
import { V, M, std, lerp, clamp, entre, doux, toile, Lot } from './outils.js';
import { creerConteneur, creerScelle, palette, L20, L40, HC, STD } from './conteneur.js';
import { creerNavire, creerPortique, creerMer, creerTerrePlein, NAV } from './port.js';
import { creerCamion, creerTranspalette, POSE_X, POSE_Y } from './camion.js';
import { creerAvion, creerULD, creerAKE, creerElevateur, PORTE_X, SEUIL } from './avion.js';
import { photo, contact } from './reel.js';
import { creerRoute, creerTarmac, creerEntrepot, QUAI } from './decor.js';

const feuille = (titre, lignes) => toile(512, 724, (g, w, h) => {
  g.fillStyle = '#fdfcf8'; g.fillRect(0, 0, w, h); g.fillStyle = '#0b2c5c'; g.fillRect(36, 40, w - 72, 6); g.font = '700 34px Arial'; g.fillText(titre, 36, 96); g.fillStyle = '#8a94a3'; g.font = '600 18px Arial'; g.fillText('DOCUMENT D\'EXEMPLE', 36, 126);
  g.strokeStyle = '#b9c2cf'; g.lineWidth = 2; let y = 160; lignes.forEach(([t, k]) => { g.strokeRect(36, y, w - 72, k * 44 + 34); g.fillStyle = '#55627a'; g.font = '600 17px Arial'; g.fillText(t, 48, y + 24); g.fillStyle = '#c9d0da'; for (let i = 0; i < k; i++) g.fillRect(48, y + 44 + i * 40, (w - 110) * (0.55 + ((i * 37 + k * 13) % 40) / 100), 12); y += k * 44 + 46; });
  g.save(); g.translate(368, 640); g.rotate(-0.22); g.strokeStyle = 'rgba(0,100,149,.75)'; g.fillStyle = 'rgba(0,100,149,.75)'; g.lineWidth = 5; g.strokeRect(-92, -30, 184, 58); g.font = '800 32px Arial'; g.textAlign = 'center'; g.fillText('EXEMPLE', 0, 12); g.restore();
});

/* Chaque scène : { groupe, ciel, soleil, brume, cles, anim(u, temps, dt) } ; u = 0..1 dans son intervalle [de, a] */
export async function creerScenes({ S, suite, ombresPort, logo, ciel, pas, mobile }) { // S se remplit scène par scène ; suite() : appelé quand le port est prêt
  const veh = () => { const c = creerCamion(), b = creerConteneur({ logo }); b.groupe.position.set(POSE_X, POSE_Y, 0); c.groupe.add(b.groupe); return { ...c, boite: b }; };

  /* ---------- PORT : arrivée, grue, douane (chapitres 0 à 3) ---------- */
  {
    const G = new THREE.Group(), sol = V(-0.62, 0.42, -0.66), Z0 = -17.3, ZF = 36, yPont = -3 + NAV.pontCales + 3 * (HC + 0.02);
    const c = ciel({ photo: 'ciel-port', u: 0.533, soleil: sol, sol: '#6d655c', brume: '#a78d79', reflets: 1.25 }); G.add(c.dome); await pas('Le navire approche de Douala…');
    const navire = creerNavire(0, 4, ombresPort); navire.position.set(0, -3, Z0); G.add(navire); await pas();
    const grue = creerPortique({ calcul: ombresPort }); G.add(grue.groupe); await pas('Les grues se mettent en place…');
    const g2 = creerPortique({ detail: false, calcul: ombresPort }); g2.groupe.position.x = 68; g2.regler(8, 25); G.add(g2.groupe); if (!mobile) { const g3 = creerPortique({ detail: false, calcul: ombresPort }); g3.groupe.position.x = -98; g3.regler(12, 27); G.add(g3.groupe); } await pas();
    const mer = creerMer(0x2f3a36, !mobile); mer.mesh.position.y = -3; G.add(mer.mesh); G.add(creerTerrePlein(ombresPort)); { const o = new THREE.Mesh(new THREE.PlaneGeometry(230, 58), new THREE.MeshBasicMaterial({ map: photo('port-sol'), transparent: true, blending: THREE.MultiplyBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 })); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.02, 84); o.renderOrder = 1; G.add(o); } await pas('Le quai se prépare…');
    const A = creerConteneur({ logo }); G.add(A.groupe);
    const charge = new THREE.Group(); const piles = [['cartons', -4.9], ['sacs', -3.55], ['cartons', -2.2], ['futs', -0.85], ['cartons', 0.5], ['sacs', 1.85], ['cartons', 3.2], ['cartons', 4.55]];
    const lots = {}; piles.forEach(([k, x], i) => { lots[k] ||= palette(k, i + 2).groupe(); for (const z of [-0.56, 0.56]) { const p = lots[k].clone(); p.position.set(x, 0.175, z); p.userData.z = z; charge.add(p); } }); A.groupe.add(charge);
    const scelle = creerScelle(); scelle.position.set(-6.15, 1.215, 0.61); scelle.rotation.y = Math.PI * 0.5; A.groupe.add(scelle); const oA = contact(13.4, 3.7, 0); oA.position.set(0, 0.02, ZF); G.add(oA);
    const docs = [['CONNAISSEMENT', [['Chargeur', 1], ['Destinataire', 1], ['Navire / Port', 1], ['Marchandises', 3]]], ['FACTURE', [['Vendeur', 1], ['Acheteur', 1], ['Articles', 4]]], ['LISTE DE COLISAGE', [['Colis', 4], ['Poids et volumes', 2]]], ['DÉCLARATION', [['Importateur', 1], ['Régime', 1], ['Position tarifaire', 2], ['Droits et taxes', 2]]]].map(([t, l], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.87), std(0xffffff, 0.75, 0, { map: feuille(t, l), side: THREE.DoubleSide, transparent: true, emissive: 0xffffff, emissiveIntensity: 0.12 })); m.castShadow = true; m.position.set(-4.6 - (i - 1.5) * 0.9, 4.6, 33 + (i - 1.5) * 1.24); G.add(m); return m; });
    await pas('La douane ouvre le dossier…');
    const cles = [ // [u global, position, cible, champ]
      [0, [100, 11, -84], [8, 13, -10], 36], [0.55, [84, 17, -88], [6, 16, -10], 36], [1.0, [-6, 32, -58], [0, 21, -16], 40], [1.2, [-11, 27, -45], [0, 19.5, -17], 40], [1.48, [-25, 30, -36], [0, 28, -11], 40], [1.62, [-30, 27.5, 8], [0, 28, 15], 42], [1.7, [-29, 22, 25], [0, 25.5, 30], 43], [1.79, [-25, 14, 25], [0, 19, 35], 44], [1.9, [-20, 7.5, 24], [0, 8, 36], 42],
      [2.06, [-16.5, 5.8, 25.9], [-1.0, 2.4, 36], 40], [2.32, [-15.5, 6.2, 25.6], [-1.4, 2.7, 35.4], 40], [2.58, [-14.6, 5.2, 26.4], [-1.9, 2.4, 35.6], 40], [2.82, [-7.75, 1.5, 36.1], [-6.2, 1.22, 36.55], 38], [3, [-7.0, 1.36, 36.35], [-6.2, 1.22, 36.58], 36]];
    S.push({ nom: 'port', miroir: mer.cible, de: 0, a: 3, groupe: G, ciel: c, reflet: (R, sc, cam, u) => { if (u < 1.85) mer.refleter(R, sc, cam, c.dome); }, soleil: sol, couleurSoleil: 0xffd3a0, force: 3.6, brume: [0xa78d79, 200, 1500], cles, expo: 0.98,
      ombre: (u) => (u < 1.72 ? [0, 8, -6, 78] : [-1, 1, ZF, 14]),
      anim(u, t) {
        mer.temps.value = t; const arr = 1 - entre(u, 0, 0.82); navire.position.x = -62 * arr; navire.position.y = -3 + Math.sin(t * 0.5) * 0.05;
        const yT = yPont + HC; // dessus du conteneur sur le navire
        let z, y; const pris = u > 1.12;
        z = lerp(lerp(12, Z0, entre(u, 0.78, 1.0)), ZF, entre(u, 1.42, 1.76)); y = u < 1.12 ? lerp(29, yT, entre(u, 0.94, 1.12)) : u < 1.6 ? lerp(yT, 30.5, entre(u, 1.17, 1.46)) : lerp(30.5, HC, entre(u, 1.68, 1.97));
        const lache = entre(u, 2.0, 2.2); const bal = pris && u < 1.95 ? Math.sin(t * 1.1) * 0.05 : 0;
        grue.regler(z + bal, u > 1.98 ? HC + lache * 26 : y);
        A.groupe.position.set(pris ? 0 : navire.position.x, pris ? (u > 1.97 ? 0 : y - HC) : yPont + (navire.position.y + 3), (pris ? z + bal : Z0)); if (u > 1.97) A.groupe.position.z = ZF; oA.material.opacity = 0.75 * entre(u, 1.9, 1.975); oA.visible = u > 1.9;
        const o = entre(u, 2.1, 2.34) * (1 - entre(u, 2.6, 2.76)), p = entre(u, 2.2, 2.42) * (1 - entre(u, 2.56, 2.72));
        A.ouvrir(o, 3.6); A.toit.position.y = p * 2.6; A.parois[1].position.set(p * 1.2, 0, -p * 2.1); A.parois[1].visible = p < 0.985; A.parois[1].position.x = p * 16;
        charge.visible = o > 0.001; charge.children.forEach((q) => (q.position.z = q.userData.z - (q.userData.z < 0 ? p * 0.5 : 0)));
        docs.forEach((d, i) => { const a = entre(u, 2.3 + i * 0.025, 2.42 + i * 0.025) * (1 - entre(u, 2.54, 2.62)); d.visible = a > 0.01; d.material.opacity = a; d.position.y = 4.55 + (1 - a) * 0.8 + Math.sin(t * 0.8 + i) * 0.04; d.lookAt(-15.4, 6, 24); d.rotateY((1 - a) * 0.7); });
        const s = entre(u, 2.8, 2.88); scelle.visible = u > 2.76; scelle.position.y = 1.215 + (1 - s) * 0.12;
      },
      ancres: { palonnier: [1.14, 1.62, () => grue.palonnier.getWorldPosition(V()).add(V(3, 1, -1))], marchandises: [2.36, 2.58, () => V(-0.4, 1.3, ZF - 1.6)], documents: [2.4, 2.56, () => V(-5.6, 5.3, 34.3)], scelle: [2.88, 2.985, () => V(-6.2, 1.3, ZF + 0.6)] } });
  }

  const { salle, ombresAvion } = await suite();

  /* ---------- AIR ---------- */
  {
    const G = new THREE.Group(), sol = V(-0.75, 0.3, -0.62);
    const c = ciel({ photo: 'ciel-air', u: 0.621, soleil: sol, sol: '#5a4a40', brume: '#a97f5c', reflets: 1.3 }); G.add(c.dome); await pas('L\'avion-cargo se pose…');
    const av = creerAvion(ombresAvion); { const o = new THREE.Mesh(new THREE.PlaneGeometry(70, 72), new THREE.MeshBasicMaterial({ map: photo('avion-sol'), transparent: true, blending: THREE.MultiplyBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 })); o.rotation.x = -Math.PI / 2; o.position.set(-1, 0.02, 0); o.renderOrder = 1; G.add(o); } G.add(av.groupe); await pas();
    G.add(creerTarmac(creerULD, creerAKE)); const el = creerElevateur(); el.groupe.position.set(PORTE_X, 0, -8.4); G.add(el.groupe); { const o = contact(5, 9.4, 0.62); o.position.set(PORTE_X, 0.03, -8.4); G.add(o); } const uld = creerULD(7); G.add(uld); await pas();
    S.push({ nom: 'air', de: 3, a: 4, groupe: G, ciel: c, soleil: sol, couleurSoleil: 0xffb27a, force: 2.7, brume: [0xa97f5c, 160, 1000], expo: 1.0,
      cles: [[3, [-46, 11, -44], [-2, 6, 0], 40], [3.3, [-31, 6.5, -27], [-6, 4.6, -3], 42], [3.62, [-23.5, 6.8, -17.5], [-9, 5.2, -4.5], 42], [3.82, [-21, 7.4, -15], [-8.9, 5.8, -2.5], 42], [4, [-34, 13, -30], [-4, 7, 0], 42]],
      ombre: () => [-6, 4, -4, 40],
      anim(u, t) { av.porte(entre(u, 3.0, 3.24)); const m = entre(u, 3.22, 3.52), y = lerp(1.5, SEUIL, m); el.monter(y); uld.position.set(PORTE_X, y + 0.04, lerp(-9.2, -0.9, entre(u, 3.54, 3.82))); uld.rotation.y = 0; },
      ancres: { portecargo: [3.3, 3.8, () => V(PORTE_X, 9.3, -3.2)] } });
  }

  /* ---------- ROUTE ---------- */
  const cielJour = ciel({ photo: 'ciel-jour', u: 0.595, soleil: V(0.62, 0.62, 0.5), sol: '#5d5a48', brume: '#9aa3ac', reflets: 1.5 }); await pas('Le camion prend la route…');
  {
    const G = new THREE.Group(), sol = V(0.62, 0.62, 0.5), ro = creerRoute(); G.add(ro.groupe, cielJour.dome.clone()); await pas();
    const T = veh(); T.groupe.position.set(6, 0, 1.95); G.add(T.groupe); { const o = contact(18.5, 3.6, 0.72); o.position.set(-0.6, 0.02, 1.95); G.add(o); } await pas(); let d = 0;
    S.push({ nom: 'route', de: 4, a: 5, groupe: G, ciel: cielJour, soleil: sol, couleurSoleil: 0xfff1d8, force: 3.1, brume: [0x9aa3ac, 60, 620], expo: 1.08, mouvement: true,
      cles: [[4, [27, 2.0, 9.5], [2, 2.6, 1.9], 38], [4.4, [18.5, 2.3, 10.5], [0, 2.3, 1.9], 40], [4.72, [4, 4.6, 15.5], [-3.5, 2.2, 1.9], 44], [5, [-22, 8.5, 12.5], [2, 3, 1.5], 44]],
      ombre: () => [-2, 2, 2, 19],
      anim(u, t, dt, fixe) { if (!fixe) d += dt * 15; ro.avancer(d); T.rouler(d); T.groupe.position.y = fixe ? 0 : Math.sin(t * 9) * 0.006 + Math.sin(t * 5.3) * 0.008; }, ancres: {} });
  }

  /* ---------- LIVRAISON ---------- */
  {
    const G = new THREE.Group(), sol = V(0.74, 0.5, 0.42); G.add(creerEntrepot(salle), cielJour.dome.clone()); await pas('L\'entrepôt ouvre ses quais…');
    const T = veh(); G.add(T.groupe); { const o = contact(18.5, 3.6, 0.72); o.position.x = -6.6; T.groupe.add(o); } const ch = new THREE.Group(); [['sacs', -4.3], ['cartons', -2.9], ['futs', -1.5], ['cartons', -0.1]].forEach(([k, x], i) => { for (const z of [-0.56, 0.56]) { if (!i && z < 0) continue; const p = palette(k, i + 5).groupe(); p.position.set(x, 0.175, z); ch.add(p); } }); T.boite.groupe.add(ch);
    const tp = new THREE.Group(); const chariot = creerTranspalette(); chariot.rotation.y = 0; const p1 = palette('cartons', 11).groupe(); p1.position.set(0.02, 0.085, 0); tp.add(chariot, p1); G.add(tp);
    [['futs', -4.6, -6.9, 0.2], ['cartons', -3.2, -8.6, -0.1]].forEach(([k, x, z, r]) => { const p = palette(k, 3).groupe(); p.position.set(x, QUAI, z); p.rotation.y = r; const o = contact(1.7, 1.4, 0.6); o.position.set(x, QUAI + 0.012, z); o.rotation.z = r; G.add(p, o); }); { const o = contact(3.1, 1.25, 0.6); o.position.set(-0.5, 0.012, 0); tp.add(o); } await pas();
    S.push({ nom: 'livraison', de: 5, a: 6, groupe: G, ciel: cielJour, soleil: sol, couleurSoleil: 0xfff1d8, force: 3.1, brume: [0x9aa3ac, 80, 620], expo: 1.05, interieur: true,
      cles: [[5, [36, 6.5, 21], [13, 2.6, 0.5], 40], [5.32, [27, 4.6, 17], [7, 2.6, 0.5], 42], [5.52, [9, 3.1, 6.6], [-4, 2.5, 4.6], 46], [5.62, [0.4, 2.95, 5], [-7, 2.4, 3.4], 50], [5.74, [-8.8, 2.9, 0.6], [-4.4, 2.3, 1.4], 52], [5.86, [-10.8, 2.95, -3.6], [-1.6, 2.35, 0.9], 47], [6, [-11.8, 3.05, -4.9], [-1.4, 2.4, 1.1], 46]],
      ombre: () => [5, 2, 1, 26],
      anim(u) { const x = lerp(33, 15.12, entre(u, 4.98, 5.4)); T.groupe.position.x = x; T.rouler(x); T.boite.ouvrir(1, 4.55); tp.position.set(lerp(3.2, -5.4, entre(u, 5.66, 5.94)), QUAI + (u < 5.75 ? 0.17 * (1 - entre(u, 5.71, 5.75)) : 0), -0.56 * (1 - entre(u, 5.74, 5.9))); }, ancres: {} });
  }

  /* ---------- DEVIS : choix du chargement ---------- */
  {
    const G = new THREE.Group(), sol = V(-0.5, 0.75, 0.6), socle = new Lot();
    const st = new THREE.Scene(); st.background = new THREE.Color(0x24405f); const pan = (x, y, z, w, h, k, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m); }; pan(-7, 7, 6, 8, 6, 5, 0xffffff); pan(8, 3, 4, 3, 9, 3, 0xcfe4ff); pan(0, 9, -3, 12, 4, 2.4, 0xffffff); pan(0, -8, 0, 22, 22, 1, 0x0c2140); pan(3, 2, 9, 9, 5, 1.6, 0xffffff);
    const sols = new THREE.Mesh(new THREE.CircleGeometry(60, 64), std(0x0a2146, 0.6, 0.05)); sols.rotation.x = -Math.PI / 2; sols.receiveShadow = true; G.add(sols);
    const roul = new THREE.Group(); G.add(roul); const types = {}; const ajoute = (k, g, d, h) => { g.visible = false; roul.add(g); types[k] = { g, d, h }; };
    const v20 = creerConteneur({ logo, L: L20, H: STD }); ajoute('20', v20.groupe, 11.5, 1.3); const v40 = creerConteneur({ logo }); ajoute('40', v40.groupe, 19, 1.45); await pas();
    const fr = creerConteneur({ logo, type: 'reefer', couleur: '#eef1f3' }); ajoute('frigo', fr.groupe, 19, 1.45);
    const gp = new THREE.Group(); [['cartons', -1.5, -0.6], ['sacs', -0.1, -0.7], ['futs', 1.3, -0.55], ['cartons', -0.8, 0.75], ['cartons', 0.65, 0.7]].forEach(([k, x, z], i) => { const p = palette(k, i + 3).groupe(); p.position.set(x, 0, z); gp.add(p); }); ajoute('groupage', gp, 9.4, 0.85);
    const ua = new THREE.Group(), u1 = creerULD(3); u1.position.set(-1, 0, 0); const u2 = creerAKE(); u2.position.set(1.95, 0, 0.4); ua.add(u1, u2); ajoute('aerien', ua, 12.5, 1.25); await pas('Votre dossier est prêt.');
    let actif = '40', dist = 19, haut = 1.45, ang = -0.75, pop = 1; types['40'].g.visible = true;
    S.push({ nom: 'devis', de: 6, a: 7.01, groupe: G, studio: st, fond: 0x0a2347, soleil: sol, couleurSoleil: 0xffffff, force: 3.1, brume: [0x0a2347, 26, 62], expo: 1.2, cles: null, ombre: () => [0, 1, 0, 9], mouvement: true,
      choisir(k) { if (!types[k] || k === actif) return; types[actif].g.visible = false; actif = k; types[k].g.visible = true; pop = 0; },
      anim(u, t, dt, fixe) { const c = types[actif], f = 1 - Math.exp(-dt * 5); dist = lerp(dist, c.d, fixe ? 1 : f); haut = lerp(haut, c.h, fixe ? 1 : f); pop = fixe ? 1 : lerp(pop, 1, f); if (!fixe) ang += dt * 0.16; roul.rotation.y = ang; roul.scale.setScalar(0.86 + 0.14 * pop); },
      camera: () => [[0, haut + dist * 0.17, dist], [0, haut, 0], 36], ancres: {} });
  }
  return S;
}
