// Audio: musiche e voci di Francesco (HTMLAudio) + effetti reali scelti da Jameson (Web Audio).
//
// Regole anti-accavallamento (segnalazione Francesco, v1.0.9):
// - UNA sola musica alla volta: due "deck" HTMLAudio usati solo per il
//   crossfade tra una traccia e l'altra; a fade finito il deck vecchio
//   viene fermato e svuotato. Stessa traccia = nessun riavvio.
// - Voci annunciatore in CODA: mai due voci insieme (prima ogni clip aveva
//   il suo Audio e partivano sovrapposte: arcade + scegli-eroe, round +
//   fight, conferma + versus...). Duplicati in coda/in riproduzione ignorati.
// - SFX deduplicati per nome con intervallo minimo: cursore/conferma/denied
//   e colpi multipli nello stesso istante non si sommano.
// - Pausa/blur/scheda nascosta sospendono musica E voce; un tasto qualsiasi
//   NON riaccende la musica mentre il gioco è in pausa (audioInit non chiama
//   più resumeBgm a ogni keydown).
let AC = null, master = null;
export const audioState = { muted: false, track: null, voice: null, suspended: false };

const BGM_VOLUME = .16;
// Livelli (bugfix v2.3): master SFX più basso e compressore usato
// come limiter, voce annunciatore un filo sotto il massimo, BGM
// abbassata (ducking) mentre parla l'annunciatore.
export const MASTER_VOLUME = .35;
export const VOICE_VOLUME = .75;
export const BGM_DUCK_VOLUME = .06;
export const LIMITER = { threshold: -12, ratio: 12, attack: .003, release: .25, knee: 0 };
let voiceDucked = false; // BGM abbassata per una voce in riproduzione
const bgmTarget = () => voiceDucked ? BGM_DUCK_VOLUME : BGM_VOLUME;
const hasAudio = typeof Audio !== "undefined";
const decks = hasAudio ? [new Audio(), new Audio()] : [];
let activeDeck = 0;
let currentTrack = null;      // traccia desiderata (anche se in pausa/muto)
let gameSuspended = false;    // pausa di gioco (menu pausa / blur in fight)
let hiddenSuspended = false;  // scheda nascosta
let fadeTimer = null, fadeToken = 0;
for (const d of decks) { d.loop = true; d.preload = "metadata"; d.volume = 0; }

const canPlay = () => hasAudio && !audioState.muted && !gameSuspended && !hiddenSuspended;
function tryPlay(el) { try { if (el && el.paused) el.play()?.catch?.(() => {}); } catch (e) { /* audio mai bloccante */ } }

function fadeDeck(el, to, ms, token, onDone) {
  if (!el) return;
  const from = el.volume, t0 = Date.now();
  const step = () => {
    if (token !== fadeToken) return; // un fade più nuovo ha preso il posto
    const k = ms <= 0 ? 1 : Math.min(1, (Date.now() - t0) / ms);
    let v = Math.max(0, Math.min(1, from + (to - from) * k));
    if (voiceDucked && el === decks[activeDeck]) v = Math.min(v, BGM_DUCK_VOLUME);
    el.volume = v;
    if (k < 1) fadeTimer = setTimeout(step, 40);
    else if (onDone) onDone();
  };
  step();
}

export function playTrack(src) {
  if (!hasAudio || !src) return;
  if (src === currentTrack) { // stessa musica: mai riavviarla da capo
    if (canPlay()) tryPlay(decks[activeDeck]);
    return;
  }
  currentTrack = src;
  audioState.track = src;
  const token = ++fadeToken;
  if (fadeTimer) { clearTimeout(fadeTimer); fadeTimer = null; }
  const oldDeck = decks[activeDeck];
  activeDeck = 1 - activeDeck;
  const newDeck = decks[activeDeck];
  // I temi/musiche vivono nella root del repo (tema-*.mp3, musica*.mp3)
  // ma i percorsi storici puntano ad assets/: se il primo URL 404,
  // riprova senza prefisso invece di restare in silenzio.
  newDeck.onerror = () => {
    if (currentTrack === src && src.startsWith("assets/") &&
        !newDeck.dataset?.retried) {
      if (newDeck.dataset) newDeck.dataset.retried = "1";
      newDeck.src = src.slice("assets/".length);
      if (canPlay()) tryPlay(newDeck);
    }
  };
  if (newDeck.dataset) delete newDeck.dataset.retried;
  newDeck.src = src;
  newDeck.volume = 0;
  if (canPlay()) {
    tryPlay(newDeck);
    fadeDeck(newDeck, bgmTarget(), 650, token);
    fadeDeck(oldDeck, 0, 450, token, () => { oldDeck.pause(); oldDeck.removeAttribute("src"); oldDeck.load(); });
  } else {
    // In pausa/muto/scheda nascosta: prepara la traccia senza farla partire.
    oldDeck.pause(); oldDeck.removeAttribute("src"); oldDeck.load(); oldDeck.volume = 0;
    newDeck.volume = bgmTarget();
  }
}

/** Sospende musica e voce (pausa di gioco). Riprende solo con resumeBgm. */
export function pauseBgm() {
  gameSuspended = true;
  audioState.suspended = true;
  fadeToken++; if (fadeTimer) { clearTimeout(fadeTimer); fadeTimer = null; }
  for (const d of decks) d.pause();
  if (currentVoiceEl && !currentVoiceEl.paused) currentVoiceEl.pause();
}
export function resumeBgm() {
  gameSuspended = false;
  audioState.suspended = hiddenSuspended;
  if (!canPlay()) return;
  const deck = decks[activeDeck];
  if (currentTrack && deck.src) { deck.volume = bgmTarget(); tryPlay(deck); }
  if (currentVoiceEl && currentVoiceEl.paused && !currentVoiceEl.ended) tryPlay(currentVoiceEl);
  else playNextVoice();
}

// Scheda nascosta/visibile: sospendi e riprendi senza toccare la pausa di gioco.
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("visibilitychange", () => {
    hiddenSuspended = !!document.hidden;
    audioState.suspended = gameSuspended || hiddenSuspended;
    if (hiddenSuspended) {
      for (const d of decks) d.pause();
      if (currentVoiceEl && !currentVoiceEl.paused) currentVoiceEl.pause();
    } else if (!gameSuspended) resumeBgm();
  });
}

/* ---------- Voci annunciatore: una alla volta, in coda ---------- */
const VOICES = {};
const VOICE_NAMES = ["round1","round2","round3","fight","ko","tempo","versus","titolo","scegli-eroe","scegli-livello","arcade"];
// Voci create lazy alla prima richiesta: niente 11 richieste metadata
// in competizione col caricamento iniziale (v1.2.2).
function voiceEl(n) {
  if (!hasAudio || !VOICE_NAMES.includes(n)) return null;
  if (!VOICES[n]) { const a = new Audio(`assets/voci/${n}.mp3`); a.preload = "auto"; a.volume = VOICE_VOLUME; VOICES[n] = a; }
  return VOICES[n];
}
let currentVoiceName = null, currentVoiceEl = null;
const voiceQueue = [];
let voiceTimer = null;

/** Ducking BGM durante la voce: abbassa subito il deck attivo
 *  (il crossfade in corso è cappato in fadeDeck). */
function duckBgm() {
  voiceDucked = true;
  const deck = decks[activeDeck];
  if (deck) deck.volume = Math.min(deck.volume, BGM_DUCK_VOLUME);
}
/** Ripristina la BGM a voce finita/fermata. Completa anche un
 *  eventuale crossfade in corso (vecchio deck fermato: mai due
 *  musiche insieme) invece di lasciarlo a metà. No-op se non ducked. */
function restoreBgm() {
  if (!voiceDucked) return;
  voiceDucked = false;
  fadeToken++; if (fadeTimer) { clearTimeout(fadeTimer); fadeTimer = null; }
  decks.forEach((d, i) => {
    if (i === activeDeck) d.volume = BGM_VOLUME;
    else { d.pause(); d.volume = 0; }
  });
}

function playNextVoice() {
  if (currentVoiceEl || !voiceQueue.length || !canPlay()) return;
  const n = voiceQueue.shift();
  const a = voiceEl(n);
  if (!a) { playNextVoice(); return; }
  currentVoiceName = n; currentVoiceEl = a;
  audioState.voice = n;
  a.volume = VOICE_VOLUME;
  const done = () => {
    if (currentVoiceEl === a) { currentVoiceEl = null; currentVoiceName = null; audioState.voice = null; }
    // Coda vuota: BGM di nuovo piena. Altra voce in coda: resta ducked.
    if (!voiceQueue.length) restoreBgm();
    playNextVoice();
  };
  a.onended = done;
  try { a.currentTime = 0; } catch (e) {}
  duckBgm();
  a.play().catch(done);
}

export function voice(n) {
  if (!VOICE_NAMES.includes(n) || audioState.muted) return;
  // Niente doppioni: stessa clip già in riproduzione o già in coda.
  if (n === currentVoiceName || voiceQueue.includes(n)) return;
  if (voiceQueue.length >= 2) voiceQueue.shift(); // coda corta: via la più vecchia
  voiceQueue.push(n);
  // Piccolo ritardo: la voce non parte sopra il click di conferma del menu.
  if (voiceTimer) clearTimeout(voiceTimer);
  voiceTimer = setTimeout(() => { voiceTimer = null; playNextVoice(); }, 140);
}

/** Ferma voce corrente e coda (uscita al menu, cambio contesto). */
export function stopVoices() {
  voiceQueue.length = 0;
  restoreBgm();
  if (voiceTimer) { clearTimeout(voiceTimer); voiceTimer = null; }
  if (currentVoiceEl) {
    currentVoiceEl.onended = null;
    currentVoiceEl.pause();
    try { currentVoiceEl.currentTime = 0; } catch (e) {}
    currentVoiceEl = null; currentVoiceName = null; audioState.voice = null;
  }
}

export function audioInit() {
  // Sblocca Web Audio al primo gesto. NON riaccende la musica da solo:
  // se il gioco è in pausa deve restare in pausa finché non si riprende.
  if (AC) { if (AC.state === "suspended" && !gameSuspended && !hiddenSuspended) AC.resume(); }
  else {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = audioState.muted ? 0 : MASTER_VOLUME;
      const comp = AC.createDynamicsCompressor();
      comp.threshold.value = LIMITER.threshold;
      comp.ratio.value = LIMITER.ratio;
      comp.attack.value = LIMITER.attack;
      comp.release.value = LIMITER.release;
      comp.knee.value = LIMITER.knee;
      master.connect(comp); comp.connect(AC.destination);
    } catch (e) {}
  }
  loadSfx();
  if (canPlay() && currentTrack) tryPlay(decks[activeDeck]);
}

export function toggleMute() {
  audioState.muted = !audioState.muted;
  for (const d of decks) d.muted = audioState.muted;
  if (master) master.gain.value = audioState.muted ? 0 : MASTER_VOLUME;
  if (audioState.muted) stopVoices(); // niente voci che finiscono da mute
  else if (!gameSuspended && !hiddenSuspended) resumeBgm(); // in pausa resta in pausa
  // Sincronizza UI esterna (pulsante HTML AUDIO) anche quando il mute
  // cambia da OPTIONS/tasto M, non solo dal pulsante stesso.
  try { window.dispatchEvent(new CustomEvent("aba-audio", { detail: { muted: audioState.muted } })); } catch (e) {}
  return audioState.muted;
}

/* ---------- SFX scelti uno a uno da Jameson, deduplicati per nome ---------- */
// Effetti reali CC0/liberi scelti da Jameson (v2): generici in
// assets/sfx/<evento>-0.mp3, special/super ad hoc per personaggio in
// assets/sfx/<id>-special.mp3 e <id>-super.mp3. Precaricati e decodificati
// in buffer Web Audio al primo audioInit. Fonti in docs/SOUNDS.md.
const SFX_FILES = {
  swing: 1, swingHeavy: 1, hit: 1, kick: 1, sweep: 1, block: 1,
  parry: 1, jump: 1, ko: 1, select: 1, confirm: 1, back: 1,
};
const CHAR_SFX = ["sciascillo", "bass", "zechs", "momo", "enigmimmo", "ciel"];
const sfxBuffers = {};
let sfxLoading = false;
function loadSfx() {
  if (!AC || sfxLoading) return;
  sfxLoading = true;
  for (const [name, count] of Object.entries(SFX_FILES)) {
    sfxBuffers[name] = [];
    for (let i = 0; i < count; i++) {
      fetch(`assets/sfx/${name}-${i}.mp3`)
        .then(r => r.arrayBuffer())
        .then(b => AC.decodeAudioData(b))
        .then(buf => { sfxBuffers[name][i] = buf; })
        .catch(() => { /* SFX mai bloccanti */ });
    }
  }
  for (const id of CHAR_SFX) for (const kind of ["special", "super"]) {
    const name = `${id}-${kind}`;
    sfxBuffers[name] = [];
    fetch(`assets/sfx/${name}.mp3`)
      .then(r => r.arrayBuffer())
      .then(b => AC.decodeAudioData(b))
      .then(buf => { sfxBuffers[name][0] = buf; })
      .catch(() => { /* SFX mai bloccanti */ });
  }
}
const lastSfxAt = {};
function sfxGate(name, minMs) {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - (lastSfxAt[name] || -1e9) < minMs) return false;
  lastSfxAt[name] = now;
  return true;
}
function playSfx(name, vol = .9) {
  if (!AC || audioState.muted || gameSuspended || hiddenSuspended) return;
  const variants = (sfxBuffers[name] || []).filter(Boolean);
  if (!variants.length) return;
  try {
    const src = AC.createBufferSource();
    src.buffer = variants[Math.floor(Math.random() * variants.length)];
    const g = AC.createGain(); g.gain.value = vol;
    src.connect(g); g.connect(master); src.start();
  } catch (e) { /* SFX mai bloccanti */ }
}
export const sfx = {
  swing: () => { if (sfxGate("swing", 60)) playSfx("swing", .55); },
  swingHeavy: () => { if (sfxGate("swingHeavy", 60)) playSfx("swingHeavy", .7); },
  hit: () => { if (sfxGate("hit", 45)) playSfx("hit", .95); },
  kick: () => { if (sfxGate("kick", 45)) playSfx("kick", 1); },
  sweep: () => { if (sfxGate("sweep", 45)) playSfx("sweep", .95); },
  block: () => { if (sfxGate("block", 60)) playSfx("block", .8); },
  parry: () => { if (sfxGate("parry", 120)) playSfx("parry", .85); },
  special: id => { if (CHAR_SFX.includes(id) && sfxGate(`special-${id}`, 250)) playSfx(`${id}-special`, .9); },
  super: id => { if (CHAR_SFX.includes(id) && sfxGate(`super-${id}`, 400)) playSfx(`${id}-super`, 1); },
  jump: () => { if (sfxGate("jump", 80)) playSfx("jump", .5); },
  ko: () => { if (sfxGate("ko", 400)) playSfx("ko", 1); },
  select: () => { if (sfxGate("select", 70)) playSfx("select", .6); },
  confirm: () => { if (sfxGate("confirm", 280)) playSfx("confirm", .75); },
  back: () => { if (sfxGate("back", 180)) playSfx("back", .65); },
};
