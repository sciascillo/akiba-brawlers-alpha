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
check("HUD a codice: segBar + ghost vita", fight.includes("segBar(g,bx,31,bw,24,ghostFrac") &&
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
check("combo HITS sua, niente testo COUNTER! duplicato", fight.includes("v2-combo-hits-v23") &&
  !fight.includes("counterText") && !fight.includes("showCounter") &&
  fight.includes("prevCombo"));
{ // asset combo rigenerato: 188x178 da combo-hits.png, H/C intere senza "2"
  const png = readFileSync(new URL("assets/v2/combo-hits-v23.png", root));
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  const tool = read("tools/build_ui_v23.py");
  check("combo-hits-v23 188x178, ritaglio x178 da originale 366x178",
    w === 188 && h === 178 && tool.includes('load("combo-hits").crop((178, 0, 366, 178))'));
}
check("testi HUD ingranditi: STUN/GUARD 24, nomi 32 dritti cap 310, SUPER 30 MAX 32, tag 22",
  (fight.match(/fontSize:"24px"/g) || []).length >= 2 &&
  fight.includes('fontSize:"32px",color:"#fff"') && fight.includes("t.width>310") &&
  fight.includes('fontSize:"30px"') && fight.includes('"MAX",{\n      fontFamily:FONT,fontSize:"32px"') &&
  fight.includes('fontSize:"22px"'));
check("barre allineate alle aree segmentate asset, fondo opaco senza bordo fuori cornice",
  fight.includes("const bx=i===0?161:W-161-416,bw=416") &&
  fight.includes("segBar(g,i===0?131:W-554,139,202,16,stunFrac") &&
  fight.includes("segBar(g,i===0?351:W-334,139,202,16,guardFrac") &&
  fight.includes("const sx=i===0?91:W-91-354") &&
  fight.includes("g.fillStyle(0x070b14,1).fillRect(x,y,w,h)") &&
  !fight.includes("strokeRect(x-3,y-3,w+6,h+6)"));
check("segmenti stun/guard 6, super 7 come asset; ordine STUN->GUARD e SUPER->MAX entrambi i lati",
  fight.includes("stunFrac,[0xffd21f,0xffb020],i===1,6)") &&
  fight.includes("guardFrac,[0x35e6ff,0x1683ff],i===1,6)") &&
  fight.includes("i===1,7)") &&
  fight.includes('i===0?232:W-452,121,"STUN"') && fight.includes('i===0?452:W-232,121,"GUARD"') &&
  fight.includes("i===0?92:W-444,622") && fight.includes("i===0?438:W-92,622"));
check("combo numero+grafica simmetrici P1/P2",
  fight.includes("i===0?198:W-198, 242") && fight.includes("i===0?70:W-70,242") &&
  fight.includes("i===0?70:W-70, 242"));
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
