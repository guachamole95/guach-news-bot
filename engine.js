/* Guach News: lettura dei feed, sezioni, filtri, raggruppamento delle notizie e velocità di diffusione.
   Nessuna dipendenza esterna; funziona nel browser e in Node (per i test). */
(function (root) {
  "use strict";
  const GN = {};
  const H = 3600000;

  // ---------------------------------------------------------------- testo
  const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–",
    rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", eacute: "é", egrave: "è", agrave: "à", ograve: "ò", ugrave: "ù", igrave: "ì", trade: "™", reg: "®", copy: "©" };
  function decodeEntities(s) {
    if (!s || s.indexOf("&") < 0) return s || "";
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === "#") {
        const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
      }
      const v = ENT[e.toLowerCase()];
      return v === undefined ? m : v;
    });
  }
  function stripHtml(s) {
    if (!s) return "";
    s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>/gi, " ").replace(/<\/p>/gi, " ").replace(/<[^>]+>/g, " ");
    s = decodeEntities(decodeEntities(s));
    return s.replace(/\s+/g, " ").trim();
  }
  function firstImg(html) {
    if (!html) return "";
    const m = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
    return m ? decodeEntities(m[1]) : "";
  }
  GN.decodeEntities = decodeEntities;
  GN.stripHtml = stripHtml;

  // ---------------------------------------------------------------- XML
  function getParser() {
    if (GN.DOMParser) return GN.DOMParser;
    if (typeof DOMParser !== "undefined") return DOMParser;
    throw new Error("DOMParser non disponibile");
  }
  function parseXml(text) {
    const P = getParser();
    text = String(text || "").replace(/^﻿/, "").replace(/^\s+/, "");
    const bad = (d) => !d || !d.documentElement || d.getElementsByTagName("parsererror").length > 0 || d.documentElement.nodeName === "html";
    let doc = null;
    try { doc = new P().parseFromString(text, "text/xml"); } catch (e) { doc = null; }
    if (bad(doc)) {
      const fixed = text.replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, "&amp;");
      try { doc = new P().parseFromString(fixed, "text/xml"); } catch (e) { doc = null; }
      if (bad(doc)) return null;
    }
    return doc;
  }
  const ln = (n) => String(n.localName || n.nodeName || "").split(":").pop().toLowerCase();
  function kids(el) {
    const out = [];
    for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 1) out.push(n);
    return out;
  }
  function childEl(el, names) {
    for (const k of kids(el)) if (names.indexOf(ln(k)) >= 0) return k;
    return null;
  }
  function childText(el, names) {
    for (const name of names) {
      for (const k of kids(el)) if (ln(k) === name) {
        const t = (k.textContent || "").trim();
        if (t) return t;
      }
    }
    return "";
  }
  function descendants(el, name) {
    const out = [];
    const all = el.getElementsByTagName("*");
    for (let i = 0; i < all.length; i++) if (ln(all[i]) === name) out.push(all[i]);
    return out;
  }
  function parseTime(s) {
    if (!s) return 0;
    s = s.trim();
    let t = Date.parse(s);
    if (isNaN(t)) {
      // "Fri, 04 Dec 2026 11:00:20 GMT+1" e simili
      t = Date.parse(s.replace(/\s*\(.*\)$/, "").replace(/ UT$/, " GMT"));
    }
    return isNaN(t) ? 0 : t;
  }

  /* Ritorna [{title, link, time, desc, img}] */
  GN.parseFeed = function (text, source) {
    const doc = parseXml(text);
    if (!doc) throw new Error("feed non leggibile");
    const rootName = ln(doc.documentElement);
    const out = [];
    if (rootName === "urlset") {
      // Google News sitemap (es. scenegaming)
      for (const u of kids(doc.documentElement)) {
        if (ln(u) !== "url") continue;
        const news = childEl(u, ["news"]);
        if (!news) continue;
        const lang = (descendants(news, "language")[0] || {}).textContent || "";
        if (source && source.lang && lang.trim().toLowerCase() !== source.lang) continue;
        const title = (descendants(news, "title")[0] || {}).textContent || "";
        const date = (descendants(news, "publication_date")[0] || {}).textContent || "";
        out.push({ title: decodeEntities(title.trim()), link: childText(u, ["loc"]), time: parseTime(date), desc: "", img: "" });
      }
      return out;
    }
    const isAtom = rootName === "feed";
    const entries = isAtom ? kids(doc.documentElement).filter((k) => ln(k) === "entry") : descendants(doc.documentElement, "item");
    for (const e of entries) {
      let link = "";
      if (isAtom) {
        const links = kids(e).filter((k) => ln(k) === "link");
        const alt = links.find((l) => !l.getAttribute("rel") || l.getAttribute("rel") === "alternate") || links[0];
        link = alt ? alt.getAttribute("href") || "" : "";
      } else {
        link = childText(e, ["link"]);
        if (!link) {
          const g = childEl(e, ["guid"]);
          if (g && /^https?:/.test((g.textContent || "").trim())) link = g.textContent.trim();
        }
        if (!link) { const l = childEl(e, ["link"]); if (l && l.getAttribute("href")) link = l.getAttribute("href"); }
      }
      const rawDesc = childText(e, ["description", "summary", "encoded", "content"]);
      let img = "";
      for (const k of kids(e)) {
        const n = ln(k);
        if ((n === "content" || n === "thumbnail") && k.getAttribute("url") && (n === "thumbnail" || /image|jpe?g|png|webp/i.test((k.getAttribute("medium") || "") + (k.getAttribute("type") || "") + k.getAttribute("url")))) { img = k.getAttribute("url"); break; }
        if (n === "enclosure" && /image/i.test(k.getAttribute("type") || "") && k.getAttribute("url")) { img = k.getAttribute("url"); break; }
        if (n === "group") { const t = descendants(k, "thumbnail")[0] || descendants(k, "content")[0]; if (t && t.getAttribute("url")) { img = t.getAttribute("url"); break; } }
      }
      if (!img) img = firstImg(rawDesc) || firstImg(childText(e, ["encoded"]));
      out.push({
        title: stripHtml(childText(e, ["title"])),
        link: (link || "").trim(),
        time: parseTime(childText(e, ["pubdate", "published", "date", "updated", "issued", "modified"])),
        desc: stripHtml(rawDesc).slice(0, 420),
        img: img || "",
      });
    }
    return out;
  };

  // ---------------------------------------------------------------- sezioni e filtri
  GN.compileRules = function (rules) {
    const out = {};
    for (const k in rules) out[k] = new RegExp(rules[k], "i");
    return out;
  };
  GN.compileFilters = function (filters) {
    return filters.filter((f) => f.on).map((f) => {
      let re = null, un = null;
      try { re = new RegExp(f.pattern, "i"); } catch (e) { re = null; }
      try { un = f.unless ? new RegExp(f.unless, "i") : null; } catch (e) { un = null; }
      return { id: f.id, name: f.name, re, un };
    }).filter((f) => f.re);
  };
  GN.classify = function (it, src, rules, filters, lowRe) {
    const head = it.title + " " + (it.desc || "").slice(0, 160);
    const tags = [];
    for (const k in rules) if (rules[k].test(it.title)) tags.push(k);
    it.kw = tags.slice();
    const cats = (src && src.cats) || ["giochi"];
    if (cats.indexOf("hack") >= 0 && tags.indexOf("hack") < 0) tags.unshift("hack");
    if (!tags.length) tags.push(cats[0] || "giochi");
    it.tags = tags;
    it.hidden = null;
    for (const f of filters) {
      if (f.re.test(it.title) && !(f.un && f.un.test(head))) { it.hidden = f.name; break; }
    }
    it.low = !!(lowRe && lowRe.test(it.title));
    return it;
  };

  // ---------------------------------------------------------------- interesse per il pubblico
  GN.compileInterest = function (rules) {
    return rules.map((r) => { let re = null; try { re = new RegExp(r.pattern, "i"); } catch (e) { re = null; } return { id: r.id, chip: r.chip, w: r.w, re }; }).filter((r) => r.re);
  };
  /* punti di interesse di un titolo: regole fisse + quello che l'app ha imparato dai tuoi 👍/👎 */
  GN.interest = function (title, rules, learned) {
    let score = 0;
    const chips = [];
    for (const r of rules) {
      if (r.re.test(title)) { score += r.w; if (r.chip && r.w > 0) chips.push(r.chip); }
    }
    let l = 0;
    if (learned) {
      for (const w of new Set(GN.tokens(title))) if (learned[w]) l += learned[w];
      l = Math.max(-5, Math.min(5, l));
    }
    return { score: score + l, learned: l, chips: chips.slice(0, 2) };
  };

  // ---------------------------------------------------------------- raggruppamento
  const STOP = new Set(("a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its just " +
    "me more most my new no not now of on or our out over she so some than that the their them then there these they this those to too up " +
    "us was we were what when where which while who why will with would you your yours also after before about against all any back being " +
    "both down during each even ever every get gets getting got here heres into its lets like make makes making many may might much must " +
    "never next off once one only other others own same should since still such take takes taking two three four five through under until " +
    "very via way ways well whats whose yet game games gaming gamer gamers video videos says said say reportedly report reports reported " +
    "update updates updated first look looks finally officially official announced announces announcement reveal reveals revealed release " +
    "released releases releasing launch launches launched launching coming comes come available today week weeks day days year years time " +
    "big huge massive major latest players player fans fan people thing things really already another around big best better biggest " +
    "free full part right left top used using want wants need needs news trailer here's it's don't can't won't isn't that's there's").split(" "));

  function normalize(s) {
    return (" " + s.toLowerCase() + " ")
      .replace(/[’'`´]s\b/g, "")
      .replace(/[’'`´]/g, "")
      .replace(/grand theft auto (vi|6)\b|\bgta[ -]?(vi|6)\b/g, " gta6 ")
      .replace(/grand theft auto (v|5)\b|\bgta[ -]?(v|5)\b/g, " gta5 ")
      .replace(/nintendo switch 2|\bswitch[ -]2\b/g, " switch2 ")
      .replace(/playstation 5|\bps5\b/g, " ps5 ")
      .replace(/playstation 4|\bps4\b/g, " ps4 ")
      .replace(/playstation 3|\bps3\b/g, " ps3 ")
      .replace(/xbox series (x\|s|x\/s|x and s|x|s)\b/g, " xboxseries ")
      .replace(/half[- ]life/g, " halflife ")
      .replace(/\b(rtx|rx|gtx|arc|gt)\s+(\d{3,4}\w*)/g, " $1$2 ")
      .replace(/\bgeforce\b/g, " ")
      .replace(/\b(the elder scrolls|tes) (vi|6)\b/g, " tes6 ")
      .replace(/\bcall of duty\b/g, " cod ")
      .replace(/\bunreal engine\b/g, " unrealengine ")
      .replace(/\bsteam deck\b/g, " steamdeck ")
      .replace(/\bsteam machine\b/g, " steammachine ");
  }
  function stem(w) {
    if (/\d/.test(w)) return w;
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + "y";
    if (w.length > 4 && /(x|sh|ch|ss)es$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && /[^s]s$/.test(w) && !/(us|is)$/.test(w)) return w.slice(0, -1);
    return w;
  }
  GN.tokens = function (s) {
    const m = normalize(s).match(/[a-z0-9][a-z0-9.+\-]*[a-z0-9+]|[a-z0-9]/g) || [];
    const out = [];
    for (let w of m) {
      w = w.replace(/^[.\-]+|[.\-]+$/g, "");
      if (!w) continue;
      if (w.length < 2 && !/\d/.test(w)) continue;
      if (STOP.has(w)) continue;
      w = stem(w);
      if (STOP.has(w)) continue;
      out.push(w);
    }
    return out;
  };

  function buildVectors(items) {
    const df = new Map();
    const raw = items.map((it) => {
      const t = Array.from(new Set(GN.tokens(it.title)));
      const d = Array.from(new Set(GN.tokens((it.desc || "").split(/\s+/).slice(0, 40).join(" ")))).filter((w) => t.indexOf(w) < 0);
      const seen = new Set(t.concat(d));
      seen.forEach((w) => df.set(w, (df.get(w) || 0) + 1));
      return { t, d };
    });
    const N = items.length + 1;
    const idf = (w) => Math.log(N / ((df.get(w) || 0) + 1)) + 1;
    raw.forEach((r, i) => {
      const v = new Map();
      r.t.forEach((w) => v.set(w, idf(w)));
      r.d.forEach((w) => v.set(w, idf(w) * GN.DESC_WEIGHT));
      let n = 0; v.forEach((x) => (n += x * x));
      items[i]._v = v; items[i]._n = Math.sqrt(n) || 1;
      items[i]._t = r.t;
      items[i]._ts = new Set(r.t);
      items[i]._tw = r.t.reduce((acc, w) => acc + v.get(w), 0) || 1;
    });
    return idf;
  }
  // parole troppo comuni per dire da sole che due articoli parlano della stessa cosa
  const WEAK = new Set(("january february march april may june july august september october november december " +
    "dlc early access date studio studios developer developers publisher season remaster remastered edition " +
    "review preview hands-on interview patch version beta new mod mods modder rtx gpu gpus tracing ray path fps pc").split(" "));
  const isWeak = (w) => WEAK.has(w) || /^\d{1,2}$/.test(w) || /^20\d\d$/.test(w);

  function pairScore(a, b) {
    // somiglianza tra due articoli: coseno sui vettori + sovrapposizione pesata dei titoli
    let dot = 0;
    const small = a._v.size < b._v.size ? a._v : b._v, big = small === a._v ? b._v : a._v;
    small.forEach((x, w) => { const y = big.get(w); if (y) dot += x * y; });
    const cos = dot / (a._n * b._n);
    let shared = 0, strong = 0, ws = 0;
    for (const w of a._t) if (b._ts.has(w)) { shared++; if (!isWeak(w)) strong++; ws += a._v.get(w); }
    const ovl = ws / Math.min(a._tw, b._tw);
    const ok = (strong >= 2 && cos >= GN.SIM_THRESHOLD) || (strong >= 1 && shared >= 3 && cos >= 0.45) || (strong >= 2 && shared >= 3 && ovl >= GN.OVERLAP_THRESHOLD) || (strong >= 3 && shared >= 4 && ovl >= 0.22);
    return ok ? Math.max(cos, ovl * 0.9) : 0;
  }

  GN._pair = pairScore; GN._build = buildVectors;
  GN.DESC_WEIGHT = 0.35;
  GN.SIM_THRESHOLD = 0.32;
  GN.OVERLAP_THRESHOLD = 0.42;
  GN.WINDOW = 48 * H;

  /* items: elementi già classificati (main + spy, non nascosti). Ritorna i gruppi. */
  GN.cluster = function (items) {
    const list = items.filter((it) => it.time > 0).sort((a, b) => a.time - b.time);
    buildVectors(list);
    const clusters = [];
    for (const it of list) {
      let best = null, bestS = 0;
      for (let i = clusters.length - 1; i >= 0; i--) {
        const c = clusters[i];
        if (c.last < it.time - GN.WINDOW) continue;
        let s = 0, hits = 0;
        for (const m of c.items) { const p = pairScore(it, m); if (p > 0) { hits++; if (p > s) s = p; } }
        // nei gruppi grandi serve somigliare ad almeno un quarto degli articoli (evita le catene)
        if (s > 0 && c.items.length >= 4 && hits < c.items.length / 4) s = 0;
        if (s > bestS) { best = c; bestS = s; }
      }
      if (best) addTo(best, it);
      else {
        const c = { items: [], first: it.time, last: it.time };
        addTo(c, it);
        clusters.push(c);
      }
    }
    // seconda passata: unisce gruppi nati separati che parlano della stessa cosa
    for (let i = 0; i < clusters.length; i++) {
      const A = clusters[i];
      if (!A) continue;
      for (let j = i + 1; j < clusters.length; j++) {
        const B = clusters[j];
        if (!B || B.first > A.last + GN.WINDOW || A.first > B.last + GN.WINDOW) continue;
        if (A.items.length + B.items.length > 30) continue;
        let hits = 0;
        for (const a of A.items) for (const b of B.items) if (pairScore(a, b) > 0) hits++;
        if (hits >= Math.max(1, Math.ceil(0.25 * Math.min(A.items.length, B.items.length)))) {
          B.items.forEach((it) => addTo(A, it));
          clusters[j] = null;
        }
      }
    }
    return clusters.filter(Boolean).map(finishCluster);
  };
  function addTo(c, it) {
    c.items.push(it);
    if (it.time < c.first) c.first = it.time;
    if (it.time > c.last) c.last = it.time;
  }
  GN.singleton = function (it) { return finishCluster({ items: [it] }); };
  function finishCluster(c) {
    const items = c.items.slice().sort((a, b) => a.time - b.time);
    const mains = items.filter((i) => i.role === "main");
    // in testa la notizia più "tua"; a parità, la prima testata principale
    const lead = items.slice().sort((a, b) => ((b.int ? b.int.score : 0) - (a.int ? a.int.score : 0)) || ((b.role === "main") - (a.role === "main")) || ((a.low ? 1 : 0) - (b.low ? 1 : 0)) || (a.time - b.time))[0];
    const scores = items.map((i) => (i.int ? i.int.score : 0)).sort((a, b) => a - b);
    const median = scores[Math.floor((scores.length - 1) / 2)];
    const interest = 0.5 * scores[scores.length - 1] + 0.5 * median;
    const outlets = new Map();
    for (const it of items) if (!outlets.has(it.src)) outlets.set(it.src, { src: it.src, name: it.srcName, time: it.time, role: it.role });
    // sezioni: quelle dell'articolo principale + quelle che le parole chiave danno agli altri
    const tags = new Set(lead.tags);
    (mains.length ? mains : items).forEach((i) => (i.kw || []).forEach((t) => tags.add(t)));
    return {
      id: lead.id, lead, items, mains, outlets: Array.from(outlets.values()),
      first: items[0].time, last: items[items.length - 1].time,
      mainTime: mains.length ? mains[0].time : 0,
      tags: Array.from(tags), low: items.every((i) => i.low),
      interest, chips: lead.int ? lead.int.chips : [],
    };
  }

  // ---------------------------------------------------------------- velocità di diffusione
  GN.spread = function (cl, now) {
    const o = cl.outlets;
    const n = o.length;
    const first = o[0].time;
    const reach = o[n - 1].time - first;           // tempo per arrivare a n testate
    const lastHour = o.filter((x, i) => i > 0 && x.time > now - H).length;
    const reachH = reach / H;
    let level = 0;
    if (n >= 2) level = 1;
    if ((n >= 4 && reachH <= 16) || (n >= 3 && reachH <= 4) || n >= 6) level = 2;
    if ((n >= 6 && reachH <= 8) || (n >= 9 && reachH <= 36)) level = 3;
    const label = ["", "Si sta diffondendo", "Veloce", "Esplosiva"][level];
    return { n, level, label, reach, lastHour, ageH: (now - first) / H };
  };
  /* Bomba: quanto è "roba tua" + quanto si sta diffondendo, meno quanto è vecchia */
  GN.bombScore = function (cl, now) {
    const s = GN.spread(cl, now);
    const reviews = cl.items.filter((i) => /\breview\b|recensione/i.test(i.title)).length;
    if (reviews * 2 >= cl.items.length) return -99;
    const spreadPts = 2.2 * Math.log2(1 + s.n) + s.level;
    const recent = now - cl.last < 3 * H ? 1 : 0;
    return (cl.interest || 0) + spreadPts + recent - s.ageH / 8;
  };

  GN.fmtAgo = function (t, now) {
    if (!t) return "";
    const d = Math.max(0, now - t) / 60000;
    if (d < 1) return "adesso";
    if (d < 60) return Math.floor(d) + " min fa";
    const h = d / 60;
    if (h < 24) return Math.floor(h) + " h fa";
    const a = new Date(t), b = new Date(now);
    const days = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
    return days <= 1 ? "ieri" : days + " giorni fa";
  };
  GN.fmtDur = function (ms) {
    const m = ms / 60000;
    if (m < 60) return Math.max(1, Math.round(m)) + " min";
    const h = m / 60;
    if (h < 48) return (h < 10 ? Math.round(h * 10) / 10 : Math.round(h)).toString().replace(".", ",") + " h";
    return Math.round(h / 24) + " giorni";
  };
  GN.hash = function (s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  };

  if (typeof module !== "undefined" && module.exports) module.exports = GN;
  else root.GN = GN;
})(typeof window !== "undefined" ? window : this);
