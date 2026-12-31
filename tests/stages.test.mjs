// v2: pulizia stage, solo i 4 reali con video-loop.
import assert from "node:assert";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { STAGES, CHARS, isStageUnlocked, isStageHidden, visibleStageIndexes,
  unlockedStageIndexes, hasPlayableStage,
  resolveStageIdx, randomUnlockedStageIdx,
  trainingStageIdx, stageIdxForMode } from "../src/data.js";

const root = new URL("../", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
let n = 0;
const check = (name, cond) => { assert.ok(cond, name); console.log("OK  " + name); n++; };

check("4 stage reali, ordine Akihabara/Sensoji/Odaiba/Training Room",
  STAGES.map(st => st.id).join() === "akihabara,sensoji,odaiba,training-room");
check("tutti visibili, sbloccati, giocabili, con poster+video-loop",
  STAGES.every(st => st.unlocked && st.hidden === false && st.playable &&
    st.file?.startsWith("assets/stages/") && st.video?.endsWith("-loop.mp4") &&
    st.tint === 0xffffff && !st.comingSoon));
check("poster e video dei 4 stage esistono su disco",
  STAGES.every(st => existsSync(new URL(st.file, root)) &&
    existsSync(new URL(st.video, root))));
check("assets/stages contiene solo poster+video+fg parallax dei 4 stage reali",
  readdirSync(new URL("assets/stages/", root)).sort().join() ===
  STAGES.flatMap(st => [st.file, st.video, st.fg].map(p => p.split("/").pop())).sort().join());
check("Akihabara: video/poster, tint neutro",
  STAGES[0].name === "Akihabara" &&
  STAGES[0].file === "assets/stages/akihabara-new-poster.jpg" &&
  STAGES[0].video === "assets/stages/akihabara-new-loop.mp4");
check("Sensōji: video/poster, framing col bambino matsuri",
  STAGES[1].name === "Tempio Sensoji" &&
  STAGES[1].file === "assets/stages/sensoji-3d-poster.jpg" &&
  STAGES[1].video === "assets/stages/sensoji-3d-loop.mp4" &&
  STAGES[1].frameScale === 1.18 && STAGES[1].focusX === 1 && hasPlayableStage());
check("Odaiba - Diver City: video/poster crowd, stage alzato piedi sul selciato",
  STAGES[2].name === "Odaiba - Diver City" &&
  STAGES[2].file === "assets/stages/odaiba-crowd-poster.jpg" &&
  STAGES[2].video === "assets/stages/odaiba-crowd-loop.mp4" &&
  STAGES[2].groundY === 648 && STAGES[2].stageY === -58 &&
  STAGES[2].stageZoom === 1.06 &&
  STAGES[1].groundY === 596 && STAGES[1].stageY === -38 &&
  STAGES[0].groundY === 612 && !STAGES[0].stageY &&
  STAGES[3].groundY === 620 && !STAGES[3].stageY);
check("groundY per stage Akihabara 612 / Sensoji 596 / Odaiba 648 / Training 620, fg ancorato",
  STAGES.map(st => st.groundY).join() === "612,596,648,620" &&
  read("src/scenes/FightScene.js").includes("(st.stageY ?? 0) + this.groundOffset"));
check("scala Momo 0.98 e Ciel 0.96",
  CHARS.find(c => c.id === "momo").scale === 0.98 &&
  CHARS.find(c => c.id === "ciel").scale === 0.96);
check("Training Room: video/poster, indice 3",
  STAGES[3].name === "Training Room" && trainingStageIdx() === 3 &&
  STAGES[3].file === "assets/stages/training-room-poster.jpg" &&
  STAGES[3].video === "assets/stages/training-room-loop.mp4");
check("StageSelect vede i 4 stage, tutti sbloccati",
  JSON.stringify(visibleStageIndexes()) === "[0,1,2,3]" &&
  JSON.stringify(unlockedStageIndexes()) === "[0,1,2,3]" &&
  STAGES.every((_, i) => isStageUnlocked(i) && !isStageHidden(i)) &&
  !isStageUnlocked(-1) && !isStageUnlocked(undefined));
check("resolveStageIdx: validi per indice/id, fallback primo stage",
  [undefined, null, 99, -1, "x"].every(i => resolveStageIdx(i) === 0) &&
  resolveStageIdx(0) === 0 && resolveStageIdx(1) === 1 &&
  resolveStageIdx(2) === 2 && resolveStageIdx(3) === 3 &&
  resolveStageIdx("akihabara") === 0 && resolveStageIdx("sensoji") === 1 &&
  resolveStageIdx("odaiba") === 2 && resolveStageIdx("training-room") === 3);
check("id di stage rimossi risolvono sul primo stage reale",
  ["akihabara-old", "dotonbori", "kabukicho", "denden", "mitaka"]
    .every(id => resolveStageIdx(id) === 0));
check("randomUnlockedStageIdx solo tra i 4 stage reali (Arcade/menu)",
  randomUnlockedStageIdx(() => 0) === 0 && randomUnlockedStageIdx(() => .26) === 1 &&
  randomUnlockedStageIdx(() => .51) === 2 && randomUnlockedStageIdx(() => .99) === 3);
check("Training forza Training Room, altre modalità rispettano la scelta",
  [0, 1, 2, 3, undefined, "sensoji"].every(i => stageIdxForMode("training", i) === 3) &&
  stageIdxForMode("cpu", 3) === 3 && stageIdxForMode("cpu", 1) === 1 &&
  stageIdxForMode("arcade", 0) === 0 && stageIdxForMode("2p", 2) === 2);

const menu = read("src/scenes/MenuScenes.js");
const fight = read("src/scenes/FightScene.js");
const loader = read("src/loader.js");
check("StageSelect: 4 card grandi in fila, layout dichiarato",
  menu.includes("STAGE_SELECT_LAYOUT") && menu.includes("columns: 4") &&
  menu.includes("cardW: 292") && menu.includes("moveStageCursor"));
check("StageSelect conferma impossibile su bloccato (guardia sicurezza)",
  menu.includes("if (!isStageUnlocked(this.cursor)) { this.denied(); return; }") &&
  menu.includes("denied()") && menu.includes("lockMsg"));
check("niente stage casuale tra tutti (Arcade/menu)",
  !menu.includes("Math.random() * STAGES.length") &&
  (menu.match(/randomUnlockedStageIdx\(\)/g) || []).length >= 1);
check("Versus risolve stage in sicurezza per modalità",
  menu.includes("stageIdxForMode(this.registry.get(\"mode\")"));
check("FightScene mai stage invalido in partita",
  fight.includes("stageIdxForMode(this.mode, this.registry.get(\"stageIdx\"))"));
check("niente FX/NPC morti di stage rimossi in Fight/loader/menu",
  !/dotonbori|kabukicho|denden|mitaka|akihabara-old|odaiba-sheet|registerStageExtras|updateStageFx|maidExcite/
    .test(fight + loader + menu));
check("niente petali Sensōji duplicati a codice (sono nel video)",
  !fight.includes("this.petals") && !fight.includes('st.id === "sensoji"'));
check("Select Training salta StageSelect e va diretto a Versus",
  menu.includes('if (mode === "training")') &&
  menu.includes("stageIdxForMode(mode, this.registry.get(\"stageIdx\"))") &&
  menu.includes('this.scene.start("Versus")'));
check("Versus/Fight forzano Training Room in Training",
  menu.includes('stageIdxForMode(this.registry.get("mode")') &&
  fight.includes("stageIdxForMode(this.mode, this.registry.get(\"stageIdx\"))"));

console.log(`\n${n} TEST STAGE SUPERATI`);
