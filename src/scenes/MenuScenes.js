// UI v2 dagli elementi isolati dalle sheet di Francesco, seguendo i
// suoi concept. Testi dinamici col font Akiba Brawlers del logo.
// Menu/start su sfondo live Akihabara senza personaggi; selezione SFV
// con hero vero, scheda statistiche e card volti veri.
// roster completo sbloccato, mirror inclusi.
import { W, H, CHARS, STAGES, DIFFICULTY, isStageUnlocked, resolveStageIdx, randomUnlockedStageIdx,
  visibleStageIndexes, hasPlayableStage, stageIdxForMode,
  isCharUnlocked, resolveCharIdx, arcadeOrderFor } from "../data.js?v=2.3.0";
import { wasPressed, pollPads, clearPressed } from "../input.js?v=2.3.0";
import { audioInit, playTrack, voice, stopVoices, sfx, toggleMute, audioState } from "../audio.js?v=2.3.0";
import { beginSceneLoad, queueSelectAssets, queueStageSelectAssets,
  queueVersusAssets, queueMatchEndAssets, registerStageCard,
  registerPortraitFrames, registerEyesFrame, hideLoading } from "../loader.js?v=2.3.0";

const FONT = "AkibaBrawlers, sans-serif";
const FONT_UI = "AkibaBrawlers, sans-serif";
const hasTex = (scene, key) => {
  try {
    if (!scene.textures?.exists?.(key)) return false;
    const tex = scene.textures.get(key);
    const src = tex?.getSourceImage?.();
    return !!tex && tex.key !== "__MISSING" &&
      (!src || (Number.isFinite(src.width) && src.width > 0 &&
        Number.isFinite(src.height) && src.height > 0));
  } catch (e) { console.warn("[ABA] texture non valida", key, e); return false; }
};
/** Esegue una parte decorativa senza mai uccidere la scena/menu. */
function safe(label, fn, fallback = null) {
  try { return fn(); } catch (e) {
    console.warn(`[ABA] fallback ${label}:`, e);
    return typeof fallback === "function" ? fallback() : fallback;
  }
}
const safeAudio = () => safe("audioInit", () => audioInit());


/** Pannello vetro diagonale next-gen (mockup v2). */
export function glassPanel(scene,x,y,w,h,accent=0xff2233,alpha=.97){
 const s=Math.min(28,h*.45), pts=[{x:x-w/2+s,y:y-h/2},{x:x+w/2,y:y-h/2},{x:x+w/2-s,y:y+h/2},{x:x-w/2,y:y+h/2}];
 try{
  const g=scene.add.graphics(); g.fillStyle(0x070a16,alpha); g.fillPoints(pts,true);
  g.lineStyle(2,accent,.9); g.strokePoints(pts,true);
  g.lineStyle(4,accent,.95); g.lineBetween(x-w/2+s,y-h/2,x-w/2,y+h/2);
  return g;
 }catch(e){ return scene.add.rectangle(x,y,w,h,0x070a16,alpha).setStrokeStyle(2,accent); }
}

/** Punti placca inclinata stile concept (parallelogramma tagliato). */
export function platePoints(x,y,w,h,skew=18){
  const s=Math.min(skew,w*.12,h*.55);
  return [{x:x-w/2+s,y:y-h/2},{x:x+w/2,y:y-h/2},{x:x+w/2-s,y:y+h/2},{x:x-w/2,y:y+h/2}];
}
function strokePts(g,pts){ pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length]; g.lineBetween(p.x,p.y,q.x,q.y);}); }
function bolt(g,x,y,k=1,color=0xffd21f,alpha=.9){
  g.fillStyle(color,alpha);
  g.fillPoints([[2,-18],[12,-18],[5,-4],[13,-4],[-6,18],[-1,1],[-9,1]]
    .map(([dx,dy])=>({x:x+dx*k,y:y+dy*k})),true);
}
/** Placchetta pulita a codice. Ridisegnabile per stato selezionato. */
export function drawCodePlate(g,x,y,w,h,opts={}){
  const on=!!opts.selected, accent=opts.accent??(on?0xffd21f:0x8fa3bd);
  const pts=platePoints(x,y,w,h,opts.skew??20);
  g.clear();
  // ombra netta
  g.fillStyle(0x000000,.45); g.fillPoints(pts.map(p=>({x:p.x+4,y:p.y+5})),true);
  if(on) g.fillStyle(0xc40f27,1);
  else if(opts.fill!==undefined) g.fillStyle(opts.fill,opts.alpha??.96);
  else g.fillStyle(0x141c2e,.97);
  g.fillPoints(pts,true);
  // luce superiore e fascia bassa, niente texture sporche
  g.fillStyle(0xffffff,on?.28:.13); g.fillPoints([
    {x:pts[0].x+3,y:pts[0].y+3},{x:pts[1].x-3,y:pts[1].y+3},
    {x:pts[1].x-10,y:pts[1].y+h*.34},{x:pts[0].x+10,y:pts[0].y+h*.34}],true);
  g.lineStyle(on?3:2,accent,on?1:.82); strokePts(g,pts);
  g.lineStyle(3,on?0xffe45c:0xff2233,.95);
  g.lineBetween(pts[3].x+4,pts[3].y-3,pts[2].x-14,pts[2].y-3);
  if(on&&opts.bolts){ bolt(g,x-w/2+24,y,.72,0xffe45c,.95); bolt(g,x+w/2-24,y,.72,0xffe45c,.95); }
  return g;
}
export function codePlate(scene,x,y,w,h,opts={}){
  const g=scene.add.graphics(); drawCodePlate(g,x,y,w,h,opts);
  if(opts.depth!==undefined) g.setDepth(opts.depth);
  return g;
}
export function codePanel(scene,x,y,w,h,accent=0xff2233,alpha=.96){
  const g=scene.add.graphics();
  g.fillStyle(0x000000,.42); g.fillRect(x-w/2+5,y-h/2+6,w,h);
  g.fillStyle(0x0d1424,alpha);
  g.fillRect(x-w/2,y-h/2,w,h);
  g.lineStyle(2,accent,.95); g.strokeRect(x-w/2,y-h/2,w,h);
  g.lineStyle(4,accent,1); g.lineBetween(x-w/2,y-h/2,x-w/2+92,y-h/2);
  g.lineStyle(2,0xffffff,.28); g.lineBetween(x-w/2+8,y-h/2+7,x+w/2-8,y-h/2+7);
  return g;
}
function slashTitle(scene,x,y,text,size=46,color="#ffffff",origin=.5){
  const t=scene.add.text(x,y,text,{fontFamily:FONT,fontSize:size+"px",fontStyle:"italic",
    color,stroke:"#160510",strokeThickness:8}).setOrigin(origin,.5).setDepth(46);
  const g=scene.add.graphics().setDepth(45);
  const w=t.width||text.length*size*.5, x0=origin===0?x:x-w/2;
  g.fillStyle(0xff102e,1); g.fillPoints([{x:x0,y:y+size*.48},{x:x0+w*.72,y:y+size*.48},
    {x:x0+w*.72-16,y:y+size*.48+7},{x:x0-16,y:y+size*.48+7}],true);
  return t;
}
export function smallLogo(scene,x,y,w=190){
 if(!hasTex(scene,"logo-brawlers")) return null;
 const img=scene.add.image(x,y,"logo-brawlers"); const k=w/img.width; img.setScale(k).setDepth(45);
 return img;
}
export function screenTitle(scene,x,y,text,size=54,color="#ffffff"){
 const t=scene.add.text(x,y,text,{fontFamily:FONT,fontSize:size+"px",color,stroke:"#160510",strokeThickness:8}).setOrigin(.5).setDepth(46);
 return t;
}

/** Immagine asset menu con dimensione di visualizzazione; null se manca. */
function menuImage(scene, x, y, key, w, h) {
  if (!hasTex(scene, key)) return null;
  return safe("immagine " + key, () => {
    const img = scene.add.image(x, y, key);
    if (!(img.width > 0) || !(img.height > 0)) { img.destroy?.(); return null; }
    img.setDisplaySize(w, h ?? w * img.height / img.width);
    return img;
  });
}

/** Immagine contenuta in un box senza deformare (pulsanti forniti, hero). */
function fitImage(scene, x, y, key, maxW, maxH) {
  if (!hasTex(scene, key)) return null;
  return safe("immagine " + key, () => {
    const img = scene.add.image(x, y, key);
    if (!(img.width > 0) || !(img.height > 0)) { img.destroy?.(); return null; }
    const k = Math.min(maxW / img.width, maxH / img.height);
    img.setDisplaySize(img.width * k, img.height * k);
    return img;
  });
}

/** Elemento isolato dalle sheet di Francesco (assets/v2). */
export function v2img(scene,x,y,name,w,h,depth){
  const img=menuImage(scene,x,y,"v2-"+name,w,h);
  if(img&&depth!==undefined) img.setDepth(depth);
  return img;
}
/** Placchetta sua + testo dinamico col font del logo. */
function plateText(scene, x, y, w, h, label, opts = {}) {
  const img = v2img(scene, x, y, opts.selected ? "placca-selezionata-clean" : "placca-menu-clean", w + 26, h + 26);
  const g = img || codePlate(scene, x, y, w, h, { selected: !!opts.selected,
    accent: opts.stroke ?? 0x8fa3bd, fill: opts.fill, alpha: .97 });
  const hit = scene.add.rectangle(x, y, w, h, 0xffffff, 0.001);
  g.setDepth(opts.depth ?? 6); hit.setDepth(opts.depth ?? 6);
  const text = scene.add.text(x, y, label, {
    fontFamily: opts.font || FONT, fontSize: (opts.fontSize || 20) + "px",
    fontStyle: "italic", color: opts.color || "#f2f4f8", align: "center",
    stroke: "#000000", strokeThickness: 5 }).setOrigin(.5);
  text.setShadow?.(0,3,"#000",4,true,true); text.setDepth((opts.depth ?? 6) + 1);
  if (text.width > w - 56) text.setScale((w - 56) / text.width);
  return { plate: hit, text, parts: [g, hit, text], graphics: g };
}

/** Pulsante piccolo cliccabile a codice. */
function smallButton(scene, x, y, key, label, action, w = 190, h = 44) {
  const accent = /back|cancel/.test(key) ? 0x35e6ff : 0xffd21f;
  const imgName = /back/.test(key) ? "btn-back" : /confirm|select/.test(key) ? "btn-select" : "bottoncino";
  const img = v2img(scene, x, y, imgName, w + 18, h + 22);
  const g = img || codePlate(scene, x, y, w, h, { accent });
  const text = scene.add.text(x, y, label, { fontFamily: FONT, fontSize: "21px",
    fontStyle: "italic", color: "#ffffff", stroke: "#000", strokeThickness: 4 }).setOrigin(.5);
  g.setDepth(8); text.setDepth(9); if (img) text.setVisible(false);
  const hit = scene.add.rectangle(x, y, w, h, 0xffffff, 0.001).setDepth(10).setInteractive({ useHandCursor: true });
  hit.on("pointerover", () => { if (img) img.setScale(img.scaleX*1.06,img.scaleY*1.06); else drawCodePlate(g, x, y, w, h, { selected: true }); });
  hit.on("pointerout", () => { if (img) img.setDisplaySize(w+18,h+22); else drawCodePlate(g, x, y, w, h, { accent }); });
  hit.on("pointerdown", () => { audioInit(); action(); });
  return hit;
}

export function stageBg(scene, idx, alpha = 1) {
  const resolved = resolveStageIdx(idx ?? scene.registry.get("stageIdx"));
  const st = resolved >= 0 ? STAGES[resolved] : null;
  if (!st || !hasTex(scene, "stage-" + st.id)) {
    // Fallback immediato se lo sfondo non è arrivato entro la scadenza.
    scene.add.rectangle(W/4, H/2, W/2, H, 0x2a0d16, 1);
    scene.add.rectangle(3 * W/4, H/2, W/2, H, 0x0d1d3a, 1);
    return null;
  }
  const img = scene.add.image(W/2, H/2, "stage-" + st.id).setAlpha(alpha);
  const scale = Math.max(W / img.width, H / img.height);
  img.setScale(scale);
  // Lento zoom continuo (Ken Burns): sfondi menu vivi, mai statici.
  scene.tweens.add({ targets: img, scale: scale * 1.06, duration: 14000,
    ease: "Sine.easeInOut", yoyo: true, repeat: -1 });
  scene.add.rectangle(W/2, H/2, W, H, 0x05050c, .45);
  return img;
}

/** Sfondo pulito: poster stage reale in cover + veli diagonali a codice. */
export function posterBg(scene, idx, opts = {}) {
  let img = null;
  const key = hasTex(scene, "stage-akihabara") ? "stage-akihabara" : null;
  if (key) {
    img = scene.add.image(W/2, H/2, key);
    const scale = Math.max(W / img.width, H / img.height);
    img.setScale(scale).setDepth(0);
  } else {
    const g0 = scene.add.graphics().setDepth(0);
    g0.fillStyle(0x0d1024,1).fillRect(0,0,W,H);
  }
  const g = scene.add.graphics().setDepth(1);
  g.fillStyle(0x05050c, opts.shade ?? .55).fillRect(0,0,W,H);
  if(!opts.clean){
    g.fillStyle(0xff102e,.13).fillTriangle(0,0,620,0,0,H);
    g.fillStyle(0x00c8ff,.10).fillTriangle(W,0,W,H,760,H);
    g.lineStyle(3,0xff2233,.5).lineBetween(0,H,620,0);
    g.lineStyle(3,0x00d8ff,.42).lineBetween(760,H,W,0);
  }
  g.fillStyle(0x05050c,.42).fillRect(0,H-150,W,150);
  return img;
}

export function liveAkihabaraBg(scene){
  scene.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
  let poster=null;
  if(hasTex(scene,"stage-akihabara")){
    poster=scene.add.image(W/2,H/2,"stage-akihabara");
    poster.setScale(Math.max(W/poster.width,H/poster.height)).setDepth(0);
  }
  try{
    document.querySelectorAll(".v2-menu-video").forEach(e=>e.remove());
    const canvas=scene.game.canvas,parent=canvas.parentElement;
    const vid=document.createElement("video");vid.className="stage-video v2-menu-video";
    vid.src="assets/stages/akihabara-new-loop.mp4?v=2.3.0";vid.muted=true;vid.loop=true;vid.autoplay=true;vid.playsInline=true;
    vid.style.objectFit="cover";
    const sync=()=>{const r=canvas.getBoundingClientRect(),pr=parent.getBoundingClientRect();
      vid.style.left=(r.left-pr.left)+"px";vid.style.top=(r.top-pr.top)+"px";
      vid.style.width=r.width+"px";vid.style.height=r.height+"px";};
    parent.appendChild(vid);sync();window.addEventListener("resize",sync);
    vid.addEventListener("playing",()=>{ if(poster){poster.destroy();poster=null;} },{once:true});
    vid.play?.().catch(()=>{});
    scene.events.once("shutdown",()=>{window.removeEventListener("resize",sync);vid.remove();});
  }catch(e){console.warn("[ABA v2] video menu",e);}
  const g=scene.add.graphics().setDepth(1);
  g.fillStyle(0x05050c,.30).fillRect(0,0,W,H);
  g.fillStyle(0x05050c,.34).fillRect(0,0,W,190);
  g.fillStyle(0x05050c,.46).fillRect(0,H-190,W,190);
  g.fillStyle(0xb30d1e,.92).fillTriangle(0,0,430,0,0,150);
  g.fillStyle(0xb30d1e,.92).fillTriangle(W,H,W-430,H,W,H-150);
  g.fillStyle(0xff102e,.95).fillTriangle(0,0,360,0,0,124);
  g.fillStyle(0xff102e,.95).fillTriangle(W,H,W-360,H,W,H-124);
  g.lineStyle(7,0xffd21f,1).lineBetween(0,150,430,0).lineBetween(W-430,H,W,H-150);
  g.lineStyle(3,0xffffff,.9).lineBetween(0,138,398,0).lineBetween(W-398,H,W,H-138);
}
export function logoOrText(scene, x, y, width) {
  if (hasTex(scene, "logo-brawlers")) {
    // Logo trasparente animato in-engine: slam d'ingresso con overshoot,
    // scossa d'impatto, bagliore rosso, lampi di luce e pulsazione idle.
    // Solo il logo, nessuna frase aggiunta.
    const base = Math.min(width / 880, 176 / 434); // compatto sopra le placche
    const glow = scene.add.image(x, y, "logo-brawlers")
      .setTint(0xff1a1a).setAlpha(0).setScale(base * 1.035).setDepth(29);
    const img = scene.add.image(x, y, "logo-brawlers")
      .setAlpha(0).setScale(base * 2.05).setAngle(-4).setDepth(30);
    const flash = scene.add.image(x, y, "logo-brawlers")
      .setTintFill(0xffffff).setAlpha(0).setScale(base).setDepth(31);
    scene.tweens.add({ targets: img, alpha: 1, scale: base, angle: 0,
      duration: 420, ease: "Back.easeOut",
      onComplete: () => scene.cameras?.main?.shake?.(140, 0.004) });
    scene.tweens.add({ targets: glow, alpha: .5, delay: 300, duration: 160,
      ease: "Sine.easeOut",
      onComplete: () => scene.tweens.add({ targets: glow, alpha: .14,
        duration: 1400, ease: "Sine.easeInOut", yoyo: true, repeat: -1 }) });
    for (const delay of [680, 2050])
      scene.tweens.add({ targets: flash, alpha: .32, delay, duration: 110,
        ease: "Sine.easeInOut", yoyo: true });
    // Pulsazione idle dopo lo slam: scala/bob sottili e continui.
    scene.tweens.add({ targets: [img, flash], scale: base * 1.018, y: y - 4,
      delay: 480, duration: 2100, ease: "Sine.easeInOut", yoyo: true, repeat: -1 });
    scene.tweens.add({ targets: glow, y: y - 4, delay: 480, duration: 2100,
      ease: "Sine.easeInOut", yoyo: true, repeat: -1 });
    return img;
  }
  // Titolo ricreato come nel mockup approvato (niente attesa logo).
  const lines = [["AKIBA", -30, "#ff6a1f", 62], ["BRAWLERS", 28, "#ffd9d9", 58]];
  let first = null;
  for (const [txt, dy, color, size] of lines) {
    const t = scene.add.text(x, y + dy, txt, {
      fontFamily: FONT, fontSize: size + "px", fontStyle: "italic", align: "center",
      color, stroke: "#160510", strokeThickness: 10 }).setOrigin(.5);
    if (!first) first = t;
    scene.tweens.add({ targets: t, y: y + dy - 3, duration: 2100,
      ease: "Sine.easeInOut", yoyo: true, repeat: -1 });
  }
  return first;
}

/** Lista menu a placche: tastiera/gamepad/mouse/touch, voci bloccate
 *  non confermabili (shake + callback), bagliore e frecce sulla voce attiva. */
export class MenuList {
  constructor(scene, items, x, y, w = 760, rowH = 76, opts = {}) {
    this.scene = scene; this.items = items; this.cursor = 0; this.rows = [];
    this.opts = opts; this.confirmed = false; this.lastCursor = -1;
    this.w = w; this.rowH = rowH;
    items.forEach((it, i) => {
      const cols = opts.columns || 1;
      const cx = cols > 1 ? x + (i % cols - (cols - 1) / 2) * (opts.colW || w) : x;
      const cy = y + Math.floor(i / cols) * rowH;
      const ph = Math.max(34, rowH - 8);
      const glow = scene.add.graphics();
      glow.fillStyle(0xff7a00,.20); glow.fillPoints(platePoints(cx,cy,w+22,ph+14,24),true);
      glow.setVisible(false);
      const plate = scene.add.graphics();
      drawCodePlate(plate,cx,cy,w,ph,{accent:it.locked?0x667085:0x8fa3bd});
      const btnImg = v2img(scene,cx,cy,"placca-menu-clean",w+28,ph+24);
      if (btnImg) plate.setVisible(false);
      const flames = [];
      const labelY = cy - (it.desc && rowH >= 68 ? 11 : 0);
      const label = scene.add.text(cx, labelY, it.label, {
        fontFamily: FONT, fontSize: Math.min(30, rowH * .58) + "px",
        fontStyle: "italic", color: it.locked ? "#c7d0df" : "#ffffff",
        stroke: "#000000", strokeThickness: 5 }).setOrigin(.5);
      label.setShadow?.(0,3,"#000",4,true,true);
      if (label.width > w - 90) label.setScale((w - 90) / label.width);
      const desc = it.desc && rowH >= 68 ? scene.add.text(cx, cy + 19, it.desc, {
        fontFamily: FONT_UI, fontSize: "16px", color: "#e8f2ff",
        stroke:"#000", strokeThickness:4 }).setOrigin(.5) : null;
      const badge = it.locked ? scene.add.text(cx + w/2 - 52, cy - ph/2 + 2, "IN ARRIVO", {
        fontFamily: FONT, fontSize: "15px", color: "#ffe45c",
        backgroundColor: "#14141c", padding: { x: 7, y: 2 },
        stroke: "#000", strokeThickness: 3 }).setOrigin(.5) : null;
      const arrowL = scene.add.text(cx - w/2 - 28, cy, "▶", { fontFamily: FONT,
        fontSize: "27px", color: "#ffd21f", stroke: "#000", strokeThickness: 4 }).setOrigin(.5);
      const arrowR = scene.add.text(cx + w/2 + 28, cy, "◀", { fontFamily: FONT,
        fontSize: "27px", color: "#ffd21f", stroke: "#000", strokeThickness: 4 }).setOrigin(.5);
      for (const a of [arrowL, arrowR]) {
        a.setVisible(false);
        scene.tweens.add({ targets: a, x: a.x + (a === arrowL ? 6 : -6), duration: 430,
          ease: "Sine.easeInOut", yoyo: true, repeat: -1 });
      }
      const hit = scene.add.rectangle(cx, cy, w, ph, 0xffffff, 0.001)
        .setInteractive({ useHandCursor: true });
      const parts = [glow, plate, btnImg, ...flames, label, desc, badge, hit].filter(Boolean);
      if (opts.depth) [...parts, arrowL, arrowR].forEach(part => part.setDepth(opts.depth));
      // Graphics a coordinate assolute: mai scale (sposterebbe il disegno).
      parts.forEach(part => { part.baseScaleX = part.scaleX; part.baseScaleY = part.scaleY; });
      hit.on("pointerover", () => this.setCursor(i));
      hit.on("pointerdown", () => { audioInit(); this.setCursor(i); this.confirm(); });
      this.rows.push({ bg: hit, plate, btnImg, flames, hit, label, desc, glow, badge, arrowL, arrowR,
        parts, shaking: false, cx, cy, ph });
    });
    this.refresh();
  }
  setCursor(i) {
    if (i === this.cursor) return;
    this.cursor = i; this.refresh();
  }
  refresh() {
    this.rows.forEach((r, i) => {
      const on = i === this.cursor;
      drawCodePlate(r.plate, r.cx, r.cy, this.w * (on ? 1.025 : 1), r.ph,
        { selected: on, bolts: true, accent: this.items[i].locked ? 0x667085 : 0x8fa3bd });
      if (r.btnImg) {
        const key = on ? "v2-placca-selezionata-clean" : "v2-placca-menu-clean";
        if (this.scene.textures.exists(key)) r.btnImg.setTexture(key);
        r.btnImg.setDisplaySize((this.w + 28) * (on ? 1.035 : 1), (r.ph + 24) * (on ? 1.08 : 1));
        r.btnImg.setAlpha(on ? 1 : .88);
      }
      if (r.glow) r.glow.setVisible(on);
            if (r.arrowL) r.arrowL.setVisible(on);
      if (r.arrowR) r.arrowR.setVisible(on);
      if (r.label) {
        r.label.setColor(on ? "#ffffff" : this.items[i].locked ? "#c7d0df" : "#eef4ff");
        const base = r.label.baseScaleX || 1;
        r.label.setScale(base * (on ? 1.05 : 1));
      }
    });
    if (this.cursor !== this.lastCursor) {
      this.lastCursor = this.cursor;
      this.opts.onCursor?.(this.items[this.cursor], this.cursor);
    }
  }
  confirm() {
    if (this.confirmed) return;
    const it = this.items[this.cursor];
    if (it.locked) { // voce bloccata: feedback, mai conferma
      sfx.back();
      const row = this.rows[this.cursor];
      if (row && !row.shaking) {
        row.shaking = true;
        const targets = [row.label,row.desc,row.badge].filter(Boolean);
        this.scene.tweens.add({ targets, x: "+=8", duration: 45, yoyo: true, repeat: 3,
          onComplete: () => { row.shaking = false; } });
      }
      this.opts.onDenied?.(it);
      return;
    }
    this.confirmed = true; safe("audio conferma menu", () => { stopVoices(); sfx.confirm(); }); it.action();
  }
  update() {
    pollPads();
    const cols = this.opts.columns || 1;
    const up = wasPressed("ArrowUp") || wasPressed("KeyW");
    const down = wasPressed("ArrowDown") || wasPressed("KeyS");
    const left = cols > 1 && (wasPressed("ArrowLeft") || wasPressed("KeyA"));
    const right = cols > 1 && (wasPressed("ArrowRight") || wasPressed("KeyD"));
    if (up || down || left || right) {
      const delta = down ? cols : up ? -cols : right ? 1 : -1;
      this.cursor = (this.cursor + delta + this.items.length) % this.items.length;
      sfx.select(); this.refresh();
    }
    if (wasPressed("KeyM")) { audioInit(); toggleMute(); this.opts.onMute?.(); }
    if (wasPressed("Enter") || wasPressed("Space")) { audioInit(); this.confirm(); }
    clearPressed();
  }
}

// Menu principale v2 da concept: 6 placche larghe, niente personaggi.
export const TITLE_MODES = [
  { mode:"arcade", asset:"btn-arcade", label:"ARCADE", desc:"Scala tutti gli avversari, finale mirror" },
  { mode:"cpu", asset:"btn-versus", label:"VERSUS CPU", desc:"Una sfida singola contro il computer" },
  { mode:"2p", asset:"btn-2giocatori", label:"2 GIOCATORI", desc:"Due lottatori sulla stessa tastiera" },
  { mode:"cpucpu", asset:"btn-cpucpu", label:"CPU VS CPU", desc:"Guarda le CPU picchiarsi da sole" },
  { mode:"training", asset:"btn-training", label:"TRAINING", desc:"Allenamento: mosse/combo a schermo, ultra 100%" },
  { mode:"options", asset:"btn-options", label:"OPTIONS", desc:"Difficoltà, audio e schermo intero" },
];

export const VERSUS_MODES = [
  { mode:"cpu", label:"VERSUS CPU", desc:"Una sfida singola contro il computer" },
  { mode:"2p", label:"2 GIOCATORI", desc:"Due lottatori sulla stessa tastiera" },
  { mode:"cpucpu", label:"CPU VS CPU", desc:"Guarda le CPU picchiarsi da sole" },
];

export class StartScene extends Phaser.Scene {
  constructor() { super("Start"); }
  create() {
    hideLoading();
    this.leaving=false;
    safe("sfondo Start", () => liveAkihabaraBg(this));
    safe("musica Start", () => playTrack("assets/musica-start-v135.mp3"));
    safe("logo Start", () => logoOrText(this, W/2, 250, 680));
    const press=v2img(this,W/2,560,"press-start",430,102,20);
    const label=press?null:this.add.text(W/2,560,"PRESS START",{fontFamily:FONT,fontSize:"54px",fontStyle:"italic",color:"#ffd21f",stroke:"#5a0a12",strokeThickness:8}).setOrigin(.5).setDepth(20);
    this.tweens.add({targets:press||label,alpha:.25,duration:520,ease:"Sine.easeInOut",yoyo:true,repeat:-1});
    this.add.text(W/2,650,"INVIO / TOCCO PER INIZIARE",{fontFamily:FONT_UI,fontSize:"20px",fontStyle:"bold",color:"#fff",stroke:"#000",strokeThickness:4,backgroundColor:"rgba(5,5,12,.9)",padding:{x:16,y:6}}).setOrigin(.5).setDepth(20);
    this.input.on("pointerdown",()=>this.go());
  }
  go(){ if(this.leaving)return; this.leaving=true; safeAudio(); safe("confirm Start",()=>sfx.confirm()); this.scene.start("Title"); }
  update(){ pollPads(); if(wasPressed("Enter")||wasPressed("Space"))this.go(); clearPressed(); }
}

export class TitleScene extends Phaser.Scene {
  constructor() { super("Title"); }
  create() {
    hideLoading();
    if (!DIFFICULTY[this.registry.get("difficulty")]) this.registry.set("difficulty", "normale");
    if (!this.registry.get("mode")) this.registry.set("mode", "cpu");
    this.registry.set("stageIdx", resolveStageIdx(this.registry.get("stageIdx")));
    this.optionsOpen = false;
    this.optParts = []; this.optRows = [];
    // Decorazioni isolate: sfondo/hero/logo/audio mancanti o eccezioni
    // non devono mai impedire la comparsa del menu essenziale.
    safe("sfondo Title", () => liveAkihabaraBg(this), () => {
        this.cameras.main.setBackgroundColor(0x0d0630);
        this.add.rectangle(W/4, H/2, W/2, H, 0x2a0d16, 1);
        this.add.rectangle(3 * W/4, H/2, W/2, H, 0x0d1d3a, 1);
      });
    safe("musica Title", () => playTrack("assets/musica-start-v135.mp3"));
    safe("logo Title", () => logoOrText(this, W/2, 96, 460));
    v2img(this, W/2, 604, "placca-menu-clean", 790, 58, 6) || codePlate(this, W/2, 604, 760, 42, { accent: 0x35e6ff }).setDepth(6);
    this.descText = this.add.text(W/2, 604, "", { fontFamily: FONT_UI,
      fontSize: "20px", fontStyle: "bold", color: "#ffffff", align: "center",
      wordWrap: { width: 700 }, stroke:"#000", strokeThickness:4 })
      .setOrigin(.5).setDepth(7);
    this.lockMsg = this.add.text(W/2, 604, "",
      { fontFamily: FONT, fontSize: "20px", color: "#ff8a96", stroke: "#000",
        strokeThickness: 4, backgroundColor: "rgba(5,7,15,.98)",
        padding: { x: 16, y: 7 } })
      .setOrigin(.5).setAlpha(0).setDepth(20);
    if (!hasPlayableStage()) {
      this.lockMsg.setText("Nessuno stage giocabile al momento.")
        .setAlpha(1);
    }
    const titleItems = TITLE_MODES.map(m => ({
      label: m.label, desc: m.desc, asset: m.asset, locked: !!m.locked,
      action: () => {
        if (m.mode === "options") { this.menu.confirmed = false; this.openOptions(); return; }
        this.registry.set("mode", m.mode);
        this.registry.set("arcade", null);
        if (m.mode === "arcade") voice("arcade");
        this.scene.start("Select", { step: 0 });
      },
    }));
    this.menu = safe("menu Title", () => new MenuList(this, titleItems, W/2, 232, 560, 56, { columns: 1, textOnly: true, depth: 12,
      onCursor: it => this.descText.setText(it.desc || ""),
      onDenied: it => {
        this.lockMsg.setText(`🔒 ${it.label}: bloccato, IN ARRIVO più avanti.`);
        this.tweens.killTweensOf(this.lockMsg);
        this.lockMsg.setAlpha(1);
        this.tweens.add({ targets: this.lockMsg, alpha: 0, delay: 1500, duration: 450 });
      },
      onMute: () => this.refreshFooter(),
    })) || this.buildFallbackMenu(titleItems);
    safe("footer Title", () => {
    this.add.rectangle(W/2, 692, W, 56, 0x05050c, .92).setDepth(8);
    this.diffText = this.add.text(24, 692, "",
      { fontFamily: FONT_UI, fontSize: "18px", color: "#ffd21f", stroke:"#000", strokeThickness:3 })
      .setOrigin(0, .5).setDepth(9).setInteractive({ useHandCursor: true });
    this.diffText.on("pointerdown", () => { audioInit(); this.cycleDifficulty(1); });
    this.add.text(1256, 692, "Frecce scegli  •  Invio conferma  •  M audio  •  F schermo intero",
      { fontFamily: FONT_UI, fontSize: "18px", color: "#ffffff", stroke:"#000", strokeThickness:3 }).setOrigin(1, .5).setDepth(9);
    this.refreshFooter();
    });
    safe("opzioni Title", () => this.buildOptions());
    safe("input Title", () => this.input.on("pointerdown", () => safeAudio()));
  }
  /** Menu testuale essenziale se MenuList/asset esplodono: sempre usabile. */
  buildFallbackMenu(items) {
    const menu = { items, cursor: 0, confirmed: false, rows: [],
      setCursor: i => { menu.cursor = i; menu.refresh(); },
      refresh: () => menu.rows.forEach((r, i) => {
        r.text.setColor(i === menu.cursor ? "#ffd21f" : "#ffffff");
        if (i === menu.cursor) this.descText?.setText(items[i].desc || "");
      }),
      confirm: () => {
        if (menu.confirmed) return;
        const it = items[menu.cursor];
        if (it.locked) {
          this.lockMsg?.setText(`🔒 ${it.label}: bloccato, IN ARRIVO più avanti.`).setAlpha(1);
          return;
        }
        menu.confirmed = true; safe("conferma fallback", () => { stopVoices(); sfx.confirm(); });
        it.action();
      },
      update: () => {
        safe("pollPads fallback", () => pollPads());
        if (wasPressed("ArrowUp") || wasPressed("KeyW"))
          menu.setCursor((menu.cursor + items.length - 1) % items.length);
        if (wasPressed("ArrowDown") || wasPressed("KeyS"))
          menu.setCursor((menu.cursor + 1) % items.length);
        if (wasPressed("KeyM")) { safeAudio(); safe("mute fallback", () => toggleMute()); this.refreshFooter(); }
        if (wasPressed("Enter") || wasPressed("Space")) { safeAudio(); menu.confirm(); }
        clearPressed();
      },
    };
    items.forEach((it, i) => {
      const y = 232 + i * 56;
      const bg = this.add.rectangle(W/2, y, 560, 46, 0x0d1830, .98)
        .setStrokeStyle(2, it.locked ? 0x55555f : 0xffb020)
        .setInteractive({ useHandCursor: true });
      const text = this.add.text(W/2, y, it.label, { fontFamily: FONT,
        fontSize: "26px", fontStyle: "italic", color: "#ffffff",
        stroke: "#000", strokeThickness: 4 }).setOrigin(.5);
      bg.on("pointerover", () => menu.setCursor(i));
      bg.on("pointerdown", () => { safeAudio(); menu.setCursor(i); menu.confirm(); });
      menu.rows.push({ bg, plate: bg, text, label: text, cy: y });
    });
    menu.refresh();
    return menu;
  }
  refreshFooter() {
    if (!this.diffText) return;
    const diff = DIFFICULTY[this.registry.get("difficulty")]
      ? this.registry.get("difficulty") : "normale";
    this.registry.set("difficulty", diff);
    this.diffText.setText(
      `Difficoltà: Q/E ${DIFFICULTY[diff].label}   •   M audio ${audioState.muted ? "OFF" : "ON"}`);
  }
  cycleDifficulty(dir) {
    const keys = Object.keys(DIFFICULTY);
    const i = (keys.indexOf(this.registry.get("difficulty")) + dir + keys.length) % keys.length;
    this.registry.set("difficulty", keys[i]); sfx.select(); this.refreshFooter();
  }
  buildOptions() {
    this.optCursor = 0;
    this.optRowsData = [
      { label: () => `DIFFICOLTA': ◀ ${DIFFICULTY[this.registry.get("difficulty")].label} ▶`,
        adjust: d => this.cycleDifficulty(d), action: () => this.cycleDifficulty(1) },
      { label: () => `AUDIO: ${audioState.muted ? "OFF" : "ON"}`,
        adjust: () => { toggleMute(); this.refreshFooter(); },
        action: () => { toggleMute(); this.refreshFooter(); } },
      { label: () => "SCHERMO INTERO", action: () => this.scale.toggleFullscreen() },
      { label: () => "BACK", action: () => this.closeOptions() },
    ];
    const shade = this.add.rectangle(W/2, H/2, W, H, 0x05050c, .74)
      .setDepth(50).setInteractive();
    shade.on("pointerdown", () => this.closeOptions());
    const panel = glassPanel(this,W/2,368,620,450,0x00d8ff,.98).setDepth(51).setInteractive?.(globalThis.Phaser?.Geom ? new Phaser.Geom.Rectangle(W/2-310,143,620,450) : undefined, globalThis.Phaser?.Geom?.Rectangle?.Contains);
    const title = screenTitle(this,W/2,206,"OPTIONS",48,"#7ee7ff");
    const titleParts = title ? [title.setDepth(52)]
      : plateText(this, W/2, 206, 320, 46, "OPTIONS", { fontSize: 26 }).parts
          .map(p => p.setDepth(52));
    this.optParts = [shade, panel, ...titleParts];
    this.optRows = this.optRowsData.map((row, i) => {
      const y = 282 + i * 62;
      const glow = this.add.graphics().setDepth(52);
      glow.fillStyle(0x00d8ff,.18); glow.fillPoints(platePoints(W/2,y,486,64,24),true);
      const { plate, text, parts } = plateText(this, W/2, y, 452, 52, row.label(),
        { fontSize: 24, stroke: 0x35e6ff });
      parts.forEach(p => p.setDepth(53));
      plate.setInteractive({ useHandCursor: true });
      plate.on("pointerover", () => { this.optCursor = i; this.refreshOptions(); });
      plate.on("pointerdown", () => { audioInit(); this.optCursor = i; this.confirmOption(); });
      this.optParts.push(glow, ...parts);
      return { glow, plate, text, parts: parts.filter(Boolean) };
    });
    const hint = this.add.text(W/2, 548, "◀▶ cambia  •  ○/Invio conferma  •  ✕/Esc indietro",
      { fontFamily: FONT_UI, fontSize: "19px", color: "#ffffff", stroke:"#000", strokeThickness:4, backgroundColor:"rgba(5,5,12,.92)", padding:{x:14,y:6} })
      .setOrigin(.5).setDepth(53);
    this.optParts.push(hint);
    this.optParts.filter(Boolean).forEach(p => p.setVisible(false));
  }
  refreshOptions() {
    this.optRows.forEach((r, i) => {
      const on = i === this.optCursor;
      if (r.glow) r.glow.setVisible(on);
            r.text.setText(this.optRowsData[i].label());
      r.text.setColor(on ? "#ffffff" : "#c9d2e0");
      r.text.setScale(on ? 1.05 : 1);
    });
  }
  openOptions() {
    if (!this.optRows?.length) safe("opzioni Title retry", () => this.buildOptions());
    if (!this.optRows?.length) {
      this.lockMsg?.setText("OPTIONS non disponibili, menu comunque attivo.").setAlpha(1);
      return;
    }
    this.optionsOpen = true; this.optCursor = 0;
    this.optParts.filter(Boolean).forEach(p => p.setVisible(true));
    this.refreshOptions(); sfx.select();
  }
  closeOptions() {
    if (!this.optionsOpen) return;
    this.optionsOpen = false;
    this.optParts.filter(Boolean).forEach(p => p.setVisible(false));
    sfx.back();
  }
  confirmOption() {
    sfx.confirm();
    this.optRowsData[this.optCursor].action();
    if (this.optionsOpen) this.refreshOptions();
  }
  update() {
    safe("pollPads Title", () => pollPads());
    if (this.optionsOpen) {
      if (wasPressed("ArrowUp") || wasPressed("KeyW")) {
        this.optCursor = (this.optCursor + this.optRows.length - 1) % this.optRows.length;
        sfx.select(); this.refreshOptions();
      }
      if (wasPressed("ArrowDown") || wasPressed("KeyS")) {
        this.optCursor = (this.optCursor + 1) % this.optRows.length;
        sfx.select(); this.refreshOptions();
      }
      const adj = this.optRowsData[this.optCursor].adjust;
      if (adj && (wasPressed("ArrowLeft") || wasPressed("KeyA"))) { adj(-1); this.refreshOptions(); }
      if (adj && (wasPressed("ArrowRight") || wasPressed("KeyD"))) { adj(1); this.refreshOptions(); }
      if (wasPressed("KeyM")) { audioInit(); toggleMute(); this.refreshFooter(); this.refreshOptions(); }
      if (wasPressed("Enter") || wasPressed("Space")) { audioInit(); this.confirmOption(); }
      if (wasPressed("Escape")) this.closeOptions();
      clearPressed();
      return;
    }
    if (wasPressed("KeyQ")) this.cycleDifficulty(-1);
    if (wasPressed("KeyE")) this.cycleDifficulty(1);
    if (wasPressed("KeyF")) this.scale.toggleFullscreen();
    if (wasPressed("Escape")) { clearPressed(); return; } // già al menu principale: niente schermata introduttiva
    if (this.menu) this.menu.update(); else clearPressed();
  }
}

// Statistiche selezione: barre VITA/POTENZA/VELOCITA'/SALTO dai dati reali.
const STATS = [
  ["VITA", c => c.maxHp / 120, c => c.maxHp],
  ["POTENZA", c => c.power / 1.25, c => Math.round(c.power * 100)],
  ["VELOCITA'", c => c.speed / 1.25, c => Math.round(c.speed * 100)],
  ["SALTO", c => c.jump / 1.2, c => Math.round(c.jump * 100)],
];

export class SelectScene extends Phaser.Scene {
  constructor() { super("Select"); }
  init(data) { this.step = data.step || 0; }
  preload() {
    beginSceneLoad(this, "Caricamento selezione…", () => queueSelectAssets(this));
  }
  drawStat(g, x, y, frac, color) {
    g.clear();
    const w = 306, seg = 12, gap = 3, sw = (w - gap * (seg - 1)) / seg;
    const lit = Math.round(Math.max(0, Math.min(1, frac)) * seg);
    for (let i = 0; i < seg; i++) {
      g.fillStyle(i < lit ? color : 0x1c2434, 1);
      g.fillRect(x + i * (sw + gap), y - 8, sw, 16);
      if (i < lit) { g.fillStyle(0xffffff,.30); g.fillRect(x + i * (sw + gap), y - 8, sw, 5); }
    }
    g.lineStyle(1, 0x8fa3bd, .55); g.strokeRect(x - 2, y - 10, w + 4, 20);
  }
  create() {
    hideLoading();
    CHARS.forEach((c, i) => registerPortraitFrames(this, i));
    posterBg(this, this.registry.get("stageIdx"), { shade: .58, clean:true });
    playTrack("assets/musica-selezione-v135.mp3");
    if (this.step === 0) voice("scegli-eroe");
    const mode = this.registry.get("mode");
    const who = mode === "cpucpu" ? (this.step === 0 ? "CPU 1 — SCEGLI IL LOTTATORE" : "CPU 2 — SCEGLI IL LOTTATORE") :
      this.step === 0 ? "PLAYER 1 — SCEGLI IL LOTTATORE" :
      mode === "2p" ? "PLAYER 2 — SCEGLI IL LOTTATORE" : "CPU — SCEGLI L'AVVERSARIO";
    v2img(this, 262, 44, "titolo-selezione", 520, 92, 46) || slashTitle(this, 42, 44, "SELEZIONE PERSONAGGIO", 42, "#ffffff", 0);
    plateText(this, 1018, 44, 452, 42, who, { fontSize: 19, stroke: this.step ? 0x35e6ff : 0xff2233 });

    // Hero vero a sinistra in cornice pulita (layout SFV del concept).
    this.add.rectangle(258,360,392,488,0x070a16,.88).setDepth(3);
    this.heroFrame = v2img(this, 258, 360, "cornice-hero-clean", 430, 500, 6);
    this.heroImg = fitImage(this, 258, 348, "hero-" + CHARS[0].id, 336, 428) ||
      this.add.image(258, 352, "portrait-" + CHARS[0].id);
    if (this.heroImg) this.heroImg.setDepth(5);
    v2img(this, 112, 132, this.step ? "tag-p2" : "tag-p1", 120, 56, 9);
    codePlate(this, 258, 588, 396, 64, { selected: true }).setDepth(7);
    this.heroName = this.add.text(258, 578, "", { fontFamily: FONT, fontSize: "40px",
      fontStyle: "italic", color: "#ffffff", stroke: "#5a0a12", strokeThickness: 6 })
      .setOrigin(.5).setDepth(8);
    this.heroStyle = this.add.text(258, 606, "", { fontFamily: FONT_UI, fontSize: "17px",
      fontStyle: "bold", color: "#ffe9ec", stroke: "#000", strokeThickness: 3 })
      .setOrigin(.5).setDepth(8);

    // Scheda statistiche a destra, barre segmentate a codice.
    const schedaImg = v2img(this, 900, 252, "scheda-clean", 620, 408, 4);
    if (!schedaImg) {
      codePlate(this, 680, 126, 190, 42, { selected: true, accent: 0xffd21f }).setDepth(4);
      this.add.text(680, 126, "SCHEDA", { fontFamily: FONT, fontSize: "25px", fontStyle: "italic",
        color: "#fff", stroke: "#000", strokeThickness: 4 }).setOrigin(.5).setDepth(5);
    }
    const statColors = [0x22d3ee, 0xff6a1f, 0x38bdf8, 0xffd21f];
    this.statLabels = []; this.statBars = [];
    STATS.forEach(([lab], j) => {
      const y = 126 + j * 67;
      this.statLabels.push(this.add.text(1162, y, lab, { fontFamily: FONT_UI,
        fontSize: "18px", fontStyle: "bold", color: "#ffffff",
        stroke:"#000", strokeThickness:3 }).setOrigin(0,.5).setDepth(6));
      const g = this.add.graphics().setDepth(6);
      this.statBars.push({ g, x: 828, y, color: statColors[j] });
    });
    this.specialText = this.add.text(640, 452, "", { fontFamily: FONT_UI,
      fontSize: "20px", fontStyle: "bold", color: "#ffe45c",
      stroke:"#000", strokeThickness:4, wordWrap: { width: 560 } })
      .setOrigin(0,.5).setDepth(5);

    this.confirmed = false;
    this.cursor = resolveCharIdx(this.registry.get("chosen")[mode === "arcade" ? 0 : this.step]);
    this.cards = [];
    CHARS.forEach((c, i) => {
      const locked = !isCharUnlocked(i);
      const x = 590 + i * 112, y = 556;
      const tex = this.textures.get("portrait-" + c.id);
      if (tex.key !== "__MISSING" && !tex.has("menu-thumb")) {
        const f = c.faceCrop;
        if (f) tex.add("menu-thumb", 0, f.x, f.y, f.w, f.h);
      }
      const bg = this.add.rectangle(x, y, 100, 132, 0x0b101d, .97)
        .setInteractive({ useHandCursor: true }).setDepth(4);
      const img = this.add.image(x, y - 20, "portrait-" + c.id, "menu-thumb")
        .setDisplaySize(88, 104).setDepth(5);
      if (locked) img.setTint(0x4a4a58).setAlpha(.55);
      const nameT = this.add.text(x, y + 42, c.name, { fontFamily: FONT, fontSize: "17px",
        fontStyle: "italic", color: "#fff", stroke:"#000", strokeThickness:4 })
        .setOrigin(.5).setDepth(6);
      if (nameT.width > 94) nameT.setScale(94 / nameT.width);
      const frame = this.add.graphics().setDepth(7);
      const cardImg = v2img(this, x, y, locked ? "card-locked-clean" : "card-normale-clean", 112, 150, 6);
      const tag = this.add.text(x - 34, y - 82, "", { fontFamily: FONT, fontSize: "19px",
        color: "#ffffff", backgroundColor: "#d90429", padding: { x: 7, y: 2 },
        stroke: "#000", strokeThickness: 3 }).setOrigin(.5).setDepth(8).setVisible(false);
      bg.on("pointerover", () => { if (this.cursor !== i) { this.cursor = i; this.refresh(); } });
      bg.on("pointerdown", () => { audioInit(); this.cursor = i; this.refresh(); this.confirm(); });
      this.cards.push({ bg, frame, cardImg, tag, parts: [bg, img, nameT, cardImg].filter(Boolean), locked,
        shaking: false, x, y });
    });

    codePlate(this, 872, 646, 668, 40, { accent: 0x35e6ff }).setDepth(4);
    this.infoText = this.add.text(872, 646, "", { fontFamily: FONT_UI, fontSize: "19px",
      fontStyle: "bold", color: "#ffffff", align: "center",
      stroke:"#000", strokeThickness:4 }).setOrigin(.5).setDepth(5);
    this.lockMsg = this.add.text(W/2, 620, "", { fontFamily: FONT, fontSize: "19px",
      color: "#ff5b6a", stroke: "#000", strokeThickness: 4 })
      .setOrigin(.5).setAlpha(0).setDepth(20);
    smallButton(this, 150, 676, "menu-btn-back", "◀ INDIETRO", () => this.back(), 210, 42);
    smallButton(this, 382, 676, "menu-btn-confirm", "CONFERMA ▶", () => this.confirm(), 220, 42);
    v2img(this, 760, 676, "hint-frecce", 220, 50, 8);
    v2img(this, 992, 676, "hint-invio", 230, 50, 8);
    v2img(this, 1180, 676, "hint-esc", 190, 50, 8);
    this.add.text(1238, 676, "FRECCE: SCEGLI  •  INVIO: CONFERMA  •  ESC: INDIETRO",
      { fontFamily: FONT_UI, fontSize: "18px", fontStyle: "bold", color: "#ffffff",
        stroke:"#000", strokeThickness:4, backgroundColor:"rgba(5,5,12,.92)",
        padding:{x:14,y:6} }).setOrigin(1,.5).setDepth(8).setVisible(false);
    this.refresh();
  }
  refresh() {
    const mode = this.registry.get("mode");
    const cursorTag = mode === "cpucpu" ? (this.step === 0 ? "CPU1" : "CPU2")
      : this.step === 0 ? "P1" : mode === "2p" ? "P2" : "CPU";
    const cursorColor = this.step === 1 ? 0x35e6ff : 0xffd21f;
    this.cards.forEach((card, i) => {
      const on = i === this.cursor;
      const chosen0 = this.step === 1 && this.registry.get("chosen")[0] === i;
      card.frame.clear();
      if (on) {
        card.frame.fillStyle(this.step === 1 ? 0x00c8ff : 0xff7a00, .24)
          .fillRect(card.x - 56, card.y - 72, 112, 144);
        bolt(card.frame, card.x - 52, card.y - 62, .55, cursorColor, .95);
        bolt(card.frame, card.x + 52, card.y + 62, .55, cursorColor, .95);
      }
      card.frame.lineStyle(on ? 4 : 2, on ? cursorColor : chosen0 ? 0xff4657 : 0x5a6a82, 1)
        .strokeRect(card.x - 50, card.y - 66, 100, 132);
      if (card.cardImg && this.textures.exists(on ? (this.step === 1 ? "v2-card-p2-clean" : "v2-card-p1-clean") : "v2-card-normale-clean"))
        card.cardImg.setTexture(on ? (this.step === 1 ? "v2-card-p2-clean" : "v2-card-p1-clean") : (card.locked ? "v2-card-locked-clean" : "v2-card-normale-clean"))
          .setDisplaySize(on ? 122 : 112, on ? 164 : 150);
      card.tag.setVisible(on || chosen0)
        .setText(on ? cursorTag : (mode === "cpucpu" ? "CPU1" : "P1"));
      card.tag.setBackgroundColor(on && this.step === 1 ? "#0077b6" : "#d90429");
    });
    const c = CHARS[this.cursor], locked = !isCharUnlocked(this.cursor);
    const heroKey = "hero-" + c.id;
    if (this.heroImg) {
      this.heroImg.setTexture(hasTex(this, heroKey) ? heroKey : "portrait-" + c.id);
      const k = Math.min(336 / this.heroImg.width, 428 / this.heroImg.height);
      this.heroImg.setDisplaySize(this.heroImg.width * k, this.heroImg.height * k);
      this.heroImg.setFlipX(this.step === 1);
      if (locked) this.heroImg.setTint(0x55555f).setAlpha(.55);
      else this.heroImg.clearTint().setAlpha(1);
    }
    this.heroName.setText(c.name.toUpperCase());
    this.heroName.setScale(this.heroName.width > 360 ? 360 / this.heroName.width : 1);
    this.heroStyle.setText("STILE: " + c.title.toUpperCase());
    STATS.forEach(([lab, frac, val], j) => {
      this.statLabels[j].setText(String(val(c)));
      const bar = this.statBars[j];
      this.drawStat(bar.g, bar.x, bar.y, frac(c), bar.color);
    });
    this.specialText.setText(locked ? "BLOCCATO — IN ARRIVO" :
      `SPECIALE: ${c.special}   •   SUPER: ${c.super}`);
    this.infoText.setText(locked ? `${c.name}: BLOCCATO` : c.desc);
    this.infoText.setScale(this.infoText.width > 620 ? 620 / this.infoText.width : 1);
  }
  denied() {
    sfx.back();
    const card = this.cards[this.cursor];
    this.lockMsg.setText(`🔒 ${CHARS[this.cursor].name}: bloccato, arriva più avanti.`);
    this.tweens.killTweensOf(this.lockMsg);
    this.lockMsg.setAlpha(1);
    this.tweens.add({ targets: this.lockMsg, alpha: 0, delay: 1600, duration: 500 });
    if (card && !card.shaking) {
      card.shaking = true;
      this.tweens.add({ targets: card.parts, x: "+=9", duration: 45, yoyo: true, repeat: 3,
        onComplete: () => { card.shaking = false; } });
    }
  }
  confirm() {
    if (this.confirmed) return;
    if (!isCharUnlocked(this.cursor)) { this.denied(); return; }
    this.confirmed = true;
    stopVoices();
    sfx.confirm();
    const mode = this.registry.get("mode"), i = this.cursor;
    const chosen = [...this.registry.get("chosen")];
    if (mode === "arcade") {
      chosen[0] = i;
      const order = arcadeOrderFor(i); // avversari sbloccati + finale mirror
      this.registry.set("arcade", { step: 0, order });
      chosen[1] = order[0];
      this.registry.set("chosen", chosen);
      this.scene.start("StageSelect");
    } else if (this.step === 0) {
      chosen[0] = i; this.registry.set("chosen", chosen);
      this.scene.start("Select", { step: 1 });
    } else {
      chosen[1] = i; this.registry.set("chosen", chosen);
      if (mode === "training") {
        // Training: niente scelta del livello, Training Room automatica.
        this.registry.set("stageIdx",
          stageIdxForMode(mode, this.registry.get("stageIdx")));
        this.scene.start("Versus");
      } else {
        this.scene.start("StageSelect");
      }
    }
  }
  back() {
    stopVoices(); sfx.back();
    this.scene.start(this.step === 1 ? "Select" : "Title", { step: 0 });
  }
  update() {
    pollPads();
    let c = this.cursor;
    if (wasPressed("ArrowLeft") || wasPressed("KeyA")) c = (c + CHARS.length - 1) % CHARS.length;
    if (wasPressed("ArrowRight") || wasPressed("KeyD")) c = (c + 1) % CHARS.length;
    if (wasPressed("ArrowDown") || wasPressed("KeyS")) c = (c + 1) % CHARS.length;
    if (wasPressed("ArrowUp") || wasPressed("KeyW")) c = (c + CHARS.length - 1) % CHARS.length;
    if (c !== this.cursor) { this.cursor = c; sfx.select(); this.refresh(); }
    if (wasPressed("KeyM")) { audioInit(); toggleMute(); }
    if (wasPressed("Enter") || wasPressed("Space")) { audioInit(); this.confirm(); }
    if (wasPressed("Escape")) this.back();
    clearPressed();
  }
}

// StageSelect v2: 4 card grandi in fila (una per stage
// reale), centrate nel canvas 1280x720. Navigazione con wrap:
// sinistra/su = precedente, destra/giu' = successivo (tastiera
// frecce/WASD e gamepad D-pad/analogico via pollPads), mouse/touch
// su hover e click. La conferma ha priorita' sul movimento: il
// pulsante ○ del pad mappa anche su "su" (salto), senza priorita'
// confermerebbe lo stage sbagliato.
export const STAGE_SELECT_LAYOUT = { columns: 4, cardW: 292, cardH: 320,
  gapX: 308, centerY: 382, posterW: 268, posterH: 152 };
export function moveStageCursor(pos, delta, total) {
  if (!total) return 0;
  return ((pos + delta) % total + total) % total;
}

export class StageSelectScene extends Phaser.Scene {
  constructor() { super("StageSelect"); }
  preload() {
    beginSceneLoad(this, "Caricamento stage…", () => queueStageSelectAssets(this));
  }
  create() {
    hideLoading();
    visibleStageIndexes().forEach(i => registerStageCard(this, i));
    posterBg(this, this.registry.get("stageIdx"), { shade: .42, clean:true });
    voice("scegli-livello");
    const chosen = this.registry.get("chosen");
    v2img(this, W/2, 54, "titolo-stage", 520, 110, 46) || slashTitle(this,W/2,54,"SELEZIONE STAGE",52);
    plateText(this, W/2, 124, 520, 40,
      `${CHARS[chosen[0]].name} VS ${CHARS[chosen[1]].name}`,
      { fontSize: 23, color: "#ffe45c" });
    this.add.text(W/2, 170, "4 stage reali • sfondi animati in video-loop",
      { fontFamily: FONT_UI, fontSize: "20px", color: "#ffffff",
        stroke: "#000", strokeThickness: 4,
        backgroundColor: "rgba(5,5,12,.94)", padding: { x: 16, y: 6 } }).setOrigin(.5);
    this.confirmed = false;
    this.visibleStages = visibleStageIndexes(); // i 4 stage reali
    const resolved = resolveStageIdx(this.registry.get("stageIdx"));
    this.cursorPos = resolved >= 0 ? this.visibleStages.indexOf(resolved) : 0;
    if (this.cursorPos < 0) this.cursorPos = 0;
    this.cursor = this.visibleStages[this.cursorPos] ?? -1;
    this.cards = [];
    const L = STAGE_SELECT_LAYOUT;
    this.visibleStages.forEach((i, pos) => {
      const st = STAGES[i];
      const locked = !isStageUnlocked(i);
      const x = W/2 + (pos - (this.visibleStages.length - 1) / 2) * L.gapX;
      const y = L.centerY;
      const glow = this.add.graphics();
      glow.fillStyle(0xff7a00,.20).fillRect(x-L.cardW/2-10,y-L.cardH/2-10,L.cardW+20,L.cardH+20);
      glow.setVisible(false);
      const bg = this.add.rectangle(x, y, L.cardW, L.cardH, 0x05070f, .98)
        .setStrokeStyle(2, locked ? 0x33333f : 0x5a1a24)
        .setInteractive({ useHandCursor: true });
      // Frame "card" ritagliato in loader: niente maschere geometriche
      // (fragili e causa di blocco scena), immagine già in proporzione card.
      const hasCard = !!st.file && hasTex(this, "stage-" + st.id);
      const img = hasCard ? this.add.image(x, y - 72, "stage-" + st.id, "card")
        : this.add.rectangle(x, y - 72, L.posterW, L.posterH, 0x14141c, 1)
            .setStrokeStyle(2, 0x33333f);
      if (hasCard) img.setDisplaySize(L.posterW, L.posterH);
      const stageFrame = this.add.graphics().setDepth(6);
      stageFrame.lineStyle(3,0xffb020,.95).strokeRect(x-L.posterW/2,y-72-L.posterH/2,L.posterW,L.posterH);
      const parts = [bg, img, stageFrame].filter(Boolean);
      if (!hasCard) parts.push(this.add.text(x, y - 72, st.name,
        { fontFamily: FONT, fontSize: "25px", fontStyle: "italic", align: "center",
          color: "#dce8f5", stroke: "#000", strokeThickness: 4 }).setOrigin(.5));
      const namePlate = plateText(this, x, y + 34, 272, 42, st.name,
        { fontSize: 25, stroke: 0xffb020,
          color: locked ? "#d4dbe8" : "#ffffff" });
      parts.push(...namePlate.parts);
      parts.push(this.add.text(x, y + 74, st.sub,
        { fontFamily: FONT_UI, fontSize: "17px", color: "#7ee7ff",
          stroke: "#000", strokeThickness: 4 }).setOrigin(.5));
      parts.push(this.add.text(x, y + 116, st.desc,
        { fontFamily: FONT_UI, fontSize: "17px", color: "#ffffff",
          stroke: "#000", strokeThickness: 3,
          align: "center", wordWrap: { width: 262 }, lineSpacing: 2 }).setOrigin(.5));
      bg.on("pointerover", () => { if (this.cursorPos !== pos) {
        this.cursorPos = pos; this.cursor = i; this.refresh(); } });
      bg.on("pointerdown", () => { safeAudio(); this.cursorPos = pos; this.cursor = i;
        this.refresh(); this.confirm(); });
      this.cards.push({ bg, glow, parts, locked, shaking: false, stageIdx: i, pos, x, y });
    });
    this.lockMsg = this.add.text(W/2, 576, "",
      { fontFamily: FONT, fontSize: "19px", color: "#ff5b6a", stroke: "#000", strokeThickness: 4 })
      .setOrigin(.5).setAlpha(0).setDepth(20);
    smallButton(this, 452, 640, "menu-btn-back", "◀ INDIETRO", () => this.back(), 220, 52);
    smallButton(this, 828, 640, "menu-btn-confirm", "CONFERMA ▶", () => this.confirm(), 230, 52);
    this.add.text(W/2, 690, hasPlayableStage()
      ? "FRECCE / A-D: scegli   •   INVIO: conferma   •   ESC: indietro"
      : "Nessuno stage giocabile al momento",
      { fontFamily: FONT_UI, fontSize: "20px", color: "#ffffff",
        stroke: "#000", strokeThickness: 4,
        backgroundColor: "rgba(5,5,12,.96)", padding: { x: 18, y: 6 } }).setOrigin(.5);
    this.refresh();
  }
  refresh() {
    this.cards.forEach((card, pos) => {
      const on = pos === this.cursorPos;
      card.bg.setStrokeStyle(on ? 6 : 2,
        on ? (card.locked ? 0xff5b6a : 0xffd21f) : (card.locked ? 0x33333f : 0x5a1a24));
      if (card.glow) card.glow.setVisible(on);
    });
  }
  denied() {
    // Guardia di sicurezza (i 4 stage reali sono tutti sbloccati):
    // suono, messaggio e card che trema se uno stage fosse bloccato.
    sfx.back();
    const card = this.cards[this.cursorPos];
    this.lockMsg.setText(`🔒 ${STAGES[this.cursor].name}: bloccato, in arrivo più avanti.`);
    this.tweens.killTweensOf(this.lockMsg);
    this.lockMsg.setAlpha(1);
    this.tweens.add({ targets: this.lockMsg, alpha: 0, delay: 1600, duration: 500 });
    if (card && !card.shaking) {
      card.shaking = true;
      this.tweens.add({ targets: card.parts, x: "+=9", duration: 45, yoyo: true, repeat: 3,
        onComplete: () => { card.shaking = false; } });
    }
  }
  confirm() {
    if (this.confirmed) return;
    if (!isStageUnlocked(this.cursor)) { this.denied(); return; }
    this.confirmed = true;
    stopVoices();
    sfx.confirm();
    this.registry.set("stageIdx", this.cursor);
    this.scene.start("Versus");
  }
  back() { stopVoices(); sfx.back(); this.scene.start("Select", { step: 0 }); }
  update() {
    safe("pollPads StageSelect", () => pollPads());
    // Conferma prima del movimento (○ pad = conferma + "su").
    if (wasPressed("Enter") || wasPressed("Space")) {
      audioInit(); this.confirm(); clearPressed(); return;
    }
    if (wasPressed("Escape")) { this.back(); clearPressed(); return; }
    let delta = 0;
    if (wasPressed("ArrowLeft") || wasPressed("KeyA") ||
        wasPressed("ArrowUp") || wasPressed("KeyW")) delta -= 1;
    if (wasPressed("ArrowRight") || wasPressed("KeyD") ||
        wasPressed("ArrowDown") || wasPressed("KeyS")) delta += 1;
    if (delta) {
      this.cursorPos = moveStageCursor(this.cursorPos, delta, this.visibleStages.length);
      this.cursor = this.visibleStages[this.cursorPos];
      safe("sfx StageSelect", () => sfx.select()); this.refresh();
    }
    if (wasPressed("KeyM")) { audioInit(); toggleMute(); }
    clearPressed();
  }
}

export class VersusScene extends Phaser.Scene {
  constructor() { super("Versus"); }
  preload() {
    // ann-vs + asset del match scelto: Fight parte senza attese.
    beginSceneLoad(this, "Preparazione combattimento…", () =>
      queueVersusAssets(this, this.registry.get("chosen"), this.registry.get("stageIdx")));
  }
  create() {
    hideLoading();
    (this.registry.get("chosen") || []).forEach(ci => registerPortraitFrames(this, ci));
    registerStageCard(this, stageIdxForMode(this.registry.get("mode"), this.registry.get("stageIdx")));
    this.leaving = false; // scene Phaser riusate: senza reset la rivincita si blocca qui
    // Transizione armata PRIMA di audio/immagini/tween: anche se un asset
    // o l'audio lanciassero un'eccezione più sotto, il VS deve avanzare.
    // Doppio binario: timer Phaser + watchdog setTimeout reale (se il
    // Clock della scena restasse fermo) + skip click/Invio in update.
    this.versusStartedAt = Date.now();
    const go = () => {
      if (this.leaving) return;
      this.leaving = true;
      if (this.versusWatchdog) { clearTimeout(this.versusWatchdog); this.versusWatchdog = null; }
      const target = stageIdxForMode(this.registry.get("mode"),
        this.registry.get("stageIdx")) >= 0 ? "Fight" : "Title";
      console.info("[ABA] Versus -> " + target);
      try { this.scene.start(target); }
      catch (e) {
        console.warn("[ABA] Versus -> " + target + " fallita, riprovo Title:", e);
        this.leaving = false;
        this.versusWatchdog = setTimeout(go, 250);
      }
    };
    this.goFight = go;
    this.time.delayedCall(2600, go);
    this.versusWatchdog = setTimeout(go, 3400);
    this.events.once("shutdown", () => {
      if (this.versusWatchdog) { clearTimeout(this.versusWatchdog); this.versusWatchdog = null; }
    });
    this.input.on("pointerdown", () => { try { audioInit(); } catch (e) { console.warn("[ABA] audioInit VS:", e); } go(); });
    const chosen = this.registry.get("chosen").map(resolveCharIdx); // mai bloccati
    this.registry.set("chosen", chosen);
    // In Training lo stage è forzato alla Training Room anche se il
    // registry arrivasse con un'altra selezione (rivincita/cambio).
    const stageIdx = stageIdxForMode(this.registry.get("mode"),
      this.registry.get("stageIdx"));
    this.registry.set("stageIdx", stageIdx);
    const st = stageIdx >= 0 ? STAGES[stageIdx] : null;
    posterBg(this, stageIdx, { shade: .38, clean:true });
    if (!st) {
      // Fallback senza stage giocabili: messaggio chiaro e ritorno al menu.
      this.noStage = true;
      this.add.rectangle(W/2, H/2, 900, 300, 0x080a14, .94).setStrokeStyle(3, 0xffb020);
      this.add.text(W/2, 292, "NESSUNO STAGE GIOCABILE", { fontFamily: FONT,
        fontSize: "42px", fontStyle: "italic", color: "#ffffff",
        stroke: "#8f0a18", strokeThickness: 7 }).setOrigin(.5);
      this.add.text(W/2, 366,
        "Nessuno stage giocabile al momento.\nPremi Invio o tocca per tornare al menu.",
        { fontFamily: FONT_UI, fontSize: "24px", align: "center",
          color: "#dce8f5" }).setOrigin(.5);
      return;
    }
    voice("versus");
    const themeChar = chosen[Math.random() < .5 ? 0 : 1];
    playTrack(CHARS[themeChar].theme);
    codePlate(this,W/2,52,560,48,{accent:0xffd21f}).setDepth(18);
    this.add.text(W/2,52,`${st.name}  •  ${st.sub}`,{fontFamily:FONT,fontSize:"27px",fontStyle:"italic",color:"#fff",stroke:"#000",strokeThickness:5}).setOrigin(.5).setDepth(19);
    chosen.forEach((ci, side) => {
      const c = CHARS[ci], x = side === 0 ? 330 : 950;
      this.add.rectangle(x,368,392,500,0x070a16,.34).setStrokeStyle(3,side?0x35e6ff:0xff2233).setDepth(3);
      const img = fitImage(this, x, 336, "hero-" + c.id, 348, 438) ||
        this.add.image(x, 322, "portrait-" + c.id);
      if (!hasTex(this, "hero-" + c.id)) img.setScale(Math.min(348 / img.width, 438 / img.height));
      img.setDepth(5); img.clearTint?.().setAlpha(1);
      if (side === 1) img.setFlipX(true); // P2 guarda verso il centro
      v2img(this, side === 0 ? 150 : W - 150, 92, side === 0 ? "tag-p1" : "tag-p2", 170, 80, 20);
      codePlate(this,x,552,360,52,{selected:side===0,accent:side?0x35e6ff:0xffd21f}).setDepth(18);
      const nameT=this.add.text(x,552,c.name.toUpperCase(),{fontFamily:FONT,fontSize:"32px",fontStyle:"italic",color:"#fff",stroke:"#000",strokeThickness:5}).setOrigin(.5).setDepth(19);
      if(nameT.width>320)nameT.setScale(320/nameT.width);
      this.add.text(x, 612, `“${c.quote}”`, { fontFamily: FONT_UI, fontSize: "20px", color: "#ffffff", stroke:"#000", strokeThickness:4, backgroundColor:"rgba(5,5,12,.92)", padding:{x:12,y:5},
        wordWrap: { width: 370 }, align: "center" }).setOrigin(.5);
    });
    const vsGlow=this.add.graphics().setDepth(19);
    vsGlow.fillStyle(0xff7a00,.22).fillCircle(W/2,368,104);
    bolt(vsGlow,W/2-92,300,1.5,0xffd21f,.95); bolt(vsGlow,W/2+92,436,1.5,0x35e6ff,.95);
    const vsImg=v2img(this,W/2,368,"vs",300,314,20);
    const vsText=vsImg||this.add.text(W/2,368,"VS",{fontFamily:FONT,fontSize:"132px",fontStyle:"italic",color:"#ffd21f",stroke:"#5a0a12",strokeThickness:14}).setOrigin(.5).setDepth(20);
    this.tweens.add({targets:vsText,scale:1.1,duration:260,yoyo:true,repeat:3});
    codePanel(this,W/2,642,430,72,0xffd21f,.96).setDepth(18);
    if(hasTex(this,"stage-"+st.id)){const th=this.add.image(W/2-150,642,"stage-"+st.id,"card"); th.setDisplaySize(112,64).setDepth(19);}
    this.add.text(W/2+42,642,st.name,{fontFamily:FONT,fontSize:"30px",color:"#fff",stroke:"#000",strokeThickness:5}).setOrigin(.5).setDepth(19);
    this.add.text(W/2, 706, "○/Invio o tocco per saltare",
      { fontFamily: FONT_UI, fontSize: "18px", color: "#ffffff", stroke:"#000", strokeThickness:4, backgroundColor:"rgba(5,5,12,.94)", padding:{x:14,y:4} }).setOrigin(.5);
  }
  update() {
    // Fallback temporale in update: se Clock/tween fossero fermi ma la
    // scena si aggiorna, dopo 3,2s reali si entra comunque in Fight.
    if (!this.leaving && this.versusStartedAt && Date.now() - this.versusStartedAt > 3200) this.goFight();
    try { pollPads(); } catch (e) { console.warn("[ABA] pollPads VS:", e); }
    if (wasPressed("KeyM")) { try { audioInit(); toggleMute(); } catch (e) { console.warn("[ABA] audio VS:", e); } }
    if (wasPressed("Enter") || wasPressed("Space")) { try { audioInit(); } catch (e) { console.warn("[ABA] audioInit VS:", e); } this.goFight(); }
    clearPressed();
  }
}

export class MatchEndScene extends Phaser.Scene {
  constructor() { super("MatchEnd"); }
  preload() {
    beginSceneLoad(this, "Caricamento risultato…", () =>
      queueMatchEndAssets(this, this.registry.get("chosen"), this.registry.get("winner") ?? 0));
  }
  create() {
    hideLoading();
    registerEyesFrame(this, (this.registry.get("chosen") || [0, 1])[this.registry.get("winner") ?? 0]);
    posterBg(this, this.registry.get("stageIdx"), { shade: .48, clean:true });
    const chosen = this.registry.get("chosen").map(resolveCharIdx);
    this.registry.set("chosen", chosen);
    const mode0 = this.registry.get("mode"), arcade0 = this.registry.get("arcade");
    const winnerSide = this.registry.get("winner") ?? 0;
    const w = CHARS[chosen[winnerSide]];
    const eyes = this.add.image(W/2, 84, "eyes-" + w.id, "end");
    eyes.setDisplaySize(W, 168); // frame cover: occhi non schiacciati
    this.add.rectangle(W/2, 172, W, 8, 0xe1061b);
    const arcadeWon = mode0 === "arcade" && winnerSide === 0 && arcade0 && arcade0.step >= arcade0.order.length - 1;
    slashTitle(this, W/2, 214, "RISULTATI INCONTRO", 46);
    const hero = fitImage(this, 300, 486, "hero-" + w.id, 390, 390);
    if (hero) hero.setDepth(5);
    v2img(this, 300, 560, "you-win", 380, 162, 6); codePlate(this, 300, 642, 430, 58, { selected: true }).setDepth(6);
    const winT = this.add.text(300, 642, arcadeWon ? `${w.name.toUpperCase()} CAMPIONE!` : `${w.name.toUpperCase()} VINCE!`,
      { fontFamily: FONT, fontSize: "42px", fontStyle: "italic", color: "#fff",
        stroke: "#5a0a12", strokeThickness: 7 }).setOrigin(.5).setDepth(7);
    if (winT.width > 400) winT.setScale(400 / winT.width);
    codePanel(this, 900, 356, 560, 190, 0xffb020, .96).setDepth(4);
    this.add.text(900, 292, `“${w.quote}”`, { fontFamily: FONT_UI, fontSize: "23px",
      fontStyle: "bold", color: "#ffffff", align: "center", wordWrap: { width: 500 },
      stroke:"#000", strokeThickness:4 }).setOrigin(.5).setDepth(5);
    this.add.text(900, 356, `${w.title}  •  Speciale: ${w.special}
Super: ${w.super}`,
      { fontFamily: FONT_UI, fontSize: "20px", color: "#ffe45c", align: "center",
        stroke:"#000", strokeThickness:4 }).setOrigin(.5).setDepth(5);
    const mode = this.registry.get("mode"), arcade = this.registry.get("arcade");
    const items = [];
    if (mode === "arcade" && winnerSide === 0 && arcade && arcade.step < arcade.order.length - 1) {
      items.push({ label: "PROSSIMA TAPPA ARCADE →", action: () => {
        arcade.step++;
        const ch = [...chosen]; ch[1] = resolveCharIdx(arcade.order[arcade.step]);
        this.registry.set("chosen", ch);
        this.registry.set("arcade", arcade);
        this.registry.set("stageIdx", randomUnlockedStageIdx());
        this.scene.start("Versus");
      }});
    }
    items.push(
      { label: "RIVINCITA", action: () => this.scene.start("Versus") },
      { label: "SELEZIONE PERSONAGGIO", action: () => this.scene.start("Select", { step: 0 }) },
      { label: "TORNA AL MENU", action: () => this.scene.start("Title") },
    );
    this.menu = new MenuList(this, items, 900, 500, 520, 58, { depth: 10 });
  }
  update() { this.menu.update(); }
}
