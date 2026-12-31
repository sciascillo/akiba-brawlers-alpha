// Regressione bug grafici: occhi solo vincitore, barra boot visibile,
// glow a scala principale, ombra ancorata al suolo, annunci che svaniscono.
import assert from "node:assert";
import { readFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
let n = 0;
const check = (name, cond) => { assert.ok(cond, name); console.log("OK  " + name); n++; };
const boot = read("src/scenes/BootScene.js");
const loader = read("src/loader.js");
const fight = read("src/scenes/FightScene.js");
const menu = read("src/scenes/MenuScenes.js");
const match = read("src/game/match.js");
const index = read("index.html");

check("barra caricamento sopra il fondo", boot.includes("bar.setDepth(2)"));
check("frame cover occhi solo end registrato", loader.includes('eyes.add("end"') && !loader.includes('"band"'));
check("frame cover ritratti card registrato", loader.includes('por.add("card"'));
check("niente occhi/cut-in in Fight speciale/super",
  !fight.includes('"eyes-"') && !/cutin/i.test(fight) && !/cutin/i.test(match));
check("speciale/super mostrano fascia col nome mossa",
  match.includes('this.fx("specialBanner", f, kind === "super")') &&
  fight.includes("showSpecialBanner(f, isSuper)") &&
  fight.includes("(isSuper ? f.c.super : f.c.special)"));
check("fascia speciale pulisce tween banner e figli",
  fight.includes("this.tweens.killTweensOf(banner)") &&
  fight.includes("for (const child of banner.list) this.tweens.killTweensOf(child)"));
check("MatchEnd occhi vincitore sopra VINCE",
  menu.includes('"eyes-" + w.id, "end"') &&
  menu.indexOf('"eyes-" + w.id, "end"') < menu.indexOf("matchEndTitle(mode0"));
check("niente tint stage", !fight.includes("setTint(st.tint)"));
check("niente glow/NPC a codice sugli stage video", !fight.includes("this.lights") && !fight.includes("this.maids") && !fight.includes("this.lanterns"));
check("ombra a terra sempre, ancorata al suolo",
  fight.includes("view.shadow.setVisible(true)") && fight.includes("view.shadow.setPosition(0, air + 2)") && fight.includes("(this.groundOffset || 0) + 6") && fight.includes("view.shadow.setAlpha(air > 10 ? clamp(.5 - air / 900, .16, .5) : .62)"));
check("stelle stordimento senza fillStar (assente in Phaser 3.60)", fight.includes("fillPoints(pts, true)") && !fight.includes("g.fillStar"));
check("annuncio testo svanisce", fight.includes("targets:[this.announceText,this.announceFx],alpha:0"));
check("titolo campione con fit", menu.includes("winT.width > 400"));
check("logo title animato con vincolo altezza", menu.includes("176 / 434") &&
  menu.includes('"logo-brawlers"') && menu.includes("Back.easeOut") &&
  loader.includes("assets/menu/logo-brawlers.webp"));
check("canvas non forzato 100%x100%", !index.includes("#game canvas{width:100%;height:100%"));
check("niente treno/TV/glow Akihabara disegnati a codice (video-sfondo)", !fight.includes("drawTrain") && !fight.includes("extra.tv") && !fight.includes("akibaGlows"));
check("Akihabara usa video-sfondo 3D in loop", fight.includes("st.video") && fight.includes("pendingStageVideo") && fight.includes("vid.loop = true") && fight.includes("playStageVideo"));
check("niente maid/NPC a codice (sono nel video-loop)", !fight.includes("bowAmount") && !fight.includes("makeMaid"));
check("fallback poster sotto il video", fight.includes("this.stageVideo = null") && fight.includes("destroyStageVideo"));
check("glow permanente tenue alpha base .12 color accent",
  fight.includes("charging ? .26 : .12") && fight.includes("f.flash > 0 ? 0xffffff : f.c.accent"));
check("velo HUD alpha ridotta e depth sotto i lottatori",
  fight.includes("const veil = this.add.graphics().setDepth(15)") &&
  fight.includes("veil.fillStyle(0x05050f,.25)") && !fight.includes(".42).fillRect(0,0,W,164)"));
check("fascia speciale piu' sottile/alta/semitrasparente",
  fight.includes("bg.fillStyle(0x0a0a10, .72).fillRect(-40, 392, W + 80, 48)"));
check("tempi annunci: ROUND/FINAL 600ms, PERFECT 800ms, fade 250ms",
  (fight.match(/txt==="PERFECT"\?800:1050/g) || []).length === 2 &&
  fight.includes('txt.startsWith("ROUND")||txt==="FINAL ROUND"?600'));
check("create Fight: tween ripresi, via video menu DOM, fondo camera opaco",
  fight.includes("this.tweens.resumeAll();") &&
  fight.includes('document.querySelectorAll(".v2-menu-video")') &&
  fight.includes("this.cameras.main.setBackgroundColor(0x0d0d14)"));
check("Escape pausa in Fight e menu in pausa, evento aba-menu con cleanup",
  fight.includes('wasPressed("Escape")') && fight.includes("this.goTitleFromFight()") &&
  fight.includes('window.addEventListener("aba-menu", this.onAbaMenu)') &&
  fight.includes('window.removeEventListener("aba-menu", this.onAbaMenu)'));
console.log(`\n${n} TEST GRAFICA SUPERATI`);
