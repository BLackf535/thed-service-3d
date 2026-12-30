import * as THREE from 'three';
import { creerScenes } from './scenes.js';
import { creerCiels, chargerReel } from './reel.js';
import { chargerCuit, chargerOmbres, refletsCuits } from './cuit.js';
import { clamp, lerp, doux, V } from './outils.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, mobile = () => innerWidth < 860;
const racine = document.documentElement; if (calme) racine.classList.add('calme');

/* ---------- Écran d'ouverture : la barre avance à chaque étape réellement terminée ---------- */
const ouv = $('#ouverture'), jauge = $('#jauge'), anneau = $('#anneau'), etape = $('#etape'), affiche3d = $('#affiche'), attente = $('#attente');
const TOTAL = 14; let faits = 0, affiche = 0, cible = 0, fini = false;
const image = () => new Promise((r) => setTimeout(r, 0));
const chrono = (window.__chrono = []);
let enScene = false; /* la 3D a pris le relais de l'image fixe */ let dernier = -1e9; addEventListener('scroll', () => (dernier = performance.now()), { passive: true });
async function pas(texte) {
  if (enScene) { do await new Promise((r) => setTimeout(r, 60)); while (performance.now() - dernier < 300 && lireU() < 2.3); chrono.push(Math.round(performance.now())); return; } // site déjà ouvert : on prépare la suite sans gêner le défilement
  chrono.push(Math.round(performance.now())); faits++; cible = Math.min(0.97, faits / TOTAL); if (texte) etape.textContent = texte; peindre(); await image(); }
function peindre() { affiche = Math.max(affiche, cible); jauge.style.transform = `scaleX(${affiche})`; anneau.style.strokeDashoffset = 1 - affiche; attente.style.setProperty('--a', affiche); }
function ouvrirRideau() { if (fini) return; fini = true; scrollTo(0, scrollY); setTimeout(() => ouv.classList.add('part'), calme ? 0 : 350); setTimeout(() => { ouv.remove(); racine.classList.remove('charge'); racine.classList.add('pret'); }, calme ? 200 : 1500); }

/* Le site s'ouvre sur l'image fixe de la première vue ; la 3D la remplace dès qu'elle est prête */
const premiereVue = new Image(); premiereVue.src = getComputedStyle(affiche3d).backgroundImage.slice(5, -2);
const rideauLeve = Promise.all([Promise.race([premiereVue.decode().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]), new Promise((r) => setTimeout(r, calme ? 0 : 1100))]).then(() => { attente.classList.add('vu'); ouvrirRideau(); return new Promise((r) => setTimeout(r, calme ? 0 : 1500)); });
function retirerAffiche() { cible = 1; peindre(); affiche3d.classList.add('part'); attente.classList.remove('vu'); setTimeout(() => { affiche3d.remove(); attente.remove(); }, 900); }

/* ---------- Chapitres et progression ---------- */
const chapitres = $$('.chapitre'), etapes = $$('#suivi a'); let bornes = [0], finVoyage = 0;
function mesurer() { const h = innerHeight; bornes = [0]; chapitres.forEach((c, i) => { if (i) bornes.push(c.offsetTop - h * 0.5); }); const d = chapitres[chapitres.length - 1]; finVoyage = d.offsetTop + d.offsetHeight; bornes.push(Math.max(finVoyage - h * 0.5, bornes[bornes.length - 1] + 10)); }
function lireU() { const y = scrollY; for (let i = 0; i < bornes.length - 1; i++) if (y < bornes[i + 1]) return i + clamp((y - bornes[i]) / (bornes[i + 1] - bornes[i])); return bornes.length - 1; }

/* ---------- Défilement doux ---------- */
let lenis = null;
if (!calme && window.Lenis) { lenis = new window.Lenis({ duration: 1.1, smoothWheel: true }); }
function aller(el) { const i = chapitres.indexOf(el), y = i > 0 ? el.offsetTop + Math.max(0, (el.offsetHeight - innerHeight) * (i === chapitres.length - 1 ? 0 : 0.42)) : el.getBoundingClientRect().top + scrollY - 70; if (lenis) lenis.scrollTo(i === 0 ? 0 : y, { duration: 1.8 }); else scrollTo(0, i === 0 ? 0 : y); }
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const c = a.hash.length > 1 && $(a.hash); if (!c) return; e.preventDefault(); fermerMenu(); aller(c); if (!c.hasAttribute('tabindex')) c.tabIndex = -1; c.focus({ preventScroll: true }); });

/* ---------- Menu ---------- */
const menu = $('#menu'), bMenu = $('#bouton-menu');
function fermerMenu() { menu.classList.remove('ouvert'); bMenu.setAttribute('aria-expanded', 'false'); racine.classList.remove('menu-ouvert'); }
bMenu.addEventListener('click', () => { const o = menu.classList.toggle('ouvert'); bMenu.setAttribute('aria-expanded', o); racine.classList.toggle('menu-ouvert', o); });
addEventListener('keydown', (e) => e.key === 'Escape' && fermerMenu());

/* ---------- Devis : le choix change la 3D ; WhatsApp reprend les réponses ---------- */
let choisir = () => {}; const form = $('#form-devis'), champType = $('#d-type');
const NOMS = { 20: 'Conteneur 20 pieds', 40: 'Conteneur 40 pieds', frigo: 'Conteneur frigorifique', groupage: 'Groupage / palettes', aerien: 'Fret aérien' };
$$('#types button').forEach((b) => b.addEventListener('click', () => { $$('#types button').forEach((x) => x.setAttribute('aria-pressed', x === b)); champType.value = NOMS[b.dataset.type]; choisir(b.dataset.type); }));
$('#par-whatsapp').addEventListener('click', () => {
  const l = $$('input, select, textarea', form).filter((e) => e.value.trim()).map((e) => `${(form.querySelector(`label[for="${e.id}"]`) || { textContent: '' }).textContent.replace('*', '').trim()} : ${e.value.trim()}`);
  open(`https://wa.me/237674090272?text=${encodeURIComponent('Bonjour THED SERVICE, je souhaite un devis.\n' + l.join('\n'))}`, '_blank', 'noopener');
});
$('#annee').textContent = new Date().getFullYear();

/* ---------- Moteur 3D ---------- */
const toileEl = $('#scene'), voile = $('#voile');
mesurer(); addEventListener('resize', mesurer); addEventListener('scroll', () => majTexte(lireU()), { passive: true }); // les barres suivent même si la 3D est lente
 if (window.ResizeObserver) new ResizeObserver(mesurer).observe(document.body);
Promise.resolve().then(demarrer).catch((e) => { console.error(e); sans3D(); });
toileEl.addEventListener('webglcontextlost', () => racine.classList.add('sans3d'));
function sans3D() { racine.classList.add('sans3d'); affiche3d.remove(); attente.remove(); ouvrirRideau(); const boucle = () => { lenis?.raf(performance.now()); majTexte(lireU()); requestAnimationFrame(boucle); }; boucle(); }

let uAff = 0; const reperes = $$('#reperes > div');
const textes = chapitres.slice(0, -1).map((c) => [c, $('.texte', c)]);
function majTexte(u) { const h = innerHeight; if (!calme) textes.forEach(([c, x], i) => { const r = c.getBoundingClientRect(), d = Math.max(i ? r.top : 0, h - r.bottom, 0) / h, o = 1 - clamp((d - 0.06) / 0.3); if (x._o !== o) { x._o = o; x.style.opacity = o; x.style.visibility = o ? '' : 'hidden'; } }); const i = Math.min(chapitres.length - 1, Math.floor(u)); if (racine.dataset.chap !== String(i)) { racine.dataset.chap = i; etapes.forEach((a, k) => { a.classList.toggle('fait', k < i); if (k === i) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); }); } $('#suivi').style.setProperty('--p', clamp((u - 0.5) / (chapitres.length - 1))); racine.classList.toggle('hors-voyage', scrollY > finVoyage - innerHeight * 0.6); racine.classList.toggle('defile', scrollY > 30); }

async function demarrer() {
  if (new URLSearchParams(location.search).has('sans3d')) return sans3D(); // adresse de test : index.html?sans3d
  let R; try { R = new THREE.WebGLRenderer({ canvas: toileEl, antialias: true, powerPreference: 'high-performance' }); } catch { return sans3D(); }
  const petit = mobile(); let ratio = Math.min(devicePixelRatio, petit ? 1.5 : 1.5); const ratioMax = ratio;
  R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 1600); scene.fog = new THREE.Fog(0xffffff, 100, 900);
  const sol = new THREE.DirectionalLight(0xffffff, 3); sol.castShadow = true; sol.shadow.mapSize.setScalar(petit ? 1024 : 2048); sol.shadow.bias = -0.0004; scene.add(sol, sol.target);

  const charger = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
  if (document.fonts) await Promise.race([document.fonts.load('800 40px "Plus Jakarta Sans"').catch(() => {}), new Promise((r) => setTimeout(r, 1800))]);
  const [blanc, couleur, , ombresPort] = await Promise.all([charger('assets/img/logo-blanc.webp'), charger('assets/img/logo-thed.webp'), chargerReel(petit, 0), chargerOmbres('port')]); await rideauLeve; await pas(); // les gros calculs attendent la fin de l'ouverture, pour ne pas la saccader
  const S = []; let envSalle, choix = null, portPret, continuer; const port = new Promise((r) => (portPret = r)), feu = new Promise((r) => (continuer = r));
  const toutes = creerScenes({ S, ombresPort, logo: { blanc, couleur }, ciel: creerCiels(R), pas, mobile: petit, suite: async () => {
    portPret(); await feu; const [, salle, ombresAvion] = await Promise.all([chargerReel(petit, 1), chargerCuit('entrepot', petit), chargerOmbres('avion')]); await pas();
    salle.expo = 1.7; envSalle = salle.env = refletsCuits(R, salle, salle.expo); await pas(); return { salle, ombresAvion };
  } });
  await Promise.race([port, toutes]);
  const pmr = new THREE.PMREMGenerator(R);
  const installer = (s) => { if (s.studio) s.ciel = { fond: new THREE.Color(s.fond), env: pmr.fromScene(s.studio, 0.03).texture }; s.soleil.normalize(); s.groupe.visible = false; scene.add(s.groupe); };
  installer(S[0]); choisir = (k) => { choix = k; }; let U_PRET = 3; // jusqu'où le voyage est prêt

  let active = null, ombreCle = '';
  function activer(s) {
    if (active === s) return; if (active) active.groupe.visible = false; active = s; s.groupe.visible = true;
    scene.background = s.ciel.fond; scene.environment = s.ciel.env; scene.fog.color.set(s.brume[0]); scene.fog.near = s.brume[1]; scene.fog.far = s.brume[2];
    sol.color.set(s.couleurSoleil); sol.intensity = s.force; R.toneMappingExposure = s.expo; ombreCle = '';
  }
  function ombre(o) { const k = o.join(); if (k === ombreCle) return; ombreCle = k; const [x, y, z, r] = o, c = sol.shadow.camera; sol.target.position.set(x, y, z); sol.position.set(x, y, z).addScaledVector(active.soleil, r * 2.2 + 20); c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = r * 5 + 40; c.updateProjectionMatrix(); sol.shadow.normalBias = r / 700; }

  const P = V(), C = V(); let fov = 40;
  const herm = (k, u, i, j) => { // interpolation continue entre les clés
    const a = k[i], b = k[i + 1], h = b[0] - a[0], t = (u - a[0]) / h, p0 = k[i - 1], p3 = k[i + 2], v = (q) => (Array.isArray(q) ? q : [q]), A = v(a[j]), B = v(b[j]);
    return A.map((x, n) => { const y = B[n], ma = p0 ? (y - v(p0[j])[n]) / (b[0] - p0[0]) : 0, mb = p3 ? (v(p3[j])[n] - x) / (p3[0] - a[0]) : 0, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * x + (t3 - 2 * t2 + t) * h * ma + (-2 * t3 + 3 * t2) * y + (t3 - t2) * h * mb; });
  };
  function cadrer(s, u) {
    let p, c, f; if (s.camera) [p, c, f] = s.camera(); else { const k = s.cles; let i = 0; while (i < k.length - 2 && u >= k[i + 1][0]) i++; u = clamp(u, k[0][0], k[k.length - 1][0]); p = herm(k, u, i, 1); c = herm(k, u, i, 2); f = lerp(k[i][3], k[i + 1][3], clamp((u - k[i][0]) / (k[i + 1][0] - k[i][0]))); }
    P.set(...p); C.set(...c); const w = innerWidth, h = innerHeight, asp = w / h, etroit = w < 860;
    fov = 2 * Math.atan(Math.tan(f * Math.PI / 360) * (asp < 1.5 ? Math.min(1.85, Math.pow(1.5 / asp, 0.72)) : 1)) * 180 / Math.PI;
    cam.fov = fov; cam.aspect = asp; cam.position.copy(P); cam.lookAt(C); const dx = etroit ? 0 : (s.nom === 'devis' ? -0.2 : -0.15) * w, dy = etroit ? (s.nom === 'devis' ? 0.3 : 0.19) * h : 0; cam.setViewOffset(w, h, dx, dy, w, h);
  }
  const proj = V();
  function etiqueter(s, u) { reperes.forEach((el) => { const a = s.ancres[el.dataset.ancre], v = a && u > a[0] && u < a[1]; el.classList.toggle('vu', !!v); if (!v) return; proj.copy(a[2]()).project(cam); el.style.transform = `translate(${((proj.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - proj.y) / 2 * innerHeight).toFixed(1)}px)`; }); }

  let t = 0, avant = 0, uPrec = -1, pair = 0, enRetard = false;
  function dessiner(u, dt) {
    t += dt; const attend = u >= U_PRET; if (attend) u = U_PRET - 0.002; const s = S.find((q) => u >= q.de && u < q.a) || S[S.length - 1]; const neuf = active !== s; activer(s);
    s.anim(u, t, dt, calme); if (s.interieur) scene.environment = cam.position.x < 0.5 && !neuf ? envSalle : s.ciel.env; const cle = ombreCle; ombre(s.ombre(u)); const bouge = Math.abs(u - uPrec) > 1e-5; pair++; if (neuf || cle !== ombreCle || ((bouge || s.mouvement) && pair % 2) || (!bouge && enRetard)) { R.shadowMap.needsUpdate = true; enRetard = false; } else if (bouge) enRetard = true; uPrec = u; // ombres redessinées une image sur deux pendant le mouvement
    cadrer(s, u); if (s.interieur && neuf) scene.environment = cam.position.x < 0.5 ? envSalle : s.ciel.env; s.reflet?.(R, scene, cam, u); R.render(scene, cam); etiqueter(s, u);
    if (voile._a !== attend) { voile._a = attend; voile.style.background = attend ? 'var(--nuit)' : ''; } let v = attend ? 1 : 0; for (const b of [3, 4, 5, 6]) v = Math.max(v, 1 - Math.abs(u - b) / 0.055); voile.style.opacity = doux(clamp(v * 1.35));
  }
  // préparation des matières de chaque scène avant d'ouvrir le rideau
  etape.textContent = 'Dernières vérifications…'; activer(S[0]); const caches = []; scene.traverse((o) => { if (!o.visible) { caches.push(o); o.visible = true; } });
  let pretes = false; if (S[0].miroir) { R.setRenderTarget(S[0].miroir); R.compileAsync(scene, cam).catch(() => {}); R.setRenderTarget(null); } R.compileAsync(scene, cam).then(() => (pretes = true)); caches.forEach((o) => (o.visible = false));
  const limite = performance.now() + 25000, base = faits; while (!pretes && performance.now() < limite) { const l = R.info.programs; faits = base + Math.floor(4 * l.filter((q) => q.isReady()).length / l.length); cible = Math.min(0.97, Math.max(cible, faits / TOTAL)); peindre(); await new Promise((r) => setTimeout(r, 60)); }
  faits = base + 4; chrono.push(Math.round(performance.now()));
  for (const t of texturesDe(S[0].groupe)) { R.initTexture(t); await image2(); }
  dessiner(1.8, 0); await image2(); dessiner(1, 0); await pas();
  const taille = () => { R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); }; addEventListener('resize', taille);

  /* Finesse de l'image ajustée à la puissance de l'ordinateur */
  let n = 0, somme = 0, stable = 0, essai = null, fige = false;
  function mesurerVitesse(ms) {
    if (fige || ms > 1500 || window.__fige) return; somme += Math.min(ms, 300); if (++n < 45 && somme < 2500) return; const m = somme / n; n = somme = 0;
    if (essai) { if (m > essai.m * 0.93) { ratio = essai.r; fige = true; essai = null; taille(); return; } essai = null; } // baisser n'aide pas : on garde l'image nette
    if (m > 24 && ratio > 0.62) { essai = { m, r: ratio }; ratio = Math.max(0.6, ratio * (m > 36 ? 0.75 : 0.87)); stable = 0; taille(); } else if (m < 17.6 && ratio < ratioMax && ++stable > 8) { ratio = Math.min(ratioMax, ratio * 1.1); stable = -20; taille(); }
  }

  uAff = lireU(); dessiner(uAff, 0);
  window.__thed = { S, prog: () => R.info.programs.length, scene, cam, R, fixer: (r) => { ratio = r; taille(); }, info: () => ({ ratio, ...R.info.render }), aller: (u) => { uAff = u; dessiner(u, 0.016); } };
  let peint = 0; // dernière image dessinée : au repos, 30 par seconde suffisent pour l'eau, et 12 si une autre fenêtre est active
  function boucle(ms) {
    requestAnimationFrame(boucle); const brut = ms - avant, dt = Math.min(0.05, brut / 1000 || 0); avant = ms; lenis?.raf(ms);
    let u = lireU(); majTexte(u); if (scrollY > finVoyage || document.hidden || window.__pause) return;
    if (calme) u = Math.floor(u) + 0.55; if (u > 6.99) u = 6.99;
    const bouge = Math.abs(u - uAff) > 2e-4; if (!bouge && ms - peint < (document.hasFocus() ? 30 : 80)) return;
    const passe = Math.min(0.1, (ms - peint) / 1000); peint = ms; uAff = calme || Math.abs(u - uAff) > 1.2 ? u : lerp(uAff, u, 1 - Math.exp(-dt * 7)); dessiner(uAff, bouge ? dt : passe); if (bouge) mesurerVitesse(brut);
  }
  requestAnimationFrame(boucle); enScene = true; await image2(); retirerAffiche(); // l'écran d'ouverture se retire de lui-même

  /* La suite du voyage se prépare pendant que le visiteur regarde le navire */
  const finRideau = performance.now() + 1700; while (performance.now() < finRideau) await image2(); continuer(); await toutes;
  for (const s of S.slice(1)) {
    installer(s); const textures = texturesDe(s.groupe);
    await pas(); await Promise.race([R.compileAsync(s.groupe, cam, scene), new Promise((r) => setTimeout(r, 15000))]).catch(() => {}); for (const t of textures) { R.initTexture(t); await image2(); }
    if (s.nom === 'devis') { choisir = (k) => s.choisir(k); if (choix) choisir(choix); } U_PRET = s.a; await pas();
  }
}
const image2 = () => new Promise((r) => setTimeout(r, 16));

function texturesDe(g) { const t = new Set(); g.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const k in m) if (m[k]?.isTexture && !m[k].isRenderTargetTexture && m[k].image) t.add(m[k]); }); return t; }
