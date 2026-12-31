// Regressione blocco StageSelect (v1.0.7): niente riferimenti inesistenti,
// niente maschere geometriche sulle card, cache-busting moduli, reset scene.
import assert from "node:assert";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
let n = 0;
const check = (name, cond) => { assert.ok(cond, name); console.log("OK  " + name); n++; };

const menu = read("src/scenes/MenuScenes.js");
const boot = read("src/scenes/BootScene.js");
const loader = read("src/loader.js");
const index = read("index.html");
const pkg = JSON.parse(read("package.json"));
const v = pkg.version;

check("niente scene.make inesistente in MenuScenes", !menu.includes("scene.make"));
check("niente maschere geometriche sulle card stage",
  !menu.includes("createGeometryMask") && !menu.includes("setMask"));
check("card stage usa frame card", menu.includes('"stage-" + st.id, "card"'));
check("frame card stage registrato lazy (loader)",
  loader.includes('tex.add("card"') && menu.includes("registerStageCard"));
check("PRESS START prima del menu",
  !menu.includes("IntroScene") && !menu.includes("intro-aislop") &&
  !loader.includes("intro-aislop"));
check("pagina diretta: logo Alpha sopra, niente sito/fronsoli",
  index.includes('<img src="assets/menu/logo-alpha.png" alt="Akiba Brawlers Alpha">') &&
  !index.includes('class="topbar"') && !index.includes('class="hero"') &&
  !index.includes('id="personaggi"') && !index.includes('id="stage"') &&
  !index.includes('id="comandi"') && !index.includes("<footer"));
check("leggibilità: stage desc/sub/istruzioni grandi e contrastate",
  menu.includes('fontSize: "17px", color: "#7ee7ff"') &&
  menu.includes('fontSize: "17px", color: "#ffffff"') &&
  menu.includes("FRECCE / A-D: scegli") &&
  !menu.includes('fontSize: "13px", color: "#8fa0b8"'));
check("pagina diretta senza scroll: gioco subito sotto il logo",
  index.includes("overflow:hidden") && index.includes("height:100dvh") &&
  index.indexOf("logo-alpha.png") < index.indexOf('id="wrap"'));
check("guardia doppia conferma Select/StageSelect",
  (menu.match(/if \(this\.confirmed\) return/g) || []).length >= 2 &&
  (menu.match(/this\.confirmed = false/g) || []).length >= 2);

// Cache-busting: index e tutti gli import relativi con la stessa versione,
// così il browser non tiene moduli vecchi dopo una pubblicazione.
check("index carica main.js e phaser con ?v=" + v,
  index.includes(`src/main.js?v=${v}`) && index.includes(`lib/phaser.min.js?v=${v}`));
check("versione in pagina allineata", index.includes("v2"));
for (const f of ["src/main.js", "src/input.js", "src/combat.js", "src/game/ai.js",
  "src/game/match.js", "src/loader.js", "src/scenes/BootScene.js", "src/scenes/MenuScenes.js",
  "src/scenes/FightScene.js"]) {
  const imports = [...read(f).matchAll(/from "(\.[^"]+)"/g)].map(m => m[1]);
  check(`import con cache-busting in ${f}`,
    imports.length > 0 && imports.every(i => i.endsWith(`.js?v=${v}`)));
}

// --- Mockup approvati v1.2.2: pulsanti/scritte forniti, hero veri ---
const buildMenu = read("tools/build_menu_v120.py");
check("pulsanti e scritte ritagliati dalle sheet fornite da Francesco",
  buildMenu.includes("image-f5056996") && buildMenu.includes("image-e6e40b12") &&
  buildMenu.includes("crop_trim") && buildMenu.includes("enhance"));
check("niente personaggi/nomi Street Fighter nel menu",
  !/Ryu|Chun-Li|Ken Masters|Guile|Blanka/.test(menu));
const MENU_WEBP = ["menu-bg","select-bg","btn-arcade-mode","btn-versus-mode",
  "btn-training","btn-online-battle","btn-challenges","btn-gallery",
  "btn-options","btn-exit-game","btn-start","btn-select","btn-back",
  "btn-confirm","btn-cancel","btn-next","btn-previous","arrow-left",
  "arrow-right","arrow-up","arrow-down","badge-new","badge-live",
  "badge-event","badge-ranked","badge-locked","badge-in-arrivo","btn-glow",
  "plate-main","plate-main-red","plate-small","plate-wide","flame",
  "bolt-cyan","bolt-gold","fx-flame-fist","label-player1","label-player2",
  "label-you-win","label-you-lose","title-choose-hero","title-choose-stage"];
for (const name of MENU_WEBP) {
  const buf = readFileSync(new URL(`assets/menu/${name}.webp`, root));
  check(`asset menu fornito/migliorato ${name}.webp`,
    buf.subarray(0, 4).toString() === "RIFF" && buf.length > 4000);
  check(`menu-${name} WebP presente per schermate lazy`, buf.length > 4000);
}
for (const id of ["sciascillo","bass","zechs","momo","enigmimmo"]) {
  const buf = readFileSync(new URL(`assets/hero/${id}.webp`, root));
  check(`hero a figura intera ${id}.webp trasparente/leggero`,
    buf.subarray(0, 4).toString() === "RIFF" && buf.length > 30000 && buf.length < 120000);
}
check("hero vero dinamico in selezione SFV secondo cursore",
  menu.includes('"hero-" + c.id') && menu.includes("this.heroImg.setTexture") &&
  menu.includes("SCHEDA") && menu.includes("drawStat"));
check("Boot leggero: niente sprite/atlas/HUD/sheet in preload iniziale",
  boot.includes("queueBootAssets") && !boot.includes("assets/sprites") &&
  !boot.includes("assets/hud") && !boot.includes("assets/sheets"));
for (const label of ["ARCADE", "VERSUS CPU", "2 GIOCATORI", "TRAINING",
  "CPU VS CPU", "OPTIONS",
  "SELEZIONE PERSONAGGIO", "VITA", "POTENZA", "VELOCITA'", "SALTO"])
  check(`menu contiene ${label}`, menu.includes(label));
check("menu principale 6 placche concept in colonna centrale",
  menu.includes("columns: 1") && !menu.includes("columns: 2") &&
  menu.includes("drawCodePlate") && menu.includes("liveAkihabaraBg"));
check("selezione SFV: hero sx, scheda, card volti, passo avversario",
  menu.includes("cornice-hero-clean") && menu.includes('v2img(this, 900, 252, "scheda-clean", 620, 408') &&
  menu.includes('this.scene.start("Select", { step: 1 })'));
check("card selezione primo piano volto faceCrop v2",
  (read("src/data.js").match(/faceCrop:\{x:/g) || []).length === 6 &&
  loader.includes("c.faceCrop") && menu.includes("c.faceCrop"));
check("voce scegli-eroe solo step0", menu.includes('if (this.step === 0) voice("scegli-eroe")'));
check("Versus: timer/watchdog/skip intatti",
  menu.includes("this.time.delayedCall(2600, go)") &&
  menu.includes("setTimeout(go, 3400)") && menu.includes("> 3200"));
check("MatchEnd: occhi vincitore sopra VINCE",
  menu.indexOf('"eyes-" + w.id, "end"') < menu.indexOf("VINCE!"));

// --- Smoke runtime scene menu con stub Phaser ---
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.document = { hidden: false, addEventListener() {} };
Object.defineProperty(globalThis, "navigator", { value: { getGamepads: () => [] } });
class Obj {
  constructor(kind, x = 0, y = 0, key = "", text = "", style = {}) {
    const size = parseInt(style.fontSize) || 16;
    Object.assign(this, { kind, x, y, key, text, handlers: {},
      texture: { key }, width: kind === "text" ? text.length * size * .55 : 600,
      height: kind === "text" ? size : 680, scale: 1, scaleX: 1, scaleY: 1,
      alpha: 1, visible: true });
    if (key.startsWith("stage-")) { this.width = 1493; this.height = 640; }
    if (key.startsWith("menu-")) { this.width = 880; this.height = 360; }
    if (key.startsWith("hero-")) { this.width = 430; this.height = 880; }
    if (key === "logo-brawlers") { this.width = 880; this.height = 434; }
  }
  setOrigin() { return this; } setDepth() { return this; }
  setAlpha(a) { this.alpha = a; return this; }
  setVisible(v) { this.visible = v; return this; }
  setScale(x, y = x) { this.scale = x; this.scaleX = x; this.scaleY = y; return this; }
  setDisplaySize(w, h) { this.displayWidth = w; this.displayHeight = h; return this; }
  setFlipX() { return this; } setTint() { return this; } clearTint() { return this; }
  setAngle(a) { this.angle = a; return this; } setTintFill() { return this; }
  setStrokeStyle() { return this; } setFillStyle() { return this; }
  fillStyle(){return this;} fillPoints(){return this;} strokePoints(){return this;} lineStyle(){return this;} lineBetween(){return this;} fillTriangle(){return this;} clear(){return this;} fillRect(){return this;} strokeRect(){return this;} fillCircle(){return this;} fillGradientStyle(){return this;} setBackgroundColor(){return this;}
  setInteractive() { return this; } setColor() { return this; }
  setText(t) { this.text = t; this.width = t.length * 10; return this; }
  setTexture(k) { this.key = k; this.texture = { key: k }; return this; }
  on(name, f) { this.handlers[name] = f; return this; }
}
class SceneStub {
  constructor(key) {
    this.key = key;
    this.registryData = new Map([["mode", "cpu"], ["difficulty", "normale"],
      ["chosen", [0, 2]], ["stageIdx", 0], ["arcade", null], ["winner", 0]]);
    this.registry = { get: k => this.registryData.get(k),
      set: (k, v) => this.registryData.set(k, v) };
    this.cameras = { main: { setBackgroundColor() {} } };
    this.add = {
      image: (x, y, k) => new Obj("image", x, y, k),
      text: (x, y, t, s) => new Obj("text", x, y, "", t, s),
      rectangle: (x, y) => new Obj("rect", x, y),
      graphics: () => new Obj("graphics"),
    };
    this.tweens = { add: () => ({}), killTweensOf() {} };
    this.time = { delayedCall: () => ({}), addEvent: () => ({}) };
    this.input = { on() {} };
    this.events = { once() {} };
    this.textures = { exists: () => true,
      get: k => ({ key: k, has: () => true,
        add() {}, getSourceImage: () => ({ width: 880, height: 434 }) }) };
    this.scale = { toggleFullscreen() { this.full = true; } };
    this.scene = { start: (k, data) => { this.started = k; this.startedData = data; }, restart: () => { this.restarted = true; } };
  }
}
globalThis.Phaser = { Scene: SceneStub, Geom: { Rectangle: class { static Contains(){} } } };
const scenes = await import("../src/scenes/MenuScenes.js");

check("TITLE_MODES: 6 voci concept in colonna centrale",
  scenes.TITLE_MODES.map(m => m.label).join("|") ===
  "ARCADE|VERSUS CPU|2 GIOCATORI|CPU VS CPU|TRAINING|OPTIONS");
check("TITLE_MODES: nessuna voce bloccata/inventata",
  scenes.TITLE_MODES.every(m => !m.locked));
check("VERSUS_MODES: cpu/2p/cpucpu reali",
  scenes.VERSUS_MODES.map(m => m.mode).join() === "cpu,2p,cpucpu");

const title = new scenes.TitleScene(); title.create();
check("Title crea menu centrale 6 placche + descrizione", title.menu.rows.length === 6 &&
  title.descText.text.includes("mirror") && title.menu.rows.every((r, i) => r.cy === 232 + i * 56) &&
  title.menu.rows.map(r => r.label?.text).join("|") ===
  "ARCADE|VERSUS CPU|2 GIOCATORI|CPU VS CPU|TRAINING|OPTIONS");
check("Title placche a codice, selezionata rossa con fulmini",
  menu.includes("drawCodePlate") && menu.includes("0xc40f27") &&
  menu.includes("bolts: true") && menu.includes("liveAkihabaraBg(this)"));
check("Title descrizione e istruzioni complete non tagliate",
  menu.includes("codePlate(this, W/2, 604, 760, 42") &&
  menu.includes("wordWrap: { width: 700 }") &&
  menu.includes("Frecce scegli"));
title.menu.setCursor(2); title.menu.confirm();
check("2 GIOCATORI diretto -> Select", title.started === "Select" &&
  title.registry.get("mode") === "2p");
const title2 = new scenes.TitleScene(); title2.create();
title2.menu.setCursor(5); title2.menu.confirm();
check("OPTIONS apre pannello e menu resta riusabile",
  title2.optionsOpen && !title2.menu.confirmed);
title2.optCursor = 1; title2.confirmOption(); title2.closeOptions();
check("OPTIONS chiudibile (audio/difficoltà/schermo intero presenti)",
  !title2.optionsOpen && title2.optRows.length === 4);
check("OPTIONS non avvia scene", !title2.started);

const sel = new scenes.SelectScene(); sel.init({ step: 0 }); sel.create();
check("Select step0: 6 card, tutte sbloccate",
  sel.cards.length === 6 && sel.cards.map(c => c.locked).join() === "false,false,false,false,false,false");
sel.cursor = 3; sel.refresh(); sel.confirm();
check("Momo confermabile in selezione -> passo avversario",
  sel.started === "Select" && sel.startedData.step === 1 &&
  sel.registry.get("chosen")[0] === 3);
const selE = new scenes.SelectScene(); selE.init({ step: 0 }); selE.create();
selE.cursor = 4; selE.refresh(); selE.confirm();
check("Enigmimmo confermabile in selezione",
  selE.started === "Select" && selE.registry.get("chosen")[0] === 4);
const selM = new scenes.SelectScene(); selM.init({ step: 1 });
selM.registry.set("mode", "cpucpu"); selM.registry.set("chosen", [3, 4]);
selM.create(); selM.cursor = 4; selM.refresh(); selM.confirm();
check("CPU vs CPU Momo vs Enigmimmo -> StageSelect",
  selM.started === "StageSelect" && selM.registry.get("chosen").join() === "3,4");
const sel2 = new scenes.SelectScene(); sel2.init({ step: 1 });
sel2.registry.set("chosen", [1, 2]); sel2.create(); sel2.confirm();
check("Select step1 conferma -> StageSelect", sel2.started === "StageSelect");
// Training: niente StageSelect, Training Room automatica -> Versus.
const selT = new scenes.SelectScene(); selT.init({ step: 1 });
selT.registry.set("mode", "training"); selT.registry.set("chosen", [0, 1]);
selT.registry.set("stageIdx", 1); selT.create(); selT.confirm();
check("Select Training step1 -> Versus diretto, stage Training Room forzato",
  selT.started === "Versus" && selT.registry.get("stageIdx") === 3);

const stage = new scenes.StageSelectScene(); stage.create();
check("StageSelect: 4 card grandi in fila, tutti gli stage reali sbloccati",
  stage.cards.length === 4 &&
  stage.cards.map(c => c.stageIdx).join() === "0,1,2,3" &&
  stage.cards.every(c => !c.locked) &&
  stage.cards.map(c => c.x).join() === "178,486,794,1102" &&
  stage.cards.every(c => c.y === scenes.STAGE_SELECT_LAYOUT.centerY) &&
  scenes.STAGE_SELECT_LAYOUT.columns === 4 &&
  scenes.STAGE_SELECT_LAYOUT.cardW === 292);
check("StageSelect default selezione valida (primo stage reale)",
  stage.cursorPos === 0 && stage.cursor === 0);
check("navigazione StageSelect con wrap ai bordi",
  scenes.moveStageCursor(0, -1, 4) === 3 && scenes.moveStageCursor(3, 1, 4) === 0 &&
  scenes.moveStageCursor(1, 1, 4) === 2 && scenes.moveStageCursor(2, -1, 4) === 1);
stage.cursorPos = 2; stage.cursor = 2; stage.refresh(); stage.confirm();
check("Odaiba - Diver City confermabile -> Versus",
  stage.started === "Versus" && stage.confirmed &&
  stage.registry.get("stageIdx") === 2);
const stageT = new scenes.StageSelectScene(); stageT.create();
stageT.cursorPos = 3; stageT.cursor = 3; stageT.refresh(); stageT.confirm();
check("Training Room selezionabile in StageSelect -> Versus", stageT.started === "Versus" &&
  stageT.confirmed && stageT.registry.get("stageIdx") === 3);
const stage2 = new scenes.StageSelectScene(); stage2.create();
stage2.cursorPos = 1; stage2.cursor = 1; stage2.refresh(); stage2.confirm();
check("Sensōji confermabile -> Versus", stage2.started === "Versus" &&
  stage2.confirmed && stage2.registry.get("stageIdx") === 1);
const stage3 = new scenes.StageSelectScene(); stage3.create();
stage3.cursorPos = 0; stage3.cursor = 0; stage3.refresh(); stage3.confirm();
check("Akihabara confermabile -> Versus", stage3.started === "Versus" &&
  stage3.confirmed && stage3.registry.get("stageIdx") === 0);

const versus = new scenes.VersusScene(); versus.create();
check("Versus crea con watchdog armato su stage reale", !!versus.versusWatchdog && !versus.noStage);
versus.goFight();
check("Versus -> Fight su stage reale", versus.started === "Fight" && !versus.noStage);
const end = new scenes.MatchEndScene(); end.create();
check("MatchEnd crea menu placche", end.menu.rows.length >= 3);

console.log(`\n${n} TEST MENU SUPERATI`);
