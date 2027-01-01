export const W = 1280, H = 720, GROUND = 628;

// Sheet complete per personaggio (assets/sheets/<id>.webp + mirror, generate
// da tools/build_sheets.py dai frame veri + derivati ancorati ai piedi):
// stesse 31 animazioni per tutti, frame semantici "<anim>_<i>".
// walkback e' una sequenza distinta da walk, super distinta da special,
// ogni anello combo ha la sua sequenza, ko a terra per tutti, dizzy/win/
// taunt dedicati. I conteggi coincidono con SEQUENCES in build_sheets.py
// (verificati da tests/sheets.test.mjs contro gli atlas generati).
const seq = (name, n) => Array.from({ length: n }, (_, i) => `${name}_${i}`);
export const ANIM_SEQUENCES = {
  idle: seq("idle", 6), walk: seq("walk", 6), walkback: seq("walkback", 6),
  jump: seq("jump", 3), crouch: seq("crouch", 3), land: seq("land", 1),
  dash: seq("dash", 2), backdash: seq("backdash", 2),
  punch: seq("punch", 3), punch2: seq("punch2", 3), punch3: seq("punch3", 4),
  cpunch: seq("cpunch", 3), cpunch2: seq("cpunch2", 3),
  kick: seq("kick", 4), kick2: seq("kick2", 3), finisher: seq("finisher", 3),
  sweep: seq("sweep", 3), lowfinisher: seq("lowfinisher", 3),
  dashkick: seq("dashkick", 3), retreatpunch: seq("retreatpunch", 3),
  airpunch: seq("airpunch", 3), airkick: seq("airkick", 3),
  throw: seq("throw", 3), special: seq("special", 3), super: seq("super", 4),
  block: seq("block", 2), hurt: seq("hurt", 2), dizzy: seq("dizzy", 4),
  ko: seq("ko", 3), win: seq("win", 3), taunt: seq("taunt", 3),
};

export const CHARS = [
  { id:"sciascillo", unlocked:true, name:"sciascillo", title:"Guardia pesante", desc:"Occhiali, guanti e mani serie.",
    special:"Restauro del retrogame", super:"Referto chiuso", quote:"Akihabara è mia. Referto chiuso.",
    accent:0xd7dde8, accentCss:"#d7dde8", scale:1.78, speed:.93, power:1.06, jump:.93, maxHp:106,
    portrait:"assets/portraits/sciascillo-v9.png", faceCrop:{x:165,y:0,w:220,h:240}, eyes:"assets/eyes/sciascillo-v9.jpg", theme:"assets/tema-sciascillo-v3.mp3", },
  { id:"bass", unlocked:true, name:"Bass", title:"Passo leggero", desc:"Capelli lunghi, colpi rapidi.",
    special:"Non indugiamo oltre", super:"Tempo rubato", quote:"Troppo lento. Riprova a tempo.",
    accent:0xff2233, accentCss:"#ff2233", scale:0.91, speed:1.13, power:.96, jump:1.09, maxHp:100,
    portrait:"assets/portraits/bass-v5.png", faceCrop:{x:190,y:0,w:220,h:240}, eyes:"assets/eyes/bass-v2.jpg", theme:"assets/tema-bass-v2.mp3", },
  { id:"zechs", unlocked:true, name:"Zechs", title:"Pugni rossi", desc:"Barba, occhiali e zero pazienza.",
    special:"La cometa rossa", super:"Impatto della colonia", quote:"Brucia. Come i tuoi piani.",
    accent:0xff6a2e, accentCss:"#ff6a2e", scale:0.89, speed:1.0, power:1.09, jump:1.0, maxHp:106,
    portrait:"assets/portraits/zechs-v5.png", faceCrop:{x:215,y:0,w:220,h:240}, eyes:"assets/eyes/zechs-v2.jpg", theme:"assets/tema-zechs-v135.mp3", },
  { id:"momo", unlocked:true, name:"Momo Gunplagirl", title:"Gunpla e artiglieria", desc:"Treccia rossa, tatuaggi e un carro del 1917.",
    special:"Renault FT", super:"Sbarramento totale", quote:"Modellino finito. Ora si spara sul serio.",
    accent:0x37d67a, accentCss:"#37d67a", scale:0.98, speed:1.02, power:1.05, jump:1.0, maxHp:104,
    portrait:"assets/portraits/momo-v7.png", faceCrop:{x:225,y:0,w:220,h:240}, eyes:"assets/eyes/momo-v2.jpg", theme:"assets/tema-momo-v2.mp3", },
  { id:"enigmimmo", unlocked:true, name:"Enigmimmo", title:"L'ombra enigmatica", desc:"Nessuno sa chi sia. Tutti ricevono le sue lettere.",
    special:"Lettera Minatoria", super:"Ultima lettera", quote:"Hai ricevuto la mia lettera?",
    accent:0xb44dff, accentCss:"#b44dff", scale:0.89, speed:1.05, power:1.0, jump:1.05, maxHp:100,
    portrait:"assets/portraits/enigmimmo-v7.png", faceCrop:{x:195,y:0,w:220,h:240}, eyes:"assets/eyes/enigmimmo-v2.jpg", theme:"assets/tema-enigmimmo-v2.mp3", },
  { id:"ciel", unlocked:true, name:"Ciel", title:"La segreta", desc:"Capelli blu, fiamme viola e un gattone.",
    special:"Nobu!", super:"Nobu, pensaci tu", quote:"Nobu, pensaci tu.",
    accent:0x7a5cff, accentCss:"#7a5cff", scale:0.96, speed:1.08, power:1.02, jump:1.06, maxHp:102,
    portrait:"assets/portraits/ciel-v1.png", faceCrop:{x:235,y:0,w:220,h:240}, eyes:"assets/eyes/ciel-v1.jpg", theme:"assets/tema-ciel.mp3", },
];

// Tutti i personaggi condividono le sequenze semantiche delle nuove sheet;
for (const c of CHARS) c.anim = ANIM_SEQUENCES;

// Roster completo sbloccato (v1.2.7, ordine di Francesco): tutti e 6
// selezionabili in ogni modalita', mirror inclusi. Il flag `unlocked`
// resta il meccanismo di blocco per eventuali personaggi futuri.
export const isCharUnlocked = i => !!CHARS[i]?.unlocked;
export const unlockedCharIndexes = () =>
  CHARS.map((c, i) => i).filter(i => CHARS[i].unlocked);
/** Indice personaggio sicuro: bloccato/invalido -> primo sbloccato. */
export function resolveCharIdx(idx) {
  if (isCharUnlocked(idx)) return idx;
  const open = unlockedCharIndexes();
  return open.length ? open[0] : 0;
}
/** Personaggio casuale solo tra quelli sbloccati (CPU/random). */
export function randomUnlockedCharIdx(rng = Math.random) {
  const open = unlockedCharIndexes();
  if (!open.length) return 0;
  return open[Math.min(open.length - 1, Math.floor(rng() * open.length))];
}
/** Ordine Arcade: tutti gli altri avversari, finale mirror. */
export function arcadeOrderFor(idx, rng = Math.random) {
  const me = resolveCharIdx(idx);
  const others = unlockedCharIndexes().filter(j => j !== me);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  return [...others, me];
}

// Stage reali (v2): solo i 4 sfondi rifatti con video-loop
// funzionante e poster coerente. Niente doppioni statici ne' poster
// generati di riempimento: ogni stage qui e' visibile, sbloccato e
// giocabile in StageSelect, Arcade/random e Versus.
export const STAGES = [
  // Akihabara: video-loop fornito da Francesco (maid piccole a figura
  // intera alla palizzata ai lati, centro libero, treno Yamanote,
  // passanti sullo sfondo, luci/schermi anime), senza audio.
  { id:"akihabara", unlocked:true, hidden:false, playable:true, name:"Akihabara", sub:"AKIHABARA • TOKYO", desc:"Neon, maid alla palizzata e treno Yamanote sul ponte.", file:"assets/stages/akihabara-new-poster.jpg", video:"assets/stages/akihabara-new-loop.mp4", groundY:612, fg:"assets/stages/akihabara-fg.png", rain:0, tint:0xffffff },
  // Sensōji: video-sfondo 3D in loop senza audio approvato da
  // Francesco (braciere/fumo, ciliegi/petali, gente alle bancarelle,
  // bambino matsuri in basso a destra). frameScale/focusX tengono il
  // bambino visibile nel canvas 1280x720 senza deformare la scena.
  { id:"sensoji", unlocked:true, hidden:false, playable:true, name:"Tempio Sensoji", sub:"ASAKUSA • TOKYO", desc:"Il tempio al tramonto, tra i ciliegi e il fumo dell'incenso.", file:"assets/stages/sensoji-3d-poster.jpg", video:"assets/stages/sensoji-3d-loop.mp4", frameScale:1.18, groundY:596, stageY:-38, fg:"assets/stages/sensoji-fg.png", focusX:1, rain:0, tint:0xffffff },
  // Odaiba - Diver City: video-loop con folla e Gundam che si
  // trasforma davanti al Diver City, senza audio. Stage alzato
  // (stageY -58, zoom 1.06) e groundY 648: i piedi stanno sul
  // selciato in primo piano, non in alto davanti alle siepi.
  { id:"odaiba", unlocked:true, hidden:false, playable:true, name:"Odaiba - Diver City", sub:"ODAIBA • TOKYO", desc:"Il Gundam si trasforma davanti al Diver City.", file:"assets/stages/odaiba-crowd-poster.jpg", video:"assets/stages/odaiba-crowd-loop.mp4", groundY:648, stageY:-58, stageZoom:1.06, fg:"assets/stages/odaiba-fg.png", rain:0, tint:0xffffff },
  // Training Room: video fornito da Francesco (palestra bianca,
  // attrezzi ai lati, sparring in fondo, centro libero), senza audio.
  // Selezionabile normalmente in StageSelect, ma obbligatoria e
  // automatica in modalità Training (niente scelta del livello).
  { id:"training-room", unlocked:true, hidden:false, playable:true, name:"Training Room", sub:"ALLENAMENTO • TRAINING", desc:"La palestra bianca: attrezzi ai lati, sparring in fondo.", file:"assets/stages/training-room-poster.jpg", video:"assets/stages/training-room-loop.mp4", groundY:620, fg:"assets/stages/training-room-fg.png", rain:0, tint:0xffffff },
];

// I 4 stage reali sono tutti visibili, sbloccati e selezionabili.
export const isStageHidden = i => !!STAGES[i]?.hidden;
export const isStageUnlocked = i => !!STAGES[i]?.unlocked && !STAGES[i]?.hidden;
export const visibleStageIndexes = () =>
  STAGES.map((st, i) => i).filter(i => !STAGES[i].hidden);
export const unlockedStageIndexes = () =>
  STAGES.map((st, i) => i).filter(i => isStageUnlocked(i));
export const hasPlayableStage = () => unlockedStageIndexes().length > 0;
/** Indice stage sicuro: nascosto/bloccato/invalido -> primo sbloccato,
 *  oppure -1 se nessuno stage è giocabile. Accetta anche un id
 *  salvato: id di stage rimossi o indici fuori range -> primo stage. */
export function resolveStageIdx(idx) {
  const byId = typeof idx === "string" ? STAGES.findIndex(st => st.id === idx) : idx;
  if (isStageUnlocked(byId)) return byId;
  const open = unlockedStageIndexes();
  return open.length ? open[0] : -1;
}
/** Stage casuale solo tra sbloccati visibili; -1 se nessuno (Arcade/menu). */
export function randomUnlockedStageIdx(rng = Math.random) {
  const open = unlockedStageIndexes();
  if (!open.length) return -1;
  return open[Math.min(open.length - 1, Math.floor(rng() * open.length))];
}
/** Indice della Training Room (stage obbligatorio del Training). */
export const trainingStageIdx = () =>
  STAGES.findIndex(st => st.id === "training-room");
/** Stage effettivo per modalità: in Training è sempre la Training
 *  Room, qualunque cosa fosse selezionato prima; nelle altre modalità
 *  vale la scelta dell'utente risolta in sicurezza. */
export function stageIdxForMode(mode, idx) {
  if (mode === "training") {
    const t = trainingStageIdx();
    if (isStageUnlocked(t)) return t;
  }
  return resolveStageIdx(idx);
}

export const ATK = {
  punch:        { dur:.34, from:.10, to:.21, range:182, dmg:6,  hitY:228 },
  punch2:       { dur:.30, from:.08, to:.18, range:188, dmg:5,  hitY:228, advance:230 },
  punch3:       { dur:.36, from:.09, to:.20, range:192, dmg:7,  hitY:228, advance:250 },
  cpunch:       { dur:.38, from:.12, to:.24, range:172, dmg:6,  hitY:150 },
  cpunch2:      { dur:.34, from:.10, to:.21, range:178, dmg:5,  hitY:150, advance:190 },
  kick:         { dur:.52, from:.20, to:.36, range:212, dmg:10, hitY:185 },
  kick2:        { dur:.48, from:.17, to:.33, range:214, dmg:9,  hitY:185, advance:220 },
  finisher:     { dur:.52, from:.18, to:.34, range:220, dmg:11, hitY:185, advance:270 },
  sweep:        { dur:.56, from:.20, to:.38, range:198, dmg:9,  hitY:80 },
  lowfinisher:  { dur:.54, from:.18, to:.36, range:206, dmg:10, hitY:80,  advance:220 },
  dashkick:     { dur:.46, from:.16, to:.32, range:226, dmg:9,  hitY:185, advance:580 },
  retreatpunch: { dur:.34, from:.07, to:.22, range:232, dmg:6,  hitY:210, advance:-70 },
  airpunch:     { dur:.34, from:.09, to:.22, range:186, dmg:6,  hitY:228 },
  airkick:      { dur:.44, from:.14, to:.30, range:214, dmg:9,  hitY:185 },
  throw:        { dur:.55, from:.15, to:.30, range:165, dmg:12, hitY:190, advance:300 },
  special:      { dur:.64, from:.32, to:.32, range:0,   dmg:13, hitY:215 },
  super:        { dur:.95, from:.42, to:.42, range:0,   dmg:22, hitY:215 },
};

// Niente alias nelle nuove sheet: ogni attacco/combo ha la sua sequenza
// dedicata in ANIM_SEQUENCES. L'alias resta solo per il fallback legacy.

export const DIFFICULTY = {
  facile:   { label:"Facile",   react:.30, chain:.18, aggression:.55, dmgTaken:1.1, dmgDealt:.75, maxChain:1 },
  normale:  { label:"Normale",  react:.42, chain:.22, aggression:.7, dmgTaken:1.0, dmgDealt:.82, maxChain:2 },
  difficile:{ label:"Difficile",react:.62, chain:.75, aggression:1.1, dmgTaken:.92, dmgDealt:1.0, maxChain:3 },
};

/** Costo energia speciale: Enigmimmo/Ciel pagano meno, rendimento minore. */
export const specialCost = c => ["enigmimmo", "ciel"].includes(c?.id) ? 20 : 25;
export const SUPER_COST = 50;

/** Danno totale potenziale speciale/super per personaggio (bilanciamento). */
export const PROJ_DAMAGE = {
  sciascillo: { special: 6 * 3, super: 8 * 4 },
  bass:       { special: 15,    super: 25 },
  zechs:      { special: 16,    super: 26 },
  momo:       { special: 2 + 10, super: 2 + 12 + 12 },
  enigmimmo:  { special: 1,     super: 14 },
  ciel:       { special: 10,    super: 18 },
};
