// Simulazione headless della logica Match (niente Phaser, niente DOM).
import assert from "node:assert";
import { Match } from "../src/game/match.js";
import { aiInput } from "../src/game/ai.js";
import { emptyInput, invertInput } from "../src/input.js";

let n = 0;
const check = (name, cond) => { assert.ok(cond, name); console.log("OK  " + name); n++; };
const DT = 1 / 60;
function run(match, seconds, inputFn) {
  let result = null;
  for (let t = 0; t < seconds; t += DT) {
    result = match.step(DT, inputFn(match, t)) || result;
    for (const f of match.fighters)
      assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.hp), "NaN in fighter");
  }
  return result;
}
const idle = () => [emptyInput(), emptyInput()];
function fresh(mode = "cpu", chosen = [0, 1], hooks = {}) {
  const m = new Match({ mode, difficulty: "normale", chosen, hooks });
  m.startRound();
  run(m, 1.2, idle); // intro -> fight
  assert.equal(m.phase, "fight");
  return m;
}
function press(inp, action) { const o = { ...emptyInput(), ...inp }; o[action + "P"] = true; return o; }

// Avvio e pugno a segno
{
  const m = fresh();
  m.fighters[0].x = 500; m.fighters[1].x = 640;
  const hp0 = m.fighters[1].hp;
  run(m, .1, () => [press({}, "punch"), emptyInput()]);
  run(m, .6, idle);
  check("pugno colpisce", m.fighters[1].hp < hp0);
}
// Combo bufferizzata F-F-G
{
  const m = fresh();
  m.fighters[0].x = 500; m.fighters[1].x = 630;
  const hp0 = m.fighters[1].hp;
  let t = 0;
  run(m, 1.6, () => {
    t += DT;
    const inp = emptyInput();
    if (Math.abs(t - DT) < 1e-9) inp.punchP = true;
    if (Math.abs(t - .22) < DT / 2) inp.punchP = true;
    if (Math.abs(t - .45) < DT / 2) inp.kickP = true;
    inp.right = true;
    return [inp, emptyInput()];
  });
  const dmg = hp0 - m.fighters[1].hp;
  check(`combo F-F-G bufferizzata (${dmg} danni)`, dmg >= 15);
}
// Avanti+calcio = calcio normale, dash+calcio = dashkick
{
  const m = fresh();
  m.fighters[0].x = 400; m.fighters[1].x = 900;
  run(m, .05, () => [{ ...emptyInput(), right: true, kickP: true }, emptyInput()]);
  check("avanti+calcio normale", m.fighters[0].attack === "kick");
  const m2 = fresh();
  m2.fighters[0].x = 400; m2.fighters[1].x = 900;
  run(m2, .05, () => [{ ...emptyInput(), right: true, dashP: true }, emptyInput()]);
  run(m2, .05, () => [press({}, "kick"), emptyInput()]);
  check("dash+calcio = dashkick", m2.fighters[0].attack === "dashkick");
}
// Presa e presa spezzata
{
  const m = fresh();
  m.fighters[0].x = 500; m.fighters[1].x = 620;
  const hp0 = m.fighters[1].hp;
  run(m, .1, () => [press({}, "throw"), emptyInput()]);
  run(m, .8, idle);
  check("presa colpisce", m.fighters[1].hp < hp0);
  const m2 = fresh();
  m2.fighters[0].x = 500; m2.fighters[1].x = 620;
  const hp1 = m2.fighters[1].hp;
  run(m2, .1, () => [press({}, "throw"), press({}, "throw")]);
  run(m2, .8, idle);
  check("presa spezzata col tempismo", m2.fighters[1].hp === hp1);
}
// Parata tenuta: solo chip, niente KO
{
  const m = fresh();
  m.fighters[0].x = 500; m.fighters[1].x = 640;
  m.fighters[1].hp = 3;
  run(m, .1, () => [press({}, "kick"), { ...emptyInput(), left: false, right: true }]);
  run(m, .8, () => [emptyInput(), { ...emptyInput(), right: true }]);
  check("chip in parata non uccide", m.fighters[1].hp >= 1 && m.phase === "fight");
}
// Super sciascillo ~32 danni
{
  const m = fresh("cpu", [0, 1]);
  m.fighters[0].x = 300; m.fighters[1].x = 760;
  m.fighters[0].energy = 100; m.fighters[1].hp = 100;
  run(m, .1, () => [press({}, "super"), emptyInput()]);
  run(m, 2.2, idle);
  const dmg = 100 - m.fighters[1].hp;
  check(`super sciascillo bilanciata (${dmg} danni)`, dmg >= 20 && dmg <= 40);
}
// Speciale Momo: Renault FT (contatto 2 + un colpo da 10), niente
// sostituzione con sciascillo/cartucce come quando era bloccata.
{
  const kinds = [];
  const m = fresh("cpu", [3, 1], { projectileSpawn: p => kinds.push(p.kind + "/" + p.img) });
  check("Momo in partita davvero (non risolta a sciascillo)",
    m.fighters[0].c.id === "momo");
  m.fighters[0].x = 300; m.fighters[1].x = 820;
  m.fighters[0].energy = 100;
  run(m, .1, () => [press({}, "special"), emptyInput()]);
  run(m, 3, idle);
  check("speciale Momo: carro + 1 colpo, danno totale 13",
    kinds.join() === "tank/renault-ft,shell/null" && 100 - m.fighters[1].hp === 13);
}
// Super Momo: carro + due colpi da 12. Enigmimmo: lettera 1 + confusione
// 3s, super 8 + confusione; comandi invertiti umano e CPU.
{
  const kinds = [];
  const m = fresh("2p", [3, 4], { projectileSpawn: p => kinds.push(p.kind) });
  m.fighters[0].x = 300; m.fighters[1].x = 820; m.fighters[0].energy = 100;
  const hp0 = m.fighters[1].hp;
  run(m, .1, () => [press({}, "super"), emptyInput()]);
  run(m, 3.5, idle);
  check("super Momo: carro + 2 colpi (danno 29 con power)",
    kinds.join() === "tank,shell,shell" && hp0 - m.fighters[1].hp === 29);
}
{
  const kinds = [];
  const m = fresh("2p", [4, 1], { projectileSpawn: p => kinds.push(p.kind + "/" + p.img) });
  check("Enigmimmo in partita davvero", m.fighters[0].c.id === "enigmimmo");
  m.fighters[0].x = 300; m.fighters[1].x = 820; m.fighters[0].energy = 100;
  let confuseMax = 0;
  run(m, .1, () => [press({}, "special"), emptyInput()]);
  run(m, 1.2, (mm) => { confuseMax = Math.max(confuseMax, mm.fighters[1].confuseT); return idle(); });
  check("speciale Enigmimmo: lettera, 1 danno, confusione 3s",
    kinds.join() === "lettera/lettera" && 100 - m.fighters[1].hp === 1 && confuseMax > 2.9);
  const inp = invertInput({ ...emptyInput(), left: true, jump: true, punchP: true, specialP: true });
  check("confusione inverte sinistra/salto/pugno/speciale",
    inp.right && !inp.left && inp.crouch && !inp.jump && inp.kickP && !inp.punchP &&
    inp.superP && !inp.specialP);
  run(m, 3.2, idle);
  check("confusione finisce dopo 3s", m.fighters[1].confuseT <= 0);
  m.fighters[0].x = 300; m.fighters[1].x = 820; m.fighters[0].energy = 100;
  const hp1 = m.fighters[1].hp; confuseMax = 0;
  run(m, .1, () => [press({}, "super"), emptyInput()]);
  run(m, 1.2, (mm) => { confuseMax = Math.max(confuseMax, mm.fighters[1].confuseT); return idle(); });
  check("super Enigmimmo potenziata: 14 danni + confusione 3s",
    hp1 - m.fighters[1].hp === 14 && confuseMax > 2.9);
}
// Speciali/super di tutti e 6: spawn con kind/img propri, danno > 0.
{
  const expected = { sciascillo: "cart", bass: "emil", zechs: "zaku",
    momo: "tank", enigmimmo: "lettera", ciel: "nobu" };
  for (const ci of [0, 1, 2, 3, 4, 5]) for (const kind of ["special", "super"]) {
    const kinds = [];
    const m = fresh("2p", [ci, 1], { projectileSpawn: p => kinds.push(p.kind) });
    m.fighters[0].x = 300; m.fighters[1].x = 820; m.fighters[0].energy = 100;
    const hp0 = m.fighters[1].hp;
    run(m, .1, () => [press({}, kind), emptyInput()]);
    run(m, 3.5, idle);
    const expKind = (m.fighters[0].c.id === "zechs" && kind === "super") ? "colonia" : expected[m.fighters[0].c.id];
    check(`${m.fighters[0].c.id} ${kind}: spawn ${expKind} e danno`,
      kinds[0] === expKind && m.fighters[1].hp < hp0);
  }
}
// Zechs walkback: stato, spostamento e fase coerenti (indietreggia
// guardando l'avversario, facing mai girato, frame walkback in ordine).
{
  const m = fresh("2p", [2, 1]);
  const [a, b] = m.fighters;
  a.x = 600; b.x = 900; a.facing = 1;
  const x0 = a.x, states = new Set(), facings = new Set();
  let phase0 = a.walkPhase;
  for (let i = 0; i < 60; i++) {
    m.step(DT, [{ ...emptyInput(), left: true }, emptyInput()]);
    states.add(a.state); facings.add(a.facing);
  }
  check("Zechs walkback: indietreggia, facing verso avversario, fase cala",
    a.x < x0 - 200 && states.size === 1 && states.has("walkback") &&
    facings.size === 1 && facings.has(1) && a.walkPhase < phase0);
  const m2 = fresh("2p", [1, 2]);
  const z = m2.fighters[1];
  z.x = 680; m2.fighters[0].x = 380; z.facing = -1;
  const zx0 = z.x, zStates = new Set(), zFacings = new Set();
  for (let i = 0; i < 60; i++) {
    m2.step(DT, [emptyInput(), { ...emptyInput(), right: true }]);
    zStates.add(z.state); zFacings.add(z.facing);
  }
  check("Zechs walkback lato destro: indietreggia a destra, facing -1",
    z.x > zx0 + 200 && zStates.size === 1 && zStates.has("walkback") &&
    zFacings.size === 1 && zFacings.has(-1));
}
// Speciale/super: fascia nome per entrambi i lati, effetti super intatti
{
  const banners = [], floaters = [];
  const hooks = {
    specialBanner: (f, isSuper) => banners.push([f.side, isSuper]),
    floater: (...args) => floaters.push(args),
  };
  const m = fresh("cpu", [0, 2], hooks);
  m.fighters.forEach(f => f.energy = 100);
  check("speciale P1 avvia fascia nome", m.startAttack(m.fighters[0], "special"));
  m.fighters[0].attack = null;
  check("super CPU/P2 avvia fascia nome", m.startAttack(m.fighters[1], "super"));
  check("fascia speciale+super senza cut-in occhi",
    JSON.stringify(banners) === JSON.stringify([[0, false], [1, true]]));
  check("super mantiene flash/rallentamento, niente floater nome duplicato",
    m.flash >= .5 && m.slow >= .35 && !floaters.some(a => String(a[2]).includes("IMPATTO DELLA COLONIA")));
}
// Allenamento: avversario fermo, niente KO, vita ricarica a zero,
// ultra sempre 100% (anche dopo speciale/ultra).
{
  const m = fresh("training", [0, 1]);
  const dummy = m.fighters[1], homeX = dummy.x;
  m.fighters[0].x = 500;
  dummy.hp = 2;
  // Input avversario ostile ignorato: niente movimento/attacco.
  run(m, .5, () => [emptyInput(),
    { ...emptyInput(), left: true, punchP: true, kickP: true, superP: true }]);
  check("allenamento avversario fermo e non attacca",
    dummy.x === homeX && dummy.y === 628 && !dummy.attack && m.fighters[0].hp === m.fighters[0].c.maxHp);
  m.fighters[0].x = 800;
  run(m, .1, () => [press({}, "kick"), emptyInput()]);
  run(m, 1, idle);
  check("allenamento senza KO: vita ricaricata a zero, manichino fermo",
    m.phase === "fight" && dummy.hp === dummy.c.maxHp && !dummy.ko &&
    dummy.x === homeX && dummy.y === 628);
  check("allenamento ultra 100% a inizio", m.fighters.every(f => f.energy === 100));
  check("allenamento speciale non consuma ultra", m.startAttack(m.fighters[0], "special") &&
    m.fighters[0].energy === 100);
  m.fighters[0].attack = null;
  check("allenamento ultra non consuma energia", m.startAttack(m.fighters[0], "super") &&
    m.fighters[0].energy === 100 && dummy.energy === 100);
  run(m, 1, idle);
  check("allenamento ultra resta 100% nel tempo",
    m.fighters.every(f => f.energy === 100) && dummy.x === homeX);
  // Danno lento: niente rigenerazione graduale, ricarica solo a zero.
  m.projectiles = []; m.fighters[0].attack = null; dummy.hp = 50; run(m, 1, idle);
  check("allenamento vita non si rigenera gradualmente", dummy.hp === 50);
}
// CPU Normale contro parata tenuta: nessun KO in 20 s
{
  const m = fresh("cpu", [0, 1]);
  run(m, 20, (mm) => [{ ...emptyInput(), left: true },
    aiInput(mm.fighters[1], mm.fighters[0], DT, "normale", mm.projectiles)]);
  check(`CPU Normale vs parata tenuta (hp ${Math.round(m.fighters[0].hp)})`,
    m.fighters[0].hp > 0 && m.phase === "fight");
}
// CPU vs CPU 45 s senza NaN e con progresso
{
  const m = fresh("cpucpu", [2, 4]);
  run(m, 45, (mm) => [
    aiInput(mm.fighters[0], mm.fighters[1], DT, "normale", mm.projectiles),
    aiInput(mm.fighters[1], mm.fighters[0], DT, "normale", mm.projectiles)]);
  check("CPU vs CPU 45s stabile", m.fighters.every(f => Number.isFinite(f.hp)));
}

// Stordimento non si riattiva mentre già stordito
{
  const m = fresh();
  const [a, b] = m.fighters;
  a.x = 500; b.x = 640; b.dizzyT = 1.0; b.dmgWindow = 41;
  m.applyHit(a, b, 20, "kick", 600, 400);
  check("stordimento non riattivato da stordito", b.dizzyT <= 1.0);
}
// Presa non prende avversario in aria né in hitstun
{
  const m = fresh();
  m.fighters[0].x = 500; m.fighters[1].x = 620; m.fighters[1].y = 628 - 160; m.fighters[1].vy = 0;
  const hp0 = m.fighters[1].hp;
  run(m, .1, () => [press({}, "throw"), emptyInput()]);
  run(m, .5, idle);
  check("presa a vuoto contro avversario in aria", m.fighters[1].hp === hp0);
  const m2 = fresh();
  m2.fighters[0].x = 500; m2.fighters[1].x = 620; m2.fighters[1].hurtT = .5;
  const hp1 = m2.fighters[1].hp;
  run(m2, .1, () => [press({}, "throw"), emptyInput()]);
  run(m2, .5, idle);
  check("presa non comboa in hitstun", m2.fighters[1].hp === hp1);
}
// Timer a pari vita: pareggio, nessun punto round
{
  const m = fresh();
  m.fighters[0].hp = m.fighters[1].hp = 50; m.timer = .01;
  run(m, .2, idle);
  check("pareggio a tempo scaduto", m.phase === "roundEnd" && m.winner === -1 && m.wins[0] === 0 && m.wins[1] === 0);
  run(m, 4, idle);
  check("dopo pareggio si riparte dal round successivo", m.round === 2 && m.phase === "fight");
}
// Buffer premuto presto nel calcio arriva al cancel
{
  const m = fresh();
  m.fighters[0].x = 500; m.fighters[1].x = 660;
  const hp0 = m.fighters[1].hp;
  let t = 0;
  run(m, 1.4, () => {
    t += DT; const inp = emptyInput();
    if (t < DT * 1.5) inp.kickP = true;
    if (Math.abs(t - .05) < DT / 2) inp.punchP = true;
    inp.right = true;
    return [inp, emptyInput()];
  });
  check("buffer precoce nel calcio chaina (G-F)", hp0 - m.fighters[1].hp >= 12);
}
// Cartucce ritardate cancellate se interrotto
{
  const m = fresh("cpu", [0, 1]);
  m.fighters[0].x = 300; m.fighters[1].x = 900; m.fighters[0].energy = 100;
  run(m, .1, () => [press({}, "special"), emptyInput()]);
  run(m, .35, idle); // spawn avvenuto, cartucce in delay
  m.fighters[0].hurtT = .6; // interrotto
  run(m, 1.2, idle);
  check("cartucce in delay cancellate da interruzione (solo la prima in volo colpisce)", m.fighters[1].hp >= m.fighters[1].c.maxHp - 7);
}
// Separazione all'angolo mantiene distanza minima
{
  const m = fresh();
  m.fighters[0].x = 112; m.fighters[1].x = 150;
  m.separate();
  check("separazione all'angolo", Math.abs(m.fighters[1].x - m.fighters[0].x) >= 112);
}
// Energia insufficiente: un solo avviso, niente spam dal buffer
{
  let floaters = 0;
  const m = new Match({ mode: "cpu", difficulty: "normale", chosen: [0, 1],
    hooks: { floater: () => floaters++ } });
  m.startRound(); run(m, 1.2, idle);
  m.fighters[0].energy = 0;
  run(m, DT, () => [press({}, "special"), emptyInput()]);
  run(m, .6, idle);
  check("avviso energia una volta sola", floaters === 1);
}

// Presa affidabile da distanza ravvicinata sensata (175px, oltre la separazione 112)
{
  const m = fresh();
  m.fighters[0].x = 500; m.fighters[1].x = 675;
  const hp0 = m.fighters[1].hp;
  run(m, .1, () => [press({}, "throw"), emptyInput()]);
  run(m, .8, idle);
  check("presa a segno da 175px", m.fighters[1].hp < hp0);
}
// CPU Normale contro parata intermittente (70% del tempo): nessun KO in 20 s
{
  const m = fresh("cpu", [0, 1]);
  let t = 0;
  run(m, 20, (mm) => { t += DT;
    return [{ ...emptyInput(), left: (t % 1) < .7 },
      aiInput(mm.fighters[1], mm.fighters[0], DT, "normale", mm.projectiles)]; });
  check(`CPU Normale vs parata 70% (hp ${Math.round(m.fighters[0].hp)})`,
    m.fighters[0].hp > 0 && m.phase === "fight");
}

// CPU Normale contro difensore a tocchi (parata/indietro 50%, niente attacchi):
// niente KO in 25 s; IA piu' aggressiva (tuning): soglia 30% vita a 20 s
{
  // 3 prove aggregate: l'IA usa Math.random, una singola run e' rumorosa.
  let hp20Sum = 0, koCount = 0, maxHp = 0;
  for (let trial = 0; trial < 3; trial++) {
    const m = fresh("cpu", [0, 1]);
    maxHp = m.fighters[0].c.maxHp;
    let t = 0, hp20 = null;
    run(m, 25, (mm) => { t += DT;
      if (hp20 === null && t >= 20) hp20 = mm.fighters[0].hp;
      return [{ ...emptyInput(), left: (t % .8) < .4 },
        aiInput(mm.fighters[1], mm.fighters[0], DT, "normale", mm.projectiles)]; });
    hp20Sum += hp20; if (m.fighters[0].hp <= 0) koCount++;
  }
  check(`CPU Normale vs difensore a tocchi 50% (hp20 medio ${Math.round(hp20Sum/3)}/${maxHp}, KO ${koCount}/3)`,
    hp20Sum / 3 >= maxHp * .3 && koCount <= 1);
}
// Ordine difficoltà: Facile più lenta/debole, Difficile resta cattiva
{
  const { DIFFICULTY } = await import("../src/data.js");
  check("difficoltà in ordine Facile<Normale<Difficile",
    DIFFICULTY.facile.aggression < DIFFICULTY.normale.aggression &&
    DIFFICULTY.normale.aggression < DIFFICULTY.difficile.aggression &&
    DIFFICULTY.facile.chain < DIFFICULTY.normale.chain &&
    DIFFICULTY.normale.chain < DIFFICULTY.difficile.chain &&
    DIFFICULTY.difficile.dmgDealt >= 1);
}
// Regressione v1.2.6 bug grafici CPU vs CPU (segnalati da Francesco):
// (1) walkback mentre ci si sposta in avanti; (2) crouch che lampeggia.
{
  // Separazione corpi da incrociati spinge in avanti (+33px) mentre
  // input/vx dicono indietro: lo stato deve seguire lo spostamento netto.
  const m = fresh("cpucpu", [0, 1]);
  const [a, b] = m.fighters;
  a.x = 560; b.x = 520; a.facing = 1; b.facing = -1; a.facingCd = .15;
  const x0 = a.x;
  m.step(DT, [{ ...emptyInput(), left: true }, emptyInput()]);
  check("niente walkback se la separazione spinge in avanti",
    a.x > x0 && a.state === "walk");
}
{
  // Post-cross-up atterrato oltre la separazione: facing gira subito
  // (niente finestra walkback avanzando verso l'avversario).
  const m = fresh("cpucpu", [0, 1]);
  const [a, b] = m.fighters;
  a.x = 760; b.x = 500; a.facing = 1; a.facingCd = .15;
  let walkbackFrames = 0;
  for (let i = 0; i < 30; i++) {
    a.aiPlan = "approach"; a.aiT = 999;
    m.step(DT, [aiInput(a, b, DT, "normale", m.projectiles), emptyInput()]);
    if (a.state === "walkback") walkbackFrames++;
  }
  check("post-cross-up: facing gira subito, zero frame walkback in approach",
    walkbackFrames === 0 && a.facing === -1);
}
{
  // Piano block IA: crouch deciso una volta per piano, mai a ogni frame
  // (prima ~98 transizioni in 240 frame = lampeggiamento crouch/walkback).
  const m = fresh("cpucpu", [0, 1]);
  const [a, b] = m.fighters;
  a.x = 500; b.x = 700; a.aiPlan = "block"; a.aiT = 999;
  let prev = null, transitions = 0;
  for (let i = 0; i < 240; i++) {
    const inp = aiInput(a, b, DT, "normale", []);
    if (prev !== null && inp.crouch !== prev) transitions++;
    prev = inp.crouch;
  }
  check("crouch-block IA stabile per tutto il piano (0 transizioni)",
    transitions === 0);
}
{
  // Down-forward umano: crouch fermo stabile, nessuna crouch-walk inventata.
  const m = fresh("2p", [0, 1]);
  const [a, b] = m.fighters;
  a.x = 500; b.x = 800;
  const states = new Set();
  for (let i = 0; i < 60; i++) {
    m.step(DT, [{ ...emptyInput(), right: true, crouch: true }, emptyInput()]);
    states.add(a.state);
  }
  check("down-forward = crouch stabile senza spostamento",
    states.size === 1 && states.has("crouch") && a.x === 500);
}
{
  // CPU vs CPU simmetrico anche a Facile: niente dmgTaken/dmgDealt di lato.
  const m = new Match({ mode:"cpucpu", difficulty:"facile", chosen:[0,0], hooks:{} });
  m.startRound(); run(m, 1.2, idle);
  const [a,b] = m.fighters; a.x=500; b.x=700;
  const hpB=b.hp; m.applyHit(a,b,10,"kick",660,400);
  const hpA=a.hp; m.applyHit(b,a,10,"kick",540,400);
  check("cpucpu simmetrico: stesso danno entrambi i lati a Facile",
    hpB-b.hp === hpA-a.hp && hpB-b.hp > 0);
}
{
  // Chip: pugno leggero parato = 0 chip; calcio parato = chip > 0.
  const m = fresh("2p",[0,1]); const [a,b]=m.fighters;
  a.x=500; b.x=640; b.blocking=true; b.backTapAt=-9;
  const hp0=b.hp; m.applyHit(a,b,6,"punch",600,400);
  check("chip zero su pugno leggero parato", b.hp===hp0);
  b.blocking=true; m.applyHit(a,b,10,"kick",600,400);
  check("chip presente su calcio parato", b.hp<hp0);
}
{
  // Cartucce sciascillo parate: chip totale cappato a 3 (special).
  const m = fresh("2p",[0,1]); const [a,b]=m.fighters;
  a.x=300; b.x=760; a.energy=100;
  run(m,.1,()=>[press({},"special"),{...emptyInput(),right:true}]);
  run(m,2.5,()=>[emptyInput(),{...emptyInput(),right:true}]);
  check(`chip raffica cartucce cappato <=3 (subiti ${100-b.hp})`, 100-b.hp<=3);
  const m2 = fresh("2p",[0,1]); m2.fighters[0].x=300; m2.fighters[1].x=760; m2.fighters[0].energy=100;
  let maxCombo=0;
  run(m2,.1,()=>[press({},"special"),emptyInput()]);
  run(m2,2.5,(mm)=>{maxCombo=Math.max(maxCombo,mm.combo[0]);return idle();});
  check(`contatore combo raffica cartucce = 1 (max ${maxCombo})`, maxCombo===1);
  check("energia iniziale round 10 (niente special gratis)",
    fresh("2p",[0,1]).fighters.every(f=>f.energy===10));
}
console.log(`\n${n} TEST SIMULAZIONE SUPERATI`);
