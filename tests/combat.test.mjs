import assert from "node:assert";
import { chainNext, comboScale, hurtDuration, pushback, isPerfectParry, updateDizzyMeter, shouldDizzy,
  MELEE_RANGE_TRIM, effectiveRange, meleeHitX, PUSHBACK_DECAY, ADVANCE_DECAY, chipDamage } from "../src/combat.js";
import { GROUND, PROJ_DAMAGE, ATK, CHARS, DIFFICULTY, specialCost } from "../src/data.js";
import { readFileSync } from "node:fs";
const match = readFileSync(new URL("../src/game/match.js", import.meta.url), "utf8");

let n = 0;
const check = (name, cond) => { assert.ok(cond, name); console.log("OK  " + name); n++; };
const F = (attack, chainHits, y = GROUND) => ({ attack, lastAttack: attack, chainHits, y });
const B = (action, crouch = false) => ({ action, crouch });

check("F-F", chainNext(F("punch",1), B("punch")) === "punch2");
check("F-F-G", chainNext(F("punch2",2), B("kick")) === "finisher");
check("F-F-F", chainNext(F("punch2",2), B("punch")) === "punch3");
check("F-G", chainNext(F("punch",1), B("kick")) === "kick2");
check("G-F", chainNext(F("kick",1), B("punch")) === "retreatpunch");
check("S+F-S+F", chainNext(F("cpunch",1), B("punch",true)) === "cpunch2");
check("S+F-S+F-S+G", chainNext(F("cpunch2",2), B("kick",true)) === "lowfinisher");
check("S+F-F", chainNext(F("cpunch",1), B("punch")) === "punch");
check("F-F-H", chainNext(F("punch2",2), B("special")) === "special");
check("F-F-U super", chainNext(F("punch2",2), B("super")) === "super");
check("salto+G-F in aria", chainNext(F("airkick",1,GROUND-200), B("punch")) === "airpunch");
check("spazzata-F", chainNext(F("sweep",1), B("punch")) === "retreatpunch");
check("niente chain a vuoto", chainNext(F("punch",0), B("punch")) === null);
check("niente quarto colpo", chainNext(F("finisher",3), B("punch")) === null);
check("scaling 100/85/70/55", comboScale(0)===1 && comboScale(1)===.85 && comboScale(2)===.7 && comboScale(9)===.55);
check("hitstun pesante > leggero", hurtDuration("finisher") > hurtDuration("punch"));
check("pushback finisher > pugno", pushback("finisher") > pushback("punch"));
check("parata perfetta entro finestra", isPerfectParry({blocking:true,backTapAt:10,parryUsed:false},10.07));
check("parata tenuta non è perfetta", !isPerfectParry({blocking:true,backTapAt:10,parryUsed:false},10.6));
check("parata perfetta una volta sola", !isPerfectParry({blocking:true,backTapAt:10,parryUsed:true},10.05));
const diz = { hp: 80, dizzyT: 0, dmgWindow: 40 };
updateDizzyMeter(diz, 1);
check("stordimento decade", diz.dmgWindow === 34 && !shouldDizzy(diz, 5));
check("super sciascillo ~32 non 60", PROJ_DAMAGE.sciascillo.super === 32);
check("super bilanciate", Object.values(PROJ_DAMAGE).every(d => d.super >= 8 && d.super <= 32));
check("Momo speciale 1 colpo, super 2", PROJ_DAMAGE.momo.special === 12 && PROJ_DAMAGE.momo.super === 26);

check("range effettiva melee = nominale -30px", MELEE_RANGE_TRIM === 30 &&
  effectiveRange(ATK.punch) === ATK.punch.range - 30 &&
  effectiveRange(ATK.kick) === ATK.kick.range - 30 && effectiveRange(null) === 0);
check("scintille sul bordo difensore (def.x - facing*40)",
  meleeHitX({ facing: 1 }, { x: 700 }) === 660 &&
  meleeHitX({ facing: -1 }, { x: 500 }) === 540 &&
  match.includes("meleeHitX(f, opp)") && match.includes("effectiveRange(a)"));
check("decadimenti pushback/advance corti anti-pattinamento",
  PUSHBACK_DECAY < .0001 && ADVANCE_DECAY < .02 &&
  match.includes("Math.pow(PUSHBACK_DECAY, dt)") &&
  match.includes("ADVANCE_DECAY : .001"));
check("walkPhase ancorata alla distanza percorsa",
  match.includes("f.walkPhase += ((f.x - prevX[i]) * f.facing) / 42"));
check("niente floater nome mossa/super duplicati della fascia speciale",
  !/floater[^\n]*(NON INDULGIAMO|RENAULT FT!|COMETA ROSSA|LETTERA MINATORIA|RESTAURO|COLONIA|NOBU!)/.test(match) &&
  !match.includes("f.c.super.toUpperCase()") &&
  match.includes('this.fx("specialBanner", f, kind === "super")'));
check("annunci non sovrapposti: FIGHT a .95s, fase a 1.2s, PERFECT a 1.4s dopo K.O.",
  match.includes("this.phaseT > .95") && match.includes("this.phaseT > 1.2") &&
  match.includes("this.phaseT > 1.4"));

check("chip zero sui leggeri, presente su heavy/special/super",
  chipDamage(6,"punch")===0 && chipDamage(5,"cpunch2")===0 &&
  chipDamage(10,"kick")>=1 && chipDamage(18,"special")>=2 && chipDamage(1,"lettera")===0);
check("niente stun da singola super, solo accumulo",
  !shouldDizzy({hp:80,dmgWindow:30},32) && shouldDizzy({hp:80,dmgWindow:42},5));
check("bilanciamento: sciascillo 106hp/1.06, Bass 100hp, Ciel 10/18, Enigmimmo super 14",
  CHARS[0].maxHp===106 && CHARS[0].power===1.06 && CHARS[1].maxHp===100 &&
  PROJ_DAMAGE.ciel.special===10 && PROJ_DAMAGE.ciel.super===18 &&
  PROJ_DAMAGE.enigmimmo.super===14);
check("costo speciale ridotto Enigmimmo/Ciel, aggression IA alzata",
  specialCost(CHARS[4])===20 && specialCost(CHARS[5])===20 && specialCost(CHARS[0])===25 &&
  DIFFICULTY.normale.aggression===.7 && DIFFICULTY.facile.aggression===.55);
check("throw range 165 startup 9f, energia iniziale 10, walkback x.75",
  ATK.throw.range===165 && Math.round(ATK.throw.from*60)===9 &&
  match.includes("energy: 10") && match.includes("mv * f.facing < 0 ? .75"));
check("cpucpu escluso da dmgTaken e dmgDealt (simmetrico)",
  (match.match(/mode !== "cpucpu"/g)||[]).length>=2);

console.log(`\n${n} TEST REGOLE SUPERATI`);
