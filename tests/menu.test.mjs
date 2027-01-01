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
check("leggibilità: stage desc 19px/sub 18px/istruzioni grandi e contrastate",
  menu.includes('fontSize: "18px", color: "#7ee7ff"') &&
  menu.includes('fontSize: "19px", color: "#ffffff"') &&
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
check("selezione v2.3.7: griglia hero/scheda/card, cornici pulite a codice",
  menu.includes("codePanel(this,236,353,400,534") && menu.includes("codePanel(this,850,222,788,272") &&
  !menu.slice(menu.indexOf("export class SelectScene"), menu.indexOf("export class StageSelectScene")).includes("cornice-hero-clean") &&
  menu.includes('this.scene.start("Select", { step: 1 })'));
check("card selezione miniature nuove thumb con banda nome separata",
  menu.includes('"thumb-" + c.id') && menu.includes("setDisplaySize(116, 136)") &&
  menu.includes("fillRect(card.x - 58, card.y + 44, 116, 48)") &&
  menu.includes("y - 92"));
check("card selezione primo piano volto faceCrop v2 fallback",
  (read("src/data.js").match(/faceCrop:\{x:/g) || []).length === 6 &&
  loader.includes("c.faceCrop") && menu.includes("c.faceCrop"));
check("voce scegli-eroe solo step0", menu.includes('if (this.step === 0) voice("scegli-eroe")'));
check("Versus: timer/watchdog/skip con gate asset+minimo 2,6s",
  menu.includes("this.time.delayedCall(2600, go)") &&
  menu.includes("armWatchdog(3400)") && menu.includes("> 3200") &&
  menu.includes("this.versusMinMs = 2600") &&
  menu.includes("queueFightAssets(this, this.registry.get(\"chosen\")") &&
  menu.includes("this.load.start()") &&
  menu.includes("this.load.once(\"complete\"") &&
  !menu.includes("queueVersusAssets(this"));
// --- Bugfix v2.3: scheda/OPTIONS/tag/layout/bg/aba-menu ---
check("scheda v2.3.7: font Francesco, valori dentro pannello, barre larghe",
  menu.includes("const STAT_Y = [152, 194, 236, 278]") &&
  menu.includes("x: 680, y, w: 460") &&
  menu.includes("this.add.text(1208,y") &&
  menu.includes("fontFamily:FONT") );
check("speciale/super integrati nella scheda v2.3.7",
  menu.includes("sp.lineBetween(484,306,1216,306)") &&
  menu.includes("`SPECIALE: ${c.special}\\nSUPER: ${c.super}`") &&
  !menu.includes("640, 452"));
check("descrizione Select comoda e hint unico italiano v2.3.7",
  menu.includes("codePlate(this, 850, 590, 788, 52") &&
  menu.includes("this.infoText = this.add.text(850, 590") &&
  menu.includes("FRECCE: SCEGLI") &&
  !menu.slice(menu.indexOf("export class SelectScene"), menu.indexOf("export class StageSelectScene")).includes("hint-frecce"));
check("OPTIONS highlight reale + baseScale + righe non sovrapposte",
  menu.includes("r.rowPlate?.setSelected(on)") &&
  menu.includes('"v2-placca-selezionata-clean"') &&
  menu.includes("text.baseScale = base") &&
  menu.includes("r.text.setScale(baseScale * (on ? 1.05 : 1))") &&
  menu.includes("plateText(this, W/2, y, 452, 44") &&
  menu.includes("padY: 6"));
check("OPTIONS nasconde desc/footer e li ripristina",
  (menu.match(/this\.descPlate, this\.descText, \.\.\.\(this\.footerParts \|\| \[\]\)/g) || []).length === 2);
check("tag CPU1/CPU2 coerenti hero/card/VS, tag card dentro griglia",
  menu.includes("export function sideTagLabel(mode, step)") &&
  menu.includes('if (mode === "cpucpu") return step === 0 ? "CPU1" : "CPU2"') &&
  menu.includes("drawSideTag(this, 104, 112") &&
  menu.includes("sideTagLabel(this.registry.get(\"mode\"), side)") &&
  menu.includes("const tag = this.add.text(x - 34, y - 92"));
check("nome card due righe, desc menu 24px, footer 20px",
  menu.includes('const cardName = c.name.replace(" ", "\\n")') &&
  menu.includes('fontSize: "24px", fontStyle: "bold", color: "#ffffff", align: "center"') &&
  (menu.match(/fontSize: "20px", color: "#ffd21f"/g) || []).length >= 1);
check("StageSelect placca VS sotto titolo, desc 19px",
  menu.includes('v2img(this, W/2, 48, "titolo-stage", 520, 96, 46)') &&
  menu.includes("plateText(this, W/2, 122, 520, 38"));
check("VS citazioni sopra pannello, hint non tagliato, stage non duplicato",
  menu.includes("this.add.text(x, 586, `“${c.quote}”`") &&
  menu.includes("codePanel(this,W/2,648,430,64") &&
  menu.includes('this.add.text(W/2, 700, "○/Invio o tocco per saltare"') &&
  !menu.includes("W/2+42,642,st.name"));
check("bg opaco + rimozione video DOM in Select/Stage/Versus/MatchEnd",
  (menu.match(/opaqueSceneBg\(this\);/g) || []).length >= 4 &&
  menu.includes('document.querySelectorAll(".stage-video, .v2-menu-video")') &&
  menu.includes('setBackgroundColor("#05050c")'));
check("video menu sync fullscreenchange + scale resize, cleanup shutdown",
  menu.includes('document.addEventListener("fullscreenchange",syncSoon)') &&
  menu.includes('scene.scale?.on?.("resize",syncSoon)') &&
  menu.includes('document.removeEventListener("fullscreenchange",syncSoon)'));
check("Versus input ignorato primi 150ms, skip solo a gate aperto",
  menu.includes("this.inputIgnoreUntil = this.versusStartedAt + 150") &&
  menu.includes("if (this.versusGateOpen?.()) this.goFight()"));
check("evento aba-menu ascoltato e rimosso a shutdown",
  menu.includes('window.addEventListener("aba-menu", fn)') &&
  menu.includes('window.removeEventListener?.("aba-menu", fn)') &&
  (menu.match(/bindMenuEvent\(this,/g) || []).length >= 4);
check("MatchEnd: occhi vincitore sopra VINCE",
  menu.indexOf('"eyes-" + w.id, "end"') < menu.indexOf("matchEndTitle(mode0"));

// --- Smoke runtime scene menu con stub Phaser ---
const windowHandlers = {};
globalThis.window = {
  addEventListener: (n, f) => { (windowHandlers[n] ||= []).push(f); },
  removeEventListener: (n, f) => {
    windowHandlers[n] = (windowHandlers[n] || []).filter(h => h !== f);
  },
};
const dispatchWindow = n => (windowHandlers[n] || []).slice().forEach(f => f());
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
    this.inputHandlers = {}; this.input = { on: (n, f) => { this.inputHandlers[n] = f; } };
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
const title3 = new scenes.TitleScene(); title3.create();
title3.openOptions();
check("OPTIONS aperto nasconde descrizione e footer",
  title3.optionsOpen && title3.descText.visible === false &&
  title3.descPlate.visible === false &&
  title3.footerParts.every(p => p.visible === false));
check("OPTIONS riga attiva scala baseScale*1.05, altre baseScale",
  Math.abs(title3.optRows[0].text.scaleX -
    title3.optRows[0].text.baseScale * 1.05) < 1e-9 &&
  Math.abs(title3.optRows[1].text.scaleX -
    title3.optRows[1].text.baseScale) < 1e-9 &&
  title3.optRows.every(r => typeof r.text.baseScale === "number"));
title3.optCursor = 2; title3.refreshOptions();
check("OPTIONS highlight si sposta con il cursore (glow+scala)",
  title3.optRows[2].glow.visible === true &&
  title3.optRows[0].glow.visible === false &&
  Math.abs(title3.optRows[2].text.scaleX -
    title3.optRows[2].text.baseScale * 1.05) < 1e-9);
dispatchWindow("aba-menu");
check("aba-menu al Title chiude OPTIONS senza cambiare difficoltà",
  !title3.optionsOpen && title3.descText.visible === true &&
  title3.footerParts.every(p => p.visible === true) &&
  title3.registry.get("difficulty") === "normale" && !title3.started);
check("sideTagLabel CPU VS CPU / 2P / CPU coerenti",
  scenes.sideTagLabel("cpucpu", 0) === "CPU1" &&
  scenes.sideTagLabel("cpucpu", 1) === "CPU2" &&
  scenes.sideTagLabel("2p", 1) === "P2" &&
  scenes.sideTagLabel("cpu", 1) === "CPU" &&
  scenes.sideTagLabel("cpu", 0) === "P1");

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
const selCpu = new scenes.SelectScene(); selCpu.init({ step: 1 });
selCpu.registry.set("mode", "cpucpu"); selCpu.registry.set("chosen", [0, 3]);
selCpu.create(); selCpu.cursor = 3; selCpu.refresh();
check("Select CPU VS CPU: tag hero CPU2, card CPU2/CPU1, nome Momo due righe",
  selCpu.heroTag.some(p => p.text === "CPU2") &&
  selCpu.cards[3].tag.text === "CPU2" &&
  selCpu.cards[0].tag.text === "CPU1" &&
  selCpu.cards[3].parts.some(p => p.text === "Momo\nGunplagirl"));
check("Select scheda v2.3.7: barre/valori/speciale nella griglia",
  selCpu.statBars.map(b => b.y).join() === "152,194,236,278" &&
  selCpu.statBars.every(b => b.x === 680 && b.w === 460) &&
  selCpu.statValues.every(l => l.x === 1208) &&
  selCpu.specialText.y === 332 &&
  selCpu.specialText.text === "SPECIALE: Renault FT\nSUPER: Sbarramento totale" &&
  selCpu.infoText.y === 590);
const selMenu = new scenes.SelectScene(); selMenu.init({ step: 0 });
selMenu.registry.set("difficulty", "difficile"); selMenu.create();
dispatchWindow("aba-menu");
check("aba-menu in Select -> Title, difficoltà invariata",
  selMenu.started === "Title" &&
  selMenu.registry.get("difficulty") === "difficile");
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
check("Versus gate chiuso (minimo 2,6s non trascorso): niente Fight",
  !versus.started && !versus.versusGateOpen());
versus.fightAssetsReady = false;
versus.versusStartedAt = Date.now() - 5000;
versus.goFight();
check("Versus gate chiuso (asset Fight non pronti): niente Fight",
  !versus.started && !versus.versusGateOpen());
versus.fightAssetsReady = true;
versus.goFight();
check("Versus gate aperto -> Fight su stage reale",
  versus.started === "Fight" && !versus.noStage);
const versusMenu = new scenes.VersusScene();
versusMenu.registry.set("mode", "cpucpu"); versusMenu.create();
check("Versus CPU VS CPU: stato caricamento nel pannello, input ignorato 150ms",
  !!versusMenu.versusStatus &&
  versusMenu.inputIgnoreUntil - versusMenu.versusStartedAt === 150);
dispatchWindow("aba-menu");
check("aba-menu in Versus -> Title, watchdog cancellato",
  versusMenu.started === "Title" && !versusMenu.versusWatchdog);
const end = new scenes.MatchEndScene(); end.create();
check("MatchEnd crea menu placche", end.menu.rows.length >= 3);

// Playtest: avversario ignorato = pointerover card nuove sotto mouse
// fermo al cambio step. Hover valido solo dopo pointermove reale.
const selOpp = new scenes.SelectScene(); selOpp.init({ step: 1 });
selOpp.registry.set("mode", "cpu"); selOpp.registry.set("chosen", [3, 3]);
selOpp.create(); selOpp.cursor = 4; selOpp.refresh();
selOpp.cards[3].bg.handlers.pointerover();
check("hover mouse fermo non ruba cursore avversario (niente mirror forzato)",
  selOpp.cursor === 4);
selOpp.confirm();
check("VERSUS CPU Momo vs Enigmimmo scelto con frecce+Invio",
  selOpp.registry.get("chosen").join() === "3,4" && selOpp.started === "StageSelect");
const selOpp2 = new scenes.SelectScene(); selOpp2.init({ step: 1 });
selOpp2.registry.set("mode", "cpucpu"); selOpp2.registry.set("chosen", [1, 1]);
selOpp2.create(); selOpp2.cursor = 5; selOpp2.refresh();
selOpp2.cards[1].bg.handlers.pointerover(); selOpp2.confirm();
check("CPU VS CPU Bass vs Ciel, hover fermo ignorato",
  selOpp2.registry.get("chosen").join() === "1,5");
const selHover = new scenes.SelectScene(); selHover.init({ step: 1 });
selHover.registry.set("chosen", [3, 3]); selHover.create();
selHover.inputHandlers.pointermove(); selHover.cards[4].bg.handlers.pointerover();
check("hover dopo movimento reale sposta cursore", selHover.cursor === 4);
check("Select conferma anche con F", menu.includes('wasPressed("KeyF")'));
// MatchEnd: lato vincente, non personaggio
check("matchEndTitle YOU WIN/YOU LOSE/CPU/P2",
  scenes.matchEndTitle("cpu", 0, "Momo Gunplagirl") === "YOU WIN — MOMO GUNPLAGIRL VINCE!" &&
  scenes.matchEndTitle("cpu", 1, "Momo Gunplagirl") === "YOU LOSE — MOMO GUNPLAGIRL VINCE!" &&
  scenes.matchEndTitle("cpucpu", 1, "Bass") === "CPU2 — BASS VINCE!" &&
  scenes.matchEndTitle("2p", 0, "Bass") === "P1 — BASS VINCE!");
const endLose = new scenes.MatchEndScene();
endLose.registry.set("mode", "cpu"); endLose.registry.set("chosen", [3, 3]);
endLose.registry.set("winner", 1); endLose.create();
check("MatchEnd mirror perso 0-2: YOU LOSE, hero fit intero",
  endLose.resultTitle.text.startsWith("YOU LOSE") &&
  endLose.resultHero.displayHeight <= 300 && endLose.resultHero.displayWidth <= 340);
const endCpu = new scenes.MatchEndScene();
endCpu.registry.set("mode", "cpucpu"); endCpu.registry.set("chosen", [1, 5]);
endCpu.registry.set("winner", 1); endCpu.create();
check("MatchEnd cpucpu: CPU2 VINCE", endCpu.resultTitle.text === "CPU2 — CIEL VINCE!");
check("audio: evento aba-audio sincronizza pulsante HTML",
  read("src/audio.js").includes('CustomEvent("aba-audio"') &&
  index.includes('addEventListener("aba-audio"') &&
  !index.includes('textContent.includes("ON")'));
const fight = read("src/scenes/FightScene.js");
check("MAX super spento se non pieno, training 1 colpo, floater clamp, tint mirror Momo",
  fight.includes('setColor(full?"#ffd21f":"#5a6274")') && fight.includes("setAlpha(full?1:.35)") &&
  fight.includes('===1?"colpo":"colpi"') &&
  fight.includes("y = clamp(y, 96, H - 90)") &&
  fight.includes('mirror && f.c.id === "momo" ? 0x9fd8ff'));
check("testi menu con padding anti-taglio ultima lettera",
  (menu.match(/padding: \{ x: 1[04], y: 4 \}/g) || []).length >= 40);
check("sfondi Start/Menu a rotazione: 3 stage, mai Training Room",
  scenes.MENU_BG_STAGES.map(st=>st.id).join() === "akihabara,sensoji,odaiba" &&
  !scenes.MENU_BG_STAGE_IDS.includes("training-room") &&
  menu.includes("MENU_BG_ROTATE_MS = 9000") &&
  menu.includes('vid.style.transition="opacity 1.2s ease"'));
check("partenza sfondo casuale tra i 3 stage",
  scenes.menuBgStartIndex(()=>0) === 0 &&
  scenes.menuBgStartIndex(()=>0.5) === 1 &&
  scenes.menuBgStartIndex(()=>0.99) === 2 &&
  [0,1,2].every(i => scenes.nextMenuBgIndex(i, ()=>0.99) !== i));
check("cleanup rotazione sfondo su shutdown",
  menu.includes("clearInterval(timer)") &&
  menu.includes('scene.events.once("shutdown"') &&
  menu.includes("vid.pause?.(); vid.remove()") &&
  loader.includes('["akihabara", "sensoji", "odaiba"]'));
console.log(`\n${n} TEST MENU SUPERATI`);
