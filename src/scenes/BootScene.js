// Boot essenziale (v2): sfondo menu + 9 bottoni
// centrali + hero sciascillo/Bass (<1 MB). Scadenza dura 7s: se un
// asset si appende, si entra nel menu con fallback a codice invece di
// restare su canvas blu vuoto. Il resto si carica per schermata.
import { W, H, DIFFICULTY, resolveStageIdx } from "../data.js?v=2.3.0";
const FONT = "AkibaBrawlers, sans-serif";
const FONT_UI = "AkibaBrawlers, sans-serif";
import { installKeyboard } from "../input.js?v=2.3.0";
import { beginSceneLoad, queueBootAssets, ensureGeneratedTextures,
  hideLoading, BOOT_DEADLINE_MS } from "../loader.js?v=2.3.0";

export class BootScene extends Phaser.Scene {
  constructor() { super("Boot"); }
  defaults() {
    if (this.bootReady) return;
    this.bootReady = true;
    try { ensureGeneratedTextures(this); } catch (e) { console.warn("[ABA] texture generate:", e); }
    if (!this.registry.get("mode")) this.registry.set("mode", "cpu");
    if (!DIFFICULTY[this.registry.get("difficulty")]) this.registry.set("difficulty", "normale");
    if (!Array.isArray(this.registry.get("chosen"))) this.registry.set("chosen", [0, 2]);
    // Stage sicuro tra i 4 stage reali sbloccati.
    this.registry.set("stageIdx", resolveStageIdx(this.registry.get("stageIdx")));
    if (this.registry.get("arcade") === undefined) this.registry.set("arcade", null);
  }
  leaveBoot(target) {
    if (this.bootLeft) return;
    this.bootLeft = true;
    this.defaults();
    hideLoading();
    try { this.scene.start(target); }
    catch (e) {
      console.warn("[ABA] Boot -> " + target + " fallita, riprovo Title:", e);
      this.bootLeft = false;
      setTimeout(() => this.leaveBoot("Start"), 50);
    }
  }
  preload() {
    try { installKeyboard(); } catch (e) { console.warn("[ABA] tastiera:", e); }
    this.bootReady = false;
    this.bootLeft = false;
    this.cameras.main.setBackgroundColor(0x0d0d14);
    // Barra canvas di riserva sotto l'overlay DOM (stessa percentuale):
    // se il DOM non fosse disponibile, niente canvas vuoto comunque.
    this.add.text(W/2, H/2 - 38, "CARICAMENTO MENU…", {
      fontFamily: FONT_UI, fontSize: "20px", color: "#ffb020" }).setOrigin(.5);
    const barBg = this.add.graphics().fillStyle(0x14141c, 1).fillRoundedRect(W/2 - 280, H/2, 560, 22, 11)
      .lineStyle(2, 0x5a1a24, 1).strokeRoundedRect(W/2 - 280, H/2, 560, 22, 11);
    const bar = this.add.graphics();
    const pct = this.add.text(W/2, H/2 + 52, "0%", {
      fontFamily: FONT_UI, fontSize: "20px", color: "#ffffff" }).setOrigin(.5);
    barBg.setDepth(1); bar.setDepth(2); pct.setDepth(3);
    beginSceneLoad(this, "Caricamento menu…", () => queueBootAssets(this), v => {
      bar.clear().fillStyle(0xff2233, 1).fillRoundedRect(W/2 - 276, H/2 + 4, 552 * v, 14, 7);
      pct.setText(Math.round(v * 100) + "%");
    }, {
      deadlineMs: BOOT_DEADLINE_MS,
      onDeadline: () => {
        // Fallback immediato: stop loader appeso, menu con ciò che c'è
        // (sfondo/hero/bottoni mancanti hanno fallback a codice/testo).
        console.warn("[ABA load] Boot oltre scadenza: entro nel menu con fallback");
        try { this.load.reset?.(); } catch (e) { /* loader già fermo */ }
        this.leaveBoot("Start");
      },
    });
  }
  create() {
    // Se la scadenza aveva già mandato al menu, il complete tardivo del
    // loader non deve riaprire Title sopra il menu.
    this.leaveBoot("Start");
  }
}
