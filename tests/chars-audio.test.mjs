// Roster completo sbloccato (v1.2.7) e audio senza accavallamenti
// nei menu (una musica, voci in coda, SFX deduplicati).
import assert from "node:assert";
import { readFileSync, existsSync } from "node:fs";
import { CHARS, isCharUnlocked, unlockedCharIndexes, resolveCharIdx,
  randomUnlockedCharIdx, arcadeOrderFor } from "../src/data.js";

const root = new URL("../", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
let n = 0;
const check = (name, cond) => { assert.ok(cond, name); console.log("OK  " + name); n++; };

check("6 personaggi presenti", CHARS.length === 6);
check("roster completo sbloccato (tutti e 6)",
  CHARS.filter(c => c.unlocked).map(c => c.id).join(",") ===
  "sciascillo,bass,zechs,momo,enigmimmo,ciel");
check("isCharUnlocked tutti, invalidi no",
  [0, 1, 2, 3, 4, 5].every(i => isCharUnlocked(i)) &&
  !isCharUnlocked(-1) && !isCharUnlocked(6) && !isCharUnlocked(undefined));
check("unlockedCharIndexes = [0,1,2,3,4,5]",
  JSON.stringify(unlockedCharIndexes()) === "[0,1,2,3,4,5]");
check("resolveCharIdx tiene tutti e 6 (Ciel inclusa)",
  [0, 1, 2, 3, 4, 5].every(i => resolveCharIdx(i) === i));
check("resolveCharIdx input invalidi -> sciascillo",
  [99, -1, undefined, null, "x"].every(i => resolveCharIdx(i) === 0));
check("randomUnlockedCharIdx copre tutto il roster",
  [0, .2, .4, .6, .8, .99].map(r => randomUnlockedCharIdx(() => r)).join() === "0,1,2,3,4,5");
for (const me of [0, 1, 2, 3, 4, 5]) {
  const order = arcadeOrderFor(me, () => .42);
  check(`Arcade da ${CHARS[me].name}: 5 avversari + finale mirror (6 tappe)`,
    order.length === 6 && order[5] === me &&
    new Set(order.slice(0, 5)).size === 5 &&
    order.slice(0, 5).every(j => j !== me && j >= 0 && j <= 5));
}
check("temi musicali di tutti presenti (root o assets/)",
  CHARS.every(c => existsSync(new URL(c.theme, root)) ||
    existsSync(new URL(c.theme.replace("assets/", ""), root))));
check("nuovi temi sciascillo/Bass v1.2.8 in assets/ (nomi anti-cache)",
  CHARS[0].theme === "assets/tema-sciascillo-v3.mp3" &&
  CHARS[1].theme === "assets/tema-bass-v2.mp3" &&
  existsSync(new URL(CHARS[0].theme, root)) &&
  existsSync(new URL(CHARS[1].theme, root)));
check("ritratti/occhi/hero di Momo ed Enigmimmo presenti",
  [3, 4, 5].every(i => existsSync(new URL(CHARS[i].portrait, root)) &&
    existsSync(new URL(CHARS[i].eyes, root)) &&
    existsSync(new URL(`assets/hero/${CHARS[i].id}.webp`, root))));

const menu = read("src/scenes/MenuScenes.js");
const fight = read("src/scenes/FightScene.js");
const match = read("src/game/match.js");
check("Select: nessun personaggio bloccato nel testo (solo stage/modi)",
  !menu.includes("per ora sciascillo, Bass e Zechs") &&
  menu.includes("roster completo sbloccato"));
check("Select conferma impossibile su personaggio bloccato",
  menu.includes("if (!isCharUnlocked(this.cursor)) { this.denied(); return; }"));
check("Arcade usa arcadeOrderFor (tutti gli avversari + mirror)",
  menu.includes("arcadeOrderFor(i)") &&
  !menu.includes("CHARS.map((c, j) => j).filter(j => j !== i)"));
check("Versus/MatchEnd risolvono gli indici personaggio",
  (menu.match(/\.map\(resolveCharIdx\)/g) || []).length >= 2 &&
  menu.includes("resolveCharIdx(arcade.order[arcade.step])"));
check("FightScene e Match risolvono gli indici in partita",
  fight.includes('.map(resolveCharIdx)') && match.includes("chosen.map(resolveCharIdx)"));

/* Audio anti-accavallamento */
const audio = read("src/audio.js");
check("una sola musica: deck con crossfade e stop del vecchio",
  audio.includes("const decks") && audio.includes("fadeDeck(oldDeck, 0") &&
  audio.includes("oldDeck.pause()"));
check("stessa traccia mai riavviata", audio.includes("if (src === currentTrack)"));
check("loop e volume BGM invariati (v1.2.8)",
  audio.includes("d.loop = true") && audio.includes("const BGM_VOLUME = .16"));
check("voci in coda, una alla volta, niente doppioni",
  audio.includes("voiceQueue") && audio.includes("voiceQueue.includes(n)") &&
  audio.includes("playNextVoice"));
check("stopVoices ferma voce e coda", audio.includes("export function stopVoices()"));
check("SFX deduplicati per nome", audio.includes("sfxGate") &&
  audio.includes('sfxGate("confirm", 280)') && audio.includes('sfxGate("select", 70)'));
check("SFX reali CC0 da file, niente sintesi",
  audio.includes("SFX_FILES") && audio.includes("assets/sfx/") &&
  !audio.includes("createOscillator"));
check("special/super ad hoc per personaggio (file + codice)",
  audio.includes("CHAR_SFX") &&
  CHARS.every(c => existsSync(new URL(`assets/sfx/${c.id}-special.mp3`, root)) &&
    existsSync(new URL(`assets/sfx/${c.id}-super.mp3`, root))));
check("niente special/super generici Kenney residui",
  !existsSync(new URL("assets/sfx/special-0.mp3", root)) &&
  !existsSync(new URL("assets/sfx/super-0.mp3", root)));
check("fallback percorso temi root/assets (niente silenzio da 404)",
  audio.includes("newDeck.onerror") && audio.includes('src.slice("assets/".length)'));
check("audioInit non riaccende musica in pausa",
  !/export function audioInit\(\) \{[^}]*resumeBgm\(\)/.test(audio) &&
  audio.includes("gameSuspended"));
check("pausa sospende musica e voce",
  audio.includes("export function pauseBgm()") && audio.includes("currentVoiceEl.pause()"));
check("scheda nascosta sospende audio",
  audio.includes("visibilitychange") && audio.includes("hiddenSuspended"));
check("muto ferma le voci in corso", audio.includes("if (audioState.muted) stopVoices()"));
check("annuncio scegli-eroe non ripetuto al passo 2",
  menu.includes('if (this.step === 0) voice("scegli-eroe")'));
check("uscite menu fermano le voci pendenti",
  (menu.match(/stopVoices\(\)/g) || []).length >= 4);
check("uscita Fight al menu ferma le voci", fight.includes("stopVoices(); resumeBgm()"));
const input = read("src/input.js");
check("keydown repeat ignorato (niente audio/pressed ripetuti)",
  input.includes("if (e.repeat) return;"));

/* Livelli/limiter/ducking: comportamento vero con Audio finto. */
{
  const fakeAudios = [];
  globalThis.Audio = class {
    constructor(src) { this.src = src || ""; this.paused = true;
      this.volume = 0; this.dataset = {}; this.ended = false;
      fakeAudios.push(this); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    load() {} removeAttribute(k) { if (k === "src") this.src = ""; }
  };
  const audioMod = await import("../src/audio.js?v=2.3.5");
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  check("livelli: master .35, voce .75, ducking BGM .06",
    audioMod.MASTER_VOLUME === .35 && audioMod.VOICE_VOLUME === .75 &&
    audioMod.BGM_DUCK_VOLUME === .06);
  check("limiter: threshold -12dB, ratio 12, attack .003, release .25",
    audioMod.LIMITER.threshold === -12 && audioMod.LIMITER.ratio === 12 &&
    audioMod.LIMITER.attack === .003 && audioMod.LIMITER.release === .25);
  audioMod.playTrack("assets/musica.mp3");
  const deck = fakeAudios[1]; // deck attivo dopo il primo playTrack
  audioMod.voice("fight");
  await sleep(220); // ritardo voce 140ms + avvio
  const voiceEl = fakeAudios[2];
  check("voce annunciatore a volume .75 in riproduzione",
    voiceEl.volume === .75 && !voiceEl.paused &&
    audioMod.audioState.voice === "fight");
  check("ducking: BGM abbassata durante la voce",
    deck.volume <= audioMod.BGM_DUCK_VOLUME && deck.volume > 0);
  voiceEl.onended();
  check("fine voce: BGM ripristinata a .16",
    deck.volume === .16 && audioMod.audioState.voice === null);
  audioMod.voice("ko");
  await sleep(220);
  check("ducking di nuovo sulla voce successiva",
    deck.volume === audioMod.BGM_DUCK_VOLUME);
  audioMod.stopVoices();
  check("stopVoices ripristina la BGM", deck.volume === .16);
  // Limiter/master applicati davvero in audioInit.
  let comp = null, masterGain = null;
  globalThis.window = { AudioContext: class {
    constructor() { this.state = "running"; this.destination = {}; }
    createGain() { masterGain = { gain: { value: 0 }, connect() {} }; return masterGain; }
    createDynamicsCompressor() {
      comp = { threshold: {}, ratio: {}, attack: {}, release: {}, knee: {}, connect() {} };
      return comp;
    }
    resume() {}
  } };
  globalThis.fetch = () => Promise.reject(new Error("niente rete nel test"));
  audioMod.audioInit();
  check("audioInit: master .35 e limiter impostato sul compressore",
    masterGain.gain.value === .35 && comp.threshold.value === -12 &&
    comp.ratio.value === 12 && comp.attack.value === .003 &&
    comp.release.value === .25 && comp.knee.value === 0);
  audioMod.toggleMute();
  const mutedGain = masterGain.gain.value;
  audioMod.toggleMute();
  check("muto azzera il master, riattivazione torna a .35",
    mutedGain === 0 && masterGain.gain.value === .35);
}

console.log(`\n${n} TEST PERSONAGGI/AUDIO SUPERATI`);
