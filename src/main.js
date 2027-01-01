// Akiba Brawlers — Phaser 3 (MIT, gratuito, browser).
import { W, H } from "./data.js?v=2.3.6";
import { BootScene } from "./scenes/BootScene.js?v=2.3.6";
import { StartScene, TitleScene, SelectScene, StageSelectScene, VersusScene, MatchEndScene } from "./scenes/MenuScenes.js?v=2.3.6";
import { FightScene } from "./scenes/FightScene.js?v=2.3.6";
import { clearPressed } from "./input.js?v=2.3.6";

// Font "Akiba Brawlers" di sciascillo - Francesco Maria Mongelli:
// caricalo prima di disegnare i testi canvas, altrimenti Phaser
// resta col fallback. Timeout breve (800ms): il font è precaricato
// dalla pagina, oltre è meglio partire col fallback che far
// aspettare il menu; mai caricamento infinito.
try {
  await Promise.race([
    document.fonts.load('32px AkibaBrawlers'),
    new Promise(r => setTimeout(r, 800)),
  ]);
} catch (e) { console.warn("[ABA] font AkibaBrawlers:", e); }

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: W,
  height: H,
  transparent: true, // video stage DOM dietro il canvas
  backgroundColor: 0x0d0d14,
  // Timeout per file: un asset appeso diventa loaderror (fallback),
  // mai caricamento infinito. Parallelismo moderato: niente saturazione.
  loader: { maxParallelDownloads: 6, timeout: 8000 },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    fullscreenTarget: "wrap",
  },
  input: { gamepad: true, activePointers: 4 },
  render: { antialias: true, roundPixels: false },
  scene: [BootScene, StartScene, TitleScene, SelectScene, StageSelectScene, VersusScene, FightScene, MatchEndScene],
});
// Riferimento unico per la pagina (pulsante SCHERMO INTERO usa
// game.scale.toggleFullscreen: stesso percorso del gioco, niente
// doppio fullscreen incoerente pagina/Phaser).
window.__ABA_GAME__ = game;

/* I pressed non attraversano le scene: a ogni cambio di scena attiva
 * (anche transizioni da timer/tocco, dove la vecchia scena non chiama
 * clearPressed dopo l'ultimo update) svuota i pressed accumulati
 * durante transizione/preload. Osservatore leggero, un confronto per
 * frame; i tasti TENUTI (held) non vengono toccati. */
{
  let lastScenes = null;
  const watchScenes = () => {
    try {
      const signature = game.scene.getScenes(true).map(s => s.scene.key).join(",");
      if (signature !== lastScenes) { lastScenes = signature; clearPressed(); }
    } catch (e) { /* mai bloccare il gioco per l'osservatore */ }
    requestAnimationFrame(watchScenes);
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(watchScenes);
}
