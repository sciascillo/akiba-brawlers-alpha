// HUD v2 con elementi isolati dalle sheet di Francesco + font del logo:
// health frame, timer, super MAX, annunci suoi, barre dinamiche sopra.
import assert from "node:assert";
import { readFileSync, existsSync } from "node:fs";
const root = new URL("../", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
let n = 0;
const check = (name, cond) => { assert.ok(cond, name); console.log("OK  " + name); n++; };
const loader = read("src/loader.js"), fight = read("src/scenes/FightScene.js");
const menu = read("src/scenes/MenuScenes.js"), match = read("src/game/match.js");

check("asset v2 isolati dalle sheet di Francesco in uso",
  existsSync(new URL("assets/v2/health-p1.png", root)) &&
  existsSync(new URL("assets/v2/fight.png", root)) &&
  loader.includes("assets/v2") && fight.includes("v2-health-p1-v23") &&
  menu.includes("v2img"));
check("font Akiba Brawlers di Francesco ovunque + attribuzione",
  existsSync(new URL("assets/fonts/AkibaBrawlers-Regular.ttf", root)) &&
  menu.includes('const FONT = "AkibaBrawlers, sans-serif"') &&
  fight.includes('const FONT = "AkibaBrawlers, sans-serif"') &&
  !menu.includes("Bangers") && !fight.includes("Rajdhani") &&
  !read("index.html").includes("Bangers.ttf") &&
  read("index.html").includes('Font "Akiba Brawlers" di sciascillo - Francesco Maria Mongelli'));
check("HUD a codice: segBar + ghost vita", fight.includes("segBar(g,bx,34,bw,26,ghostFrac") &&
  fight.includes("hpFrac") && fight.includes("0xff2233") && fight.includes("0x35e6ff"));
check("ritratti veri in rombo P1/P2", fight.includes('"portrait-"+CHARS[this.chosen[i]].id') &&
  fight.includes("createGeometryMask"));
check("nomi veri HUD, niente nomi concept", fight.includes("CHARS[this.chosen[i]].name.toUpperCase()") &&
  !/RYUJI|KAZUMA|AKIRA/.test(fight + menu));
check("timer rombo centrale col numero dinamico", fight.includes("v2-timer") &&
  fight.includes("this.timerText.setText") && fight.includes("lowTime"));
check("punti round stelle a codice", fight.includes("roundTexts") && fight.includes('"★"'));
check("super segmentata + MAX", fight.includes("superMaxTexts") && fight.includes("enFrac>=1") &&
  fight.includes('"MAX"'));
check("stun/guard segmentati", fight.includes("stunFrac") && fight.includes("guardFrac") &&
  fight.includes('"STUN"') && fight.includes('"GUARD"'));
check("annunci testo FIGHT/KO/DOUBLE/PERFECT/FINAL, niente READY",
  ["FIGHT!","K.O.!","DOUBLE K.O.","PERFECT","FINAL ROUND"].every(k => fight.includes(k)) &&
  !match.includes('"READY"') && match.includes('fx("announce", "FIGHT!")'));
check("combo HITS sua + counter testo", fight.includes("v2-combo-hits-v23") && fight.includes('"COUNTER!"') &&
  fight.includes("prevCombo"));
check("MatchEnd risultati a codice con hero vincitore", menu.includes("RISULTATI INCONTRO") &&
  menu.includes('"hero-" + w.id') && menu.includes("VINCE!"));
check("Training mosse/combo a schermo", fight.includes("trainingMovesText") &&
  fight.includes("MOSSE —") && fight.includes("F→F→G") && fight.includes("Ultra 100%"));
check("HUD v2.3 pulito speculare, niente coperture nere ne' etichette duplicate",
  ["stun-clean","guard-clean","super-clean","health-p2-v23","volto-p1-clean","volto-p2-clean"]
    .every(a => existsSync(new URL(`assets/v2/${a}.png`, root)) && loader.includes(`"${a}"`)) &&
  fight.includes('"v2-health-p2-v23"') && fight.includes('"v2-stun-clean"') &&
  fight.includes('"v2-guard-clean"') && fight.includes('"v2-super-clean"') &&
  !fight.includes("Copri etichette") && !fight.includes("cover.fillStyle") &&
  !fight.includes("v2-stun-piccola") && !fight.includes("v2-guard-piccola") &&
  !fight.includes('"v2-super-max"') && !fight.includes("v2-health-p2-clean"));
check("versione 2.3.0 coerente", read("package.json").includes('"2.3.0"') &&
  fight.includes("?v=2.3.0"));
console.log(`\n${n} TEST HUD SUPERATI`);
