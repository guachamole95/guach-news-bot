/* Impostazioni del bot Guach News per il canale Telegram.
   Si possono cambiare anche da GitHub: apri questo file, matita, modifica, "Commit changes". */

module.exports = {
  // Canale dove pubblicare (il bot deve esserne admin con il permesso "Post Messages").
  canale: "@guachamole95",

  // Quando esce un video lungo sul canale YouTube, il bot lo annuncia (gli Shorts no).
  // Il feed è la playlist "solo video lunghi" del canale Guach a Mole (UCtvXWmWcUXRk8HtHgXzWULA).
  youtube: {
    attivo: true,
    feed: "https://www.youtube.com/feeds/videos.xml?playlist_id=UULFtvXWmWcUXRk8HtHgXzWULA",
  },

  // GTA 6 su PC: gli aggiornamenti più importanti di PortWatch VI (portwatch-vi.xyz, la classifica dei port fatta coi test
  // della community). Escono: cambio del primo in classifica (confermato in due giri di fila), nuovi record di punteggio
  // e di fps, le nuove versioni dei primi in classifica (versioni) e gli articoli di PortWatch (takedown, esclusive...).
  // Il link è sempre a PortWatch, mai alla pagina per scaricare i port.
  portwatch: {
    attivo: true,
    dati: "https://portwatch-vi.xyz/data/community.json",
    feed: "https://portwatch-vi.xyz/news/feed.xml",
    sito: "https://portwatch-vi.xyz/",
    sogliePunteggio: [95, 100],
    soglieFps: [40, 50, 60],
    distaccoMinimo: 0.3,
    pausaCambioTestaOre: 3,
    // Prima di annunciare un cambio in testa o un record, deve restare vero per almeno questi minuti e giri di fila.
    // I build in «burst» (tante segnalazioni arrivate di colpo) non fanno mai scattare un annuncio.
    confermaMinuti: 60,
    confermaGiri: 3,
    massimoAlGiorno: 6,
    escludiNotizie: "^New on PortWatch",
    // Nuove versioni (release di GitHub) dei primi N della classifica. Le versioni di prova (pre, rc, beta) no.
    // etaOre: quando un progetto entra tra i primi, pubblico la sua ultima versione solo se è uscita da meno di queste ore.
    versioni: { attivo: true, primi: 3, etaOre: 4 },
  },

  // Sezioni di Guach News che finiscono nel canale.
  sezioni: ["hack", "modport"],
  // Le testate «spia» (IGN, Kotaku, GamesRadar, Wccftech, Push Square, Ars Technica...) in Guach News servono solo a
  // capire quanto è diffusa una notizia. Nel canale possono anche pubblicarla, ma solo per mod, port, hack e scena
  // e solo se uscita da meno di etaMassimaOre (il 15-12 i siti della scena erano fermi e il bot non trovava niente).
  spieNelCanale: true,
  // Fonti in più, solo per il bot (stesso formato di sources.js).
  fontiExtra: [
    { id: "wololo", name: "Wololo", url: "https://wololo.net/feed/", role: "main", cats: ["hack"] },
    // Gli hacker della scena su X (letti come Pirat_Nation, tramite FxEmbed). Escono solo i post che parlano di
    // jailbreak, exploit, firmware, mod o port (le regole di Guach News), mai risposte, repost o post con link di download.
    { id: "t_nitter", name: "TEST nitter.net", url: "https://nitter.net/couldbeautism/rss", role: "main", cats: ["giochi"], x: true },
    { id: "t_xcancel", name: "TEST xcancel", url: "https://xcancel.com/couldbeautism/rss", role: "main", cats: ["giochi"], x: true },
    { id: "t_poast", name: "TEST nitter.poast", url: "https://nitter.poast.org/couldbeautism/rss", role: "main", cats: ["giochi"], x: true },
    { id: "t_privdev", name: "TEST nitter.privacydev", url: "https://nitter.privacydev.net/couldbeautism/rss", role: "main", cats: ["giochi"], x: true },
    { id: "t_fixupx", name: "TEST fixupx", url: "https://fixupx.com/couldbeautism/feed.xml", role: "main", cats: ["giochi"], x: true },
    { id: "t_fxapi", name: "TEST fxapi", url: "https://api.fxtwitter.com/2/profile/couldbeautism/statuses", role: "main", cats: ["giochi"], x: true },
    { id: "t_rsshub", name: "TEST rsshub", url: "https://rsshub.app/twitter/user/couldbeautism", role: "main", cats: ["giochi"], x: true },
    { id: "x_gezine", name: "Gezine", url: "https://fxtwitter.com/gezine_dev/feed.xml?count=20", role: "main", cats: ["giochi"], minInterest: 1.5, x: true },
    { id: "x_jordy", name: "Jordy", url: "https://fxtwitter.com/couldbeautism/feed.xml?count=20", role: "main", cats: ["giochi"], minInterest: 1.5, x: true },
    { id: "x_echostretch", name: "EchoStretch", url: "https://fxtwitter.com/StretchEcho/feed.xml?count=20", role: "main", cats: ["giochi"], minInterest: 1.5, x: true },
    { id: "x_mansour", name: "Mansour", url: "https://fxtwitter.com/iiMansourrr/feed.xml?count=20", role: "main", cats: ["giochi"], minInterest: 1.5, x: true },
    { id: "x_theflow", name: "TheFlow", url: "https://fxtwitter.com/theflow0/feed.xml?count=20", role: "main", cats: ["giochi"], minInterest: 1.5, x: true },
    { id: "x_zeco", name: "Zeco", url: "https://fxtwitter.com/notnotzecoxao/feed.xml?count=20", role: "main", cats: ["giochi"], minInterest: 1.5, x: true },
    { id: "x_kurumuz", name: "Kurumuz", url: "https://fxtwitter.com/kurumuz/feed.xml?count=20", role: "main", cats: ["giochi"], minInterest: 1.5, x: true },
  ],

  // Le fonti che il bot NON legge (id presi da sources.js). Reddit blocca i server di GitHub.
  fontiEscluse: ["reddit"],

  // Quante notizie al massimo: per ogni giro (ogni 15 minuti circa) e nelle ultime 24 ore.
  massimoPerGiro: 3,
  massimoAlGiorno: 12,

  // Una notizia si pubblica solo se è uscita da meno di queste ore.
  etaMassimaOre: 12,

  // Al primo avvio il bot non pubblica tutto l'arretrato: solo le notizie più forti, fino a questo numero.
  primoGiro: 2,

  // Di notte le notizie escono lo stesso, ma senza suono di notifica (ora italiana).
  notteSilenziosa: { da: 23, a: 8 },

  // Nuove versioni dei progetti della scena su GitHub (kaiHEN, etaHEN, GoldHEN...). Spento: sono tante e spesso
  // le testate della scena ne danno già la notizia. Per accenderlo: true.
  radarGitHub: false,

  // Titoli che non sono notizie da canale anche se parlano di mod o port (moderatori, recensioni, trailer, connettori dei PC...).
  escludiTitoli: "\\b(ai|reddit|subreddit|discord|twitch|forum|server) mods?\\b|\\breviews?\\b|round ?up|hands-on|\\bpreview\\b|\\binterview\\b|\\btrailer\\b|\\bsale\\b|plenty of ports|(mini ?pcs?|laptops?|motherboards?|monitors?|docks?|hubs?|routers?|cases?|handhelds?).{0,60}\\bports\\b|\\bports\\b.{0,30}(usb|hdmi|thunderbolt|displayport|ethernet)|\\bdump(ed|s)? (him|her|them|by)\\b|\\bdumped from\\b|\\bdump(ed|s)? (the|his|her|their) (band|group|singer|partner|girlfriend|boyfriend|wife|husband)\\b|\\bexploit(s|ed|ing)?\\b.{0,30}\\b(moderation|reporting|report system|refunds?|matchmaking|leaderboards?|achievements?|loophole|economy)\\b|\\bemulation (handhelds?|consoles?|devices?)\\b",

  // Niente attacchi informatici (furti di dati, ransomware, cyberattacchi): nel canale interessano port e jailbreak.
  // Restano le notizie che parlano anche di jailbreak, homebrew o emulatori (salvaScena).
  escludiAttacchi: "cyber ?-?attacks?|cyberattacchi|cybersecurity|cyber ?security|ransomware|malware|spyware|phishing|botnet|\\bddos\\b|data breach|\\bbreach(ed|es)?\\b|\\bstolen\\b|\\bsteal(s|ing)?\\b|leaked (data|passwords|credentials|emails)|credentials|passwords?\\b|account takeover|hackers? (group|gang|stole|claim|claims|leak|leaked|attack|attacked|breached)|hacking (group|agents?|campaign)|\\bhacked\\b|extortion|state-sponsored|\\bwiper\\b|scam(mers|s)?\\b",
  salvaScena: "jailbreak|jailbroken|homebrew|\\bcfw\\b|custom firmware|kernel exploit|hypervisor|modchip|\\bhen\\b|goldhen|etahen|kaihen|emulat",

  // Niente link per scaricare giochi, ROM o repack: la notizia sulla scena va bene, il download no.
  // Se il link della notizia (o un link dentro il post) porta a uno di questi siti, la notizia non esce.
  siti_bloccati: [
    "fitgirl", "dodi-?repacks?", "elamigos", "kaoskrew", "skidrow", "igg-?games", "steamunlocked", "steamrip", "ovagames", "gog-games",
    "online-fix", "cs\\.rin\\.ru", "rutracker", "1337x", "thepiratebay", "piratebay", "rarbg", "torrent(?!freak)", "nyaa\\.", "rutor", "limetorrents",
    "nsw2u", "nswdl", "romsfun", "romspure", "romsgames", "vimm\\.net", "cdromance", "myrient", "edgeemu", "coolrom", "emuparadise", "wowroms",
    "nopaystation", "hshop", "mega\\.nz", "mega\\.co\\.nz", "mediafire", "1fichier", "gofile", "pixeldrain", "uploadhaven", "rapidgator",
    "krakenfiles", "buzzheavier", "qiwi\\.gg", "datanodes", "megaup", "anonfiles", "zippyshare", "drive\\.google\\.com/(file|drive)/",
  ],
  // Parole che nel testo di un post indicano un download diretto.
  parole_bloccate: "magnet:\\?|\\.torrent\\b|download (link|here|now)|direct download|free download|link (in|nei) (bio|comment)|links? below|dl link|\\bddl\\b",
};
