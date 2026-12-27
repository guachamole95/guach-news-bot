/* Impostazioni del bot Guach News per il canale Telegram.
   Si possono cambiare anche da GitHub: apri questo file, matita, modifica, "Commit changes". */

module.exports = {
  // Canale dove pubblicare (il bot deve esserne admin con il permesso "Post Messages").
  canale: "@guachamole95",

  // Dal 19-12-2026 ogni post del canale (notizie, PortWatch, video YouTube) viene anche inoltrato nel topic News del
  // gruppo Guach Chat, con la scritta «inoltrato da Guach a Mole». Il bot deve essere admin del gruppo con il permesso
  // "Manage Topics" (il topic News è chiuso ai membri). Se l'inoltro non riesce, il post nel canale esce lo stesso.
  // Per spegnerlo: attivo: false.
  gruppo: {
    attivo: true,
    chat: -1005635663268, // Guach Chat
    topic: 8655, // topic News (t.me/c/5635663268/8655)
  },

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
    tracker: "https://portwatch-vi.xyz/data/tracker.json",
    // Dal 16-12-2026 la gara di PortWatch conta solo il ray tracing attivo.
    modi: ["on"],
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
    massimoAlGiorno: 3,
    escludiNotizie: "^New on PortWatch",
    // Nuove versioni (release di GitHub) dei primi N della classifica. Le versioni di prova (pre, rc, beta) no.
    // etaOre: quando un progetto entra tra i primi, pubblico la sua ultima versione solo se è uscita da meno di queste ore.
    // soloSalti: escono la 0.8.0 e la 0.9.0, non la 0.8.1 (dal 22-12-2026: i ritocchi non li guardava più nessuno).
    versioni: { attivo: true, primi: 2, etaOre: 4, soloSalti: true },
  },

  // Dal 22-12-2026 il canale non pubblica più per parole chiave ma per temi, scritti sui sì e sui no di Christian: stanno in
  // temi.js, e prove/gusti.js controlla che rispondano ancora come lui. Quello che rientra in un tema esce appena arriva;
  // la notifica suona per i temi con «suona: true» (punteggio 7) o quando ne parlano almeno 3 testate.
  soglie: { subito: 6.5, attesa: 5.5 },
  // Freni spenti da Christian il 22-12-2026: «devono essere istantanee le notizie».
  //   appuntamenti: [13, 20] = quelle senza notifica aspettano quelle ore ed esce solo la migliore
  //   pausaMinuti: 60 = almeno un'ora tra una notizia e l'altra · limitePerTema: true = usa «alGiorno» di temi.js
  appuntamenti: [],
  pausaMinuti: 0,
  limitePerTema: false,

  // Le testate «spia» (IGN, Kotaku, GamesRadar, Wccftech, Push Square, Ars Technica...) in Guach News servono solo a
  // capire quanto è diffusa una notizia. Nel canale possono anche pubblicarla, ma solo se rientra in un tema
  // e solo se uscita da meno di etaMassimaOre (il 15-12 i siti della scena erano fermi e il bot non trovava niente).
  spieNelCanale: true,
  // Fonti in più, solo per il bot (stesso formato di sources.js).
  fontiExtra: [
    { id: "wololo", name: "Wololo", url: "https://wololo.net/feed/", role: "main", cats: ["hack"] },
    { id: "gol", name: "GamingOnLinux", url: "https://www.gamingonlinux.com/article_rss.php", role: "main", cats: ["giochi"] },
  ],

  // Le fonti che il bot NON legge (id presi da sources.js). Reddit blocca i server di GitHub.
  fontiEscluse: ["reddit"],

  // Quante notizie al massimo: per ogni giro (ogni 15 minuti circa) e al giorno (da mezzanotte, ora italiana).
  // 0 = nessun limite al giorno. Quello per giro è solo una sicura: se una fonte impazzisce non riempie il canale.
  massimoPerGiro: 3,
  massimoAlGiorno: 0,

  // Una notizia si pubblica solo se è uscita da meno di queste ore.
  etaMassimaOre: 18,

  // Al primo avvio il bot non pubblica tutto l'arretrato: solo le notizie più forti, fino a questo numero.
  primoGiro: 2,

  // Di notte (ora italiana) le notizie forti escono lo stesso, ma senza suono di notifica.
  // Con notteAspetta: true invece restano in fila ed escono dalle 8 in poi (spento da Christian il 22-12-2026).
  notteSilenziosa: { da: 23, a: 8 },
  notteAspetta: false,

  // Fino a quest'ora escono solo i temi elencati (vedi temi.js) e i nuovi video; il resto, classifica di PortWatch compresa,
  // aspetta e riparte da solo dopo. Chiesto il 23-12-2026: Vodka resta l'ultima notizia, a meno che non esca altro di forte.
  soloForti: { fino: "2026-12-23T08:00:00+01:00", temi: ["gta", "guerra", "hack"] },

  // Nuove versioni dei progetti della scena su GitHub (kaiHEN, etaHEN, GoldHEN, Y2JB...): nome, versione e novità,
  // SENZA link (il canale non porta ai download). Solo versioni stabili: niente beta, rc, nightly. Al massimo
  // massimoAlGiorno post al giorno (da mezzanotte); un progetto appena aggiunto esce solo se la versione ha meno di etaOre.
  // La lista dei progetti è in sources.js (role: "radar"). Per spegnerlo: false.
  radarGitHub: false, // spento il 18-12-2026: le versioni nuove, da sole, non interessano a nessuno
  radar: { massimoAlGiorno: 4, etaOre: 6, finestraOre: 48 },

  // Titoli che non sono notizie da canale anche se parlano di mod o port (moderatori, recensioni, trailer, connettori dei PC...).
  escludiTitoli: "\\b(ai|reddit|subreddit|discord|twitch|forum|server) mods?\\b|\\breviews?\\b|round ?up|hands-on|\\bpreview\\b|\\binterview\\b|\\btrailer\\b|\\bsale\\b|plenty of ports|(mini ?pcs?|laptops?|motherboards?|monitors?|docks?|hubs?|routers?|cases?|handhelds?).{0,60}\\bports\\b|\\bports\\b.{0,30}(usb|hdmi|thunderbolt|displayport|ethernet)|\\bdump(ed|s)? (him|her|them|by)\\b|\\bdumped from\\b|\\bdump(ed|s)? (the|his|her|their) (band|group|singer|partner|girlfriend|boyfriend|wife|husband)\\b|\\bexploit(s|ed|ing)?\\b.{0,30}\\b(moderation|reporting|report system|refunds?|matchmaking|leaderboards?|achievements?|loophole|economy)\\b|\\bemulation (handhelds?|consoles?|devices?)\\b|\\bdownload:? (v|version )?\\d",

  // Niente attacchi informatici (furti di dati, ransomware, cyberattacchi): nel canale interessano port e jailbreak.
  // Restano le notizie che parlano anche di jailbreak, homebrew o emulatori (salvaScena).
  escludiAttacchi: "cyber ?-?attacks?|cyberattacchi|cybersecurity|cyber ?security|ransomware|malware|spyware|phishing|botnet|\\bddos\\b|data breach|\\bbreach(ed|es)?\\b|\\bstolen\\b|\\bsteal(s|ing)?\\b|leaked (data|passwords|credentials|emails)|credentials|passwords?\\b|account takeover|hackers? (group|gang|stole|claim|claims|leak|leaked|attack|attacked|breached)|hacking (group|agents?|campaign)|\\bhacked\\b|extortion|state-sponsored|\\bwiper\\b|scam(mers|s)?\\b",
  salvaScena: "\\bhacked (nintendo |sony |microsoft )?(switch( 2)?|ps5|playstation 5|xbox( series [xs])?|consoles?)\\b(?! accounts?)|jailbreak|jailbroken|homebrew|\\bcfw\\b|custom firmware|kernel exploit|hypervisor|modchip|\\bhen\\b|goldhen|etahen|kaihen|emulat",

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
