// Caricamento a gruppi (v2): niente preload monolitico da ~30 MB.
//
// Prima Boot precaricava TUTTO: sheet+mirror di 5 personaggi (6,9 MB),
// atlas legacy (2,4 MB), annunci vecchi (4,7 MB), extra di stage
// bloccati (Odaiba da sola 3,7 MB), HUD, menu, ritratti, occhi e
// speciali di tutti. Al primo accesso il canvas restava vuoto circa un
// minuto. Ora ogni schermata carica solo ciò che le serve:
//   Boot        menu principale + ritratti sciascillo/Bass
//   Select      titolo, pulsanti, ritratti e hero di tutti e 5
//   StageSelect card dei 4 stage reali (poster; video solo in Fight)
//   Versus      ann-vs + asset del match scelto (sheet/HUD/speciali)
//   Fight       solo eventuali residui (dedup: di solito zero)
//   MatchEnd    occhi del vincitore + grafiche risultato
// Sheet mirror solo per il mirror match, legacy solo se una sheet
// manca davvero (loaderror).
import { W, H, CHARS, STAGES, resolveCharIdx, resolveStageIdx, visibleStageIndexes } from "./data.js?v=2.3.6";

// Fix cache v2: sheet/ritratti/hero/occhi/speciali caricati con
// query di versione. Senza, il browser riusava la sheet vecchia in cache
// tagliata con le coordinate JSON nuove (Bass rotto dopo v1.3.7).
// Da aggiornare a ogni bump insieme agli import ?v=.
export const ASSET_V = "?v=2.3.6";
const versioned = url => url + ASSET_V;

export const LOAD_WATCHDOG_MS = 8000;
export const BOOT_DEADLINE_MS = 7000;
export const SCENE_LOAD_DEADLINE_MS = 15000;

export const hasTex = (scene, key) =>
  !!scene.textures?.exists?.(key) && scene.textures.get(key).key !== "__MISSING";

/* ---------- Overlay DOM: visibile da subito, prima ancora di Phaser ---------- */
function loadingEls() {
  if (typeof document === "undefined" || !document.getElementById) return null;
  const root = document.getElementById("aba-loading");
  if (!root) return null;
  return {
    root,
    bar: document.getElementById("aba-loading-bar"),
    pct: document.getElementById("aba-loading-pct"),
    status: document.getElementById("aba-loading-status"),
    retry: document.getElementById("aba-loading-retry"),
  };
}

export function showLoading(label = "Caricamento…", pct = 0) {
  const els = loadingEls();
  if (!els) return;
  els.root.style.display = "flex";
  els.root.dataset.done = "";
  if (els.retry) els.retry.style.display = "none";
  updateLoading(pct, label);
}

export function updateLoading(pct, label) {
  const els = loadingEls();
  if (!els) return;
  const v = Math.max(0, Math.min(1, pct || 0));
  if (v > 0) {
    // Progresso reale arrivato: via l'animazione indeterminata,
    // da qui in poi barra/percentuale vere come prima.
    if (els.bar) {
      els.bar.classList?.remove("aba-indeterminate");
      els.bar.style.width = Math.round(v * 100) + "%";
    }
    if (els.pct) els.pct.textContent = Math.round(v * 100) + "%";
  } else {
    // Nessun progresso reale ancora (Phaser/font in avvio o preload
    // appena partito): barra animata indeterminata via CSS invece
    // di uno 0% fermo che sembra bloccato.
    if (els.bar) {
      els.bar.classList?.add("aba-indeterminate");
      els.bar.style.width = "";
    }
    if (els.pct) els.pct.textContent = "…";
  }
  if (label && els.status) els.status.textContent = label;
}

export function hideLoading() {
  const els = loadingEls();
  if (!els) return;
  updateLoading(1);
  els.root.dataset.done = "1";
  els.root.style.display = "none";
}

function loadingSlow() {
  const els = loadingEls();
  if (!els || els.root.dataset.done === "1") return;
  if (els.status) els.status.textContent =
    "Caricamento lento: continuo con gli asset disponibili, oppure ricarica la pagina.";
  if (els.retry) els.retry.style.display = "inline-block";
}

/* ---------- Coda file con dedup ---------- */
function queuedKeys(scene) {
  const keys = new Set();
  for (const list of [scene.load?.list, scene.load?.inflight]) {
    if (!list) continue;
    try { for (const f of list) if (f?.key) keys.add(f.key); } catch (e) { /* stub */ }
  }
  return keys;
}

export function queueImage(scene, key, url) {
  if (hasTex(scene, key) || queuedKeys(scene).has(key)) return 0;
  scene.load.image(key, url);
  return 1;
}

export function queueJson(scene, key, url) {
  if (scene.cache?.json?.get?.(key) != null || queuedKeys(scene).has(key)) return 0;
  scene.load.json(key, url);
  return 1;
}

// UI v2: elementi isolati uno a uno dalle sheet di Francesco
// (tools/extract_v2_ui.py), verificati su contact sheet scacchiera.
export const V2 = {
  boot: ["btn-arcade","btn-versus","btn-2giocatori","btn-cpucpu","btn-training",
    "btn-options","press-start","placca-menu-clean","placca-selezionata-clean","bottoncino",
    "badge","freccia-dx","freccia-sx","titolo-controlli","difficolta","slider"],
  select: ["titolo-selezione","cornice-hero-clean","placca-nome","scheda-clean","card-normale-clean",
    "card-p1-clean","card-p2-clean","card-locked-clean","card-ready-clean","hint-frecce","hint-invio",
    "hint-esc","striscia-stage","striscia-modalita","btn-back","btn-select","tag-p1","tag-p2"],
  stage: ["titolo-stage","cornice-stage","placca-menu-clean","placca-selezionata-clean","btn-back","btn-select","frecce-rosse"],
  versus: ["vs","tag-p1","tag-p2","cornice-hero-clean","placca-menu-clean","placca-selezionata-clean"],
  fight: ["health-p1-v23","health-p2-v23","volto-p1-clean","volto-p2-clean","timer","stun-clean",
    "guard-clean","super-clean","combo-hits-v23","danger","stella","round1","round2",
    "round3","final-round","fight","ko","double-ko","perfect","time-over","you-win","climax-burst"],
  end: ["you-win","placca-nome","placca-menu-clean","placca-selezionata-clean","medaglia","stella"],
};
export function queueV2(scene, group) {
  let n = 0;
  for (const name of V2[group] || [])
    n += queueImage(scene, "v2-" + name, versioned(`assets/v2/${name}.png`));
  return n;
}
const queueHero = (scene, idx) => {
  // Hero di tutti i personaggi (roster completo sbloccato).
  const c = CHARS[idx] || CHARS[0];
  return queueImage(scene, "hero-" + c.id, versioned(`assets/hero/${c.id}.webp`));
};

/* ---------- Gruppi asset per schermata ---------- */
// Menu principale essenziale v2: logo vero + poster Akihabara per lo
// sfondo live. Nessun personaggio, nessuna placca immagine.
export const BOOT_MENU = [];

export function queueBootAssets(scene) {
  let n = queueImage(scene, "logo-brawlers", "assets/menu/logo-brawlers.webp") + queueV2(scene, "boot");
  // Poster dei 3 stage a rotazione sfondo Start/Menu (mai Training).
  for (const id of ["akihabara", "sensoji", "odaiba"]) {
    const st = STAGES.find(s => s.id === id);
    if (st?.file) n += queueImage(scene, "stage-" + id, st.file);
  }
  return n;
}

export function queueSelectAssets(scene) {
  let n = queueImage(scene, "stage-akihabara", "assets/stages/akihabara-new-poster.jpg") + queueV2(scene, "select");
  for (const c of CHARS) n += queueImage(scene, "portrait-" + c.id, versioned(c.portrait));
  // Miniature nuove di Francesco (356x444, sfondo scuro): card selezione.
  for (const c of CHARS) n += queueImage(scene, "thumb-" + c.id, versioned(`assets/thumbs/${c.id}.png`));
  for (let i = 0; i < CHARS.length; i++) n += queueHero(scene, i);
  return n;
}

export function queueStageSelectAssets(scene) {
  let n = queueV2(scene, "stage");
  for (const i of visibleStageIndexes()) {
    const st = STAGES[i];
    if (st.file) n += queueImage(scene, "stage-" + st.id, st.file);
  }
  return n;
}

export const FIGHT_HUD = ["health-p1", "health-p2", "timer-frame", "medal", "star",
  "fight", "ko", "double-ko", "perfect", "round1", "round2", "round3",
  "final-round", "super-bar", "super-max", "combo3", "combo10", "counter",
  "stun-bar", "guard-bar"];

const SPECIALS = {
  sciascillo: ["cart-0", "cart-1", "cart-2", "cart-3", "cart-4", "cart-5"],
  bass: ["emil"], zechs: ["zaku", "colonia-0", "colonia-1", "colonia-2", "colonia-3"], momo: ["renault-ft"], enigmimmo: ["lettera"], ciel: ["nobu-0", "nobu-1", "nobu-2", "nobu-3", "nobu-4", "nobu-5"],
};

export function queueSheet(scene, charIdx, mirror = false) {
  const c = CHARS[resolveCharIdx(charIdx)];
  const suffix = mirror ? "-mirror" : "";
  return queueImage(scene, "sheet-" + c.id + suffix, versioned(`assets/sheets/${c.id}${suffix}.webp`)) +
    queueJson(scene, "sheet-" + c.id + suffix + "-atlas", versioned(`assets/sheets/${c.id}${suffix}.json`));
}

export function queueFightAssets(scene, chosen, stageIdx) {
  const picks = (chosen || [0, 1]).map(resolveCharIdx);
  const resolvedStage = resolveStageIdx(stageIdx);
  const st = resolvedStage >= 0 ? STAGES[resolvedStage] : null;
  let n = 0;
  // Sheet dei soli lottatori scelti; mirror solo nel mirror match.
  n += queueSheet(scene, picks[0], false);
  n += queueSheet(scene, picks[1], picks[0] === picks[1]);
  n += queueV2(scene, "fight"); // HUD v2 dalle sheet di Francesco
  for (const ci of new Set(picks)) {
    n += queueImage(scene, "portrait-" + CHARS[ci].id, versioned(CHARS[ci].portrait));
    for (const id of SPECIALS[CHARS[ci].id] || [])
      n += queueImage(scene, "spec-" + id, versioned(`assets/specials/${id}.png`));
  }
  if (st?.file) n += queueImage(scene, "stage-" + st.id, st.file);
  if (st?.fg) n += queueImage(scene, "stage-fg-" + st.id, versioned(st.fg));
  for (const fx of ["hit-spark","parry-flash","shockwave","slash","dust-puff"])
    n += queueImage(scene, "fx-" + fx, versioned(`assets/fx/${fx}.png`));
  for (const ci of new Set(picks)) n += queueImage(scene, "fx-barrier-" + CHARS[ci].id, versioned(`assets/fx/barrier-${CHARS[ci].id}.png`));
  // Solo poster+video dello stage scelto: niente extra/NPC a codice,
  // gli elementi animati sono gia' nel video-loop.
  return n;
}

export function queueVersusAssets(scene, chosen, stageIdx) {
  const picks = (chosen || [0, 1]).map(resolveCharIdx);
  let n = 0;
  for (const ci of new Set(picks)) {
    n += queueImage(scene, "portrait-" + CHARS[ci].id, versioned(CHARS[ci].portrait));
    n += queueHero(scene, ci);
  }
  const resolvedStage = resolveStageIdx(stageIdx);
  const st = resolvedStage >= 0 ? STAGES[resolvedStage] : null;
  if (st?.file) n += queueImage(scene, "stage-" + st.id, st.file);
  n += queueV2(scene, "versus");
  // Prepara il match durante il Versus: Fight parte senza attese.
  n += queueFightAssets(scene, picks, stageIdx);
  return n;
}

export function queueMatchEndAssets(scene, chosen, winnerSide = 0) {
  const picks = (chosen || [0, 1]).map(resolveCharIdx);
  const winner = CHARS[picks[winnerSide] ?? picks[0]];
  let n = queueImage(scene, "eyes-" + winner.id, versioned(winner.eyes)) + queueV2(scene, "end");
  n += queueHero(scene, picks[winnerSide] ?? picks[0]);
  n += queueImage(scene, "stage-akihabara", "assets/stages/akihabara-new-poster.jpg");
  return n;
}

/**
 * Avvia il caricamento di una scena: overlay DOM con percentuale vera,
 * watchdog anti-blocco e fallback legacy se una sheet fallisce.
 * Da chiamare in preload() passando la funzione che accoda i file.
 */
export function beginSceneLoad(scene, label, queueFn, onProgress, opts = {}) {
  showLoading(label, 0);
  const started = Date.now();
  let queued = 0;
  try { queued = queueFn() || 0; } catch (e) { console.warn("[ABA load] coda asset:", e); }
  console.info(`[ABA load] ${label} file=${queued}`);
  if (!queued) { hideLoading(); return 0; }

  let done = false, lastProgress = 0;
  const deadlineMs = opts.deadlineMs ?? SCENE_LOAD_DEADLINE_MS;
  const cleanup = () => {
    clearTimeout(watchdog); clearTimeout(deadline); clearInterval(ticker);
    scene.load.off?.("progress", progress);
    scene.load.off?.("loaderror", loaderror);
    scene.load.off?.("complete", complete);
  };
  const progress = v => {
    lastProgress = Math.max(lastProgress, v || 0);
    updateLoading(lastProgress, label); onProgress?.(lastProgress);
  };
  const loaderror = file => {
    if (!file?.key) return;
    console.warn(`[ABA load] errore ${file.key} ${file.src || ""} dopo ${Date.now() - started}ms`);
  };
  const complete = () => {
    if (done) return;
    done = true; cleanup();
    console.info(`[ABA load] ${label} completato in ${Date.now() - started}ms`);
    updateLoading(1, label);
    hideLoading();
  };
  const watchdog = setTimeout(() => { if (!done) loadingSlow(); }, LOAD_WATCHDOG_MS);
  // Scadenza dura: il menu (e ogni schermata con onDeadline) parte con
  // fallback immediato invece di restare su canvas blu vuoto.
  const deadline = setTimeout(() => {
    if (done) return;
    done = true; cleanup();
    console.warn(`[ABA load] scadenza ${deadlineMs}ms ${label} progress=${Math.round(lastProgress * 100)}%: fallback immediato`);
    if (opts.onDeadline) {
      try { opts.onDeadline(); } catch (e) { console.warn("[ABA load] fallback:", e); }
    } else loadingSlow();
  }, deadlineMs);
  // Overlay sempre vivo anche se progress non arriva: percentuale nota
  // + secondi trascorsi, mai schermata muta.
  const ticker = setInterval(() => {
    if (done) return;
    const secs = Math.floor((Date.now() - started) / 1000);
    if (secs >= 2) updateLoading(lastProgress, `${label} ${secs}s`);
  }, 1000);
  try {
    scene.load.on("progress", progress);
    scene.load.on("loaderror", loaderror);
    scene.load.on("complete", complete);
  } catch (e) {
    // Loader già fermo/rotto: scadenza/fallback restano armati sopra.
    console.warn("[ABA load] listener loader:", e);
  }
  return queued;
}

/* ---------- Registrazione frame (dopo il load, in create) ---------- */
export function registerSheetFrames(scene, charIdx, mirror = false) {
  const c = CHARS[resolveCharIdx(charIdx)];
  const suffix = mirror ? "-mirror" : "";
  const texKey = "sheet-" + c.id + suffix;
  if (!hasTex(scene, texKey)) return false;
  const tex = scene.textures.get(texKey);
  const atlas = scene.cache.json.get(texKey + "-atlas") || {};
  for (const name in atlas) {
    const [x, y, w, h] = atlas[name];
    if (!tex.has(name)) tex.add(name, 0, x, y, w, h);
  }
  return !!atlas.idle_0;
}


export function registerStageCard(scene, stageIdx) {
  const st = STAGES[stageIdx];
  if (!st || st.hidden || !st.file || !hasTex(scene, "stage-" + st.id)) return;
  const tex = scene.textures.get("stage-" + st.id);
  if (tex.has("card")) return;
  const src = tex.getSourceImage();
  if (!src?.width) return;
  const target = 268 / 152; // proporzione card StageSelect v1.3.11
  let cw = src.width, ch = src.width / target;
  if (ch > src.height) { ch = src.height; cw = src.height * target; }
  // focusX (Sensōji=1) tiene visibile il bambino matsuri a destra.
  tex.add("card", 0, (src.width - cw) * (st.focusX ?? .5),
    (src.height - ch) * (st.focusY ?? .5), cw, ch);
}

export function registerPortraitFrames(scene, charIdx) {
  const c = CHARS[resolveCharIdx(charIdx)];
  if (!hasTex(scene, "portrait-" + c.id)) return;
  const por = scene.textures.get("portrait-" + c.id);
  const s = por.getSourceImage();
  if (!s?.width) return;
  if (!por.has("card")) {
    const cw = Math.min(s.width, s.height * (210 / 300));
    por.add("card", 0, (s.width - cw) / 2, 0, cw, s.height);
  }
  if (!por.has("hud")) {
    const f = c.faceCrop || { x: 190, y: 0, w: 220, h: 240 };
    por.add("hud", 0, f.x, f.y, f.w, f.h);
  }
  if (!por.has("menu-thumb")) {
    // Card selezione v2: primo piano del volto (crop per personaggio
    // in data.js faceCrop), niente mezzo busto.
    const f = c.faceCrop;
    if (f) por.add("menu-thumb", 0, f.x, f.y, f.w, f.h);
    else {
      const ch = Math.min(s.height, s.width / (148 / 132));
      por.add("menu-thumb", 0, 0, Math.min(30, s.height - ch), s.width, ch);
    }
  }
}

export function registerEyesFrame(scene, charIdx) {
  const c = CHARS[resolveCharIdx(charIdx)];
  if (!hasTex(scene, "eyes-" + c.id)) return;
  const eyes = scene.textures.get("eyes-" + c.id);
  if (eyes.has("end")) return;
  const s = eyes.getSourceImage();
  if (!s?.width) return;
  const ch = Math.min(s.height, s.width / (W / 168));
  eyes.add("end", 0, 0, (s.height - ch) / 2, s.width, ch);
}

/** Texture generate dot/shadow: zero download, create una volta. */
export function ensureGeneratedTextures(scene) {
  if (!scene.textures.exists("dot")) {
    const cv = scene.textures.createCanvas("dot", 128, 128);
    const cx = cv.getContext();
    const g = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(.4, "rgba(255,255,255,.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    cx.fillStyle = g; cx.fillRect(0, 0, 128, 128);
    cv.refresh();
  }
  if (!scene.textures.exists("shadow")) {
    const cv = scene.textures.createCanvas("shadow", 192, 32);
    const cx = cv.getContext();
    const g = cx.createRadialGradient(96, 16, 4, 96, 16, 94);
    g.addColorStop(0, "rgba(0,0,0,.96)");
    g.addColorStop(.55, "rgba(0,0,0,.72)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    cx.fillStyle = g;
    cx.save(); cx.translate(96, 16); cx.scale(1, 32 / 192); cx.translate(-96, -16);
    cx.beginPath(); cx.arc(96, 16, 94, 0, Math.PI * 2); cx.fill(); cx.restore();
    cv.refresh();
  }
}

export { W, H };
