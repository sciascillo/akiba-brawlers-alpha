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

check("HUD ricreato a codice fedele agli asset, unico strato niente sovrapposizioni",
  fight.includes("HUD RICREATO interamente a codice") &&
  fight.includes("hudBar(g,bx,50,bw,24,hpFrac") && fight.includes("hudStar") &&
  !/v2-health|v2-timer|v2-volto|v2-super-clean|v2-stun|v2-guard|v2-stella|v2-danger|v2-combo/.test(fight) &&
  !loader.includes('"health-p1-v23"') && !loader.includes('"volto-p1-clean"') &&
  menu.includes("v2img"));
check("font Akiba Brawlers di Francesco ovunque + attribuzione",
  existsSync(new URL("assets/fonts/AkibaBrawlers-Regular.ttf", root)) &&
  menu.includes('const FONT = "AkibaBrawlers, sans-serif"') &&
  fight.includes('const FONT = "AkibaBrawlers, sans-serif"') &&
  !menu.includes("Bangers") && !fight.includes("Rajdhani") &&
  !read("index.html").includes("Bangers.ttf") &&
  read("index.html").includes('Font "Akiba Brawlers" di sciascillo - Francesco Maria Mongelli'));
check("barra vita a codice integrata + ghost", fight.includes("hudBar(g,bx,50,bw,24,hpFrac,hpColors,i===1,14") && fight.includes("ghostFrac") &&
  fight.includes("hpFrac") && fight.includes("0xff2233") && fight.includes("0x35e6ff"));
check("ritratti veri in rombo P1/P2", fight.includes('"portrait-"+CHARS[this.chosen[i]].id') &&
  fight.includes("createGeometryMask"));
check("nomi veri HUD, niente nomi concept", fight.includes("CHARS[this.chosen[i]].name.toUpperCase()") &&
  !/RYUJI|KAZUMA|AKIRA/.test(fight + menu));
check("timer rombo oro a codice col numero dinamico", fight.includes("Timer a rombo oro") &&
  fight.includes("this.timerText.setText") && fight.includes("lowTime"));
check("punti round stelle a codice hudStar",
  fight.includes("hudStar(g,cx+") && !fight.includes("starImgs") && !fight.includes('"★"'));
check("stelle round in targhetta sotto timer, niente medaglia ritratto",
  fight.includes("Stelle dei round vinti: targhetta propria") &&
  fight.includes("cx+(i===0?-36+k*22:36-k*22),130,11*pop") &&
  fight.includes("Niente medaglia con stella") && !fight.includes("fillTriangle(mx"));
check("super segmentata + MAX", fight.includes("superMaxTexts") && fight.includes("enFrac>=1") &&
  fight.includes('"MAX"'));
check("stun/guard segmentati", fight.includes("stunFrac") && fight.includes("guardFrac") &&
  fight.includes('"STUN"') && fight.includes('"GUARD"'));
check("annunci asset FIGHT/KO/DOUBLE/PERFECT/FINAL, niente READY",
  ["FIGHT!","K.O.!","DOUBLE K.O.","PERFECT","FINAL ROUND"].every(k => fight.includes(k)) &&
  !match.includes('"READY"') && match.includes('fx("announce", "FIGHT!")'));
check("combo HITS a codice, niente COUNTER duplicato", fight.includes("comboLabels") && fight.includes('"HITS"') &&
  !fight.includes("counterText") && !fight.includes("showCounter") &&
  fight.includes("prevCombo"));
{ // asset combo rigenerato: 188x178 da combo-hits.png, H/C intere senza "2"
  const png = readFileSync(new URL("assets/v2/combo-hits-v23.png", root));
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  const tool = read("tools/build_ui_v23.py");
  check("combo-hits-v23 188x178, ritaglio x178 da originale 366x178",
    w === 188 && h === 178 && tool.includes('load("combo-hits").crop((178, 0, 366, 178))'));
}
check("testi HUD font Francesco: nomi 27 cap 270, STUN/GUARD 19, SUPER/MAX 24, tag 20",
  fight.includes('fontSize:"27px",color:"#fff"') && fight.includes("t.width>270") &&
  (fight.match(/fontSize:"19px"/g) || []).length >= 2 &&
  fight.includes('fontSize:"24px"') && fight.includes('i===0?237:W-237,648,"MAX"') &&
  fight.includes('fontSize:"20px"'));
check("barre a codice unico strato, layout speculare senza sovrapposizioni",
  fight.includes("const bx=i===0?132:W-132-400,bw=400") &&
  fight.includes("hudBar(g,i===0?132:W-132-168,106,168,13,stunFrac") &&
  fight.includes("hudBar(g,i===0?330:W-330-168,106,168,13,guardFrac") &&
  fight.includes("const sx=i===0?42:W-42-392") &&
  !fight.includes("segBar"));
check("segmenti stun/guard 6, super 10; ordine STUN->GUARD e SUPER->MAX entrambi i lati",
  fight.includes("stunFrac,[0xffd21f,0xffb020],i===1,6,0xffb020)") &&
  fight.includes("guardFrac,[0x35e6ff,0x1683ff],i===1,6,0x1683ff)") &&
  fight.includes("i===1,10,i===0?0xff7a00:0x1683ff)") &&
  fight.includes('i===0?132:W-132,94,"STUN"') && fight.includes('i===0?330:W-330,94,"GUARD"') &&
  fight.includes("i===0?42:W-42,648") && fight.includes("i===0?237:W-237,648"));
check("combo numero+HITS simmetrici P1/P2 sotto HUD",
  fight.includes("i===0?72:W-72,214") && fight.includes("comboLabels[i].setVisible(combo>=2)"));
check("MatchEnd risultati a codice con hero vincitore", menu.includes("RISULTATI INCONTRO") &&
  menu.includes('"hero-" + w.id') && menu.includes("VINCE!"));
check("Training mosse/combo a schermo", fight.includes("trainingMovesText") &&
  fight.includes("MOSSE —") && fight.includes("F→F→G") && fight.includes("Ultra 100%"));
check("annunci asset singoli, danger a codice",
  fight.includes("Annunci asset di Francesco (famiglia v2)") &&
  fight.includes("announceImg") && fight.includes("v2-fight") &&
  fight.includes("dangerTexts") && fight.includes('"DANGER"'));
check("versione 2.3.7 coerente", read("package.json").includes('"2.3.7"') &&
  fight.includes("?v=2.3.7"));
console.log(`\n${n} TEST HUD SUPERATI`);
