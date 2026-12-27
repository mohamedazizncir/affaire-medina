// Scène 3 : la toile des preuves. Le graphe de connaissances en 3D ; la lumière suit les relations réellement parcourues.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { animer, etiquette, halo, hasard, lueur, maille, matiere, peindre } from './outils.js';

const COULEURS = { suspect: '#ffb454', objet: '#53d8e8', lieu: '#7ea2ff', organisation: '#c792ff', tiers: '#ff8fb1' };
const FORMES = { objet: () => new THREE.OctahedronGeometry(0.34), lieu: () => new THREE.BoxGeometry(0.46, 0.46, 0.46), organisation: () => new THREE.DodecahedronGeometry(0.36), tiers: () => new THREE.SphereGeometry(0.32, 20, 16) };

function disposer(noeuds, aretes) {
  const r = hasard(11), p = Object.fromEntries(noeuds.map((n) => [n.id, new THREE.Vector3((r() - 0.5) * 12, (r() - 0.5) * 8, (r() - 0.5) * 8)])), ids = noeuds.map((n) => n.id), d = new THREE.Vector3();
  for (let k = 0; k < 420; k++) {
    const f = Object.fromEntries(ids.map((i) => [i, p[i].clone().multiply(new THREE.Vector3(-0.02, -0.075, -0.06))]));
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { d.subVectors(p[ids[i]], p[ids[j]]); const l = Math.max(0.6, d.length()); d.multiplyScalar(4.6 / l ** 3); f[ids[i]].add(d); f[ids[j]].sub(d); }
    for (const a of aretes) { d.subVectors(p[a.cible], p[a.source]); d.multiplyScalar(0.06 * (1 - 2.7 / Math.max(0.1, d.length()))); f[a.source].add(d); f[a.cible].sub(d); }
    for (const i of ids) p[i].add(f[i].clampLength(0, 0.5));
  }
  // Recentrer et ramener la toile à une taille qui tient à l'écran.
  const boite = new THREE.Box3().setFromPoints(Object.values(p)), c = boite.getCenter(new THREE.Vector3()), t = boite.getSize(new THREE.Vector3());
  for (const v of Object.values(p)) v.sub(c).multiply(new THREE.Vector3(14 / t.x, 8.6 / t.y, 8 / t.z));
  return p;
}

export function creerToile(canvas, graphe, portraits) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#07060d'); scene.fog = new THREE.FogExp2('#07060d', 0.022);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100), controles = new OrbitControls(camera, canvas);
  Object.assign(controles, { enableDamping: true, enablePan: false, minDistance: 7, maxDistance: 26, autoRotate: true, autoRotateSpeed: 0.35, enabled: false });
  scene.add(new THREE.HemisphereLight('#a8b4ff', '#4a2030', 1.4)); const l = new THREE.PointLight('#ffc983', 120, 40, 1.6); l.position.set(0, 7, 9); scene.add(l);
  const monde = new THREE.Group(); scene.add(monde);
  // Brume rouge et poussière d'or, pour la profondeur.
  const r = hasard(8), grains = new Float32Array(500 * 3);
  for (let i = 0; i < 500; i++) grains.set([(r() - 0.5) * 50, (r() - 0.5) * 30, (r() - 0.5) * 50], i * 3);
  const poussiere = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(grains, 3)), new THREE.PointsMaterial({ color: '#ffcf8a', size: 0.07, transparent: true, opacity: 0.7, fog: false })); scene.add(poussiere);
  for (const [c, x, y, z, s] of [['#5a1030', -14, 5, -20, 44], ['#14305c', 15, -6, -22, 48], ['#4a2408', 0, -12, -18, 36]]) { const b = halo(c, s); b.material.opacity = 0.4; b.material.fog = false; b.position.set(x, y, z); b.renderOrder = -1; scene.add(b); }

  const pos = disposer(graphe.noeuds, graphe.aretes), noeuds = {}, fils = new Map(), cibles = [];
  for (const n of graphe.noeuds) {
    const g = new THREE.Group(); g.position.copy(pos[n.id]); const c = COULEURS[n.type];
    const aura = halo(c, n.type === 'suspect' ? 3 : 1.5); aura.material.opacity = 0.28; g.add(aura);
    if (n.type === 'suspect') {
      const t = peindre(320, 380, (x) => { x.fillStyle = '#f4ead2'; x.fillRect(0, 0, 320, 380); x.drawImage(portraits[n.id], 16, 16, 288, 288); x.fillStyle = '#2a1c10'; x.font = '31px "Special Elite"'; x.textAlign = 'center'; x.fillText(n.nom, 160, 350); });
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(1.52, 1.8, 1); s.userData.id = n.id; g.add(s); cibles.push(s);
      const punaise = maille(new THREE.SphereGeometry(0.09, 12, 10), lueur('#ff2f3f', 1.6), [0, 0.9, 0.05]); g.add(punaise);
    } else {
      const m = maille(FORMES[n.type](), matiere(c, { emissive: c, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.2 })); m.userData.id = n.id; m.name = 'forme'; g.add(m); cibles.push(m);
      const e = etiquette(n.nom, { taille: 38, fond: '#07060dbb' }); e.position.y = -0.68; e.scale.multiplyScalar(0.72); g.add(e);
    }
    monde.add(g); noeuds[n.id] = { groupe: g, aura, type: n.type, donnees: n };
  }
  const cle = (a) => [a.source, a.cible].sort().join('|');
  for (const a of graphe.aretes) {
    const p = pos[a.source], q = pos[a.cible], m = p.clone().lerp(q, 0.5); m.y -= p.distanceTo(q) * 0.07;
    const courbe = new THREE.QuadraticBezierCurve3(p, m, q);
    const tube = maille(new THREE.TubeGeometry(courbe, 24, 0.024, 6), new THREE.MeshStandardMaterial({ color: '#a3142a', emissive: '#c0142c', emissiveIntensity: 0.55, roughness: 0.6, transparent: true })); tube.castShadow = false;
    monde.add(tube); fils.set(cle(a), { ...a, courbe, tube });
  }
  const billes = Array.from({ length: 6 }, () => { const b = halo('#fff2b0', 1.1); b.visible = false; monde.add(b); return b; });
  const lancer = new THREE.Raycaster(); let bougies = [];

  const allumer = (f, x) => { f.tube.material.emissive.set('#ffc23d'); f.tube.material.color.set('#ffc23d'); f.tube.material.emissiveIntensity = 0.6 + 2 * x; f.tube.material.opacity = 1; };
  return {
    scene, camera, controles,
    arriver: () => animer(2600, (x) => { camera.position.set(9 * (1 - x), 2 + 5 * (1 - x), 30 - 15 * x); }).then(() => { controles.enabled = true; }),
    toucher(p) { lancer.setFromCamera(p, camera); return lancer.intersectObjects(cibles)[0]?.object.userData.id ?? null; },
    voisins: (id) => graphe.aretes.filter((a) => a.source === id || a.cible === id),
    eteindre() {
      bougies = [];
      for (const f of fils.values()) { f.tube.material.color.set('#a3142a'); f.tube.material.emissive.set('#c0142c'); f.tube.material.emissiveIntensity = 0.55; f.tube.material.opacity = 1; }
      for (const n of Object.values(noeuds)) { n.aura.material.opacity = 0.28; n.groupe.scale.setScalar(1); }
    },
    // Éclaire les relations dans l'ordre reçu du serveur, avec une bille de lumière par relation.
    async parcourir(aretes, vitesse = 520) {
      this.eteindre(); if (!aretes.length) return;
      for (const f of fils.values()) f.tube.material.opacity = 0.16;
      let bout = null;
      for (const [i, a] of aretes.entries()) {
        const f = fils.get(cle(a)); if (!f) continue;
        const suivante = aretes[i + 1], inverse = bout ? bout === f.cible : suivante ? [suivante.source, suivante.cible].includes(f.source) : false;
        const de = inverse ? f.cible : f.source, vers = inverse ? f.source : f.cible, b = billes[i % 6];
        noeuds[de].aura.material.opacity = 0.95; b.visible = true;
        await animer(vitesse, (x) => { b.position.copy(f.courbe.getPoint(inverse ? 1 - x : x)); allumer(f, x); }, (x) => x);
        b.visible = false; noeuds[vers].aura.material.opacity = 0.95; bougies.push(vers); bout = vers;
        if (noeuds[vers].type === 'suspect') bout = null;
      }
    },
    montrer(id) { const n = noeuds[id]; if (n) { n.aura.material.opacity = 1; animer(420, (x) => n.groupe.scale.setScalar(1 + Math.sin(x * Math.PI) * 0.35)); } },
    maj(dt, t) {
      if (controles.enabled) controles.update(); else camera.lookAt(0, 0, 0);
      poussiere.rotation.y += dt * 0.015;
      for (const n of Object.values(noeuds)) { const f = n.groupe.getObjectByName('forme'); if (f) f.rotation.y += dt * 0.5; }
      for (const id of bougies) noeuds[id].aura.scale.setScalar((noeuds[id].type === 'suspect' ? 3.4 : 2) + Math.sin(t * 4) * 0.25);
    },
  };
}
