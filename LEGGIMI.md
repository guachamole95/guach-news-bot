# Bot Telegram di Guach a Mole

Ogni 15 minuti circa, anche a PC spento, il bot:

- **annuncia nel canale i tuoi video lunghi di YouTube** appena escono (gli Shorts no);
- **pubblica le notizie che rientrano nei temi del canale** (vedi sotto), prese con lo stesso motore e le stesse fonti di Guach News, Pirat_Nation compreso, col titolo originale in inglese e il link. Nel canale possono pubblicare anche le testate che in Guach News servono solo a contare la diffusione (IGN, Kotaku, GamesRadar, Wccftech, Push Square...), ma solo se rientrano in un tema; la stessa notizia da due testate esce una volta sola. Più Wololo e GamingOnLinux, solo per il bot.

- **segue GTA 6 su PC su PortWatch VI** e pubblica solo le cose grosse: quando cambia il primo in classifica, quando un port batte un record (95% o 100% di punteggio, 40, 50 o 60 fps), quando esce una nuova versione vera dei primi 2 in classifica (la 0.9.0 sì, la 0.9.1 no; con le novità principali) e gli articoli di PortWatch (takedown, esclusive). Il link è sempre a PortWatch, mai alla pagina per scaricare i port.

- **pubblica gli annunci di Christian** (dal 02-01-2027): ogni file `.json` nella cartella `annunci` è un post, con testo, foto e pulsante. Esce una volta sola al primo giro utile, poi resta segnato in `stato.json`. Si può dire da quando (`dal`) ed entro quando (`entro`).

- **inoltra ogni post del canale nel topic News di Guach Chat** (dal 19-12-2026): notizie, PortWatch e video YouTube escono nel canale e subito dopo compaiono anche nel gruppo, con la scritta «inoltrato da Guach a Mole». Il bot è admin del gruppo con il solo permesso **Manage Topics** (il topic News è chiuso ai membri). Se l'inoltro non riesce, il post nel canale esce lo stesso e il riepilogo del giro dice perché. Gruppo e topic sono in `impostazioni.js` alla voce `gruppo`; per spegnerlo `attivo: false`.

Gira gratis su GitHub Actions (nei repository pubblici è gratis e senza limiti di minuti).

## Cosa pubblica e cosa no

- **I temi (dal 22-12-2026).** Scritti sui gusti di Christian: gli ho dato 32 titoli veri, ne ha scelti 10, e il filtro risponde come lui.

  | Tema | Cosa ci entra | Notifica |
  | --- | --- | --- |
  | 🎮 GTA 6 su PC | port, versioni nuove, Steam Deck. Niente gossip, record, mod su console | sì |
  | ⚖️ Guerra ai modder | diffide e DMCA contro port, emulatori e mod. Niente Denuvo | sì |
  | ⚡ Più FPS, gratis | mod e programmi gratuiti che valgono su tanti giochi o intere serie di schede | sì |
  | 🕹 Gira dove non dovrebbe | PS5 che fa girare roba d'altri, giochi di adesso che scappano dalla loro console. Niente roba vecchia | sì |
  | 🔓 Console bucate | jailbreak ed exploit di PS5 e Xbox Series | sì |
  | 🚨 Server giù | Xbox, PSN, Steam e simili: un post per guasto, entro 3 ore | sì |
  | 🕹 Gira dove non dovrebbe (Switch 2) | Switch 2 bucata che fa girare Steam e i giochi del PC | sì |
  | 🧰 Gratis per il vostro PC | Programmi gratis o open source per chi gioca su PC (scatti, shader, FPS). Niente Mac, Linux o roba da sviluppatori | no |
  | 🐧 SteamOS su NVIDIA | SteamOS che gira sulle schede NVIDIA, una volta ogni due giorni | no |
  | 🪟 Il vostro PC | Windows 11 che migliora per i giochi. Niente driver, niente bug | no |
  | 🤯 Solo su PC | matti e colpi di fortuna con schede video, processori e RAM | no |

- **Quando escono.** Appena arrivano, a qualsiasi ora: il bot guarda ogni 15 minuti circa.
- **Cambiare i gusti:** aggiungere il titolo in `prove/gusti.json` (sì o no), correggere `temi.js` e lanciare `node prove/gusti.js`: deve dire tutti giusti.
- Se più testate danno la stessa notizia esce una volta sola, e sotto c'è scritto quante ne parlano.
- **Niente link per scaricare** giochi, ROM o repack. Se il link della notizia, o un link dentro un post di Pirat_Nation, porta a un sito di download, la notizia non esce. La notizia *sulla* scena passa, il download no.
- **Nessun limite al giorno** (dal 22-12-2026). Ogni giro ne manda al massimo 3, le altre al giro dopo: è solo una sicura, se una fonte impazzisce.
- Dalle 23 alle 8 le notizie forti escono lo stesso, ma **senza suono di notifica** (come PortWatch e i video YouTube). Per farle aspettare fino alle 8: `notteAspetta: true` in `impostazioni.js`.
- Al primo avvio non pubblica tutto l'arretrato, solo le 2 notizie più forti.
- **Radar GitHub (spento dal 18-12-2026):** quando un progetto della scena esce con una versione stabile nuova (kaiHEN, Kstuff-ng, Kstuff-lite, etaHEN, GoldHEN, Atmosphère, hekate, shadPS4, Luac0re), esce un post con nome, versione e fino a 3 novità prese dalle note (prima la riga sui firmware, se c'è). **Senza link**: il canale non porta ai download. Beta, rc e nightly non escono; al massimo 4 post al giorno (da mezzanotte); un progetto appena aggiunto esce solo se la versione ha meno di 6 ore; se la stessa versione è già uscita come notizia di una testata non la ripete. La lista è in sources.js (role "radar").
- PortWatch: la classifica è quella del sito (dal 16-12-2026 solo ray tracing attivo, almeno 25 tester, niente build tolti da GitHub né «under review» per troppe segnalazioni da account nuovi). Al massimo 3 post al giorno (da mezzanotte, ora italiana); una versione o un articolo che oggi non trova posto (o che Telegram non accetta per un guasto) riprova al giro dopo, entro 48 ore. Le versioni di prova (pre, rc, beta) non escono; se un progetto esce più versioni tra un giro e l'altro, esce solo l'ultima. Un cambio in testa, un record di punteggio o di fps esce solo se resta vero per almeno un'ora (e 3 giri di fila), e mai se PortWatch segna quel build in «burst» (tante segnalazioni arrivate di colpo): la notte del 15-12 Project-Kovak era salito al 95,6% ed era sparito dopo 40 minuti. Se nello stesso giro un build diventa primo e fa anche un record, esce un post solo. Non più di un cambio in testa ogni 3 ore. Gli articoli «New on PortWatch» (novità del sito) non escono.

Tutti questi numeri si cambiano in `impostazioni.js`.

## Come si accende (una volta sola)

1. **Crea il repository.** Su github.com in alto a destra premi **+** → **New repository**.
   - Nome: `guach-news-bot`
   - **Public** (serve per avere GitHub Actions gratis senza limiti; il token resta segreto lo stesso)
   - Premi **Create repository**.
2. **Carica i file.** Nella pagina del repository vuoto clicca **uploading an existing file** e trascina dentro *tutto il contenuto* della cartella del bot, compresa la cartella `.github`. Poi premi **Commit changes**.
   - Se la cartella `.github` non si carica: **Add file** → **Create new file**, come nome scrivi `.github/workflows/bot.yml` e incolla il contenuto di quel file.
3. **Metti il token del bot.** Nel repository: **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
   - Name: `TELEGRAM_TOKEN`
   - Secret: il token che ti ha dato @BotFather
   - **Add secret**. Da lì non lo vede più nessuno, neanche tu: si può solo sostituire.
4. **Prova il collegamento.** Scheda **Actions** → a sinistra **Bot Telegram Guach News** → **Run workflow** → azione **ciao** → **Run workflow**. Nel canale deve arrivare un messaggio di prova (silenzioso): cancellalo pure.
5. **Guarda cosa pubblicherebbe.** Stessa cosa con l'azione **prova**: apri il giro finito e in fondo trovi il riepilogo con le fonti lette e le notizie che uscirebbero. Non pubblica niente.

Fatto: da quel momento parte da solo ogni 15 minuti circa.

## Se qualcosa non va

- **Actions** mostra ogni giro: verde = tutto ok, rosso = errore. Aprendo un giro, il riepilogo dice cosa è successo (fonti non raggiunte o vuote, articoli letti per fonte, notizie pubblicate, errori di Telegram con la spiegazione). Le fonti che non danno articoli restano scritte anche in `stato.json`, alla voce `fonti`. Nell'azione **prova** il riepilogo dice anche quanto è recente l'ultimo articolo di ogni fonte.
- Se il giro è rosso con *«il token del bot è sbagliato»*: rifai il punto 3.
- Se dice *«il bot non è admin del canale»*: nel canale controlla che il bot sia amministratore con **Post Messages**.
- Se le notizie escono nel canale ma non nel gruppo: **Run workflow** con l'azione **controlla**. Non pubblica niente e dice se il bot è admin del canale e del gruppo con i permessi giusti (nel gruppo serve **Manage Topics**). Se hai cancellato e ricreato il topic News, il numero nuovo va messo in `impostazioni.js` → `gruppo.topic` (è l'ultimo numero del link del topic).
- GitHub ti manda una mail quando un giro fallisce.

## Fermarlo o cambiarlo

- **Fermarlo:** Actions → Bot Telegram Guach News → **⋯** → **Disable workflow**. Per riaccenderlo, **Enable workflow**.
- **Cambiare le regole:** apri `impostazioni.js` su GitHub → matita → modifica → **Commit changes**. Vale dal giro dopo.
- **Togliere gli annunci YouTube:** in `impostazioni.js` metti `attivo: false` sotto `youtube`.

## I file

- `bot.js` — il bot
- `temi.js` — i temi del canale: cosa può uscire e quanto vale
- `impostazioni.js` — le regole (canale, soglie, orari, limiti, siti bloccati)
- `engine.js`, `sources.js` — motore e fonti di Guach News (copie identiche a quelle dell'app)
- `stato.json` — cosa è già uscito, lo aggiorna il bot da solo: non toccarlo
- `.github/workflows/bot.yml` — dice a GitHub quando far partire il bot
