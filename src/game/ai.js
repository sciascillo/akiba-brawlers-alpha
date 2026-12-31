// IA: probabilità al secondo (mai per-frame), decisione chain unica.
import { GROUND, DIFFICULTY, specialCost, SUPER_COST } from "../data.js?v=2.3.4";
const rnd = (a, b) => a + Math.random() * (b - a);

export function aiInput(f, opp, dt, difficulty, projectiles) {
  const diff = DIFFICULTY[difficulty];
  f.aiT -= dt;
  const dist = Math.abs(opp.x - f.x), dir = opp.x > f.x ? 1 : -1;
  if (f.aiT <= 0) {
    f.aiT = rnd(.24, .5) / diff.aggression;
    const r = Math.random();
    if (dist > 620) f.aiPlan = r < .72 ? "approach" : (r < .88 ? "special" : "jumpin");
    else if (dist > 330) f.aiPlan = r < .6 ? "approach" : (r < .78 ? "special" : (r < .9 ? "jumpin" : "retreat"));
    else if (dist > 215) f.aiPlan = r < .72 ? "approach" : (r < .86 ? "retreat" : "jumpin");
    else { const atk = .42 * diff.aggression; f.aiPlan = r < atk ? "attack" : (r < atk + .18 ? "block" : (r < atk + .34 ? "retreat" : (r < atk + .34 + .14 * diff.aggression ? "lowattack" : (r < atk + .44 + .14 * diff.aggression ? "throw" : "block")))); }
    if (opp.attack && dist < 280 && Math.random() < diff.react) f.aiPlan = "block";
    if (projectiles.some(p => p.owner !== f.side && Math.abs(p.x - f.x) < 320) && Math.random() < .55)
      f.aiPlan = Math.random() < .6 ? "block" : "jumpin";
    if (f.energy >= 50 && dist > 300 && Math.random() < .18 * diff.aggression) f.aiPlan = "super";
    // Crouch-block deciso UNA volta per piano, non a ogni frame: prima
    // Math.random() in held crouch alternava crouch/walkback frame a
    // frame ("si abbassa e lampeggia" in CPU vs CPU).
    f.aiBlockCrouch = Math.random() < .3;
  }
  const held = { left:false, right:false, jump:false, crouch:false };
  const press = new Set();
  const toward = dir > 0 ? "right" : "left", away = dir > 0 ? "left" : "right";
  const perSec = rate => Math.random() < 1 - Math.exp(-rate * dt);
  const out = () => ({ left:held.left, right:held.right, jump:held.jump, crouch:held.crouch,
    leftP:false, rightP:false, jumpP:press.has("jump"), crouchP:false,
    punch:false, kick:false, special:false, super:false, throw:false, dash:false, taunt:false, tauntP:false,
    punchP:press.has("punch"), kickP:press.has("kick"), specialP:press.has("special"),
    superP:press.has("super"), throwP:press.has("throw"), dashP:press.has("dash") });

  // Chain in combo: una sola decisione per colpo confermato.
  if (!f.buffer && f.attack && f.attackHit && f.chainHits > 0 && f.chainHits < diff.maxChain && !f.aiChainDecided) {
    f.aiChainDecided = true;
    if (Math.random() < diff.chain) {
      const cur = f.attack; let opts = [];
      if (cur === "punch") opts = ["punch","punch","kick","special"];
      else if (cur === "punch2") opts = ["kick","kick","punch","special","super"];
      else if (cur === "cpunch") opts = ["cpunch","punch","lowkick"];
      else if (cur === "cpunch2") opts = ["lowkick"];
      else if (cur === "kick2") opts = ["punch","special","super"];
      else if (cur === "sweep") opts = ["kick","special"];
      else if (["kick","dashkick"].includes(cur)) opts = ["punch","special"];
      else if (cur === "airkick" || cur === "airpunch") opts = ["kick","punch"];
      if (f.energy < specialCost(f.c)) opts = opts.filter(o => o !== "special");
      if (f.energy < SUPER_COST) opts = opts.filter(o => o !== "super");
      if (opts.length) {
        const pick = opts[Math.floor(Math.random() * opts.length)];
        if (pick === "lowkick") { held.crouch = true; press.add("kick"); }
        else if (cur === "cpunch" && pick === "punch") press.add("punch");
        else if (cur === "cpunch" && pick === "cpunch") { held.crouch = true; press.add("punch"); }
        else press.add(pick);
        return out();
      }
    }
  }
  if (!f.buffer && !f.attack && f.chainT > 0 && f.chainHits > 0 && f.chainHits < diff.maxChain && f.hurtT <= 0 && !f.aiChainTDecided) {
    f.aiChainTDecided = true;
    if (Math.random() < diff.chain) { press.add(f.lastAttack === "punch2" ? "kick" : "punch"); return out(); }
  }
  if (f.aiPlan === "approach") {
    held[toward] = true;
    if (dist > 140 && dist < 210 && !f.attack && f.hurtT <= 0 && perSec(.35 * diff.aggression)) press.add("kick");
    if (dist > 430 && perSec(.25 * diff.aggression)) press.add("dash");
  } else if (f.aiPlan === "retreat") held[away] = true;
  else if (f.aiPlan === "block") { held[away] = true;
    if (f.aiBlockCrouch === undefined) f.aiBlockCrouch = Math.random() < .3;
    if (f.aiBlockCrouch) held.crouch = true; }
  else if (f.aiPlan === "jumpin") {
    held[toward] = true;
    if (f.y >= GROUND - 1 && perSec(2.2)) press.add("jump");
    if (f.y < GROUND - 60 && dist < 300 && perSec(3 * diff.aggression)) press.add("kick");
  } else if (["attack","lowattack","throw"].includes(f.aiPlan)) {
    if (dist > 215) held[toward] = true;
    else if (!f.attack && f.hurtT <= 0) {
      if (f.aiPlan === "throw" && dist < 150) press.add("throw");
      else if (f.aiPlan === "lowattack") { held.crouch = true; press.add(Math.random() < .5 ? "punch" : "kick"); }
      else press.add(dist > 185 ? "kick" : (Math.random() < .56 ? "punch" : "kick"));
      f.aiPlan = "approach"; f.aiT = rnd(.4, .7) / diff.aggression; // cooldown post-attacco ridotto ~1/3 (meta' secca + aggression .7 = KO Normale in 25s in simulazione)
    }
  } else if (f.aiPlan === "special" || f.aiPlan === "super") {
    const need = f.aiPlan === "super" ? SUPER_COST : specialCost(f.c);
    if (f.energy >= need && !f.attack && f.hurtT <= 0) { press.add(f.aiPlan); f.aiPlan = "approach"; f.aiT = rnd(.5, .9); }
    else held[toward] = true;
  }
  return out();
}
