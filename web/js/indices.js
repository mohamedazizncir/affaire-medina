// Les six indices, modélisés par le code. Leur rendu est l'image que CLIP reçoit.
import * as THREE from 'three';
import { lueur, maille, matiere, peindre } from './outils.js';

const laiton = () => matiere('#c9972f', { metalness: 0.75, roughness: 0.3 });
const profil = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 36);

const modeles = {
  cle(g) {
    const m = laiton();
    g.add(maille(new THREE.TorusGeometry(0.3, 0.075, 14, 32), m, [0, 0.72, 0]), maille(new THREE.CylinderGeometry(0.065, 0.065, 1.25, 16), m, [0, -0.18, 0]),
      maille(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16), m, [0, 0.38, 0]), maille(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 16), m, [0, 0.24, 0]));
    for (const [y, l] of [[-0.45, 0.3], [-0.58, 0.2], [-0.71, 0.32]]) g.add(maille(new THREE.BoxGeometry(l, 0.085, 0.07), m, [l / 2, y, 0]));
  },
  parapluie(g) {
    const toile = matiere('#191a22', { side: THREE.DoubleSide, roughness: 0.55 }), metal = matiere('#9aa0a8', { metalness: 0.8, roughness: 0.3 });
    const geo = new THREE.SphereGeometry(1, 8, 10, 0, Math.PI * 2, 0, 1.15); geo.scale(1, 0.72, 1);
    const t = maille(geo, toile, [0, 0.05, 0]); t.material.flatShading = true; g.add(t);
    g.add(maille(new THREE.CylinderGeometry(0.028, 0.028, 1.7, 10), metal, [0, 0.02, 0]), maille(new THREE.ConeGeometry(0.035, 0.18, 10), metal, [0, 0.85, 0]));
    g.add(maille(new THREE.TorusGeometry(0.13, 0.042, 10, 20, Math.PI), matiere('#6b3d1e'), [0.13, -0.85, 0], [Math.PI, 0, 0]));
    g.rotation.set(0.25, 0, -0.35);
  },
  the(g) {
    const verre = new THREE.MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: 0.32, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
    g.add(maille(profil([[0, -0.55], [0.3, -0.55], [0.33, -0.3], [0.3, 0.05], [0.42, 0.6]]), verre));
    g.add(maille(profil([[0, -0.51], [0.28, -0.51], [0.31, -0.3], [0.285, 0.05], [0.36, 0.38], [0, 0.38]]), matiere('#b5560f', { roughness: 0.15, emissive: '#7a2f00', emissiveIntensity: 0.35 })));
    g.add(maille(profil([[0, -0.6], [0.42, -0.6], [0.62, -0.5], [0.6, -0.53], [0.4, -0.64]]), matiere('#f2ead8', { side: THREE.DoubleSide, roughness: 0.3 })));
    const menthe = matiere('#3f8f3a');
    for (let i = 0; i < 6; i++) { const f = maille(new THREE.SphereGeometry(0.13, 10, 8), menthe, [Math.cos(i) * 0.13, 0.5 + (i % 3) * 0.07, Math.sin(i * 2) * 0.13], [i, i * 0.7, 0.4]); f.scale.set(1, 0.2, 0.55); g.add(f); }
    g.add(maille(new THREE.TorusGeometry(0.42, 0.012, 8, 40), laiton(), [0, 0.59, 0], [Math.PI / 2, 0, 0]));
  },
  bougie(g) {
    const cire = matiere('#f3e6c8', { roughness: 0.5, emissive: '#c4752a', emissiveIntensity: 0.18 });
    g.add(maille(new THREE.CylinderGeometry(0.2, 0.22, 0.95, 24), cire, [0, 0, 0]));
    for (const [a, h] of [[0.4, 0.3], [2.2, 0.45], [4, 0.22]]) g.add(maille(new THREE.CapsuleGeometry(0.035, h, 4, 8), cire, [Math.cos(a) * 0.2, 0.45 - h / 2, Math.sin(a) * 0.2]));
    g.add(maille(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 6), matiere('#1a1209'), [0, 0.53, 0]));
    const f = maille(profil([[0, 0], [0.07, 0.07], [0.055, 0.17], [0, 0.34]]), lueur('#ffb13b', 3.2), [0, 0.55, 0]); f.castShadow = false; f.name = 'flamme'; g.add(f);
    const m = laiton();
    g.add(maille(profil([[0, -0.52], [0.5, -0.52], [0.56, -0.42], [0.52, -0.46], [0, -0.47]]), m), maille(new THREE.TorusGeometry(0.13, 0.03, 8, 20), m, [0.62, -0.45, 0]));
  },
  carnet(g) {
    const cuir = matiere('#a3202a', { roughness: 0.6 }), pages = matiere('#f5ecd6');
    g.add(maille(new THREE.BoxGeometry(1.02, 1.36, 0.05), cuir, [0, 0, 0.13]), maille(new THREE.BoxGeometry(1.02, 1.36, 0.05), cuir, [0, 0, -0.13]),
      maille(new THREE.BoxGeometry(0.05, 1.36, 0.31), cuir, [-0.51, 0, 0]), maille(new THREE.BoxGeometry(0.95, 1.28, 0.22), pages, [0, 0, 0]));
    const titre = peindre(256, 340, (c) => {
      c.fillStyle = '#a3202a'; c.fillRect(0, 0, 256, 340); c.strokeStyle = '#e2b659'; c.lineWidth = 6; c.strokeRect(20, 20, 216, 300);
      c.fillStyle = '#e2b659'; c.font = '34px "Special Elite"'; c.textAlign = 'center'; c.fillText('NOTES', 128, 130); c.font = '22px "Special Elite"'; c.fillText('S. K.', 128, 180);
    });
    g.add(maille(new THREE.PlaneGeometry(0.98, 1.32), new THREE.MeshStandardMaterial({ map: titre, roughness: 0.6 }), [0.01, 0, 0.158]));
    g.rotation.y = -0.5;
  },
  montre(g) {
    const or = laiton();
    const cadran = peindre(512, 512, (c) => {
      c.fillStyle = '#fbf5e4'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.fillStyle = '#1c1712'; c.font = 'bold 46px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = (i * Math.PI) / 6; c.fillText(n, Math.sin(a) * 188, -Math.cos(a) * 188); });
      const aiguille = (a, l, e) => { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-e, 22); c.lineTo(0, -l); c.lineTo(e, 22); c.fill(); c.restore(); };
      aiguille(((10 + 12 / 60) * Math.PI) / 6, 105, 11); aiguille((12 * Math.PI) / 30, 160, 7); c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill();
    });
    g.add(maille(new THREE.CylinderGeometry(0.66, 0.66, 0.16, 48), or, [0, 0, 0], [Math.PI / 2, 0, 0]), maille(new THREE.TorusGeometry(0.64, 0.055, 12, 48), or, [0, 0, 0.08]));
    g.add(maille(new THREE.CircleGeometry(0.6, 48), new THREE.MeshStandardMaterial({ map: cadran, roughness: 0.4 }), [0, 0, 0.09]));
    g.add(maille(new THREE.CylinderGeometry(0.07, 0.07, 0.15, 12), or, [0, 0.74, 0]), maille(new THREE.TorusGeometry(0.12, 0.026, 8, 20), or, [0, 0.9, 0]));
    for (let i = 0; i < 9; i++) g.add(maille(new THREE.TorusGeometry(0.055, 0.016, 6, 12), or, [0.1 + i * 0.075, 0.98 - (i * (8 - i)) * 0.012 + i * 0.02, 0], [0, i % 2 ? Math.PI / 2 : 0, 0.3]));
  },
};

export function creerIndice(id) {
  const dehors = new THREE.Group(), g = new THREE.Group();
  modeles[id](g); dehors.add(g); dehors.userData.id = id;
  return dehors;
}

// Photo de l'indice seul, sur fond neutre : c'est ce que voit CLIP.
export async function photographier(renderer, id, angle = 0) {
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 20), objet = creerIndice(id);
  s.background = new THREE.Color('#cfd3d6');
  s.add(new THREE.HemisphereLight('#ffffff', '#8a8f98', 2.4)); const l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(2, 3, 4); s.add(l);
  objet.rotation.y = angle; s.add(objet);
  const boite = new THREE.Box3().setFromObject(objet), centre = boite.getCenter(new THREE.Vector3()), rayon = boite.getSize(new THREE.Vector3()).length() / 2;
  cam.position.copy(centre).add(new THREE.Vector3(0, rayon * 0.5, rayon * 3.9)); cam.lookAt(centre);
  const T = 336, cible = new THREE.WebGLRenderTarget(T, T, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(T * T * 4);
  renderer.setRenderTarget(cible); renderer.render(s, cam); renderer.readRenderTargetPixels(cible, 0, 0, T, T, px); renderer.setRenderTarget(null); cible.dispose();
  const c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d'), im = x.createImageData(T, T);
  for (let y = 0; y < T; y++) im.data.set(px.subarray((T - 1 - y) * T * 4, (T - y) * T * 4), y * T * 4);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  x.putImageData(im, 0, 0);
  return { toile: c, blob: await new Promise((r) => c.toBlob(r, 'image/png')) };
}
