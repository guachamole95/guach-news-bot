/* TEMPORANEO (solo su questo ramo): legge le fonti e stampa i titoli, per provare il filtro. Non pubblica niente. */
"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm"),zlib=require("zlib");
const GN=require("./engine.js"); GN.DOMParser=require("@xmldom/xmldom").DOMParser; const CFG=require("./impostazioni.js");
const ctx={}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,"sources.js"),"utf8")+";this.S=DEFAULT_SOURCES;",ctx);
const UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const EXTRA=(process.env.EXTRA||"").split(",").filter(Boolean).map((x)=>{const [id,url]=x.split("=>");return {id,name:id,url,role:"main",cats:["giochi"]};});
const WP=new Set(["dso","wccftech","vgc","insider","winlatest","wololo","videocardz"]);
(async()=>{
 const src=ctx.S.concat(CFG.fontiExtra||[],EXTRA).filter((s)=>s.role!=="radar"&&s.id!=="reddit"); const out=[];
 await Promise.all(src.map(async(s)=>{ const seen=new Set(); let err="";
  for(let p=1;p<=(WP.has(s.id)?8:1);p++){ const u=p>1?s.url+(s.url.includes("?")?"&":"?")+"paged="+p:s.url;
   try{ const r=await fetch(u,{headers:{"User-Agent":/fxtwitter/.test(u)?"GuachNewsBot/1.0 (RSS reader)":UA,Accept:"application/rss+xml, application/xml;q=0.9, */*;q=0.8"},signal:AbortSignal.timeout(25000)}); if(!r.ok) throw new Error("HTTP "+r.status);
    for(const it of GN.parseFeed(await r.text(),s)){ if(!it.title||seen.has(it.link||it.title)) continue; seen.add(it.link||it.title); out.push([s.id,it.title,it.link,it.time,(it.desc||"").slice(0,300)]); } }catch(e){ err=String(e.message); break; } }
  console.log(`${s.id}: ${seen.size} ${err}`); }));
 const b=zlib.gzipSync(JSON.stringify(out)).toString("base64"); console.log("totale",out.length); for(let i=0;i<b.length;i+=3000) console.log("@@"+b.slice(i,i+3000));
})();
