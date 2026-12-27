/* Una volta sola: aggiunge la copertina al post 159 del canale (video del 27-12-2026), senza notifica e con lo stesso testo. */
const CFG = require("./impostazioni.js");
const TOKEN = process.env.TELEGRAM_TOKEN, CHAT = "@guachamole95", MSG = 159, VID = "Y7jw5X-GpZk";
const TITOLO = "GTA 6 PC SPENTO?! Steam su Switch 2, PS5 bucata fino al 14.42 e i port della settimana";
const link = "https://www.youtube.com/watch?v=" + VID;
const testo = `🎬 NUOVO VIDEO\n\n<b>${TITOLO}</b>\n\n▶️ <a href="${link}">Guardalo su YouTube</a>`;
(async () => {
  let foto = null;
  for (const q of ["maxresdefault", "sddefault", "hqdefault"]) {
    const r = await fetch(`https://i.ytimg.com/vi/${VID}/${q}.jpg`).catch(() => null);
    if (!r || !r.ok) continue;
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length > 5000) { foto = b; console.log("copertina:", q, b.length, "byte"); break; }
  }
  if (!foto) { console.log("copertina non trovata, non tocco niente"); process.exit(1); }
  const f = new FormData();
  f.append("chat_id", CHAT); f.append("message_id", String(MSG));
  f.append("media", JSON.stringify({ type: "photo", media: "attach://foto", caption: testo, parse_mode: "HTML" }));
  f.append("foto", new Blob([foto], { type: "image/jpeg" }), "copertina.jpg");
  const j = await (await fetch(`https://api.telegram.org/bot${TOKEN}/editMessageMedia`, { method: "POST", body: f })).json();
  const m = j.result || {};
  console.log("ESITO", JSON.stringify({ ok: j.ok, errore: j.description, id: m.message_id, data: m.date && new Date(m.date * 1000).toISOString(), foto: (m.photo || []).length, testo: (m.caption || "").slice(0, 120) }));
  process.exit(j.ok ? 0 : 1);
})();
