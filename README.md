<p align="center">
  <img src="assets/menu/logo-alpha.png" alt="Akiba Brawlers Alpha" width="760">
</p>

<h1 align="center">🥊 Akiba Brawlers Alpha — v2.3</h1>

<p align="center">
  <img src="assets/menu/social-preview-alpha.png" alt="Akiba Brawlers Alpha — locandina" width="100%">
</p>

**Akiba Brawlers Alpha** è un picchiaduro 2D giocabile direttamente nel browser,
senza installazione: **6 lottatori** con special e super ad hoc, **4 stage
animati** di Tokyo con parallax, combo, parata perfetta, dash, presa,
stordimento e IA a 3 difficoltà. Arcade, Versus CPU, 2 giocatori sulla stessa
tastiera, CPU contro CPU e Training. Motore **Phaser 3** (MIT, gratuito),
sprite/stage/musiche/voci originali: progetto fan-made non commerciale.

## ▶️ Gioca ora

**[https://sciascillo.github.io/akiba-brawlers-alpha-v23/](https://sciascillo.github.io/akiba-brawlers-alpha-v23/)**

Pagina diretta: logo Alpha sopra, gioco subito sotto, niente sito intorno.

## I lottatori (6)

| Lottatore | Titolo | Special | Super |
|---|---|---|---|
| sciascillo | Guardia pesante | Restauro del retrogame | Referto chiuso |
| Bass | Passo leggero | Non indugiamo oltre | Tempo rubato |
| Zechs | Pugni rossi | La cometa rossa | Impatto della colonia |
| Momo Gunplagirl | Gunpla e artiglieria | Renault FT | Sbarramento totale |
| Enigmimmo | L'ombra enigmatica | Lettera Minatoria | Ultima lettera |
| Ciel | La segreta | Nobu! | Nobu, pensaci tu |

## Gli stage (4)

- **Akihabara** — neon, maid alla palizzata e treno Yamanote sul ponte.
- **Tempio Sensoji** (Asakusa) — il tempio al tramonto, tra ciliegi e incenso.
- **Odaiba - Diver City** — il Gundam si trasforma davanti alla folla.
- **Training Room** — la palestra bianca, centro libero per allenarsi.

Tutti e 4 con sfondo animato in video-loop e parallax.

## Comandi

| Azione | Giocatore 1 | Giocatore 2 |
|---|---|---|
| Muoviti / parata | A / D (indietro = parata) | ← / → |
| Salto / accovacciato | W / S | ↑ / ↓ |
| Pugno / Calcio | F / G | , / . |
| Special (25 energia) | H | / |
| Super (50 energia) | U | ' |
| Presa | J | K |
| Dash | Shift sinistro + direzione | Shift destro + direzione |
| Provocazione | T | L |

**P** pausa • **M** audio • **Q** menu • **B** hitbox in allenamento.
Controller PlayStation: ○ conferma/salto, ✕ annulla, □ pugno, △ calcio,
R1 special, R2 super, L1 provocazione, L2 dash, L3 presa, Start pausa.
Combo: F→F→G · F→F→F · F→G · G→F · S+F→S+F→S+G, cancel in special/super.
Parata perfetta con un tocco indietro al momento giusto.

## Motore: Phaser 3 — gratuito, browser, nessuna dipendenza a pagamento

- **Phaser 3.60** è open source con **licenza MIT**: gratuito per uso commerciale
  e non, gira interamente nel browser, nessuna build a pagamento, nessun plugin
  commerciale. È vendorizzato in `lib/phaser.min.js` con la sua licenza in
  `lib/PHASER-LICENSE.md`: il gioco non dipende da CDN.
- Struttura da gioco da console: scene Boot/Preload con barra di caricamento,
  Title, selezione personaggio/stage, Versus, Fight, MatchEnd;
  Scale Manager FIT + schermo intero, tween, particelle, input
  tastiera/gamepad/touch unificati.

## Changelog

- **v2 — Primi piani volti nella selezione**: card di selezione personaggio con ritratti ravvicinati sul volto per tutti e 6 i lottatori, niente più mezzo busto nelle card.
- **v1.35 — Barriere e musiche**: barriere di parata personalizzate per personaggio, nuova musica start menu, Select Your Hero e tema Zechs.
- **v1.34 — Gioco in alto e menu scoperto**: pagina con hero compatta e
  sezione gioco subito sotto, a larghezza piena; su mobile niente più gioco
  piccolo in fondo, pulsante schermo intero evidente. Corretto il pannello
  menu Title che copriva le voci (rettangolo nero): voci ora sopra il
  pannello, leggibili, pannello più leggero.
- **v1.33 — Akiba Brawlers, fuori dall'Alpha**: il gioco lascia ufficialmente
  la fase Alpha e si chiama **Akiba Brawlers** ovunque (sito, gioco, titoli,
  meta, footer e README); versione `1.33` senza suffisso `-alpha`. Nuovo logo
  animato in testa a questa pagina (`assets/menu/logo-animato.gif`) e nuova
  locandina social (`assets/menu/social-preview.png`, usata anche come
  `og:image` del sito). Lo slug della repo resta `akiba-brawlers-alpha` e
  l'URL di gioco non cambia. Title corretta: pannello menu quasi opaco, voci Bangers chiare su placche solide (niente bottoni vecchi scuri), selezione rossa evidente, descrizione e istruzioni complete non tagliate. Le voci di changelog qui sotto sono storiche e
  citano ancora le versioni Alpha: **siamo usciti dall'Alpha con la v1.33**.
- **v1.32-alpha — Grafica nuova generazione e sito ridisegnato**: mockup approvato da Jameson implementato in gioco e pagina, stessa identità visiva. Logo Akiba Brawlers in ogni schermata, niente font di sistema: Bangers per titoli/nomi, Rajdhani per testi, Archivo Black per badge (`assets/fonts/`, licenza OFL in `docs/FONTS.md`). Title con eroi sfumati a rotazione (coppia casuale a ogni avvio, crossfade ~6s tra tutti e 6, glow rosso/ciano), selezione personaggio con hero grande/statistiche/griglia ritratti, Versus con split diagonale rosso/ciano, VS dorato, quote e card stage; stile vetro diagonale neon esteso a caricamento, opzioni, selezione stage, pausa, HUD e vittoria. Sito completamente ridisegnato: landing con logo grande ed eroi sfumati a rotazione, gioco incorporato prominente con pulsante gioca/schermo intero, sezioni lottatori (special/super corrette), stage reali e comandi, responsive mobile, caricamento elegante con logo. Odaiba: stage alzato ancora (offset -46, zoom 1.07) e ground 672, i personaggi stanno più in basso, quasi al bordo inferiore, sul selciato in primo piano e non più troppo in alto davanti alle siepi.
- **v1.31-alpha — Parallax, ground per stage, effetti nuovi, pulizia legacy** (nuova numerazione decisa da Jameson: da ora 1.31, 1.32, 1.33…; questo rilascio sarebbe stato la 1.3.12): camera parallax sui 4 stage (sfondo video/poster scalato che segue il punto medio dei lottatori + layer foreground sfocato in contro-movimento), pavimento corretto per stage (Odaiba groundY 646, Sensoji reframe, ombra a terra sempre visibile), effetti rifatti (scudo esagonale block, hit-spark/slash, parry flash, shockwave, dust, sparks a scia), rimosso fallback atlas legacy rotto e codice treno/maid morto, rimossa schermata Intro con logo AiSlop (Boot va diretto al menu principale, asset eliminato), suite test intera verde. Ultimate Zechs rinominata "Impatto della colonia": colonia spaziale dalla reference di Jameson, animata in 4 frame con fiamme di rientro realistiche (plasma, fumo, detriti), che cade in diagonale sull'avversario con ombra di avviso e impatto ad area (special "La cometa rossa" invariata). Suoni nuovi scelti uno ad uno da Jameson: generici reali CC0/liberi (pugno cinematografico con sub, calcio profondo, swing secco, block guantone, schivata d'aria, salto leggero, KO caduta enorme, UI blip/moneta/percussione) e special/super ad hoc per ogni personaggio, inclusa la voce vera di Bass "Ma non indugiamo oltre" sopra il disco rotante e il carro T-26 reale per Momo (fonti in `docs/SOUNDS.md`); vecchi SFX Kenney rimossi.
- **v1.3.11-alpha — Pulizia stage: solo i 4 reali**: restano solo gli stage rifatti con sfondo animato in video-loop funzionante e poster coerente — Akihabara, Tempio Sensoji, Odaiba - Diver City e Training Room, tutti visibili, sbloccati e giocabili (StageSelect ridisegnata con 4 card grandi in fila, Arcade/random solo tra questi, Training Room sempre obbligatoria in Training). Rimossi il doppione statico Akihabara Old e gli stage con solo poster statico generato (Dotonbori Ponte, Kabukicho Gate, Den Den Town, Mitaka), insieme agli asset orfani della vecchia Odaiba (`odaiba-loop.mp4`, `odaiba-poster.jpg`) e ai 4 poster generati; ripulito anche il codice FX/NPC morto di quegli stage. Nessun nuovo stage finché non è rifatto davvero con video-loop.
- **v1.3.10-alpha — Hero aggiornate**: hero, ritratti e occhi di tutti i personaggi rigenerati dai totalbody aggiornati di Jameson; Ciel con Nobu ai suoi piedi.
- **v1.3.9-alpha — Stage tutti sbloccati, hero corrette, Nobu animato, suoni reali CC0**: tutti gli stage selezionabili con poster nuovi per Dotonbori, Kabukicho, Den Den Town e Mitaka; hero Ciel corretta (niente più sbiadita), hero sciascillo ricentrata; Nobu, la special di Ciel, ora corre animato in 6 frame dalla reference di Jameson; ripuliti riferimenti ad asset stage mancanti; tutti gli effetti sonori sintetizzati sostituiti da registrazioni reali Kenney in licenza CC0 (`assets/sfx/`, fonti in `docs/SOUNDS.md`), temi e voci invariati.
- **v1.3.8-alpha — Ciel nel roster, sheet Enigmimmo, fix cache**: Ciel, "La segreta", entra come sesto personaggio con moveset, stats e special "Nobu!" importati dalla versione Classic (sheet in alta risoluzione sulle pose di sciascillo, ritratto/occhi/tema Classic, hero nuovo); nuova sheet in alta risoluzione anche per Enigmimmo; fix cache: le sheet (e ritratti/hero/occhi/speciali) sono caricate con query di versione, così il browser non riusa sheet vecchie con coordinate nuove.
- **v1.3.7-alpha — Nuove sheet Bass, Zechs e Momo**: sheet e mirror in alta risoluzione rigenerati ridisegnando Bass, Zechs e Momo Gunplagirl sulle pose approvate di sciascillo (31 animazioni, 180 frame ciascuno, identità dai riferimenti forniti); Momo visibilmente più bassa di Zechs come da proporzioni reali. sciascillo ed Enigmimmo invariati.
- **v1.3.6-alpha — Sheet completa sciascillo (animazioni E-H)**: aggiunte le clip E kicks, F air-special-moves, G throw-special-super e H reactions in `assets/clips/sciascillo/`; sheet e mirror rigenerati con tutte le 31 animazioni dalle clip approvate (calci, aeree, throw/special/super e reazioni ora nuovi).
- **v1.3.5-alpha — Ritratto sciascillo corretto e nuovo tema Enigmimmo**: ritratto e occhi di sciascillo aggiornati ai file v9 esistenti (niente più riquadro nero in selezione/HUD); tema di Enigmimmo sostituito con `assets/tema-enigmimmo-v2.mp3` (nome nuovo anti-cache).
- **v1.3.4-alpha — Animazioni sciascillo A-D integrate**: nuovi frame
  idle/taunt/win/walk/walkback/dash/backdash/jump/land/crouch/pugni dalle
  clip approvate in `assets/clips/sciascillo/` (sheet + mirror rigenerati;
  calci, aeree, special/super e reazioni restano coi frame precedenti in
  attesa delle clip E-H). Numerazione riallineata da 1.2.9 a 1.3.4-alpha.
- **v1.2.9 — Logo AKIBA BRAWLERS animato in title screen**: nuovo logo
  trasparente (WebP alpha) con slam d'ingresso, bagliore rosso, lampi di
  luce e pulsazione, animato in Phaser senza GIF/video.
- **v1.2.8 — Nuovi temi di sciascillo e Bass**: sostituite le due
  musiche con quelle nuove fornite da Francesco
  (`assets/tema-sciascillo-v3.mp3` e `assets/tema-bass-v2.mp3`,
  nomi nuovi anti-cache); vecchi temi rimossi. Loop, volume BGM e
  crossfade invariati.
- **v1.2.7 — Roster completo sbloccato**: tutti e 5 i personaggi
  (sciascillo, Bass, Zechs, Momo Gunplagirl ed Enigmimmo, mirror
  inclusi) selezionabili in Versus CPU, 2 giocatori, CPU vs CPU,
  Training e Arcade (4 avversari + finale mirror, 5 tappe).
  Effetti completi per Momo (Renault FT: carro che avanza, contatto
  2, un colpo da 10; super due colpi da 12, tracciante e polvere
  cingoli) ed Enigmimmo (Lettera Minatoria: 1 danno + comandi
  invertiti 3s con spirale viola sopra la testa; super 8 danni +
  confusione). Ancore sprite stabilizzate per tutti (centroide
  costante in idle/walk/walkback/crouch/dash/backdash/block/hurt/
  jump/ko): niente più lurch laterale frame a frame, in particolare
  Zechs che indietreggiando sembrava girarsi. Stage invariati
  (Akihabara/Sensōji/Training attivi, Old nascosta).
- **v1.2.6 — Fix bug grafici CPU vs CPU**: niente più animazione
  walkback mentre il personaggio si sposta in avanti (lo stato di
  locomozione segue lo spostamento effettivo dopo la separazione
  corpi e il facing gira subito dopo un cross-up atterrato oltre la
  distanza di separazione) e niente più lampeggiamento
  crouch/walkback in parata IA (il crouch-block è deciso una volta
  per piano, non a ogni frame). Nessun cambio a bilanciamento,
  stage, roster o regole Training.
- **v1.2.5 — Nuova Akihabara attiva in video-loop**: sfondo animato
  panoramico senza audio fornito da Francesco
  (`assets/stages/akihabara-new-loop.mp4`, 10s, 1680×720, poster dalla
  stessa inquadratura): maid piccole a figura intera alla palizzata
  ai lati, centro e primo piano liberi per i combattenti, treno
  Yamanote verde sul ponte, passanti sullo sfondo, negozi aperti,
  luci neon e schermi anime animati, loop continuo. Akihabara è
  selezionabile in StageSelect e in Arcade/random insieme a Sensōji
  e Training Room; Akihabara Old resta nascosta e irraggiungibile.
- **v1.2.4 — Training Room attiva e obbligatoria in Training**:
  nuovo stage video senza audio fornito da Francesco
  (`assets/stages/training-room-loop.mp4`, 8s, 1280×720, poster dalla
  stessa inquadratura): palestra futuristica bianca, persone agli
  attrezzi ai lati, sparring in fondo e centro libero per i
  combattenti. La Training Room è selezionabile normalmente nella
  schermata dei livelli, ma scegliendo la modalità Training viene
  scelta in automatico senza far scegliere il livello (selezione
  personaggi → Versus diretto, stage forzato anche in Versus/Fight).
  Sensōji resta selezionabile; nuova Akihabara resta bloccata/in
  arrivo e Akihabara Old resta nascosta e irraggiungibile.
  In modalità Training compaiono a schermo mosse e combo del
  personaggio scelto (speciale/ultra incluse), l'avversario resta
  fermo sul posto senza attaccare né essere spinto, non muore mai
  (a vita zero la vita si ricarica subito al massimo, senza KO) e
  le ultra sono sempre al 100% per entrambi.
- **v1.2.3 — Tempio Sensōji attivo in video 3D**: nuovo sfondo-loop
  panoramico senza audio (`assets/stages/sensoji-3d-loop.mp4`, 11s,
  poster dalla stessa inquadratura) approvato da Francesco: braciere
  con fumo che sale, ciliegi che ondeggiano e perdono petali, gente
  lungo le bancarelle, centro libero per i combattenti e bambino in
  abito matsuri con mela caramellata in basso a destra vicino alla
  lanterna di pietra (inquadratura allineata per tenerlo visibile).
  Sensōji è l'unico stage sbloccato e selezionabile (Arcade/random
  inclusi); nuova Akihabara resta bloccata/in arrivo, Akihabara Old
  resta nascosta e irraggiungibile, gli altri stage restano bloccati.
  Niente petali duplicati a codice: sono già nel video.
- **v1.2.2 — Intro→menu robusta e stage in transizione**: watchdog
  reale e input DOM in Intro, menu Title con fallback anche se
  sfondo/hero/logo/bottoni/audio falliscono. Akihabara Old è nascosta
  e irraggiungibile (asset conservati, mai StageSelect/Arcade/random/
  fallback); nuova Akihabara è uno slot bloccato/in arrivo in attesa
  dell'immagine. Nessuno stage giocabile al momento: menu e percorsi
  Versus/Fight forzati mostrano un messaggio chiaro senza crash.
- **v1.2.1 — menu centrale e caricamento mai bloccato**: una colonna
  verticale centrale di 9 bottoni forniti/migliorati come nel mockup
  approvato, hero sciascillo/Bass ai lati. Boot essenziale ~0,57 MB,
  overlay percentuale sempre visibile, scadenza dura 7s con fallback
  immediato nel menu e timeout 8s per file: niente canvas blu vuoto.
- **v1.2.0 — mockup approvati integrati**: menu ring/tornado fuoco-elettrico
  e selezione rosso/blu fedeli ai mockup, con pulsanti e scritte dalle
  sheet fornite da Francesco ritagliati e migliorati
  (`assets/menu/*.webp`, generatore `tools/build_menu_v120.py`):
  ARCADE MODE, VERSUS MODE con sottomenu VS CPU/2 giocatori/CPU vs CPU,
  TRAINING, ONLINE BATTLE/CHALLENGES/GALLERY bloccate, OPTIONS, EXIT
  GAME, START/SELECT/BACK/CONFIRM/CANCEL/NEXT/PREVIOUS, frecce e badge.
  Hero a figura intera per tutti e 5 i personaggi ricreati dai ritratti
  veri (`assets/hero/*.webp`): grandi ai lati del menu e dinamici in
  CHOOSE YOUR HERO secondo cursore P1/avversario, bloccati scuri.
- **v1.1.1 — caricamento a gruppi**: niente più preload monolitico da
  ~30 MB che al primo accesso lasciava il canvas vuoto circa un minuto.
  Boot carica solo intro+menu (~2,4 MB), poi ogni schermata carica ciò
  che le serve (`src/loader.js`): ritratti in selezione, poster card in
  stage select, sheet/HUD/speciali dei soli lottatori scelti in Versus
  (mirror solo nel mirror match, legacy solo se una sheet manca, extra
  solo dello stage scelto, occhi solo del vincitore). Overlay DOM con
  barra e percentuale vera visibile da subito, watchdog 20s con
  ricarica, timeout 15s per file con fallback.
- **v1.1.0 — sheet complete, menu concept, niente READY**: sheet
  rifatte per tutti e 5 i personaggi + mirror (`assets/sheets/`,
  generatore `tools/build_sheets.py`): 31 animazioni e 100 frame a
  personaggio — idle/respiro, camminata avanti e indietro distinte,
  salto in 3 fasi, accovacciato, dash/backdash, pugno/calcio, ogni
  anello combo con sequenza propria, speciale, super distinta, parata,
  colpito, stordito, KO a terra per tutti, vittoria e provocazione
  distinte. Corretto il lampeggiamento quando i lottatori si
  avvicinano/incrociano: facing con isteresi 36px, niente flip in
  aria, cooldown tra inversioni, depth stabile. Intro partita diretta
  ROUND → FIGHT!, senza READY. Menu principale e selezione personaggio
  rifatti sui concept di Francesco con pulsanti ricreati a codice
  (`assets/menu/`, generatore `tools/build_menu.py`): placche
  ARCADE MODE/VERSUS CPU/TRAINING e le altre modalità, ONLINE BATTLE e
  CHALLENGES bloccate "IN ARRIVO", OPTIONS funzionante, selezione
  CHOOSE YOUR HERO con grandi ritratti P1/avversario, statistiche e
  griglia centrale (Momo/Enigmimmo bloccati), stage select coerente
  con solo Akihabara sbloccata.
- **v1.0.17 — niente occhi in speciale/super**: rimosso il cut-in
  occhi per tutti i personaggi e la CPU; resta una fascia sottile col
  nome della mossa, con effetti e rallentamento super invariati. Gli
  occhi compaiono solo del vincitore sopra VINCE a fine match.
- **v1.0.16 — piastra nome HUD**: copertura trapezoidale completa
  dell’etichetta PLAYER 1/2 stampata sulle cornici vita (ombra inclusa),
  nome reale centrato sulla piastra.
- **v1.0.15 — HUD di Francesco migliorati**: asset ri-estratti a 2x
  con colore/contrasto/nitidezza e contorno scuro su annunci/icone,
  cornici vita più grandi con ritratto a rombo e riempimento segmentato
  (ghost, bordo luminoso, pulsazione a vita bassa), timer più grande,
  medaglie/stelle con pop, STUN/GUARD leggibili, super P1/P2 nella
  fascia libera dai touch con bagliore MAX, annunci con ombra ed
  entrata/uscita fluide. Mockup locale: `tools/mockup_hud.py`.
- **v1.0.14 — grafiche HUD di Francesco**: sheet ritagliato in
  `assets/hud/` (script `tools/extract_hud.py`): cornici vita con
  ritratti/nomi reali e riempimento dinamico, timer con cornice,
  medaglie/stelle round, super in basso con grafica MAX, stun/guard,
  annunci READY/FIGHT!/K.O./DOUBLE K.O./PERFECT/FINAL ROUND, badge
  combo e COUNTER, YOU WIN/YOU LOSE a fine match. Fallback disegnato
  se un asset manca.
- **v1.0.3 — animazioni fluide**: treno Akihabara che attraversa il ponte
  con pausa sul vuoto (niente frame bloccato sullo sfondo), TV in dissolvenza,
  respiro idle per personaggio, idle/walk/crouch in ping-pong, NPC/maid con
  voltate morbide, Gundam in crossfade continuo, petali/LED/lanterne/neon
  continui, effetti con easing. Helper puri in `src/game/anim.js`, testati.
- **v1.0.4 — fix verifica dal vivo**: niente rettangolo treno residuo a
  ponte vuoto (base vuota, layer solo durante il passaggio), punti round
  HUD a contorno chiaro (niente cerchi neri sotto le barre), descrizioni
  menu con margine vero, CPU Normale ribilanciata (meno chain/aggressività,
  max 2 anelli, danno ridotto) con test difensore a tocchi.
- **v1.0.13 — fix blocco VS persistente**: transizione Versus armata
  prima di audio/asset, con timer Phaser + watchdog reale + skip
  click/Invio; video Akihabara agganciato solo a fine Fight.create(),
  differito e protetto da eccezioni (firma loader Phaser 3.60, guardia
  requestVideoFrameCallback): se il video fallisce resta il poster e la
  partita è giocabile, mai freeze sull'ultimo frame VS.
- **v1.0.10 — fix blocco VS**: il video-sfondo Akihabara non è più nel
  preload di Fight (un `canplay` mai arrivato bloccava la schermata VS):
  la partita parte subito sul poster, il video si carica in asincrono con
  timeout 8s e appare quando è pronto; se fallisce resta il poster.
- **v1.0.7 — solo Akihabara, un livello alla volta**: gli altri 6 stage
  sono visibili ma bloccati (card scure, lucchetto, "BLOCCATO • IN
  ARRIVO", conferma impossibile con feedback). Arcade e tutte le modalità
  usano solo stage sbloccati; per aprire il prossimo livello basta il flag
  `unlocked` in `src/data.js`.
- **v1.0.8 — personaggi uno alla volta + audio pulito**: sbloccati solo
  sciascillo, Bass e Zechs; Momo Gunplagirl ed Enigmimmo bloccati con
  lucchetto finché non arriva il loro turno. Comparto sonoro anti-
  accavallamento: una sola musica con crossfade, voci annunciatore in coda
  (mai due insieme), SFX menu deduplicati, pausa/blur che sospendono
  musica e voce.
- **v1.0.5 — fix blocco scelta livello**: card stage senza maschera
  geometrica (frame ritagliato in Boot), cache-busting `?v=` su tutti i
  moduli (il browser non tiene più codice vecchio dopo una pubblicazione),
  reset flag scene riusate (rivincita/Versus non si bloccano).
- **v1.0.6 — Akihabara rifatta da zero** (un livello alla volta): maid
  con ronda/inchino/respiro/voltata sui marciapiedi in profondità, treno
  vero disegnato e animato che attraversa il ponte in entrambe le
  direzioni con pausa tra passaggi, TV che cambiano sempre in dissolvenza
  lenta casuale, bagliori posizionati sulle insegne con riflessi strada.
  Più fix grafici generali: occhi cut-in/MatchEnd in frame cover
  (niente stiramento), barra di caricamento visibile, stage senza tint e
  con raccordi cielo/pavimento, glow/lanterne/LED a scala del principale,
  ombra solo in aria ancorata al suolo, annunci grandi che svaniscono,
  ritratti card pieni, titolo campione con fit, logo con vincolo altezza.
- Codice modulare: `src/data.js` (personaggi, stage, frame data),
  `src/combat.js` (regole pure testate), `src/game/match.js` (logica partita),
  `src/game/ai.js` (IA), `src/scenes/` (Boot, menu, Fight), `src/input.js`,
  `src/audio.js`. Niente monolite.
- Base di gameplay, sprite, stage e NPC dall'ultima versione del principale:
  sciascillo blu con mirror nera, occhi solo del vincitore sopra VINCE
  (mai durante speciale/super).

## Sistemi di gioco

- **Combo universali** con buffer generale e cancel solo a segno:
  F→F→G, F→F→F, F→G, G→F, S+F→S+F→S+G, cancel in speciale/super,
  salto+G→F→G, dash+G. Scaling 100/85/70/55%, massimo 3 colpi melee.
- **Dash/backdash** Shift+direzione (avanti+calcio resta calcio normale,
  dashkick solo da dash), **presa** J/K spezzabile col tempismo,
  **parata perfetta** con tocco indietro (solo melee, slow-motion).
- **Super** da 50 energia (U / ') ribilanciate: sciascillo ~32 danni totali,
  Bass ~25, Zechs ~26, Momo carro 1 colpo in speciale e 2 in super,
  Enigmimmo danno + confusione.
- **Stordimento con decadimento**, IA con probabilità al secondo e decisione
  chain unica, 3 difficoltà (◀ ▶ nel menu).
- **Allenamento**: mosse/combo a schermo, avversario fermo che non muore mai (vita ricaricata a zero), ultra sempre 100%, hitbox (B) e frame data.
- Arcade, VS CPU, 2 giocatori, CPU vs CPU, touch completo, controller
  PlayStation con menu navigabili da pad.

## Come si gioca

| Azione | Giocatore 1 | Giocatore 2 |
|---|---|---|
| Muoviti / parata | A / D (indietro = parata) | ← / → |
| Salto / accovacciato | W / S | ↑ / ↓ |
| Pugno / Calcio | F / G | , / . |
| Speciale (25 energia) | H | / |
| Super (50 energia) | U | ' |
| Presa | J | K |
| Dash | Shift sinistro + direzione | Shift destro + direzione |
| Provocazione | T | L |

**P** pausa • **M** audio • **Q** menu • **B** hitbox in allenamento.
Controller PlayStation: ○ conferma/salto, ✕ annulla, □ pugno, △ calcio,
R1 speciale, R2 super, L1 provocazione, L2 dash, L3 presa, Start pausa.

```sh
npm test          # regole combat + simulazione headless della logica
npm run serve     # server locale su http://localhost:8000
```

Sprite, stage, logo, musiche e voce forniti da Francesco.
Progetto fan-made non commerciale.


## v1.35
- Barriere di parata personalizzate per personaggio scelte da Jameson.
- Nuova musica start menu e nuovo tema Zechs, musica Select Your Hero (171,6s) forniti da Jameson.

## v2.3 (2.3.0)
- HUD perfettamente speculare con asset puliti senza etichette incorporate
  (`tools/build_hud_v22.py`): via rettangoli neri di copertura guard/super P2
  e scritte duplicate/specchiate P1/P2/STUN/GUARD/SUPER; etichette singole
  dritte dal codice, frame P2 specchio vero di P1 ricolorato blu.

## v2.1 (2.1.0)
- Fix da screenshot Francesco: logo animato in caricamento, schermata PRESS START,
  bottoni menu con hover e fiamme animate, angoli rossi tangibili, selezione/stage/VS
  risistemati senza strati duplicati, volti card centrati, HUD speculare con sprite
  ripulite (niente HITS COUNTER specchiato), Odaiba/Sensōji rialzati, watchdog video stage.

## v2 (2.0.0)
- UI/HUD v2 dagli elementi isolati uno a uno dalle sheet di Francesco
  (`tools/extract_v2_ui.py`, `assets/v2/`, verificati su contact sheet):
  menu su Akihabara live senza personaggi con le sue placche, selezione
  SFV con scheda/cornici sue, HUD con health frame/timer/annunci suoi,
  VS/stage/risultati dai concept.
- Font "Akiba Brawlers" di sciascillo - Francesco Maria Mongelli
  (pacchetto del logo, licenza in `assets/fonts/FONT-INFO.txt`) usato
  per tutti i testi UI; attribuzione nel footer del sito.
- Menu principale/start senza personaggi, sfondo live video Akihabara.
- Rollback v1.36 commit 0561679 salvato prima delle modifiche.
