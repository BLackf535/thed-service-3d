import * as THREE from 'three';

/* Boîte à outils de modélisation. Unité : le mètre. */
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const doux = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const entre = (t, a, b) => doux((t - a) / (b - a)); // 0 avant a, 1 après b

export function hasard(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Assemblage : fusionne les pièces par matière ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

export class Lot {
  constructor() { this.parts = new Map(); }
  geo(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    _e.set(rx, ry, rz);
    const sc = typeof s === 'number' ? V(s, s, s) : s;
    return this.mat4(mat, geo, new THREE.Matrix4().compose(V(x, y, z), _q.setFromEuler(_e), sc));
  }
  mat4(mat, geo, m) {
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push([geo, m]);
    return this;
  }
  boite(mat, w, h, d, x, y, z, rx, ry, rz) {
    return this.geo(mat, memo('b', () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, rx, ry, rz, V(w, h, d));
  }
  ronde(mat, w, h, d, r, x, y, z, rx, ry, rz) { return this.geo(mat, boiteRonde(w, h, d, r), x, y, z, rx, ry, rz); }
  /* cylindre d'axe x, y ou z */
  cyl(mat, r, h, x, y, z, axe = 'y', seg = 16, r2 = r) {
    const g = memo(`c${r}|${r2}|${seg}`, () => new THREE.CylinderGeometry(r2, r, 1, seg));
    return this.geo(mat, g, x, y, z, axe === 'z' ? Math.PI / 2 : 0, 0, axe === 'x' ? -Math.PI / 2 : 0, V(1, h, 1));
  }
  /* barre entre deux points : section carrée (w,h) ou ronde (h absent) */
  barre(mat, a, b, w, h, seg = 8) {
    const dir = b.clone().sub(a), L = dir.length();
    const c = a.clone().add(b).multiplyScalar(0.5);
    const m = new THREE.Matrix4();
    const X = dir.normalize();
    const ref = Math.abs(X.y) > 0.95 ? V(0, 0, 1) : V(0, 1, 0);
    const Z = X.clone().cross(ref).normalize(), Y = Z.clone().cross(X);
    if (h) {
      m.makeBasis(X.multiplyScalar(L), Y.multiplyScalar(h), Z.multiplyScalar(w)).setPosition(c);
      return this.mat4(mat, memo('b', () => new THREE.BoxGeometry(1, 1, 1)), m);
    }
    m.makeBasis(Y, X.multiplyScalar(L), Z.negate()).setPosition(c);
    return this.mat4(mat, memo(`c${w}|${w}|${seg}`, () => new THREE.CylinderGeometry(w, w, 1, seg)), m);
  }
  lot(autre, x = 0, y = 0, z = 0, ry = 0, s = 1) {
    const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(s, s, s));
    autre.parts.forEach((l, mat) => l.forEach(([g, m]) => this.mat4(mat, g, M.clone().multiply(m))));
    return this;
  }
  fusions() { return [...this.parts].map(([mat, l]) => [mat, fusion(l, mat.userData.uvm)]); }
  groupe({ ombre = true } = {}) {
    const G = new THREE.Group();
    this.fusions().forEach(([mat, g]) => {
      const m = new THREE.Mesh(g, mat);
      m.castShadow = ombre && !mat.transparent; m.receiveShadow = !mat.transparent;
      G.add(m);
    });
    return G;
  }
}

/* Fusion ; uvm = taille en mètres d'une tuile de texture (projection par la face dominante) */
function fusion(liste, uvm) {
  let nv = 0, ni = 0;
  liste.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
  let v = 0, k = 0; const p = V(), n = V(), nm = new THREE.Matrix3();
  liste.forEach(([g, m]) => {
    const gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.uv;
    nm.getNormalMatrix(m);
    const inv = m.determinant() < 0;
    for (let i = 0; i < gp.count; i++) {
      p.fromBufferAttribute(gp, i).applyMatrix4(m); n.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize();
      p.toArray(P, (v + i) * 3); n.toArray(N, (v + i) * 3);
      let a = gu ? gu.getX(i) : 0, b = gu ? gu.getY(i) : 0;
      if (uvm) {
        const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        if (ay >= ax && ay >= az) { a = p.x; b = p.z; } else if (ax >= az) { a = p.z; b = p.y; } else { a = p.x; b = p.y; }
        a /= uvm; b /= uvm;
      }
      U[(v + i) * 2] = a; U[(v + i) * 2 + 1] = b;
    }
    const c = g.index ? g.index.count : gp.count;
    for (let i = 0; i < c; i++) {
      const j = inv ? i - (i % 3) + (2 - (i % 3)) : i;
      I[k + i] = v + (g.index ? g.index.getX(j) : j);
    }
    v += gp.count; k += c;
  });
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(P, 3));
  o.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  o.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  o.setIndex(new THREE.BufferAttribute(I, 1));
  return o;
}

/* ---------- Formes ---------- */
export function boiteRonde(w, h, d, r, s = 2) {
  return memo(`r${w}|${h}|${d}|${r}|${s}`, () => {
    const seg = s * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
    const P = g.attributes.position, N = g.attributes.normal, b = V(w / 2 - r, h / 2 - r, d / 2 - r), p = V(), n = V();
    const f = (v) => { // resserre les subdivisions dans l'arrondi
      const i = Math.round((v + 0.5) * seg); return i <= s ? -1 + i / s : (i - s - 1) / s;
    };
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i);
      const si = [p.x, p.y, p.z].map((v) => (Math.round((v + 0.5) * seg) <= s ? -1 : 1));
      n.set(f(p.x), f(p.y), f(p.z)).normalize();
      N.setXYZ(i, n.x, n.y, n.z);
      P.setXYZ(i, si[0] * b.x + n.x * r, si[1] * b.y + n.y * r, si[2] * b.z + n.z * r);
    }
    return g;
  });
}

export function rectRond(w, h, r, x = 0, y = 0) {
  const s = new THREE.Shape(), a = x - w / 2, b = y - h / 2;
  s.moveTo(a + r, b); s.lineTo(a + w - r, b); s.quadraticCurveTo(a + w, b, a + w, b + r);
  s.lineTo(a + w, b + h - r); s.quadraticCurveTo(a + w, b + h, a + w - r, b + h);
  s.lineTo(a + r, b + h); s.quadraticCurveTo(a, b + h, a, b + h - r); s.lineTo(a, b + r); s.quadraticCurveTo(a, b, a + r, b);
  return s;
}
export function poly(pts) { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath(); return s; }
export function extrude(shape, prof, bev = 0, seg = 2, courbe = 8) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: prof - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: seg, curveSegments: courbe });
  g.translate(0, 0, -(prof - 2 * bev) / 2);
  return g;
}
export function tour(pts, seg = 32) { return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg); } // axe y

/* Surface paramétrée f(u,v)->Vector3 ; trou(i,j) pour percer une ouverture */
export function surface(nu, nv, f, trou) {
  const P = [], U = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); P.push(p.x, p.y, p.z); U.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (trou && trou(i, j)) continue;
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I); g.computeVertexNormals();
  return g;
}

/* Bande pliée (tôle ondulée) : pts = profil [a, b] ; hauteur le long de y. Normales nettes. */
export function tole(pts, haut) {
  const P = [], N = [], U = [], I = [], L = pts[pts.length - 1][0] - pts[0][0];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = pts[i], [c, d] = pts[i + 1], l = Math.hypot(c - a, d - b), nx = -(d - b) / l, nz = (c - a) / l, k = i * 4;
    P.push(a, 0, b, c, 0, d, c, haut, d, a, haut, b);
    for (let q = 0; q < 4; q++) N.push(nx, 0, nz);
    const u = (a - pts[0][0]) / L, w = (c - pts[0][0]) / L; U.push(u, 0, w, 0, w, 1, u, 1);
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}
/* Profil trapézoïdal d'une tôle : longueur, pas, creux, part de plat */
export function onde(L, pas, creux, plat = 0.26, pente = 0.24) {
  const n = Math.max(1, Math.round(L / pas)), p = L / n, o = [[0, 0]];
  for (let i = 0; i < n; i++) { const x = i * p; o.push([x + p * plat / 2, 0], [x + p * (plat / 2 + pente), -creux], [x + p * (1 - plat / 2 - pente), -creux], [x + p * (1 - plat / 2), 0]); }
  o.push([L, 0]);
  return o;
}

/* ---------- Textures dessinées ---------- */
export function toile(w, h, dessin, { srgb = true, repete = false, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dessin(c.getContext('2d', { willReadFrequently: true }), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
/* Bruit raccordable, valeurs 0..1 */
export function bruit(taille, grilles, graine = 1) {
  const r = hasard(graine), H = new Float32Array(taille * taille); let tot = 0;
  grilles.forEach(([n, a]) => {
    tot += a; const v = Array.from({ length: n * n }, r);
    for (let y = 0; y < taille; y++) for (let x = 0; x < taille; x++) {
      const gx = (x / taille) * n, gy = (y / taille) * n, ix = gx | 0, iy = gy | 0, u = doux(gx - ix), w = doux(gy - iy);
      const A = v[iy * n + ix], B = v[iy * n + (ix + 1) % n], C = v[((iy + 1) % n) * n + ix], D = v[((iy + 1) % n) * n + (ix + 1) % n];
      H[y * taille + x] += a * ((A * (1 - u) + B * u) * (1 - w) + (C * (1 - u) + D * u) * w);
    }
  });
  for (let i = 0; i < H.length; i++) H[i] /= tot;
  return H;
}
export function grain(g, w, h, H, n, force, base = 0.5) { // assombrit / éclaircit un dessin selon un bruit
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = 1 + (H[(y % n) * n + (x % n)] - base) * force, i = (y * w + x) * 4;
    d[i] *= k; d[i + 1] *= k; d[i + 2] *= k;
  }
  g.putImageData(im, 0, 0);
}
export function relief(H, n, force) { // hauteur -> carte de normales
  return toile(n, n, (g) => {
    const im = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (H[y * n + (x + n - 1) % n] - H[y * n + (x + 1) % n]) * force, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * force;
      const l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      im.data[i] = (dx * l * 0.5 + 0.5) * 255; im.data[i + 1] = (dy * l * 0.5 + 0.5) * 255; im.data[i + 2] = (l * 0.5 + 0.5) * 255; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }, { srgb: false, repete: true });
}

/* ---------- Matières communes ---------- */
export const std = (color, roughness = 0.6, metalness = 0, plus = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...plus });
export const M = {
  acier: std(0x8d949b, 0.42, 0.85), galva: std(0xaab0b4, 0.5, 0.7), sombre: std(0x23272c, 0.7, 0.3), noir: std(0x101214, 0.85),
  caoutchouc: std(0x17181a, 0.92), blanc: std(0xe9ecee, 0.45), verre: std(0x0d161e, 0.06, 0.2, { envMapIntensity: 1.6 }), chrome: std(0xdfe4e8, 0.12, 1),
  alu: std(0xc3c8cc, 0.36, 0.8), orange: std(0xe86f1c, 0.45), jaune: std(0xf0b323, 0.5), rouge: std(0xa3241f, 0.55),
  cable: std(0x2b2e31, 0.5, 0.6), feu: std(0xc4161c, 0.3, 0, { emissive: 0x7a0508, emissiveIntensity: 0.7 }), clignot: std(0xff9a2b, 0.35, 0, { emissive: 0x7a3a00, emissiveIntensity: 0.6 }),
};
