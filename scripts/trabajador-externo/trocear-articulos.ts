// trocear-articulos — UN solo troceador de normas en articulos / disposiciones / anexos.
//
// Antes habia cuatro, uno por funcion (pf-ingesta-pdf, pf-ingesta-texto,
// pf-ocr-recoger, pf-ingerir-cola), y cada arreglo se hacia en uno y no en los
// otros: pf-ingesta-texto seguia sin saber "Article" ni "Artigo", pf-ocr-recoger
// no sabia de anexos, pf-ingerir-cola no quitaba cabeceras repetidas y
// pf-ingesta-pdf no sabia cortar el ultimo articulo en la disposicion final.
// Este modulo es la UNION de lo que sabian los cuatro:
//
//  - IDIOMAS: "Articulo" (es) | "Article" (ca/val) | "Artigo" (gl) | "Art." ;
//    las formas largas DELANTE, porque la alternancia se resuelve por orden y
//    "Art\.?" se comeria la "Art" de "Article" dejando la regex sin digito.
//    Tambien "Articulo unico" / "Article unic", que ninguno reconocia.
//  - NUMERACION: simple, compuesta de PGOU ("Art. 1.01", "5.42") y bis / ter /
//    quater / quinquies, que forman parte de la referencia y ordenan detras de
//    su articulo (3 < 3 bis < 4): el "Articulo 3 bis. Bonificaciones" del ICIO
//    de Moncada se perdia como cita.
//  - DISPOSICIONES (adicional, transitoria, derogatoria, final; es/ca/gl) y
//    ANEXOS / ANNEX / APENDICE: son trozos propios y cortan el articulo anterior.
//    Sin eso el ultimo articulo se tragaba los anexos: en el Reglamento (CE)
//    852/2004 el trozo mayor pasaba del 50% y la norma salia con CERO articulos.
//  - CITAS: "conforme al articulo 5 de la Ley..." no es un encabezado. Se mira
//    lo que va PEGADO al numero, en minusculas ("de la", "del", "d'aquesta",
//    "do", "anterior"...). Ojo: los troceadores viejos miraban despues del punto
//    y sin distinguir mayusculas, asi que "Articulo 5. De las infracciones" se
//    descartaba como cita. Eso ya no pasa.
//  - INDICE: una referencia que sale dos veces es indice + articulado; la copia
//    corta es la del indice y no es normativa. Si las dos copias son largas no
//    es un indice sino una numeracion que vuelve a empezar (un decreto con sus
//    articulos y el reglamento que aprueba con los suyos): se guardan las dos.
//    Las lineas de indice con puntos guia ("Articulo 5 ........ 12") se saltan.
//  - CABECERAS Y PIES que se repiten en >= 60% de las paginas se retiran, tanto
//    por lineas (texto de OCR) como por prefijo/sufijo (texto de PDF, que llega
//    sin saltos fiables). Solo con 3 paginas o mas: con una sola pagina TODA
//    linea se "repite" en el 100% de las paginas, y el troceador de
//    pf-ingesta-texto borraba asi las dos primeras y las dos ultimas lineas.
//  - PAGINAS: se entienden las dos marcas que hay en el corpus, "[pag N]" de
//    pf-ingesta-pdf y "<<<PAGINA N>>>" de pf-ingesta-texto, y cada trozo lleva
//    pagina_ini / pagina_fin: es lo que hace citable una norma municipal.
//  - DOS MODOS, elegidos por la forma del texto y no por quien llama:
//      * LINEAS: el encabezado empieza linea (HTML de boletin, OCR). Es el modo
//        preciso: un "articulo 5" a media frase no corta nada.
//      * FLUJO: el texto de un PDF llega sin saltos de linea fiables, asi que el
//        encabezado no se ancla; a cambio se exige la forma dominante (si el plan
//        numera con punto, un "Art. 47" suelto es una cita), se toma la
//        SUBSECUENCIA CRECIENTE MAS LARGA (un intruso no envenena la cadena), se
//        pide una separacion minima de 60 caracteres y el ultimo trozo no pasa
//        de 12.000 (detras de la ordenanza, en un BOP, viene el anuncio siguiente).
//    Se prueban los dos y se queda el que reconoce mas articulado. Asi
//    pf-ingerir-cola, que lee PDFs de boletin con unpdf (una linea por pagina),
//    deja de reconocer solo los articulos que caian a principio de pagina.
//  - APARTADOS NUMERADOS ("2.3.1 Condiciones de parcela") como ultimo recurso,
//    cuando no hay articulado: normas urbanisticas y pliegos.
//  - NUMERACION CON GUION (22-09). Los codigos catalanes numeran "Articulo 111-1",
//    "111-2", "121-1" (capitulo-articulo). Sin el guion en la regex todos salian
//    como "Articulo 111": el Decreto 75/2020 (Codigo de turismo) entraba con 157
//    trozos y solo 34 referencias distintas. Se admite "-N" tras el numero y se
//    ordena como el compuesto con punto (111-1 < 111-2 < 121-1).
//  - CUATRO NIVELES EN FLUJO (24-10). El PGOU de Paiporta numera "Articulo
//    4.2.2.1": en modo flujo solo se admitian tres niveles, se cortaba en
//    "4.2.2", el indice y el articulado chocaban y todo el cuerpo acababa en un
//    solo "articulo" de 132.000 caracteres. Ahora admite 4, como el modo lineas.
//  - NUMERACION ROMANA (22-09). Muchos PGOU numeran por titulo: "ARTICULO I.1",
//    "Art. IV.2.3", "ARTICULO VII.5". Sin esto el troceador no veia NI UN
//    articulo en las Normas Urbanisticas de Torrejon de Ardoz y habia que
//    reescribir el documento a "Articulo 1.1" antes de ingerirlo, con lo que la
//    norma quedaba citada con una referencia que no existe en el papel. Ahora
//    el romano entra tal cual en la referencia y ordena por su valor
//    (I.1 < I.2 < II.1 < IV.2.3). Se exige romano BIEN ESCRITO y en MAYUSCULAS:
//    en minuscula, "art. c/" o "articulo d)" colarian como articulos 100 y 500.
//  - LO QUE VA DETRAS DEL NUMERO (21-09). Un encabezado sigue con su titulo
//    ("Articulo 5. Objeto", "Art. 82.- El sistema", "Article 5e: ...") o con un
//    salto de linea. Si sigue con una coma y minuscula ("articulo 29, se
//    recoge..."), con una lista ("Art. 33.3 y 35 de la Ley", "Art. 5.1, 6, 9.3")
//    o con una gravedad ("Art. 14 GREU", la fila de un cuadro de infracciones),
//    es una cita o una fila de tabla, y no corta nada. Habia unos 320 articulos
//    falsos asi en 170 normas. Y el OCR que escribe "Art.5,26.-" con coma se lee
//    como el 5.26, no como el 5 con titulo ",26.-".
//
// Lo que SI cambia por origen, y por eso es parametro:
//   minimo            cuantos trozos hacen falta para creerse el troceo (una
//                     ordenanza del IAE tiene tres articulos; el automatismo
//                     mantiene la cautela con 4 o 5)
//   estiloReferencia  como se ha guardado siempre la referencia en cada camino:
//                     "art" -> "Art. 12" (pf-ingesta-pdf), "articulo" ->
//                     "Artículo 12" (pf-ingesta-texto), "literal" -> tal como
//                     viene escrita (OCR y cola). Cambiarlo romperia el enlace
//                     con lo ya guardado (tablas, figuras, citas).
//   fraccionMaxima    los caminos que tienen salida "Texto completo" (OCR, cola)
//                     rechazan un troceo cuyo trozo mayor pasa de esa fraccion
//                     del documento: es senal de patron equivocado.
//   preambulo         la cola guarda como "[encabezamiento]" lo que va antes
//                     del primer articulo (formula promulgatoria, exposicion de
//                     motivos) si pasa de 400 caracteres.
//
// La confianza del OCR NO es cosa del troceador: la mide pf-ocr-recoger con las
// palabras de Document Intelligence y decide antes de trocear si el documento
// entra, entra sin verificar o no entra.

export type TipoTrozo = "articulo" | "disposicion" | "anexo" | "apartado" | "preambulo";

export type Trozo = {
  referencia: string;
  titulo: string | null;
  texto: string;
  tipo: TipoTrozo;
  pagina_ini: number;
  pagina_fin: number;
};

export type EstiloReferencia = "literal" | "art" | "articulo";

export type OpcionesTroceo = {
  minimo?: number;
  estiloReferencia?: EstiloReferencia;
  fraccionMaxima?: number | null;
  preambulo?: boolean;
};

export type ResultadoTroceo = {
  trozos: Trozo[];
  modo: "lineas" | "flujo" | "apartados" | null;
  paginas: number;
  cobertura: number;
};

// ---------------------------------------------------------------- utilidades

// Postgres rechaza el byte NUL dentro de un text, y algun PDF u OCR lo trae.
// 28/11/2026: ENCABEZADOS CON LAS LETRAS SEPARADAS. Algunos PDF (PGM de
// Villamediana de Iregua) componen los rotulos con espaciado entre letras y el
// texto sale como "A r t í c u l o 1 3 ." o "C A P Í T U L O". Ningun patron
// de encabezado los ve y la norma entera quedaba en 9 trozos, uno de 619.000
// caracteres. Se juntan solo las palabras de encabezado conocidas (y el numero
// que las sigue), no cualquier secuencia de letras sueltas.
const PALABRAS_ENCABEZADO = ["articulo", "article", "artigo", "capitulo", "titulo", "seccion", "disposicion", "anexo", "anejo"];
const RE_ESPACIADAS = new RegExp(
  "(?<![A-Za-zÀ-ÿ])(" + PALABRAS_ENCABEZADO.map((w) =>
    w.split("").map((c) => {
      const v: Record<string, string> = { a: "aáà", e: "eéè", i: "iíì", o: "oóò", u: "uúù" };
      return "[" + (v[c] ?? c) + (v[c] ?? c).toUpperCase() + "]";
    }).join("[ \\t\\u00a0]")).join("|") + ")(?![A-Za-zÀ-ÿ])((?:[ \\t\\u00a0]+\\d(?:[ \\t\\u00a0]?[\\d.])*)?)",
  "g");
export function juntarEspaciadas(s: string): string {
  return s.replace(RE_ESPACIADAS, (_m, w: string, num: string) =>
    w.replace(/[ \t\u00a0]/g, "") + (num ? " " + num.replace(/[ \t\u00a0]/g, "") : ""));
}

const limpiarControl = (s: string) => s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, " ");

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const normalizarEsp = (s: string) => s.replace(/\s+/g, " ").trim();

// Lo que va PEGADO al numero y delata una remision a otra norma. En minusculas
// a proposito: "Articulo 5. De las infracciones" es un titulo, no una cita.
const CITA = new RegExp(
  "^[ \\t\\u00a0]*(?:" +
    "(?:de(?:\\s+(?:la|los|las|dicha|dicho|este|esta|aquel|aquella|les|cada))?|del|dels|y\\s+siguientes|y\\s+ss|" +
    "i\\s+seg[üu]ents|da|do|dos|das|anterior|siguiente|seg[üu]ent|citad[oa]|precedente|mencionad[oa])(?![A-Za-zÀ-ÿ])" +
    "|de\\s+l['’]|d['’]aquest|d['’]aquella" +
    "|,\\s*(?:apartado|p[áa]rrafo|letra|n[úu]mero|apartat|lletra|punto|punt)" +
  ")",
);

// Numeracion romana de los PGOU. El romano se valida BIEN ESCRITO (I, IV, VII,
// XIV...) y en mayusculas: "IIII" o un "art. c/" en minusculas no son articulos.
const ROMANO = /^(?=[IVXLCDM]+$)M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/;
function valorRomano(s: string): number {
  const v: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const a = v[s[i]] ?? 0, b = v[s[i + 1]] ?? 0;
    n += a < b ? -a : a;
  }
  return n;
}
// El primer tramo del numero: "I.1" -> "I", "111-1" -> "111", "5.42" -> "5".
const primerTramo = (num: string) => num.split(/[.,-]/)[0];
// ¿Es un numero de articulo aceptable? Arabigo, "unico" o romano bien escrito.
function numeroValido(num: string): boolean {
  const t = primerTramo(num);
  if (/^\d/.test(t)) return true;
  if (/^[úu]nic/i.test(t)) return true;
  return /^[IVXLCDM]+$/.test(t) && ROMANO.test(t);
}

// Lo que va detras del numero y delata que NO es un encabezado (ver cabecera,
// nota del 21-09). `tras` empieza justo despues del numero y del sufijo.
const GRAVEDAD = /^[ \t\u00a0]*[.:\-–—]?[ \t\u00a0]*(?:leve|lleu|lleus|greu|greus|grave|graves|molt[ \t\u00a0]+greu|muy[ \t\u00a0]+grave)(?![A-Za-zÀ-ÿ])/i;
const ORDINAL_CAT = /^(?:è|é|r|n|t|on|er)(?![a-zà-ÿ])/;
export function noEsEncabezado(tras: string, palabra: string): boolean {
  const r = tras.replace(ORDINAL_CAT, "");
  if (GRAVEDAD.test(r)) return true;                                    // fila de un cuadro de infracciones
  if (/^[ \t\u00a0]*,[ \t\u00a0]*[a-zà-ÿ]/.test(r)) return true;       // "articulo 29, se recoge"
  if (/^[ \t\u00a0]*,[ \t\u00a0]*\d/.test(r)) return true;            // "Art. 5.1, 6, 9.3"
  if (/^[ \t\u00a0]*(?:[a-z]\)[ \t\u00a0]*)?(?:y|i|e|o)[ \t\u00a0]+\d/i.test(r)
      && !/^[ \t\u00a0]*(?:y|i)[ \t\u00a0]+\d{1,4}[ \t\u00a0]*\.[ \t\u00a0]*\(/i.test(r)) return true;  // "33.3 y 35"; no "34 y 35. (Derogados)"
  if (/^[ \t\u00a0]*[a-z]\)[ \t\u00a0]+(?:de|del|dels|d['’])/i.test(r)) return true;  // "19.1 b) del presente"
  // Con la palabra en minusculas solo es encabezado si sigue su titulo:
  // "art.13.- usos y parametros" si; "articulo 7. “Cuotas”, mediante" no.
  if (palabra && palabra[0] === palabra[0].toLowerCase()) {
    if (/^[ \t\u00a0]*[º°ª]?[ \t\u00a0]*[.:]?[ \t\u00a0]*[-–—]/.test(r)) return false;
    if (/^[ \t\u00a0]*[º°ª]?[ \t\u00a0]*[.:][ \t\u00a0]*[A-ZÁÉÍÓÚÀÈÒÑÇ]/.test(r)) return false;
    if (/^[ \t\u00a0]*(?:\n|$)/.test(r)) return false;
    return true;
  }
  return false;
}

// El OCR escribe a veces el punto del numero como coma: "Art.5,26.-". Es el
// 5.26, no el 5. Solo cuando va pegado y detras viene el guion del titulo o un
// punto y el titulo en mayuscula ("Articulo 4,22. Seccion"): "Art. 5.1, 6" no.
const numeroDe = (num: string) => num.replace(/,/g, ".");

// Linea de indice: puntos guia hasta el numero de pagina.
const LINEA_INDICE = /(?:\.{5,}|…{2,}|_{5,}|·{5,})\s*\d{0,4}\s*$/;

// Ordinal de una disposicion: "primera", "segona", "unica", "1.ª"...
const ORDINAL_DISP = /^(?:primer[ao]?|segund[ao]|segon[a]?|tercer[ao]?|terceir[ao]|cuart[ao]|quart[a]?|quint[ao]|cinquena|cinquè|sext[ao]|sisena|sisè|s[ée]ptim[ao]|setena|setè|octav[ao]|oitav[ao]|vuitena|vuitè|noven[ao]|novè|d[ée]cim[ao]|desena|desè|und[ée]cim[ao]|duod[ée]cim[ao]|decimo[a-zé]+|[úu]nic[ao]?|\d{1,2}[.ªaº]*)$/i;

const ORDINAL_SUF: Record<string, number> = {
  bis: 0.1, ter: 0.2, quater: 0.3, "quáter": 0.3, quinquies: 0.4, sexies: 0.5, septies: 0.6,
};

// Valor para ordenar referencias de articulo: 3 < 3 bis < 4 ; 1.01 < 1.02 < 2.01 ;
// I.1 < I.2 < II.1 < IV.2.3 (el romano vale por su numero, no por su letra).
function valorArticulo(num: string, suf: string | null): number {
  if (/^[úu]nic/i.test(num)) return 0.5;
  // Numeracion de los codigos catalanes: "111-1" es el articulo 1 del capitulo 111.
  const partes = num.replace("-", ".").split(".").map((x) =>
    ROMANO.test(x.toUpperCase()) ? valorRomano(x.toUpperCase()) : (parseInt(x, 10) || 0)
  );
  const v = (partes[0] ?? 0) * 1e9 + (partes[1] ?? 0) * 1e6 + (partes[2] ?? 0) * 1e3 + (partes[3] ?? 0);
  return v + (suf ? (ORDINAL_SUF[suf.toLowerCase()] ?? 0.7) : 0);
}

// Subsecuencia creciente mas larga: tolera intrusos sin perder lo que viene detras.
function subsecuencia<T>(xs: T[], v: (x: T) => number): T[] {
  if (xs.length === 0) return [];
  const colas: number[] = [], previo: number[] = new Array(xs.length).fill(-1), idx: number[] = [];
  for (let i = 0; i < xs.length; i++) {
    const x = v(xs[i]);
    let lo = 0, hi = colas.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (colas[mid] < x) lo = mid + 1; else hi = mid; }
    colas[lo] = x; idx[lo] = i;
    previo[i] = lo > 0 ? idx[lo - 1] : -1;
  }
  const res: T[] = [];
  let k = idx[colas.length - 1];
  while (k !== -1 && k !== undefined) { res.push(xs[k]); k = previo[k]; }
  return res.reverse();
}

// Titulo sacado de un texto corrido: hasta el primer punto, doble espacio o
// numeral de apartado ("1.", "2º").
const primeraFrase = (s: string): string | null =>
  s.slice(0, 140).split(/\s{2,}|\.\s|\s\d+[.º°]\s/)[0].trim().slice(0, 200) || null;

// ---------------------------------------------------------------- paginas

type Pagina = { num: number; lineas: string[] };
type Offset = { num: number; ini: number };

function paginar(texto: string): { paginas: Pagina[]; contadas: number } {
  // Las dos marcas del corpus: "[pag N]" (pf-ingesta-pdf, dentro de la linea) y
  // "<<<PAGINA N>>>" (pf-ingesta-texto, linea propia).
  const t = texto.replace(/\[pág (\d+)\]/g, "\n<<<PAGINA $1>>>\n");
  const out: Pagina[] = [];
  let actual: Pagina | null = null;
  for (const l of t.split(/\r?\n/)) {
    const m = l.match(/^<<<PAGINA\s+(\d+)>>>$/);
    if (m) {
      actual = { num: Number(m[1]), lineas: [] };
      out.push(actual);
      continue;
    }
    if (!actual) {
      actual = { num: 1, lineas: [] };
      out.push(actual);
    }
    actual.lineas.push(l);
  }
  const contadas = out.length;
  // Lo que va antes de la primera marca, si esta en blanco, no es una pagina.
  if (out.length > 1 && out[0].lineas.every((l) => !l.trim())) out.shift();
  return { paginas: out, contadas };
}

// Cabecera y pie por lineas: lineas que se repiten casi igual (los numeros no
// cuentan) en las primeras o ultimas posiciones de la mayoria de paginas.
function quitarRepetidosLineas(pags: Pagina[]): void {
  if (pags.length < 3) return;
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase().replace(/\d+/g, "#");
  const umbral = Math.max(2, pags.length * 0.6);
  for (const pos of [0, 1, -1, -2]) {
    const cuenta = new Map<string, number>();
    for (const p of pags) {
      const l = pos >= 0 ? p.lineas[pos] : p.lineas[p.lineas.length + pos];
      if (!l || !l.trim()) continue;
      const k = norm(l);
      if (k.length < 6) continue;
      cuenta.set(k, (cuenta.get(k) ?? 0) + 1);
    }
    for (const [k, n] of cuenta) {
      if (n < umbral) continue;
      for (const p of pags) {
        const i = pos >= 0 ? pos : p.lineas.length + pos;
        if (p.lineas[i] && norm(p.lineas[i]) === k) p.lineas[i] = "";
      }
    }
  }
}

// Cabecera y pie por prefijo / sufijo, para el texto de PDF, que llega sin
// saltos fiables: "AJUNTAMENT DE MONCADA C/ Major n63..." en cada pagina.
function quitarRepetidosFlujo(cuerpos: string[]): string[] {
  const patron = (modo: "pre" | "post"): string | null => {
    if (cuerpos.length < 4) return null;
    const umbral = Math.max(3, Math.ceil(cuerpos.length * 0.6));
    for (let L = 160; L >= 15; L--) {
      const c = new Map<string, number>();
      for (const x of cuerpos) {
        if (x.length < L + 40) continue;
        const k = modo === "pre" ? x.slice(0, L) : x.slice(x.length - L);
        c.set(k, (c.get(k) ?? 0) + 1);
      }
      let mejor: string | null = null, n = 0;
      for (const [k, v] of c) if (v > n) { mejor = k; n = v; }
      if (mejor && n >= umbral) return mejor;
    }
    return null;
  };
  const pre = patron("pre"), post = patron("post");
  return cuerpos.map((x) => {
    let c = x;
    if (pre && c.startsWith(pre)) c = c.slice(pre.length).trim();
    if (post && c.endsWith(post)) c = c.slice(0, c.length - post.length).trim();
    return c;
  });
}

const pagDe = (paginas: Offset[], off: number) => {
  let p = paginas[0]?.num ?? 1;
  for (const x of paginas) { if (x.ini <= off) p = x.num; else break; }
  return p;
};

// ---------------------------------------------------------------- marcas

type Marca = {
  tipo: TipoTrozo;
  clave: string;
  ref: string;
  titulo: string | null;
  ini: number;
  // solo articulos
  num?: string;
  suf?: string | null;
  v?: number;
  conPunto?: boolean;
  finCab?: number;
};

function refArticulo(estilo: EstiloReferencia, crudo: string, num: string, suf: string | null): string {
  const s = suf ? " " + (estilo === "literal" ? suf : suf.toLowerCase()) : "";
  if (estilo === "art") return "Art. " + num + s;
  if (estilo === "articulo") return "Artículo " + num + s;
  return normalizarEsp(crudo) + s;
}

const claveArticulo = (num: string, suf: string | null) =>
  "A:" + sinAcentos(num).toUpperCase() + (suf ? ":" + sinAcentos(suf).toUpperCase() : "");

// Palabra siguiente a "Disposicion adicional": si es ordinal, forma parte de la
// referencia; si no, es el principio del titulo.
function ordinalDetras(t: string, pos: number): { ord: string | null; fin: number } {
  const m = t.slice(pos, pos + 40).match(/^[ \t\u00a0]+([A-Za-zÀ-ÿ]+|\d{1,2}[.ªaº]*)/);
  if (m && ORDINAL_DISP.test(m[1])) return { ord: m[1], fin: pos + m[0].length };
  return { ord: null, fin: pos };
}

const claveDisp = (clase: string, ord: string | null) => {
  const c = sinAcentos(clase).toUpperCase();
  const k = c.startsWith("TRANS") ? "TRANSITORIA" : c.startsWith("DEROG") ? "DEROGATORIA"
    : c.startsWith("FINAL") ? "FINAL" : "ADICIONAL";
  return "D:" + k + ":" + (ord ? sinAcentos(ord).toUpperCase().replace(/[.ªº]/g, "") : "");
};

// Titulo en modo lineas: lo que queda de la linea tras la puntuacion. Si el
// encabezado va solo en su linea y sin puntuacion, el titulo es la linea
// siguiente cuando es corta (asi lo hacian el OCR y la cola).
function tituloLinea(t: string, pos: number): string | null {
  const finLinea = t.indexOf("\n", pos);
  const linea = t.slice(pos, finLinea < 0 ? t.length : finLinea);
  const resto = linea.replace(/^[ \t\u00a0]*[.,º°ª)\-–—:]*[ \t\u00a0]*/, "").trim();
  if (resto) return resto.length <= 160 ? resto : primeraFrase(resto);
  if (/[.\-–—:]/.test(linea) || finLinea < 0) return null;
  const sig = t.slice(finLinea).match(/^\s*([^\n]*)/);
  const cand = (sig?.[1] ?? "").trim();
  return cand && cand.length <= 160 ? cand : null;
}

// Una linea empieza "de verdad" (no es un salto de OCR a media frase) si la
// anterior esta en blanco o acaba en puntuacion.
function empiezaFrase(t: string, ini: number): boolean {
  const antes = t.slice(Math.max(0, ini - 300), ini).replace(/[ \t\u00a0]+$/, "");
  if (!antes.trim()) return true;
  if (/\n\s*\n\s*$/.test(t.slice(Math.max(0, ini - 300), ini))) return true;
  return /[.:;!?)»"”\]\d]\s*$/.test(antes);
}

// ------------------------------------------------ modo LINEAS: encabezado a principio de linea

const RE_ART_L = /^[ \t\u00a0]*(Art[ií]culo|Article|Artigo|Art\.?)([ \t\u00a0]*)((?:[IVXLCDM]{1,7}(?![A-Za-zÀ-ÿ])(?:\.\d{1,3}){0,3})|\d{1,4}(?:\.\d{1,3}){0,3}(?:-\d{1,3}(?![\d.]))?(?:,\d{1,3}(?=[ \t\u00a0]*[.,]?[ \t\u00a0]*[-–—]|\.[ \t\u00a0]+[A-ZÁÉÍÓÚÑ]))?(?!\d)|[úu]nic[oa]?(?![a-zà-ÿ]))(?:[ \t\u00a0]*[º°ª])?(?:[ \t\u00a0]*(bis|ter|qu[aá]ter|quinquies|sexies|septies)(?![a-zà-ÿ]))?/gim;
const RE_DISP_L = /^[ \t\u00a0]*(Disposici[óo]n?)[ \t\u00a0]+(adicional|addicional|transitori[ao]|transitòria|derogatori[ao]|derogatòria|final)(?![a-zà-ÿ])/gim;
const RE_ANEXO_MAY_L = /^[ \t\u00a0]*(ANEXO|ANEJO|ANNEX|AP[ÉE]NDICE|APÈNDIX)(?![A-Za-zÀ-ÿ])(?:[ \t\u00a0]+([IVXLCDM]{1,6}|\d{1,3}|[ÚU]NIC[OA]?)(?![A-Za-zÀ-ÿ\d]))?/gm;
const RE_ANEXO_CAP_L = /^[ \t\u00a0]*(Anexo|Anejo|Annex|Ap[ée]ndice|Apèndix)[ \t\u00a0]+([IVXLCDM]{1,6}|\d{1,3}|[ÚúU]nic[oa]?)(?![A-Za-zÀ-ÿ\d])/gm;
const RE_APARTADO_L = /^[ \t]*(\d+(?:\.\d+){1,3})[.)]?[ \t]+([A-ZÁÉÍÓÚÑ][^\n]{0,160})$/gm;

function marcasLineas(t: string, estilo: EstiloReferencia): Marca[] {
  const out: Marca[] = [];
  let m: RegExpExecArray | null;

  RE_ART_L.lastIndex = 0;
  while ((m = RE_ART_L.exec(t)) !== null) {
    const pos = m.index + m[0].length;
    const finLinea = t.indexOf("\n", m.index);
    const linea = t.slice(m.index, finLinea < 0 ? t.length : finLinea);
    if (LINEA_INDICE.test(linea)) continue;                         // linea de indice
    if (CITA.test(t.slice(pos, pos + 40))) continue;                // remision a otra norma
    const kw = m[1];
    if (kw[0] === kw[0].toLowerCase() && !empiezaFrase(t, m.index)) continue;  // "...segun el\narticulo 5"
    if (noEsEncabezado(t.slice(pos, pos + 60), kw)) continue;               // cita o fila de tabla (21-09)
    if (!numeroValido(m[3])) continue;                              // romano mal escrito o en minusculas
    const num = numeroDe(m[3]), suf = m[4] ?? null;
    const crudo = kw + m[2] + num;   // tal como viene: "Art.5", "ARTICULO 12", "Article 3"
    out.push({
      tipo: "articulo", clave: claveArticulo(num, suf), ref: refArticulo(estilo, crudo, num, suf),
      titulo: tituloLinea(t, pos + (t.slice(pos).match(ORDINAL_CAT)?.[0].length ?? 0)), ini: m.index, num, suf,
      v: valorArticulo(num, suf), conPunto: num.includes("."),
    });
  }

  RE_DISP_L.lastIndex = 0;
  while ((m = RE_DISP_L.exec(t)) !== null) {
    if (m[1][0] !== "D") continue;                                  // "disposicion" en minusculas: texto corrido
    const { ord, fin } = ordinalDetras(t, m.index + m[0].length);
    if (CITA.test(t.slice(fin, fin + 40))) continue;
    const finLinea = t.indexOf("\n", m.index);
    if (LINEA_INDICE.test(t.slice(m.index, finLinea < 0 ? t.length : finLinea))) continue;
    out.push({
      tipo: "disposicion", clave: claveDisp(m[2], ord),
      ref: normalizarEsp(t.slice(m.index, fin)), titulo: tituloLinea(t, fin), ini: m.index,
    });
  }

  for (const re of [RE_ANEXO_MAY_L, RE_ANEXO_CAP_L]) {
    re.lastIndex = 0;
    while ((m = re.exec(t)) !== null) {
      const fin = m.index + m[0].length;
      if (CITA.test(t.slice(fin, fin + 40))) continue;
      const finLinea = t.indexOf("\n", m.index);
      if (LINEA_INDICE.test(t.slice(m.index, finLinea < 0 ? t.length : finLinea))) continue;
      if (out.some((x) => x.ini === m!.index)) continue;
      out.push({
        tipo: "anexo", clave: "X:" + sinAcentos(m[2] ?? "").toUpperCase(),
        ref: normalizarEsp(t.slice(m.index, fin)), titulo: tituloLinea(t, fin), ini: m.index,
      });
    }
  }
  return out.sort((a, b) => a.ini - b.ini);
}

// ------------------------------------------------ modo FLUJO: texto de PDF sin saltos fiables

const RE_ART_F = /(?<![A-Za-zÀ-ÿ])(Art[ií]culo|Article|Artigo|Art\.?)[ \t\u00a0]*((?:[IVXLCDM]{1,7}(?![A-Za-zÀ-ÿ])(?:\.\d{1,3}){0,3})|\d{1,3}(?:\.\d{1,3}){0,3}(?:-\d{1,3}(?![\d.]))?(?:,\d{1,3}(?=[ \t\u00a0]*[.,]?[ \t\u00a0]*[-–—]|\.[ \t\u00a0]+[A-ZÁÉÍÓÚÑ]))?|[úu]nic[oa]?(?![a-zà-ÿ]))[.º°]?[ \t\u00a0]*(bis\b|ter\b|qu[aá]ter\b|quinquies\b|sexies\b|septies\b)?([.º°)\-–— ]*)/gi;
const RE_DISP_F = /(?<![A-Za-zÀ-ÿ])(Disposici[óo]n?|DISPOSICI[ÓO]N?)[ \t\u00a0]+(adicional|addicional|transitori[ao]|transitòria|derogatori[ao]|derogatòria|final)(?![a-zà-ÿ])/gi;
const RE_ANEXO_F = /(?<![A-Za-zÀ-ÿ])(?:(ANEXO|ANEJO|ANNEX|AP[ÉE]NDICE|APÈNDIX)(?![A-Za-zÀ-ÿ])(?:[ \t\u00a0]+([IVXLCDM]{1,6}|\d{1,3}|[ÚU]NIC[OA]?)(?![A-Za-zÀ-ÿ\d]))?|(Anexo|Anejo|Annex|Ap[ée]ndice|Apèndix)[ \t\u00a0]+([IVXLCDM]{1,6}|\d{1,3}|[Úú]nic[oa]?)(?![A-Za-zÀ-ÿ\d]))/g;

const INDICE_FLUJO = /^[^.]{0,160}?(?:\.{5,}|…{3,}|_{5,})\s*\d{1,4}(?!\d)/;

// Frontera de frase en texto corrido: principio, o puntuacion / numero de pagina delante.
function fronteraFlujo(t: string, ini: number): boolean {
  const antes = t.slice(Math.max(0, ini - 40), ini).trimEnd();
  return !antes || /[.:;!?)»"”\]\d]$/.test(antes);
}

function marcasFlujo(t: string, estilo: EstiloReferencia): { articulos: Marca[]; otras: Marca[] } {
  const articulos: Marca[] = [];
  let m: RegExpExecArray | null;
  RE_ART_F.lastIndex = 0;
  while ((m = RE_ART_F.exec(t)) !== null) {
    const finCab = RE_ART_F.lastIndex;
    const trasNumero = finCab - m[4].length;
    if (CITA.test(t.slice(trasNumero, trasNumero + 40))) continue;          // remision a otra norma
    // Entrada del indice: puntos guia hasta el numero de pagina. Se quita ANTES de
    // la subsecuencia: con el indice dentro, la cadena podia ir por las entradas
    // del indice y quedarse con un ultimo "articulo" de 88.000 caracteres.
    if (INDICE_FLUJO.test(t.slice(finCab, finCab + 220))) continue;
    const kw = m[1];
    // "segun el articulo 5 ...": en minusculas y sin frontera delante.
    if (kw[0] === kw[0].toLowerCase() && !fronteraFlujo(t, m.index)) continue;
    // Detras del numero y del sufijo: la puntuacion capturada en m[4] se mira tambien.
    const trasSufijo = m.index + m[0].length - m[4].length;
    if (noEsEncabezado(t.slice(trasSufijo, trasSufijo + 60), kw)) continue;  // cita o fila de tabla (21-09)
    if (!numeroValido(m[2])) continue;                                      // romano mal escrito o en minusculas
    const num = numeroDe(m[2]), suf = m[3] ? m[3].toLowerCase() : null;
    const crudo = (kw + " " + num);
    articulos.push({
      tipo: "articulo", clave: claveArticulo(num, suf), ref: refArticulo(estilo, crudo, num, suf),
      titulo: primeraFrase(t.slice(finCab, finCab + 140).replace(ORDINAL_CAT, "").replace(/^[ \t\u00a0]*[.,:\-–—]*[ \t\u00a0]*/, "")), ini: m.index, finCab, num, suf,
      v: valorArticulo(num, suf), conPunto: num.includes("."),
    });
  }

  const otras: Marca[] = [];
  RE_DISP_F.lastIndex = 0;
  while ((m = RE_DISP_F.exec(t)) !== null) {
    if (m[1][0] !== "D") continue;
    if (!fronteraFlujo(t, m.index)) continue;
    const { ord, fin } = ordinalDetras(t, m.index + m[0].length);
    if (CITA.test(t.slice(fin, fin + 40))) continue;
    const resto = t.slice(fin).replace(/^[ \t\u00a0]*[.º°ª)\-–—:]*[ \t\u00a0]*/, "");
    otras.push({ tipo: "disposicion", clave: claveDisp(m[2], ord), ref: normalizarEsp(t.slice(m.index, fin)),
      titulo: primeraFrase(resto), ini: m.index });
  }
  RE_ANEXO_F.lastIndex = 0;
  while ((m = RE_ANEXO_F.exec(t)) !== null) {
    if (!fronteraFlujo(t, m.index)) continue;
    const fin = m.index + m[0].length;
    if (CITA.test(t.slice(fin, fin + 40))) continue;
    const resto = t.slice(fin).replace(/^[ \t\u00a0]*[.º°ª)\-–—:]*[ \t\u00a0]*/, "");
    otras.push({ tipo: "anexo", clave: "X:" + sinAcentos(m[2] ?? m[4] ?? "").toUpperCase(),
      ref: normalizarEsp(m[0]), titulo: primeraFrase(resto), ini: m.index });
  }
  return { articulos, otras: otras.sort((a, b) => a.ini - b.ini) };
}

// ---------------------------------------------------------------- construccion

type Candidato = { trozos: Trozo[]; modo: "lineas" | "flujo" | "apartados"; articulos: number; cuenta: number; inicio: number };

function aTrozo(m: Marca, t: string, texto: string, pags: Offset[], ini: number, fin: number): Trozo {
  // La pagina final es la del ultimo caracter con texto, no la del hueco que deja
  // la cabecera retirada de la pagina siguiente.
  let e = fin;
  while (e > ini + 1 && /\s/.test(t[e - 1])) e--;
  return {
    referencia: m.ref, titulo: m.titulo, texto, tipo: m.tipo,
    pagina_ini: pagDe(pags, ini), pagina_fin: pagDe(pags, e - 1),
  };
}

// Indice + articulado: la copia corta de una referencia repetida es la del
// indice. Si hay mas de una copia larga es numeracion que vuelve a empezar y se
// guardan todas.
function deduplicar(xs: { m: Marca; t: Trozo }[]): { m: Marca; t: Trozo }[] {
  const grupos = new Map<string, { m: Marca; t: Trozo }[]>();
  for (const x of xs) {
    const g = grupos.get(x.m.clave);
    if (g) g.push(x); else grupos.set(x.m.clave, [x]);
  }
  const quedan: { m: Marca; t: Trozo }[] = [];
  for (const g of grupos.values()) {
    if (g.length === 1) { quedan.push(g[0]); continue; }
    const largos = g.filter((x) => x.t.texto.length >= 200);
    if (largos.length >= 2) quedan.push(...largos);
    else quedan.push(g.reduce((a, b) => (b.t.texto.length > a.t.texto.length ? b : a)));
  }
  return quedan.sort((a, b) => a.m.ini - b.m.ini);
}

function construirLineas(t: string, marcas: Marca[], pags: Offset[], modo: "lineas" | "apartados"): Candidato {
  const hayArt = marcas.some((x) => x.tipo === "articulo");
  const primerArt = hayArt ? marcas.find((x) => x.tipo === "articulo")!.ini : -1;
  // Anexos y disposiciones antes del primer articulo son el indice.
  const validas = marcas.filter((x) => x.tipo === "articulo" || x.tipo === "apartado" || !hayArt || x.ini > primerArt);
  const xs: { m: Marca; t: Trozo }[] = [];
  for (let i = 0; i < validas.length; i++) {
    const ini = validas[i].ini;
    const fin = i + 1 < validas.length ? validas[i + 1].ini : t.length;
    const cuerpo = t.slice(ini, fin).replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, "\n\n").trim();
    // Un encabezado sin cuerpo ("Articulo 39. Del regimen presupuestario", suprimido
    // o vacio en el consolidado) sigue siendo un articulo: si era una linea de
    // indice, su referencia sale otra vez en el articulado y deduplicar() se queda
    // con la copia larga. Por debajo de 20 caracteres no lo guarda la base.
    if (cuerpo.length <= 20) continue;
    xs.push({ m: validas[i], t: aTrozo(validas[i], t, cuerpo, pags, ini, fin) });
  }
  const quedan = deduplicar(xs);
  return {
    trozos: quedan.map((x) => x.t), modo,
    articulos: quedan.filter((x) => x.m.tipo === "articulo").length,
    cuenta: quedan.length, inicio: validas[0]?.ini ?? 0,
  };
}

function construirFlujo(t: string, art: Marca[], otras: Marca[], pags: Offset[]): Candidato {
  const vacio: Candidato = { trozos: [], modo: "flujo", articulos: 0, cuenta: 0, inicio: 0 };
  let cadena: Marca[] = [];
  if (art.length > 0) {
    // Forma dominante: si el documento numera con punto, un numero suelto es una cita.
    const conPunto = art.filter((x) => x.conPunto).length;
    const dominante = conPunto >= art.length / 2;
    const mismos = art.filter((x) => x.conPunto === dominante);
    // 24-10: indice y articulado repiten referencias; de cada una se queda la
    // que tiene mas texto hasta la siguiente (la del articulado). Sin esto la
    // cadena creciente iba por el indice (PGOU de Paiporta).
    const huecos = mismos.map((x, i) => ({ x, hueco: (i + 1 < mismos.length ? mismos[i + 1].ini : t.length) - x.ini }));
    const porClave = new Map<string, { x: Marca; hueco: number }>();
    for (const h of huecos) {
      const p = porClave.get(h.x.clave);
      if (!p || h.hueco > p.hueco) porClave.set(h.x.clave, h);
    }
    const unicos = [...porClave.values()].map((h) => h.x).sort((a, b) => a.ini - b.ini);
    // 60 caracteres entre encabezados: por debajo es una linea de indice.
    cadena = subsecuencia(unicos, (x) => x.v!).filter((x, i, arr) => i === 0 || x.ini - arr[i - 1].ini >= 60);
  }
  // Disposiciones y anexos solo detras del ultimo articulo de la cadena: en
  // texto corrido, antes de ahi son indice o remision.
  const ultimoArt = cadena.length ? cadena[cadena.length - 1].ini : -1;
  const extra = otras.filter((x) => cadena.length === 0 || x.ini > ultimoArt + 60);
  const marcas = [...cadena, ...extra].sort((a, b) => a.ini - b.ini);
  if (marcas.length === 0) return vacio;

  const xs: { m: Marca; t: Trozo }[] = [];
  for (let i = 0; i < marcas.length; i++) {
    const c = marcas[i];
    // El ultimo trozo no pasa de 12.000 caracteres: detras de la norma, en un
    // boletin, viene el anuncio siguiente.
    const fin = i + 1 < marcas.length ? marcas[i + 1].ini : Math.min(c.ini + 12000, t.length);
    const cuerpo = t.slice(c.ini, fin).trim();
    if (cuerpo.length <= 60) continue;
    xs.push({ m: c, t: aTrozo(c, t, cuerpo, pags, c.ini, fin) });
  }
  // En flujo la cadena es estrictamente creciente: una referencia repetida es
  // siempre un indice, se queda la copia mas larga.
  const mejor = new Map<string, { m: Marca; t: Trozo }>();
  for (const x of xs) {
    const k = x.m.tipo === "articulo" ? x.t.referencia : x.m.clave + "|" + x.t.referencia;
    const p = mejor.get(k);
    if (!p || x.t.texto.length > p.t.texto.length) mejor.set(k, x);
  }
  const quedan = [...mejor.values()].sort((a, b) => a.m.ini - b.m.ini);
  return {
    trozos: quedan.map((x) => x.t), modo: "flujo",
    // Como en pf-ingesta-pdf, el minimo se mide sobre la cadena reconocida.
    articulos: quedan.filter((x) => x.m.tipo === "articulo").length,
    cuenta: cadena.length + extra.length, inicio: marcas[0].ini,
  };
}

// ---------------------------------------------------------------- entrada

export function trocearNorma(bruto: string, opciones: OpcionesTroceo = {}): ResultadoTroceo {
  const minimo = opciones.minimo ?? 3;
  const estilo = opciones.estiloReferencia ?? "literal";
  const fraccion = opciones.fraccionMaxima ?? null;

  const { paginas, contadas } = paginar(juntarEspaciadas(limpiarControl(bruto ?? "")));
  quitarRepetidosLineas(paginas);

  // Texto por lineas.
  const offL: Offset[] = [];
  let tL = "";
  for (const p of paginas) {
    if (tL) tL += "\n";
    offL.push({ num: p.num, ini: tL.length });
    tL += p.lineas.join("\n");
  }
  // Texto corrido, sin cabeceras ni pies por prefijo/sufijo.
  const cuerpos = quitarRepetidosFlujo(paginas.map((p) => p.lineas.join("\n").replace(/\s+/g, " ").trim()));
  const offF: Offset[] = [];
  let tF = "";
  for (let i = 0; i < paginas.length; i++) {
    offF.push({ num: paginas[i].num, ini: tF.length });
    tF += (tF ? " " : "") + cuerpos[i];
  }

  const cL = construirLineas(tL, marcasLineas(tL, estilo), offL, "lineas");
  const mF = marcasFlujo(tF, estilo);
  const cF = construirFlujo(tF, mF.articulos, mF.otras, offF);

  // Se prefiere el modo lineas, que es el preciso, salvo que el flujo encuentre
  // claramente mas articulado (texto de PDF con una linea por pagina).
  const orden = cL.articulos >= Math.max(1, 0.7 * cF.articulos) || (cF.articulos === 0 && cL.cuenta > 0)
    ? [cL, cF] : [cF, cL];

  const valido = (c: Candidato, len: number) => {
    if (c.cuenta < minimo || c.trozos.length === 0) return false;
    if (c.modo !== "flujo" && c.trozos.length < minimo) return false;
    if (fraccion !== null) {
      const mayor = c.trozos.reduce((a, x) => Math.max(a, x.texto.length), 0);
      if (mayor >= len * fraccion) return false;
    }
    return true;
  };

  let elegido: Candidato | null = null;
  for (const c of orden) if (valido(c, c.modo === "flujo" ? tF.length : tL.length)) { elegido = c; break; }
  if (!elegido) {
    // Ultimo recurso: apartados numerados "2.3.1 Titulo".
    const aps: Marca[] = [];
    let m: RegExpExecArray | null;
    RE_APARTADO_L.lastIndex = 0;
    while ((m = RE_APARTADO_L.exec(tL)) !== null) {
      aps.push({ tipo: "apartado", clave: "N:" + m[1], ref: m[1], titulo: m[2].trim() || null, ini: m.index });
    }
    const cA = construirLineas(tL, aps, offL, "apartados");
    if (valido(cA, tL.length)) elegido = cA;
  }
  if (!elegido) return { trozos: [], modo: null, paginas: contadas, cobertura: 0 };

  const base = elegido.modo === "flujo" ? tF : tL;
  const trozos = elegido.trozos;
  if (opciones.preambulo && elegido.inicio > 400) {
    trozos.unshift({ referencia: "[encabezamiento]", titulo: null, texto: base.slice(0, elegido.inicio).trim(),
      tipo: "preambulo", pagina_ini: pagDe(elegido.modo === "flujo" ? offF : offL, 0),
      pagina_fin: pagDe(elegido.modo === "flujo" ? offF : offL, elegido.inicio - 1) });
  }
  const cubierto = trozos.reduce((a, x) => a + x.texto.length, 0);
  return { trozos, modo: elegido.modo, paginas: contadas, cobertura: base.length ? cubierto / base.length : 0 };
}

// Un PDF de boletin trae VARIAS disposiciones seguidas. Se recorta la que se pidio,
// localizandola por su propio numero ("343/2006") y cortando en la siguiente cabecera
// de disposicion. Si solo hay una, devuelve el texto tal cual.
// La cabecera tiene que llevar SU NUMERO. Un "DECRETO" a secas es la palabra que
// separa el preambulo del articulado ("...de acuerdo con el Gobierno, DECRETO:"),
// y cortar ahi deja fuera la norma entera: con el Decret 343/2006 el recorte se
// quedaba en 4.297 caracteres de exposicion de motivos y cero articulos.
// El texto de un PDF llega con una linea por pagina, asi que si a principio de
// linea no aparecen dos cabeceras se buscan tambien a media linea, pero solo en
// MAYUSCULAS, que es como las compone el boletin.
// Y a principio de linea TAMBIEN solo en mayusculas (22-09): sin distinguir, en
// un texto con saltos de linea cada cita que cae a principio de linea ("Real
// decreto 1513/2005", "Decreto 397/2006") contaba como cabecera, y el Decreto
// 176/2009 de Cataluna se quedaba en 1.736 caracteres de preambulo de 245.810.
export function recortarDisposicion(t: string, denominacion: string): string {
  const num = (denominacion ?? "").match(/\b(\d{1,4}\/\d{4})\b/)?.[1];
  if (!num) return t;
  const busca = (re: RegExp) => {
    const marcas: number[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) marcas.push(m.index);
    return marcas;
  };
  let marcas = busca(/^[ \t]*(?:REAL\s+)?(?:DECRETO|DECRET|ORDEN|ORDRE|LEY|LLEI|RESOLUCI[ÓO]N|RESOLUCI[ÓO])\s*\n?\s*[A-Z]*\/?\s*\d{1,4}\/\d{4}/gm);
  if (marcas.length < 2) {
    marcas = busca(/(?<![A-Za-zÀ-ÿ])(?:REAL\s+)?(?:DECRETO|DECRET|ORDEN|ORDRE|LEY|LLEI|RESOLUCI[ÓO]N)\s+(?:[A-Z]{2,5}\/)?\d{1,4}\/\d{4}/g);
  }
  if (marcas.length < 2) return t;
  const mia = marcas.findIndex((ini) => t.slice(ini, ini + 160).includes(num));
  if (mia < 0) return t;
  const fin = mia + 1 < marcas.length ? marcas[mia + 1] : t.length;
  const trozo = t.slice(marcas[mia], fin).trim();
  return trozo.length > 500 ? trozo : t;
}
