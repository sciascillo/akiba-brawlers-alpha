// Akiba Brawlers — Phaser 3 (MIT, gratuito, browser).
import { W, H } from "./data.js?v=2.3.0";
import { BootScene } from "./scenes/BootScene.js?v=2.3.0";
import { StartScene, TitleScene, SelectScene, StageSelectScene, VersusScene, MatchEndScene } from "./scenes/MenuScenes.js?v=2.3.0";
import { FightScene } from "./scenes/FightScene.js?v=2.3.0";

// Font "Akiba Brawlers" di sciascillo - Francesco Maria Mongelli:
// caricalo prima di disegnare i testi canvas, altrimenti Phaser
// resta col fallback. Timeout breve: mai caricamento infinito.
try {
  await Promise.race([
    document.fonts.load('32px AkibaBrawlers'),
    new Promise(r => setTimeout(r, 2500)),
  ]);
} catch (e) { console.warn("[ABA] font AkibaBrawlers:", e); }

window.__ABA_GAME__ = new Phaser.Game({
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
