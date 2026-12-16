/* Fonti e filtri di partenza di Guach News.
   role: "main"  = testata che si vede nelle liste
         "spy"   = testata o community che conta solo per misurare quanto si diffonde una notizia
         "radar" = progetto GitHub di cui si segnalano le nuove versioni
   cats: sezione di partenza se le parole chiave non dicono altro */

const DEFAULT_SOURCES = [
  // ---- Videogiochi
  { id: "eurogamer", name: "Eurogamer", url: "https://www.eurogamer.net/feed", role: "main", cats: ["giochi"] },
  { id: "vgc", name: "VGC", url: "https://www.videogameschronicle.com/feed/", role: "main", cats: ["giochi"], pages: 2 },
  { id: "pcgamer", name: "PC Gamer", url: "https://www.pcgamer.com/rss/", role: "main", cats: ["giochi"] },
  { id: "rps", name: "Rock Paper Shotgun", url: "https://www.rockpapershotgun.com/feed/news", role: "main", cats: ["giochi"] },
  { id: "insider", name: "Insider Gaming", url: "https://insider-gaming.com/feed/", role: "main", cats: ["giochi"], pages: 2 },
  // ---- Hardware
  { id: "guru3d", name: "Guru3D", url: "https://www.guru3d.com/rss.xml", role: "main", cats: ["hardware"] },
  { id: "tomshw", name: "Tom's Hardware", url: "https://www.tomshardware.com/feeds/all", role: "main", cats: ["hardware"] },
  { id: "tpu", name: "TechPowerUp", url: "https://www.techpowerup.com/rss/news", role: "main", cats: ["hardware"] },
  // ---- PC, Windows, mod e port
  { id: "dso", name: "DSOGaming", url: "https://www.dsogaming.com/feed/", role: "main", cats: ["giochi"], pages: 2 },
  { id: "winlatest", name: "Windows Latest", url: "https://www.windowslatest.com/feed/", role: "main", cats: ["hardware"], pages: 2 },
  // ---- Hack e scena
  { id: "gbatemp", name: "GBAtemp", url: "https://rss-index.gbatemp.net/official.rss", role: "main", cats: ["giochi"] },
  { id: "scenegaming", name: "scenegaming", url: "https://scenegaming.com/news-sitemap.xml", role: "main", cats: ["hack"], lang: "en" },
  { id: "s2u", name: "Switch2Unlock", url: "https://switch2unlock.com/en/rss.xml", role: "main", cats: ["hack"] },

  // ---- Community: i post di Pirat_Nation su X, letti tramite il feed RSS di FxEmbed (fxtwitter).
  // Posta anche film, serie e altro: nelle liste compaiono solo i post "da te" (minInterest), gli altri contano per la diffusione.
  { id: "piratnation", name: "Pirat_Nation (X)", url: "https://fxtwitter.com/Pirat_Nation/feed.xml?count=60", role: "main", cats: ["giochi"], minInterest: 1.5 },

  // ---- Spie: servono solo a misurare la diffusione
  { id: "ign", name: "IGN", url: "https://feeds.feedburner.com/ign/all", role: "spy" },
  { id: "kotaku", name: "Kotaku", url: "https://kotaku.com/rss", role: "spy" },
  { id: "gamespot", name: "GameSpot", url: "https://www.gamespot.com/feeds/news/", role: "spy" },
  { id: "polygon", name: "Polygon", url: "https://www.polygon.com/rss/index.xml", role: "spy" },
  { id: "verge", name: "The Verge", url: "https://www.theverge.com/rss/games/index.xml", role: "spy" },
  { id: "gamesradar", name: "GamesRadar", url: "https://www.gamesradar.com/rss/", role: "spy" },
  { id: "wccftech", name: "Wccftech", url: "https://wccftech.com/feed/", role: "spy", pages: 3 },
  { id: "pushsquare", name: "Push Square", url: "https://www.pushsquare.com/feeds/latest", role: "spy" },
  { id: "nlife", name: "Nintendo Life", url: "https://www.nintendolife.com/feeds/latest", role: "spy" },
  { id: "purexbox", name: "Pure Xbox", url: "https://www.purexbox.com/feeds/latest", role: "spy" },
  { id: "ars", name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/gaming", role: "spy" },
  { id: "timeext", name: "Time Extension", url: "https://www.timeextension.com/feeds/latest", role: "spy" },
  { id: "gematsu", name: "Gematsu", url: "https://www.gematsu.com/feed", role: "spy" },
  { id: "notebookcheck", name: "Notebookcheck", url: "https://www.notebookcheck.net/News.152.100.html", role: "spy" },
  // Reddit: una sola richiesta per cinque subreddit (con cinque richieste separate Reddit blocca)
  { id: "reddit", name: "Reddit", url: "https://www.reddit.com/r/pcgaming+Games+GamingLeaksAndRumours+hardware+emulation/.rss?limit=100", role: "spy" },

  // ---- Radar GitHub: nuove versioni dei progetti della scena
  { id: "gh-kaihen", name: "kaiHEN (Switch 2)", url: "https://github.com/ouncebrew/kaihen/releases.atom", role: "radar" },
  { id: "gh-kstuffng", name: "Kstuff-ng (PS5)", url: "https://github.com/EchoStretch/kstuff-ng/releases.atom", role: "radar" },
  { id: "gh-etahen", name: "etaHEN (PS5)", url: "https://github.com/etaHEN/etaHEN/releases.atom", role: "radar" },
  { id: "gh-shadowmount", name: "ShadowMountPlus (PS5)", url: "https://github.com/drakmor/ShadowMountPlus/releases.atom", role: "radar" },
  { id: "gh-goldhen", name: "GoldHEN (PS4)", url: "https://github.com/GoldHEN/GoldHEN/releases.atom", role: "radar" },
  { id: "gh-atmosphere", name: "Atmosphère (Switch)", url: "https://github.com/Atmosphere-NX/Atmosphere/releases.atom", role: "radar" },
  { id: "gh-hekate", name: "hekate (Switch)", url: "https://github.com/CTCaer/hekate/releases.atom", role: "radar" },
  { id: "gh-shadps4", name: "shadPS4 (emulatore PS4)", url: "https://github.com/shadps4-emu/shadPS4/releases.atom", role: "radar" },
  { id: "gh-y2jb", name: "Y2JB (PS5)", url: "https://github.com/Gezine/Y2JB/releases.atom", role: "radar" },
  { id: "gh-luac0re", name: "Luac0re (PS5)", url: "https://github.com/Gezine/Luac0re/releases.atom", role: "radar" },
  { id: "gh-relapse", name: "Relapse (PS5)", url: "https://github.com/ntfargo/Relapse-Exploit/releases.atom", role: "radar" },
];

/* Parole che spostano una notizia in una sezione (si sommano a quella della fonte). */
const CATEGORY_RULES = {
  hack: "jailbreak|jailbroken|exploit|homebrew|kaihen|goldhen|etahen|\\bhen\\b|\\bcfw\\b|custom firmware|(ps5|ps4|switch|xbox|console|playstation)\\b.{0,25}(firmware|system update)|(firmware|system update).{0,25}(ps5|ps4|switch|xbox|console)|payload|modchip|\\bhack(ed|ers?|ing)?\\b(?! ?(and|n|&|-and-) ?slash)|\\bdump(ed|s|ing)?\\b|decrypt|fpkg|atmosph[eè]re\\b|hekate|ns2jb|kstuff|denuvo|\\bdrm\\b|\\bcracked\\b.{0,30}(game|denuvo|drm|console)|piracy|pirat|dmca|takedown|source code (leak|has leaked)|\\bleaked source",
  modport: "\\bmods?\\b|modded|modder|modding|nexus mods|reshade|texture pack|(?<!(usb|usb4|usb-c|usb 3|thunderbolt|hdmi|ethernet|display|serial|sata|io|i/o|charging|lan) )\\bports?\\b(?! (of|selection|layout|on the back))|\\bported\\b|\\bporting\\b|recomp|recompil|decomp|decompil|native (pc|port)|fan[- ]made|unofficial|emulat|retroarch|\\bremaster mod|total conversion",
  hardware: "windows|directx|directstorage|steamos|\\blinux\\b|\\brtx|geforce|radeon|\\bgpu|\\bcpu|ryzen|intel core|core ultra|\\barc b|nvidia|\\bamd\\b|\\bintel\\b|driver|\\bram\\b|ddr5|ddr6|gddr|vram|\\bssd|nvme|motherboard|chipset|benchmark|\\bdlss|\\bfsr\\b|xess|frame gen|overclock|steam deck|steam machine|rog ally|handheld|monitor|\\boled|pcie|tsmc|silicon|memory (shortage|prices)|wattage|\\btdp",
};

/* Filtri: le notizie che li toccano finiscono in "Nascoste" (si possono sempre rivedere).
   Ogni riga è un'espressione regolare, senza distinzione maiuscole/minuscole. */
const DEFAULT_FILTERS = [
  { id: "offerte", name: "Offerte e sconti", on: true, pattern: "\\bdeal:|deal alert|best .{0,40} deals|black friday|cyber monday|prime day|cyber week|\\bon sale\\b|\\b(winter|summer|autumn|spring|holiday|flash|mega|weekend|tech|big) sale\\b|(now|only|just) \\$\\d|saving \\$|half price|\\bsub-\\$\\d|grab an? .{0,60}\\$\\d|\\d+% off|\\$\\d+ off|discount|lowest price|price drop|drops to \\$|for just \\$|\\bsave \\$|save \\d+%|save up to|score a .{0,20}(discount|deal)|coupon|bargain|freebie|free games friday|free game list|epic games store free|sconto|offerta" },
  { id: "guide", name: "Guide e soluzioni", on: true, pattern: "walkthrough|\\bguide\\b|\\bhow to\\b|all .{1,40} locations|where to find|best (build|loadout|settings)|tier list|\\b(redeem|promo) codes?\\b|\\bcodes \\((january|february|march|april|may|june|july|august|september|october|november|december)|wordle|connections hint|quordle|strands hint|answers today|location,? explained|\\bexplained$|\\b(easiest|fastest|best|top \\d+) .{0,50}(in|for) (gta ?(6|vi)|grand theft auto)|all .{1,30} (scenes|interactions|collectibles)" },
  { id: "esport", name: "Esport", on: true, pattern: "\\besports?\\b|\\b(lck|lec|lcs|lpl|vct)\\b" },
  { id: "battlepass", name: "Battle pass", on: true, pattern: "battle ?pass" },
  { id: "psplus", name: "Giochi del PS Plus", on: true, pattern: "(ps plus|playstation plus).{0,40}(games|essential|extra|premium|lineup|monthly|catalog)|(monthly|free) games.{0,30}(ps plus|playstation plus)" },
  { id: "gta6leak", name: "Leak di GTA 6 non ufficiali", on: true, pattern: "(gta ?(6|vi)|grand theft auto (6|vi)).{0,80}(leak|cyberleek)|(leak|cyberleek).{0,80}(gta ?(6|vi)|grand theft auto (6|vi))" },
];

/* Cosa interessa al pubblico di Guach a Mole: dall'analisi dei reel su Instagram (04-12-2026).
   I più visti: il rivale del DLSS gratis che gira sulle schede vecchie (482 mila), GTA 6 si ruba con una
   torcia (282 mila), Zelda PC cancellato e già tornato (112 mila), GTA 6 PC sul repack (92 mila), la caccia
   alle streghe di Nintendo (54 mila), Astro Bot su PC senza emulatore (45 mila), 8 store in 1 app gratis (41 mila).
   Più deboli: brevetti, firmware senza novità, mappe leakate, Xbox Helix, il capo di NVIDIA.
   Ogni regola conta una volta sola per notizia (sul titolo). w = punti, chip = etichetta che spiega perché sale. */
const INTEREST_RULES = [
  { id: "boost", chip: "FPS / PRESTAZIONI", w: 4, pattern: "\\b\\d+ ?fps|fps (boost|gain|increase|uplift|jump)|(more|higher|extra|double|triple) fps|frames? per second|frame ?rate|performance (boost|uplift|gain|improve)|boosts? (performance|fps|gpu)|\\d+% (more|faster|better|higher|performance)|new lease on life|older? (gpus|cards|graphics)|gtx 10|rtx (20|30)\\b|unlock(s|ed)? (hidden|more|extra|performance|features)|frame gen|\\bdlss|\\bfsr\\b|\\bxess\\b|upscal|(ray|path)[- ]?tracing (mod|for|to)|rtx remix|directstorage|overclock|undervolt|(ram|memory|vram|cpu) (usage|use)|less (ram|memory|vram)|debloat|lighter|in half|faster boot" },
  { id: "weird", chip: "ASSURDO", w: 2.5, pattern: "(flashlight|torch).{0,40}(code|disc|case|console|game)|(code|disc|case|console|game).{0,40}(flashlight|torch)|through the (case|box|disc)|hidden (message|code|room|level)|easter egg|nobody noticed|no one noticed|\\bweird|hilarious|strange|insane|\\bcrazy|\\bwild\\b|unhinged|absurd|for (years|decades)|by accident|turns out|somehow|literally" },
  { id: "free", chip: "GRATIS", w: 2.5, pattern: "\\bfree\\b(?!-to-play| to play| weekend)|gratis|no cost|open[- ]source" },
  { id: "rival", chip: "RIVALE", w: 2.5, pattern: "\\brival|alternative to|\\bbeats\\b|better than|outperforms|takes on|replacement for|\\bkiller\\b" },
  { id: "port", chip: "PORT", w: 3.5, pattern: "(?<!(usb|usb4|usb-c|usb 3|thunderbolt|hdmi|ethernet|display|serial|sata|io|i/o|charging|lan) )\\bports?\\b(?! (of|selection|layout|on the back))|\\bported\\b|\\bporting\\b|native(ly)? (on|to|for|pc|port|windows|linux)|runs natively|recomp|decomp|without (an )?emulat|emulat|now (runs|playable) on|(runs|running|playable) on (pc|switch 2|ps5|ps4|steam deck|android|iphone|mac|linux)|fan[- ]made|unofficial" },
  { id: "hack", chip: "HACK", w: 3, pattern: "jailbreak|jailbroken|exploit|\\bhack(ed|ers?|ing)?\\b(?! ?(and|n|&|-and-) ?slash)|homebrew|\\bcfw\\b|kaihen|goldhen|etahen|modchip|\\bdump(ed|s)?\\b|backups? (run|boot)|denuvo" },
  { id: "drama", chip: "DRAMA", w: 3, pattern: "dmca|takedown|taken down|lawsuit|\\bsue[sd]?\\b|\\bsuing\\b|arrest|police|\\bbann?(ed|s)?\\b|shut(s|ting)? down|cancel+ed|cease and desist|\\bleak(ed|s)?\\b|stolen|\\bscam|virus|malware|backlash|outrage|furious|slams|secret(ly)?|accidentally|exposed|witch hunt|refund" },
  { id: "pc", chip: "PC", w: 2, pattern: "\\bpc\\b|windows|steam\\b|valve|\\blinux\\b|directx|vulkan|\\bdrivers?\\b" },
  { id: "hw", chip: "", w: 1.5, pattern: "nvidia|geforce|\\brtx|radeon|\\bamd\\b|\\bintel\\b|\\bgpus?\\b|graphics cards?|\\bram\\b|ddr5|\\bssds?\\b|\\bcpus?\\b" },
  { id: "franchise", chip: "", w: 1.5, pattern: "gta ?(6|vi)|grand theft auto|zelda|nintendo|switch 2|\\bps5\\b|playstation|xbox|half-life|\\bhlx\\b|elder scrolls|skyrim|mario" },
  // quello che al tuo pubblico interessa poco scende
  { id: "promo", chip: "", w: -2.5, pattern: "trailer|teaser|season \\d|\\bdlc\\b|expansion|release date|launch(es|ing)? (on|in|this|next)|coming (to|in|this|next)|pre-?order|\\breview\\b|preview|hands-on|interview|livestream|showcase" },
  { id: "noise", chip: "", w: -3, pattern: "esports?|movie|\\bfilm\\b|tv (show|series)|\\banime\\b|netflix|collector|\\blego\\b|amiibo|merch|soundtrack|vinyl|plush|funko" },
  { id: "corp", chip: "", w: -3, pattern: "revenue|earnings|\\bstock|\\bshares\\b|investor|market (share|cap)|fiscal|layoffs?|acquisition|acquires|senate|congress|export|tariff|data ?center|\\bservers?\\b|enterprise|supercomputer|\\bhbm\\b|ai model|chatbot|satellite|jensen|huang" },
  { id: "gadget", chip: "", w: -2, pattern: "smartphone|\\bphones?\\b|\\b[45]g\\b|iphone \\d|galaxy (s|z)\\d|pixel \\d|smartwatch|earbuds|headphones|router|tablet|ipad|\\btv\\b|keyboard|\\bmouse\\b|headset|webcam|chair" },
];

/* Notizie di poco conto (comunicati stampa): si vedono solo se le riprende anche qualcun altro. */
const LOW_VALUE = "^\\(pr\\)";
