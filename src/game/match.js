// Logica di partita pura (niente Phaser): lottatori, colpi, proiettili, round.
// Gli effetti visivi/sonori passano da hooks, forniti dalla FightScene.
import { W, GROUND, CHARS, ATK, DIFFICULTY, resolveCharIdx, specialCost, SUPER_COST } from "../data.js?v=2.3.4";
import { chainNext, comboScale, isHeavy, isProjectileKind, hurtDuration, pushback, isPerfectParry, updateDizzyMeter, shouldDizzy, chipDamage, effectiveRange, meleeHitX, PUSHBACK_DECAY, ADVANCE_DECAY } from "../combat.js?v=2.3.4";
import { sfx, voice } from "../audio.js?v=2.3.4";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Anti-lampeggiamento facing: il verso cambia solo con l'avversario
// chiaramente dall'altro lato (isteresi in px), da terra, fuori da
// attacco/dash/blockstun e con un breve cooldown tra due flip.
// Prima bastava opp.x >= f.x: incrociandosi/sovrapponendosi (salto sopra
// l'avversario, dash, avanzamento combo) il facing oscillava frame a
// frame e la sprite si specchiava di continuo ("lampeggia quando si
// avvicinano"), trascinando lean, walk/walkback e direzione parata.
export const FACING_HYSTERESIS_PX = 36;
export const FACING_FLIP_COOLDOWN = .15;

export function makeFighter(charIdx, side) {
  const c = CHARS[charIdx];
  return {
    charIdx, c, side, x: side === 0 ? 340 : 940, homeX: side === 0 ? 340 : 940,
    y: GROUND, vx: 0, vy: 0, facing: side === 0 ? 1 : -1,
    hp: c.maxHp, dhp: c.maxHp, energy: 10, state: "idle",
    attack: null, attackT: 0, hitDone: false, spawned: false, attackHit: false, attackBlocked: false,
    hurtT: 0, blockT: 0, blockStunT: 0, blocking: false, blockPose: false, crouch: false,
    walkPhase: 0, ko: false, winPose: false, tauntT: 0, flash: 0,
    chainHits: 0, chainT: 0, lastAttack: null, buffer: null, comboScale: 1,
    dashT: 0, dashCd: 0, backTapAt: -9, parryUsed: false, confuseT: 0, dizzyT: 0, dmgWindow: 0,
    facingCd: 0,
    aiT: 0, aiPlan: "approach", aiChainDecided: false, aiChainTDecided: false,
    throwTechAt: -9, prevBusy: false, trailT: 0, landT: 0, prevVy: 0,
  };
}

export class Match {
  constructor({ mode, difficulty, chosen, hooks }) {
    this.mode = mode; this.difficulty = difficulty;
    this.chosen = chosen.map(resolveCharIdx); // CPU/random mai personaggi bloccati
    this.hooks = hooks || {};
    this.time = 0; this.phase = "intro"; this.phaseT = 0;
    this.round = 1; this.wins = [0, 0]; this.timer = 60; this.winner = -1;
    this.combo = [0, 0]; this.comboT = [0, 0];
    this.hitstop = 0; this.slow = 0; this.shake = 0; this.flash = 0;
    this.lastMove = "—"; this.fightAnnounced = false;
    this.projectiles = [];
    this.fighters = [makeFighter(this.chosen[0], 0), makeFighter(this.chosen[1], 1)];
  }
  fx(name, ...args) { if (this.hooks[name]) this.hooks[name](...args); }

  startRound() {
    const energy = this.fighters.map(f => Math.max(10, f.energy));
    this.fighters = [makeFighter(this.chosen[0], 0), makeFighter(this.chosen[1], 1)];
    this.fighters[0].energy = energy[0]; this.fighters[1].energy = energy[1];
    if (this.mode === "training") this.fighters.forEach(f => f.energy = 100);
    this.projectiles = []; this.combo = [0, 0]; this.comboT = [0, 0];
    this.timer = 60; this.phase = "intro"; this.phaseT = 0;
    this.fightAnnounced = false; this.lastMove = "—";
    this.fx("clearSpecialBanner");
    this.perfectAnnounced = false;
    const finalRound = this.wins[0] === 1 && this.wins[1] === 1;
    this.fx("announce", finalRound ? "FINAL ROUND" : "ROUND " + this.round);
    voice("round" + Math.min(3, this.round));
  }

  /** Training: a vita zero niente KO, la vita si ricarica subito al
   *  massimo e l'allenamento continua (combo inclusa). */
  refillTrainingHp(def) {
    if (this.mode !== "training" || def.hp > 0) return false;
    def.hp = def.c.maxHp; def.dhp = def.c.maxHp;
    def.dizzyT = 0; def.dmgWindow = 0; def.ko = false;
    this.fx("floater", def.x, def.y - 390, "VITA RICARICATA", "#7cfc98", 30);
    this.fx("ring", def.x, def.y - 210, 0x7cfc98, 170);
    return true;
  }

  applyHit(att, def, dmg, kind, hitX, hitY, opts = {}) {
    const away = def.x >= att.x ? 1 : -1;
    const canBlock = def.y >= GROUND - 1 && !def.attack && def.hurtT <= 0 && !def.ko && kind !== "throw";
    if (canBlock && def.blocking) {
      if (!isProjectileKind(kind) && isPerfectParry(def, this.time)) {
        def.parryUsed = true; def.blockT = .3; def.energy = clamp(def.energy + 14, 0, 100);
        att.hurtT = Math.max(att.hurtT, .3); att.attack = null; att.buffer = null; att.chainHits = 0; att.chainT = 0; att.vx = 0;
        this.slow = Math.max(this.slow, .3); this.flash = Math.max(this.flash, .35);
        this.fx("floater", def.x, def.y - 380, "PARATA PERFETTA!", "#7cfc98", 34);
        this.fx("ring", def.x + def.facing * 70, def.y - 220, 0x7cfc98, 150);
        this.fx("sparks", hitX, hitY, 0x7cfc98, 26, 620); this.fx("parryFx", hitX, hitY); sfx.parry();
        return false;
      }
      // Chip: zero sui leggeri, cappato per raffica (cartucce sciascillo).
      let chip = chipDamage(dmg, kind);
      if (opts.burst) {
        chip = Math.max(0, Math.min(chip, opts.burst.cap - opts.burst.chip));
        opts.burst.chip += chip;
      }
      def.hp = this.mode === "training"
        ? Math.max(0, def.hp - chip)
        : Math.max(1, def.hp - chip); // il chip non uccide
      this.refillTrainingHp(def);
      def.blockT = .2; def.blockStunT = isHeavy(kind) ? .28 : .2;
      att.attackBlocked = true;
      def.vx = away * (isHeavy(kind) ? 330 : 230);
      def.energy = clamp(def.energy + 2.5, 0, 100);
      this.fx("sparks", hitX, hitY, 0xd7dde8, 10, 300);
      this.fx("floater", def.x, def.y - 330, "PARATA", "#d7dde8", 24);
      sfx.block(); this.shake = Math.max(this.shake, 3);
      return false;
    }
    // Counter: colpo a segno mentre il difensore sta attaccando.
    if (def.attack && !def.ko) this.fx("counter", att.side);
    const scale = isProjectileKind(kind) ? 1 : comboScale(att.chainHits);
    let real = Math.max(1, Math.round(dmg * att.c.power * scale));
    if (def.side === 1 && this.mode !== "2p" && this.mode !== "training" && this.mode !== "cpucpu")
      real = Math.max(1, Math.round(real * DIFFICULTY[this.difficulty].dmgTaken));
    if (att.side === 1 && this.mode !== "2p" && this.mode !== "training" && this.mode !== "cpucpu")
      real = Math.max(1, Math.round(real * (DIFFICULTY[this.difficulty].dmgDealt ?? 1)));
    def.hp = Math.max(0, def.hp - real);
    this.refillTrainingHp(def); // Training: a zero ricarica, mai KO
    if (!isProjectileKind(kind)) { att.attackHit = true; att.chainHits++; }
    def.chainHits = 0; def.chainT = 0; def.buffer = null; def.lastAttack = null;
    if (kind === "lettera") { def.confuseT = 3; this.fx("floater", def.x, def.y - 360, "CONFUSO!", "#d18cff", 30); }
    def.hurtT = hurtDuration(kind);
    def.dmgWindow += real;
    if (def.dizzyT <= 0 && shouldDizzy(def, real)) {
      def.dizzyT = 1.3; def.dmgWindow = 0;
      this.fx("floater", def.x, def.y - 390, "STORDITO!", "#ffd21f", 32);
    }
    def.attack = null; def.tauntT = 0; def.flash = .13; def.dashT = 0;
    const trainingDummy = this.mode === "training" && def.side === 1;
    if (trainingDummy) {
      // Avversario Training fermo sul posto: incassa in posizione,
      // niente spinta, lancio o scivolamento verso l'angolo.
      def.x = def.homeX; def.y = GROUND; def.vx = 0; def.vy = 0;
    } else {
      def.vx = away * pushback(kind);
      if (["kick","kick2","dashkick"].includes(kind) && def.y >= GROUND - 1) def.vy = -300;
      if (kind === "finisher" || kind === "throw") def.vy = def.y >= GROUND - 1 ? -370 : -270;
      if (["sweep","lowfinisher"].includes(kind) && def.y >= GROUND - 1) def.vy = -190;
    }
    const proj = isProjectileKind(kind);
    att.energy = clamp(att.energy + (proj ? 2 : (att.chainHits > 1 ? 3 : 6)), 0, 100);
    def.energy = clamp(def.energy + (proj ? 1.5 : 2), 0, 100); // difensore: meta'
    const ai = att.side;
    // Raffica stessa mossa (cartucce): conta 1 nel contatore, non N.
    if (opts.burst) {
      if (!opts.burst.counted) {
        opts.burst.counted = true;
        this.combo[ai] = this.comboT[ai] > 0 ? this.combo[ai] + 1 : 1;
      }
    } else this.combo[ai] = this.comboT[ai] > 0 ? this.combo[ai] + 1 : 1;
    this.comboT[ai] = 1.1;
    this.fx("sparks", hitX, hitY, proj ? att.c.accent : 0xffffff, isHeavy(kind) ? 22 : 14, isHeavy(kind) ? 680 : 520);
      this.fx("impact", hitX, hitY, proj ? att.c.accent : 0xffffff, isHeavy(kind));
    if (isHeavy(kind)) { this.fx("ring", hitX, hitY, att.c.accent, 130); this.fx("rgbSplit", def); }
    this.fx("floater", def.x, def.y - 340, "-" + real, "#ffffff", 28);
    this.shake = Math.max(this.shake, isHeavy(kind) ? 10 : 6);
    this.hitstop = Math.max(this.hitstop, isHeavy(kind) ? .06 : .035);
    if (["kick","kick2","dashkick","finisher","airkick"].includes(kind)) sfx.kick();
    else if (kind === "sweep" || kind === "lowfinisher") sfx.sweep();
    else sfx.hit();
    if (def.hp <= 0 && this.mode !== "training") this.endRound(att.side, true);
    return true;
  }

  endRound(winnerSide, ko) {
    if (this.mode === "training") return; // in allenamento non si muore mai
    if (this.phase !== "fight") return;
    this.winner = winnerSide;
    if (winnerSide >= 0) {
      this.wins[winnerSide]++;
      const loser = this.fighters[1 - winnerSide], winner = this.fighters[winnerSide];
      loser.ko = ko; loser.attack = null; winner.attack = null; winner.winPose = true;
    } else this.fighters.forEach(f => f.attack = null);
    this.projectiles = [];
    this.fx("clearProjectiles"); this.fx("clearSpecialBanner");
    this.phase = "roundEnd"; this.phaseT = 0; this.slow = ko ? .85 : 0; this.flash = ko ? .6 : 0;
    this.perfect = ko && winnerSide >= 0 && this.fighters[winnerSide].hp >= this.fighters[winnerSide].c.maxHp;
    this.fx("announce", ko ? "K.O.!" : winnerSide < 0 ? "DOUBLE K.O." : "TEMPO!");
    voice(ko ? "ko" : "tempo");
    if (ko) { const loser = this.fighters[1 - winnerSide]; sfx.ko(); this.fx("shockwave", loser.x, GROUND, 0xff2233, true); this.fx("impact", loser.x, loser.y - 190, 0xffffff, true); this.fx("ring", loser.x, loser.y - 200, 0xff2233, 260); this.fx("sparks", loser.x, loser.y - 190, 0xffffff, 44, 760); }
  }

  startAttack(f, kind, opts = {}) {
    if (f.hurtT > 0 || f.ko) return false;
    if (f.attack && !opts.cancel) return false;
    if (kind === "special" || kind === "super") {
      const need = kind === "super" ? SUPER_COST : specialCost(f.c);
      if (this.mode === "training") f.energy = 100; // ultra sempre al 100%
      if (f.energy < need) { this.fx("floater", f.x, f.y - 350, "ENERGIA!", "#d7dde8", 26); return false; }
      if (f.y < GROUND - 1) return false;
      if (this.mode !== "training") f.energy -= need;
      else f.energy = 100;
    }
    f.chainHits = opts.keepChain ? (opts.chainHits ?? f.chainHits) : 0;
    f.comboScale = comboScale(f.chainHits);
    f.attack = kind; f.attackT = 0; f.hitDone = false; f.spawned = false; f.tauntT = 0;
    f.attackHit = false; f.attackBlocked = false; f.buffer = null; f.chainT = 0; f.lastAttack = kind; f.dashT = 0;
    f.aiChainDecided = false; f.aiChainTDecided = false;
    const a = ATK[kind];
    if (a?.advance) f.vx = f.facing * a.advance;
    else if (f.y >= GROUND - 1) f.vx = 0;
    else f.vx *= .35;
    this.lastMove = `${f.c.name}: ${kind} (startup ${Math.round(a.from * 60)}f, attivo ${Math.round((a.to - a.from) * 60)}f, totale ${Math.round(a.dur * 60)}f, danno ${a.dmg})`;
    if (kind === "special" || kind === "super") this.fx("specialBanner", f, kind === "super");
    if (kind === "super") {
      sfx.super(f.c.id); this.flash = Math.max(this.flash, .5); this.slow = Math.max(this.slow, .35);
      // Niente floater col nome super: lo dice gia' la fascia speciale.
    } else if (kind === "special") sfx.special(f.c.id);
    else if (isHeavy(kind)) sfx.swingHeavy();
    else sfx.swing();
    return true;
  }

  queueBuffer(f, inp) {
    const action = inp.punchP ? "punch" : inp.kickP ? "kick" : inp.specialP ? "special" : inp.superP ? "super" :
      inp.throwP ? "throw" : inp.jumpP ? "jump" : inp.dashP ? "dash" : null;
    if (!action) return;
    f.buffer = { action, crouch: !!inp.crouch, forward: !!(f.facing > 0 ? inp.right : inp.left), t: .35 };
  }

  tryChain(f) {
    if (!f.buffer) return false;
    const blockedKick = f.attackBlocked && ["kick","dashkick"].includes(f.attack) && f.buffer.action === "punch";
    const next = blockedKick ? "retreatpunch" : chainNext(f, f.buffer);
    if (!next) return false;
    const need = next === "super" ? SUPER_COST : next === "special" ? specialCost(f.c) : 0;
    if (this.mode === "training") f.energy = 100;
    if (f.energy < need) { f.buffer = null; this.fx("floater", f.x, f.y - 350, "ENERGIA!", "#d7dde8", 26); return false; }
    return this.startAttack(f, next, { cancel: !!f.attack, keepChain: true,
      chainHits: blockedKick ? Math.max(1, f.chainHits) : f.chainHits });
  }

  spawnSpecial(f, isSuper) {
    const mul = isSuper ? 1.7 : 1, dmgMul = isSuper ? 1.65 : 1;
    const add = (kind, img, size, x, y, vx, vy, dmg, extra = {}) => {
      const p = { kind, img, x, y, vx, vy, owner: f.side, dmg: dmg * dmgMul, size: size * mul,
        scale: f.comboScale, spin: extra.spin || 0, delay: extra.delay || 0,
        shots: 0, maxShots: extra.maxShots || 1, shellDmg: extra.shellDmg || 10,
        warn: extra.warn || 0, targetX: extra.targetX ?? null,
        shotT: .35, t: 0, dead: false, sprite: null, burst: extra.burst || null };
      this.projectiles.push(p);
      this.fx("projectileSpawn", p, f);
    };
    if (f.c.id === "bass") {
      add("emil", "emil", 118, f.x + f.facing * 130, f.y - 195, f.facing * 720, 0, 16, { spin: f.facing * 7 });
    } else if (f.c.id === "momo") {
      add("tank", "renault-ft", 210, f.x - f.facing * 240, GROUND - 105, f.facing * 430, 0, 2,
        { maxShots: isSuper ? 2 : 1, shellDmg: isSuper ? 12 : 10 });
    } else if (f.c.id === "zechs" && isSuper) {
      // Impatto della colonia: avviso/ombra sulla posizione dell'avversario,
      // poi la colonia cade in diagonale dal cielo e schiaccia l'area.
      const opp = this.fighters[1 - f.side];
      const tx = Math.max(180, Math.min(W - 180, opp ? opp.x : f.x + f.facing * 420));
      add("colonia", "colonia-0", 300, tx - f.facing * 300, -300, f.facing * 430, 560, 16,
        { warn: .55, targetX: tx });
    } else if (f.c.id === "zechs") {
      add("zaku", "zaku", 300, f.x + f.facing * 150, f.y - 250, f.facing * 620, 26, 15);
    } else if (f.c.id === "ciel") {
      // Nobu! (Classic): il gattone attraversa tutto lo schermo.
      add("nobu", "nobu-0", 330, f.x < 640 ? -220 : 1500, GROUND - 120, f.facing * 820, 0, isSuper ? 11 : 10);
    } else if (f.c.id === "enigmimmo") {
      add("lettera", "lettera", 170, f.x + f.facing * 130, f.y - 215, f.facing * 760, 0, isSuper ? 8.5 : 1, { spin: f.facing * 4 });
    } else {
      const n = isSuper ? 8 : 6;
      // Burst condiviso: chip totale cappato (special 3, super 4) e
      // contatore combo +1 per raffica, non per cartuccia.
      const burst = { chip: 0, cap: isSuper ? 4 : 3, counted: false };
      for (let i = 0; i < n; i++)
        add("cart", "cart-" + (i % 6), 104, f.x + f.facing * 120, f.y - 215, f.facing * 980, 0,
          isSuper ? 2 : 3, { spin: f.facing * 9, delay: i * .09, burst });
    }
    if (isSuper) { this.fx("ring", f.x + f.facing * 140, f.y - 220, f.c.accent, 240); this.fx("shockwave", f.x, GROUND, f.c.accent, true); }
  }

  updateFighter(f, opp, inp, dt) {
    f.flash = Math.max(0, f.flash - dt);
    f.blockT = Math.max(0, f.blockT - dt);
    f.blockStunT = Math.max(0, f.blockStunT - dt);
    f.tauntT = Math.max(0, f.tauntT - dt);
    f.dashCd = Math.max(0, f.dashCd - dt);
    if (f.buffer) { f.buffer.t -= dt; if (f.buffer.t <= 0) f.buffer = null; }
    const grounded = f.y >= GROUND - 1;
    if (!f.attack && f.chainT > 0 && grounded) {
      f.chainT -= dt;
      if (f.chainT <= 0) { f.chainHits = 0; f.lastAttack = null; }
    }
    if (!f.attack && f.hurtT <= 0 && !f.ko && this.phase === "fight") {
      f.facingCd = Math.max(0, (f.facingCd || 0) - dt);
      const dx = opp.x - f.x, desired = dx >= 0 ? 1 : -1;
      // Niente flip da sovrapposti/incrociati, in aria (cross-up: si gira
      // all'atterraggio), in dash o in blockstun: una sola voltata pulita.
      // Cooldown bypassato se l'avversario e' chiaramente dall'altro lato
      // oltre la distanza di separazione corpi (112px): niente finestra
      // post-cross-up in cui l'IA avanza verso l'avversario con facing
      // vecchio e animazione walkback. Entro l'isteresi resta tutto fermo.
      if (desired !== f.facing && Math.abs(dx) > FACING_HYSTERESIS_PX &&
          grounded && f.dashT <= 0 && f.blockStunT <= 0 &&
          (f.facingCd <= 0 || Math.abs(dx) >= 112)) {
        f.facing = desired;
        f.facingCd = FACING_FLIP_COOLDOWN;
      }
    }
    const awayHeld = f.facing > 0 ? inp.left : inp.right;
    const wasBlocking = f.blocking;
    f.blocking = !!awayHeld && grounded && !f.attack && f.hurtT <= 0;
    if (f.blocking && !wasBlocking && !f.prevBusy) { f.backTapAt = this.time; f.parryUsed = false; }
    f.prevBusy = f.hurtT > 0 || f.blockStunT > 0;
    if (inp.throwP) f.throwTechAt = this.time;
    updateDizzyMeter(f, dt);
    const incoming = (opp.attack && Math.abs(opp.x - f.x) < 360) ||
      this.projectiles.some(p => p.owner !== f.side && p.vx !== 0 && Math.sign(p.vx) === Math.sign(f.x - p.x) && Math.abs(p.x - f.x) < 380);
    f.blockPose = f.blocking && (f.blockT > 0 || f.blockStunT > 0 || incoming);
    f.crouch = !!inp.crouch && grounded && !f.attack;
    if (this.phase === "fight") this.queueBuffer(f, inp);

    if (this.phase === "fight" && !f.ko) {
      if (f.confuseT > 0) f.confuseT -= dt;
      if (f.dizzyT > 0) { f.dizzyT -= dt; f.hurtT = Math.max(f.hurtT, .1); }
      if (this.mode === "training") f.energy = 100; // vita: ricarica solo a zero
      if (f.hurtT > 0) f.hurtT -= dt;
      else if (f.blockStunT > 0) { /* blockstun */ }
      else if (f.attack) {
        f.attackT += dt; const a = ATK[f.attack];
        if ((f.attack === "special" || f.attack === "super") && !f.spawned && f.attackT >= (f.attack === "super" ? .42 : .32)) {
          f.spawned = true; this.spawnSpecial(f, f.attack === "super");
        }
        if (!["special","super"].includes(f.attack) && !f.hitDone && f.attackT >= a.from && f.attackT <= a.to) {
          const dx = (opp.x - f.x) * f.facing;
          const vertOk = ["sweep","lowfinisher"].includes(f.attack) ? Math.abs(opp.y - f.y) < 120 : Math.abs(opp.y - f.y) < 205;
          if (f.attack === "throw" && dx > 0 && dx < a.range && opp.y >= GROUND - 1 && opp.hurtT <= 0 && opp.dizzyT <= 0 && this.time - opp.throwTechAt < .18) {
            f.hitDone = true; f.attack = null; f.buffer = null; opp.buffer = null; f.hurtT = .3; opp.hurtT = 0;
            this.fx("floater", (f.x + opp.x) / 2, f.y - 360, "PRESA SPEZZATA!", "#ffffff", 28); sfx.block();
          } else if (dx > 0 && dx < (f.attack === "throw" ? a.range : effectiveRange(a)) && vertOk && !opp.ko &&
              (f.attack !== "throw" || (opp.y >= GROUND - 1 && opp.hurtT <= 0 && opp.dizzyT <= 0))) {
            f.hitDone = true;
            this.applyHit(f, opp, a.dmg, f.attack, meleeHitX(f, opp), f.y - a.hitY);
          }
        }
        if (f.attack) {
          const cancelAt = Math.min(a.dur - .03, a.from + .07);
          if (!(f.buffer && f.attackT >= cancelAt && (f.attackHit || f.attackBlocked) && this.tryChain(f))) {
            if (f.attackT >= a.dur) {
              const wasHit = f.attackHit;
              f.attack = null;
              if (wasHit && f.chainHits > 0 && f.chainHits < 3) {
                f.chainT = .38; f.aiChainTDecided = false;
                if (f.buffer && !chainNext(f, f.buffer)) f.buffer = null;
              } else { f.chainHits = 0; f.lastAttack = null; f.chainT = 0; f.buffer = null; }
            }
          }
        }
      } else {
        let mv = 0;
        if (inp.left) mv -= 1; if (inp.right) mv += 1;
        if (f.crouch || f.tauntT > 0) mv = 0;
        const dashReq = inp.dashP || (f.buffer && f.buffer.action === "dash");
        if (dashReq && grounded && f.dashCd <= 0) {
          const dir = mv !== 0 ? mv : f.facing;
          f.dashT = .18; f.dashCd = .42; f.vx = dir * (dir === f.facing ? 760 : 580);
          if (f.buffer && f.buffer.action === "dash") f.buffer = null;
          this.fx("afterimage", f, f.c.accent, .45); sfx.swing();
        }
        if (f.dashT > 0) {
          f.dashT -= dt; f.trailT -= dt;
          if (f.trailT <= 0) { f.trailT = .035; this.fx("afterimage", f, f.c.accent, .32); }
        } else {
          f.vx = mv * 330 * f.c.speed * (grounded ? (mv * f.facing < 0 ? .75 : 1) : .84); // walkback piu' lento: niente fuga+parata a piena velocita'
        }
        // walkPhase avanzata in step() dallo spostamento effettivo
        // (dopo separazione corpi), non dall'input: vedi sotto.
        const buf = f.buffer;
        if ((inp.jumpP || (buf && buf.action === "jump")) && grounded && !f.crouch) {
          f.vy = -1120 * f.c.jump; f.tauntT = 0; sfx.jump();
          this.fx("sparks", f.x, GROUND, 0xd7dde8, 6, 150);
          if (buf && buf.action === "jump") f.buffer = null;
        }
        if (inp.tauntP && grounded) f.tauntT = .9;
        if (!(f.chainT > 0 && f.buffer && this.tryChain(f))) {
          const act = inp.throwP ? "throw" : inp.superP ? "super" : inp.punchP ? "punch" :
            inp.kickP ? "kick" : inp.specialP ? "special" :
            (f.buffer && ["throw","super","punch","kick","special"].includes(f.buffer.action) ? f.buffer.action : null);
          if (act === "throw" && grounded) this.startAttack(f, "throw");
          else if (act === "super") { if (!this.startAttack(f, "super") && f.buffer?.action === "super") f.buffer = null; }
          else if (act === "punch") this.startAttack(f, !grounded ? "airpunch" : (f.crouch ? "cpunch" : "punch"));
          else if (act === "kick") this.startAttack(f, !grounded ? "airkick" : (f.crouch ? "sweep" : (f.dashT > 0 ? "dashkick" : "kick")));
          else if (act === "special") { if (!this.startAttack(f, "special") && f.buffer?.action === "special" && grounded) f.buffer = null; }
        }
      }
    }
    if (f.hurtT > 0 || f.blockStunT > 0 || f.attack || this.phase !== "fight") {
      if (!f.attack && (grounded || f.hurtT > 0)) f.vx *= Math.pow(PUSHBACK_DECAY, dt);
      if (f.attack && grounded) f.vx *= Math.pow(ATK[f.attack]?.advance ? ADVANCE_DECAY : .001, dt);
    }
    f.prevVy = f.vy;
    f.vy += 2500 * dt;
    f.x += f.vx * dt; f.y += f.vy * dt;
    if (f.y >= GROUND) {
      if (f.prevVy > 520) { f.landT = .16; this.fx("sparks", f.x, GROUND, 0xd7dde8, 8, 170); }
      f.y = GROUND; f.vy = 0;
    }
    f.landT = Math.max(0, f.landT - dt);
    f.x = clamp(f.x, 112, W - 112);
    if (this.mode === "training" && f.side === 1) {
      // Manichino fermo: nessuna deriva da colpi, separazione o fisica.
      f.x = f.homeX; f.y = GROUND; f.vx = 0; f.vy = 0;
      f.attack = null; f.crouch = false; f.blocking = false; f.blockPose = false;
      f.energy = 100;
    }
    f.state = f.ko ? "ko" : f.hurtT > 0 ? "hurt" : f.attack ? f.attack :
      f.tauntT > 0 ? "taunt" : f.y < GROUND - 1 ? "jump" : f.crouch ? "crouch" :
      Math.abs(f.vx) > 25 && grounded ? (f.vx * f.facing < 0 ? "walkback" : "walk") : "idle";
  }

  separate() {
    const [a, b] = this.fighters;
    if (!a || !b || a.ko || b.ko) return;
    if (this.mode === "training") {
      // Il manichino resta fermo: si sposta solo il giocatore.
      b.x = b.homeX; b.y = GROUND; b.vx = 0; b.vy = 0;
      const d = a.x - b.x;
      if (Math.abs(d) < 128 && Math.abs(a.y - b.y) < 190)
        a.x = clamp(b.x + (d >= 0 ? 128 : -128), 112, W - 112);
      return;
    }
    const d = b.x - a.x, min = 128;
    if (Math.abs(d) < min && Math.abs(a.y - b.y) < 190) {
      const push = (min - Math.abs(d)) / 2 * (d >= 0 ? 1 : -1);
      a.x = clamp(a.x - push, 112, W - 112); b.x = clamp(b.x + push, 112, W - 112);
      const rest = min - Math.abs(b.x - a.x);
      if (rest > 0) { if (a.x <= 112) b.x = clamp(b.x + rest, 112, W - 112);
        else if (b.x >= W - 112) a.x = clamp(a.x - rest, 112, W - 112); }
    }
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.delay > 0) {
        p.delay -= dt;
        if (p.delay <= 0) { const a0 = this.fighters[p.owner];
          if (!a0 || a0.ko || a0.hurtT > 0) p.dead = true;
          else { p.x = a0.x + Math.sign(p.vx) * 120; p.y = a0.y - 215; } }
        continue;
      }
      if (p.kind === "colonia" && p.warn > 0) { p.warn -= dt; continue; }
      p.t += dt;
      if (p.kind === "colonia") p.vy += 1500 * dt; // caduta accelerata, rientro atmosferico
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === "tank" && p.shots < (p.maxShots || 1) &&
          this.fighters[p.owner] && this.fighters[p.owner].hurtT <= 0 && !this.fighters[p.owner].ko) {
        p.shotT -= dt;
        if (p.shotT <= 0) {
          p.shotT = .42; p.shots++;
          const shell = { kind:"shell", img:null, x:p.x + Math.sign(p.vx) * 120, y:p.y - 52,
            vx:Math.sign(p.vx) * 980, vy:-40, owner:p.owner, dmg:(p.shellDmg || 10) * (p.scale || 1),
            size:64, scale:1, spin:0, delay:0, t:0, dead:false, sprite:null };
          this.projectiles.push(shell);
          this.fx("projectileSpawn", shell, this.fighters[p.owner]);
          this.fx("sparks", p.x + Math.sign(p.vx) * 200, p.y - 52, 0xffb020, 14, 420); sfx.kick();
        }
      }
      if (p.kind !== "colonia" && Math.random() < dt * 16) this.fx("sparks", p.x, p.y, this.fighters[p.owner].c.accent, 1, 90);
      const def = this.fighters[1 - p.owner], att = this.fighters[p.owner];
      if (p.kind === "colonia" && !p.dead && p.y >= GROUND - 170) {
        // Impatto a terra: danno ad area, shockwave, polvere, shake.
        p.dead = true; this.shake = Math.max(this.shake, 18);
        this.fx("shockwave", p.x, GROUND, 0xff7a30, true);
        this.fx("sparks", p.x, GROUND - 40, 0xffb020, 40, 620);
        this.fx("ring", p.x, GROUND - 120, 0xff5b6a, 260); sfx.ko();
        if (def && !def.ko && Math.abs(p.x - def.x) < 250)
          this.applyHit(att, def, p.dmg * (p.scale || 1), "special", p.x, GROUND - 160);
      }
      if (p.kind !== "colonia" && !p.dead && def && !def.ko && Math.abs(p.x - def.x) < p.size * .42) {
        const top = def.y - (def.crouch ? 195 : 308);
        if (p.y > top && p.y < def.y - 10) {
          p.dead = true;
          this.applyHit(att, def, p.dmg * (p.scale || 1), p.kind === "lettera" ? "lettera" : "special", p.x, p.y, { burst: p.burst });
        }
      }
    }
    const alive = this.projectiles.filter(p => !p.dead && !p.delay && p.kind !== "tank");
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j];
      if (a.owner !== b.owner && Math.abs(a.x - b.x) < 54 && Math.abs(a.y - b.y) < 60) {
        a.dead = b.dead = true;
        this.fx("sparks", (a.x + b.x) / 2, a.y, 0xffffff, 26, 540);
        this.fx("ring", (a.x + b.x) / 2, a.y, 0xffffff, 110); sfx.block();
      }
    }
    for (const p of this.projectiles)
      if (p.dead || p.x < -320 || p.x > W + 320 || p.y > 920) this.fx("projectileDestroy", p);
    this.projectiles = this.projectiles.filter(p => !p.dead && p.x >= -320 && p.x <= W + 320 && p.y <= 920);
  }

  /** Avanza la partita. inputs: [inp0, inp1]. Ritorna "matchEnd" quando finisce. */
  step(dtReal, inputs) {
    let dt = dtReal;
    if (this.hitstop > 0) { this.hitstop -= dtReal; dt *= .07; }
    if (this.slow > 0) { this.slow -= dtReal; dt *= .38; }
    this.time += dt;
    this.shake = Math.max(0, this.shake - dtReal * 34);
    this.flash = Math.max(0, this.flash - dtReal * 1.6);
    for (let i = 0; i < 2; i++) { this.comboT[i] -= dt; if (this.comboT[i] <= 0) this.combo[i] = 0; }
    this.phaseT += dt;
    if (this.phase === "intro") {
      // Intro diretta: ROUND (annunciato in startRound) -> FIGHT!, senza
      // READY intermedio (richiesta Francesco).
      if (this.phaseT > .95 && !this.fightAnnounced) {
        this.fightAnnounced = true;
        this.fx("announce", "FIGHT!"); voice("fight");
      }
      if (this.phaseT > 1.2) { this.phase = "fight"; this.phaseT = 0; }
    } else if (this.phase === "fight") {
      if (this.mode !== "training") {
        this.timer -= dt;
        if (this.timer <= 0) { this.timer = 0; const [a,b] = this.fighters; this.endRound(a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1, false); }
      }
    } else if (this.phase === "roundEnd") {
      if (this.perfect && !this.perfectAnnounced && this.phaseT > 1.4) {
        this.perfectAnnounced = true;
        this.fx("announce", "PERFECT");
      }
      if (this.phaseT > 2.7) {
        if (this.winner >= 0 && this.wins[this.winner] >= 2) {
          this.phase = "matchEnd"; this.phaseT = 0;
          this.fx("announce", "");
          const loser = this.fighters[1 - this.winner], winner = this.fighters[this.winner];
          loser.y = GROUND; loser.vx = loser.vy = 0; winner.vx = winner.vy = 0;
          return "matchEnd";
        }
        this.round++; this.startRound();
      }
    }
    const empty = { left:false,right:false,jump:false,crouch:false,leftP:false,rightP:false,jumpP:false,crouchP:false,
      punchP:false,kickP:false,specialP:false,superP:false,throwP:false,dashP:false,tauntP:false };
    const inp0 = this.phase === "fight" ? inputs[0] : empty;
    // Training: avversario fermo, nessun input/IA che lo muova o attacchi.
    const inp1 = this.mode === "training" ? empty :
      this.phase === "fight" ? inputs[1] : empty;
    if (this.mode === "training") this.fighters.forEach(f => f.energy = 100);
    const prevX = this.fighters.map(f => f.x);
    this.updateFighter(this.fighters[0], this.fighters[1], inp0, dt);
    this.updateFighter(this.fighters[1], this.fighters[0], inp1, dt);
    this.separate();
    // Animazione locomozione dallo spostamento EFFETTIVO del frame
    // (input + pushback + separazione corpi), non dal solo vx: da
    // incrociati la separazione puo' spingere in avanti mentre vx/input
    // dicono indietro, e prima usciva walkback andando avanti.
    this.fighters.forEach((f, i) => {
      if (f.ko || f.hurtT > 0 || f.attack || f.tauntT > 0 || f.crouch ||
          f.y < GROUND - 1) return;
      const effVx = dt > 0 ? (f.x - prevX[i]) / dt : 0;
      f.state = Math.abs(effVx) > 25
        ? (effVx * f.facing < 0 ? "walkback" : "walk") : "idle";
      if (f.state === "walk" || f.state === "walkback")
        // Fase legata ai px realmente percorsi (~42px per unita' di
        // fase): i piedi non pattinano se la velocita' effettiva varia.
        f.walkPhase += ((f.x - prevX[i]) * f.facing) / 42;
    });
    if (this.phase === "fight") this.updateProjectiles(dt);
    return null;
  }
}
