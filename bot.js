#!/usr/bin/env node
/* Bot Guach News per il canale Telegram di Guach a Mole.
   Legge le stesse fonti di Guach News (sources.js) con lo stesso motore (engine.js), tiene solo le notizie
   di hack, scena, mod e port e le pubblica nel canale con titolo originale e link.

   Uso:
     node bot.js                 giro normale: legge le fonti, pubblica, salva stato.json
     node bot.js --prova         mostra cosa pubblicherebbe, senza pubblicare e senza salvare niente
     node bot.js --ciao          manda nel canale un messaggio di prova, per vedere se il bot è collegato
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

const H = 3600000;
const ARGS = parseArgs(process.argv.slice(2));
const NOW = ARGS.adesso ? Date.parse(ARGS.adesso) : Date.now();
const STATE_FILE = ARGS.stato || path.join(__dirname, "stato.json");
const TOKEN = process.env.TELEGRAM_TOKEN || "";
const CHAT = process.env.TELEGRAM_CANALE || CFG.canale;
const SECTION_LABEL = { hack: "🔓 HACK & SCENA", modport: "🧩 MOD & PORT", radar: "🛰 NUOVA VERSIONE", youtube: "🎬 NUOVO VIDEO" };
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
  if (BLOCK_WORDS.test(it.title + " " + (it.src === "piratnation" ? raw : ""))) return "parla di un download diretto";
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
/* versioni o console diverse ("PS4 13.00" e "PS5 14.40") = notizie diverse, anche se le parole si somigliano */
function conflict(a, b) {
  return disjoint(versions(a.title), versions(b.title)) || disjoint(platforms(a.title), platforms(b.title));
}
function sameStory(a, b) {
  return GN._pair(a, b) > 0 && !conflict(a, b);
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
function quietNow() {
  const h = romeHour(NOW), q = CFG.notteSilenziosa;
  if (!q) return false;
  return q.da > q.a ? h >= q.da || h < q.a : h >= q.da && h < q.a;
}
function buildMessage(story) {
  const it = story.lead;
  const label = SECTION_LABEL[story.section] || "📰 NOTIZIA";
  let text = `${label}\n\n<b>${esc(story.title)}</b>\n\n🔗 <a href="${esc(story.link)}">${esc(story.srcName)}</a>`;
  if (story.outlets >= 3) text += `\n🔥 Ne parlano ${story.outlets} testate`;
  return { text, link: story.link, id: it.id };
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
async function sendPost(msg) {
  if (ARGS.uscita) {
    const f = ARGS.uscita;
    const list = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
    list.push({ text: msg.text, link: msg.link, silenzioso: quietNow() });
    fs.writeFileSync(f, JSON.stringify(list, null, 1));
    return { ok: true, result: { message_id: list.length } };
  }
  return telegram("sendMessage", {
    chat_id: CHAT,
    text: msg.text,
    parse_mode: "HTML",
    disable_notification: quietNow(),
    link_preview_options: { url: msg.link, prefer_large_media: true },
  });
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
  if (!dry && !ARGS.uscita && !TOKEN) {
    console.error("Manca TELEGRAM_TOKEN: aggiungilo nei Secrets del repository (vedi LEGGIMI).");
    process.exit(1);
  }
  const S = loadSources();
  const state = loadState();
  const firstRun = !state.creato;

  // i video nuovi del canale YouTube vengono prima di tutto
  const yt = CFG.youtube && CFG.youtube.attivo ? await doYouTube(state, firstRun, dry) : { sent: [], failed: null };
  if (yt.failed) {
    if (!dry) saveState(state);
    console.error(`\nNon riesco a pubblicare: ${yt.failed}`);
    process.exit(1);
  }
  const rules = GN.compileRules(S.CATEGORY_RULES);
  const filters = GN.compileFilters(S.DEFAULT_FILTERS);
  const lowRe = new RegExp(S.LOW_VALUE, "i");
  const interestRules = GN.compileInterest(S.INTEREST_RULES);
  const wanted = new Set(CFG.sezioni);
  const excludeTitles = new RegExp(CFG.escludiTitoli, "i");
  const attacks = CFG.escludiAttacchi ? new RegExp(CFG.escludiAttacchi, "i") : null;
  const scene = CFG.salvaScena ? new RegExp(CFG.salvaScena, "i") : null;
  const exclude = { test: (t) => excludeTitles.test(t) || (!!attacks && attacks.test(t) && !(scene && scene.test(t))) };

  const sources = S.DEFAULT_SOURCES.filter((s) => CFG.fontiEscluse.indexOf(s.id) < 0 && (s.role !== "radar" || CFG.radarGitHub));
  const status = [];
  const items = [];
  const radar = [];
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
          if (s.id === "piratnation") { it.feedTitle = it.title; it.title = tweetTitle(it); }
          (s.role === "radar" ? radar : items).push(it);
          n++;
        }
        status.push({ id: s.id, name: s.name, ok: true, n });
      } catch (e) {
        status.push({ id: s.id, name: s.name, ok: false, err: String(e.message || e).slice(0, 80) });
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  const okSources = status.filter((s) => s.ok).length;
  log(`Fonti lette: ${okSources}/${sources.length}`);
  status.filter((s) => !s.ok).forEach((s) => log(`  ✗ ${s.name}: ${s.err}`));
  if (!okSources) {
    console.error("Nessuna fonte raggiungibile: niente da fare in questo giro.");
    process.exit(1);
  }

  // stessa logica di Guach News: sezioni, filtri, interesse, fonti che contano solo per la diffusione
  const byId = {};
  S.DEFAULT_SOURCES.forEach((s) => (byId[s.id] = s));
  const news = [];
  for (const it of items) {
    const s = byId[it.src];
    GN.classify(it, s, rules, filters, lowRe);
    if (it.hidden) continue;
    it.int = GN.interest(it.title, interestRules, null);
    if (s.minInterest && it.role === "main" && it.int.score < s.minInterest) it.role = "spy";
    // ricordo quando ho visto la prima volta solo gli articoli che possono finire nel canale (lo stato resta piccolo)
    if (it.role === "main" && it.tags.some((t) => wanted.has(t)) && !state.visti[it.id]) state.visti[it.id] = it.firstSeen;
    news.push(it);
  }
  const recent = news.filter((it) => NOW - it.time < 72 * H);
  const clusters = GN.cluster(recent);

  // le notizie da canale: testate principali, sezioni scelte, fresche
  const fresh = (it) => NOW - it.time < CFG.etaMassimaOre * H || (it.firstSeen >= NOW - 2 * H && NOW - it.time < 36 * H);
  const stories = [];
  const blocked = [];
  for (const c of clusters) {
    const elig = c.items
      .filter((it) => it.role === "main" && it.tags.some((t) => wanted.has(t)) && !it.low && !exclude.test(it.title) && fresh(it))
      .sort((a, b) => b.int.score - a.int.score || a.time - b.time);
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
      st.section = CFG.sezioni.find((t) => pick.tags.indexOf(t) >= 0) || CFG.sezioni.find((t) => c.tags.indexOf(t) >= 0);
      st.title = pick.title;
      st.link = niceLink(pick.link);
      st.srcName = pick.src === "piratnation" ? "Pirat_Nation su X" : pick.srcName;
      st.outlets = local.length === 1 ? c.outlets.length : 1 + st.alts.length;
      st.score = local.length === 1 ? GN.bombScore(c, NOW) : pick.int.score + 2.2 - (NOW - pick.time) / H / 8;
      stories.push(st);
    }
  }

  // niente doppioni con quello che è già uscito (ultimi 3 giorni)
  const recentRecords = state.storie.filter((r) => NOW - r.t < 72 * H);
  const pseudo = recentRecords.map((r) => ({ title: r.titolo, desc: "", rec: r }));
  GN._build(stories.map((s) => s.lead).concat(pseudo));
  const fresh_ = [];
  for (const st of stories) {
    let dup = recentRecords.find((r) => r.ids.some((id) => st.ids.indexOf(id) >= 0));
    // nel suo gruppo c'è l'articolo già pubblicato di un'altra testata
    if (!dup) {
      const inCluster = new Map(st.cluster.items.map((i) => [i.id, i]));
      dup = recentRecords.find((r) => r.lead && r.fonte !== st.src && inCluster.has(r.lead) && !conflict(st.lead, inCluster.get(r.lead)));
    }
    if (!dup) dup = pseudo.find((p) => p.rec.fonte !== st.src && sameStory(st.lead, p));
    if (dup) {
      const r = dup.rec || dup;
      const add = st.ids.filter((id) => r.ids.indexOf(id) < 0);
      if (add.length) r.ids = r.ids.concat(add).slice(-40);
      continue;
    }
    fresh_.push(st);
  }
  fresh_.sort((a, b) => b.score - a.score);
  if (ARGS.debug) fresh_.forEach((st) => log(`  · ${st.score.toFixed(1).padStart(5)} ${st.section.padEnd(7)} ${st.srcName.padEnd(18)} ${st.title.slice(0, 90)}`));
  for (const st of blocked) {
    if (!recentRecords.some((r) => r.ids.some((id) => st.ids.indexOf(id) >= 0))) {
      state.storie.push({ lead: st.lead.id, ids: st.ids.slice(0, 40), titolo: st.lead.title, fonte: st.src, t: NOW, inviato: false, motivo: "bloccata: " + st.why });
      log(`  ⛔ non pubblico: ${st.lead.title.slice(0, 90)} (${st.why})`);
    }
  }

  // quante ne posso mandare
  const sent24 = state.storie.filter((r) => r.inviato && NOW - r.t < 24 * H).length;
  let quota = firstRun ? CFG.primoGiro : Math.min(CFG.massimoPerGiro, Math.max(0, CFG.massimoAlGiorno - sent24));
  log(`Notizie nuove da canale: ${fresh_.length} · già uscite nelle ultime 24 ore: ${sent24} · posso mandarne: ${quota}${firstRun ? " (primo giro)" : ""}`);

  const sentNow = [];
  let failed = null;
  for (const st of fresh_) {
    if (quota <= 0) break;
    const msg = buildMessage(st);
    if (dry) {
      log("\n--- PUBBLICHEREI" + (quietNow() ? " (senza suono)" : "") + "\n" + msg.text.replace(/<[^>]+>/g, "") + "\n    " + st.link);
      quota--;
      continue;
    }
    const res = await sendPost(msg);
    if (res && res.ok) {
      state.storie.push({ lead: st.lead.id, ids: st.ids.slice(0, 40), titolo: st.title, fonte: st.src, t: NOW, inviato: true, msg: res.result && res.result.message_id });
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

  // radar GitHub (spento di serie)
  if (CFG.radarGitHub) await doRadar(radar, state, firstRun, dry);

  if (!dry) {
    if (firstRun && !failed) state.creato = new Date(NOW).toISOString();
    saveState(state);
  }
  writeSummary(status, sources.length, fresh_, sentNow, dry, failed, yt.sent);
  if (failed) {
    console.error(`\nNon riesco a pubblicare: ${failed}`);
    process.exit(1);
  }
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

async function doRadar(radar, state, firstRun, dry) {
  const bySrc = {};
  for (const it of radar) if (!bySrc[it.src] || bySrc[it.src].time < it.time) bySrc[it.src] = it;
  for (const id of Object.keys(bySrc)) {
    const it = bySrc[id];
    const known = state.radar[id];
    if (known === it.id) continue;
    state.radar[id] = it.id;
    if (firstRun || NOW - it.time > 48 * H) continue;
    const msg = { text: `${SECTION_LABEL.radar}\n\n<b>${esc(it.srcName)}</b> · ${esc(it.title)}\n\n🔗 <a href="${esc(it.link)}">GitHub</a>`, link: it.link };
    if (dry) { log("\n--- PUBBLICHEREI (radar)\n" + msg.text.replace(/<[^>]+>/g, "")); continue; }
    const res = await sendPost(msg);
    if (!res || !res.ok) log(`  ✗ radar ${it.srcName}: ${explainTelegramError(res)}`);
    await sleep(1500);
  }
}

function writeSummary(status, total, fresh_, sent, dry, failed, ytSent) {
  const f = process.env.GITHUB_STEP_SUMMARY;
  if (!f) return;
  const lines = [];
  lines.push(`## Giro del bot · ${new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "short" }).format(new Date(NOW))}${dry ? " · PROVA (non pubblica)" : ""}`);
  lines.push("");
  lines.push(`- Fonti lette: **${status.filter((s) => s.ok).length}/${total}**`);
  const bad = status.filter((s) => !s.ok);
  if (bad.length) lines.push(`- Non raggiunte: ${bad.map((s) => `${s.name} (${s.err})`).join(", ")}`);
  if (ytSent && ytSent.length) lines.push(`- 🎬 Video annunciati: ${ytSent.map((v) => v.title).join(" · ")}`);
  lines.push(`- Notizie nuove di hack, scena, mod e port: **${fresh_.length}**`);
  if (!dry) lines.push(`- Pubblicate adesso: **${sent.length}**`);
  if (failed) lines.push(`- ⚠️ **Errore Telegram:** ${failed}`);
  const show = dry ? fresh_.slice(0, 10) : sent;
  if (show.length) {
    lines.push("");
    lines.push(dry ? "### Cosa pubblicherebbe" : "### Pubblicate");
    show.forEach((s) => lines.push(`- ${SECTION_LABEL[s.section] || ""} · [${s.title.replace(/[[\]]/g, "")}](${s.link}) · ${s.srcName}`));
  }
  fs.appendFileSync(f, lines.join("\n") + "\n");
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
