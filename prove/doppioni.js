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
const pezzo = "const disjoint = (a, b) => a.size > 0 && b.size > 0 && ![...a].some((v) => b.has(v));" + src.slice(src.indexOf("const LEGALE ="), src.indexOf("/* versioni, console o fatti diversi"));
const altroFatto = new Function(pezzo + "; return altroFatto;")();
const RIMOZIONE = "Take-Two DMCAs popular Vodka GTA 6 PC port and 2,441 GitHub repos in new takedown", TORNATA = "Take-Two Shuts Down GTA 6 PC Port VODKA, But Version 0.9.1 Is Already Out";
const ritorni = [TORNATA, "GTA 6 PC Port VODKA Is Back With an Update Less Than a Day After Take-Two's Takedown", "GTA VI PC Vodka Port Shut Down - A New Version Launched Hours Later"];
const rimozioni = [RIMOZIONE, "VODKA's unofficial GTA VI PC port disappears from GitHub after Take-Two DMCA notice", "Take-Two Targets GTA VI Port In 2,441-Repository Takedown", "Take-Two DMCA Takes Down GTA 6 PC Port Vodka and 2,441 GitHub Repos"];
for (const t of ritorni) { if (!altroFatto(t, RIMOZIONE)) { male++; console.log("il ritorno passa per la rimozione:", t); } if (altroFatto(t, TORNATA)) { male++; console.log("due ritorni uguali presi per diversi:", t); } }
for (const t of rimozioni) { if (altroFatto(t, RIMOZIONE)) { male++; console.log("due rimozioni uguali prese per diverse:", t); } }
for (const t of si) if (!L.test(t)) { male++; console.log("non riconosciuta come rimozione:", t); }
for (const t of no) if (L.test(t)) { male++; console.log("presa per una rimozione:", t); }
const ELNINO = "ElNino now jailbreaks PS5 14.40 and 14.42: every current firmware has a public jailbreak";
const hack = [["Galberik 2.0 runs code in the PS5 browser up to 14.42, but it isn't a jailbreak", true], ["ps5-blu-point jailbreaks the PS5 when it connects to the network, no browser, up to 13.60", true], ["ElNino PS5 Jailbreak Now Supports 14.40 and 14.42", false], ["Sony's latest PlayStation 5 firmware has already been jailbroken", false]];
for (const [t, diverso] of hack) if (altroFatto(ELNINO, t) !== diverso) { male++; console.log("console bucate, sbagliato:", t); }
const tot = hack.length + si.length + no.length + ritorni.length * 2 + rimozioni.length;
console.log(`${tot - male} giusti su ${tot}`);
process.exit(male ? 1 : 0);
