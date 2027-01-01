// Regole pure di combattimento: niente Phaser, niente DOM. Testate in tests/.
import { GROUND } from "./data.js?v=2.3.7";

export const CHAIN_SCALING = [1, .85, .7, .55];
export const comboScale = chainHits => CHAIN_SCALING[Math.min(chainHits, 3)];

export function chainNext(f, buf) {
  if (!buf || f.chainHits <= 0 || f.chainHits >= 3) return null;
  const cur = f.attack || f.lastAttack;
  if (!cur) return null;
  const a = buf.action;
  if (a === "special" || a === "super") {
    return ["punch","punch2","cpunch","cpunch2","kick","kick2","dashkick","sweep","retreatpunch"].includes(cur) ? a : null;
  }
  if (a === "punch" && buf.crouch) return (cur === "cpunch" && f.chainHits === 1) ? "cpunch2" : null;
  if (a === "kick" && buf.crouch) {
    if (cur === "cpunch2" && f.chainHits === 2) return "lowfinisher";
    if (cur === "cpunch" && f.chainHits === 1) return "sweep";
    return null;
  }
  if (a === "punch") {
    if (cur === "punch" && f.chainHits === 1) return "punch2";
    if (cur === "punch2" && f.chainHits === 2) return "punch3";
    if (cur === "cpunch" && f.chainHits === 1) return "punch";
    if (["kick","dashkick","sweep"].includes(cur) && f.chainHits === 1) return "retreatpunch";
    if (["airkick","airpunch"].includes(cur) && f.chainHits === 1) return f.y < GROUND - 1 ? "airpunch" : "punch";
    return null;
  }
  if (a === "kick") {
    if (cur === "punch" && f.chainHits === 1) return "kick2";
    if (cur === "punch2" && f.chainHits === 2) return "finisher";
    if (cur === "punch" && f.chainHits === 2) return "finisher";
    if (cur === "airpunch" && f.chainHits === 1) return f.y < GROUND - 1 ? "airkick" : "kick2";
    if (cur === "airkick" && f.chainHits === 1) return f.y < GROUND - 1 ? "airkick" : "finisher";
    if (cur === "sweep" && f.chainHits === 1) return "finisher";
    return null;
  }
  return null;
}

export const HEAVY = new Set(["kick","kick2","dashkick","finisher","lowfinisher","sweep","throw","super"]);
export const isHeavy = kind => HEAVY.has(kind);
export const isProjectileKind = kind => ["special","super","lettera"].includes(kind);

export function hurtDuration(kind) {
  if (["finisher","lowfinisher","throw"].includes(kind)) return .5;
  if (isHeavy(kind)) return .42;
  if (kind === "special") return .34;
  if (kind === "super") return .44;
  return .3;
}

export function pushback(kind) {
  if (kind === "finisher") return 520;
  if (kind === "throw") return 560;
  if (kind === "lowfinisher") return 420;
  if (["kick","sweep","dashkick","kick2"].includes(kind)) return 460;
  if (isProjectileKind(kind)) return 300;
  if (["punch2","cpunch2","punch3"].includes(kind)) return 210;
  return 260;
}

/** Portata effettiva melee: ~30px in meno della range nominale, cosi'
 *  il colpo non connette a vuoto oltre il bordo del difensore. */
export const MELEE_RANGE_TRIM = 30;
export const effectiveRange = atk => Math.max(0, (atk?.range || 0) - MELEE_RANGE_TRIM);
/** Punto d'impatto melee: bordo del difensore rivolto all'attaccante. */
export const meleeHitX = (att, def) => def.x - att.facing * 40;
/** Decadimenti vx (base esponenziale al secondo): corti, anti-pattinamento.
 *  Pushback/blockstun e advance degli attacchi si fermano prima. */
export const PUSHBACK_DECAY = .00002;
export const ADVANCE_DECAY = .004;

/** Parata perfetta: tocco indietro appena prima dell'impatto, una volta sola. */
export function isPerfectParry(def, now) {
  return def.blocking && def.backTapAt !== undefined && now - def.backTapAt <= .08 && !def.parryUsed;
}

/** Stordimento: accumulo con decadimento temporale, non cumulativo per sempre. */
export function updateDizzyMeter(def, dt) {
  if (def.dizzyT <= 0) def.dmgWindow = Math.max(0, def.dmgWindow - 6 * dt);
}
export function shouldDizzy(def, realDamage) {
  // Niente stun da singola super: conta solo l'accumulo nella finestra,
  // uguale per mosse multi-hit e a colpo singolo.
  return def.hp > 0 && def.dmgWindow >= 42;
}
/** Chip damage in parata: zero sui leggeri normali, solo heavy/special/super. */
export const LIGHT_KINDS = new Set(["punch","punch2","punch3","cpunch","cpunch2","retreatpunch","airpunch"]);
export function chipDamage(dmg, kind) {
  if (LIGHT_KINDS.has(kind)) return 0;
  const chip = Math.round(dmg * .12);
  return dmg >= 8 ? Math.max(1, chip) : chip;
}
