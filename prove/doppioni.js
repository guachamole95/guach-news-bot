/* Prova del controllo dei doppioni: una rimozione legale e una versione nuova dello stesso port sono due notizie.
   Uso: node prove/doppioni.js */
const src = require("fs").readFileSync(require("path").join(__dirname, "..", "bot.js"), "utf8");
const L = eval(/const LEGALE = (\/[\s\S]*?\/i);/.exec(src)[1]);
const si = ["Take-Two DMCAs popular Vodka GTA 6 PC port and 2,441 GitHub repos in new takedown", "Take-Two takes down 2,441 GitHub repositories",
  "GTA 6 PC port Vodka removed from GitHub after Take-Two complaint", "GTA 6 PC port devs receive cease-and-desist, as Take-Two escalates",
  "GitHub disables Vodka repositories", "Popular GTA 6 port gone from GitHub"];
const no = ["GTA 6 PC Port Vodka 0.9.0 Improves Frame Pacing & Reduces Stutters", "GTA 6 runs at up to 45 FPS on Steam Deck",
  "Xbox Live Servers Are Going Down Across Console, PC & Mobile", "Windows games are running on PS5 consoles", "Vodka 1.0 released on GitHub"];
let male = 0;
for (const t of si) if (!L.test(t)) { male++; console.log("non riconosciuta come rimozione:", t); }
for (const t of no) if (L.test(t)) { male++; console.log("presa per una rimozione:", t); }
console.log(`${si.length + no.length - male} giusti su ${si.length + no.length}`);
process.exit(male ? 1 : 0);
