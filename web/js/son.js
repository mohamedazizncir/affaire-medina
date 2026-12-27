// Musique et bruitages fabriqués par le navigateur (darbouka, oud, foule), et voix enregistrées en darija.
let ctx, maitre, musique, actif = false, morceau = null, temps = 0, pas = 0, voix = null;
const HIJAZ = [146.8, 155.6, 185, 196, 220, 233.1, 261.6, 293.7, 311.1, 370, 392]; // ré, mode Hijaz

const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
const filtre = (type, f, q = 1) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
function bruit(d) { const b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; }
function eteindre(g, v, t, d) { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); }

// Corde pincée (Karplus-Strong), calculée une fois par note.
const cordes = new Map();
function oud(f, t, v = 0.3) {
  if (!cordes.has(f)) {
    const n = Math.round(ctx.sampleRate * 1.5), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0), p = Math.round(ctx.sampleRate / f);
    for (let i = 0; i < p; i++) x[i] = Math.random() * 2 - 1;
    for (let i = p; i < n; i++) x[i] = 0.4965 * (x[i - p] + x[i - p + (i > p ? -1 : 0)]);
    cordes.set(f, b);
  }
  const s = ctx.createBufferSource(), g = gain(v); s.buffer = cordes.get(f); s.connect(filtre('lowpass', 2600)).connect(g).connect(musique); s.start(t);
}
function doum(t, v = 0.8, sortie = musique) { const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.12); eteindre(g, v, t, 0.32); o.connect(g).connect(sortie); o.start(t); o.stop(t + 0.35); }
function tek(t, v = 0.35, sortie = musique) { const b = bruit(0.07), g = gain(0); eteindre(g, v, t, 0.065); b.connect(filtre('bandpass', 3100, 1.4)).connect(g).connect(sortie); b.start(t); }

const MORCEAUX = {
  ambiance: { tempo: 0.27, volume: 0.32, rythme: 'D.T.D.T.', phrase: [0, , 1, , 2, , 3, 2, 1, , 0, , , , , , 4, , 3, , 2, , 1, , 2, 1, 0, , , , , ,] },
  enquete: { tempo: 0.19, volume: 0.36, rythme: 'DT.TD.T.', phrase: [0, , , 0, 1, , 0, , 2, , 1, , 0, , , , 4, , , 4, 5, , 4, , 3, 2, 1, , 0, , , ,] },
  fete: { tempo: 0.13, volume: 0.6, rythme: 'DTTTDTDT', phrase: [4, 5, 4, 3, 2, 3, 4, , 7, , 7, 8, 7, 6, 5, 4, 5, 6, 5, 4, 3, 4, 3, 2, 1, 2, 3, 2, 1, 0, 0, ,] },
};
function programmer() {
  if (!morceau || !actif) return; const m = MORCEAUX[morceau];
  if (temps < ctx.currentTime) temps = ctx.currentTime + 0.05;
  while (temps < ctx.currentTime + 0.35) {
    const r = m.rythme[pas % 8], n = m.phrase[pas % 32], calme = morceau === 'ambiance' && pas % 128 < 32;
    if (r === 'D' && !calme) doum(temps); if (r === 'T' && !calme) tek(temps); if (n !== undefined) oud(HIJAZ[n], temps, 0.55);
    temps += m.tempo; pas++;
  }
}
export function jouer(nom) { morceau = nom; pas = 0; if (ctx) { musique.gain.setTargetAtTime(nom ? MORCEAUX[nom].volume : 0, ctx.currentTime, 0.3); } }

export function regler(v) {
  if (!ctx) {
    ctx = new AudioContext(); maitre = gain(0); maitre.connect(ctx.destination); musique = gain(morceau ? MORCEAUX[morceau].volume : 0); musique.connect(maitre);
    const p = bruit(4); p.loop = true; p.connect(filtre('lowpass', 1100)).connect(gain(0.05)).connect(maitre); p.start(); setInterval(programmer, 90);
  }
  actif = v; ctx.resume(); maitre.gain.setTargetAtTime(v ? 0.85 : 0, ctx.currentTime, 0.1); if (voix) voix.muted = !v;
}
export const estActif = () => actif;

// Voix : la musique baisse pendant la réplique. Sans son, on attend le temps de lire.
export async function parler(cle, texte) {
  taire(); const lecture = Math.min(9000, 1400 + texte.length * 55); if (!actif) { let fin; const p = new Promise((r) => { fin = r; }), m = setTimeout(fin, lecture); voix = { pause: () => { clearTimeout(m); fin(); } }; await p; return; }
  const a = new Audio(`voix/${cle}.mp3`); voix = a; musique.gain.setTargetAtTime((MORCEAUX[morceau]?.volume ?? 0) * 0.28, ctx.currentTime, 0.1);
  await new Promise((fin) => { a.onended = a.onerror = a.onpause = fin; a.play().catch(fin); setTimeout(fin, 20000); });
  if (voix === a) { voix = null; musique.gain.setTargetAtTime(MORCEAUX[morceau]?.volume ?? 0, ctx.currentTime, 0.3); }
}
export function taire() { const v = voix; voix = null; v?.pause(); }

export function bip(f = 660, d = 0.09, v = 0.12, type = 'triangle', quand = 0) { if (!actif) return; const t = ctx.currentTime + quand, o = ctx.createOscillator(), g = gain(0); o.type = type; o.frequency.value = f; eteindre(g, v, t, d); o.connect(g).connect(maitre); o.start(t); o.stop(t + d); }
export const clic = () => { if (actif) tek(ctx.currentTime, 0.5, maitre); };
export const pop = () => { bip(420, 0.08, 0.25, 'sine'); bip(840, 0.12, 0.2, 'sine', 0.06); };
export const trouve = () => [0, 2, 4, 7].forEach((n, i) => bip(HIJAZ[n] * 2, 0.22, 0.2, 'triangle', i * 0.08));
export const tictac = (pair) => bip(pair ? 1500 : 1150, 0.03, 0.06, 'square');
export function scan() { if (!actif) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = gain(0.05); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); for (let i = 0; i < 4; i++) o.frequency.linearRampToValueAtTime(i % 2 ? 220 : 1300, t + 0.43 * (i + 1)); o.connect(filtre('bandpass', 900)).connect(g).connect(maitre); o.start(t); o.stop(t + 1.72); }
export function grondement(v = 0.8, d = 3) { if (!actif) return; const b = bruit(d), g = gain(0); eteindre(g, v, ctx.currentTime, d); b.connect(filtre('lowpass', 130)).connect(g).connect(maitre); b.start(); }
export function roulement(d = 3) { if (!actif) return; for (let t = 0, i = 0; t < d; t += 0.055, i++) (i % 2 ? tek : doum)(ctx.currentTime + t, 0.1 + (0.3 * t) / d, maitre); }
export function fanfareRatee() { if (!actif) return; [311, 293.7, 277.2, 261.6].forEach((f, i) => { const t = ctx.currentTime + i * 0.34, o = ctx.createOscillator(), l = ctx.createOscillator(), a = gain(i === 3 ? 14 : 5), g = gain(0), d = i === 3 ? 1.1 : 0.3; o.type = 'sawtooth'; o.frequency.value = f; l.frequency.value = 6; l.connect(a).connect(o.frequency); eteindre(g, 0.22, t, d); o.connect(filtre('lowpass', 1200, 3)).connect(g).connect(maitre); o.start(t); l.start(t); o.stop(t + d); l.stop(t + d); }); }
export function cage() { if (!actif) return; grondement(1.6, 0.5); [523, 1187, 1741, 2630].forEach((f, i) => bip(f, 1.2 - i * 0.2, 0.18, 'square')); }
// Youyous : une note aiguë qui roule très vite.
export function youyou(quand = 0) { if (!actif) return; for (const [d, f] of [[0, 1500], [0.12, 1640]]) { const t = ctx.currentTime + quand + d, o = ctx.createOscillator(), l = ctx.createOscillator(), a = gain(170), g = gain(0); o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f, t + 0.2); l.type = 'square'; l.frequency.value = 13; l.connect(a).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.1); g.gain.setValueAtTime(0.09, t + 1.2); g.gain.linearRampToValueAtTime(0, t + 1.6); o.connect(g).connect(maitre); o.start(t); l.start(t); o.stop(t + 1.7); l.stop(t + 1.7); } }
export function applaudir(d = 3.5) { if (!actif) return; for (let i = 0; i < d * 45; i++) tek(ctx.currentTime + Math.random() * d, 0.05 + Math.random() * 0.12, maitre); }
export function tampon() { if (actif) { doum(ctx.currentTime, 1.2, maitre); tek(ctx.currentTime, 0.7, maitre); } }
