// Scène 2 : la salle des astres. On clique sur les indices, ils s'envolent vers l'enquêteur.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { animer, crepi, halo, hasard, lanterne, lueur, maille, matiere, peindre, rebond, zellige } from './outils.js';
import { creerIndice } from './indices.js';

const PLACES = { cle: [-1.7, 0.42, 2.1], parapluie: [3.7, 0.75, 1.5], the: [-4, 1.62, -0.7], bougie: [1.9, 0.42, 2.7], carnet: [4.1, 1.72, -1.7], montre: [0.2, 0.42, 3.4] };
const TAILLES = { cle: 0.42, parapluie: 0.8, the: 0.5, bougie: 0.5, carnet: 0.42, montre: 0.42 };

export function creerSalle(canvas) {
  const scene = new THREE.Scene(), r = hasard(5);
  scene.background = new THREE.Color('#0b0d1a'); scene.fog = new THREE.FogExp2('#0d1022', 0.03);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 60); camera.position.set(0, 3.6, 9.4);
  const controles = new OrbitControls(camera, canvas);
  Object.assign(controles, { enablePan: false, enableDamping: true, minDistance: 5, maxDistance: 10, minPolarAngle: 0.85, maxPolarAngle: 1.5, minAzimuthAngle: -0.75, maxAzimuthAngle: 0.75, enabled: false });
  controles.target.set(0, 1.5, 0);

  const ambiance = new THREE.HemisphereLight('#7f93d8', '#3a2415', 0.75); scene.add(ambiance);
  const mur = new THREE.MeshStandardMaterial({ map: crepi('#c9b48d', [3, 2]), roughness: 0.95 });
  const lambris = new THREE.MeshStandardMaterial({ map: zellige([9, 1.4]), roughness: 0.3 });
  const bois = matiere('#4a2c17', { roughness: 0.6 }), boisClair = matiere('#7b4d28', { roughness: 0.55 });
  scene.add(maille(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: zellige([7, 7]), color: '#a9a29a', roughness: 0.22, metalness: 0.1 }), [0, 0, 1], [-Math.PI / 2, 0, 0]));
  const pans = [[[0, 3, -5], 0], [[-7, 3, 1], Math.PI / 2], [[7, 3, 1], -Math.PI / 2]];
  for (const [p, ry] of pans) {
    scene.add(maille(new THREE.PlaneGeometry(14, 6.4), mur, [p[0], 3.2, p[2]], [0, ry, 0]));
    const d = 0.04, n = [Math.sin(ry) * d, 0, Math.cos(ry) * d];
    scene.add(maille(new THREE.PlaneGeometry(14, 1.7), lambris, [p[0] + n[0], 0.85, p[2] + n[2]], [0, ry, 0]));
    scene.add(maille(new THREE.BoxGeometry(14, 0.12, 0.14), boisClair, [p[0], 1.75, p[2]], [0, ry, 0]));
  }
  for (let x = -6; x <= 6; x += 1.5) scene.add(maille(new THREE.BoxGeometry(0.28, 0.32, 14), bois, [x, 6.1, 1]));

  // Fenêtre et rayon de lune.
  const ciel = maille(new THREE.CircleGeometry(1.15, 40), lueur('#5f7ddf', 1.1), [-3.7, 4, -4.94]); scene.add(ciel);
  scene.add(maille(new THREE.TorusGeometry(1.15, 0.13, 10, 40), boisClair, [-3.7, 4, -4.9]));
  for (let i = 0; i < 4; i++) scene.add(maille(new THREE.BoxGeometry(2.3, 0.06, 0.06), boisClair, [-3.7, 4, -4.88], [0, 0, (i * Math.PI) / 4]));
  const rayon = maille(new THREE.CylinderGeometry(0.8, 2.4, 8.5, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#7f9cff', transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), [-1.7, 2.2, -1.6], [0.95, 0, 0.45]);
  rayon.castShadow = rayon.receiveShadow = false; scene.add(rayon);

  // Vitrine brisée, au centre.
  const velours = matiere('#5d1424');
  scene.add(maille(new THREE.CylinderGeometry(1.05, 1.2, 1.15, 8), boisClair, [0, 0.58, -0.4]), maille(new THREE.CylinderGeometry(0.95, 0.95, 0.09, 8), velours, [0, 1.2, -0.4]));
  const verre = new THREE.MeshPhysicalMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.28, roughness: 0.02, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 4 + 2.2, f = new THREE.Shape(); f.moveTo(-0.36, 0); f.lineTo(0.36, 0); f.lineTo(0.36, 0.3 + r() * 1.1); f.lineTo(0.1, 0.2 + r() * 0.8); f.lineTo(-0.1, 0.5 + r() * 0.9); f.lineTo(-0.36, 0.25 + r());
    scene.add(maille(new THREE.ShapeGeometry(f), verre, [Math.sin(a) * 0.88, 1.2, -0.4 + Math.cos(a) * 0.88], [0, a, 0]));
  }
  for (let i = 0; i < 46; i++) {
    const a = r() * 7, d = 1.3 + r() * 2.2, s = 0.05 + r() * 0.13, e = maille(new THREE.TetrahedronGeometry(s), verre, [Math.sin(a) * d, 0.03, Math.cos(a) * d], [r() * 3, r() * 3, 0]); e.scale.y = 0.2; scene.add(e);
  }
  const plaque = peindre(512, 128, (c) => { c.fillStyle = '#c9972f'; c.fillRect(0, 0, 512, 128); c.fillStyle = '#2a1a08'; c.font = '38px "Special Elite"'; c.textAlign = 'center'; c.fillText('ASTROLABE DE NACRE', 256, 58); c.font = '26px "Special Elite"'; c.fillText('Kairouan, XIe siècle', 256, 98); });
  scene.add(maille(new THREE.PlaneGeometry(1, 0.25), new THREE.MeshStandardMaterial({ map: plaque, metalness: 0.4, roughness: 0.4 }), [0, 0.75, 0.78]));

  // Mobilier : table basse, secrétaire, bibliothèque, tapis.
  scene.add(maille(new THREE.CylinderGeometry(1, 1, 0.09, 32), matiere('#b5822c', { metalness: 0.7, roughness: 0.35 }), [-4, 1.1, -0.7]), maille(new THREE.CylinderGeometry(0.12, 0.5, 1.05, 8), bois, [-4, 0.53, -0.7]));
  scene.add(maille(new THREE.BoxGeometry(2.5, 0.12, 1.4), boisClair, [4.2, 1.3, -1.8]));
  for (const [x, z] of [[3.1, -1.3], [5.3, -1.3], [3.1, -2.3], [5.3, -2.3]]) scene.add(maille(new THREE.BoxGeometry(0.13, 1.25, 0.13), bois, [x, 0.63, z]));
  scene.add(maille(new THREE.BoxGeometry(5, 4.4, 0.5), bois, [2.9, 2.3, -4.7]));
  const dos = ['#7a2e2e', '#2f5d62', '#b98b3b', '#3b4a6b', '#5c4a72', '#d3c4a1'].map((c) => matiere(c));
  for (let e = 0; e < 4; e++) for (let x = 0.65; x < 5.1;) { const l = 0.1 + r() * 0.13, h = 0.55 + r() * 0.28; if (r() > 0.13) scene.add(maille(new THREE.BoxGeometry(l, h, 0.34), dos[Math.floor(r() * 6)], [x, 0.45 + e * 1.05 + h / 2, -4.35])); x += l + 0.02; }
  const tapis = peindre(512, 340, (c) => { ['#6d1523', '#d2a24a', '#17324f', '#d2a24a', '#7d1c2b'].forEach((k, i) => { c.fillStyle = k; c.fillRect(i * 18, i * 18, 512 - i * 36, 340 - i * 36); }); c.fillStyle = '#d2a24a'; for (let i = 0; i < 5; i++) { c.save(); c.translate(116 + i * 70, 170); c.rotate(Math.PI / 4); c.fillRect(-20, -20, 40, 40); c.fillStyle = '#17324f'; c.fillRect(-10, -10, 20, 20); c.restore(); c.fillStyle = '#d2a24a'; } });
  scene.add(maille(new THREE.PlaneGeometry(6.4, 4), new THREE.MeshStandardMaterial({ map: tapis, roughness: 1 }), [0, 0.015, 2.5], [-Math.PI / 2, 0, 0]));
  const globe = new THREE.Group(); globe.add(maille(new THREE.IcosahedronGeometry(0.42, 2), matiere('#1d4e6b', { roughness: 0.35 })), maille(new THREE.TorusGeometry(0.55, 0.025, 8, 40), matiere('#c9972f', { metalness: 0.8, roughness: 0.3 }))); globe.position.set(4.95, 1.9, -2); scene.add(globe);

  const lustre = lanterne(); lustre.scale.setScalar(1.6); lustre.position.set(0, 4.7, 0.6); scene.add(lustre);
  const feu = new THREE.SpotLight('#ffb866', 125, 18, 1.05, 0.6, 1.7); feu.position.set(0, 5.6, 1.4); feu.target.position.set(0, 0, 1); feu.castShadow = true; feu.shadow.mapSize.set(1024, 1024); feu.shadow.bias = -0.0008; scene.add(feu, feu.target);
  for (const [x, z] of [[-6, -3], [6, 2]]) { const l = lanterne('#ff8f3a'); l.position.set(x, 3.6, z); scene.add(l); const p = new THREE.PointLight('#ff9a45', 14, 9, 1.8); p.position.copy(l.position); scene.add(p); }

  const poussiere = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) poussiere.set([(r() - 0.5) * 11, r() * 5, (r() - 0.5) * 9], i * 3);
  const grains = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(poussiere, 3)), new THREE.PointsMaterial({ color: '#ffdca3', size: 0.025, transparent: true, opacity: 0.6 })); scene.add(grains);

  const indices = {}, zones = [];
  for (const [id, p] of Object.entries(PLACES)) {
    const o = creerIndice(id); o.position.set(...p); o.scale.setScalar(TAILLES[id]);
    const aura = halo('#6fe7ff', 1.5); aura.material.opacity = 0.55; aura.position.set(...p);
    const zone = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); zone.position.set(...p); zone.userData.id = id;
    scene.add(o, aura, zone); zones.push(zone);
    indices[id] = { objet: o, aura, place: new THREE.Vector3(...p), taille: TAILLES[id], vu: false };
  }

  const lampe = new THREE.SpotLight('#e8f6ff', 0, 7, 0.5, 0.7, 1.2); scene.add(lampe, lampe.target);
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.02), new THREE.MeshBasicMaterial({ color: '#7dfcff', transparent: true, opacity: 0 })); scan.add(halo('#38e8ff', 1.4)); scan.children[0].scale.set(3, 0.35, 1); scan.children[0].material.opacity = 0; scene.add(scan);
  const lancer = new THREE.Raycaster(); let tenu = null;

  return {
    scene, camera, controles, indices,
    arriver: () => animer(3200, (x) => camera.position.set(-2.4 * (1 - x), 2.2 + 1.4 * x, 6.4 + 3 * x)).then(() => { controles.enabled = !tenu; }),
    toucher(p) { lancer.setFromCamera(p, camera); return tenu ? null : lancer.intersectObjects(zones)[0]?.object.userData.id ?? null; },
    async prendre(id) {
      tenu = id; controles.enabled = false;
      const { objet, aura, place, taille } = indices[id]; aura.visible = false;
      const devant = camera.getWorldDirection(new THREE.Vector3()), droite = new THREE.Vector3().crossVectors(devant, camera.up).normalize();
      const but = camera.position.clone().addScaledVector(devant, 3.1).addScaledVector(droite, -0.72), a0 = ambiance.intensity, f0 = feu.intensity;
      lampe.position.copy(camera.position).add(new THREE.Vector3(0.6, 1.4, 0)); lampe.target.position.copy(but);
      scan.position.copy(but).addScaledVector(devant, -0.9); scan.quaternion.copy(camera.quaternion);
      await animer(900, (x) => { objet.position.lerpVectors(place, but, x); objet.scale.setScalar(taille + (0.78 - taille) * x); ambiance.intensity = a0 * (1 - 0.72 * x); feu.intensity = f0 * (1 - 0.8 * x); lampe.intensity = 26 * x; });
      const y0 = scan.position.y;
      await animer(1700, (x) => { scan.position.y = y0 + Math.cos(x * Math.PI * 4) * 0.8; const v = Math.sin(x * Math.PI); scan.material.opacity = v; scan.children[0].material.opacity = v; }, (x) => x);
      this.lacher = async () => {
        await animer(700, (x) => { objet.position.lerpVectors(but, place, x); objet.scale.setScalar(0.78 + (taille - 0.78) * x); ambiance.intensity = a0 * (0.28 + 0.72 * x); feu.intensity = f0 * (0.2 + 0.8 * x); lampe.intensity = 26 * (1 - x); });
        indices[id].vu = true; aura.visible = true; aura.material.color.set('#ffc35a'); aura.material.opacity = 0.25; tenu = null; controles.enabled = true;
      };
    },
    maj(dt, t) {
      if (controles.enabled) controles.update(); else camera.lookAt(0, 1.5, 0);
      lustre.rotation.z = Math.sin(t * 0.8) * 0.04; globe.children[0].rotation.y += dt * 0.2; grains.rotation.y += dt * 0.01; grains.position.y = Math.sin(t * 0.3) * 0.1;
      for (const [id, i] of Object.entries(indices)) {
        i.objet.rotation.y += dt * (tenu === id ? 1.5 : 0.35);
        if (tenu !== id) { i.aura.scale.setScalar(1.35 + Math.sin(t * 2.6 + i.place.x) * 0.25); }
        const f = i.objet.getObjectByName('flamme'); if (f) f.scale.set(1, 1 + Math.sin(t * 13) * 0.12, 1);
      }
    },
  };
}
