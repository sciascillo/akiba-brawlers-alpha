// Caricamento a gruppi v2: Boot leggero, lazy per schermata,
// mirror/bloccati/legacy solo quando servono, overlay con percentuale.
import assert from "node:assert";
import { readFileSync, statSync } from "node:fs";
import { queueBootAssets, queueSelectAssets, queueStageSelectAssets,
  queueVersusAssets, queueFightAssets, queueMatchEndAssets,
  beginSceneLoad, showLoading, updateLoading, hideLoading,
  LOAD_WATCHDOG_MS, BOOT_DEADLINE_MS } from "../src/loader.js";

const root = new URL("../", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
let n = 0;
const check = (name, cond) => { assert.ok(cond, name); console.log("OK  " + name); n++; };

/* Stub scena Phaser: registra la coda file senza scaricare nulla. */
function stubScene(existing = []) {
  const have = new Set(existing);
  const queued = [];
  const handlers = {};
  return {
    queued, handlers,
    textures: { exists: k => have.has(k), get: k => ({ key: have.has(k) ? k : "__MISSING" }) },
    cache: { json: { get: k => have.has(k) ? {} : null } },
    load: {
      list: new Set(), inflight: new Set(),
      image(key, url) { queued.push([key, url]); this.list.add({ key }); },
      json(key, url) { queued.push([key, url]); this.list.add({ key }); },
      on(name, f) { handlers[name] = f; },
      off(name) { delete handlers[name]; },
    },
  };
}
const keys = scene => scene.queued.map(([k]) => k);
const bytes = scene => scene.queued.reduce((sum, [, url]) => {
  try { return sum + statSync(new URL(url, root)).size; } catch { return sum; }
}, 0);

/* Boot: solo menu iniziale, peso crollato rispetto ai ~30 MB v1.1.0. */
{
  const s = stubScene();
  const count = queueBootAssets(s);
  const total = bytes(s);
  check("Boot accoda logo + poster 3 stage rotazione + placche sue", count === s.queued.length && count === 20 && !keys(s).includes("intro") && keys(s).includes("stage-sensoji") && keys(s).includes("stage-odaiba") && !keys(s).includes("stage-training-room"));
  check(`Boot essenziale v2 senza personaggi (misurati ${(total / 1048576).toFixed(2)} MB)`,
    total > 100_000 && total < 2_500_000);
  check("Boot niente sheet/legacy/HUD/annunci/speciali/occhi",
    !keys(s).some(k => /^(sheet-|sprites|atlas|hud-|ann-|spec-|eyes-)/.test(k)));
  check("Boot v2 poster Akihabara live, logo title incluso",
    keys(s).includes("stage-akihabara") && keys(s).includes("logo-brawlers"));
  check("Boot v2 niente personaggi nel menu/start",
    !keys(s).some(k => k.startsWith("hero-") || k.startsWith("portrait-")));
  check("Boot placche sue dalle sheet, niente vecchie menu-",
    keys(s).includes("v2-btn-arcade") && keys(s).includes("v2-placca-selezionata-clean") && !keys(s).includes("menu-flame"));
}

/* Select: ritratti tutti (visibili), sheet di nessuno. */
{
  const s = stubScene();
  queueSelectAssets(s);
  check("Select ritratti tutti inclusi bloccati visibili",
    keys(s).filter(k => k.startsWith("portrait-")).length === 6);
  check("Select niente sheet personaggi bloccati", !keys(s).some(k => k.startsWith("sheet-")));
  check("Select miniature nuove thumb tutti e 6",
    keys(s).filter(k => k.startsWith("thumb-")).length === 6 &&
    s.queued.some(([k, u]) => k === "thumb-sciascillo" && u.startsWith("assets/thumbs/sciascillo.png")));
  check("Select hero tutti e 6 inclusi bloccati scuri",
    keys(s).filter(k => k.startsWith("hero-")).length === 6);
}

/* StageSelect: poster card dei 4 stage reali, niente extra/video. */
{
  const s = stubScene();
  queueStageSelectAssets(s);
  check("StageSelect poster dei 4 stage reali",
    keys(s).filter(k => k.startsWith("stage-")).sort().join() ===
      "stage-akihabara,stage-odaiba,stage-sensoji,stage-training-room" &&
    s.queued.some(([k, u]) => k === "stage-akihabara" && u === "assets/stages/akihabara-new-poster.jpg") &&
    s.queued.some(([k, u]) => k === "stage-sensoji" && u === "assets/stages/sensoji-3d-poster.jpg") &&
    s.queued.some(([k, u]) => k === "stage-odaiba" && u === "assets/stages/odaiba-crowd-poster.jpg") &&
    s.queued.some(([k, u]) => k === "stage-training-room" && u === "assets/stages/training-room-poster.jpg"));
  check("StageSelect niente extra/NPC/video",
    !keys(s).some(k => ["torre", "npc", "kiryu", "majima", "odaiba-sheet", "odaiba-crowd", "maids"].includes(k)) &&
    !s.queued.some(([, u]) => u.endsWith(".mp4")));
}

/* Versus/Fight sciascillo vs Bass su Akihabara. */
{
  // Ritratti/poster/placche già in cache da Boot/Select/StageSelect.
  const s = stubScene(["portrait-sciascillo", "portrait-bass", "stage-akihabara"]);
  queueVersusAssets(s, [0, 1], 0);
  const ks = keys(s);
  check("Versus prepara sheet soli lottatori scelti",
    ks.includes("sheet-sciascillo") && ks.includes("sheet-bass") &&
    !ks.some(k => /sheet-(zechs|momo|enigmimmo)/.test(k)));
  check("niente mirror se personaggi diversi", !ks.some(k => k.includes("-mirror")));
  check("niente legacy se sheet presenti", !ks.some(k => k.startsWith("sprites") || k.startsWith("atlas")));
  check("speciali solo dei scelti (cartucce+Emil, niente Zaku/carro/lettera)",
    ks.includes("spec-cart-0") && ks.includes("spec-emil") &&
    !ks.includes("spec-zaku") && !ks.includes("spec-renault-ft") && !ks.includes("spec-lettera"));
  check("Versus Akihabara, poster già in cache (dedup)",
    !ks.includes("stage-akihabara"));
  check("HUD v2 suo caricato in Versus, niente vecchi hud-/ann-",
    !ks.includes("v2-health-p1-v23") && ks.includes("v2-fight") &&
    !ks.some(k => k.startsWith("hud-") || k.startsWith("ann-")));
  const total = bytes(s);
  check(`Versus+Fight sciascillo/Bass ~8,0 MB con fx+fg parallax (misurati ${(total / 1048576).toFixed(2)} MB)`,
    total > 5_500_000 && total < 8_700_000);
  // Dedup: secondo giro (Fight dopo Versus) zero file.
  const again = queueFightAssets(s, [0, 1], 0);
  check("Fight dopo Versus: dedup, zero attese", again === 0);
}

/* Mirror match: mirror solo lì. */
{
  const s = stubScene();
  queueFightAssets(s, [2, 2], 0);
  check("mirror match carica sheet mirror Zechs",
    keys(s).includes("sheet-zechs") && keys(s).includes("sheet-zechs-mirror") &&
    keys(s).includes("spec-zaku"));
}

/* Momo vs Enigmimmo: sheet + speciali carro/lettera accodati. */
{
  const s = stubScene();
  queueFightAssets(s, [3, 4], 1);
  const ks = keys(s);
  check("Fight Momo/Enigmimmo: sheet, carro e lettera caricati",
    ks.includes("sheet-momo") && ks.includes("sheet-enigmimmo") &&
    ks.includes("spec-renault-ft") && ks.includes("spec-lettera") &&
    ks.includes("portrait-momo") && ks.includes("portrait-enigmimmo"));
  const s2 = stubScene();
  queueFightAssets(s2, [3, 3], 1);
  check("mirror Momo carica sheet mirror",
    keys(s2).includes("sheet-momo") && keys(s2).includes("sheet-momo-mirror"));
  const s3 = stubScene();
  queueMatchEndAssets(s3, [3, 4], 1);
  check("MatchEnd occhi vincitore Enigmimmo",
    keys(s3).filter(k => k.startsWith("eyes-")).join() === "eyes-enigmimmo");
}

/* Akihabara in Fight: poster accodato, niente extra. */
{
  const s = stubScene();
  queueFightAssets(s, [0, 1], 0);
  check("Fight Akihabara: poster accodato, niente extra mancanti",
    keys(s).includes("stage-akihabara") &&
    !keys(s).includes("odaiba-sheet"));
}
/* Odaiba in Fight: poster crowd accodato. */
{
  const s = stubScene();
  queueFightAssets(s, [0, 1], 2);
  check("Fight Odaiba: poster crowd accodato",
    keys(s).includes("stage-odaiba") &&
    s.queued.some(([k, u]) => k === "stage-odaiba" && u === "assets/stages/odaiba-crowd-poster.jpg"));
}

/* Training Room scelta: poster accodato, niente extra. */
{
  const s = stubScene();
  queueFightAssets(s, [0, 1], 3);
  check("Fight Training Room: poster accodato",
    keys(s).includes("stage-training-room") &&
    s.queued.some(([k, u]) => k === "stage-training-room" && u === "assets/stages/training-room-poster.jpg"));
}

/* MatchEnd: occhi solo vincitore. */
{
  const s = stubScene();
  queueMatchEndAssets(s, [0, 1], 1);
  check("MatchEnd occhi solo vincitore (Bass)",
    keys(s).filter(k => k.startsWith("eyes-")).join() === "eyes-bass");
}

/* beginSceneLoad: percentuale, complete, fallback legacy su errore sheet. */
{
  const s = stubScene();
  const seen = [];
  const queued = beginSceneLoad(s, "Test…", () => queueFightAssets(s, [0, 1], 0),
    v => seen.push(v));
  check("beginSceneLoad accoda e aggancia progress/loaderror/complete",
    queued > 0 && !!s.handlers.progress && !!s.handlers.loaderror && !!s.handlers.complete);
  s.handlers.progress(.5);
  check("progress percentuale inoltrata", seen.join() === "0.5");
  const before = keys(s).length;
  s.handlers.loaderror({ key: "sheet-bass", src: "assets/sheets/bass.webp" });
  check("errore sheet non accoda legacy",
    keys(s).length === before && !keys(s).includes("sprites"));
  s.handlers.complete();
  check("complete sgancia i listener", !s.handlers.progress && !s.handlers.complete);
  const empty = stubScene(keys(s));
  check("coda vuota: nessun caricamento, overlay nascosto",
    beginSceneLoad(empty, "Test…", () => queueFightAssets(empty, [0, 1], 0)) === 0);
  // Scadenza dura: fallback immediato, mai attesa infinita/blu vuoto.
  const slow = stubScene(); let fallback = false;
  beginSceneLoad(slow, "Lento…", () => queueBootAssets(slow), null,
    { deadlineMs: 5, onDeadline: () => { fallback = true; } });
  await new Promise(r => setTimeout(r, 25));
  check("scadenza caricamento chiama fallback immediato", fallback &&
    !slow.handlers.complete && BOOT_DEADLINE_MS === 7000);
}

/* Overlay DOM immediato + watchdog + timeout loader. */
{
  const index = read("index.html");
  const main = read("src/main.js");
  const loader = read("src/loader.js");
  check("overlay caricamento in pagina prima di Phaser",
    index.indexOf('id="aba-loading"') < index.indexOf("lib/phaser.min.js") &&
    index.includes('id="aba-loading-bar"') && index.includes('id="aba-loading-pct"') &&
    index.includes('id="aba-loading-retry"'));
  check("overlay sempre vivo: secondi, ricarica 8s, scadenza Boot 7s",
    index.includes("secs >= 8") && index.includes("location.reload()") &&
    LOAD_WATCHDOG_MS === 8000 && loader.includes("onDeadline") &&
    read("src/scenes/BootScene.js").includes('this.leaveBoot("Start")'));
  check("timeout per file e parallelismo moderato",
    main.includes("timeout: 8000") && main.includes("maxParallelDownloads: 6"));
  check("attesa font breve 800ms, niente race da 2,5s",
    main.includes("setTimeout(r, 800)") && !main.includes("2500"));
  check("barra indeterminata animata finché non c'è progresso reale",
    index.includes('id="aba-loading-bar" class="aba-indeterminate"') &&
    index.includes("@keyframes aba-indeterminate") &&
    index.includes("#aba-loading-bar.aba-indeterminate") &&
    loader.includes('classList?.add("aba-indeterminate")') &&
    loader.includes('classList?.remove("aba-indeterminate")'));
  check("pulsante MENU: evento aba-menu unico, niente KeyQ sintetico",
    index.includes('window.dispatchEvent(new CustomEvent("aba-menu"))') &&
    !index.includes('press("KeyQ")'));
  check("pulsanti DOM: blur dopo click, niente riattivazione Invio/Spazio",
    index.includes('querySelectorAll("#bar button, #aba-loading-retry")') &&
    index.includes("e.currentTarget.blur()"));
  check("fullscreen unificato via scale.toggleFullscreen, fallback solo senza gioco",
    main.includes("window.__ABA_GAME__ = game") &&
    index.includes("window.__ABA_GAME__") &&
    index.indexOf("game.scale.toggleFullscreen()") <
      index.indexOf("w.requestFullscreen") &&
    index.includes("} else {"));
  check("voci annunciatore lazy, niente metadata in competizione",
    read("src/audio.js").includes("function voiceEl") &&
    !read("src/audio.js").includes('a.preload = "metadata"; a.volume = .9'));
  check("versione 2.3.7 ovunque",
    JSON.parse(read("package.json")).version === "2.3.7" &&
    index.includes("v2") && !index.includes("v1.2.8") &&
    index.includes("lib/phaser.min.js?v=2.3.7") &&
    index.includes("src/main.js?v=2.3.7"));
  check("nome Alpha e og:image social v2",
    index.includes("<title>Akiba Brawlers Alpha — v2.3.7</title>") && index.includes('id="version">v2.3.7') &&
    index.includes("assets/menu/logo-alpha.png") &&
    index.includes("assets/menu/social-preview-alpha.png") &&
    read("README.md").includes("assets/menu/logo-alpha.png") &&
    read("README.md").includes("assets/menu/social-preview-alpha.png") &&
    !read("src/scenes/BootScene.js").includes("AKIBA BRAWLERS ALPHA") &&
    !read("src/scenes/MenuScenes.js").includes('"ALPHA"'));
}

/* updateLoading: indeterminata a 0, percentuale vera col progresso. */
{
  const classes = new Set(["aba-indeterminate"]);
  const els = {
    "aba-loading": { style: {}, dataset: {} },
    "aba-loading-bar": { style: {}, classList: {
      add: c => classes.add(c), remove: c => classes.delete(c) } },
    "aba-loading-pct": { textContent: "…" },
    "aba-loading-status": { textContent: "" },
    "aba-loading-retry": { style: {} },
  };
  globalThis.document = { getElementById: id => els[id] || null };
  updateLoading(0, "Avvio…");
  check("progresso 0: barra indeterminata, niente 0% fermo",
    classes.has("aba-indeterminate") && els["aba-loading-pct"].textContent === "…");
  updateLoading(.5, "Metà…");
  check("progresso reale: indeterminata via, barra/percentuale vere",
    !classes.has("aba-indeterminate") &&
    els["aba-loading-bar"].style.width === "50%" &&
    els["aba-loading-pct"].textContent === "50%");
  showLoading("Nuova schermata…", 0);
  check("nuovo caricamento: torna indeterminata finché non progredisce",
    classes.has("aba-indeterminate") && els["aba-loading"].style.display === "flex");
  hideLoading();
  check("hideLoading: 100% e overlay nascosto",
    !classes.has("aba-indeterminate") &&
    els["aba-loading-bar"].style.width === "100%" &&
    els["aba-loading"].style.display === "none");
  delete globalThis.document;
}

console.log(`\n${n} TEST CARICAMENTO SUPERATI`);
