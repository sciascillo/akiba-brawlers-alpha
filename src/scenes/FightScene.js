// Scena di combattimento Phaser: rendering stage/NPC/lottatori, HUD, effetti,
// pausa, touch. La logica pura sta in src/game/match.js.
import { W, H, GROUND, CHARS, STAGES, ATK, stageIdxForMode, resolveCharIdx } from "../data.js?v=2.3.6";
import { Match } from "../game/match.js?v=2.3.6";
import { aiInput } from "../game/ai.js?v=2.3.6";
import { P1, P2, humanInput, emptyInput, invertInput, wasPressed, pollPads, clearPressed, touchState } from "../input.js?v=2.3.6";
import { audioInit, pauseBgm, resumeBgm, stopVoices, toggleMute } from "../audio.js?v=2.3.6";
import { pingpongIndex, breath } from "../game/anim.js?v=2.3.6";
import { beginSceneLoad, queueFightAssets, registerSheetFrames,
  registerPortraitFrames,
  ensureGeneratedTextures, hideLoading } from "../loader.js?v=2.3.6";
// Respiro idle per personaggio: [rate, ampiezza scala, bob px]
const BREATH = { sciascillo:[2.0,.020,2.0], bass:[2.6,.016,1.6], zechs:[1.7,.024,2.4],
  momo:[2.9,.018,1.8], enigmimmo:[1.5,.013,1.2], ciel:[2.4,.017,1.7] };

const FONT = "AkibaBrawlers, sans-serif";
const FONT_UI = "AkibaBrawlers, sans-serif";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class FightScene extends Phaser.Scene {
  constructor() { super("Fight"); }

  // Preload SOLO immagini/JSON del match scelto (di solito già caricati
  // in Versus: dedup, zero attese). Il video-sfondo resta fuori dal
  // preload: un "canplay" mai arrivato bloccava il VS (bug v1.0.9), si
  // carica asincrono da create() sopra il poster già visibile.
  preload() {
    beginSceneLoad(this, "Preparazione combattimento…", () =>
      queueFightAssets(this, this.registry.get("chosen"), this.registry.get("stageIdx")));
  }

  create() {
    // Tween mai ereditati in pausa da menu/pausa precedente; via i
    // video DOM del menu rimasti dietro il canvas; fondo camera opaco
    // di default (buildStage lo rende trasparente solo con video stage).
    this.tweens.resumeAll();
    this.leavingFight = false;
    this.paused = false;
    try { document.querySelectorAll(".v2-menu-video").forEach(el => el.remove()); } catch (e) {}
    this.cameras.main.setBackgroundColor(0x0d0d14);
    if (!this.onAbaMenu) {
      this.onAbaMenu = () => this.goTitleFromFight();
      window.addEventListener("aba-menu", this.onAbaMenu);
      this.events.once("shutdown", () => {
        window.removeEventListener("aba-menu", this.onAbaMenu);
        this.onAbaMenu = null;
      });
    }
    hideLoading();
    ensureGeneratedTextures(this);
    this.mode = this.registry.get("mode");
    this.difficulty = this.registry.get("difficulty");
    this.chosen = this.registry.get("chosen").map(resolveCharIdx); // mai bloccati in partita
    this.registry.set("chosen", this.chosen);
    // Mai uno stage invalido in partita: risolve sul primo dei 4
    // stage reali. In Training lo stage è sempre la Training Room.
    this.stageIdx = stageIdxForMode(this.mode, this.registry.get("stageIdx"));
    this.registry.set("stageIdx", this.stageIdx);
    this.stage = this.stageIdx >= 0 ? STAGES[this.stageIdx] : null;
    this.noStage = !this.stage;
    if (this.noStage) {
      this.match = null;
      this.cameras.main.setBackgroundColor(0x0d0630);
      this.add.rectangle(W/2, H/2, 900, 300, 0x080a14, .94).setStrokeStyle(3, 0xffb020);
      this.add.text(W/2, 292, "NESSUNO STAGE GIOCABILE", { fontFamily: FONT,
        fontSize: "42px", fontStyle: "italic", color: "#ffffff",
        stroke: "#8f0a18", strokeThickness: 7 }).setOrigin(.5);
      this.add.text(W/2, 366,
        "Nessuno stage giocabile al momento.\nPremi Invio o tocca per tornare al menu.",
        { fontFamily: FONT_UI, fontSize: "24px", align: "center",
          color: "#dce8f5" }).setOrigin(.5);
      const back = () => {
        if (this.leavingNoStage) return;
        this.leavingNoStage = true;
        if (this.noStageWatchdog) clearTimeout(this.noStageWatchdog);
        try { this.scene.start("Title"); } catch (e) { console.warn("[ABA] Fight senza stage -> Title:", e); }
      };
      this.goTitleNoStage = back;
      this.noStageWatchdog = setTimeout(back, 3400);
      try { this.input.on("pointerdown", back); } catch (e) { /* watchdog resta */ }
      try { this.events.once("shutdown", () => clearTimeout(this.noStageWatchdog)); } catch (e) {}
      return;
    }
    // Frame sheet/legacy/ritratti del match scelto.
    registerSheetFrames(this, this.chosen[0], false);
    registerSheetFrames(this, this.chosen[1], this.chosen[0] === this.chosen[1]);
    this.chosen.forEach(ci => registerPortraitFrames(this, ci));
    this.paused = false;
    this.showHitbox = false;
    this.specialBanner = null;

    this.buildStage();
    this.fighterViews = [this.makeFighterView(0), this.makeFighterView(1)];
    this.projLayer = this.add.container(0, 0).setDepth(30);
    this.fxLayer = this.add.container(0, 0).setDepth(40);
    this.buildHud();
    this.buildTouch();

    this.match = new Match({
      mode: this.mode, difficulty: this.difficulty, chosen: this.chosen,
      hooks: {
        sparks: (x, y, color, n, power) => this.sparks(x, y, color, n, power),
        ring: (x, y, color, r) => this.ring(x, y, color, r),
        impact: (x, y, color, heavy) => this.impact(x, y, color, heavy),
        parryFx: (x, y) => this.parryFx(x, y),
        shockwave: (x, y, color, big) => this.shockwave(x, y, color, big),
        floater: (x, y, text, color, size) => this.floater(x, y, text, color, size),
        rgbSplit: f => { this.afterimage(f, 0xff2233, .5, -9); this.afterimage(f, 0x33ddff, .5, 9); },
        afterimage: (f, tint, alpha) => this.afterimage(f, tint, alpha, 0),
        specialBanner: (f, isSuper) => this.showSpecialBanner(f, isSuper),
        clearSpecialBanner: () => this.clearSpecialBanner(),
        announce: txt => this.announce(txt),
        projectileSpawn: (p, f) => this.spawnProjectileView(p, f),
        projectileDestroy: p => { if (p.sprite) { p.sprite.destroy(); p.sprite = null; } if (p.shadowSprite) { p.shadowSprite.destroy(); p.shadowSprite = null; } },
        clearProjectiles: () => this.projLayer.removeAll(true),
      },
    });
    for (const k in touchState) touchState[k] = false; // niente tasti incollati tra scene
    this.match.startRound();
    this.input.on("pointerdown", () => audioInit());
    this.onBlur = () => { if (!this.paused && this.match.phase === "fight") this.setPaused(true); };
    window.addEventListener("blur", this.onBlur);
    this.onVisibility = () => {
      if (document.hidden) {
        this.pauseStageVideo();
        if (!this.paused && this.match.phase === "fight") this.setPaused(true);
      } else if (!this.paused) this.resumeStageVideo();
    };
    document.addEventListener("visibilitychange", this.onVisibility);
    this.events.once("shutdown", () => {
      window.removeEventListener("blur", this.onBlur);
      document.removeEventListener("visibilitychange", this.onVisibility);
      this.destroyStageVideo();
      this.clearSpecialBanner();
      for (const k in touchState) touchState[k] = false;
    });
    console.info("[ABA] Fight create OK, match avviato");
    // Video solo DOPO match/HUD/listener, fuori dal percorso critico:
    // qualsiasi errore qui lascia poster + partita giocabile.
    if (this.pendingStageVideo) {
      const { bw, bh, imgX, imgY, src } = this.pendingStageVideo;
      this.pendingStageVideo = null;
      setTimeout(() => {
        try { this.startStageVideoAsync(bw, bh, imgX, imgY, src); }
        catch (e) { console.warn("[ABA] video stage non avviato, resta poster:", e); }
      }, 0);
    }
  }

  /* ---------- Stage ---------- */
  buildStage() {
    const st = this.stage;
    // Canvas trasparente: il video DOM dello stage sta dietro il canvas,
    // lottatori/HUD Phaser restano sopra. Altri stage: fondo opaco.
    this.cameras.main.setBackgroundColor(st.video ? "rgba(0,0,0,0)" : 0x0d0d14);
    // Stage video (i 4 stage reali): loop approvato da
    // Francesco sopra il poster/fallback della stessa inquadratura.
    // Gli elementi animati sono già nel video: niente duplicati a codice.
    // Niente tint sullo stage: colori veri.
    const sky = this.add.graphics().setDepth(0); this.stageSky = sky;
    sky.fillGradientStyle(0x14101f, 0x14101f, 0x0b0b12, 0x0b0b12, 1).fillRect(0, 0, W, H);
    const img = this.add.image(0, 0, "stage-" + st.id)
      .setOrigin(0, 0).setDepth(0);
    // Cover a tutto canvas di default. Sensōji usa frameScale/focusX:
    // quasi tutta la larghezza panoramica, allineata a destra, così il
    // bambino matsuri vicino alla lanterna resta visibile (col cover
    // centrato uscirebbe dal canvas) e il centro resta libero.
    const cover = st.frameScale
      ? (W / img.width) * st.frameScale
      : Math.max(W / img.width, H / img.height);
    const zoom = st.stageZoom ?? 1; // zoom extra stage (Odaiba alzato)
    const bw = img.width * cover * 1.06 * zoom, bh = img.height * cover * 1.06 * zoom; // margine parallax
    img.setDisplaySize(bw, bh);
    img.setPosition((W - bw) * (st.focusX ?? .5), (H - bh) / 2 + (st.stageY ?? 0));
    this.stageImg = img; this.stageBox = { x: img.x, y: img.y, w: bw, h: bh };
    this.stageBaseX = img.x; this.parallaxX = 0;
    this.groundOffset = (st.groundY ?? GROUND) - GROUND;
    this.stageFg = this.textures.exists("stage-fg-" + st.id)
      ? this.add.image(-32, (st.stageY ?? 0) + this.groundOffset, "stage-fg-" + st.id).setOrigin(0, 0).setDepth(35).setAlpha(.9)
      : null;
    this.stageVideo = null;
    this.stageVideoToken = (this.stageVideoToken || 0) + 1;
    // NON avviare qui il video: in Phaser 3.60 load.start() processa il
    // VideoFile in modo sincrono ed emette filecomplete dentro create(),
    // prima di match/HUD. Un'eccezione in attach/play congelava il gioco
    // sull'ultimo frame VS. Lo agganciamo a fine create(), differito.
    this.pendingStageVideo = st.video ? { bw, bh, imgX: img.x, imgY: img.y, src: st.video } : null;
    // Raccordi morbidi cielo/pavimento + vignetta HUD, come il principale:
    // niente banda piatta sotto lo stage né taglio netto in alto.
    const blend = this.add.graphics().setDepth(2);
    blend.fillGradientStyle(0x100c1c, 0x100c1c, 0x100c1c, 0x100c1c, .9, .9, 0, 0)
      .fillRect(0, img.y, W, 90);
    const shade = this.add.graphics().setDepth(7); // sopra stage/NPC, sotto lottatori/HUD/floater
    shade.fillGradientStyle(0x040414, 0x040414, 0x040414, 0x040414, .62, .62, 0, 0)
      .fillRect(0, 0, W, 190);
  }

  /* ---------- Lottatori ---------- */
  // Sheet per-personaggio se caricata, altrimenti null (fallback legacy).
  sheetFor(f, mirror) {
    const suffix = mirror ? "-mirror" : "";
    const texKey = "sheet-" + f.c.id + suffix;
    const atlas = this.cache.json.get(texKey + "-atlas") || {};
    if (!this.textures.exists(texKey) || this.textures.get(texKey).key === "__MISSING" ||
        !atlas.idle_0) return null;
    return { texKey, atlas };
  }
  makeFighterView(side) {
    const shadow = this.add.image(0, 8, "shadow").setAlpha(.62);
    shadow.setDisplaySize(168, 26);
    const charId = CHARS[this.chosen[side]].id;
    const mirror = side === 1 && this.chosen[0] === this.chosen[1];
    const texKey = "sheet-" + charId + (mirror ? "-mirror" : "");
    const hasSheet = this.textures.exists(texKey) &&
      this.textures.get(texKey).key !== "__MISSING" &&
      this.textures.get(texKey).has("idle_0");
    const glow = this.add.image(0, 0, hasSheet ? texKey : "dot",
      hasSheet ? "idle_0" : undefined)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(.12).setVisible(true);
    const sprite = this.add.image(0, 0, hasSheet ? texKey : "dot",
      hasSheet ? "idle_0" : undefined);
    const shield = this.add.graphics();
    const barrierKey = "fx-barrier-" + charId;
    const shieldImg = this.textures.exists(barrierKey)
      ? this.add.image(0, -190, barrierKey).setVisible(false)
      : null;
    // Depth fissa per lato (mai riordinata per x): quando i lottatori si
    // incrociano/sovrappongono l'ordine di disegno non si inverte a
    // frame alterni, niente lampeggiamento da z-order.
    const root = this.add.container(side === 0 ? 340 : 940, GROUND, shieldImg ? [shadow, glow, sprite, shieldImg, shield] : [shadow, glow, sprite, shield]).setDepth(20 + side);
    return { root, sprite, glow, shadow, shield, shieldImg };
  }
  // Frame semantico dalle nuove sheet: ogni stato/attacco/combo ha la sua
  // sequenza dedicata (walkback, super, dizzy, ko a terra, combo...).
  frameFor(f) {
    const A = f.c.anim, t = this.match.time;
    if (f.ko) {
      // Caduta in 3 tempi dall'inizio del roundEnd, poi resta a terra.
      const k = this.match.phase === "roundEnd" ? this.match.phaseT : 9;
      return A.ko[k < .16 ? 0 : k < .34 ? 1 : 2];
    }
    if (f.winPose) return A.win[pingpongIndex(t * 2.4 + f.side, A.win.length)];
    if (f.dizzyT > 0) return A.dizzy[pingpongIndex(t * 4.5 + f.side, A.dizzy.length)];
    if (f.hurtT > 0) return A.hurt[f.hurtT > .12 ? 0 : 1]; // rinculo->recupero, niente alternanza 9fps
    if (f.attack) {
      const frames = A[f.attack] || A.punch;
      const a = ATK[f.attack];
      const idx = clamp(Math.floor(f.attackT / a.dur * frames.length), 0, frames.length - 1);
      return frames[idx];
    }
    if (f.dashT > 0) {
      const frames = f.vx * f.facing < 0 ? A.backdash : A.dash;
      return frames[f.dashT > .09 ? 0 : 1];
    }
    if (f.y < GROUND - 1)
      return f.vy < -180 ? A.jump[0] : f.vy > 180 ? A.jump[2] : A.jump[1]; // salita/apice/discesa
    if (f.landT > .05) return A.land[0];
    if (f.blockPose || f.blockT > 0) return A.block[f.blockT > 0 ? 1 : 0];
    if (f.crouch && f.y >= GROUND - 1)
      return A.crouch[pingpongIndex(t * 2.2 + f.side, A.crouch.length)];
    if (f.tauntT > 0)
      return A.taunt[pingpongIndex((0.9 - f.tauntT) * 4, A.taunt.length)];
    if (f.state === "walk") return A.walk[pingpongIndex(f.walkPhase, A.walk.length)];
    if (f.state === "walkback")
      return A.walkback[pingpongIndex(f.walkPhase, A.walkback.length)];
    // Idle ping-pong lento: niente salto dall'ultimo frame al primo.
    const rate = (BREATH[f.c.id] || [2.2])[0];
    return A.idle[pingpongIndex(t * rate * 1.15 + f.side * 2, A.idle.length)];
  }
  drawFighter(f, view, dt = 1/60) {
    const mirror = f.side === 1 && this.match.fighters[0] && this.match.fighters[0].charIdx === f.charIdx;
    const sheet = this.sheetFor(f, mirror);
    let texKey, frameName, fr;
    if (sheet) {
      texKey = sheet.texKey;
      frameName = this.frameFor(f);
      fr = sheet.atlas[frameName] || sheet.atlas.idle_0;
      if (!sheet.atlas[frameName]) frameName = "idle_0";
    } else {
      // Sheet mancante: placeholder trasparente, niente atlas legacy rotto.
      texKey = "dot"; frameName = undefined; fr = [0, 0, 100, 160, 50];
    }
    const [x, y, w, h, ax] = fr;
    const grounded = f.y >= GROUND - 1;
    let sx = 1, sy = 1, lean = 0, bobY = 0;
    const t = this.match.time;
    // KO: frame a terra dedicato per tutti, niente rotazione hurt.
    // (Solo il fallback legacy ruota ancora hurt per chi non aveva ko.)
    if (f.ko) {
      if (!sheet && f.c.id !== "sciascillo") { lean = f.facing * -1.22; bobY = -18; }
    }
    else if (f.winPose || f.tauntT > 0 || f.dizzyT > 0) { /* frame dedicati, niente respiro sopra */ }
    else if (f.hurtT > 0) { lean = f.facing * -.07; sx = 1.05; sy = .96; }
    else if (f.attack) {
      const a = ATK[f.attack], k = clamp(f.attackT / a.dur, 0, 1);
      lean = f.facing * Math.sin(k * Math.PI) * .06;
      sx = 1 + Math.sin(k * Math.PI) * .04; sy = 1 - Math.sin(k * Math.PI) * .03;
    } else if (!grounded) {
      const st = clamp(Math.abs(f.vy) / 1600, 0, .14);
      sy = 1 + st; sx = 1 - st * .6; lean = f.facing * clamp(f.vx / 5200, -.08, .08);
    } else if (f.state === "walk" || f.state === "walkback") {
      bobY = -Math.abs(Math.sin(f.walkPhase * 2)) * 4;
      // Il lean principale e' gia' nei frame walk/walkback delle sheet.
      lean = (f.state === "walk" ? f.facing : -f.facing) * .03;
      sy = 1 + Math.sin(f.walkPhase * 4) * .016; sx = 1 - Math.sin(f.walkPhase * 4) * .012;
    } else if (f.crouch) {
      const [rate, amp] = BREATH[f.c.id] || [2.2, .018];
      const br = breath(t, rate * .8, f.side * 2.1);
      sy = .97 * (1 + br * amp * .6); sx = 1.02 * (1 - br * amp * .35); bobY = br * .8;
    } else if (f.blockPose || f.blockT > 0) {
      const [rate, amp] = BREATH[f.c.id] || [2.2, .018];
      const br = breath(t, rate * 1.3, f.side * 2.1); // respiro trattenuto in guardia
      sy = 1 + br * amp * .5; sx = 1 - br * amp * .3; bobY = br * .7;
    } else {
      // Respiro idle vero: espansione torace + bob sottile, piedi fermi
      // (origine ai piedi, scala dal basso: hitbox/piedi non si spostano).
      const [rate, amp, bob] = BREATH[f.c.id] || [2.2, .018, 1.6];
      const br = breath(t, rate, f.side * 2.1);
      sy = 1 + br * amp; sx = 1 - br * amp * .55; bobY = -Math.abs(br) * bob * .5;
      lean = Math.sin(t * rate * .5 + f.side) * .008;
    }
    if (f.landT > 0) { const k = f.landT / .16; sy *= 1 - .06 * k; sx *= 1 + .05 * k; }
    if (f.dashT > 0 && !sheet) { lean = f.facing * .14; sx *= 1.08; sy *= .94; }
    for (const spr of [view.sprite, view.glow]) {
      spr.setTexture(texKey, frameName);
      spr.setOrigin(ax / w, 1);
      spr.setPosition(0, bobY);
      spr.setScale(f.facing * f.c.scale * sx, f.c.scale * sy);
      spr.setRotation(lean);
    }
    view.sprite.setTint(mirror && f.c.id === "momo" ? 0x9fd8ff : 0xffffff); view.sprite.setAlpha(1);
    const charging = f.attack === "special" || f.attack === "super" || f.dashT > 0;
    // Flash colpo = overlay bianco (come principale), carica = alone accent
    // leggermente più grande: mai doppia sprite identica che lava i colori.
    view.glow.setTint(f.flash > 0 ? 0xffffff : f.c.accent);
    view.glow.setScale(view.sprite.scaleX * 1.07, view.sprite.scaleY * 1.05);
    // Glow permanente tenue color accent dietro il lottatore; flash e
    // carica lo alzano, mai spento del tutto a riposo.
    const glowTarget = f.flash > 0 ? .65 : charging ? .26 : .12;
    // Alpha monotona verso il target + visibilita' con isteresi: il glow
    // ADD non poppa/oscilla quando i lottatori sono vicini.
    view.glow.alpha += (glowTarget - view.glow.alpha) * Math.min(1, dt * 14);
    view.glow.setVisible(glowTarget > 0 || view.glow.alpha > .02);
    // Contatto a terra: sprite affondata di 6px nel piano dello stage
    // (sole sul pavimento, niente effetto "vola"); fisica/hitbox
    // invariate, è solo offset visivo uguale per tutti gli stage.
    view.root.setPosition(f.x, f.y + (this.groundOffset || 0) + 6);
    // Ombra ellittica scura centrata sotto i piedi, ancorata al ground
    // dello stage: in salto resta a terra, si restringe e schiarisce.
    const air = Math.max(0, GROUND - f.y);
    view.shadow.setVisible(true);
    view.shadow.setPosition(0, air + 2);
    view.shadow.setAlpha(air > 10 ? clamp(.5 - air / 900, .16, .5) : .62);
    const shScale = clamp(1 - air / 650, .42, 1);
    view.shadow.setDisplaySize(168 * shScale, 26 * (0.72 + 0.28 * shScale));
    const g = view.shield; g.clear();
    if (view.shieldImg) {
      const on = (f.blockPose || f.blockT > 0) && !f.ko;
      view.shieldImg.setVisible(on);
      if (on) {
        const CFG = { sciascillo:[82,178,292,.82], bass:[84,196,300,.9], zechs:[82,76,263,1], momo:[84,96,263,1], enigmimmo:[76,112,282,.78], ciel:[62,82,263,.95] };
        const [off,bw,bh,baseAlpha] = CFG[f.c.id] || [82,160,290,.9];
        const parry = f.parryUsed && f.blockT > .18;
        const pop = (f.blockT > 0 ? 1 + f.blockT * .55 : 1) * (1 + Math.sin(t * 9 + f.side) * .018);
        view.shieldImg.setPosition(f.facing * off, -188);
        view.shieldImg.setDisplaySize(bw * pop, bh * pop);
        view.shieldImg.setFlipX(f.facing < 0);
        view.shieldImg.setTint(parry ? 0xb8ffd0 : 0xffffff);
        view.shieldImg.setAlpha(parry ? 1 : f.blockT > 0 ? Math.min(1, baseAlpha + .15) : baseAlpha);
      }
    }
    if (f.confuseT > 0 && !f.ko) {
      // Lettera Minatoria attiva: spirale viola sopra la testa finche'
      // i comandi restano invertiti (3s), leggibile in partita.
      g.fillStyle(0xb44dff, 1);
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + i * 2.1;
        g.fillCircle(Math.cos(a) * 46, -368 + Math.sin(a) * 12, 7);
      }
      g.lineStyle(3, 0xd18cff, .8);
      g.beginPath(); g.arc(0, -368, 46, t * 5, t * 5 + 4.2, false); g.strokePath();
    }
    if (f.dizzyT > 0 && !f.ko) {
      g.fillStyle(0xffd21f, 1);
      for (let i = 0; i < 3; i++) {
        const a = t * 4 + i * 2.1, cx = Math.cos(a) * 52, cy = -352 + Math.sin(a) * 10;
        const pts = [];
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? 6 : 13, aa = -Math.PI / 2 + k * Math.PI / 5 + t * 2;
          pts.push({ x: cx + Math.cos(aa) * r, y: cy + Math.sin(aa) * r });
        }
        g.fillPoints(pts, true); // fillStar non esiste in Phaser 3.60: crashava
      }
    }
  }

  /* ---------- Effetti ---------- */
  sparks(x, y, color, n = 16, power = 520) {
    for (let i = 0; i < n; i++) {
      const s = this.add.image(x, y, "dot").setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(45);
      s.setScale(Phaser.Math.FloatBetween(.16, .3), .035); s.setRotation(Math.random() * Math.PI * 2);
      const a = Math.random() * Math.PI * 2, sp = Phaser.Math.FloatBetween(90, power);
      this.tweens.add({
        targets: s, x: x + Math.cos(a) * sp * .35, y: y + (Math.sin(a) * sp - 80) * .35 + 60,
        alpha: 0, scaleX: 0, scaleY: 0,
        duration: Phaser.Math.Between(220, 540), ease: "Cubic.easeOut",
        onComplete: () => s.destroy(),
      });
    }
  }
  ring(x, y, color, maxR = 120) {
    const g = this.add.graphics().setDepth(45).setBlendMode(Phaser.BlendModes.ADD);
    const state = { r: 14, alpha: .85 };
    this.tweens.add({
      targets: state, r: 14 + maxR, alpha: 0, duration: 380, ease: "Cubic.easeOut",
      onUpdate: () => { g.clear().lineStyle(7, color, state.alpha).strokeCircle(x, y, state.r).lineStyle(3, 0xffffff, state.alpha * .8).strokeCircle(x, y, state.r * .78); },
      onComplete: () => g.destroy(),
    });
  }
  impact(x, y, color, heavy) {
    if (this.textures.exists("fx-hit-spark")) {
      const s = this.add.image(x, y, "fx-hit-spark").setTint(color)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(46)
        .setRotation(Math.random() * Math.PI).setScale(heavy ? .16 : .1);
      this.tweens.add({ targets: s, scaleX: heavy ? .62 : .4, scaleY: heavy ? .62 : .4,
        alpha: 0, duration: heavy ? 200 : 150, ease: "Cubic.easeOut",
        onComplete: () => s.destroy() });
    }
    if (heavy && this.textures.exists("fx-slash")) {
      const s = this.add.image(x, y, "fx-slash").setTint(color)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(45).setScale(.3);
      this.tweens.add({ targets: s, scaleX: .85, scaleY: .85, alpha: 0,
        duration: 220, ease: "Cubic.easeOut", onComplete: () => s.destroy() });
    }
  }
  parryFx(x, y) {
    if (!this.textures.exists("fx-parry-flash")) return;
    const s = this.add.image(x, y, "fx-parry-flash")
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(47).setScale(.18);
    this.tweens.add({ targets: s, scaleX: .75, scaleY: .75, alpha: 0, rotation: .5,
      duration: 300, ease: "Cubic.easeOut", onComplete: () => s.destroy() });
  }
  shockwave(x, y, color, big) {
    if (!this.textures.exists("fx-shockwave")) return;
    const s = this.add.image(x, y + (this.groundOffset || 0), "fx-shockwave").setTint(color)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(18).setScale(.25);
    this.tweens.add({ targets: s, scaleX: big ? 1.5 : .9, scaleY: big ? 1.5 : .9,
      alpha: 0, duration: big ? 480 : 340, ease: "Cubic.easeOut",
      onComplete: () => s.destroy() });
  }
  dust(x, y, color) {
    if (!this.textures.exists("fx-dust-puff")) return;
    const s = this.add.image(x, y + (this.groundOffset || 0), "fx-dust-puff").setTint(color)
      .setDepth(17).setAlpha(.75).setScale(.35);
    this.tweens.add({ targets: s, scaleX: .95, scaleY: .95, alpha: 0, y: s.y - 18,
      duration: 420, ease: "Sine.easeOut", onComplete: () => s.destroy() });
  }
  floater(x, y, text, color = "#ffffff", size = 30) {
    const m = Math.max(70, size * 2.2); x = clamp(x, m, W - m); y = clamp(y, 96, H - 90);
    const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: size + "px", fontStyle: "italic",
      color, stroke: "#000000", strokeThickness: 5 }).setOrigin(.5).setDepth(50);
    t.setScale(.6);
    this.tweens.add({ targets: t, scale: 1, duration: 160, ease: "Back.easeOut" });
    this.tweens.add({ targets: t, y: y - 55, alpha: 0, duration: 1050, ease: "Sine.easeOut",
      onComplete: () => t.destroy() });
  }
  afterimage(f, tint, alpha, dx) {
    const view = this.fighterViews[f.side];
    const s = this.add.image(f.x + dx, f.y, view.sprite.texture.key, view.sprite.frame.name)
      .setOrigin(view.sprite.originX, 1).setScale(view.sprite.scaleX, view.sprite.scaleY)
      .setRotation(view.sprite.rotation).setTint(tint).setAlpha(alpha)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(19);
    this.tweens.add({ targets: s, alpha: 0, x: s.x - f.facing * 14,
      duration: 340, ease: "Quad.easeOut", onComplete: () => s.destroy() });
  }
  showSpecialBanner(f, isSuper) {
    this.clearSpecialBanner();
    // Regola Francesco: niente occhi durante speciale/super. Resta solo
    // una fascia sottile col nome della mossa, senza coprire l'azione.
    const banner = this.add.container(0, 0).setDepth(60);
    const bg = this.add.graphics();
    bg.fillStyle(0x0a0a10, .72).fillRect(-40, 392, W + 80, 48);
    bg.fillStyle(0xe1061b, .9).fillRect(-40, 392, W + 80, 4).fillRect(-40, 436, W + 80, 4);
    const label = this.add.text(W/2, 416,
      `${f.c.name.toUpperCase()} — ${(isSuper ? f.c.super : f.c.special).toUpperCase()}`,
      { fontFamily: FONT, fontSize: "30px", color: "#ffffff",
        stroke: "#8f0a18", strokeThickness: 6 }).setOrigin(.5);
    banner.add([bg, label]);
    const dir = f.side === 0 ? 1 : -1;
    banner.x = dir * W * .55; banner.alpha = 0;
    this.tweens.add({ targets: banner, x: 0, alpha: 1, duration: 150, ease: "Cubic.easeOut" });
    label.setScale(.7);
    this.tweens.add({ targets: label, scale: 1, duration: 200, delay: 60, ease: "Back.easeOut" });
    this.tweens.add({ targets: banner, x: -dir * W * .55, alpha: 0, delay: isSuper ? 650 : 430,
      duration: 180, ease: "Quad.easeIn",
      onComplete: () => {
        this.tweens.killTweensOf(label);
        banner.destroy();
        if (this.specialBanner === banner) this.specialBanner = null;
      } });
    this.specialBanner = banner;
  }
  clearSpecialBanner() {
    if (!this.specialBanner) return;
    const banner = this.specialBanner;
    this.specialBanner = null;
    this.tweens.killTweensOf(banner);
    for (const child of banner.list) this.tweens.killTweensOf(child);
    banner.destroy();
  }

  spawnProjectileView(p, f) {
    let spr;
    // Burst allo spawn per ogni speciale/super (carro e lettera inclusi),
    // alla pari di cartucce/Emil/Zaku: niente proiettili che poppano muti.
    if (p.delay <= 0 && p.kind !== "shell") {
      this.sparks(p.x, p.y, f.c.accent, p.kind === "tank" ? 20 : 12, 420);
      this.ring(p.x, p.y, f.c.accent, p.kind === "tank" ? 120 : 80);
    }
    if (p.kind === "shell") {
      // Colpo del Renault FT: tracciante allungato, non un puntino.
      spr = this.add.image(p.x, p.y, "dot").setTint(0xffc040)
        .setBlendMode(Phaser.BlendModes.ADD);
      spr.setScale(1.15, .22);
      spr.setRotation(Math.atan2(p.vy, p.vx));
    } else if (p.img && this.hudTex("spec-" + p.img)) {
      spr = this.add.image(p.x, p.y, "spec-" + p.img);
      const dispH = Math.min(p.size, p.kind === "colonia" ? 470 : 350); spr.setDisplaySize(dispH * spr.width / spr.height, dispH);
      if (p.kind === "colonia" && p.vx < 0) spr.setFlipX(true); // frame caduta down-right
      else if (p.vx < 0 && !p.spin) spr.setFlipX(true);
    } else {
      spr = this.add.image(p.x, p.y, "dot").setTint(0xffb020).setBlendMode(Phaser.BlendModes.ADD);
      spr.setScale(.55);
    }
    const glow = this.add.image(p.x, p.y, "dot").setTint(f.c.accent)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(.22);
    glow.setScale(Math.min(p.size, 350) / 360);
    const cont = this.add.container(0, 0, [glow, spr]);
    this.projLayer.add(cont);
    p.sprite = cont; p.spriteImg = spr; p.spriteGlow = glow;
    cont.setVisible(p.delay <= 0 && !(p.warn > 0));
    if (p.kind === "colonia" && p.targetX != null) {
      // Ombra/avviso a terra dove cadrà la colonia: cresce e si scurisce.
      const sh = this.add.image(p.targetX, GROUND + (this.groundOffset || 0) - 6, "dot")
        .setTint(0x000000).setAlpha(.35);
      sh.setScale(2.2, .38); this.projLayer.add(sh); p.shadowSprite = sh;
    }
  }
  syncProjectiles(dt = 1/60) {
    for (const p of this.match.projectiles) {
      if (!p.sprite) continue;
      p.sprite.setVisible(p.delay <= 0 && !(p.warn > 0));
      if (p.kind === "colonia" && p.shadowSprite) {
        const k = Math.max(0, Math.min(1, (p.y + 300) / (GROUND + 130)));
        p.shadowSprite.setAlpha(.3 + .45 * k); p.shadowSprite.setScale(2.2 + 2.6 * k, .38 + .3 * k);
      }
      p.spriteImg.setPosition(p.x, p.y);
      p.spriteGlow.setPosition(p.x, p.y);
      if (p.spin) p.spriteImg.rotation += p.spin * dt;
      if (p.kind === "colonia") {
        // Colonia animata: 4 frame di rientro realistico (plasma/fumo/detriti
        // crescenti) scelti dall'avanzamento della caduta, rotazione lenta
        // del corpo, scala crescente in avvicinamento, vibrazione termica.
        const prog = Math.max(0, Math.min(1, (p.y + 300) / (GROUND + 130)));
        const fr = Math.min(3, Math.floor(prog * 4)), key = "spec-colonia-" + fr;
        if (this.hudTex(key) && p.spriteImg.texture.key !== key) {
          p.spriteImg.setTexture(key);
          if (p.vx < 0) p.spriteImg.setFlipX(true);
        }
        const dispH = 330 + 170 * prog; // 330 -> 500px avvicinandosi
        p.spriteImg.setDisplaySize(dispH, dispH);
        const dir = p.vx < 0 ? -1 : 1;
        p.spriteImg.setRotation(dir * (-.10 + .28 * prog) + Math.sin(p.t * 31) * .012);
        p.spriteImg.setPosition(p.x + Math.sin(p.t * 47) * 2.2 * prog, p.y);
      }
      if (p.kind === "nobu") { // Nobu animato: ciclo corsa 6 frame
        const fr = Math.floor(p.t * 12) % 6, key = "spec-nobu-" + fr;
        if (this.hudTex(key) && p.spriteImg.texture.key !== key) {
          p.spriteImg.setTexture(key);
          const dispH = Math.min(p.size, 350);
          p.spriteImg.setDisplaySize(dispH * p.spriteImg.width / p.spriteImg.height, dispH);
          if (p.vx < 0) p.spriteImg.setFlipX(true);
        }
      }
      if (p.kind === "shell" && Math.random() < .75)
        this.sparks(p.x - Math.sign(p.vx) * 26, p.y, 0xffb020, 1, 60);
      if (p.kind === "tank" && Math.random() < .5)
        this.sparks(p.x - Math.sign(p.vx) * 120, GROUND - 6, 0x9a8a70, 1, 90);
      const pulse = 1 + Math.sin(this.match.time * 16 + p.x * .02) * .16;
      p.spriteGlow.setScale(Math.min(p.size, 350) / 360 * pulse);
      p.spriteGlow.setAlpha(.18 + .08 * Math.sin(this.match.time * 16 + p.x * .02));
    }
  }

  /* ---------- HUD ---------- */
  // HUD v2 con elementi isolati dalle sheet di Francesco: health frame,
  // volto P1/P2, timer, stun/guard, super MAX, annunci suoi. Le barre
  // dinamiche segmentate restano sopra, nomi veri col font del logo.
  hudTex(key) {
    return this.textures.exists(key) && this.textures.get(key).key !== "__MISSING";
  }
  hudImg(x, y, key, w, h, depth = 56) {
    if (!this.hudTex(key)) return null;
    const img = this.add.image(x, y, key).setDepth(depth);
    if (w) img.setDisplaySize(w, h || w * img.height / img.width);
    return img;
  }
  // Ombra/bagliore controllato: copia tinta sotto l'elemento, così le
  // grafiche di Francesco staccano dal video senza aloni bianchi.
  hudText(x, y, txt, style) {
    const t = this.add.text(x, y, txt, style);
    if (t.setShadow) t.setShadow(2, 2, "#000", 2, true, true);
    return t;
  }
  hudShadow(x, y, key, w, h, depth = 55, tint = 0x000000, alpha = .48) {
    const img = this.hudImg(x + 3, y + 5, key, w, h, depth);
    if (img) img.setTint(tint).setAlpha(alpha);
    return img;
  }
  buildHud() {
    const veil = this.add.graphics().setDepth(15); // sotto i lottatori
    veil.fillStyle(0x05050f,.25).fillRect(0,0,W,164);
    veil.fillStyle(0x05050f,.10).fillRect(0,H-96,W,96);
    this.hudStatic = this.add.graphics().setDepth(55);
    this.hud = this.add.graphics().setDepth(57);
    // Elementi suoi puliti e speculari (v2.3, tools/build_hud_v22.py):
    // nessuna etichetta incorporata, P2 e' lo specchio vero di P1 e le
    // scritte le mette il codice una sola volta, dritte. Niente coperture.
    this.hudImg(342, 50, "v2-health-p1-v23", 540, 92, 55);
    this.hudImg(W - 342, 50, "v2-health-p2-v23", 540, 92, 55);
    this.hudImg(W/2, 58, "v2-timer", 126, 136, 56);
    this.hudImg(232, 147, "v2-stun-clean", 230, 23, 55);
    this.hudImg(452, 147, "v2-guard-clean", 230, 23, 55);
    this.hudImg(W - 452, 147, "v2-stun-clean", 230, 23, 55)?.setFlipX(true);
    this.hudImg(W - 232, 147, "v2-guard-clean", 230, 23, 55)?.setFlipX(true);
    this.hudImg(268, 666, "v2-super-clean", 400, 35, 55);
    this.hudImg(W - 268, 666, "v2-super-clean", 400, 35, 55)?.setFlipX(true);
    this.dangerImgs = [0,1].map(i => this.hudImg(i===0?210:W-210, 196, "v2-danger", 220, 84, 58)?.setVisible(false));
    this.starImgs = [0,1].map(i => [0,1].map(k =>
      this.hudImg(i===0?452+k*38:W-452-k*38, 92, "v2-stella", 34, 33, 58)?.setAlpha(.25)));
    this.announceImg = this.add.image(W/2, 300, "v2-fight").setDepth(60).setVisible(false);
    this.comboImgs = [0,1].map(i => {
      const img = this.hudImg(i===0?198:W-198, 242, "v2-combo-hits-v23", 160, 158, 58);
      if (img) img.setVisible(false); // mai specchiare testo HITS/COUNTER
      return img;
    });
    this.prevWins=[0,0]; this.prevCombo=[0,0]; this.superFull=[false,false];

    // Ritratti veri in cornici a rombo P1 rosso / P2 blu.
    this.hudPortraits=[0,1].map(i=>{
      const key="portrait-"+CHARS[this.chosen[i]].id;
      const cx=i===0?64:W-64, cy=58;
      const frame=this.add.graphics().setDepth(56);
      const pts=[{x:cx,y:cy-52},{x:cx+52,y:cy},{x:cx,y:cy+52},{x:cx-52,y:cy}];
      frame.fillStyle(0x070b14,.96).fillPoints(pts,true);
      frame.lineStyle(4,i===0?0xff2233:0x35e6ff,1);
      pts.forEach((p,k)=>{const q=pts[(k+1)%4];frame.lineBetween(p.x,p.y,q.x,q.y);});
      frame.lineStyle(1,0xffffff,.65);
      const inner=pts.map(p=>({x:cx+(p.x-cx)*.88,y:cy+(p.y-cy)*.88}));
      inner.forEach((p,k)=>{const q=inner[(k+1)%4];frame.lineBetween(p.x,p.y,q.x,q.y);});
      if(!this.hudTex(key)) return null;
      const tex=this.textures.get(key);
      const img=this.add.image(cx,cy,key,tex.has("hud")?"hud":undefined)
        .setDisplaySize(72,78).setDepth(57);
      if(i===1) img.setFlipX(true);
      if(this.make?.graphics){
        const maskG=this.make.graphics({},false);
        maskG.fillStyle(0xffffff,1).fillPoints(inner,true);
        img.setMask(maskG.createGeometryMask());
      }
      this.hudImg(cx, cy, i===0?"v2-volto-p1-clean":"v2-volto-p2-clean", 118, 120, 58);
      const tag=this.hudText(cx,18,i===0?"P1":"P2",{fontFamily:FONT,fontSize:"22px",
        color:"#fff",backgroundColor:i===0?"#d90429":"#0077b6",padding:{x:8,y:2},
        stroke:"#000",strokeThickness:3}).setOrigin(.5).setDepth(59);
      return img;
    });
    this.nameTexts=[0,1].map(i=>{
      const t=this.hudText(i===0?126:W-126,94,CHARS[this.chosen[i]].name.toUpperCase(),{
        fontFamily:FONT,fontSize:"32px",color:"#fff",
        stroke:i===0?"#8f0a18":"#075985",strokeThickness:5})
        .setOrigin(i===0?0:1,.5).setDepth(59);
      if(t.width>310) t.setScale(310/t.width);
      return t;
    });
    this.roundTexts=[0,1].map(i=>[0,1].map(k=>
      this.hudText(i===0?452+k*38:W-452-k*38,92,"★",{fontFamily:FONT,fontSize:"30px",
        color:"#5a6274",stroke:"#000",strokeThickness:4}).setOrigin(.5).setDepth(59)));
    for(const i of [0,1]){
      this.hudText(i===0?232:W-452,121,"STUN",{fontFamily:FONT_UI,fontSize:"24px",
        color:"#ffe45c",stroke:"#000",strokeThickness:4}).setOrigin(.5).setDepth(59);
      this.hudText(i===0?452:W-232,121,"GUARD",{fontFamily:FONT_UI,fontSize:"24px",
        color:"#7ee7ff",stroke:"#000",strokeThickness:4}).setOrigin(.5).setDepth(59);
    }
    this.timerText=this.hudText(W/2,60,"60",{fontFamily:FONT,fontSize:"42px",color:"#fff",
      stroke:"#5a2a00",strokeThickness:7}).setOrigin(.5).setDepth(59);
    this.superLabels=[0,1].map(i=>this.hudText(i===0?92:W-444,622,
      (i===0?"P1":"P2")+" SUPER",{fontFamily:FONT,fontSize:"30px",
      color:i===0?"#ffd7dc":"#c9f1ff",stroke:"#000",strokeThickness:4})
      .setOrigin(0,.5).setDepth(59));
    this.superMaxTexts=[0,1].map(i=>this.hudText(i===0?438:W-92,622,"MAX",{
      fontFamily:FONT,fontSize:"32px",color:"#aeb9ca",
      stroke:"#000",strokeThickness:4}).setOrigin(1,.5).setDepth(59));
    this.comboTexts=[0,1].map(i=>this.hudText(i===0?70:W-70,242,"",{
      fontFamily:FONT,fontSize:"64px",color:"#7ee7ff",
      stroke:"#5a0a12",strokeThickness:7}).setOrigin(.5).setDepth(59));
    // Niente testo COUNTER! a codice: e' gia' nella grafica combo.
    this.announceFx=this.add.graphics().setDepth(59).setVisible(false);
    this.announceText=this.hudText(W/2,300,"",{fontFamily:FONT,fontSize:"104px",
      fontStyle:"italic",color:"#ffb020",stroke:"#5a0a12",strokeThickness:12})
      .setOrigin(.5).setDepth(60).setVisible(false);
    this.trainingText=this.add.text(W/2-90,164,"",{fontFamily:FONT_UI,fontSize:"19px",color:"#fff",
      backgroundColor:"rgba(0,0,0,.88)",padding:{x:10,y:8},align:"center"})
      .setOrigin(.5,0).setDepth(58).setVisible(this.mode==="training");
    const tc=CHARS[this.chosen[0]];
    this.trainingMovesText=this.add.text(W-318,158,
      `MOSSE — ${tc.name.toUpperCase()}\nF pugno • G calcio\nS+F basso • S+G spazzata\n`+
      `W salto • in aria F/G\nJ presa • Shift dash\nIndietro = parata\nH ${tc.special}\n`+
      `U ULTRA ${tc.super} 100%\nPad: □ pugno △ calcio R1/R2\nCOMBO\nF→F→G • F→F→F\n`+
      `F→G • G→F\nS+F→S+F→S+G\nsalto+G→F→G\ndash+G • cancel H/U\nB hitbox • Q menu`,
      {fontFamily:FONT_UI,fontSize:"17px",color:"#fff",lineSpacing:5,
       backgroundColor:"rgba(0,0,0,.88)",padding:{x:10,y:8}})
      .setOrigin(0,0).setDepth(58).setVisible(this.mode==="training");
    this.hitboxG=this.add.graphics().setDepth(38);
    this.pauseDim=this.add.rectangle(W/2,H/2,W,H,0x050418,.66).setDepth(69).setVisible(false);
    this.pausePanel=this.add.graphics().setDepth(69).setVisible(false);
    { const g=this.pausePanel, x=W/2, y=H/2, w=520, h=270;
      const pts=[{x:x-w/2+34,y:y-h/2},{x:x+w/2,y:y-h/2},{x:x+w/2-34,y:y+h/2},{x:x-w/2,y:y+h/2}];
      g.fillStyle(0x000000,.5).fillPoints(pts.map(q=>({x:q.x+6,y:q.y+8})),true);
      g.fillStyle(0x120812,.97).fillPoints(pts,true);
      g.lineStyle(4,0xff2233,1); pts.forEach((q,k)=>{const n=pts[(k+1)%4];g.lineBetween(q.x,q.y,n.x,n.y);});
      g.lineStyle(2,0xffd21f,.95).lineBetween(x-w/2+42,y-h/2+8,x+w/2-12,y-h/2+8);
      g.lineStyle(3,0xffd21f,.9).lineBetween(x-w/2+18,y+h/2-8,x+w/2-42,y+h/2-8); }
    this.pauseLogo=this.textures.exists("logo-brawlers")
      ? this.add.image(W/2,H/2-78,"logo-brawlers").setDepth(70).setVisible(false):null;
    if(this.pauseLogo) this.pauseLogo.setScale(270/this.pauseLogo.width);
    this.pauseText=this.add.text(W/2,H/2+42,"PAUSA",{fontFamily:FONT,fontSize:"64px",
      fontStyle:"italic",color:"#fff",stroke:"#8f0a18",strokeThickness:8})
      .setOrigin(.5).setDepth(70).setVisible(false);
    this.pauseHint=this.add.text(W/2,H/2+104,"P / INVIO: RIPRENDI  •  Q / ESC: MENU",{fontFamily:FONT_UI,fontSize:"19px",fontStyle:"bold",color:"#ffe45c",stroke:"#000",strokeThickness:4})
      .setOrigin(.5).setDepth(70).setVisible(false);
  }
  segBar(g,x,y,w,h,frac,colors,reverse=false,segments=14){
    const gap=3, sw=(w-gap*(segments-1))/segments;
    // Fondo opaco esattamente sull'area segmentata dell'asset: copre
    // il riempimento incorporato senza sbordare dalla cornice.
    g.fillStyle(0x070b14,1).fillRect(x,y,w,h);
    for(let k=0;k<segments;k++){
      const sx=x+k*(sw+gap);
      const pos=reverse?1-(k+.5)/segments:(k+.5)/segments;
      const lit=pos<=frac;
      g.fillStyle(lit?colors[k%colors.length]:0x1c2434,1).fillRect(sx,y,sw,h);
      if(lit){g.fillStyle(0xffffff,.32).fillRect(sx,y,sw,Math.max(3,h*.28));}
    }
  }
  announce(txt){
    this.tweens.killTweensOf(this.announceText);
    if (this.announceImg) this.tweens.killTweensOf(this.announceImg);
    if(!txt){this.announceText.setVisible(false);this.announceFx.setVisible(false);
      this.announceImg?.setVisible(false);return;}
    const annKey = {"FIGHT!":"v2-fight","K.O.!":"v2-ko","DOUBLE K.O.":"v2-double-ko",
      "PERFECT":"v2-perfect","FINAL ROUND":"v2-final-round","TEMPO!":"v2-time-over",
      "ROUND 1":"v2-round1","ROUND 2":"v2-round2","ROUND 3":"v2-round3"}[txt];
    if (annKey && this.announceImg && this.hudTex(annKey)) {
      this.announceText.setVisible(false); this.announceFx.setVisible(false);
      const img = this.announceImg.setTexture(annKey).setPosition(W/2,300)
        .setAlpha(1).setVisible(true);
      const w = Math.min(560, Math.max(380, img.width * 1.6));
      img.setDisplaySize(w, w * img.height / img.width);
      img.setScale(img.scaleX * 1.35, img.scaleY * 1.35);
      const baseX = img.scaleX / 1.35, baseY = img.scaleY / 1.35;
      this.tweens.add({targets:img,scaleX:baseX,scaleY:baseY,duration:300,ease:"Back.easeOut"});
      const hold=txt==="FIGHT!"?500:txt.startsWith("ROUND")||txt==="FINAL ROUND"?600:txt==="PERFECT"?800:1050;
      this.tweens.add({targets:img,alpha:0,delay:hold,duration:250,
        onComplete:()=>img.setVisible(false)});
      return;
    }
    const style={
      "FIGHT!":["#ffb020","#8f0a18",118],"K.O.!":["#ffd21f","#8f0a18",118],
      "DOUBLE K.O.":["#ff6a1f","#5a0a12",92],"PERFECT":["#ffe45c","#7c2d12",92],
      "FINAL ROUND":["#ff4657","#3b0764",82],"TEMPO!":["#fff","#8f0a18",92],
    }[txt]||["#e9d5ff","#3b0764",84];
    this.announceText.setText(txt).setColor(style[0]).setStroke(style[1],12)
      .setFontSize(style[2]).setPosition(W/2,300).setAlpha(1).setVisible(true).setScale(1.45);
    const g=this.announceFx;g.clear().setVisible(true).setAlpha(1);
    const half=Math.min(300,42+txt.length*22);
    for(const side of [-1,1]){
      const x=W/2+side*half;
      g.fillStyle(0xffd21f,.95);
      g.fillPoints([[2,-58],[24,-58],[8,-14],[28,-14],[-16,58],[-2,4],[-22,4]]
        .map(([dx,dy])=>({x:x+side*dx,y:300+dy})),true);
      
    }
    this.tweens.add({targets:this.announceText,scale:1,duration:300,ease:"Back.easeOut"});
    const hold=txt==="FIGHT!"?500:txt.startsWith("ROUND")||txt==="FINAL ROUND"?600:txt==="PERFECT"?800:1050;
    this.tweens.add({targets:[this.announceText,this.announceFx],alpha:0,delay:hold,duration:250,
      onComplete:()=>{this.announceText.setVisible(false);this.announceFx.setVisible(false);}});
  }
  drawHud(dt=1/60){
    const g=this.hud;g.clear();
    const st=this.hudStatic;st.clear();

    this.match.fighters.forEach((f,i)=>{
      f.dhp+=(f.hp-f.dhp)*Math.min(1,dt*5);
      if(Math.abs(f.hp-f.dhp)<.2)f.dhp=f.hp;
      const hpFrac=clamp(f.hp/f.c.maxHp,0,1),ghostFrac=clamp(f.dhp/f.c.maxHp,0,1);
      const bx=i===0?161:W-161-416,bw=416;
      const low=hpFrac>0&&hpFrac<=.25,pulse=low&&Math.sin(this.match.time*10)>0;
      this.segBar(g,bx,31,bw,24,ghostFrac,[0xffd23f],i===1,14);
      const hpColors=hpFrac>.25?(i===0?[0xff6a1f,0xff2233,0xffb020]:[0x35e6ff,0x1683ff,0x7ee7ff]):[0xff2233,0xb30d1e];
      // ridisegna solo segmenti vita sopra ghost
      const gap=3,sw=(bw-gap*13)/14;
      for(let k=0;k<14;k++){
        const pos=i===1?1-(k+.5)/14:(k+.5)/14;
        if(pos>hpFrac)continue;
        const sx=bx+k*(sw+gap);
        g.fillStyle(hpColors[k%hpColors.length],1).fillRect(sx,31,sw,24);
        g.fillStyle(0xffffff,.34).fillRect(sx,31,sw,6);
      }
      this.nameTexts[i].setColor(low?"#ff4657":"#ffffff");
      if (this.dangerImgs?.[i]) this.dangerImgs[i].setVisible(low)
        .setAlpha(pulse ? 1 : .55);
      // stun/guard
      const stunFrac=clamp((f.dmgWindow||0)/42,0,1);
      const guardFrac=f.blocking||f.blockT>0?1:clamp((f.blockStunT||0)/.28,0,1);
      this.segBar(g,i===0?131:W-554,139,202,16,stunFrac,[0xffd21f,0xffb020],i===1,6);
      this.segBar(g,i===0?351:W-334,139,202,16,guardFrac,[0x35e6ff,0x1683ff],i===1,6);
      // super segmentata + MAX
      const enFrac=clamp(f.energy/100,0,1),full=enFrac>=1;
      const sx=i===0?91:W-91-354;
      this.segBar(g,sx,654,354,24,enFrac,full?[0xffd21f,0xff7a00]:[0x35e6ff,0x1683ff,0xffb020],i===1,7);
      this.superLabels[i].setText((i===0?"P1":"P2")+" SUPER").setColor(full?"#ffb020":(i===0?"#ffb3ba":"#9fdcff"));
      this.superMaxTexts[i].setColor(full?"#ffd21f":"#5a6274").setAlpha(full?1:.18).setScale(full?1+.06*Math.sin(this.match.time*8):1);
      if(full&&!this.superFull[i])this.tweens.add({targets:this.superMaxTexts[i],scale:1.35,duration:150,yoyo:true,ease:"Back.easeOut"});
      this.superFull[i]=full;
      const combo=this.match.combo[i];
      this.comboTexts[i].setText(combo>=2?String(combo):"")
        .setPosition(i===0?70:W-70, 242);
      if (this.comboImgs?.[i]) this.comboImgs[i].setVisible(combo>=2);
      if(combo>this.prevCombo[i]&&combo>=2){
        this.tweens.killTweensOf(this.comboTexts[i]);this.comboTexts[i].setScale(1.22);
        this.tweens.add({targets:this.comboTexts[i],scale:1,duration:150,ease:"Back.easeOut"});
      }
      this.prevCombo[i]=combo;
    });
    for(let i=0;i<2;i++)for(let k=0;k<2;k++){
      const won=k<this.match.wins[i];
      this.roundTexts[i][k].setColor(won?"#ffd21f":"#5a6274").setVisible(!this.starImgs?.[i]?.[k]);
      if (this.starImgs?.[i]?.[k]) this.starImgs[i][k].setAlpha(won?1:.22);
      if(won&&this.prevWins[i]<=k&&this.match.wins[i]>this.prevWins[i]){
        this.roundTexts[i][k].setScale(1.5);
        this.tweens.add({targets:this.roundTexts[i][k],scale:1,duration:320,ease:"Back.easeOut"});
      }
    }
    this.prevWins=[...this.match.wins];
    this.timerText.setText(this.mode==="training"?"∞":String(Math.max(0,Math.ceil(this.match.timer))));
    const lowTime=this.mode!=="training"&&this.match.timer<=10;
    this.timerText.setColor(lowTime?"#ff2233":"#ffffff");
    this.timerText.setScale(lowTime?1+.07*Math.sin(this.match.time*10):1);
    if(this.mode==="training")this.trainingText.setText(
      `ALLENAMENTO — avversario fermo • B: hitbox ${this.showHitbox?"ON":"OFF"}\nUltima mossa: ${this.match.lastMove}\nCombo: ${this.match.combo[0]} ${this.match.combo[0]===1?"colpo":"colpi"} • Ultra 100% • Vita ricarica a zero`);
    const hg=this.hitboxG;hg.clear();
    if(this.showHitbox&&this.mode==="training"){
      for(const f of this.match.fighters){
        hg.lineStyle(2,0x33ddff,.9).strokeRect(f.x-56,f.y-(f.crouch?195:308),112,f.crouch?195:308);
        if(f.attack&&ATK[f.attack].range){
          const a=ATK[f.attack],active=f.attackT>=a.from&&f.attackT<=a.to;
          const x=f.facing>0?f.x+20:f.x-a.range;
          hg.fillStyle(active?0xff2233:0xffb020,active?.28:.12).fillRect(x,f.y-a.hitY-55,a.range-20,110);
          hg.lineStyle(2,active?0xff2233:0xffb020,.95).strokeRect(x,f.y-a.hitY-55,a.range-20,110);
        }
      }
    }
  }

  /* ---------- Touch ---------- */
  buildTouch() {
    this.touchButtons = [];
    if (!window.matchMedia || !window.matchMedia("(pointer: coarse)").matches) return; // niente touch su desktop con touchscreen
    const mk = (x, y, label, code) => {
      const c = this.add.circle(x, y, 38, 0x05070f, .82).setStrokeStyle(2, 0xff4657, .8)
        .setDepth(65).setInteractive();
      const t = this.add.text(x, y, label, { fontFamily: FONT, fontSize: "15px", color: "#fff", stroke:"#000", strokeThickness:3 })
        .setOrigin(.5).setDepth(66);
      c.on("pointerdown", () => { audioInit(); touchState[code] = true; touchState[code + "P"] = true; c.setFillStyle(0xb30d1e, .85); });
      const off = () => { touchState[code] = false; c.setFillStyle(0x101018, .55); };
      c.on("pointerup", off); c.on("pointerout", off); c.on("pointercancel", off); c.on("pointerupoutside", off);
      this.touchButtons.push(c, t);
    };
    mk(70, H - 70, "◀", "KeyA"); mk(170, H - 70, "▶", "KeyD");
    mk(120, H - 165, "SALTO", "KeyW");
    mk(270, H - 70, "GIÙ", "KeyS");
    mk(W - 70, H - 70, "PUGNO", "KeyF"); mk(W - 170, H - 70, "CALCIO", "KeyG");
    mk(W - 70, H - 165, "SPEC.", "KeyH"); mk(W - 170, H - 165, "SUPER", "KeyU");
    mk(W - 270, H - 70, "PRESA", "KeyJ"); mk(W - 270, H - 165, "DASH", "ShiftLeft");
    mk(W - 370, H - 70, "PROV.", "KeyT");
  }

  startStageVideoAsync(bw, bh, imgX, imgY, src) {
    // Niente Phaser Video: in Phaser 3.60 play()/stop() usano
    // requestVideoFrameCallback senza guardie e la guardia introdotta
    // per evitare freeze impediva proprio il load nei browser senza
    // rVFC (poster statico dal vivo). Usiamo un HTMLVideoElement DOM
    // dietro il canvas trasparente: autoplay muto standard, nessuna
    // dipendenza da rVFC, partita mai bloccata.
    const token = this.stageVideoToken;
    let vid;
    try {
      const canvas = this.game && this.game.canvas;
      const parent = canvas && canvas.parentElement;
      if (!parent || typeof document === "undefined" || !document.createElement) return;
      // Niente doppioni in rematch/rientro scena.
      parent.querySelectorAll?.(".stage-video").forEach(el => el.remove());
      vid = document.createElement("video");
      vid.className = "stage-video";
      vid.muted = true; vid.defaultMuted = true; vid.loop = true;
      vid.autoplay = true; vid.playsInline = true; vid.preload = "auto";
      vid.setAttribute("muted", ""); vid.setAttribute("playsinline", "");
      vid.setAttribute("aria-hidden", "true");
      vid.style.opacity = "0"; // poster finché non gioca davvero
      vid.src = (src || this.stage?.video || "") + "?v=2.3.6";
      this.stageVideo = vid;
      this.stageVideoBox = { bw, bh, imgX, imgY };
      const sync = () => this.syncStageVideoPosition();
      const onPlaying = () => {
        if (token !== this.stageVideoToken || this.stageVideo !== vid) return;
        sync();
        vid.style.opacity = "1";
        // Via poster e cielo opachi: si vede il video dietro il canvas.
        // Blend/shade/HUD/lottatori Phaser restano sopra.
        this.stageImg?.setVisible(false);
        this.stageSky?.setVisible(false);
        console.info("[ABA] video stage DOM in riproduzione");
      };
      const onError = () => {
        console.warn("[ABA] video stage DOM errore, resta poster");
        if (this.stageVideo === vid) this.destroyStageVideo();
      };
      const retry = () => { if (this.stageVideo === vid && !this.paused && !document.hidden) this.playStageVideo(); };
      let lastTime=-1,lastAdvance=Date.now(),restarts=0;
      const watchdog=setInterval(()=>{
        if(token!==this.stageVideoToken||this.stageVideo!==vid){clearInterval(watchdog);return;}
        if(this.paused||document.hidden)return;
        if(vid.ended){vid.currentTime=0;this.playStageVideo();return;}
        if(!vid.paused&&vid.currentTime!==lastTime){lastTime=vid.currentTime;lastAdvance=Date.now();return;}
        if(Date.now()-lastAdvance>2500){
          lastAdvance=Date.now();restarts++;
          console.warn("[ABA] video stage bloccato, riavvio",restarts);
          try{vid.currentTime=Math.max(0,(vid.currentTime||0)+.05);}catch(e){}
          if(restarts%3===0){try{vid.load?.();}catch(e){}}
          this.playStageVideo();
        }
      },1000);
      this.stageVideoWatchdog=watchdog;
      vid.addEventListener("playing", onPlaying);
      vid.addEventListener("canplay", retry);
      vid.addEventListener("error", onError);
      window.addEventListener("resize", sync);
      document.addEventListener("fullscreenchange", sync);
      window.addEventListener("pointerdown", retry);
      window.addEventListener("keydown", retry);
      this.scale?.on?.("resize", sync);
      this.stageVideoCleanup = () => {
        vid.removeEventListener("playing", onPlaying);
        vid.removeEventListener("canplay", retry);
        vid.removeEventListener("error", onError);
        window.removeEventListener("resize", sync);
        document.removeEventListener("fullscreenchange", sync);
        window.removeEventListener("pointerdown", retry);
        window.removeEventListener("keydown", retry);
        this.scale?.off?.("resize", sync);
        if (this.stageVideoTimeout) { clearTimeout(this.stageVideoTimeout); this.stageVideoTimeout = null; }
        if (this.stageVideoWatchdog) { clearInterval(this.stageVideoWatchdog); this.stageVideoWatchdog = null; }
      };
      parent.appendChild(vid);
      sync();
      // Timeout generoso: se non parte, poster e partita giocabile.
      // Non distruggere a 8s se sta ancora caricando su rete lenta:
      // a 20s senza playing si rinuncia per questo match.
      this.stageVideoTimeout = setTimeout(() => {
        if (token === this.stageVideoToken && this.stageVideo === vid && vid.paused) {
          console.warn("[ABA] video stage DOM timeout, resta poster");
          this.destroyStageVideo();
        }
      }, 20000);
      vid.load?.();
      if (!this.paused && !document.hidden) this.playStageVideo();
      console.info("[ABA] video stage DOM agganciato");
    } catch (e) {
      console.warn("[ABA] video stage DOM non avviato, resta poster:", e);
      this.destroyStageVideo();
    }
  }
  syncStageVideoPosition() {
    const vid = this.stageVideo, box = this.stageVideoBox;
    const canvas = this.game && this.game.canvas;
    const parent = canvas && canvas.parentElement;
    if (!vid || !box || !canvas || !parent || !canvas.getBoundingClientRect) return;
    try {
      const cr = canvas.getBoundingClientRect();
      const pr = parent.getBoundingClientRect();
      const sx = cr.width / W, sy = cr.height / H;
      vid.style.left = `${cr.left - pr.left + (box.imgX ?? (W - box.bw) / 2) * sx}px`;
      vid.style.top = `${cr.top - pr.top + box.imgY * sy}px`;
      vid.style.width = `${box.bw * sx}px`;
      vid.style.height = `${box.bh * sy}px`;
    } catch (e) { console.warn("[ABA] sync video stage:", e); }
  }
  playStageVideo() {
    try {
      const p = this.stageVideo?.play?.();
      if (p && p.catch) p.catch(e => console.warn("[ABA] autoplay video in attesa di interazione:", e?.name || e));
    } catch (e) { console.warn("[ABA] play video stage:", e); }
  }
  pauseStageVideo() {
    try { this.stageVideo?.pause?.(); }
    catch (e) { console.warn("[ABA] pausa video:", e); }
  }
  resumeStageVideo() {
    if (!this.stageVideo || document.hidden || this.paused) return;
    this.syncStageVideoPosition();
    this.playStageVideo();
  }
  destroyStageVideo() {
    this.stageVideoToken = (this.stageVideoToken || 0) + 1; // invalida attach tardivi
    this.pendingStageVideo = null;
    try { if (this.stageVideoCleanup) { this.stageVideoCleanup(); this.stageVideoCleanup = null; } }
    catch (e) { console.warn("[ABA] cleanup video:", e); this.stageVideoCleanup = null; }
    if (this.stageVideoTimeout) { clearTimeout(this.stageVideoTimeout); this.stageVideoTimeout = null; }
    // Ripristina poster/cielo per menu/rematch/fallback.
    try { this.stageImg?.setVisible(true); this.stageSky?.setVisible(true); } catch (e) {}
    if (!this.stageVideo) return;
    const vid = this.stageVideo; this.stageVideo = null; this.stageVideoBox = null;
    try { vid.pause?.(); } catch (e) {}
    try { vid.removeAttribute?.("src"); vid.load?.(); } catch (e) {}
    try { vid.remove?.(); } catch (e) { console.warn("[ABA] remove video:", e); }
  }
  goTitleFromFight() {
    if (this.leavingFight) return;
    this.leavingFight = true;
    clearPressed();
    this.paused = false;
    try { this.tweens.resumeAll(); } catch (e) {}
    stopVoices(); resumeBgm(); this.destroyStageVideo();
    this.scene.start("Title");
  }
  setPaused(on) {
    this.paused = on;
    this.pauseText.setVisible(on); this.pauseDim.setVisible(on); this.pausePanel?.setVisible(on); this.pauseLogo?.setVisible(on); this.pauseHint?.setVisible(on);
    if (on) { pauseBgm(); this.tweens.pauseAll(); this.pauseStageVideo(); }
    else { resumeBgm(); this.tweens.resumeAll(); this.resumeStageVideo(); }
  }
  updateParallax(dt) {
    if (!this.match || !this.stageImg) return;
    const [a, b] = this.match.fighters;
    const mid = (a.x + b.x) / 2;
    const target = clamp((mid - W / 2) / (W / 2), -1, 1) * -24;
    this.parallaxX += (target - this.parallaxX) * Math.min(1, dt * 4);
    this.stageImg.x = this.stageBaseX + this.parallaxX;
    if (this.stageVideoBox) {
      this.stageVideoBox.imgX = this.stageBaseX + this.parallaxX;
      this.syncStageVideoPosition();
    }
    if (this.stageFg) this.stageFg.x = -32 - this.parallaxX * 1.6;
  }
  getInputs(dt) {
    const m = this.match;
    let inp0, inp1;
    if (this.mode === "cpucpu") {
      inp0 = aiInput(m.fighters[0], m.fighters[1], dt, this.difficulty, m.projectiles);
      inp1 = aiInput(m.fighters[1], m.fighters[0], dt, this.difficulty, m.projectiles);
    } else if (this.mode === "training") {
      inp0 = humanInput(P1); inp1 = emptyInput();
    } else if (this.mode === "2p") {
      inp0 = humanInput(P1); inp1 = humanInput(P2);
    } else {
      inp0 = humanInput(P1);
      inp1 = aiInput(m.fighters[1], m.fighters[0], dt, this.difficulty, m.projectiles);
    }
    // Lettera Minatoria: comandi invertiti per umano e CPU.
    [inp0, inp1].forEach((inp, i) => {
      if (m.fighters[i].confuseT > 0) invertInput(inp);
    });
    return [inp0, inp1];
  }

  update(time, deltaMs) {
    if (this.noStage || !this.match) {
      try { pollPads(); } catch (e) { /* watchdog/menu resta */ }
      if (wasPressed("Enter") || wasPressed("Space") || wasPressed("Escape")) this.goTitleNoStage?.();
      clearPressed();
      return;
    }
    pollPads();
    if (wasPressed("KeyM")) { audioInit(); toggleMute(); }
    if (wasPressed("KeyF") && this.match.phase === "matchEnd") this.scale.toggleFullscreen();
    if (wasPressed("KeyQ")) { this.goTitleFromFight(); return; }
    if (wasPressed("Escape")) {
      if (this.paused) { this.goTitleFromFight(); return; }
      if (this.match.phase !== "matchEnd") this.setPaused(true);
    }
    if (this.mode === "training" && wasPressed("KeyB")) this.showHitbox = !this.showHitbox;
    if (wasPressed("KeyP") && this.match.phase !== "matchEnd") this.setPaused(!this.paused);
    if (this.paused && wasPressed("Enter")) this.setPaused(false);
    if (this.paused) {
      for (const k in touchState) if (k.endsWith("P")) touchState[k] = false;
      clearPressed(); return;
    }

    const dt = clamp(deltaMs / 1000, 0, .05);
    const result = this.match.step(dt, this.getInputs(dt));
    // pulisci i pressed touch dopo un frame
    for (const k in touchState) if (k.endsWith("P")) touchState[k] = false;
    clearPressed();

    this.updateParallax(dt);
    this.match.fighters.forEach((f, i) => this.drawFighter(f, this.fighterViews[i], dt));
    this.syncProjectiles(dt);
    this.drawHud(dt);
    if (this.match.shake > (this.prevShake || 0)) this.cameras.main.shake(90, this.match.shake / 4000);
    this.prevShake = this.match.shake;
    if (this.match.flash > .45 && (this.prevFlash || 0) <= .45) this.cameras.main.flash(120, 255, 255, 255);
    this.prevFlash = this.match.flash;

    if (result === "matchEnd") {
      this.registry.set("winner", this.match.winner);
      this.time.delayedCall(900, () => this.scene.start("MatchEnd"));
    }
  }
}
