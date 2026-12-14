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

  // Sezioni di Guach News che finiscono nel canale.
  sezioni: ["hack", "modport"],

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
  escludiTitoli: "\\b(ai|reddit|subreddit|discord|twitch|forum|server) mods?\\b|\\breviews?\\b|round ?up|hands-on|\\bpreview\\b|\\binterview\\b|\\btrailer\\b|\\bsale\\b|plenty of ports|(mini ?pcs?|laptops?|motherboards?|monitors?|docks?|hubs?|routers?|cases?|handhelds?).{0,60}\\bports\\b|\\bports\\b.{0,30}(usb|hdmi|thunderbolt|displayport|ethernet)",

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
