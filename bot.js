#!/usr/bin/env node
/* Bot Guach News per il canale Telegram di Guach a Mole.
   Legge le stesse fonti di Guach News (sources.js) con lo stesso motore (engine.js), tiene solo le notizie che
   rientrano nei temi del canale (temi.js) e le pubblica con titolo originale e link.

   Uso:
     node bot.js                 giro normale: legge le fonti, pubblica, salva stato.json
     node bot.js --prova         mostra cosa pubblicherebbe, senza pubblicare e senza salvare niente
     node bot.js --ciao          manda nel canale un messaggio di prova, per vedere se il bot è collegato
     node bot.js --controlla     controlla i permessi del bot nel canale e nel gruppo, senza pubblicare niente
   Solo per i test:
     --fixtures CARTELLA         legge i feed da file invece che da internet
     --adesso 2026-12-04T12:00Z  finge che sia quell'ora
     --stato FILE                usa un altro file di stato
     --uscita FILE               invece di mandare i messaggi li scrive in un file JSON
   Variabili d'ambiente: TELEGRAM_TOKEN (obbligatoria per pubblicare), TELEGRAM_CANALE (facoltativa),
   TELEGRAM_API (solo per i test, un finto Telegram). */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const GN = require("./engine.js");
GN.DOMParser = require("@xmldom/xmldom").DOMParser;
const CFG = require("./impostazioni.js");
const TEMI = require("./temi.js");

const H = 3600000;
const ARGS = parseArgs(process.argv.slice(2));
const NOW = ARGS.adesso ? Date.parse(ARGS.adesso) : Date.now();
const STATE_FILE = ARGS.stato || path.join(__dirname, "stato.json");
const TOKEN = process.env.TELEGRAM_TOKEN || "";
const CHAT = process.env.TELEGRAM_CANALE || CFG.canale;
// il gruppo dove inoltrare i post del canale (topic News di Guach Chat)
const GROUP = CFG.gruppo && CFG.gruppo.attivo && CFG.gruppo.chat ? CFG.gruppo : null;
const groupLog = { ok: 0, errori: [] };
const SECTION_LABEL = { ...Object.fromEntries(TEMI.TEMI.map((t) => [t.id, t.nome])), radar: "🛰 NUOVA VERSIONE", youtube: "🎬 NUOVO VIDEO" };
const pct = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(".", ",") + "%";
const num = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(".", ",");
const BOT_UA = "GuachNewsBot/1.0 (RSS reader; +https://github.com/guachamole95/guach-news-bot)";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function parseArgs(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith("--")) continue;
    const k = a[i].slice(2);
    if (i + 1 < a.length && !a[i + 1].startsWith("--")) o[k] = a[++i];
    else o[k] = true;
  }
  return o;
}
const log = (...x) => console.log(...x);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ fonti e regole di Guach News
function loadSources() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "sources.js"), "utf8") +
    ";this.S={DEFAULT_SOURCES,CATEGORY_RULES,DEFAULT_FILTERS,LOW_VALUE,INTEREST_RULES};", ctx);
  return ctx.S;
}

// ------------------------------------------------------------------ rete
/* Mezzanotte di oggi a Roma: i limiti «al giorno» contano da qui, come li conta Christian guardando il canale. */
function romeMidnight(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  const offset = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(now / 1000) * 1000;
  return Date.UTC(+p.year, +p.month - 1, +p.day) - offset;
}
function fixtureName(url) {
  const u = new URL(url);
  const n = (u.host + u.pathname).replace(/[^\w.-]+/g, "_").slice(0, 120);
  return n.endsWith(".xml") ? n : n + ".xml";
}
async function fetchText(url) {
  if (ARGS.fixtures) {
    const f = path.join(ARGS.fixtures, fixtureName(url));
    if (!fs.existsSync(f)) throw new Error("file di prova mancante");
    return fs.readFileSync(f, "utf8");
  }
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch(url, {
        signal: ctl.signal,
        redirect: "follow",
        headers: {
          // FxEmbed (fxtwitter) manda i browser su x.com: per lui mi presento come lettore di feed
          "User-Agent": /fxtwitter\.com|fixupx\.com/i.test(url) ? BOT_UA : UA,
          Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, */*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9,it;q=0.8",
        },
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.text();
    } catch (e) {
      last = e.name === "AbortError" ? new Error("tempo scaduto") : e;
      if (attempt === 0) await sleep(2000);
    } finally {
      clearTimeout(timer);
    }
  }
  throw last;
}

// ------------------------------------------------------------------ niente link per scaricare
const BLOCK_SITES = new RegExp("(" + CFG.siti_bloccati.join("|") + ")", "i");
const BLOCK_WORDS = new RegExp(CFG.parole_bloccate, "i");
/* Per ogni articolo del feed: il blocco XML grezzo (il testo intero, anche la parte che Guach News taglia). */
function rawBlocks(text) {
  const out = new Map();
  const re = /<(item|entry)\b[\s\S]*?<\/\1>/gi;
  let m;
  while ((m = re.exec(text))) {
    const block = m[0];
    const l = /<link[^>]*?href=["']([^"']+)["']/i.exec(block) || /<link[^>]*>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/i.exec(block);
    if (l) out.set(GN.decodeEntities(l[1].trim()), GN.decodeEntities(GN.decodeEntities(block)));
  }
  return out;
}
function blockedReason(it) {
  const linkPart = (it.link || "").replace(/^https?:\/\//i, "");
  if (BLOCK_SITES.test(linkPart)) return "il link porta a un sito di download";
  const raw = it.raw || it.desc || "";
  const urls = raw.match(/https?:\/\/[^\s"'<>)\]]+/gi) || [];
  for (const u of urls) if (BLOCK_SITES.test(u.replace(/^https?:\/\//i, ""))) return "dentro c'è un link a un sito di download";
  // le parole contano nel titolo e, per i post dei social, in tutto il testo (negli articoli "download now" è normale)
  if (BLOCK_WORDS.test(it.title + " " + (it.isX ? raw : ""))) return "parla di un download diretto";
  return "";
}

// ------------------------------------------------------------------ stessa notizia?
/* Due articoli sono la stessa notizia se il motore di Guach News li trova simili e non citano versioni o console
   diverse: "PS4 firmware 13.00" e "PS5 14.40" sono due notizie. */
const versions = (t) => new Set((t.match(/\b\d+\.\d+(?:\.\d+)?\b/g) || []).map((v) => v.replace(/\.0+$/, "")));
const PLATFORMS = [["ps5", /\bps5\b|playstation 5/i], ["ps4", /\bps4\b|playstation 4/i], ["ps3", /\bps3\b|playstation 3/i],
  ["vita", /\bvita\b/i], ["switch2", /\bswitch ?2\b/i], ["switch", /\bswitch\b(?! ?2)/i], ["wiiu", /\bwii ?u\b/i],
  ["xbox", /\bxbox\b/i], ["3ds", /\b3ds\b/i]];
const platforms = (t) => new Set(PLATFORMS.filter(([, re]) => re.test(t)).map(([k]) => k));
const disjoint = (a, b) => a.size > 0 && b.size > 0 && ![...a].some((v) => b.has(v));
/* Che cosa è successo: una rimozione legale non è mai la stessa notizia di una versione nuova, anche se parlano tutte e
   due di Vodka e GTA 6 su PC (il 22-12-2026 la rimozione di Vodka era passata per un doppione di «Vodka 0.9.0»). */
const LEGALE = /\bdmca|takedown|\btak(?:es?|en|ing) down|\btook down|cease[- ]and[- ]desist|lawsuit|\bsu(?:es|ed|ing)\b|shut(?:s|ting)? down|\bnuke[sd]?\b|disable[sd]? .{0,30}repo|(?:removed|removes|gone|vanish(?:es|ed)?|disappear(?:s|ed)?|wipe[sd]?|pull(?:s|ed)?|kicked) .{0,20}(?:from|off) github/i;
/* …e un port che torna dopo la rimozione è un'altra notizia ancora (il 23-12-2026 «Take-Two Shuts Down VODKA, But Version
   0.9.1 Is Already Out» era passata per una ripetizione della rimozione). Vale solo per i port di GTA 6. */
const RITORNO = /\b(?:is|are|comes?|goes|already) back\b|\bback (?:online|up|with|on)\b|\breturn(?:s|ed)?\b|resurfac|reappear|comeback|already (?:out|available)|new version|(?:hours|days?) (?:later|after)|\bmoves? to\b|(?:its|their|his|own) (?:own )?server|still (?:alive|available|up)|didn.?t stop|surviv/i;
const GTA = /\bgta ?(?:6|vi)\b|grand theft auto (?:6|vi)\b|\bvodka\b/i;
/* Console bucate: «gira un po' di codice ma non è un jailbreak» non è la stessa notizia di un jailbreak vero, e due strumenti
   con nomi diversi sono due notizie (il 26-12-2026 «ElNino now jailbreaks PS5 14.40 and 14.42» era passata per una ripetizione
   di «Galberik 2.0 … but it isn't a jailbreak»). */
const NON_JB = /(?:isn.?t|is not|not|no|without) (?:a |an |yet a )?(?:full )?jailbreak/i;
const JB = /jailbr[eo]a?k/i;
const STRUMENTI = /elnino|galberik|relapse|blu-?point|goldhen|etahen|kaihen|nexhen|ps5sx3|webkitty|y2jb|byepervisor|kstuff|luac0re|p2jb/gi;
const strumenti = (t) => new Set((t.match(STRUMENTI) || []).map((x) => x.toLowerCase().replace("-", "")));
const altroHack = (a, b) => JB.test(a) && JB.test(b) && (NON_JB.test(a) !== NON_JB.test(b) || disjoint(strumenti(a), strumenti(b)));
const altroFatto = (a, b) => LEGALE.test(a) !== LEGALE.test(b) || (GTA.test(a) && GTA.test(b) && RITORNO.test(a) !== RITORNO.test(b)) || altroHack(a, b);
/* «l'ultimo firmware PS5 è bucato» detto da testate diverse, con o senza il nome dello strumento, è una notizia sola */
const ULTIMO_FW = (t) => /ps5|playstation 5/i.test(t) && JB.test(t) && !NON_JB.test(t) && /latest|newest|every (?:current )?firmware|all (?:current )?firmwares?|14\.4[02]\b/i.test(t);
/* versioni, console o fatti diversi ("PS4 13.00" e "PS5 14.40") = notizie diverse, anche se le parole si somigliano */
function conflict(a, b) {
  return altroFatto(a.title, b.title) || disjoint(versions(a.title), versions(b.title)) || disjoint(platforms(a.title), platforms(b.title));
}
function sameStory(a, b) {
  return GN._pair(a, b) > 0 && !conflict(a, b);
}

/* Controllo in più, più largo di sameStory: con tante testate la stessa notizia arriva con titoli diversi
   («New PS5 update drops…» e «New PS5 Firmware Update Is Available Now»). Le parole generiche della scena non contano. */
const GENERIC = new Set(GN.tokens("ps5 ps4 ps3 switch2 switch xbox series nintendo sony microsoft playstation homebrew jailbreak jailbroken jailbroke emulator emulators emulation port ports ported porting modder modders mod mods modding gta6 gta5 pc firmware exploit exploits hack hacks hacker hackers hacked unofficial fan made release version game console consoles player players add adds added bring brings build builds run runs running boot boots work works working support supports supported gain gains hit hits launch launches now first make makes get gets " +
  // e nemmeno le parole tecniche: «NVIDIA» e «DLSS» in comune non fanno la stessa notizia
  "nvidia amd radeon geforce dlss fsr xess rtx path ray tracing frame generation multi fps 4k native windows linux open source free tool support finally using brings uncapped hdr"));
const FW = /\b(firmware|system software|system) update\b|\bupdate\b.{0,80}\bfirmware\b|\bfirmware\b.{0,30}\bupdate\b/i;
const FW_PLATFORMS = ["ps5", "ps4", "ps3", "switch2", "switch", "xbox", "vita", "3ds", "wiiu"];
function sameish(ta, tb) {
  const A = new Set(GN.tokens(ta)), B = new Set(GN.tokens(tb));
  let shared = 0, specific = 0;
  for (const w of A) if (B.has(w)) { shared++; if (!GENERIC.has(w) && !/\d/.test(w)) specific++; }
  if (specific >= 2 || (specific >= 1 && shared >= 3 && shared / Math.min(A.size, B.size) >= 0.45)) return true;
  if (FW.test(ta) && FW.test(tb) && FW_PLATFORMS.some((p) => A.has(p) && B.has(p))) return true;
  return false;
}

// ------------------------------------------------------------------ stato (cosa è già uscito)
function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    return Object.assign({ visti: {}, storie: [], radar: {}, youtube: [] }, s);
  } catch (e) {
    return { creato: 0, visti: {}, storie: [], radar: {}, youtube: [] };
  }
}
function saveState(st) {
  const keep = NOW - 7 * 24 * H;
  for (const k of Object.keys(st.visti)) if (st.visti[k] < keep) delete st.visti[k];
  st.storie = st.storie.filter((s) => s.t >= keep);
  // una riga per voce: piccolo e leggibile, e cambia solo quando succede qualcosa
  const lines = ["{"];
  lines.push(` "creato": ${JSON.stringify(st.creato)},`);
  lines.push(` "youtube": ${JSON.stringify(st.youtube)},`);
  lines.push(` "radar": ${JSON.stringify(st.radar)},`);
  if (st.annunci) lines.push(` "annunci": ${JSON.stringify(st.annunci)},`);
  if (st.portwatch) lines.push(` "portwatch": ${JSON.stringify(st.portwatch)},`);
  if (st.appuntamenti) lines.push(` "appuntamenti": ${JSON.stringify(st.appuntamenti.slice(-6))},`);
  if (st.fonti) lines.push(` "fonti": ${JSON.stringify(st.fonti)},`);
  lines.push(` "storie": [`);
  st.storie.forEach((r, i) => lines.push("  " + JSON.stringify(r) + (i < st.storie.length - 1 ? "," : "")));
  lines.push(" ],");
  lines.push(` "visti": ${JSON.stringify(st.visti)}`);
  lines.push("}");
  const text = lines.join("\n") + "\n";
  JSON.parse(text);
  fs.writeFileSync(STATE_FILE, text);
}

// ------------------------------------------------------------------ testo dei post
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function shorten(s, max) {
  s = s.trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.–—-]+$/, "") + "…";
}
/* I post di X: il titolo del feed è tagliato a metà, uso le prime frasi del testo, senza link. */
function tweetTitle(it) {
  const text = (it.desc || it.title).replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z0-9“"'])/);
  let t = sentences[0] || text;
  if (t.length < 70 && sentences[1]) t += " " + sentences[1];
  return shorten(t, 280);
}
function niceLink(link) {
  // i post di X si aprono con FxEmbed: su Telegram mostrano testo e immagine invece di un'anteprima vuota
  return (link || "").replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "https://fxtwitter.com/");
}
function romeHour(t) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" }).format(new Date(t)));
}
/* Periodo in cui escono solo i temi più forti (impostazioni.js, soloForti). Scaduta l'ora non fa più niente. */
function soloForti() {
  const s = CFG.soloForti;
  return s && NOW < Date.parse(s.fino) ? s : null;
}
function quietNow() {
  const h = romeHour(NOW), q = CFG.notteSilenziosa;
  if (!q) return false;
  return q.da > q.a ? h >= q.da || h < q.a : h >= q.da && h < q.a;
}
function buildMessage(story) {
  const it = story.lead;
  const label = SECTION_LABEL[story.section] || "📰 NOTIZIA";
  const chi = TEMI.perChi(story.title, it.desc);
  let text = `<b>${esc(label)}</b>\n\n<b>${esc(story.title)}</b>\n\n${chi.length ? `🎯 ${esc(chi.join(" · "))}\n` : ""}🔗 <a href="${esc(story.link)}">${esc(story.srcName)}</a>`;
  if (story.outlets >= 3) text += `\n🔥 Ne parlano ${story.outlets} testate`;
  // la notifica suona solo per le notizie forti
  return { text, link: story.link, id: it.id, silent: !story.strong };
}

// ------------------------------------------------------------------ Telegram
async function telegram(method, body) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let j;
    try {
      const r = await fetch(`${process.env.TELEGRAM_API || "https://api.telegram.org"}/bot${TOKEN}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      j = await r.json().catch(() => ({ ok: false, error_code: r.status, description: "risposta non leggibile" }));
    } catch (e) {
      j = { ok: false, error_code: 0, description: "rete: " + e.message };
    }
    if (j.ok) return j;
    if (j.error_code === 429 && attempt === 0) {
      await sleep(((j.parameters && j.parameters.retry_after) || 5) * 1000 + 500);
      continue;
    }
    if (j.error_code === 0 && attempt === 0) { await sleep(3000); continue; }
    return j;
  }
}
/* La copertina di un video, scaricata da YouTube. L'anteprima del link la fa Telegram e, se il video è appena uscito, a volte
   resta vuota (27-12-2026): così la foto la mette il bot. Se YouTube non ce l'ha ancora torna null. */
async function copertina(vid) {
  for (const q of ["maxresdefault", "sddefault", "hqdefault"]) {
    try {
      const r = await fetch(`${process.env.YTIMG || "https://i.ytimg.com"}/vi/${vid}/${q}.jpg`, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) continue;
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length > 5000) return b; // sotto i 5 KB è il segnaposto grigio
    } catch (e) { /* provo la misura dopo */ }
  }
  return null;
}
async function telegramFoto(method, campi, foto) {
  try {
    const f = new FormData();
    for (const [k, v] of Object.entries(campi)) f.append(k, typeof v === "string" ? v : JSON.stringify(v));
    f.append(method === "sendPhoto" ? "photo" : "foto", new Blob([foto], { type: "image/jpeg" }), "copertina.jpg");
    const r = await fetch(`${process.env.TELEGRAM_API || "https://api.telegram.org"}/bot${TOKEN}/${method}`, { method: "POST", body: f });
    return await r.json().catch(() => ({ ok: false, error_code: r.status, description: "risposta non leggibile" }));
  } catch (e) {
    return { ok: false, error_code: 0, description: "rete: " + e.message };
  }
}
async function sendPost(msg) {
  const tasto = msg.bottone ? { reply_markup: { inline_keyboard: [[{ text: msg.bottone.testo, url: msg.bottone.url }]] } } : {};
  if (ARGS.uscita) {
    const f = ARGS.uscita;
    const list = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
    list.push({ text: msg.text, link: msg.link, silenzioso: quietNow() || !!msg.silent, ...tasto });
    const id = list.length;
    if (GROUP) list.push({ inoltro: id, gruppo: GROUP.chat, topic: GROUP.topic });
    fs.writeFileSync(f, JSON.stringify(list, null, 1));
    return { ok: true, result: { message_id: id } };
  }
  if (msg.foto) {
    const r = await telegramFoto("sendPhoto", { chat_id: CHAT, caption: msg.text, parse_mode: "HTML", disable_notification: quietNow() || !!msg.silent, ...tasto }, msg.foto);
    if (r && r.ok) { await shareToGroup(r.result && r.result.message_id); return r; }
    // con la rete caduta a metà non so se è uscito: non lo mando due volte, riprova il giro dopo
    if (!r || r.error_code === 0) return r;
    log(`  ⚠️ copertina rifiutata (${explainTelegramError(r)}): mando il link`);
  }
  const res = await telegram("sendMessage", {
    chat_id: CHAT,
    text: msg.text,
    parse_mode: "HTML",
    disable_notification: quietNow() || !!msg.silent,
    link_preview_options: msg.link ? { url: msg.link, prefer_large_media: true } : { is_disabled: true },
    ...tasto,
  });
  if (res && res.ok) await shareToGroup(res.result && res.result.message_id);
  return res;
}
/* Il post appena uscito nel canale va anche nel topic News del gruppo, inoltrato (si vede «inoltrato da Guach a Mole»).
   Se non riesce lo scrivo nel riepilogo, ma il giro non si ferma: il canale viene prima. */
async function shareToGroup(messageId) {
  if (!GROUP || !messageId) return;
  const res = await telegram("forwardMessage", {
    chat_id: GROUP.chat,
    message_thread_id: GROUP.topic,
    from_chat_id: CHAT,
    message_id: messageId,
    disable_notification: quietNow(),
  });
  if (res && res.ok) { groupLog.ok++; return; }
  const why = explainGroupError(res);
  if (groupLog.errori.indexOf(why) < 0) groupLog.errori.push(why);
  log(`  ⚠️ non inoltrata nel gruppo: ${why}`);
}
function explainGroupError(j) {
  const d = (j && j.description) || "";
  if (j && (j.error_code === 401 || j.error_code === 404)) return "il token del bot è sbagliato";
  if (/chat not found|bot is not a member|bot was kicked/i.test(d)) return "il bot non è nel gruppo Guach Chat";
  if (/thread not found|topic/i.test(d)) return `il topic ${GROUP.topic} non esiste più o è chiuso al bot (serve admin con Manage Topics)`;
  if (/not enough rights|need administrator|not an administrator|forbidden|CHAT_WRITE_FORBIDDEN|CHAT_SEND/i.test(d)) return "il bot non può scrivere nel gruppo: deve essere admin con il permesso Manage Topics";
  return d || "errore sconosciuto";
}
function explainTelegramError(j) {
  const d = (j && j.description) || "";
  if (j.error_code === 401 || j.error_code === 404) return "il token del bot è sbagliato (controlla il secret TELEGRAM_TOKEN)";
  if (/chat not found/i.test(d)) return `il canale ${CHAT} non esiste o il bot non ne fa parte`;
  if (/not enough rights|need administrator|not an administrator|forbidden/i.test(d)) return "il bot non è admin del canale o non ha il permesso Post Messages";
  return d || "errore sconosciuto";
}

// ------------------------------------------------------------------ giro
async function main() {
  const dry = !!ARGS.prova;
  if (ARGS.ciao) return hello();
  if (ARGS.controlla) return check();
  if (!dry && !ARGS.uscita && !TOKEN) {
    console.error("Manca TELEGRAM_TOKEN: aggiungilo nei Secrets del repository (vedi LEGGIMI).");
    process.exit(1);
  }
  const S = loadSources();
  const state = loadState();
  const firstRun = !state.creato;

  // gli annunci scritti a mano (cartella annunci) passano davanti a tutto
  const an = await doAnnunci(state, dry);
  if (an.failed) {
    if (!dry) saveState(state);
    console.error(`\nNon riesco a pubblicare: ${an.failed}`);
    process.exit(1);
  }
  // i video nuovi del canale YouTube vengono prima delle notizie
  const yt = CFG.youtube && CFG.youtube.attivo ? await doYouTube(state, firstRun, dry) : { sent: [], failed: null };
  if (yt.failed) {
    if (!dry) saveState(state);
    console.error(`\nNon riesco a pubblicare: ${yt.failed}`);
    process.exit(1);
  }
  // GTA 6 su PC: gli aggiornamenti di PortWatch
  const pw = CFG.portwatch && CFG.portwatch.attivo ? await doPortWatch(state, dry) : { sent: [], failed: null };
  if (pw.failed) {
    if (!dry) saveState(state);
    console.error(`\nNon riesco a pubblicare: ${pw.failed}`);
    process.exit(1);
  }
  const rules = GN.compileRules(S.CATEGORY_RULES);
  const filters = GN.compileFilters(S.DEFAULT_FILTERS);
  const lowRe = new RegExp(S.LOW_VALUE, "i");
  const interestRules = GN.compileInterest(S.INTEREST_RULES);
  const excludeTitles = new RegExp(CFG.escludiTitoli, "i");
  const attacks = CFG.escludiAttacchi ? new RegExp(CFG.escludiAttacchi, "i") : null;
  const scene = CFG.salvaScena ? new RegExp(CFG.salvaScena, "i") : null;
  const exclude = { test: (t) => excludeTitles.test(t) || (!!attacks && attacks.test(t) && !(scene && scene.test(t))) };

  const allSources = S.DEFAULT_SOURCES.concat(CFG.fontiExtra || []).filter((s) => CFG.fontiEscluse.indexOf(s.id) < 0);
  const sources = allSources.filter((s) => s.role !== "radar");
  const radarSources = allSources.filter((s) => s.role === "radar");
  const status = [];
  const items = [];
  let next = 0;
  const worker = async () => {
    while (next < sources.length) {
      const s = sources[next++];
      try {
        const text = await fetchText(s.url);
        const parsed = GN.parseFeed(text, s);
        const raws = rawBlocks(text);
        let n = 0;
        for (const it of parsed) {
          if (!it.title) continue;
          it.id = GN.hash(s.id + "|" + (it.link || it.title));
          it.src = s.id; it.srcName = s.name; it.role = s.role;
          it.raw = raws.get(it.link) || "";
          it.firstSeen = state.visti[it.id] || NOW;
          if (!it.time || it.time > NOW + H) it.time = it.firstSeen;
          if (s.id === "piratnation" || s.x) {
            // post di X: niente risposte né repost, il titolo sono le prime frasi del testo
            const body = String(it.desc || it.title || "").trim();
            if (/^(@\w|RT @|R to @)/i.test(body) || /^(@\w|RT @|R to @)/i.test(it.title)) continue;
            it.feedTitle = it.title; it.title = tweetTitle(it); it.isX = true;
          }
          items.push(it);
          n++;
        }
        // una pagina web al posto del feed (di solito un blocco anti-bot) non conta come fonte letta
        if (!n && /^\s*(<!doctype html|<html)/i.test(text)) throw new Error("pagina web al posto del feed (forse un blocco anti-bot)");
        const newest = parsed.reduce((a, it) => Math.max(a, it.time || 0), 0);
        status.push({ id: s.id, name: s.name, ok: true, n, newest });
      } catch (e) {
        status.push({ id: s.id, name: s.name, ok: false, err: String(e.message || e).slice(0, 80) });
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  const okSources = status.filter((s) => s.ok).length;
  log(`Fonti lette: ${okSources}/${sources.length} · articoli letti: ${items.length}`);
  status.filter((s) => s.ok).forEach((s) => ARGS.debug && log(`  · ${s.name}: ${s.n}`));
  const empty = status.filter((s) => s.ok && !s.n);
  if (empty.length) log(`  Fonti vuote: ${empty.map((s) => s.name).join(", ")}`);
  // le fonti che non danno articoli restano scritte nello stato: si vedono anche senza aprire GitHub
  state.fonti = status.filter((s) => !s.ok || !s.n).map((s) => `${s.name}: ${s.ok ? "0 articoli" : String(s.err).replace(/HTTP \d{3}/, "errore HTTP").slice(0, 60)}`).sort();
  status.filter((s) => !s.ok).forEach((s) => log(`  ✗ ${s.name}: ${s.err}`));
  if (!okSources) {
    console.error("Nessuna fonte raggiungibile: niente da fare in questo giro.");
    process.exit(1);
  }

  // stessa logica di Guach News: sezioni, filtri, interesse, fonti che contano solo per la diffusione
  const byId = {};
  S.DEFAULT_SOURCES.concat(CFG.fontiExtra || []).forEach((s) => (byId[s.id] = s));
  const news = [];
  for (const it of items) {
    const s = byId[it.src];
    GN.classify(it, s, rules, filters, lowRe);
    if (it.hidden) continue;
    it.int = GN.interest(it.title, interestRules, null);
    it.tema = exclude.test(it.title) ? null : TEMI.valuta(it.title);
    // le testate «spia» possono pubblicare anche loro, ma solo se rientrano in un tema e solo se fresche
    if (CFG.spieNelCanale && s.role === "spy" && it.tema) { it.role = "main"; it.promoted = true; }
    if (s.minInterest && it.role === "main" && it.int.score < s.minInterest) it.role = "spy";
    // ricordo quando ho visto la prima volta solo gli articoli che possono finire nel canale (lo stato resta piccolo)
    if (it.role === "main" && it.tema && !state.visti[it.id]) state.visti[it.id] = it.firstSeen;
    news.push(it);
  }
  if (dry) {
    // in prova: quanto sono freschi i feed e cosa rientra nei temi nelle ultime 24 ore
    log("\nFeed (articoli · il più recente):");
    status.filter((x) => x.ok).forEach((x) => log(`  ${x.name}: ${x.n} · ${x.newest ? ((NOW - x.newest) / H).toFixed(1) + " ore fa" : "senza data"}`));
    const day = items.filter((it) => NOW - it.time < 24 * H && it.tema);
    log(`\nRientrano nei temi, ultime 24 ore: ${day.length}`);
    day.sort((a, b) => b.tema.punti - a.tema.punti).forEach((it) => log(`  ${it.tema.punti.toFixed(1)} ${it.tema.id} ${((NOW - it.time) / H).toFixed(1)}h ${it.srcName} [${it.role}${it.hidden ? " · nascosta: " + it.hidden : ""}${it.low ? " · bassa" : ""}${state.visti[it.id] && state.visti[it.id] < NOW ? " · già vista" : ""}] ${it.title.slice(0, 90)}`));
  }
  const recent = news.filter((it) => NOW - it.time < 72 * H);
  const clusters = GN.cluster(recent);

  // le notizie da canale: testate principali, temi del canale, fresche
  const fresh = (it) => NOW - it.time < CFG.etaMassimaOre * H || (!it.promoted && it.firstSeen >= NOW - 2 * H && NOW - it.time < 36 * H);
  const stories = [];
  const blocked = [];
  for (const c of clusters) {
    const elig = c.items
      .filter((it) => it.role === "main" && it.tema && !it.low && fresh(it) && NOW - it.time <= (it.tema.oreMax || CFG.etaMassimaOre) * H)
      .sort((a, b) => b.tema.punti - a.tema.punti || a.time - b.time);
    if (!elig.length) continue;
    const local = [];
    for (const it of elig) {
      // nello stesso gruppo: testate diverse = la stessa notizia (se non citano versioni o console diverse),
      // stessa testata = notizie diverse
      let host = null, best = -1;
      for (const s of local) {
        if (s.src === it.src || [s.lead].concat(s.alts).some((m) => conflict(it, m))) continue;
        const p = GN._pair(it, s.lead);
        if (p > best) { best = p; host = s; }
      }
      if (host) { host.alts.push(it); host.ids.push(it.id); continue; }
      local.push({ lead: it, src: it.src, alts: [], ids: [it.id], cluster: c });
    }
    for (const st of local) {
      // per riconoscerla nei giri dopo: i suoi articoli + quelli delle altre fonti del gruppo che parlano davvero di lei
      if (local.length === 1) {
        const mine = new Set(st.ids);
        for (const i of c.items) if (!mine.has(i.id) && i.role !== "main" && sameStory(i, st.lead)) mine.add(i.id);
        st.ids = Array.from(mine);
      }
      // se la testata principale ha un link da download, provo con un'altra testata che dà la stessa notizia
      let pick = null;
      for (const cand of [st.lead].concat(st.alts)) { const why = blockedReason(cand); if (!why) { pick = cand; break; } st.why = why; }
      if (!pick) { blocked.push(st); continue; }
      st.lead = pick;
      st.src = pick.src;
      st.section = pick.tema.id;
      st.title = pick.title;
      st.link = niceLink(pick.link);
      st.srcName = pick.src === "piratnation" ? "Pirat_Nation su X" : pick.isX ? `${pick.srcName} su X` : pick.srcName;
      st.outlets = local.length === 1 ? c.outlets.length : 1 + st.alts.length;
      // il tema decide quanto vale; se ne parlano in tanti sale un po', ma la diffusione da sola non basta mai
      st.score = pick.tema.punti + (st.outlets >= 5 ? 2 : st.outlets >= 3 ? 1 : 0);
      st.strong = st.score >= CFG.soglie.subito;
      stories.push(st);
    }
  }

  // niente doppioni con quello che è già uscito (ultimi 3 giorni)
  const recentRecords = state.storie.filter((r) => NOW - r.t < 72 * H);
  // la stessa versione di un port già annunciata da PortWatch («Vodka 0.9.0»): non la ripeto come notizia
  const pwSaid = (state.portwatch && state.portwatch.detti) || [];
  const saidByPortWatch = (t) => pwSaid.some((d) => NOW - d.t < 72 * H && t.toLowerCase().includes(d.nome) && t.includes(d.ver));
  // le mod per gli FPS tornano per giorni con titoli diversi (la FSR 6x del 21-12 è riuscita il 25-12): qui guardo una settimana
  // indietro e contano anche le parole tecniche. Solo per questo tema: sui port di GTA 6 farebbe sparire notizie vere.
  const stessaMod = (ta, tb) => {
    const A = new Set(GN.tokens(ta)), B = new Set(GN.tokens(tb)), n = [...A].filter((w) => B.has(w)).length;
    return n >= 5 && n / Math.min(A.size, B.size) >= 0.45;
  };
  const pseudo = recentRecords.map((r) => ({ title: r.titolo, desc: "", rec: r }));
  GN._build(stories.map((s) => s.lead).concat(pseudo));
  const fresh_ = [];
  for (const st of stories) {
    if (st.score < CFG.soglie.attesa || saidByPortWatch(st.title)) continue;
    if (st.section === "giu") {
      const who = TEMI.servizio(st.title);
      if (recentRecords.some((r) => r.tema === "giu" && NOW - r.t < 18 * H && TEMI.servizio(r.titolo) === who) || fresh_.some((x) => x.section === "giu" && TEMI.servizio(x.title) === who)) continue;
    }
    const ogni = (TEMI.TEMI.find((t) => t.id === st.section) || {}).unaOgniOre;
    if (ogni && (recentRecords.some((r) => r.inviato && r.tema === st.section && NOW - r.t < ogni * H) || fresh_.some((x) => x.section === st.section))) continue;
    if (st.section === "fps" && state.storie.some((r) => r.inviato && NOW - r.t < 7 * 24 * H && stessaMod(st.title, r.titolo))) continue;
    if (st.section === "hack" && ULTIMO_FW(st.title) && (recentRecords.some((r) => r.inviato && ULTIMO_FW(r.titolo) && !disjoint(versions(st.title), versions(r.titolo)) && !(versions(st.title).size && !versions(r.titolo).size)) || fresh_.some((x) => x.section === "hack" && ULTIMO_FW(x.title)))) continue;
    // (un articolo finito per sbaglio nella scheda di un altro fatto non vale come già pubblicato)
    let dup = recentRecords.find((r) => r.ids.some((id) => st.ids.indexOf(id) >= 0) && !(r.lead !== st.lead.id && altroFatto(st.title, r.titolo)));
    // nel suo gruppo c'è l'articolo già pubblicato di un'altra testata
    if (!dup) {
      const inCluster = new Map(st.cluster.items.map((i) => [i.id, i]));
      dup = recentRecords.find((r) => r.lead && r.fonte !== st.src && inCluster.has(r.lead) && !conflict(st.lead, inCluster.get(r.lead)));
    }
    if (!dup) dup = pseudo.find((p) => p.rec.fonte !== st.src && sameStory(st.lead, p));
    if (!dup) dup = recentRecords.find((r) => NOW - r.t < 48 * H && r.fonte !== st.src && sameish(st.title, r.titolo) && !conflict(st.lead, { title: r.titolo, desc: "" }));

    if (dup) {
      const r = dup.rec || dup;
      const add = st.ids.filter((id) => r.ids.indexOf(id) < 0);
      if (add.length) r.ids = r.ids.concat(add).slice(-40);
      continue;
    }
    fresh_.push(st);
  }
  fresh_.sort((a, b) => b.score - a.score);
  // la stessa notizia da due testate nello stesso giro: resta solo la più forte
  for (let i = fresh_.length - 1; i > 0; i--) {
    const st = fresh_[i];
    const twin = fresh_.slice(0, i).find((o) => o.src !== st.src && sameish(st.title, o.title) && !conflict(st.lead, o.lead));
    if (twin) { twin.ids = twin.ids.concat(st.ids).slice(0, 40); fresh_.splice(i, 1); }
  }
  if (ARGS.debug) fresh_.forEach((st) => log(`  · ${st.score.toFixed(1).padStart(5)} ${st.section.padEnd(7)} ${st.srcName.padEnd(18)} ${st.title.slice(0, 90)}`));
  for (const st of blocked) {
    if (!recentRecords.some((r) => r.ids.some((id) => st.ids.indexOf(id) >= 0))) {
      state.storie.push({ lead: st.lead.id, ids: st.ids.slice(0, 40), titolo: st.lead.title, fonte: st.src, t: NOW, inviato: false, motivo: "bloccata: " + st.why });
      log(`  ⛔ non pubblico: ${st.lead.title.slice(0, 90)} (${st.why})`);
    }
  }

  // quante ne posso mandare. Dal 22-12-2026 niente limiti al giorno, pause o appuntamenti: le notizie escono appena arrivano.
  // I freni restano pronti in impostazioni.js (massimoAlGiorno, limitePerTema, pausaMinuti, appuntamenti), spenti.
  const midnight = romeMidnight(NOW);
  const mine = state.storie.filter((r) => r.inviato && r.titolo);
  const today = mine.filter((r) => r.t >= midnight);
  const lastPost = mine.reduce((m, r) => Math.max(m, r.t), 0);
  const paused = !firstRun && NOW - lastPost < (CFG.pausaMinuti || 0) * 60000;
  const perTheme = {};
  today.forEach((r) => (perTheme[r.tema] = (perTheme[r.tema] || 0) + 1));
  const themeMax = Object.fromEntries(TEMI.TEMI.map((t) => [t.id, t.alGiorno]));
  // di notte le notizie aspettano: quelle forti escono dalle 8, con la notifica (PortWatch e i video escono come prima)
  const night = CFG.notteAspetta && quietNow() && !firstRun;
  let quota = paused || night ? 0 : firstRun ? CFG.primoGiro : Math.min(CFG.massimoPerGiro, CFG.massimoAlGiorno ? Math.max(0, CFG.massimoAlGiorno - today.length) : Infinity);
  // gli appuntamenti, se ce ne sono: a quelle ore (entro 3 ore) esce la migliore di quelle in attesa
  const hour = romeHour(NOW);
  const dayKey = new Date(midnight + 12 * H).toISOString().slice(0, 10);
  const done = new Set(state.appuntamenti || []);
  let slot = (CFG.appuntamenti || []).find((h) => hour >= h && hour < h + 3 && !done.has(`${dayKey}@${h}`));
  const forti = soloForti();
  const canGo = (st) => (!forti || forti.temi.includes(st.section)) && (!CFG.limitePerTema || (perTheme[st.section] || 0) < themeMax[st.section]) && (st.strong || !(CFG.appuntamenti || []).length || slot !== undefined);
  log(`Notizie nuove da canale: ${fresh_.length} (forti: ${fresh_.filter((x) => x.strong).length}) · già uscite oggi (da mezzanotte): ${today.length} · posso mandarne: ${quota}${firstRun ? " (primo giro)" : ""}${paused ? " (pausa tra una notizia e l'altra)" : ""}${night ? " (di notte aspettano)" : ""}${forti ? ` (fino alle ${romeHour(Date.parse(forti.fino))} solo: ${forti.temi.join(", ")})` : ""}${slot !== undefined ? ` · appuntamento delle ${slot}` : ""}`);

  const sentNow = [];
  let failed = null;
  for (const st of fresh_) {
    if (dry) log(`\n  ${st.score.toFixed(1)} ${st.strong ? "SUBITO " : "ATTESA "} ${st.section.padEnd(8)} ${st.title.slice(0, 110)} (${st.srcName}${st.outlets > 1 ? ", " + st.outlets + " testate" : ""})`);
    if (quota <= 0) { if (dry) continue; break; }
    if (!canGo(st)) continue;
    const msg = buildMessage(st);
    if (dry) {
      log("\n--- PUBBLICHEREI" + (quietNow() ? " (senza suono)" : "") + "\n" + msg.text.replace(/<[^>]+>/g, "") + "\n    " + st.link);
      quota--;
      continue;
    }
    const res = await sendPost(msg);
    if (res && res.ok) {
      perTheme[st.section] = (perTheme[st.section] || 0) + 1;
      if (!st.strong && slot !== undefined) { state.appuntamenti = (state.appuntamenti || []).concat(`${dayKey}@${slot}`); slot = undefined; }
      state.storie.push({ lead: st.lead.id, ids: st.ids.slice(0, 40), titolo: st.title, fonte: st.src, tema: st.section, t: NOW, inviato: true, msg: res.result && res.result.message_id });
      sentNow.push(st);
      quota--;
      log(`  ✓ pubblicata: ${st.title.slice(0, 100)}`);
      await sleep(1500);
    } else {
      const why = explainTelegramError(res);
      if (res && res.error_code === 400 && !/chat not found|rights|administrator/i.test(res.description || "")) {
        // messaggio rifiutato per un motivo suo (es. testo strano): la salto per sempre
        state.storie.push({ lead: st.lead.id, ids: st.ids.slice(0, 40), titolo: st.title, fonte: st.src, t: NOW, inviato: false, motivo: "rifiutata da Telegram: " + why });
        log(`  ✗ Telegram ha rifiutato: ${st.title.slice(0, 80)} (${why})`);
        continue;
      }
      failed = why;
      break;
    }
  }
  if (firstRun && !dry && !failed) {
    // al primo avvio l'arretrato non esce: lo segno come già visto
    for (const st of fresh_) {
      if (sentNow.indexOf(st) >= 0) continue;
      state.storie.push({ lead: st.lead.id, ids: st.ids.slice(0, 40), titolo: st.title, fonte: st.src, t: NOW, inviato: false, motivo: "arretrato del primo giro" });
    }
  }

  // radar GitHub: nuove versioni dei progetti della scena, senza link
  if (CFG.radarGitHub) await doRadar(radarSources, state, dry);

  if (!dry) {
    if (firstRun && !failed) state.creato = new Date(NOW).toISOString();
    saveState(state);
  }
  writeSummary(status, sources.length, fresh_, sentNow, dry, failed, yt.sent, pw);
  if (failed) {
    console.error(`\nNon riesco a pubblicare: ${failed}`);
    process.exit(1);
  }
}

/* Annunci di Christian: un file .json nella cartella annunci = un post. Esce una volta sola, al primo giro utile
   (tra «dal» e «entro», se ci sono), e resta segnato in stato.json. Il testo è HTML di Telegram. */
async function doAnnunci(state, dry) {
  const out = { sent: [], failed: null };
  const dir = path.join(__dirname, "annunci");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort() : [];
  const usciti = new Set(state.annunci || []);
  for (const f of files) {
    const id = f.slice(0, -5);
    if (usciti.has(id)) continue;
    let a;
    try { a = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); } catch (e) { log(`Annuncio ${id}: file scritto male (${e.message}), lo salto`); continue; }
    if (!a.testo || (a.dal && NOW < Date.parse(a.dal)) || (a.entro && NOW > Date.parse(a.entro))) continue;
    const msg = { text: [].concat(a.testo).join("\n"), link: a.link, bottone: a.bottone, silent: !!a.silenzioso };
    if (a.foto) msg.foto = fs.readFileSync(path.join(dir, path.basename(a.foto)));
    if (dry) { log(`\n--- PUBBLICHEREI (annuncio ${id})\n` + msg.text.replace(/<[^>]+>/g, "")); continue; }
    const res = await sendPost(msg);
    if (res && res.ok) {
      usciti.add(id);
      out.sent.push(id);
      log(`  ✓ annuncio pubblicato: ${id}`);
      await sleep(1500);
    } else if (res && res.error_code === 400 && !/chat not found|rights|administrator/i.test(res.description || "")) {
      usciti.add(id);
      log(`  ✗ Telegram ha rifiutato l'annuncio ${id} (${explainTelegramError(res)})`);
    } else {
      out.failed = explainTelegramError(res);
      break;
    }
  }
  if (usciti.size) state.annunci = Array.from(usciti).slice(-60);
  return out;
}

async function doYouTube(state, firstRun, dry) {
  const out = { sent: [], failed: null };
  let entries;
  try {
    entries = GN.parseFeed(await fetchText(CFG.youtube.feed), {});
  } catch (e) {
    log(`YouTube: feed non raggiunto (${e.message}), riprovo al prossimo giro`);
    return out;
  }
  const videos = entries
    .map((e) => ({ title: e.title, link: e.link, time: e.time, vid: (/[?&]v=([\w-]{6,})/.exec(e.link) || [])[1] }))
    .filter((v) => v.vid && !/\/shorts\//.test(v.link))
    .sort((a, b) => a.time - b.time);
  const known = new Set(state.youtube);
  for (const v of videos) {
    if (known.has(v.vid)) continue;
    if (firstRun || NOW - v.time > 48 * H) { known.add(v.vid); continue; }
    const link = "https://www.youtube.com/watch?v=" + v.vid;
    const msg = { text: `${SECTION_LABEL.youtube}\n\n<b>${esc(v.title)}</b>\n\n▶️ <a href="${esc(link)}">Guardalo su YouTube</a>`, link };
    if (dry) { log("\n--- PUBBLICHEREI (YouTube)\n" + msg.text.replace(/<[^>]+>/g, "") + "\n    " + link); continue; }
    msg.foto = await copertina(v.vid);
    // appena uscito e senza copertina: aspetto un giro (al massimo un'ora), poi esce comunque col link
    if (!msg.foto && NOW - v.time < 1 * H) { log(`  copertina non ancora pronta per ${v.title}, aspetto il prossimo giro`); continue; }
    const res = await sendPost(msg);
    if (res && res.ok) {
      known.add(v.vid);
      out.sent.push(v);
      log(`  ✓ video annunciato: ${v.title}`);
      await sleep(1500);
    } else if (res && res.error_code === 400 && !/chat not found|rights|administrator/i.test(res.description || "")) {
      known.add(v.vid);
      log(`  ✗ Telegram ha rifiutato l'annuncio di ${v.title} (${explainTelegramError(res)})`);
    } else {
      out.failed = explainTelegramError(res);
      break;
    }
  }
  state.youtube = Array.from(known).slice(-60);
  return out;
}

// ------------------------------------------------------------------ PortWatch VI (GTA 6 su PC)
/* La classifica come sul sito: per ogni build conta il modo (RT on o off) col punteggio più alto, purché abbia almeno
   25 tester e tutte le misure (need a zero). I build ritirati o sospesi non contano. */
/* La gara come la mostra il sito di PortWatch (labBuilds, modeView e modeCounts in app.js e lab-engine.js, 16-12-2026):
   solo build «testing» non tolti da GitHub (tracker.json nukedBuilds), solo ray tracing attivo, almeno 25 tester, ogni
   parte del punteggio misurata e niente «under review» (burst: troppe segnalazioni da account nuovi). */
function pwRanking(data, nuked, modes) {
  const has = (v) => v != null && v !== "" && Number.isFinite(+v);
  const PARTS = { perf: ["fps"], render: ["render"], memory: ["vramGb", "ramGb"] };
  const out = [];
  for (const [id, b] of Object.entries((data && data.builds) || {})) {
    if (!b || (b.status || "testing") !== "testing" || (nuked && nuked.has(id))) continue;
    let best = null;
    for (const mode of modes || ["on"]) {
      const m = (b.modes || {})[mode] || (b.rt === mode ? b : null);
      if (!m) continue;
      const testers = (b.rt === mode ? (m.testers != null ? m.testers : b.testers) : m.testers) || 0;
      const score = m.lab && typeof m.lab.score === "number" ? m.lab.score : m.score;
      if (typeof score !== "number" || testers < 25) continue;
      if (m.lab && m.lab.playable && Object.keys(PARTS).some((k) => !(PARTS[k].some((f) => has((m.gta || {})[f])) || (m.need || {})[k] === 0))) continue;
      if (m.burst === true) continue;
      const fps = has(m.fps) ? +m.fps : has((m.gta || {}).fps) ? +m.gta.fps : 0;
      if (!best || score > best.score) best = { mode, score, fps, testers, burst: false };
    }
    if (best) out.push(Object.assign({ id, name: b.name || id, repo: b.repo || null }, best));
  }
  out.sort((a, b) => b.score - a.score || b.testers - a.testers);
  return out;
}

/* Le release di GitHub di un progetto, dal feed Atom pubblico (github.com/<repo>/releases.atom). */
function parseReleases(xml) {
  const out = [];
  const re = /<entry\b[\s\S]*?<\/entry>/gi;
  let m;
  while ((m = re.exec(xml))) {
    const e = m[0];
    const g = (r) => { const x = r.exec(e); return x ? x[1] : ""; };
    const id = GN.decodeEntities(g(/<id>([\s\S]*?)<\/id>/i).trim());
    if (!id) continue;
    out.push({
      id,
      tag: id.split("/").pop(),
      title: GN.decodeEntities(g(/<title[^>]*>([\s\S]*?)<\/title>/i).trim()),
      time: Date.parse(g(/<updated>([\s\S]*?)<\/updated>/i).trim()) || 0,
      link: GN.decodeEntities(g(/<link[^>]*href="([^"]+)"/i)),
      html: GN.decodeEntities(g(/<content[^>]*>([\s\S]*?)<\/content>/i)),
    });
  }
  return out.sort((a, b) => b.time - a.time);
}
const PRERELEASE = /(^|[\s._/\d-])(pre|rc|beta|alpha|nightly|dev|test|draft|canary)([\s._\d-]|$)/i;
/* Titolo da mostrare e le 3 novità principali (i titoletti delle note, o i primi punti se mancano). */
function releaseInfo(rel) {
  const clean = (x) => GN.decodeEntities(String(x).replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
  const ver = rel.tag.replace(/^v/i, "");
  const skip = /download|credit|checksum|sha-?256|install|changelog|thanks|upgrad|known issues?/i;
  const generic = /^(bug ?fix(es)?|fix(es)?|changes|improvements|what'?s new|new|features|notes?|other|misc(ellaneous)?|highlights|summary|details)$/i;
  const heads = [...rel.html.matchAll(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi)].map((x) => clean(x[1])).filter(Boolean);
  let title = clean(rel.title) || rel.tag;
  if (!/\s[-\u2013\u2014:]\s/.test(title)) {
    const h = heads.find((x) => x.includes(ver) && /\s[-\u2013\u2014:]\s/.test(x));
    if (h) title = h;
  }
  let hl = heads.filter((x) => !x.includes(ver) && !skip.test(x) && !generic.test(x));
  if (hl.length < 2) hl = hl.concat([...rel.html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((x) => clean(x[1])).filter(Boolean));
  return { title, highlights: hl.slice(0, 3).map((x) => shorten(x, 110)) };
}

async function doPortWatch(state, dry) {
  const P = CFG.portwatch;
  const out = { sent: [], failed: null, top: null, events: [], updated: null, versions: [] };
  const first = !state.portwatch;
  const pw = state.portwatch || { leader: null, pending: null, record: 0, fpsRecord: 0, lastLeaderPost: 0, news: [], sent: [] };
  pw.rel = pw.rel || {};
  const site = P.sito;
  const footer = `\n\n🔗 <a href="${esc(site)}">PortWatch VI</a>`;
  const ref = "ℹ️ PC di riferimento di PortWatch: RTX 4070 + Ryzen 7 7700X, 1440p portato a 4K, senza frame generation.";
  const posts = [];

  // 1. la classifica
  let ranking = null;
  try {
    const data = JSON.parse(await fetchText(P.dati + (P.dati.includes("?") ? "&" : "?") + "t=" + NOW));
    let nuked = new Set();
    try {
      const tr = JSON.parse(await fetchText(P.tracker + (P.tracker.includes("?") ? "&" : "?") + "t=" + NOW));
      nuked = new Set((tr.nukedBuilds || []).map((n) => n.lab).filter(Boolean));
    } catch (e) {
      log(`PortWatch: tracker.json non raggiunto (${e.message}), uso solo la classifica`);
    }
    ranking = pwRanking(data, nuked, P.modi);
    out.updated = data.updated || null;
  } catch (e) {
    log(`PortWatch: classifica non raggiunta (${e.message}), riprovo al prossimo giro`);
  }
  /* Niente annunci su dati di passaggio: un cambio in testa o un record esce solo se resta vero per almeno
     confermaMinuti (e confermaGiri giri di fila), e mai se il build è in «burst» su PortWatch, cioè con tante
     segnalazioni arrivate di colpo (la notte del 15-12 Project-Kovak è salito al 95,6% ed è sparito dopo 40 minuti). */
  pw.watch = pw.watch || {};
  const holding = new Set();
  const needRuns = P.confermaGiri || 3;
  const needMs = (P.confermaMinuti || 60) * 60000;
  const confirmed = (key, ok) => {
    if (!ok) return false;
    holding.add(key);
    const w = pw.watch[key] || (pw.watch[key] = { first: NOW, count: 0 });
    w.count++;
    // con soloForti attivo continuo a contare ma non pubblico: se resta vero, esce appena finisce
    return !soloForti() && w.count >= needRuns && NOW - w.first >= needMs;
  };
  const ev = [];
  if (ranking && ranking.length) {
    out.top = ranking.slice(0, 5);
    const top = ranking[0];
    const clean = ranking.filter((r) => !r.burst);
    const best = clean[0] || null;
    const fastest = clean.reduce((a, b) => (!a || (b.fps || 0) > (a.fps || 0) ? b : a), null);
    const reached = (list, v) => (list || []).filter((t) => v >= t);
    if (first || !pw.leader || !pw.done || pw.v !== 2) {
      // al primo giro (o dopo un cambio di regole: dal 16-12 la gara conta solo il ray tracing attivo) mi segno
      // com'è la classifica e basta, senza pubblicare
      if (first || !pw.leader || pw.v !== 2) pw.leader = { id: top.id, name: top.name, score: top.score };
      pw.v = 2;
      pw.done = { score: reached(P.sogliePunteggio, best ? best.score : 0), fps: reached(P.soglieFps, fastest ? fastest.fps || 0 : 0) };
      pw.pending = null;
      pw.watch = {};
    } else {
      // cambio in testa: il nuovo primo deve staccare il vecchio di un minimo, non essere in burst e restare primo per un po'
      if (top.id !== pw.leader.id) {
        const old = ranking.find((r) => r.id === pw.leader.id);
        const gap = old ? top.score - old.score : Infinity;
        const key = `leader:${top.id}`;
        if (confirmed(key, !top.burst && gap >= (P.distaccoMinimo || 0))) {
          if (NOW - (pw.lastLeaderPost || 0) >= (P.pausaCambioTestaOre || 0) * H) {
            ev.push({ kind: "leader", r: top, old, oldName: pw.leader.name });
            pw.lastLeaderPost = NOW;
          }
          pw.leader = { id: top.id, name: top.name, score: top.score };
          delete pw.watch[key];
          holding.delete(key);
        }
      } else {
        pw.leader.score = top.score;
      }
      // record di punteggio e di fps: esce solo la soglia più alta, una volta sola, e solo se resta vera
      const scoreHit = best ? (P.sogliePunteggio || []).filter((t) => best.score >= t && !pw.done.score.includes(t)).pop() : undefined;
      if (scoreHit !== undefined && confirmed(`score:${scoreHit}`, true)) {
        ev.push({ kind: "score", r: best, t: scoreHit });
        pw.done.score = Array.from(new Set(pw.done.score.concat(reached(P.sogliePunteggio, scoreHit))));
        delete pw.watch[`score:${scoreHit}`];
        holding.delete(`score:${scoreHit}`);
      }
      const fpsHit = fastest ? (P.soglieFps || []).filter((t) => (fastest.fps || 0) >= t && !pw.done.fps.includes(t)).pop() : undefined;
      if (fpsHit !== undefined && confirmed(`fps:${fpsHit}`, true)) {
        ev.push({ kind: "fps", r: fastest, t: fpsHit });
        pw.done.fps = Array.from(new Set(pw.done.fps.concat(reached(P.soglieFps, fpsHit))));
        delete pw.watch[`fps:${fpsHit}`];
        holding.delete(`fps:${fpsHit}`);
      }
    }
    pw.record = Math.max(...(pw.done.score.length ? pw.done.score : [0]), 0);
    pw.fpsRecord = Math.max(...(pw.done.fps.length ? pw.done.fps : [0]), 0);
  }
  // un solo post per build, anche se nello stesso giro è primo, fa il record e supera una soglia di fps
  for (const id of Array.from(new Set(ev.map((e) => e.r.id)))) {
    const g = ev.filter((e) => e.r.id === id);
    const r = g[0].r;
    const L = g.find((e) => e.kind === "leader"), S = g.find((e) => e.kind === "score"), F = g.find((e) => e.kind === "fps");
    const head = [L && "CAMBIO IN TESTA", S && (L || F ? `RECORD DEL ${S.t}%` : "NUOVO RECORD"), F && `${F.t} FPS`].filter(Boolean).join(" · ");
    const lines = [];
    if (L) {
      const vs = L.old ? `davanti a ${esc(L.old.name)} (${pct(L.old.score)})` : `perché ${esc(L.oldName)}, che era primo, non è più in classifica`;
      lines.push(`<b>${esc(r.name)}</b> è il nuovo primo nella classifica di PortWatch con il <b>${pct(r.score)}</b> (RT ${r.mode}), ${vs}.`);
      if (S) lines.push(`È la prima volta che un port supera il ${S.t}%.`);
    } else if (S) {
      lines.push(`Per la prima volta un port supera il ${S.t}% su PortWatch: <b>${esc(r.name)}</b> arriva al <b>${pct(r.score)}</b> (RT ${r.mode}), con ${num(r.fps)} fps di media.`);
    }
    if (F) lines.push(L || S ? `È anche il primo port a superare i ${F.t} fps di media: <b>${num(r.fps)} fps</b>.` : `<b>${esc(r.name)}</b> è il primo port a superare i ${F.t} fps di media nei test di PortWatch: <b>${num(r.fps)} fps</b> (RT ${r.mode}).`);
    if (L && !F) lines.push(`🎮 ${num(r.fps)} fps di media · 👥 ${r.testers} tester`);
    if (S) lines.push("ℹ️ Su PortWatch il 100% vuol dire grafica da console a 30 fps su un PC di fascia media.");
    if (F) lines.push(ref);
    posts.push({
      label: `${g.map((e) => (e.kind === "leader" ? "cambio in testa" : e.kind === "score" ? `record ${e.t}%` : `${e.t} fps`)).join(" + ")}: ${r.name}`,
      link: site,
      text: `${L ? "🏁" : S ? "🚀" : "⚡"} <b>GTA 6 SU PC · ${head}</b>\n\n${lines.join("\n")}${footer}`,
    });
  }
  // quello che non è più vero da questo giro riparte da zero (se la classifica non è arrivata, aspetto)
  if (ranking && ranking.length) for (const k of Object.keys(pw.watch)) if (!holding.has(k)) delete pw.watch[k];
  out.watch = Object.entries(pw.watch).map(([k, w]) => `${k} (${Math.round((NOW - w.first) / 60000)} min, ${w.count} giri)`);

  // 2. le nuove versioni dei primi in classifica (release di GitHub)
  const V = P.versioni || {};
  if (V.attivo && ranking && ranking.length) {
    const ordinal = ["primo", "secondo", "terzo", "quarto", "quinto"];
    const tops = ranking.slice(0, V.primi || 3);
    for (let i = 0; i < tops.length; i++) {
      const r = tops[i];
      if (r.burst && !(pw.leader && pw.leader.id === r.id)) continue;
      if (!r.repo || !/^[\w.-]+\/[\w.-]+$/.test(r.repo)) continue;
      let rels;
      try {
        rels = parseReleases(await fetchText(`https://github.com/${r.repo}/releases.atom`));
      } catch (e) {
        log(`PortWatch: release di ${r.repo} non raggiunte (${e.message})`);
        continue;
      }
      const known = pw.rel[r.repo];
      const seen = new Set(known ? known.ids : []);
      const fresh = rels.filter((x) => !seen.has(x.id));
      // soloSalti: la 0.8.0 sì, la 0.8.1 no
      const patch = (x) => V.soloSalti && /\d+\.\d+\.0*[1-9]\d*/.test(x.tag);
      const stable = fresh.filter((x) => !PRERELEASE.test(x.tag) && !PRERELEASE.test(x.title) && !patch(x));
      // la prima volta che vedo un progetto pubblico solo l'ultima versione e solo se è appena uscita
      const maxAge = (known ? 48 : V.etaOre || 4) * H;
      const rel = stable.find((x) => NOW - x.time <= maxAge);
      if (rels[0]) out.versions.push(`${r.name} ${rels[0].tag}${rel ? " (nuova)" : ""}`);
      pw.rel[r.repo] = { ids: rels.map((x) => x.id).concat(known ? known.ids : []).filter((x, j, a) => a.indexOf(x) === j).slice(0, 15), seen: known && NOW - (known.seen || 0) < 12 * H ? known.seen : NOW };
      if (!rel) continue;
      const info = releaseInfo(rel);
      const fps = r.fps ? `, ${num(r.fps)} fps di media` : "";
      const news = info.highlights.length ? `\n\nNovità:\n${info.highlights.map((x) => "• " + esc(x)).join("\n")}` : "";
      const relId = rel.id, repo = r.repo;
      posts.push({
        // se oggi non può uscire (limite del giorno o Telegram giù) la riprovo al prossimo giro, entro 48 ore
        undo: () => { if (pw.rel[repo]) pw.rel[repo].ids = pw.rel[repo].ids.filter((x) => x !== relId); },
        label: `versione: ${r.name} ${rel.tag}`,
        detto: { nome: r.name.toLowerCase().split(/[\s-]/)[0], ver: rel.tag.replace(/^v/i, "").replace(/(\.0)+$/, "") },
        link: site,
        text: `🆕 <b>GTA 6 SU PC · NUOVA VERSIONE</b>\n\n<b>${esc(info.title)}</b>\n\nÈ uscita la nuova versione di <b>${esc(r.name)}</b>, ${ordinal[i] || i + 1 + "°"} nella classifica di PortWatch (${pct(r.score)}, RT ${r.mode}${fps}).${news}${footer}`,
      });
    }
    for (const k of Object.keys(pw.rel)) if (NOW - (pw.rel[k].seen || 0) > 7 * 24 * H) delete pw.rel[k];
  }

  // 3. gli articoli di PortWatch
  try {
    const items = GN.parseFeed(await fetchText(P.feed), {}).sort((a, b) => a.time - b.time);
    const skip = P.escludiNotizie ? new RegExp(P.escludiNotizie, "i") : null;
    const seen = new Set(pw.news || []);
    for (const it of items) {
      const key = it.link || it.title;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      if (first || NOW - it.time > 48 * H || (skip && skip.test(it.title))) continue;
      const desc = it.desc ? `\n\n${esc(shorten(it.desc, 300))}` : "";
      posts.push({
        undo: () => { pw.news = (pw.news || []).filter((x) => x !== key); },
        label: `articolo: ${it.title}`,
        link: it.link || site,
        text: `📰 <b>GTA 6 SU PC · PORTWATCH</b>\n\n<b>${esc(it.title)}</b>${desc}\n\n🔗 <a href="${esc(it.link || site)}">PortWatch VI</a>`,
      });
    }
    pw.news = Array.from(seen).slice(-80);
  } catch (e) {
    log(`PortWatch: notizie non raggiunte (${e.message}), riprovo al prossimo giro`);
  }

  // 4. pubblico, con un limite al giorno
  pw.sent = (pw.sent || []).filter((t) => NOW - t < 48 * H);
  let quota = soloForti() ? 0 : Math.max(0, (P.massimoAlGiorno || 4) - pw.sent.filter((t) => t >= romeMidnight(NOW)).length);
  if (dry && out.top) log("\nPortWatch, classifica che calcolo: " + out.top.map((r, i) => `${i + 1}. ${r.name} ${pct(r.score)} RT ${r.mode} (${r.testers} tester, ${num(r.fps)} fps)`).join(" | "));
  const done_ = new Set();
  for (const msg of posts) {
    if (quota <= 0) { log(`PortWatch: ${soloForti() ? "per ora solo le notizie forti" : "limite del giorno raggiunto"}, rimando: ${msg.label}`); continue; }
    if (dry) {
      log("\n--- PUBBLICHEREI (PortWatch)\n" + msg.text.replace(/<[^>]+>/g, ""));
      out.events.push(msg.label);
      quota--;
      continue;
    }
    const res = await sendPost(msg);
    if (res && res.ok) {
      out.sent.push(msg.label);
      out.events.push(msg.label);
      pw.sent.push(NOW);
      if (msg.detto) pw.detti = (pw.detti || []).filter((d) => NOW - d.t < 72 * H).concat(Object.assign({ t: NOW }, msg.detto));
      quota--;
      done_.add(msg);
      log(`  ✓ PortWatch: ${msg.label}`);
      await sleep(1500);
    } else if (res && res.error_code === 400 && !/chat not found|rights|administrator/i.test(res.description || "")) {
      log(`  ✗ Telegram ha rifiutato il post PortWatch (${explainTelegramError(res)})`);
      done_.add(msg); // un post rifiutato non lo riprovo
    } else {
      out.failed = explainTelegramError(res);
      break;
    }
  }
  // quello che non è uscito (limite del giorno, Telegram giù) torna in coda per il prossimo giro
  if (!dry) for (const msg of posts) if (!done_.has(msg) && msg.undo) msg.undo();
  if (!dry) state.portwatch = pw;
  return out;
}

/* Radar GitHub: quando un progetto della scena (etaHEN, GoldHEN, Atmosphère...) esce con una versione stabile nuova,
   un post con nome, versione e novità prese dalle note. Niente link: il canale non porta ai download. */
const RADAR_NO = /https?:\/\/|www\.|\.(zip|7z|rar|bin|elf|pkg|nro|nsp|xci|lua|js)\b|download|mirror|discord|donat|ko-?fi|patreon|paypal/i;
function radarFirmware(rel) {
  const text = GN.decodeEntities(rel.html.replace(/<\/(li|p|h\d|div)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "));
  const rows = text.split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  const row = rows.find((x) => /firmware|\b(o?fw|hos|sysver)\b|system (software|version)/i.test(x) && /\d+\.\d+/.test(x) && !RADAR_NO.test(x));
  return row ? shorten(row, 110) : null;
}
function radarPost(src, rel) {
  const info = releaseInfo(rel);
  const short = src.name.replace(/\s*\(.*\)\s*$/, "");
  let title = info.title;
  if (title.toLowerCase().indexOf(short.toLowerCase()) < 0 && title.length < 25) title = `${short} ${title}`;
  let hl = info.highlights.filter((x) => !RADAR_NO.test(x));
  const fw = radarFirmware(rel);
  if (fw && !hl.some((x) => x.slice(0, 40) === fw.slice(0, 40))) hl = [fw].concat(hl);
  hl = hl.slice(0, 3);
  const news = hl.length ? `\n\nNovità:\n${hl.map((x) => "• " + esc(x)).join("\n")}` : "";
  return { text: `${SECTION_LABEL.radar} · <b>${esc(src.name)}</b>\n\n<b>${esc(title)}</b>${news}`, link: null, label: `${short} ${rel.tag}` };
}
async function doRadar(list, state, dry) {
  const R = CFG.radar || {};
  // vecchio formato (un id per progetto, dal radar spento): riparto da zero, senza pubblicare l'arretrato
  const rs = state.radar && state.radar.progetti ? state.radar : { progetti: {}, inviati: [] };
  state.radar = rs;
  rs.inviati = (rs.inviati || []).filter((t) => NOW - t < 48 * H);
  let quota = Math.max(0, (R.massimoAlGiorno || 4) - rs.inviati.filter((t) => t >= romeMidnight(NOW)).length);
  const lines = [];
  const posts = [];
  for (const s of list) {
    let rels;
    try {
      rels = parseReleases(await fetchText(s.url));
    } catch (e) {
      lines.push(`${s.name}: non raggiunto (${e.message})`);
      continue;
    }
    const known = rs.progetti[s.id];
    const seen = new Set(known ? known.ids : []);
    const stable = rels.filter((x) => !seen.has(x.id) && !PRERELEASE.test(x.tag) && !PRERELEASE.test(x.title));
    // un progetto appena aggiunto: esce solo una versione uscita da poco; uno già seguito: ogni versione nuova, entro 48 ore
    const maxAge = (known ? R.finestraOre || 48 : R.etaOre || 6) * H;
    const rel = stable.find((x) => NOW - x.time <= maxAge);
    const last = rels[0];
    lines.push(`${s.name}: ${last ? `${last.tag}, ${((NOW - last.time) / H / 24).toFixed(1)} giorni fa` : "nessuna versione"}${rel ? ` → NUOVA ${rel.tag}` : ""}`);
    rs.progetti[s.id] = { ids: rels.map((x) => x.id).concat(known ? known.ids : []).filter((x, k, a) => a.indexOf(x) === k).slice(0, 15), visto: NOW };
    if (!rel) continue;
    // la stessa versione già uscita come notizia di una testata: non la ripeto
    const short = s.name.replace(/\s*\(.*\)\s*$/, "").toLowerCase();
    const ver = rel.tag.replace(/^v/i, "").toLowerCase();
    if (state.storie.some((r) => r.inviato && NOW - r.t < 48 * H && String(r.titolo).toLowerCase().includes(short) && String(r.titolo).toLowerCase().includes(ver))) {
      lines.push(`  (${s.name} ${rel.tag} già uscita come notizia)`);
      continue;
    }
    const id = s.id, relId = rel.id;
    posts.push(Object.assign(radarPost(s, rel), { undo: () => { rs.progetti[id].ids = rs.progetti[id].ids.filter((x) => x !== relId); } }));
  }
  for (const k of Object.keys(rs.progetti)) if (!list.some((s) => s.id === k)) delete rs.progetti[k];
  log("\nRadar GitHub:\n  " + lines.join("\n  "));
  for (const msg of posts) {
    if (dry) { log("\n--- PUBBLICHEREI (radar)\n" + msg.text.replace(/<[^>]+>/g, "")); continue; }
    if (quota <= 0) { log(`  radar: limite del giorno raggiunto, rimando ${msg.label}`); msg.undo(); continue; }
    const res = await sendPost(msg);
    if (res && res.ok) {
      quota--;
      rs.inviati.push(NOW);
      log(`  ✓ radar: ${msg.label}`);
    } else {
      log(`  ✗ radar ${msg.label}: ${explainTelegramError(res || {})}`);
      // un post che Telegram rifiuta (400) non lo riprovo all'infinito; se Telegram è giù sì
      if (!res || res.error_code !== 400) msg.undo();
    }
    await sleep(1500);
  }
}

function writeSummary(status, total, fresh_, sent, dry, failed, ytSent, pw) {
  const f = process.env.GITHUB_STEP_SUMMARY;
  if (!f) return;
  const lines = [];
  lines.push(`## Giro del bot · ${new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "short" }).format(new Date(NOW))}${dry ? " · PROVA (non pubblica)" : ""}`);
  lines.push("");
  lines.push(`- Fonti lette: **${status.filter((s) => s.ok).length}/${total}** · articoli letti: **${status.reduce((a, s) => a + (s.n || 0), 0)}**`);
  const empty = status.filter((s) => s.ok && !s.n);
  if (empty.length) lines.push(`- ⚠️ Fonti vuote (0 articoli): ${empty.map((s) => s.name).join(", ")}`);
  lines.push(`- Per fonte: ${status.filter((s) => s.ok).map((s) => `${s.name} ${s.n}`).join(" · ")}`);
  const bad = status.filter((s) => !s.ok);
  if (bad.length) lines.push(`- Non raggiunte: ${bad.map((s) => `${s.name} (${s.err})`).join(", ")}`);
  if (ytSent && ytSent.length) lines.push(`- 🎬 Video annunciati: ${ytSent.map((v) => v.title).join(" · ")}`);
  if (pw && pw.top) {
    lines.push(`- 🏁 PortWatch (dati del ${pw.updated || "?"}): ${pw.top.map((r, i) => `${i + 1}. ${r.name} ${pct(r.score)} (RT ${r.mode})${r.burst ? " ⚠️ burst" : ""}`).join(" · ")}`);
    if (pw.watch && pw.watch.length) lines.push(`- ⏳ PortWatch, da confermare: ${pw.watch.join(" · ")}`);
  }
  if (pw && pw.versions && pw.versions.length) lines.push(`- 🆕 Versioni dei primi in classifica: ${pw.versions.join(" · ")}`);
  if (pw && pw.events && pw.events.length) lines.push(`- PortWatch, ${dry ? "pubblicherebbe" : "pubblicati"}: ${pw.events.join(" · ")}`);
  lines.push(`- Notizie nuove nei temi del canale: **${fresh_.length}**, di cui forti: **${fresh_.filter((x) => x.strong).length}**`);
  if (!dry) lines.push(`- Pubblicate adesso: **${sent.length}**`);
  if (!dry && GROUP && (groupLog.ok || groupLog.errori.length)) lines.push(`- 📣 Inoltrati nel gruppo (topic News): **${groupLog.ok}**`);
  if (groupLog.errori.length) lines.push(`- ⚠️ **Inoltro nel gruppo non riuscito:** ${groupLog.errori.join(" · ")}`);
  if (failed) lines.push(`- ⚠️ **Errore Telegram:** ${failed}`);
  const show = dry ? fresh_.slice(0, 10) : sent;
  if (show.length) {
    lines.push("");
    lines.push(dry ? "### Cosa pubblicherebbe" : "### Pubblicate");
    show.forEach((s) => lines.push(`- ${SECTION_LABEL[s.section] || ""} · [${s.title.replace(/[[\]]/g, "")}](${s.link}) · ${s.srcName}`));
  }
  fs.appendFileSync(f, lines.join("\n") + "\n");
}

/* Controlla i permessi del bot nel canale e nel gruppo, senza pubblicare niente. */
async function check() {
  if (!TOKEN) { console.error("Manca TELEGRAM_TOKEN."); process.exit(1); }
  const me = await telegram("getMe", {});
  if (!me || !me.ok) { console.error("Il token non funziona: " + explainTelegramError(me)); process.exit(1); }
  const bot = me.result;
  const lines = [`Bot: @${bot.username}`];
  let bad = false;
  const ch = await telegram("getChatMember", { chat_id: CHAT, user_id: bot.id });
  if (ch && ch.ok && ch.result.status === "administrator" && ch.result.can_post_messages !== false) lines.push(`✓ Canale ${CHAT}: admin, può pubblicare`);
  else { bad = true; lines.push(`✗ Canale ${CHAT}: ${ch && ch.ok ? "il bot è " + ch.result.status + " senza Post Messages" : explainTelegramError(ch)}`); }
  if (GROUP) {
    const g = await telegram("getChatMember", { chat_id: GROUP.chat, user_id: bot.id });
    if (g && g.ok && g.result.status === "administrator" && g.result.can_manage_topics) lines.push(`✓ Gruppo ${GROUP.chat}: admin con Manage Topics, può scrivere nel topic ${GROUP.topic}`);
    else if (g && g.ok) { bad = true; lines.push(`✗ Gruppo ${GROUP.chat}: il bot è ${g.result.status}${g.result.status === "administrator" ? " ma senza Manage Topics" : ""}`); }
    else { bad = true; lines.push(`✗ Gruppo ${GROUP.chat}: ${explainGroupError(g)}`); }
  } else lines.push("Inoltro nel gruppo spento (impostazioni.js → gruppo.attivo)");
  lines.forEach((l) => log(l));
  const f = process.env.GITHUB_STEP_SUMMARY;
  if (f) fs.appendFileSync(f, "## Controllo permessi\n\n" + lines.map((l) => "- " + l).join("\n") + "\n");
  if (bad) process.exit(1);
}

async function hello() {
  if (!TOKEN) { console.error("Manca TELEGRAM_TOKEN."); process.exit(1); }
  const res = await telegram("sendMessage", {
    chat_id: CHAT,
    text: "✅ Il bot di Guach News è collegato. Da adesso qui arrivano le notizie di hack, scena, mod e port.",
    disable_notification: true,
  });
  if (res && res.ok) { log("Messaggio di prova mandato nel canale " + CHAT); return; }
  console.error("Non riesco a scrivere nel canale: " + explainTelegramError(res));
  process.exit(1);
}

main().catch((e) => {
  console.error("Errore:", e && e.stack ? e.stack : e);
  process.exit(1);
});
