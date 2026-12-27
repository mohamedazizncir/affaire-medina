// Petits outils partagés : animations, matières et textures dessinées par le code (aucune image externe).
import * as THREE from 'three';

const animations = new Set();
export const doux = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
export const rebond = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export function animer(duree, pas, courbe = doux) {
  return new Promise((fin) => animations.add({ debut: null, duree, pas, courbe, fin }));
}

export function avancer(maintenant) {
  for (const a of animations) {
    a.debut ??= maintenant;
    const x = Math.min(1, (maintenant - a.debut) / a.duree);
    a.pas(a.courbe(x));
    if (x === 1) { animations.delete(a); a.fin(); }
  }
}

// Suite pseudo-aléatoire fixe : le décor est identique à chaque lancement.
export function hasard(graine) {
  return () => {
    graine = (graine + 0x6d2b79f5) | 0;
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function peindre(l, h, dessin, repeter) {
  const c = document.createElement('canvas');
  c.width = l; c.height = h;
  dessin(c.getContext('2d'), l, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeter) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeter); }
  return t;
}

export const matiere = (couleur, plus = {}) => new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.8, ...plus });
export const lueur = (couleur, force = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: couleur, emissiveIntensity: force });

export function maille(geometrie, mat, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
  const m = new THREE.Mesh(geometrie, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function zellige(repeter, fonds = ['#0f4c5c', '#e9e0cc', '#c8862b', '#13315c']) {
  return peindre(256, 256, (c, l) => {
    c.fillStyle = fonds[1]; c.fillRect(0, 0, l, l);
    const etoile = (x, y, r, couleur) => {
      c.fillStyle = couleur; c.strokeStyle = '#1b1b1b55'; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8, d = i % 2 ? r * 0.72 : r;
        c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      c.closePath(); c.fill(); c.stroke();
    };
    for (const [x, y] of [[0, 0], [l, 0], [0, l], [l, l]]) etoile(x, y, 88, fonds[3]);
    etoile(l / 2, l / 2, 100, fonds[0]); etoile(l / 2, l / 2, 52, fonds[2]); etoile(l / 2, l / 2, 24, fonds[1]);
    for (const [x, y] of [[l / 2, 0], [0, l / 2], [l, l / 2], [l / 2, l]]) etoile(x, y, 26, fonds[2]);
  }, repeter);
}

export function crepi(teinte, repeter = [1, 1]) {
  const r = hasard(7);
  return peindre(256, 256, (c, l) => {
    c.fillStyle = teinte; c.fillRect(0, 0, l, l);
    for (let i = 0; i < 1500; i++) {
      c.fillStyle = r() > 0.5 ? '#ffffff0c' : '#0000000b';
      c.beginPath(); c.arc(r() * l, r() * l, r() * 9, 0, 7); c.fill();
    }
  }, repeter);
}

export function etiquette(texte, { taille = 44, couleur = '#fff3dc', fond = null, police = 'Special Elite' } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = `${taille}px "${police}"`;
  c.width = x.measureText(texte).width + 40; c.height = taille * 1.7;
  x.font = `${taille}px "${police}"`;
  if (fond) { x.fillStyle = fond; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 14); x.fill(); }
  x.fillStyle = couleur; x.textBaseline = 'middle'; x.fillText(texte, 20, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(c.width / 100, c.height / 100, 1);
  return s;
}

export function halo(couleur, taille) {
  const t = peindre(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(0.25, '#ffffff66'); g.addColorStop(1, '#ffffff00');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: couleur, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(taille);
  return s;
}

export function lanterne(couleur = '#ffb454') {
  const g = new THREE.Group(), metal = matiere('#5b4322', { metalness: 0.8, roughness: 0.4 });
  g.add(maille(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), metal, [0, 0.62, 0]));
  g.add(maille(new THREE.ConeGeometry(0.24, 0.24, 8), metal, [0, 0.34, 0]));
  g.add(maille(new THREE.CylinderGeometry(0.2, 0.14, 0.42, 8, 1, true), new THREE.MeshStandardMaterial({ color: metal.color, wireframe: true, emissive: couleur, emissiveIntensity: 0.6 })));
  g.add(maille(new THREE.SphereGeometry(0.11, 12, 10), lueur(couleur, 4)));
  g.add(maille(new THREE.ConeGeometry(0.15, 0.14, 8), metal, [0, -0.27, 0], [Math.PI, 0, 0]));
  g.children[3].castShadow = false;
  g.add(halo(couleur, 2.2));
  return g;
}
