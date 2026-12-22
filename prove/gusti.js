/* Controlla che il filtro risponda come Christian sui titoli che ha giudicato lui: node prove/gusti.js */
const T = require("../temi.js"), G = require("./gusti.json");
let ko = 0;
for (const [voluto, lista] of [[true, G.si], [false, G.no]]) for (const t of lista) {
  const v = T.valuta(t);
  if (!!v !== voluto) { ko++; console.log(voluto ? "PERSA  " : "SFUGGITA", v ? v.id : "", "|", t); }
}
console.log(`${G.si.length + G.no.length - ko} giusti su ${G.si.length + G.no.length}`);
process.exit(ko ? 1 : 0);
