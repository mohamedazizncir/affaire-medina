// Les sept suspects, en volumes simples. Chacun a une silhouette reconnaissable.
import * as THREE from 'three';
import { lueur, maille, matiere } from './outils.js';

const S = (r, a = 24) => new THREE.SphereGeometry(r, a, Math.round(a * 0.75));
const C = (h, b, l, n = 20) => new THREE.CylinderGeometry(h, b, l, n);
const T = (r, e, arc = Math.PI * 2) => new THREE.TorusGeometry(r, e, 10, 32, arc);

function corps(g, { peau, haut, bas, large = 1 }) {
  const p = matiere(peau, { roughness: 0.65 }), v = matiere(haut), j = matiere(bas), k = matiere('#17130f', { roughness: 0.4 });
  const tronc = maille(new THREE.CapsuleGeometry(0.34, 0.62, 8, 24), v, [0, 1.32, 0]); tronc.scale.set(large, 1, 0.72 * large); g.add(tronc);
  for (const c of [-1, 1]) {
    g.add(maille(new THREE.CapsuleGeometry(0.135, 0.62, 6, 14), j, [c * 0.17 * large, 0.48, 0]));
    const pied = maille(S(0.15), k, [c * 0.17 * large, 0.08, 0.07]); pied.scale.set(0.85, 0.6, 1.45); g.add(pied);
    g.add(maille(new THREE.CapsuleGeometry(0.095, 0.62, 6, 14), v, [c * (0.42 * large + 0.03), 1.3, 0.02], [0, 0, c * 0.16]), maille(S(0.1), p, [c * (0.47 * large + 0.05), 0.9, 0.03]));
  }
  const tete = new THREE.Group(); tete.position.y = 2.06; tete.name = 'tete';
  const crane = maille(S(0.3, 32), p); crane.scale.set(0.93, 1.08, 0.95); tete.add(crane, maille(S(0.05), p, [0, -0.02, 0.29]));
  g.add(maille(C(0.1, 0.12, 0.2), p, [0, 1.76, 0]));
  for (const c of [-1, 1]) {
    const o = maille(S(0.052), matiere('#fff', { roughness: 0.2 }), [c * 0.11, 0.05, 0.25]), i = maille(S(0.027), matiere('#1a0f08', { roughness: 0.1 }), [c * 0.11, 0.05, 0.294]);
    o.castShadow = i.castShadow = false;
    tete.add(o, i, maille(S(0.055), p, [c * 0.285, 0, 0]));
    tete.add(maille(new THREE.BoxGeometry(0.11, 0.022, 0.03), matiere('#1c130d'), [c * 0.11, 0.135, 0.275], [0, 0, -c * 0.1]));
  }
  tete.add(maille(T(0.075, 0.013, Math.PI), matiere('#7a3029'), [0, -0.11, 0.255], [0.25, 0, Math.PI]));
  g.add(tete);
  return tete;
}

const allures = {
  hedi(g) {
    const t = corps(g, { peau: '#c98f63', haut: '#6b2430', bas: '#2b2430', large: 1.24 }), n = matiere('#2a2422');
    t.add(maille(C(0.24, 0.27, 0.22), matiere('#b3182a'), [0, 0.3, -0.02]), maille(C(0.012, 0.012, 0.16, 6), n, [0.12, 0.38, 0.1], [0, 0, 0.7]));
    for (const c of [-1, 1]) t.add(maille(new THREE.CapsuleGeometry(0.035, 0.1, 4, 8), n, [c * 0.065, -0.075, 0.285], [0, 0, c * 1.25]));
    g.add(maille(new THREE.BoxGeometry(0.62, 0.62, 0.05), matiere('#c79a3b'), [0, 1.32, 0.3]), maille(T(0.09, 0.012), matiere('#e0b64f', { metalness: 0.9, roughness: 0.2 }), [0.18, 1.18, 0.35]));
  },
  selma(g) {
    const t = corps(g, { peau: '#dba97e', haut: '#e9ecec', bas: '#2f6f73', large: 0.88 }), c = matiere('#3a1f14');
    const cheveux = maille(S(0.325), c, [0, 0.07, -0.05]); t.add(cheveux, maille(S(0.15), c, [0, 0.38, -0.1]));
    for (const k of [-1, 1]) t.add(maille(T(0.083, 0.011), matiere('#0c0c0c'), [k * 0.11, 0.05, 0.3]));
    t.add(maille(new THREE.BoxGeometry(0.06, 0.012, 0.012), matiere('#0c0c0c'), [0, 0.06, 0.31]));
    g.add(maille(new THREE.BoxGeometry(0.4, 0.75, 0.03), matiere('#2f6f73'), [0, 1.12, 0.26]), maille(C(0.012, 0.012, 0.34, 8), matiere('#b98b3b'), [-0.47, 0.97, 0.12], [0.7, 0, 0]));
  },
  ines(g) {
    const t = corps(g, { peau: '#e3b48b', haut: '#7d3f7a', bas: '#7d3f7a', large: 0.88 }), c = matiere('#5a2a16');
    g.add(maille(C(0.24, 0.52, 0.95, 28), matiere('#8a4f86'), [0, 0.72, 0]));
    const h = maille(S(0.34), c, [0, 0.06, -0.07]), b = maille(new THREE.CapsuleGeometry(0.25, 0.42, 6, 18), c, [0, -0.25, -0.15]); b.scale.z = 0.55; t.add(h, b);
    for (const k of [-1, 1]) t.add(maille(S(0.03), matiere('#f0cb5b', { metalness: 1, roughness: 0.15 }), [k * 0.29, -0.09, 0.03]));
    g.add(maille(T(0.15, 0.018), matiere('#f0cb5b', { metalness: 1, roughness: 0.15 }), [0, 1.7, 0.08], [1.25, 0, 0]));
  },
  youssef(g) {
    const t = corps(g, { peau: '#a86f47', haut: '#2b3857', bas: '#1c2436', large: 1.1 }), b = matiere('#1c2540');
    t.add(maille(C(0.33, 0.28, 0.15), b, [0, 0.27, 0]), maille(C(0.27, 0.29, 0.03), matiere('#0b0d14', { roughness: 0.2 }), [0, 0.19, 0.13]), maille(S(0.045), matiere('#e0b64f', { metalness: 0.9, roughness: 0.2 }), [0, 0.28, 0.31]));
    const barbe = maille(S(0.27), matiere('#201610'), [0, -0.09, 0.02]); barbe.scale.set(0.95, 0.8, 0.95); t.add(barbe);
    g.add(maille(C(0.045, 0.045, 0.3), matiere('#111'), [0.54, 0.9, 0.14], [1.4, 0, 0]), maille(C(0.075, 0.05, 0.08), lueur('#ffe9ae', 2.5), [0.54, 0.86, 0.32], [1.4, 0, 0]), maille(new THREE.BoxGeometry(0.13, 0.09, 0.02), matiere('#e0b64f', { metalness: 0.9 }), [0.17, 1.52, 0.26]));
  },
  nour(g) {
    const t = corps(g, { peau: '#d49a6c', haut: '#b06a2c', bas: '#33415c', large: 0.92 }), n = matiere('#120d0b');
    const r = [[0, 0.26, 0], [0.18, 0.2, 0], [-0.18, 0.2, 0], [0.26, 0.05, -0.06], [-0.26, 0.05, -0.06], [0, 0.18, -0.2], [0.15, 0.02, -0.22], [-0.15, 0.02, -0.22], [0.1, 0.29, 0.08], [-0.1, 0.29, 0.08]];
    for (const p of r) t.add(maille(S(0.14, 14), n, p));
    g.add(maille(new THREE.BoxGeometry(0.3, 0.2, 0.13), n, [0, 1.25, 0.32]), maille(C(0.075, 0.085, 0.14), matiere('#2c2c33', { metalness: 0.5, roughness: 0.3 }), [0, 1.25, 0.43], [Math.PI / 2, 0, 0]), maille(C(0.055, 0.055, 0.01), lueur('#4a7dff', 0.8), [0, 1.25, 0.505], [Math.PI / 2, 0, 0]));
    g.add(maille(T(0.3, 0.014, Math.PI), n, [0, 1.36, 0.18], [-0.35, 0, 0]));
  },
  aziz(g) {
    const t = corps(g, { peau: '#d8a273', haut: '#2b6fb0', bas: '#23262e', large: 0.96 }), n = matiere('#1b120d'), gris = matiere('#c9ced6', { metalness: 0.6, roughness: 0.3 });
    t.add(maille(S(0.32), n, [0, 0.08, -0.05])); for (const p of [[0, 0.33, 0.1], [0.13, 0.32, 0.05], [-0.13, 0.31, 0.06], [0.04, 0.38, -0.06]]) t.add(maille(new THREE.ConeGeometry(0.07, 0.2, 6), n, p, [0.4, 0, -p[0] * 3]));
    for (const c of [-1, 1]) { t.add(maille(C(0.095, 0.095, 0.07), matiere('#ff5d3a'), [c * 0.315, 0, 0], [0, 0, Math.PI / 2]), maille(T(0.083, 0.011), matiere('#0c0c0c'), [c * 0.11, 0.05, 0.3])); t.add(maille(new THREE.BoxGeometry(0.09, 0.02, 0.02), matiere('#a9764f'), [c * 0.11, -0.035, 0.28])); }
    t.add(maille(T(0.33, 0.022, Math.PI), matiere('#ff5d3a')));
    const capuche = maille(T(0.2, 0.07), matiere('#245f99'), [0, 1.72, -0.03], [Math.PI / 2, 0, 0]); g.add(capuche);
    const pc = new THREE.Group(); pc.add(maille(new THREE.BoxGeometry(0.56, 0.025, 0.36), gris), maille(new THREE.BoxGeometry(0.56, 0.36, 0.02), gris, [0, 0.17, 0.2], [0.25, 0, 0]), maille(new THREE.PlaneGeometry(0.5, 0.3), lueur('#7dffb0', 1.1), [0, 0.17, 0.185], [0.25, Math.PI, 0]), maille(new THREE.CircleGeometry(0.05, 20), lueur('#ffffff', 1), [0, 0.18, 0.216], [0.25, 0, 0]));
    pc.position.set(0, 1.12, 0.42); g.add(pc);
  },
  karim(g) {
    const t = corps(g, { peau: '#bd8354', haut: '#ece3cf', bas: '#4b3a2a' }), n = matiere('#17100c'), bois = matiere('#9a5a24', { roughness: 0.3 });
    const h = maille(S(0.32), n, [0, 0.08, -0.05]), b = maille(S(0.13), n, [0, -0.25, 0.14]); b.scale.set(1, 0.75, 0.8); t.add(h, b);
    for (const c of [-1, 1]) { const v = maille(new THREE.BoxGeometry(0.17, 0.72, 0.05), matiere('#3f6b3a'), [c * 0.2, 1.33, 0.25], [0, 0, c * 0.06]); g.add(v); }
    const oud = new THREE.Group(), caisse = maille(S(0.3), bois); caisse.scale.set(1, 1.25, 0.5);
    oud.add(caisse, maille(C(0.075, 0.075, 0.02), matiere('#1a0d05'), [0, 0.05, 0.15], [Math.PI / 2, 0, 0]), maille(new THREE.BoxGeometry(0.075, 0.6, 0.05), matiere('#3a2010'), [0, 0.6, 0.02]), maille(new THREE.BoxGeometry(0.07, 0.24, 0.045), matiere('#3a2010'), [0, 0.93, -0.08], [-1, 0, 0]));
    for (let i = -2; i <= 2; i++) oud.add(maille(C(0.003, 0.003, 1.05, 4), lueur('#ffe9b0', 0.5), [i * 0.012, 0.36, 0.16]));
    oud.position.set(0.1, 1.12, 0.38); oud.rotation.z = -1.05; g.add(oud);
  },
};

export function creerPersonnage(id) {
  const g = new THREE.Group(); allures[id](g); g.userData.id = id;
  return g;
}

export function portrait(renderer, id, couleur) {
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20), p = creerPersonnage(id), L = 320;
  s.background = new THREE.Color(couleur).multiplyScalar(0.55); s.add(new THREE.HemisphereLight('#fff4e0', '#40304a', 1.6), p);
  const a = new THREE.DirectionalLight('#ffd9a0', 3); a.position.set(3, 4, 4); const b = new THREE.DirectionalLight('#6f8dff', 2.5); b.position.set(-4, 2, -2); s.add(a, b);
  p.rotation.y = -0.28; cam.position.set(0, 2.05, 3.1); cam.lookAt(0, 1.93, 0);
  const cible = new THREE.WebGLRenderTarget(L, L, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(L * L * 4);
  renderer.setRenderTarget(cible); renderer.render(s, cam); renderer.readRenderTargetPixels(cible, 0, 0, L, L, px); renderer.setRenderTarget(null); cible.dispose();
  const c = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d'), im = x.createImageData(L, L);
  for (let y = 0; y < L; y++) im.data.set(px.subarray((L - 1 - y) * L * 4, (L - y) * L * 4), y * L * 4);
  x.putImageData(im, 0, 0);
  return c;
}
