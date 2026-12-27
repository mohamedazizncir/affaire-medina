// Scènes 4 et 5 : l'alignement des suspects, puis l'accusation.
import * as THREE from 'three';
import { animer, hasard, lueur, maille, matiere, pause, peindre, zellige } from './outils.js';
import { creerPersonnage } from './personnages.js';

export function creerGalerie(suspects) {
  const scene = new THREE.Scene(), r = hasard(3); scene.background = new THREE.Color('#0c0a12'); scene.fog = new THREE.FogExp2('#0c0a12', 0.03);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60), ecart = 1.4, x0 = (-(suspects.length - 1) * ecart) / 2;
  const mur = peindre(2048, 1024, (c, l, h) => {
    c.fillStyle = '#cfc3a6'; c.fillRect(0, 0, l, h);
    for (let i = 0; i < 9000; i++) { c.fillStyle = r() > 0.5 ? '#ffffff0d' : '#0000000d'; c.fillRect(r() * l, r() * h, r() * 26, r() * 3); }
    for (let i = 0; i < 12; i++) { const y = h - i * 85; c.fillStyle = i % 2 ? '#2b241b66' : '#2b241bcc'; c.fillRect(0, y - 2, l, i % 2 ? 2 : 5); if (i % 2 === 0) { c.font = '34px "Special Elite"'; c.fillText(`${Math.round(i * 20.8)} cm`, 18, y - 10); } }
  });
  scene.add(maille(new THREE.PlaneGeometry(20, 10), new THREE.MeshStandardMaterial({ map: mur, roughness: 0.95 }), [0, 5, -1.3]));
  scene.add(maille(new THREE.PlaneGeometry(24, 12), new THREE.MeshStandardMaterial({ map: zellige([12, 6]), roughness: 0.18, metalness: 0.15 }), [0, 0, 3], [-Math.PI / 2, 0, 0]));
  const ambiance = new THREE.HemisphereLight('#c3ccff', '#4a3020', 0.95), rampe = new THREE.DirectionalLight('#ffe2b8', 2.1); rampe.position.set(3, 7, 8); rampe.castShadow = true;
  Object.assign(rampe.shadow.camera, { left: -7, right: 7, top: 6, bottom: -2 }); rampe.shadow.mapSize.set(1024, 1024); rampe.shadow.bias = -0.001; scene.add(ambiance, rampe);
  const spot = new THREE.SpotLight('#fff3d8', 0, 16, 0.2, 0.45, 1.1); spot.position.set(0, 8.5, 4.5); scene.add(spot, spot.target);
  const cone = maille(new THREE.ConeGeometry(1.3, 9, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#fff0cc', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), [0, 4.4, 0]); cone.castShadow = cone.receiveShadow = false; scene.add(cone);

  const gens = {}, zones = [];
  suspects.forEach((s, i) => {
    const g = creerPersonnage(s.id); g.position.x = x0 + i * ecart; g.rotation.y = -g.position.x * 0.06; scene.add(g);
    const anneau = maille(new THREE.TorusGeometry(0.56, 0.035, 8, 48), lueur('#4a5a7a', 0.8), [g.position.x, 0.03, 0.05], [Math.PI / 2, 0, 0]); anneau.castShadow = false; scene.add(anneau);
    const z = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 1), new THREE.MeshBasicMaterial({ visible: false })); z.position.set(g.position.x, 1.4, 0); z.userData.id = s.id; scene.add(z); zones.push(z);
    gens[s.id] = { groupe: g, anneau, tete: g.getObjectByName('tete'), x: g.position.x, phase: i * 1.7 };
  });
  // La cage et les confettis de l'arrestation.
  const cage = new THREE.Group(), fer = matiere('#c9972f', { metalness: 0.8, roughness: 0.25 }); cage.visible = false; scene.add(cage);
  for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7; cage.add(maille(new THREE.CylinderGeometry(0.028, 0.028, 2.8, 8), fer, [Math.cos(a) * 0.85, 1.4, Math.sin(a) * 0.85])); }
  for (const y of [0.05, 1.4, 2.8]) cage.add(maille(new THREE.TorusGeometry(0.85, 0.045, 8, 40), fer, [0, y, 0], [Math.PI / 2, 0, 0]));
  cage.add(maille(new THREE.SphereGeometry(0.85, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c9972f', wireframe: true, metalness: 0.8 }), [0, 2.8, 0]), maille(new THREE.TorusGeometry(0.14, 0.04, 8, 20), fer, [0, 3.75, 0]));
  const NC = 420, confettis = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), NC), grain = []; confettis.visible = false; confettis.frustumCulled = false; scene.add(confettis);
  const teintes = ['#ff3b4e', '#ffb454', '#6fe7ff', '#52e08a', '#c792ff', '#ffffff'].map((c) => new THREE.Color(c)), pantin = new THREE.Object3D();
  for (let i = 0; i < NC; i++) { grain.push({ x: (r() - 0.5) * 10, y: 4 + r() * 8, z: r() * 5 - 0.5, v: 1 + r() * 1.6, a: r() * 6, w: 2 + r() * 5 }); confettis.setColorAt(i, teintes[i % 6]); }
  let fete = null, parleur = null;
  const base = new THREE.Vector3(0, 2.1, 10.5), vise = new THREE.Vector3(0, 0.75, 0), souris = { x: 0, y: 0 }, lancer = new THREE.Raycaster(); let survol = null, noir = false;

  return {
    scene, camera,
    arriver: () => animer(2400, (x) => { base.set(-7 * (1 - x), 2.1, 6.5 + 4 * x); vise.x = -4 * (1 - x); }),
    souris: (x, y) => { souris.x = x; souris.y = y; }, survoler: (id) => { survol = id; },
    toucher(p) { lancer.setFromCamera(p, camera); return lancer.intersectObjects(zones)[0]?.object.userData.id ?? null; },
    // La couleur de l'anneau vient du score du GCN.
    noter(classement) { for (const c of classement) { const a = gens[c.suspect].anneau.material, f = Math.sqrt(c.score); animer(1400, (x) => { a.emissive.set('#3f78c9').lerp(new THREE.Color('#ff1f33'), f * x); a.emissiveIntensity = 0.8 + 3.2 * f * x; }); } },
    async eteindre() { noir = true; const a = ambiance.intensity, d = rampe.intensity; await animer(1100, (x) => { ambiance.intensity = a * (1 - 0.94 * x); rampe.intensity = d * (1 - x); }); },
    async chercher() { spot.intensity = 30; cone.material.opacity = 0.05; for (const id of [...Object.keys(gens), ...Object.keys(gens).reverse()]) { spot.target.position.set(gens[id].x, 1, 0); spot.position.x = cone.position.x = gens[id].x; await pause(130); } },
    parler: (id) => { parleur = id; },
    // Le coupable sursaute, la cage tombe, les autres dansent.
    async attraper(id, bruitage) {
      const g = gens[id]; cage.position.set(g.x, 9, 0.7); cage.visible = true;
      await animer(420, (x) => { cage.position.y = 9 * (1 - x); }, (x) => x * x); bruitage();
      animer(500, (x) => { cage.position.y = Math.abs(Math.sin(x * Math.PI * 2)) * 0.35 * (1 - x); }, (x) => x); animer(600, (x) => { g.groupe.position.y = Math.sin(x * Math.PI) * 0.5; });
      fete = id; confettis.visible = true; for (const p of grain) p.y = 4 + Math.random() * 8;
      animer(900, (x) => { ambiance.intensity = 0.06 + 0.7 * x; rampe.intensity = 1.3 * x; });
    },
    async designer(id) {
      for (const [k, a] of Object.entries(gens)) if (k !== id) { a.groupe.position.z = 0; a.anneau.position.z = 0.05; }
      const g = gens[id], b0 = base.clone(), v0 = vise.clone(); spot.position.x = cone.position.x = g.x; spot.target.position.set(g.x, 1, 0.6); spot.intensity = 34; cone.material.opacity = 0.045;
      await animer(1700, (x) => { base.lerpVectors(b0, new THREE.Vector3(g.x + 1.2, 1.9, 6), x); vise.lerpVectors(v0, new THREE.Vector3(g.x + 1.25, 1.35, 0), x); g.groupe.position.z = 0.7 * x; g.anneau.position.z = 0.05 + 0.7 * x; });
    },
    async rallumer() { fete = null; parleur = null; cage.visible = confettis.visible = false; spot.color.set('#fff3d8'); for (const g of Object.values(gens)) g.groupe.rotation.z = g.groupe.position.y = 0; const b0 = base.clone(), v0 = vise.clone(); spot.intensity = 0; cone.material.opacity = 0; await animer(900, (x) => { ambiance.intensity = 0.95 * x; rampe.intensity = 2.1 * x; base.lerpVectors(b0, new THREE.Vector3(0, 2.1, 10.5), x); vise.lerpVectors(v0, new THREE.Vector3(0, 0.75, 0), x); for (const g of Object.values(gens)) { g.groupe.position.z *= 1 - x; g.anneau.position.z = 0.05; } }); noir = false; },
    maj(dt, t) {
      if (fete) {
        spot.color.setHSL((t * 0.25) % 1, 0.75, 0.7);
        grain.forEach((p, i) => { p.y -= p.v * dt; if (p.y < 0) p.y = 9; pantin.position.set(p.x + gens[fete].x * 0.6 + Math.sin(t + p.a) * 0.3, p.y, p.z); pantin.rotation.set(t * p.w, p.a, t * p.w * 0.6); pantin.updateMatrix(); confettis.setMatrixAt(i, pantin.matrix); }); confettis.instanceMatrix.needsUpdate = true;
      }
      const large = Math.max(1, 1.55 / camera.aspect), f = noir ? 0.15 : 0.5; camera.position.set(base.x + souris.x * f, base.y - souris.y * 0.2, base.z * large); camera.lookAt(vise.x, vise.y, vise.z);
      for (const [id, g] of Object.entries(gens)) {
        g.groupe.scale.y = 1 + Math.sin(t * 1.7 + g.phase) * 0.008; g.tete.rotation.y += (((survol === id ? 0 : souris.x * 0.5) - g.x * 0.05) - g.tete.rotation.y) * 0.08; g.tete.rotation.z = Math.sin(t * 0.7 + g.phase) * 0.03;
        if (parleur === id) { g.tete.rotation.x = Math.sin(t * 13) * 0.09; g.groupe.position.y = Math.abs(Math.sin(t * 9)) * 0.05; } else if (!fete) g.tete.rotation.x = g.groupe.position.y = 0;
        if (fete && id !== fete) { g.groupe.position.y = Math.abs(Math.sin(t * 5.2 + g.phase)) * 0.24; g.groupe.rotation.z = Math.sin(t * 5.2 + g.phase) * 0.11; }
        const z = survol === id && !noir ? 0.45 : 0; if (!noir) { g.groupe.position.z += (z - g.groupe.position.z) * 0.12; g.anneau.position.z = g.groupe.position.z + 0.05; }
      }
    },
  };
}
