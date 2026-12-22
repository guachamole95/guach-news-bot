/* I temi del canale: cosa può uscire e quanto vale. Dal 22-12-2026 sostituisce il vecchio filtro a parole chiave, che
   faceva passare i caricabatterie «triple port» e le interviste sui giochi.

   I pesi vengono dai dati del 21/22-12-2026 (118 reel Instagram letti da Muse, 117 reel TikTok, 50 video YouTube,
   20 reel Facebook, le reazioni ai post di Telegram): dopo i port di GTA 6 funzionano i vantaggi gratis per il PC, poi
   i port e gli emulatori con un gioco famoso, poi le console bucate davvero. Le notizie e basta non funzionano.

   Ogni tema: serve = regole che il titolo deve rispettare TUTTE · no = se il titolo le tocca, il tema non vale ·
   punti = quanto vale di partenza · alGiorno = quanti post al massimo in un giorno. */
"use strict";
const rx = (s) => new RegExp(s, "i");

// Giochi che conosce chiunque, anche chi non li ha mai giocati: danno punti, e un port o una mod può uscire subito.
// (22-12-2026: tolti Crackdown, The Getaway e simili, «chi se ne frega, nessuno conosce quel gioco».)
const FAMOSI = "\\bgta\\b|gta ?(6|vi|5|v|4|iv)\\b|grand theft auto|san andreas|vice city|red dead|zelda|ocarina|breath of the wild|tears of the kingdom|\\bmario\\b|pok[eé]mon|donkey kong|" +
  "god of war|uncharted|last of us|bloodborne|dark souls|elden ring|ghost of (tsushima|y[oō]tei)|horizon (zero|forbidden)|gran turismo|spider-?man|" +
  "metal gear|\\bmgs ?\\d|silent hill|\\bp\\.t\\.|resident evil|dino crisis|final fantasy|tekken|mortal kombat|crash bandicoot|simpsons|" +
  "\\bhalo\\b|call of duty|\\bcod\\b|battlefield|half-life|counter-strike|\\bdoom\\b(?! studio)|" +
  "fallout|skyrim|oblivion|elder scrolls|witcher|cyberpunk|far cry|assassin.?s creed|batman|need for speed|" +
  "minecraft|baldur.?s gate|mass effect|tomb raider|hogwarts|star wars|the sims|roblox|fortnite";

// Giochi che conosce solo chi c'è dentro: niente punti in più, e un loro port non esce mai subito. Al massimo aspetta
// le 13 o le 20, e passa solo se quel giorno non c'è di meglio. Se un gioco non è in nessuna delle due liste, non esce.
const NOTI = "bully\\b|max payne|metroid|killzone|demon.?s souls|sekiro|astro bot|ratchet|devil may cry|kingdom hearts|persona \\d|street fighter|spyro|gears of war|\\bforza\\b|portal 2|left 4 dead|wolfenstein|" +
  "morrowind|starfield|s\\.?t\\.?a\\.?l\\.?k\\.?e\\.?r|crysis|splinter cell|prince of persia|bioshock";

// Chi lo ha fatto: un appassionato, non il produttore. Serve a separare i port dei fan da quelli ufficiali.
const FAN = "unofficial|\\bfans?\\b|fan[- ]made|\\bmod(s|der|ders|ded|ding)?\\b|hackers?\\b|hobbyist|homebrew|jailbroken|recomp\\w*|decomp\\w*|reverse[- ]engineer|native(ly)? (pc|on|port)|open[- ]source|without (an )?emulat";

// Cose che parlano di porte, prodotti e listini, o di computer che non sono quelli dei nostri: mai, in nessun tema.
const MAI = "\\b(usb|usb-c|hdmi|ethernet|thunderbolt|displayport|charger|dongle|adapter|dock|router|m\\.2|sata|charging)\\b.{0,40}\\bports?\\b|\\bports?\\b.{0,40}\\b(usb|hdmi|ethernet|displayport|charger|dongle)\\b|(numerous|plenty of|lots of|triple|dual|seven|three|single) .{0,20}\\bports?\\b|" +
  "mini[- ]?pcs?\\b|\\blaptops?\\b|smartphone|headphones|speaker|\\bheadset|power bank|\\bhumble bundle\\b|\\bpatent|" +
  "linux \\d|\\bkernel\\b(?! (level )?exploit)|\\bbtrfs|\\bnouveau|\\bmesa \\d|macos|macbook|snapdragon|raspberry pi alternative|data ?center|workstation|\\bllm|ai model|deepseek|\\bqwen|\\bgpt-|\\bmoe\\b|open-weight|frontier model|cuda|" +
  "system requirements|recommends an? (rtx|rx)|benchmarks? leak|geekbench|die shot|unity\\b.{0,40}plugin|" +
  "^(the )?(best|top|first) (\\d+ )?|\\bwe want\\b|you should|check out|highest rated|\\b(director|producer|ceo|boss|head) (says|names|confirms|explains|on|shoots)|laments|names .{0,40} inspiration|not special|" +
  "retroid|anbernic|ayaneo|powkiddy|miyoo|pocket flip|emulation handheld|" +
  "download version|download v?\\d|^download |\\bdlcs?\\b(?!-sized)|collectible|marketing|\\bteas(es|ed) the\\b|\\bnude\\b|\\bnsfw\\b";

const TEMI = [
  {
    // il tema che converte e si salva di più: «spendo niente e il gioco va meglio»
    id: "fps", nome: "⚡ PIÙ FPS, GRATIS", punti: 4.5, alGiorno: 2,
    serve: [
      "\\bdlss|\\bfsr\\b|\\bxess\\b|frame[- ]gen|multi[- ]frame|frame warp|\\breflex\\b|upscal|\\bfps\\b.{0,20}(gain|boost|increase|uplift|jump|unlock)|(gain|boost|more|higher|extra|double|triple|massive) .{0,12}fps|\\d+% .{0,14}(fps|perform|faster)|frame ?rate|" +
      "(performance|fps) (gain|boost|uplift|mod|fix|improve)|(better|improved?s?|boosts?|deliver\\w*) .{0,8}performance|\\bphysx\\b|\\bvram\\b|stutter|input lag|latency|telemetry|\\bssd writes\\b|quick resume|debloat|optimi[sz]\\w+ (mod|tool)",
      "\\bmod(s|der|ders|ded)?\\b|\\bfree\\b|open[- ]source|unofficial|\\btool\\b|utility|developer (fixes|fixed|finds)|\\bfans?\\b|without (uninstall|optiscaler)|no optiscaler|unlock(s|ed)?|\\bany (dx1[12]|game)|github",
    ],
    no: "gta ?(6|vi)\\b|grand theft auto (6|vi)|cuts? an? (rtx|rx)|from \\d+ fps to \\d+ fps|hovers between|no extra performance|free to play|free-to-play|goes free|driver (released|download)|whql|\\bbeta\\b.{0,20}driver|arc gpu graphics driver",
  },
  {
    id: "gta", nome: "🎮 GTA 6 SU PC", punti: 4, alGiorno: 2,
    serve: [
      "gta ?(6|vi)\\b|grand theft auto (6|vi)\\b",
      "\\b(pc|linux|steam deck|unofficial)\\b.{0,40}\\bports?\\b|\\bports?\\b.{0,40}\\b(pc|linux|steam deck|vodka|leonida|larp\\w*|pengvin|whiplash|victory|neptune)\\b|\\bported\\b|vodka|leonida|larpcity|recomp|\\bmodders?\\b|\\bhacker turns\\b|multiplayer mod|playable on pc|(runs?|running) on (pc|a pc|linux|steam deck)",
    ],
    no: "\\bbest\\b|\\bwe want\\b|avoid sloppy|\\brumou?r|q[1-4] 20\\d\\d|dualsense|official(ly)? (pc|coming)|what actually exists|exploit lets",
  },
  {
    id: "port", nome: "🕹 GIRA DOVE NON DOVREBBE", punti: 4.5, alGiorno: 2,
    serve: [
      "\\bports?\\b|\\bported\\b|\\bporting\\b|recomp\\w*|decomp\\w*|emulat\\w*|(playable|runs?|running|now works|boots) (natively )?(directly )?on (an? )?(pc|android|iphone|ps5|ps4|ps3|switch|steam deck|xbox|phone|ps vita|the )|network test on pc|homebrew runs",
      FAMOSI + "|" + NOTI + "|(ps3|ps4|ps5|switch 2|xbox 360|xbox one) (emulat|games|exclusive)|emulat\\w* .{0,30}(ps3|ps4|ps5|switch 2|xbox 360)",
      FAN + "|emulat\\w*|\\bpc ports?\\b|\\bon pc\\b|on android|on (the )?(original )?switch",
    ],
    no: "gta ?(6|vi)\\b|grand theft auto (6|vi)|(?<!un)official(ly)? (pc )?port|coming to (pc|switch|ps5)|launch(es|ing) (on|in)|console ports?|\\breview\\b|addresses|working with",
  },
  {
    id: "hack", nome: "🔓 CONSOLE BUCATE", punti: 5, alGiorno: 2,
    serve: [
      "jailbreak\\w*|jailbroken|exploit|hypervisor|homebrew|custom firmware|\\bcfw\\b|\\bhen\\b|goldhen|etahen|kaihen|modchip|bootrom|hacked|cracked|open-source tools|\\bdump(ed|s)?\\b|decrypt\\w*",
      "\\bps5\\b|playstation 5|switch 2|\\bxbox\\b|\\bps4\\b",
    ],
    // PS4, Wii e compagnia non interessano; gli aggiornamenti di sistema che «migliorano la stabilità» nemmeno
    no: "security fixes|update is available|here'?s what it does|new (ps5|switch 2?|xbox) (firmware )?update|\\bps4 1\\d\\.\\d\\d|ps4 (hen|firmware|jailbreak)|goldhen|\\bwii\\b|account|\\blogins?\\b|permanently|money|\\bports?\\b|matchmaking|glitch|collectible|season|\\bblaster\\b",
  },
  {
    id: "guerra", nome: "⚖️ GUERRA AI MODDER", punti: 4.5, alGiorno: 1,
    serve: [
      "\\bdmca|takedown|taken down|cease[- ]and[- ]desist|\\bsu(es|ed|ing)\\b|lawsuit|shut(s|ting)? down|demand(s|ed|ing)? the removal|\\bbann?(s|ed)\\b|denuvo.{0,30}(cracked|bypass)|(cracked|bypass\\w*).{0,30}denuvo",
      "\\bmod(s|der|ders)?\\b|\\bports?\\b|emulat|\\bfans?\\b|fan[- ]made|unofficial|denuvo|github|nintendo|take-two|rockstar|repack|decomp|recomp",
    ],
    no: "translations?|scans\\b|sequel|studio|servers?\\b|mmo|reddit|discord|esports|players? banned|cheat",
  },
  {
    id: "assurdo", nome: "🤯 MA CHI GLIEL'HA CHIESTO", punti: 4, alGiorno: 1,
    serve: [
      "modder|hacker|hobbyist|developer boots|\\bstudent\\b|\\bteen(ager)?\\b|\\bkid\\b|\\bguy\\b|\\bsomeone\\b|engineer (builds|gets|makes)|youtuber (builds|gets|makes)|enthusiast|\\bdiy\\b",
      "running on|runs? on|to run on|boots|unlocks|turns .{0,40} into|builds|inside|out of|using (a|an|only)",
      "doom\\b|windows (xp|7|95|98|11|10|longhorn)|\\bgpu\\b|\\bcpu\\b|nvidia|\\bps\\d\\b|playstation|game ?boy|nintendo|xbox|\\bpc\\b|\\bgta\\b|" + FAMOSI,
      "\\d+-year-old|\\b(19[89]\\d|200\\d|201[0-5])\\b|light switch|raspberry pi|\\$\\d+\\b|calculator|toaster|fridge|printer|cardboard|\\blego\\b|vape|watch\\b|\\bcar\\b|washing|microwave|potato|\\b[34]86\\b|mhz|in-game|oscilloscope|tractor|typewriter|minecraft|excel|\\bpdf\\b",
    ],
    no: "\\bfather|\\bdad\\b|custom (watercool|loop)|watercool",
  },
  {
    id: "mod", nome: "🧩 LA MOD DEL GIORNO", punti: 3, alGiorno: 1,
    serve: [
      "\\bmods?\\b|modder|\\bmodded\\b|rtx remix",
      FAMOSI,
      "path[- ]tracing|ray[- ]tracing|multiplayer|co-?op|turns .{0,40} into|\\bvr\\b|first[- ]person|\\bremake\\b|\\bremaster|60 ?fps|rebuil[dt]",
    ],
    no: "gta ?(6|vi)\\b|grand theft auto (6|vi)|screenshots?|browser|official mod support|cuts? an? rtx|hovers|\\bskin\\b|outfit|\\bteaser\\b",
  },
  {
    // le uniche notizie «normali» ammesse: quelle che toccano il PC di chi legge (su YouTube i due long con Microsoft nel titolo portano 7-9 iscritti ogni 1000 views, contro i 3 dei port di GTA)
    id: "pc", nome: "🪟 OCCHIO AL VOSTRO PC", punti: 4.5, alGiorno: 1,
    serve: [
      "windows 11|windows update|(radeon|adrenalin|geforce|nvidia|amd).{0,30}driver|driver.{0,30}(radeon|adrenalin|geforce)|steam update|secure boot|bitlocker",
      "\\bbreaks?\\b|\\bbroken\\b|\\bbug\\b|\\bfails?\\b|reinstall|crash|black screen|stutter|reduce .{0,8}ram|less ram|ram usage|gaming performance|\\bfps\\b|games? (won|stop|refus)|warns|bricks?|\\bblocks\\b",
    ],
    no: "bluetooth|\\bmail\\b|outlook|onedrive|copilot|clipchamp|\\berror 0x|\\bkb\\d+|laptop|file explorer|snap|unsupported pc|whql|engineers are|knew about",
  },
];

/* Cosa fa salire o scendere una notizia dentro il suo tema (sul titolo). */
const SPINTE = [
  { p: 1.5, re: FAMOSI },
  { p: 1.5, re: "\\b\\d+(\\.\\d+)?%|\\b\\d{2,4} ?fps\\b|\\b\\d+x\\b|\\b(double|triple|massive)\\b" },
  { p: 1.5, re: "\\brtx ?(20|30|40|2000|3000)|\\bgtx\\b|\\brx ?(5|6|7)\\d{3}|\\b8 ?gb\\b|old(er)? (gpus?|cards?|graphics)|classic pc games" },
  { p: 1, re: "\\bfree\\b(?! to| play)|open[- ]source" },
  { p: 1, re: "\\bps5\\b|playstation 5|\\bandroid\\b|\\bphone\\b|steam deck" },
  { p: 1.5, re: "\\bphysx\\b|\\bany (dx1[12]|game)\\b|unlocks? |fix(es|ed) (nvidia|amd|windows)" },
  { p: 2, re: "xbox (series|one)\\b.{0,40}(hack|jailbr|exploit|dump)" }, // mai bucate davvero: se succede è una bomba
  { p: 1.5, re: "\\b\\d{2,} (github |fan )?(projects|repos|repositories|ports|mods)\\b" },
  { p: 0.5, re: "now playable|released?\\b|\\bis out\\b|available now|\\bgets\\b|\\bbrings\\b" },
  { p: 1, re: "path[- ]tracing|jailbr|hypervisor|cracked|windows (now )?runs|first[- ]person vr" },
  { p: -1, re: "in the works|working on|early (development|alpha)|\\bplans?\\b|could\\b|\\brumou?r|reportedly.{0,20}(plan|work)" },
  { p: -1, re: "\\bv?\\d+\\.\\d+\\.\\d+\\b|\\bupdate \\d|\\b(recompiled|port|mod|emulator) v?\\d+\\.\\d" }, // aggiornamenti minori: le versioni nuove, da sole, non smuovono nessuno
  { p: -1, re: "nintendo switch 2|\\bswitch 2\\b" }, // la Switch 2 bucata, da sola, va piano con questo pubblico (Bloodborne: sotto ogni mediana)
];

const MAI_RE = rx(MAI);
const FAMOSI_RE = rx(FAMOSI);
const NOTI_RE = rx(NOTI);
const TETTO_NOTI = 6; // sotto la soglia «subito» di impostazioni.js
const PRONTI = TEMI.map((t) => ({ t, serve: t.serve.map(rx), no: t.no ? rx(t.no) : null }));
const SPINTE_RE = SPINTE.map((s) => ({ p: s.p, re: rx(s.re) }));

/* Ritorna null se la notizia non è da canale, oppure { id, nome, punti, alGiorno }: il tema dove vale di più. */
function valuta(titolo) {
  const s = String(titolo || "").replace(/[’‘]/g, "'");
  if (MAI_RE.test(s)) return null;
  const spinta = SPINTE_RE.reduce((a, x) => a + (x.re.test(s) ? x.p : 0), 0);
  let best = null;
  for (const { t, serve, no } of PRONTI) {
    if (no && no.test(s)) continue;
    if (!serve.every((r) => r.test(s))) continue;
    let punti = t.punti + spinta;
    if (NOTI_RE.test(s) && !FAMOSI_RE.test(s)) punti = Math.min(punti, TETTO_NOTI);
    if (!best || punti > best.punti) best = { id: t.id, nome: t.nome, punti, alGiorno: t.alGiorno };
  }
  return best;
}

/* La riga «per chi è»: schede, console e telefoni citati nel titolo o nel riassunto, più «gratis» se lo dice la fonte. */
const PER_CHI = [
  ["Radeon", /\bradeon\b|\brx ?[5-9]\d{3}\b/i], ["GeForce RTX", /\bgeforce\b|\brtx ?\d{2,4}\b/i], ["GTX", /\bgtx\b/i], ["schede da 8 GB", /\b8 ?gb (of )?(vram|gpu|card)/i],
  ["PS5", /\bps5\b|playstation 5/i], ["PS4", /\bps4\b|playstation 4/i], ["Xbox", /\bxbox\b(?! 360)/i], ["Xbox 360", /xbox 360/i],
  ["Switch 2", /switch 2/i], ["Steam Deck", /steam deck/i], ["Android", /\bandroid\b/i], ["Linux", /\blinux\b/i], ["Windows 11", /windows 11/i],
];
function perChi(titolo, testo) {
  const out = PER_CHI.filter(([, re]) => re.test(titolo)).map(([n]) => n);
  const tutto = titolo + " " + (testo || "");
  if (/\bfree (tool|mod|download|app|utility)\b|\bfor free\b|\bis free\b/i.test(tutto)) out.push("gratis");
  else if (/open[- ]source/i.test(tutto)) out.push("open source");
  return out.slice(0, 4);
}

module.exports = { TEMI, valuta, perChi };
