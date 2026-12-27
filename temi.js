/* I temi del canale, scritti sui gusti di Christian (22-12-2026): su 32 titoli veri ha detto sì a 10, e queste regole
   rispondono come lui. I titoli e le sue risposte sono in prove/gusti.json: prima di cambiare qualcosa qui, lanciare
   «node prove/gusti.js» e controllare che siano ancora tutti giusti.

   Sì: port di GTA 6 su PC (versioni nuove comprese), diffide ai modder, FPS gratis, Windows che migliora per i giochi,
   Steam e giochi del PC su Switch 2 bucata (27-12-2026), programmi gratis per chi gioca su PC, SteamOS su NVIDIA (questi due aggiunti con il suo sì il 23-12-2026),
   PS5 che fa girare roba d'altri, servizi giù, hardware da PC finito in mano a un matto (Raspberry, RAM a 5 dollari).
   No: gossip e record su GTA 6, mod di GTA 6 su console, prezzi e ritorni di schede, driver, Denuvo, giochi e console
   vecchi, Switch 2 che fa girare altro, post dei social, brevetti, mod di un gioco solo.

   Ogni tema: serve = regole che il titolo deve rispettare TUTTE · no = se il titolo le tocca, il tema non vale ·
   suona = esce con la notifica. */
"use strict";
const rx = (s) => new RegExp(s, "i");

const GTA6 = "gta ?(6|vi)\\b|grand theft auto (6|vi)\\b";
const PORT_GTA = "vodka|leonida|larp\\w*|pengvin|whiplash|\\bvictory\\b|project neptune|minixs|fastermp";
// giochi di adesso nati per PS5, Switch 2 e Xbox Series: se girano su un'altra piattaforma di adesso è una notizia
const ESCLUSIVE = "astro bot|ghost of y[oō]tei|demon.?s souls remake|spider-?man 2|wolverine|god of war:? (ragnar[oö]k|laufey)|death stranding 2|gran turismo 7|\\bsaros\\b|" +
  "mario kart world|donkey kong bananza|ocarina of time (remake|remaster)|pokopia|metroid prime 4|kirby air riders|splatoon raiders|pok[eé]mon (legends:? )?z-a|" +
  "halo:? campaign evolved|gears of war:? e-day|forza horizon 6";
const VECCHIE = "\\bps ?[1-4]\\b|playstation [1-4]\\b|\\bpsp\\b|\\b(ps )?vita\\b|xbox 360|xbox one\\b|original xbox|\\bwii( u)?\\b|gamecube|\\bn64\\b|nintendo 64|\\b3?ds\\b|game ?boy|\\bgba\\b|\\bs?nes\\b|dreamcast|\\bsega\\b|saturn|genesis|mega drive|amiga|arcade|\\bretro|original switch|switch 1\\b";
const ATTORI = "unofficial|\\bfans?\\b|fan[- ]made|\\bmodders?\\b|hackers?\\b|homebrew|jailbroken|jailbreak|recomp|decomp|emulat|open[- ]source|native(ly)?\\b";
const SCHEDE = "nvidia|\\brtx\\b|\\bgtx\\b|geforce|radeon|\\brx ?\\d{4}|\\bgpus?\\b|graphics cards?|ryzen|\\bcpus?\\b|\\bram\\b|ddr[345]|\\bssd\\b";

// Mai, in nessun tema.
const MAI = "\\busb|hdmi|ethernet|thunderbolt|displayport|charger|dongle|mini[- ]?pcs?\\b|\\blaptops?\\b|smartphone|headphones|power bank|humble|bundle|\\bdeals?\\b|\\bsave \\$|% off|\\bsale\\b|pre-?orders?|" +
  "\\bpatents?\\b|benchmarks? leak|geekbench|\\breview\\b|how to|\\bbest\\b|we want|\\brumou?r|reportedly (plan|consider)|macos|snapdragon|kernel(?! exploit)|\\bmesa\\b|\\bllm|ai model|deepseek|data ?cent(er|re)|workstation|system requirements|download v";

const TEMI = [
  {
    id: "gta", nome: "🎮 GTA 6 SU PC", suona: true,
    serve: [
      GTA6,
      PORT_GTA + "|steam deck|\\brog ally\\b|\\bpc\\b.{0,30}\\b(ports?|build|recomp\\w*|version|layer)\\b|\\bports?\\b.{0,30}\\bpc\\b|\\bported\\b|recomp\\w*|(playable|runs?|running|boots) .{0,25}on (a )?(pc|windows|steam deck)",
      "\\bports?\\b|\\bported\\b|\\bbuild\\b|recomp|layer|native(ly)?\\b|\\bruns?\\b|running|playable|boots|\\bfps\\b|gains?|improves?|adds|v?\\d\\.\\d|cease|dmca|takedown|multiplayer|online",
    ],
    no: "\\blinux\\b|ps5 (pro )?using|dualsense|nexus mods|avoid sloppy|what actually exists|world record|official(ly)? (coming|announc)|trailer|(?<!un)official pc",
  },
  {
    id: "guerra", nome: "⚖️ GUERRA AI MODDER", suona: true,
    serve: [
      "\\bdmca|takedowns?|taken down|cease[- ]and[- ]desist|\\bsu(es|ed|ing)\\b|lawsuit|shut(s|ting)? down",
      "\\bmodders?\\b|\\bports?\\b|port devs|emulators?\\b|fan[- ]made|github|homebrew|jailbreak|recomp|decomp",
    ],
    no: "denuvo|youtube|servers?\\b|studio|refund|tariff|cheat|private server",
  },
  {
    id: "fps", nome: "⚡ PIÙ FPS, GRATIS", suona: true,
    serve: [
      "\\bdlss|\\bfsr\\b|\\bxess\\b|frame[- ]gen|multi[- ]?frame|frame warp|\\breflex\\b|upscal|\\d+% .{0,14}(fps|perform|faster)|\\bfps\\b.{0,20}(gain|boost|increase|uplift|unlock)|(gain|boost|more|higher|extra|double|triple|massive) .{0,12}fps|(performance|fps) (gain|boost|uplift)|\\bphysx\\b|\\bvram\\b|quick resume",
      "\\bmod(s|der|ders|ded)?\\b|\\bfree\\b|open[- ]source|unofficial|developer (fixes|fixed)|without optiscaler|no optiscaler|\\bunlocker\\b|unsupported games|github",
    ],
    // un gioco solo non basta, e le mod che gli FPS li tolgono nemmeno
    no: GTA6 + "|(path|ray)[- ]tracing mod|(full|adds?|real) (path|ray)[- ]tracing|\\blinux\\b|\\bpc port\\b|recompiled|decomp|emulator|cuts? an? (rtx|rx)|from \\d+ fps to|no extra performance|free[- ]to[- ]play|goes free|pinpoint|measur|unity|unreal|plugin|cloud",
  },
  {
    // 23-12-2026: programmi gratis che servono a chi gioca su PC (Stuttometer), non solo quelli che danno FPS
    id: "tool", nome: "🧰 GRATIS PER IL VOSTRO PC", suona: false,
    serve: [
      "open[- ]source|\\bfree\\b|community[- ]made|fan[- ]made",
      "\\b(tool|utility|app|program|software)\\b",
      "stutter|\\bfps\\b|\\bpc gam(es?|ers?|ing)\\b|frame[- ]?(rates?|times?|pacing)|shader|\\bvram\\b|input lag|loading times",
    ],
    no: GTA6 + "|\\bmacs?\\b|linux|android|iphone|\\bios\\b|game pass|\\btrial\\b|free[- ]to[- ]play|goes free|free games?|giveaway|\\bai\\b|cheat|\\bhack|emulat|mod manager|wallpaper|no longer free|\\bdevs?\\b|developers?\\b|unreal|unity|godot|plugin|\\bpay\\b|were free|new look|software update|\\bps[45]\\b|playstation|\\bxbox\\b|switch 2|microsoft's",
  },
  {
    // 23-12-2026: SteamOS che gira sulle schede NVIDIA. Una notizia ogni due giorni: ne parlano tutti con titoli diversi
    id: "steamos", nome: "🐧 STEAMOS SU NVIDIA", suona: false, unaOgniOre: 48,
    serve: ["\\bsteamos\\b", "nvidia|geforce|\\brtx\\b|\\bgtx\\b", "enables?|can now|\\bnow (runs?|works?|supports?|boots?|available)|supports?\\b|\\bruns?\\b|performance"],
    no: "closer|\\bhints?\\b|working on|\\bcould\\b|\\bsoon\\b|\\byears\\b|\\bplans?\\b|won't|\\bstill (no|not|isn't)|progress|handheld|price|\\bvs\\b|versus|compared",
  },
  {
    id: "pc", nome: "🪟 IL VOSTRO PC", suona: false,
    serve: [
      "windows 1[12]",
      "\\bgam(es?|ing)\\b|\\bfps\\b|steam|directx|less ram|reduce .{0,8}ram|ram usage",
      "improv|upgrades?|faster|better|less ram|reduce|boost|optimi[sz]|performance|will target|\\bfix(es|ed)?\\b",
    ],
    no: "\\bon arm\\b|rtx spark|handheld (pc )?launch|copilot|bluetooth|insider build|build \\d{5}|wallpaper|outlook",
  },
  {
    // PS5 e Xbox Series che fanno girare roba d'altri, e i giochi di adesso che scappano dalla loro console
    id: "port", nome: "🕹 GIRA DOVE NON DOVREBBE", suona: true,
    serve: ["\\bports?\\b|\\bported\\b|recomp\\w*|emulat\\w*|\\bplayable\\b|\\bruns?\\b|\\brunning\\b|\\bboots?\\b|now works|native(ly)?\\b"],
    prova: (s) => {
      const ps5 = /\bps5\b|playstation 5/i.test(s), xbox = /xbox series|xbox (games|exclusive)/i.test(s), sw2 = /switch 2/i.test(s), pc = /\bpcs?\b|\bwindows\b|steam deck/i.test(s);
      if (rx(ESCLUSIVE).test(s)) return pc || ps5 || xbox;
      if (/on (an? )?(jailbroken |hacked )?(ps5|playstation 5|xbox series)|for (an? )?(jailbroken |hacked )?(ps5|playstation 5|xbox series)/i.test(s)) return (pc || sw2 || xbox || /\bwindows\b|steam/i.test(s)) && (rx(ATTORI).test(s) || /windows games|pc games|steam games/i.test(s));
      return pc && (ps5 || sw2 || xbox) && rx("unofficial|fan[- ]made|\\bmodders?\\b|recomp|emulator|exclusives?\\b").test(s);
    },
    no: VECCHIE + "|" + GTA6 + "|on (the |a )?(nintendo )?switch 2|on mac\\b|(?<!un)official|coming to|announce|release date|\\blaunch(es|ed|ing)?\\b|trailer|\\bsold\\b|comparison|\\bvs\\b|digital foundry|\\bcould\\b|crossplay|cross-play|mod browser",
  },
  {
    // 27-12-2026: Switch 2 bucata che fa girare Steam e i giochi del PC (Steamgrator). Un gioco solo portato su Switch 2 resta fuori
    id: "switch2", nome: "🕹 GIRA DOVE NON DOVREBBE", suona: true,
    serve: [
      "switch 2",
      "\\bsteam\\b(?! deck)|\\bwindows (1[01]|games?|apps?|programs?)\\b|\\bpc games\\b",
      "\\bhacked\\b|homebrew|jailbroken|\\bmodded\\b|\\bmodders?\\b|\\bhackers?\\b|\\bwine\\b|\\bproton\\b|steam client",
      "\\bruns?\\b|running|\\bbrings?\\b|\\bboots?\\b|\\bplays?\\b|playable|\\bports?\\b|\\bported\\b|client",
    ],
    no: GTA6 + "|\\bbans?\\b|eshop|\\bstreams?\\b|streaming|can(not|'t)|\\bvs\\b|versus|coming to|release date|announce|trailer|\\bprice|\\bbanned?\\b|accounts?\\b|wishlist|controller|top sellers?|charts?\\b",
  },
  {
    id: "hack", nome: "🔓 CONSOLE BUCATE", suona: true,
    serve: [
      "jailbreak\\w*|jailbroken|\\bexploits?\\b|hypervisor|custom firmware|\\bcfw\\b|\\bhen\\b|etahen|bootrom|\\bhacked\\b|\\bcracked\\b",
      "\\bps5\\b|playstation 5|xbox series",
    ],
    no: GTA6 + "|\\bgta\\b|security fixes|update is available|here'?s what it does|social engineering|accounts?\\b|logins?\\b|support|glitch|collectible|season|permanently|money|fortnite|duplicate|\\bitems?\\b|players",
  },
  {
    // un guasto è una notizia solo mentre succede: niente avvisi arrivati ore dopo, e uno solo per servizio
    id: "giu", nome: "🚨 SERVER GIÙ", suona: true, oreMax: 3,
    serve: [
      "xbox|\\bpsn\\b|playstation network|\\bsteam\\b|nintendo (online|network|eshop)|gta online|rockstar|epic games|battle\\.net|ea app|discord|cloudflare",
      "\\b(is|are|goes|gone|went|going) (currently |now |officially )?(going )?down\\b|\\boutage\\b|can'?t (sign|log) in|\\boffline\\b.{0,20}(users|players)",
    ],
    no: "memory lane|down (to|by|\\d)|stock|shares|\\d+% |boss|\\bceo\\b|price|sales? (is|are) down|scheduled|maintenance|shut(s|ting)? down|back (up|online)|restored|explains|compensat|free (days|month)|layoff",
  },
  {
    id: "assurdo", nome: "🤯 SOLO SU PC", suona: false,
    serve: [SCHEDE],
    prova: (s) =>
      // un matto che mette le mani su una scheda…
      (/modder|hobbyist|repairman|enthusiast|\bguy\b|\bteen(ager)?\b|\bstudent\b|\bdiy\b/i.test(s) && /unlocks?|doubl|triples?|solder|turns .{0,40} into|revives?|\biron\b|raspberry pi|transplant|frankenstein|homemade/i.test(s)) ||
      // …o un colpo di fortuna da pochi dollari
      (/lucky|mistake|by accident|accidentally|dumpster|trash|thrift|flea market|goodwill|gamestop|pawn shop/i.test(s) && /\$\d{1,2}\b|(five|ten|few|\d{1,2}) (dollars|bucks|euros?)|for free/i.test(s)),
    no: "frame[- ]gen|dlss|fsr|father|\\bdad\\b|watercool|case mod|linux",
  },
];

const MAI_RE = rx(MAI);
const PRONTI = TEMI.map((t) => ({ t, serve: t.serve.map(rx), no: t.no ? rx(t.no) : null }));

/* Ritorna null se la notizia non è da canale, oppure il suo tema: { id, nome, punti, suona }. */
function valuta(titolo) {
  const s = String(titolo || "").replace(/[’‘]/g, "'");
  if (MAI_RE.test(s)) return null;
  for (const { t, serve, no } of PRONTI) {
    if (no && no.test(s)) continue;
    if (!serve.every((r) => r.test(s))) continue;
    if (t.prova && !t.prova(s)) continue;
    return { id: t.id, nome: t.nome, punti: t.suona ? 7 : 6, suona: t.suona, oreMax: t.oreMax, unaOgniOre: t.unaOgniOre };
  }
  return null;
}

/* La riga «per chi è»: schede, console e telefoni citati nel titolo, più «gratis» se lo dice la fonte. */
const PER_CHI = [
  ["Radeon", /\bradeon\b|\brx ?[5-9]\d{3}\b/i], ["GeForce RTX", /\bgeforce\b|\brtx ?\d{2,4}\b/i], ["GTX", /\bgtx\b/i],
  ["PS5", /\bps5\b|playstation 5/i], ["Xbox", /\bxbox\b/i], ["Switch 2", /switch 2/i], ["Steam Deck", /steam deck/i], ["Windows 11", /windows 11/i],
];
function perChi(titolo, testo) {
  const out = PER_CHI.filter(([, re]) => re.test(titolo)).map(([n]) => n);
  const tutto = titolo + " " + (testo || "");
  if (/\bfree (tool|mod|download|app|utility)\b|\bfor free\b|\bis free\b/i.test(tutto)) out.push("gratis");
  else if (/open[- ]source/i.test(tutto)) out.push("open source");
  return out.slice(0, 4);
}

/* Per i guasti: di quale servizio si parla. Sette testate con sette titoli diversi sono sempre lo stesso guasto. */
function servizio(titolo) {
  const m = /xbox|psn|playstation|steam|nintendo|gta online|rockstar|epic games|battle\.net|ea app|discord|cloudflare/i.exec(titolo || "");
  return m ? m[0].toLowerCase().replace("playstation", "psn").replace("gta online", "rockstar") : "";
}

module.exports = { TEMI, valuta, perChi, servizio };
