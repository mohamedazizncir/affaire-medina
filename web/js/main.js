// Chef d'orchestre : charge l'affaire, enchaîne les scènes et relie la 3D aux réponses du serveur.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { avancer, pause } from './outils.js';
import { creerRue } from './rue.js';
import { creerSalle } from './salle.js';
import { creerToile } from './toile.js';
import { creerGalerie } from './galerie.js';
import { photographier } from './indices.js';
import { portrait } from './personnages.js';
import * as son from './son.js';

const $ = (id) => document.getElementById(id);
const canvas = $('monde'), corps = document.body;
const minuscule = (t) => t[0].toLowerCase() + t.slice(1);
const pourcent = (x) => (x > 0 && x < 0.01 ? '< 1 %' : `${Math.round(x * 100)} %`);

function el(balise, attributs = {}, ...enfants) {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else e.setAttribute(k, v);
  e.append(...enfants); return e;
}
function jauge(nom, valeur) { const i = el('i'); setTimeout(() => { i.style.width = `${valeur * 100}%`; }, 60); return el('div', { class: 'jauge' }, el('span', {}, nom), el('b', {}, i), el('span', {}, pourcent(valeur))); }
let minuterie; function annoncer(t) { $('annonce').textContent = t; $('annonce').classList.add('visible'); clearTimeout(minuterie); minuterie = setTimeout(() => $('annonce').classList.remove('visible'), 4200); }

async function api(chemin, options) {
  const r = await fetch(`api/${chemin}`, options);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail ?? `Erreur ${r.status}`);
  return r;
}
async function* evenements(chemin, options) {
  const lecteur = (await api(chemin, options)).body.pipeThrough(new TextDecoderStream()).getReader(); let reste = '';
  for (;;) { const { done, value } = await lecteur.read(); if (done) return; const blocs = (reste + value).split('\n\n'); reste = blocs.pop(); for (const b of blocs) yield JSON.parse(b.slice(6)); }
}

// --- Rendu ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const composeur = new EffectComposer(renderer), passe = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()), eclat = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.82);
composeur.addPass(passe); composeur.addPass(eclat); composeur.addPass(new OutputPass());
let leger = new URLSearchParams(location.search).has('leger'), scenes = {}, active = null, occupe = false;

function dimensionner() {
  const l = innerWidth, h = innerHeight, ratio = leger ? 0.85 : Math.min(devicePixelRatio, 1.25);
  renderer.setPixelRatio(ratio); renderer.setSize(l, h, false); composeur.setPixelRatio(ratio); composeur.setSize(l, h); eclat.setSize((l * ratio) / 2, (h * ratio) / 2);
  for (const s of Object.values(scenes)) { s.camera.aspect = l / h; if (s === scenes.toile) s.camera.setViewOffset(l, h, l > 900 ? 210 : 0, 0, l, h); s.camera.updateProjectionMatrix(); }
}
function alleger(v) {
  leger = v; renderer.shadowMap.enabled = !v; $('b-leger').setAttribute('aria-pressed', v); $('b-leger').textContent = v ? 'Mode léger actif' : 'Mode léger';
  for (const s of Object.values(scenes)) s.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  if (scenes.rue) scenes.rue.pluie.visible = !v; dimensionner();
}
let precedent = 0, images = 0, debutMesure = 0, lenteurs = 0;
function boucle(t) {
  requestAnimationFrame(boucle);
  // Pendant que le modèle réfléchit, on dessine moins d'images pour lui laisser le processeur.
  if (emission && t - precedent < 60) return;
  const dt = Math.min(0.05, (t - precedent) / 1000); precedent = t; avancer(t);
  if (!active) return;
  active.maj(dt, t / 1000);
  if (leger || emission) renderer.render(active.scene, active.camera); else { passe.scene = active.scene; passe.camera = active.camera; composeur.render(dt); }
  // Si le PC peine, le mode léger s'active tout seul.
  images++; if (!debutMesure || document.hidden || emission) { debutMesure = t; images = 0; }
  if (t - debutMesure > 5000) { const ips = (images * 1000) / (t - debutMesure); window.ips = ips; lenteurs = ips < 18 ? lenteurs + 1 : 0; if (!leger && lenteurs >= 2) { alleger(true); annoncer('Mode léger activé pour garder une image fluide.'); } debutMesure = t; images = 0; }
}

async function aller(nom) {
  if (occupe || active === scenes[nom]) return; occupe = true; const premiere = !active;
  if (scenes.salle && active === scenes.salle && scenes.salle.lacher) await reposer();
  if (!premiere) { if (nom === 'salle' && active === scenes.rue) { $('titre').style.opacity = 0; son.grondement(); scenes.rue.eclair(); await scenes.rue.entrer(); $('titre').style.opacity = ''; } $('rideau').classList.remove('ouvert'); await pause(720); }
  if (active?.controles) active.controles.enabled = false;
  active = scenes[nom]; corps.dataset.scene = nom; $('verdict').hidden = true;
  document.querySelectorAll('#scenes button').forEach((b) => (b.dataset.vers === nom ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
  active.maj(0, 0); $('rideau').classList.add('ouvert'); debutMesure = 0; await active.arriver(); occupe = false;
}

// --- Paroles en darija, avec sous-titres français ---
let affaire, portraits, darija, phase = 'titre';
const ar = (balise, texte, attributs = {}) => el(balise, { dir: 'rtl', ...attributs }, texte);
const fr = (texte, balise = 'small') => el(balise, { class: 'fr', lang: 'fr' }, texte);
const entrer = (p) => { phase = p; corps.dataset.phase = p; };
const papier = (d) => el('div', { class: 'document' }, el('strong', {}, `${d.id} · ${d.type}`), ar('p', darija.documents[d.id]), fr(d.texte, 'div'));
const doc = (id) => affaire.documents.find((d) => d.id === id);
let tour = 0;
async function dire(cle) {
  const r = darija.repliques[cle], b = $('bulle'), moi = ++tour; if (!r) return;
  const qui = darija.suspects[r.voix]; b.querySelector('strong').textContent = qui ? qui.nom : 'المفتّش بيرم';
  const [p, f] = b.querySelectorAll('p'); p.textContent = r.ar; f.textContent = r.fr; b.hidden = false; scenes.galerie.parler(qui ? r.voix : null);
  await son.parler(cle, r.ar); if (moi === tour) { b.hidden = true; scenes.galerie.parler(null); }
}
function silence() { tour++; son.taire(); $('bulle').hidden = true; scenes.galerie?.parler(null); }

// --- Chronomètres ---
const chrono = { humain: null, ia: null }; let departHumain = 0, departIA = 0, penalite = 0, dernierTic = 0;
const temps = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
setInterval(() => {
  const h = chrono.humain ?? (departHumain ? (performance.now() - departHumain) / 1000 + penalite : 0), i = chrono.ia ?? (departIA ? (performance.now() - departIA) / 1000 : 0);
  $('c-humain').querySelector('b').textContent = temps(h); $('c-ia').querySelector('b').textContent = temps(i);
  $('c-humain').classList.toggle('court', phase === 'humain'); $('c-ia').classList.toggle('court', phase === 'ia' && departIA > 0 && chrono.ia === null);
  if (phase === 'ia' && departIA && chrono.ia === null && Math.floor(i) !== dernierTic) { dernierTic = Math.floor(i); son.tictac(dernierTic % 2); }
}, 200);

// --- Dossier : les documents trouvés par le joueur ---
const dossier = new Set();
function classerDocuments(ids) { const neufs = ids.filter((d) => !dossier.has(d)); for (const d of neufs) dossier.add(d); $('n-dossier').textContent = dossier.size; return neufs.length; }
function ouvrirDossier() { son.clic(); $('dossier').querySelector('div').replaceChildren(ar('h2', 'الملفّ متاعك'), ...(dossier.size ? [...dossier].map((d) => papier(doc(d))) : [ar('p', 'مازال فارغ. لوّج على الأدلّة واحكي مع الناس!'), fr('Encore vide. Cherchez des indices et parlez aux gens !', 'p')])); $('dossier').showModal(); }

// --- Début de partie ---
let nomJoueur = 'إنت';
async function commencer(duel) {
  if (occupe) return; nomJoueur = $('joueur').value.trim() || 'إنت'; reglerSon(true); son.jouer('ambiance'); son.pop();
  $('c-humain').querySelector('small').textContent = nomJoueur; $('chronos').hidden = !duel; dire('intro'); await aller('salle'); entrer(duel ? 'humain' : 'libre'); if (duel) departHumain = performance.now();
}
let aides = 0;
function aider() { if (phase !== 'humain') return; if (aides >= 3) { annoncer('ما عادش فمّا معاونة! · Plus d’aide disponible.'); return; } aides++; penalite += 15; son.bip(300, 0.3); dire(`aide_${aides}`); }

// --- Scène du crime ---
async function reposer() { const l = scenes.salle.lacher; scenes.salle.lacher = null; $('fiche').hidden = true; if (l) { son.clic(); await l(); } }
async function examiner(id) {
  if (occupe) return; occupe = true; son.pop(); const image = await photographier(renderer, id, 0);
  const demande = api(`indices/${id}/scan`, { method: 'POST', body: image.blob, headers: { 'Content-Type': 'image/png' } }).then((r) => r.json()); demande.catch(() => {});
  setTimeout(son.scan, 850); await scenes.salle.prendre(id); const f = $('fiche'), nom = affaire.indices.find((x) => x.id === id).nom;
  try {
    const r = await demande; son.trouve(); dire(`indice_${id}`);
    const piste = [...darija.pistes[id]], pages = el('div'), suite = el('button', { class: 'principal', onclick: () => suivre(true) }, ar('b', 'تبّع الخيط'), fr('Suivre la piste'));
    const suivre = (parler) => { const d = piste.shift(); if (!d) return; classerDocuments([d]); pages.append(papier(doc(d))); suite.hidden = !piste.length; if (parler) { son.trouve(); if (!piste.length || pages.children.length === 2) dire('piste'); f.scrollTop = 1e6; } };
    suivre(false);
    f.replaceChildren(ar('h2', darija.indices[id]), image.toile, fr(`CLIP voit ${r.clip[0].nom}.`, 'p'), ...r.clip.slice(0, 2).map((c) => jauge(c.nom.replace(/^(une?|des) /, ''), c.score)), pages, suite, el('button', { onclick: reposer, style: 'margin-top:8px' }, ar('b', 'رجّعها بلاصتها'), fr("Reposer l'indice")));
    $(`pastille-${id}`).classList.add('vu'); $('compte').textContent = document.querySelectorAll('#pastilles .vu').length;
  } catch (e) { f.replaceChildren(el('h2', {}, nom), el('p', {}, `Analyse impossible : ${e.message}`), el('button', { onclick: reposer }, 'Reposer')); }
  f.hidden = false; f.scrollTop = 0; occupe = false;
}

// --- Toile et radio : l'IA enquête ---
const OUTILS = { examiner_indice: 'CLIP', explorer_graphe: 'GraphRAG', chercher_temoignages: 'RAG', verifier_alibi: 'Alibi', classer_suspects: 'GCN' };
let ia = null, emission = false;
function onde(classe, titre, ...contenu) { const p = el('div', {}, ...contenu), d = el('div', { class: classe }, el('small', {}, titre), p); $('ondes').append(d); $('ondes').scrollTop = 1e6; return p; }
function emettre(v) { emission = v; $('radio').classList.toggle('emet', v); $('lancer').disabled = v || !affaire.ia_prete || (phase === 'ia' && ia !== null); $('rejouer').disabled = v || !affaire.rejeu || (phase === 'ia' && ia !== null); $('question').querySelector('button').disabled = v || !affaire.ia_prete; }
const allumerOutil = (nom) => document.querySelectorAll('#outils li').forEach((l) => l.classList.toggle('actif', l.dataset.outil === nom));
// La phrase en darija dépend de l'action choisie par le modèle ; sa vraie pensée, en français, reste affichée dessous.
function phraseIA(e) {
  const id = Object.values(e.arguments)[0]; if (e.outil === 'examiner_indice') return `indice_${id}`; if (e.outil === 'explorer_graphe') return 'piste';
  if (e.outil === 'chercher_temoignages') return id.includes('courant') ? 'courant' : 'argent'; return e.outil === 'verifier_alibi' ? 'alibi' : 'gcn';
}
async function enqueter(rejeu) {
  if (emission) return; const duel = phase === 'ia'; if (duel && ia) return;
  emettre(true); $('ondes').replaceChildren(); $('noeud').hidden = true; son.jouer('enquete'); son.pop(); departIA = performance.now(); chrono.ia = null; let pensee = '', fini = false, blague = 0; const attente = rejeu ? 0 : setInterval(() => { if ($('bulle').hidden && !fini) dire(`attente_${(blague++ % 5) + 1}`); }, 11000);
  onde('observation', rejeu ? 'Rejeu' : 'En direct', ar('p', rejeu ? 'هاذي إعادة متاع آخر تحقيق عملو الذكاء الاصطناعي. نحسبو وقتو الحقيقي.' : 'الذكاء الاصطناعي يخمّم في الأورديناتور هذا. شويّة صبر!'), fr(rejeu ? "Dernière enquête réelle de l'IA, en accéléré. Son vrai temps compte." : `Le modèle ${affaire.modele} réfléchit sur ce PC, de deux à cinq minutes.`));
  try {
    for await (const e of evenements(`enquete${rejeu ? '?rejeu=true' : ''}`)) {
      if (e.type === 'pensee') pensee = e.texte;
      if (e.type === 'action') { son.clic(); allumerOutil(e.outil); const r = phraseIA(e); onde('pensee', "L'IA pense", ar('p', darija.repliques[r].ar), ...(pensee ? [fr(`Pensée brute : ${pensee}`, 'div')] : [])); onde('action', `Outil MCP « ${e.outil} »`, e.libelle); pensee = ''; const p = dire(r); scenes.toile.montrer(Object.values(e.arguments)[0]); if (rejeu) await p; }
      if (e.type === 'observation') { onde('observation', `Observation (${OUTILS[e.outil]})`, fr(e.resume, 'div')); await scenes.toile.parcourir(e.aretes, rejeu ? 300 : 520); if (e.classement) noter(e.classement); if (e.confirme !== undefined) { const p = dire(e.confirme ? 'alibi_ok' : 'alibi_non'); if (rejeu) await p; } }
      if (e.type === 'accusation') {
        fini = true; ia = e; if (duel || rejeu) chrono.ia = e.duree ?? (performance.now() - departIA) / 1000; else chrono.ia = (performance.now() - departIA) / 1000; allumerOutil(null); affaire.rejeu = true; son.trouve();
        onde('accusation', "L'IA accuse", ar('p', darija.suspects[e.suspect].nom), fr(e.raisonnement, 'div')); const p = dire('accuse'); await scenes.toile.parcourir(e.aretes, 420); await p;
      }
      if (e.type === 'erreur') onde('erreur', 'Interruption', e.texte);
    }
  } catch (e) { onde('erreur', 'Interruption', e.message); }
  clearInterval(attente); allumerOutil(null); emettre(false); if (!fini) { departIA = 0; chrono.ia = null; son.jouer('ambiance'); return; }
  if (duel) finale(); else son.jouer('ambiance');
}
async function demander(ev) {
  ev.preventDefault(); if (emission) return; const texte = new FormData(ev.target).get('texte').trim(); if (texte.length < 3) return; ev.target.reset(); emettre(true); onde('action', 'Vous', texte); allumerOutil('explorer_graphe'); let sortie, trace = Promise.resolve();
  try {
    for await (const e of evenements('question', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texte }) })) {
      if (e.type === 'sources') { sortie = onde('action', `Réponse, d'après ${e.documents.join(', ')}`, ''); trace = scenes.toile.parcourir(e.aretes, 330); }
      if (e.type === 'mot') { sortie.append(e.texte); $('ondes').scrollTop = 1e6; }
      if (e.type === 'erreur') onde('erreur', 'Interruption', e.texte);
    }
    await trace;
  } catch (e) { onde('erreur', 'Interruption', e.message); }
  allumerOutil(null); emettre(false);
}
function montrerNoeud(id) {
  if (emission || phase === 'ia') return; const n = affaire.graphe.noeuds.find((x) => x.id === id), v = scenes.toile.voisins(id); son.pop(); scenes.toile.montrer(id); scenes.toile.parcourir(v, 240);
  $('noeud').replaceChildren(el('h2', {}, n.nom), ...v.map((a) => el('p', { lang: 'fr' }, `${a.phrase} (${a.doc})`)), ...affaire.documents.filter((d) => d.entites.includes(id)).map(papier), el('button', { onclick: () => { $('noeud').hidden = true; scenes.toile.eteindre(); } }, ar('b', 'سكّر'))); $('noeud').hidden = false; $('noeud').scrollTop = 0;
}

// --- Suspects ---
function noter(classement) { scenes.galerie.noter(classement); for (const c of classement) { const k = $(`carte-${c.suspect}`); k.querySelector('.soupcon i').style.width = `${Math.max(2, c.score * 100)}%`; k.querySelector('.avis').textContent = `GCN : ${pourcent(c.score)}`; } }
function creerCartes() {
  for (const s of affaire.suspects) {
    const d = darija.suspects[s.id], r = darija.repliques[`suspect_${s.id}`], c = el('div', { class: 'carte', id: `carte-${s.id}` });
    const tourner = (parle) => {
      if (occupe) return; const dos = c.classList.toggle('retournee'); son.clic(); c.querySelector('.recto').inert = dos; c.querySelector('.dos').inert = !dos; if (!dos) { silence(); return; }
      document.querySelectorAll('.carte.retournee').forEach((x) => { if (x !== c) { x.classList.remove('retournee'); x.querySelector('.recto').inert = false; x.querySelector('.dos').inert = true; } });
      if (parle) dire(`suspect_${s.id}`); if (classerDocuments(darija.temoignages[s.id])) annoncer('زدنا ورقة للملفّ متاعك! · Dossier complété.');
    };
    const dos = el('div', { class: 'face dos' }, ar('p', `${d.alibi}.`), fr(`Alibi : ${minuscule(s.alibi)}.`), el('button', { class: 'lien', onclick: () => dire(`suspect_${s.id}`) }, ar('b', 'عاود احكي'), fr('Réécouter')), el('button', { class: 'accuser', onclick: () => accuser(s.id) }, ar('b', 'هذا هو السارق!'), fr("J'accuse")), el('button', { class: 'lien', onclick: () => tourner(false) }, ar('b', 'رجوع'))); dos.inert = true;
    c.append(el('div', {}, el('button', { class: 'face recto', 'aria-label': `${s.nom}, ${s.role}`, onclick: () => tourner(true) }, portraits[s.id], ar('strong', d.nom), ar('span', d.role), fr(`${s.nom}, ${minuscule(s.role)}`), el('small', { class: 'avis' }, ''), el('span', { class: 'soupcon' }, el('i'))), dos));
    c.addEventListener('pointermove', (e) => { const b = c.getBoundingClientRect(); c.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 26}deg`); c.style.setProperty('--rx', `${(0.5 - (e.clientY - b.top) / b.height) * 20}deg`); scenes.galerie.survoler(s.id); });
    c.addEventListener('pointerleave', () => { c.style.setProperty('--ry', '0deg'); c.style.setProperty('--rx', '0deg'); scenes.galerie.survoler(null); }); $('cartes').append(c);
  }
}

// --- Accusation, duel et arrestation ---
let choix = null;
async function accuser(id) {
  if (occupe) return; choix = id; silence(); son.tampon();
  if (phase !== 'humain') { await finale(); return; }
  chrono.humain = (performance.now() - departHumain) / 1000 + penalite; entrer('ia'); emettre(false); $('ondes').replaceChildren(); $('verdict').hidden = true;
  onde('observation', 'Au tour de l’IA', ar('p', `${nomJoueur}، وقتك ${temps(chrono.humain)}. جوابك في الظرف، ما نقولوه حتى يكمّل الذكاء الاصطناعي.`), fr("Votre réponse est sous enveloppe. Choisissez : l'IA en direct, ou le rejeu de sa dernière enquête réelle, avec son vrai temps.", 'div'));
  dire('scelle'); await aller('toile');
}
async function finale() {
  let r; try { r = await (await api('accuser', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ suspect: choix }) })).json(); } catch (e) { annoncer(e.message); return; }
  const duel = phase === 'ia', g = scenes.galerie; if (active !== g) await aller('galerie'); entrer('fin'); occupe = true; silence(); son.jouer(null); corps.classList.add('noir'); document.querySelectorAll('.carte.retournee .lien:last-child').forEach((b) => { b.closest('.carte').classList.remove('retournee'); b.closest('.dos').inert = true; b.closest('.carte').querySelector('.recto').inert = false; });
  son.grondement(1.2, 3); await g.eteindre(); son.roulement(2.1); await g.chercher();
  if (!r.juste) { await g.designer(choix); son.fanfareRatee(); await pause(1500); await dire(`innocent_${choix}`); await dire('rate'); son.roulement(2.1); await g.chercher(); }
  await g.designer(r.coupable); await pause(350); await g.attraper(r.coupable, () => { son.cage(); son.tampon(); }); son.jouer('fete'); son.youyou(0.5); son.youyou(2.1); son.applaudir(); await pause(900); await dire(`attrape_${r.coupable}`);
  afficherVerdict(r, duel); const iaJuste = ia?.suspect === r.coupable;
  if (!duel) await dire(r.juste ? 'libre_gagne' : 'rate'); else { const v = vainqueur(r.juste, iaJuste); await dire(v === 'humain' ? 'humain_gagne' : v === 'ia' ? 'ia_gagne' : 'personne'); }
  occupe = false;
}
// Une bonne réponse bat une mauvaise ; deux bonnes réponses se départagent au temps.
const vainqueur = (h, i) => (h && i ? (chrono.humain <= chrono.ia ? 'humain' : 'ia') : h ? 'humain' : i ? 'ia' : null);
function afficherVerdict(r, duel) {
  const v = $('verdict'), nom = (x) => darija.suspects[x].nom, iaJuste = ia?.suspect === r.coupable, gagnant = duel ? vainqueur(r.juste, iaJuste) : null;
  const case_ = (titre, t, suspect, juste, gagne) => el('div', { class: gagne ? 'gagne' : '' }, el('strong', { dir: 'auto' }, `${gagne ? '🏆 ' : ''}${titre}`), el('b', {}, temps(t)), ar('span', `${juste ? '✓' : '✗'} ${nom(suspect)}`, { class: juste ? 'juste' : 'faux' }));
  v.replaceChildren(el('div', { class: `tampon ${r.juste ? 'bon' : ''}`, dir: 'rtl' }, 'تشدّ السارق!'), ar('h2', `السارق هو ${r.nom.split(' ')[0] === 'Karim' ? 'كريم' : nom(r.coupable)}`), fr(`Le coupable est ${r.nom}.`, 'p'),
    ...(duel ? [el('div', { class: 'podium' }, case_(nomJoueur, chrono.humain, choix, r.juste, gagnant === 'humain'), case_('الذكاء الاصطناعي', chrono.ia, ia.suspect, iaJuste, gagnant === 'ia')), ar('p', gagnant === 'humain' ? `الرابح: ${nomJoueur}!` : gagnant === 'ia' ? 'الذكاء الاصطناعي ربح!' : 'حتى حدّ ما ربح!'), fr(gagnant === 'humain' ? 'Victoire humaine !' : gagnant === 'ia' ? "Victoire de l'IA !" : 'Personne ne gagne !', 'p')]
      : [ar('p', r.juste ? 'لقيتو! برافو عليك!' : `إنت قلت ${nom(choix)}. موش هو!`), fr(r.juste ? 'Vous avez vu juste.' : 'Ce n’était pas votre suspect.', 'p')]),
    el('details', {}, el('summary', {}, ar('b', 'كيفاش عرفنا؟'), ' ', fr('Les preuves')), ...r.preuves.map(papier)),
    el('div', { class: 'ligne centre' }, el('button', { class: 'principal', onclick: () => location.reload() }, ar('b', 'نعاودو؟'), fr('Rejouer')), el('button', { onclick: explorer }, ar('b', 'نشوف خيوط القضيّة'), fr('Explorer la toile'))));
  v.hidden = false; v.scrollTop = 0;
}
async function explorer() { if (occupe) return; silence(); $('verdict').hidden = true; occupe = true; await scenes.galerie.rallumer(); corps.classList.remove('noir'); occupe = false; son.jouer('ambiance'); entrer('libre'); emettre(false); await aller('toile'); }

// --- Coulisses ---
async function coulisses() {
  const zone = $('coulisses').querySelector('div'), brique = (t, d) => el('div', {}, el('strong', {}, t), d); $('coulisses').showModal(); let m = {}; try { m = await (await api('metriques')).json(); } catch { /* section vide */ }
  zone.replaceChildren(el('h2', {}, 'Dans les coulisses'), el('p', {}, "Les lumières de la toile et les scores viennent du serveur. Les phrases en darija sont écrites à l'avance et choisies selon l'action de l'IA ; sa pensée brute est affichée en français."), el('div', { class: 'chaine' },
    brique('CLIP', "Compare l'image de l'indice à douze descriptions, sans entraînement."), brique('RAG', 'Retrouve les documents qui ressemblent à la question.'), brique('GraphRAG', 'Suit les relations pour relier des documents sans mot commun.'), brique('GCN', 'Trois couches sur le graphe. Entraîné sur 1 000 affaires générées, jamais sur celle-ci.'),
    brique('MCP', "Un serveur séparé expose les cinq outils de l'inspecteur."), brique('ReAct et LangGraph', 'Penser, agir, observer, cinq fois. Puis confronter et conclure.')));
  if (m.gcn) { const g = m.gcn; zone.append(el('h3', {}, `Trouver le coupable du premier coup, sur ${g.affaires_test} affaires jamais vues`), jauge('GCN', g.gcn.top1), jauge('Règle : le plus proche de la clé', g.plus_proche.top1), jauge('Même réseau, sans le graphe', g.sans_graphe.top1), jauge('Hasard', g.hasard.top1)); }
  if (m.recherche) { const r = m.recherche; zone.append(el('h3', {}, `Retrouver toutes les preuves utiles, sur ${r.questions} questions (rappel)`), ...r.tailles.flatMap((k, i) => [jauge(`GraphRAG, ${k} documents`, r.graphrag[i]), jauge(`RAG, ${k} documents`, r.rag[i])])); }
  if (m.clip) zone.append(el('h3', {}, `Reconnaître un indice, sur ${m.clip.images} images`), jauge('CLIP', m.clip.top1));
  zone.append(el('p', { class: 'fin', style: 'margin-top:18px' }, 'Limite : les affaires sont fictives et générées par nos règles. Ces résultats ne valent pas pour de vraies enquêtes.'));
}

// --- Démarrage ---
function reglerSon(v) { son.regler(v); $('b-son').textContent = v ? 'Son actif' : 'Son coupé'; $('b-son').setAttribute('aria-pressed', v); }
const pointeur = (e) => new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); let appui = null;
canvas.addEventListener('pointerdown', (e) => { appui = [e.clientX, e.clientY]; $('options').hidden = true; });
canvas.addEventListener('pointerup', (e) => { if (!appui || Math.hypot(e.clientX - appui[0], e.clientY - appui[1]) > 6 || !active?.toucher || occupe) return; const id = active.toucher(pointeur(e)); if (!id) return; if (active === scenes.salle) examiner(id); else if (active === scenes.toile) montrerNoeud(id); else { const c = $(`carte-${id}`); (c.classList.contains('retournee') ? c.querySelector('.dos .lien') : c.querySelector('.recto')).click(); } });
addEventListener('pointermove', (e) => { const p = pointeur(e); active?.souris?.(p.x, -p.y); if (e.target === canvas && active?.toucher && !e.buttons) { const id = active.toucher(p); canvas.style.cursor = id ? 'pointer' : 'grab'; if (active === scenes.galerie) scenes.galerie.survoler(id); } });
addEventListener('resize', dimensionner);

async function demarrer() {
  await Promise.all([document.fonts.load('20px "Special Elite"'), document.fonts.load('700 20px "Reem Kufi"'), document.fonts.load('700 20px "Reem Kufi"', 'قضيّة')]);
  affaire = await (await api('affaire')).json(); darija = affaire.darija; $('resume').textContent = darija.resume; $('resume-fr').textContent = affaire.resume; $('avertissement').textContent = affaire.avertissement;
  portraits = Object.fromEntries(affaire.suspects.map((s) => [s.id, portrait(renderer, s.id, s.couleur)]));
  scenes = { rue: creerRue(), salle: creerSalle(canvas), toile: creerToile(canvas, affaire.graphe, portraits), galerie: creerGalerie(affaire.suspects) };
  $('pastilles').append(...affaire.indices.map((i) => el('span', { id: `pastille-${i.id}` }, darija.indices[i.id]))); $('outils').append(...Object.entries(OUTILS).map(([k, n]) => el('li', { 'data-outil': k, title: k }, n))); creerCartes(); emettre(false);
  if (!affaire.ia_prete) onde('erreur', 'Radio', "Le modèle local n'est pas lancé. Démarrez Ollama, ou utilisez le rejeu.");
  $('b-duel').onclick = () => commencer(true); $('b-libre').onclick = () => commencer(false); $('joueur').onkeydown = (e) => { if (e.key === 'Enter') commencer(true); };
  $('vers-suspects').onclick = () => { son.clic(); aller('galerie'); }; $('lancer').onclick = () => enqueter(false); $('rejouer').onclick = () => enqueter(true); $('question').onsubmit = demander; $('b-aide').onclick = aider; $('b-dossier').onclick = ouvrirDossier;
  document.querySelectorAll('#scenes button').forEach((b) => { b.onclick = () => { son.clic(); aller(b.dataset.vers); }; }); $('noter').onclick = async () => { son.pop(); dire('gcn'); try { noter(await (await api('suspects')).json()); } catch (e) { annoncer(e.message); } };
  $('b-options').onclick = () => { const o = $('options'); o.hidden = !o.hidden; $('b-options').setAttribute('aria-expanded', !o.hidden); }; $('b-son').onclick = () => reglerSon(!son.estActif()); $('b-leger').onclick = () => alleger(!leger); $('b-coulisses').onclick = coulisses; $('b-debut').onclick = () => location.reload();
  $('b-fr').onclick = () => { const sans = corps.classList.toggle('sans-fr'); $('b-fr').setAttribute('aria-pressed', !sans); $('b-fr').textContent = sans ? 'Sous-titres masqués' : 'Sous-titres français'; }; document.querySelectorAll('dialog .fermer').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
  alleger(leger); requestAnimationFrame(boucle); setInterval(() => { if (active === scenes.rue && !document.hidden && Math.random() < 0.4) { scenes.rue.eclair(); setTimeout(() => son.grondement(), 700); } }, 6000);
  window.medina = { scenes, photographier: (id, a) => photographier(renderer, id, a), aller, etat: () => ({ scene: corps.dataset.scene, phase, occupe, emission, humain: chrono.humain, ia: chrono.ia }) };
  await aller('rue');
}
demarrer().catch((e) => { console.error(e); $('rideau').querySelector('p').textContent = `Le palais reste fermé : ${e.message}. Rechargez la page.`; });
