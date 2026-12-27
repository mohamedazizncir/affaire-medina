// Scène 1 : la médina, la nuit, sous la pluie.
import * as THREE from 'three';
import { animer, crepi, halo, hasard, lanterne, lueur, maille, matiere, peindre } from './outils.js';

function arche(largeur, hauteur, epaisseur, mat) {
  const f = new THREE.Shape(), l = largeur / 2;
  f.moveTo(-l, 0); f.lineTo(-l, hauteur); f.lineTo(l, hauteur); f.lineTo(l, 0); f.lineTo(l - 0.5, 0);
  // Arc outrepassé, comme dans la médina de Tunis.
  f.lineTo(l - 0.5, hauteur * 0.5); f.absarc(0, hauteur * 0.52, l - 0.4, 0, Math.PI, false); f.lineTo(-l + 0.5, 0);
  return maille(new THREE.ExtrudeGeometry(f, { depth: epaisseur, bevelEnabled: false }), mat);
}

function porte(couleur) {
  const t = peindre(256, 384, (c, l, h) => {
    c.fillStyle = couleur; c.fillRect(0, 0, l, h);
    c.strokeStyle = '#0006'; c.lineWidth = 4; c.strokeRect(6, 6, l - 12, h - 12);
    c.beginPath(); c.moveTo(l / 2, 0); c.lineTo(l / 2, h); c.stroke();
    c.fillStyle = '#17120c';
    for (const cx of [l * 0.26, l * 0.74]) for (const cy of [h * 0.35, h * 0.68]) for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8, r = i % 2 ? 24 : 42;
      c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4.5, 0, 7); c.fill();
    }
  });
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 });
}

export function creerRue() {
  const scene = new THREE.Scene(), r = hasard(42);
  scene.background = new THREE.Color('#0a1130');
  scene.fog = new THREE.FogExp2('#101a40', 0.028);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 220);
  scene.add(new THREE.HemisphereLight('#6d86d8', '#1a1424', 0.9));
  const lune = new THREE.DirectionalLight('#9db4ff', 1.3); lune.position.set(-14, 26, -30); scene.add(lune);

  const paves = peindre(512, 512, (c, l) => {
    c.fillStyle = '#15171f'; c.fillRect(0, 0, l, l);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) {
      const v = 42 + r() * 26; c.fillStyle = `rgb(${v},${v + 2},${v + 12})`;
      c.beginPath(); c.roundRect(x * 64 + (y % 2) * 32 + 3, y * 32 + 3, 58, 26, 8); c.fill();
    }
  }, [3, 26]);
  scene.add(maille(new THREE.PlaneGeometry(9, 90), new THREE.MeshStandardMaterial({ map: paves, roughness: 0.28, metalness: 0.35 }), [0, 0, -30], [-Math.PI / 2, 0, 0]));

  const murs = ['#e8e2d4', '#dcd3c0', '#efe9dc', '#d7c7a8'].map((t) => new THREE.MeshStandardMaterial({ map: crepi(t, [2, 2]), roughness: 0.95 }));
  const portes = ['#1f63a8', '#1f63a8', '#c79a2b', '#2a7d74'].map(porte);
  const fenetre = lueur('#ffa94d', 1.5), encadre = matiere('#b99b6b'), volet = matiere('#1f63a8');
  const lampes = [];
  for (const cote of [-1, 1]) {
    for (let z = 6; z > -58;) {
      const prof = 5 + r() * 4, haut = 5.5 + r() * 4.5, x = cote * (3.6 + r() * 0.5), mur = murs[Math.floor(r() * 4)];
      const b = new THREE.Group(); b.position.set(x, 0, z - prof / 2);
      b.add(maille(new THREE.BoxGeometry(4, haut, prof), mur, [cote * 2, haut / 2, 0]));
      b.add(maille(new THREE.BoxGeometry(4.2, 0.2, prof + 0.1), encadre, [cote * 2, haut, 0]));
      const face = -cote * (Math.PI / 2);
      b.add(maille(new THREE.PlaneGeometry(1.9, 2.9), portes[Math.floor(r() * 4)], [-cote * 0.03, 1.45, prof * 0.18], [0, face, 0]));
      const cintre = maille(new THREE.TorusGeometry(1.02, 0.12, 8, 20, Math.PI), encadre, [-cote * 0.04, 2.55, prof * 0.18], [0, face, 0]); b.add(cintre);
      for (let i = 0; i < 2; i++) if (r() > 0.25) {
        const zf = (i - 0.5) * prof * 0.5, yf = 4.1 + r() * 0.5;
        b.add(maille(new THREE.PlaneGeometry(0.95, 1.2), r() > 0.35 ? fenetre : volet, [-cote * 0.05, yf, zf], [0, face, 0]));
        for (let k = -2; k <= 2; k++) b.add(maille(new THREE.BoxGeometry(0.05, 1.3, 0.05), volet, [-cote * 0.12, yf, zf + k * 0.2]));
      }
      scene.add(b);
      if (r() > 0.25 && z - prof * 0.9 < -9) { // pas de lanterne devant la caméra : elle masquerait le titre
        const l = lanterne(); l.position.set(x - cote * 0.6, 3.5, z - prof * 0.9); scene.add(l); lampes.push(l);
      }
      z -= prof;
    }
  }
  // Peu de vraies lumières (coûteuses) : les autres lanternes brillent par leur halo.
  const feux = lampes.filter((_, i) => i % 3 === 0).slice(0, 5).map((l) => {
    const p = new THREE.PointLight('#ffab4a', 26, 13, 1.8); p.position.copy(l.position); scene.add(p); return p;
  });
  for (const z of [-9, -25, -41]) { const a = arche(8.4, 6.4, 1.2, murs[0]); a.position.z = z; scene.add(a); }

  // Le palais, au bout de la ruelle.
  scene.add(maille(new THREE.BoxGeometry(16, 11, 3), murs[2], [0, 5.5, -60]));
  const seuil = maille(new THREE.PlaneGeometry(3.2, 4.4), lueur('#ffc46b', 2.1), [0, 2.2, -58.45]); scene.add(seuil);
  scene.add(maille(new THREE.TorusGeometry(1.75, 0.22, 10, 30, Math.PI), encadre, [0, 4, -58.4]));
  const lueurPorte = halo('#ffb454', 12); lueurPorte.position.set(0, 2.6, -57.8); scene.add(lueurPorte);
  const feuPorte = new THREE.PointLight('#ffb454', 60, 20, 1.6); feuPorte.position.set(0, 3, -56); scene.add(feuPorte);

  // Minaret carré, lune et étoiles.
  const minaret = new THREE.Group(); minaret.position.set(9, 0, -72);
  minaret.add(maille(new THREE.BoxGeometry(5, 26, 5), murs[3], [0, 13, 0]), maille(new THREE.BoxGeometry(6, 0.7, 6), encadre, [0, 24, 0]),
    maille(new THREE.BoxGeometry(2.6, 4, 2.6), murs[3], [0, 28, 0]), maille(new THREE.ConeGeometry(2.1, 2.6, 4), matiere('#2a7d74'), [0, 31.3, 0], [0, Math.PI / 4, 0]));
  scene.add(minaret);
  const disque = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshBasicMaterial({ color: '#fff4d6', fog: false })); disque.position.set(-20, 42, -120); scene.add(disque);
  const auraLune = halo('#8fa8ff', 46); auraLune.material.fog = false; auraLune.position.set(-20, 42, -121); scene.add(auraLune);
  const pts = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) pts.set([(r() - 0.5) * 260, 18 + r() * 90, -130 + r() * 20], i * 3);
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: '#dfe8ff', size: 0.35, fog: false })));

  // Un chat, témoin silencieux.
  const chat = new THREE.Group(), noir = matiere('#08080c', { roughness: 0.6 });
  chat.add(maille(new THREE.SphereGeometry(0.26, 14, 12), noir, [0, 0.26, 0]), maille(new THREE.SphereGeometry(0.17, 14, 12), noir, [0, 0.58, 0.1]));
  for (const c of [-1, 1]) {
    chat.add(maille(new THREE.ConeGeometry(0.06, 0.13, 4), noir, [c * 0.09, 0.75, 0.08]));
    chat.add(maille(new THREE.SphereGeometry(0.026, 8, 8), lueur('#b6ff6a', 5), [c * 0.065, 0.61, 0.255]));
  }
  const queue = maille(new THREE.TorusGeometry(0.22, 0.035, 6, 16, 3.6), noir, [0.3, 0.24, -0.05]); chat.add(queue);
  chat.position.set(-2.3, 1.05, -4.5); chat.rotation.y = 0.45; scene.add(chat);
  scene.add(maille(new THREE.BoxGeometry(1.2, 1.05, 1.2), matiere('#6b4a2b'), [-2.35, 0.52, -4.5], [0, 0.3, 0]));

  const N = 1500, gouttes = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) { const x = (r() - 0.5) * 18, y = r() * 16, z = (r() - 0.5) * 26; gouttes.set([x, y, z, x + 0.02, y - 0.42, z], i * 6); }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(gouttes, 3));
  const pluie = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#a9c1ff', transparent: true, opacity: 0.32 })); pluie.frustumCulled = false; scene.add(pluie);

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const trajet = new THREE.CatmullRomCurve3([V(-4, 17, 26), V(1, 11, 15), V(0.4, 3.2, 5), V(-0.3, 2, -3)]);
  const vise = new THREE.CatmullRomCurve3([V(2, 10, -40), V(0, 5, -30), V(0, 2.8, -24), V(0, 2.7, -30)]);
  const entree = new THREE.CatmullRomCurve3([V(-0.3, 2, -3), V(0.4, 1.9, -20), V(-0.3, 1.9, -40), V(0, 2.2, -57.6)]);
  const souris = { x: 0, y: 0 }, base = trajet.getPoint(0), cible = vise.getPoint(0);
  let eclair = 0;

  return {
    scene, camera,
    arriver: () => animer(6500, (x) => { base.copy(trajet.getPoint(x)); cible.copy(vise.getPoint(x)); }),
    entrer: () => animer(4200, (x) => { base.copy(entree.getPoint(x)); cible.set(0, 2.4, -58); }),
    eclair: () => { eclair = 1; },
    souris: (x, y) => { souris.x = x; souris.y = y; },
    pluie,
    maj(dt, t) {
      camera.position.set(base.x + souris.x * 0.25, base.y + souris.y * 0.12, base.z);
      camera.lookAt(cible.x + souris.x * 1.6, cible.y - souris.y * 0.8, cible.z);
      const p = geo.attributes.position.array;
      for (let i = 0; i < N * 6; i += 6) {
        let y = p[i + 1] - dt * 17; if (y < 0) y += 16;
        p[i + 1] = y; p[i + 4] = y - 0.42;
      }
      geo.attributes.position.needsUpdate = true; pluie.position.z = camera.position.z - 9;
      feux.forEach((f, i) => { f.intensity = 24 + Math.sin(t * 7 + i * 2) * 3 + Math.sin(t * 17 + i) * 2; });
      lampes.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.3 + i) * 0.05; });
      queue.rotation.z = Math.sin(t * 1.8) * 0.35;
      eclair = Math.max(0, eclair - dt * 1.6);
      const flash = eclair > 0 ? eclair * (0.6 + 0.4 * Math.sin(t * 60)) : 0;
      lune.intensity = 1.3 + flash * 9; scene.background.set('#0a1130').lerp(new THREE.Color('#8ea6ff'), flash * 0.5);
    },
  };
}
