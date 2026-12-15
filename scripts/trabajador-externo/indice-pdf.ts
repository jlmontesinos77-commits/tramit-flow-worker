// Indice de una norma sacado del propio PDF que se ve (08/12/2026).
//
// Antes el indice del visor salia de pf_articulo, lo que troceo la plataforma del
// texto extraido. Ese troceo cogia el sumario del PDF como si fueran articulos,
// convertia listas numeradas en articulos y no seguia el orden de las paginas: solo
// el 31 % de los indices casaban con el documento. Aqui el indice nace de una
// posicion real del PDF, asi que siempre va en el orden del documento y cada
// entrada tiene su marcador.
//
// Orden de preferencia:
//   1. Los marcadores propios del PDF (BOE, diarios oficiales…), si hay al menos 3.
//   2. El articulado: TITULO / CAPITULO / SECCION, «Articulo N», disposiciones,
//      anexos y preambulo, en lineas que empiezan por ellos.
//   3. Si no hay articulado (memorias, planes, estudios): sus apartados numerados
//      («4.3. OBJETO…»).
//   4. Si no hay nada de eso (planos, escaneados sin texto): una entrada por pagina.
//
// El sumario del propio documento no entra: se descartan las lineas con puntos y
// numero de pagina al final y las paginas que son casi todo encabezados; y si un
// encabezado sale dos veces, vale la ultima (la del cuerpo, no la del sumario).
// Las citas a otros articulos en mitad del texto no entran: un «Articulo N» solo
// cuenta si detras viene punto, guion, dos puntos, nada o un titulo en mayuscula,
// y los numeros tienen que ir creciendo (con vuelta a 1 si el PDF junta varias
// normas).
//
// 10/12/2026, tras repasar 526 normas al azar:
//   - Si el documento no es un articulado, o lo que saco el OCR antiguo es ruido
//     (cabeceras repetidas, lineas de sumario, numeros sueltos), el indice va por
//     paginas, con el primer renglon propio de cada una, en vez de articulos falsos.
//   - Cuando la numeracion vuelve a empezar sin un titulo o anexo que lo explique
//     (varios documentos en un PDF), cada tramo va bajo su «Parte N»; las listas
//     numeradas de dos o tres renglones que se colaban como apartados se quitan.
//   - Encabezados mas estrictos: un apartado es un titulo, no una frase; el titulo
//     se corta donde empieza el parrafo; los marcadores del PDF se parten en numero
//     y titulo y se quitan los que son parrafos o nombres de fichero.
//
// Es codigo puro, sin React ni pdf.js: lo usa el visor y lo usa la comprobacion
// de todas las normas, para que lo que se mide sea exactamente lo que se ve.

export type ItemPdf = { str: string; x: number; y: number; eol: boolean };
export type PaginaPdf = { items: ItemPdf[] } | null;
export type MarcadorPdf = { titulo: string; pagina: number | null; nivel: number };

export type EntradaIndice = {
  clave: string;
  referencia: string;
  titulo: string;
  nivel: number;
  estructural: boolean;
  pagina: number; // desde 0
  item: number; // primer trozo de texto de la linea en esa pagina (-1: principio de pagina)
};

export type IndicePdf = {
  modo: "marcadores" | "articulado" | "apartados" | "ocr" | "paginas";
  entradas: EntradaIndice[];
  sinTexto: boolean;
  // 13/12 (Jose: «los que tengan algún fallo, que lo digan con una nota»): fallos
  // conocidos del indice de este documento, en frases para el lector del visor.
  avisos?: string[];
};

type Linea = { texto: string; pagina: number; item: number };

// ------------------------------------------------------------------ lineas

export function lineasDePagina(p: PaginaPdf, pagina: number): Linea[] {
  if (!p) return [];
  const res: Linea[] = [];
  let actual: { partes: string[]; item: number; y: number } | null = null;
  const cerrar = () => {
    if (!actual) return;
    const texto = actual.partes.join("").replace(/\s+/g, " ").trim();
    if (texto) res.push({ texto, pagina, item: actual.item });
    actual = null;
  };
  p.items.forEach((it, i) => {
    if (actual && Math.abs(it.y - actual.y) > 2.5) cerrar();
    if (!actual) actual = { partes: [], item: i, y: it.y };
    if (actual.partes.length && it.str && !/^\s/.test(it.str) && !/\s$/.test(actual.partes[actual.partes.length - 1])) {
      actual.partes.push(" ");
    }
    actual.partes.push(it.str);
    if (it.eol) cerrar();
  });
  cerrar();
  return res;
}

// ------------------------------------------------------------------ patrones

const ORDINALES: Record<string, number> = {
  primero: 1, primer: 1, segundo: 2, tercero: 3, tercer: 3, cuarto: 4, quinto: 5, sexto: 6,
  septimo: 7, setimo: 7, octavo: 8, noveno: 9, decimo: 10, undecimo: 11, duodecimo: 12,
  decimotercero: 13, decimocuarto: 14, decimoquinto: 15, decimosexto: 16, decimoseptimo: 17,
  decimoctavo: 18, decimonoveno: 19, vigesimo: 20, unico: 1,
  segon: 2, quart: 4, cinque: 5, sise: 6, sete: 7, vuite: 8, nove: 9, dese: 10, unic: 1,
  primeiro: 1, terceiro: 3,
};

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

// Linea de sumario: «Articulo 5. Objeto ........ 12» o «… 12» con mucho hueco.
const SUMARIO = /(\.{4,}|…{2,}|_{4,}|·{4,}|\s{4,})\s*\d{1,4}\s*$|\s\.\s?\.\s?\.\s?\.[\s.]*\d{1,4}\s*$/;

const ESTRUCTURA =
  /^(LIBRO|LLIBRE|PARTE|PART|T[IÍ]TULO|T[IÍ]TOL|CAP[IÍ]TULO|CAP[IÍ]TOL|SECCI[OÓ]N?|SUBSECCI[OÓ]N?|Libro|Llibre|Parte|Part|T[ií]tulo|T[ií]tol|Cap[ií]tulo|Cap[ií]tol|Secci[oó]n?|Subsecci[oó]n?)\s+([IVXLCDM]+\b|\d+\.?\s?[ºª°]?|[A-Za-zÁÉÍÓÚáéíóú]+(?:\s|$|\.))/;
const NIVEL_ESTRUCTURA: Record<string, number> = {
  libro: 0, llibre: 0, parte: 0, part: 0, titulo: 0, titol: 0, capitulo: 1, capitol: 1,
  seccion: 2, seccio: 2, subseccion: 3, subseccio: 3,
};

const ARTICULO =
  /^(?:ART[IÍ]CULO|Art[ií]culo|ARTICLE|Article|ARTIGO|Artigo|ARTIKULUA|Artikulua|ART\s?\.|Art\s?\.|Art[ºo°]\.?|ARTº|ART(?=\s+\d)|Art(?=\s+\d))\s*(?:\.\s*(?=\d))?(\d+(?:[.\-]\d+)*|[A-Za-zÁÉÍÓÚáéíóú]+)\s*(?:[ºo°ª]\.?)?\s*(?:(bis|ter|qu[aá]ter|quinquies|sexies)\b)?\s*(.*)$/;

const OTROS =
  /^(Disposici[oó]n\s+(?:adicional|transitoria|derogatoria|final)\b.*|DISPOSICI[OÓ]N\s+(?:ADICIONAL|TRANSITORIA|DEROGATORIA|FINAL)\b.*|DISPOSICIONES\s+(?:ADICIONALES|TRANSITORIAS|DEROGATORIAS|FINALES)\b.*|Disposiciones\s+(?:adicionales|transitorias|derogatorias|finales)\b.*|Disposici[oó]\s+(?:addicional|transit[oò]ria|derogat[oò]ria|final)\b.*|DISPOSICI[OÓ]\s+(?:ADDICIONAL|TRANSIT[OÒ]RIA|DEROGAT[OÒ]RIA|FINAL)\b.*|ANEXO\b.*|ANNEX\b.*|Anexo\s+[IVXLC\d]+\b.*|Annex\s+[IVXLC\d]+\b.*|PRE[AÁ]MBULO\b.*|PRE[AÀ]MBUL\b.*|Pre[aá]mbulo\s*$|Pre[aà]mbul\s*$|EXPOSICI[OÓ]N DE MOTIVOS\b.*|Exposici[oó]n de motivos\s*$)/;

const APARTADO = /^(\d{1,2}(?:\.\d{1,2}){0,3})\.?[\s.\-–—)]+([A-ZÁÉÍÓÚÑÜ¿«"][^]{2,})$/;

function mayusculas(s: string): number {
  const letras = s.replace(/[^A-Za-zÁÉÍÓÚÑÜáéíóúñü]/g, "");
  if (!letras) return 0;
  return letras.replace(/[^A-ZÁÉÍÓÚÑÜ]/g, "").length / letras.length;
}

// Clave para reconocer el mismo encabezado en el sumario y en el cuerpo: numero y
// principio del titulo. Con el titulo, un «1. DEFINICION» de mas adelante no se
// come al «1. ANTECEDENTES» del principio.
function claveCon(ref: string, titulo: string): string {
  const t = sinTildes(titulo.toLowerCase()).replace(/[^a-z0-9]/g, "").slice(0, 20);
  return sinTildes(ref.toLowerCase()).replace(/\s+/g, " ").trim() + "|" + t;
}

function numeroArticulo(n: string): number | null {
  const d = n.match(/^\d+/);
  if (d) return Number(d[0]);
  const o = ORDINALES[sinTildes(n.toLowerCase())];
  return o ?? null;
}

// Un titulo que se puede leer: alguna palabra de verdad y poco ruido de OCR.
const LETRA = "A-Za-zÁÉÍÓÚÀÈÒÜÏÑÇáéíóúàèòüïñç";
export function legible(t: string): boolean {
  const s = t.trim();
  if (!s) return false;
  if (!new RegExp(`[${LETRA}]*[AEIOUÁÉÍÓÚÀÈÒaeiouáéíóúàèò][${LETRA}]*`).test(s)) return false;
  const palabras = s.split(/\s+/).filter((w) => new RegExp(`[${LETRA}]`).test(w));
  const letras = (w: string) => w.replace(new RegExp(`[^${LETRA}]`, "g"), "").length;
  const conVocal = (w: string) => /[AEIOUÁÉÍÓÚÀÈÒaeiouáéíóúàèò]/.test(w);
  if (!palabras.some((w) => letras(w) >= 4 && conVocal(w)) && palabras.filter((w) => letras(w) >= 3 && conVocal(w)).length < 2) return false;
  const sueltas = palabras.filter((w) => w.replace(new RegExp(`[^${LETRA}]`, "g"), "").length <= 1).length;
  if (palabras.length >= 4 && sueltas / palabras.length > 0.4) return false;
  const ruido = (s.match(/[~|=_¬^`{}<>\\#*¡!?¿;]/g) ?? []).length;
  return ruido / s.length <= 0.12;
}

// Titulo sin el ruido del final (sellos y firmas que el OCR pega al renglon) y sin
// el principio del parrafo cuando viene en la misma linea («Objeto.- El presente…»).
export function tituloLimpio(t: string): string {
  let s = t.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/^[\s|~=¬»«—–\-.,:;\]\[)(]+(?=\S)/, "");
  s = s.replace(/^["“”'’]\s+/, "");
  s = s.replace(/(\s[~|=¬]+|[~|=¬]+\s|\s[—–]{2,}).*$/, "");
  const corte = s.search(new RegExp(`(?<=[${LETRA})]{3})\\.\\s?[-–—]\\s|(?<=[${LETRA})]{3})\\.\\s+(?=[A-ZÁÉÍÓÚ¿][a-záéíóúñ]+\\s)`));
  if (corte >= 3) s = s.slice(0, corte);
  return s.replace(/\.\s+\S{1,2}$/, "").replace(/[\s.:\-–—|]+$/, "").trim();
}

// Frase y no titulo: empieza como una oracion y es larga, o se queda a medias.
const FRASE = /^(El|La|Los|Las|Un|Una|Unos|Unas|Se|Si|En|Cuando|Para|Por|Como|Cualquier|Todo|Toda|Todos|Todas|Sin|No|Queda|Quedan|Ser[áa]n?|Deber[áa]n?|Podr[áa]n?|Els|Les|Qualsevol|Quan|Per|Tot|Tots|Aquest|Aquesta|Este|Esta|Estos|Estas|Dicho|Dicha|Ning[uú]n|Ninguna|Cada|Una vegada|Pel que)\s/;
const A_MEDIAS = /\s(de|del|la|el|los|las|que|y|e|o|u|en|a|al|con|por|para|un|una|se|su|sus|i|amb|els|les|dels|pel|per|lo|como|sobre|entre|seg[uú]n)$/i;
function esFrase(titulo: string): boolean {
  const n = titulo.split(/\s+/).length;
  if (A_MEDIAS.test(titulo)) return true;
  return n > 6 && FRASE.test(titulo);
}

type Candidato = Linea & {
  tipo: "estructura" | "articulo" | "otro" | "apartado";
  referencia: string;
  titulo: string;
  nivel: number;
  num?: number | null;
  nums?: number[];
  clave: string;
};

// Puntos guia de sumario aunque el numero de pagina vaya en otra linea.
const PUNTOS_GUIA = /\.{5,}|(?:\.\s){4,}|…{2,}|_{5,}/;

function candidato(l: Linea): Candidato | null {
  const t = l.texto;
  if (t.length > 220) return null;
  if (PUNTOS_GUIA.test(t)) return null;
  let m = t.match(ESTRUCTURA);
  if (m) {
    const resto = t.slice(m[0].length).trim();
    // «Capitulo de gastos…» no es un capitulo: detras del nombre va un numero romano,
    // una cifra, un ordinal o PRELIMINAR/UNICO.
    const val = m[2].trim().replace(/\.$/, "");
    if (/^[A-Za-zÁÉÍÓÚáéíóú]+$/.test(val) && !/^[IVXLCDM]+$/.test(val) && ORDINALES[sinTildes(val.toLowerCase())] === undefined && !/^preliminar$/i.test(val)) {
      return null;
    }
    // Cita en mitad de un parrafo («Titulo II, Capitulo 2, de esta norma»).
    if (resto && !/^[.\-–—:)|]/.test(resto) && !/^[A-ZÁÉÍÓÚÑ¿«"\d]/.test(resto)) return null;
    const tipoE = sinTildes(m[1].toLowerCase());
    return {
      ...l, tipo: "estructura", referencia: `${m[1]} ${val}`.replace(/\s+/g, " "),
      titulo: tituloLimpio(resto), nivel: NIVEL_ESTRUCTURA[tipoE] ?? 1,
      clave: claveCon(`${tipoE} ${val}`, resto),
    };
  }
  m = t.match(ARTICULO);
  if (m) {
    m[1] = m[1].replace(/\s+/g, "");
    const num = numeroArticulo(m[1]);
    if (num === null) return null;
    const resto = (m[3] ?? "").trim();
    // Cita en mitad de un parrafo («articulo 5 de la Ley…»): no es un encabezado.
    // 12/12: «Art. 10, Calificación del suelo» (coma y titulo en mayuscula) tambien es encabezado.
    if (resto && !/^[.\-–—:)|]/.test(resto) && !/^[A-ZÁÉÍÓÚÑ¿«"]/.test(resto) && !/^,\s*[A-ZÁÉÍÓÚÑ]/.test(resto)) return null;
    if (/^(de|del|y|o|en|a)\b/i.test(resto)) return null;
    // Se respeta la lengua del documento: «Article 5» (ca/val), «Artigo 5» (gl).
    const palabra = /^article/i.test(t) ? "Article" : /^artigo/i.test(t) ? "Artigo" : /^artikulua/i.test(t) ? "Artikulua" : "Artículo";
    const ref = `${palabra} ${m[1]}${m[2] ? " " + m[2] : ""}`;
    return {
      ...l, tipo: "articulo", referencia: ref, titulo: tituloLimpio(resto), nivel: 2, num,
      nums: /^\d/.test(m[1]) ? m[1].split(/[.\-]/).filter(Boolean).map(Number) : [num],
      clave: sinTildes(`art ${m[1]} ${m[2] ?? ""}`.toLowerCase()).trim(),
    };
  }
  m = t.match(OTROS);
  if (m) {
    const an = t.match(/^(ANEXO|Anexo|ANNEX|Annex)(\s+(?:[IVXLC]+|\d+|[A-Z])\b)?\s*[.:\-–—]*\s*(.*)$/);
    if (an) {
      const resto = an[3].trim();
      // «Anexo II y IV, para la declaracion…»: una cita que empieza renglon.
      if (/^[,;]/.test(resto) || /^(y|e|o|i|de|del|que|en|para|al|a|se|con)\b/.test(resto) || /^[a-záéíóúñ]/.test(resto) || /[a-záéíóúñ]-$/.test(resto)) return null;
      const ref = `${an[1]}${an[2] ?? ""}`.replace(/\s+/g, " ");
      return { ...l, tipo: "otro", referencia: ref, titulo: tituloLimpio(resto).slice(0, 160), nivel: 1, clave: claveCon(ref, resto) };
    }
    const partes = t.split(/[.\-–—:]\s+/);
    return {
      ...l, tipo: "otro", referencia: partes[0].slice(0, 80), titulo: partes.slice(1).join(". ").slice(0, 160), nivel: 1,
      clave: claveCon(partes[0], partes.slice(1).join(" ")),
    };
  }
  m = t.match(APARTADO);
  if (m && t.length <= 140) {
    const titulo = tituloLimpio(m[2]);
    if (titulo.length < 3 || !legible(titulo)) return null;
    if (/\d[.,]\d{2}(\s*(€|euros?|ptas?|%))?\s*\W*$/i.test(titulo)) return null; // fila de una tabla de importes
    // Un apartado es un titulo: en mayusculas, o corto y que no es una frase.
    const esTitulo = mayusculas(titulo) >= 0.7 || (titulo.length <= 80 && !/[,;]$/.test(titulo) && titulo.split(" ").length <= 10 && !esFrase(titulo));
    if (!esTitulo) return null;
    if (/^[,;]/.test(titulo)) return null;
    if (/^\d{4}$/.test(m[1])) return null; // un año
    const prof = m[1].split(".").length;
    return {
      ...l, tipo: "apartado", referencia: m[1], titulo, nivel: prof - 1,
      clave: claveCon(`ap ${m[1]}`, titulo),
    };
  }
  return null;
}

// Renglones de sumario con puntos guia y numero de pagina. Si una pagina trae cinco o
// mas y sus numeros van en orden (son paginas, no importes de una tabla de tarifas),
// todo lo que hay hasta el ultimo de ellos es sumario, tambien los renglones sin puntos.
// Devuelve la posicion de ese ultimo renglon, o -1.
const GUIA_CON_PAGINA = /(?:\.{4,}|…{2,}|_{4,}|·{4,}|(?:\.\s){4,})\s*(\d{1,4})\s*$/;
function finDeSumario(lineas: Linea[], paginas: number): number {
  const guias: { i: number; n: number }[] = [];
  lineas.forEach((l, i) => {
    const m = l.texto.match(GUIA_CON_PAGINA);
    if (m) guias.push({ i, n: Number(m[1]) });
  });
  if (guias.length < 5) return -1;
  if (guias.some((g) => g.n > paginas + 20)) return -1;
  let enOrden = 0;
  for (let k = 1; k < guias.length; k++) if (guias[k].n >= guias[k - 1].n) enOrden++;
  if (enOrden < (guias.length - 1) * 0.9) return -1;
  return guias[guias.length - 1].i;
}

// Las paginas de sumario: muchas lineas y casi todas encabezados, o muchas con
// numero de pagina al final.
function esPaginaSumario(lineas: Linea[], cands: Candidato[]): boolean {
  if (lineas.length < 6) return false;
  const conNumero = lineas.filter((l) => /\s\d{1,4}\s*$/.test(l.texto)).length;
  if (conNumero >= 6 && conNumero / lineas.length >= 0.4) return true;
  if (/^\s*(INDICE|ÍNDICE|SUMARIO|Índice|Indice|Sumario)\b/.test(lineas.slice(0, 4).map((l) => l.texto).join(" "))) return true;
  // Una pagina con encabezados de tres capitulos distintos («1.2», «3.4», «6») es
  // un sumario: en el cuerpo no caben.
  const aps = cands.filter((c) => c.tipo === "apartado");
  // (y casi sin texto entre ellos: en el cuerpo cada apartado trae sus parrafos).
  const letras = lineas.reduce((s, l) => s + l.texto.length, 0);
  if (aps.length >= 5 && new Set(aps.map((c) => c.referencia.split(".")[0])).size >= 3 && letras / aps.length < 250) return true;
  return cands.length >= 8 && cands.length / lineas.length >= 0.55;
}

// Subsecuencia creciente mas larga (por posicion en el documento) de los numeros de
// articulo, por tramos que vuelven a 1 (varias normas en un mismo PDF).
function articulosCoherentes(arts: Candidato[]): Set<Candidato> {
  const tramos: Candidato[][] = [];
  let tramo: Candidato[] = [];
  for (const a of arts) {
    if (a.num === 1 && tramo.length >= 3 && tramo.some((x) => (x.num ?? 0) >= 3)) {
      tramos.push(tramo);
      tramo = [];
    }
    tramo.push(a);
  }
  if (tramo.length) tramos.push(tramo);
  const quedan = new Set<Candidato>();
  for (const t of tramos) {
    // LIS no estricta (bis/ter repiten numero). O(n log n) con reconstruccion.
    // Se comparan numero a numero: «1.2.9» va antes que «1.3.1».
    const colas: number[][] = [];
    const idxCola: number[] = [];
    const previo: number[] = new Array(t.length).fill(-1);
    t.forEach((a, i) => {
      const v = a.nums ?? [a.num ?? 0];
      let lo = 0, hi = colas.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (menorIgual(colas[mid], v)) lo = mid + 1; else hi = mid;
      }
      colas[lo] = v;
      idxCola[lo] = i;
      previo[i] = lo > 0 ? idxCola[lo - 1] : -1;
    });
    let k = colas.length ? idxCola[colas.length - 1] : -1;
    while (k >= 0) {
      quedan.add(t[k]);
      k = previo[k];
    }
  }
  return quedan;
}

// Lo mismo para los apartados numerados: «1», «1.2», «2», «3.1»… en orden de
// documento. Se queda la subsecuencia mas larga que va creciendo (comparando numero
// a numero), por tramos que vuelven a «1» (memoria + normas en el mismo PDF).
function numeros(ref: string): number[] {
  return ref.split(".").map((x) => Number(x));
}
function menorIgual(a: number[], b: number[]): boolean {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return a.length <= b.length;
}
function apartadosCoherentes(aps: Candidato[]): Candidato[] {
  const tramos: Candidato[][] = [];
  let tramo: Candidato[] = [];
  for (const a of aps) {
    const v = numeros(a.referencia);
    if (v.length === 1 && v[0] === 1 && tramo.length >= 3 && tramo.some((x) => numeros(x.referencia)[0] >= 2)) {
      tramos.push(tramo);
      tramo = [];
    }
    tramo.push(a);
  }
  if (tramo.length) tramos.push(tramo);
  // Un tramo cuyos numeros vuelven a salir en un tramo posterior era el sumario (o
  // un resumen) del documento: fuera.
  // Se compara numero y principio del titulo: dos documentos seguidos pueden tener
  // los dos su «1», «2», «3», pero no con los mismos titulos.
  const refs = tramos.map((t) => new Set(t.map((x) => x.clave)));
  const validos = tramos.filter((t, i) => {
    // El primer tramo que no empieza por «1» y al que siguen otros es un trozo de
    // sumario («7, 7.1, 8» en la pagina 3 y el cuerpo desde «1» en la 6).
    if (i === 0 && tramos.length > 1 && numeros(t[0].referencia)[0] > 1) return false;
    const r = refs[i];
    return !refs.slice(i + 1).some((o) => [...r].filter((x) => o.has(x)).length >= Math.max(2, r.size * 0.5));
  });
  const quedan = new Set<Candidato>();
  for (const t of validos) {
    // LIS O(n^2) con tope: los tramos de apartados son cortos.
    const m = Math.min(t.length, 1500);
    const largo = new Array(m).fill(1);
    const previo = new Array(m).fill(-1);
    const v = t.slice(0, m).map((x) => numeros(x.referencia));
    let mejor = 0;
    for (let i = 0; i < m; i++) {
      for (let j = Math.max(0, i - 400); j < i; j++) {
        if (largo[j] + 1 > largo[i] && menorIgual(v[j], v[i])) {
          largo[i] = largo[j] + 1;
          previo[i] = j;
        }
      }
      if (largo[i] > largo[mejor]) mejor = i;
    }
    for (let k = m ? mejor : -1; k >= 0; k = previo[k]) quedan.add(t[k]);
  }
  return aps.filter((a) => quedan.has(a));
}

// Los apartados de un documento van seguidos: «1, 2, 3…», quiza falta alguno. Una
// cuenta «1, 7, 45, 77, 93» no son apartados: son numeros sueltos del texto (cotas,
// escalas, paginas) que empiezan renglon, tipico de la capa de texto de un escaneado.
// Se queda la cadena mas larga en la que el primer numero no salta mas de 3.
function sinSaltos(aps: Candidato[]): Candidato[] {
  const m = Math.min(aps.length, 1500);
  if (m < 2) return aps;
  const v = aps.slice(0, m).map((a) => numeros(a.referencia)[0]);
  const largo = new Array(m).fill(1);
  const previo = new Array(m).fill(-1);
  let mejor = 0;
  for (let i = 0; i < m; i++) {
    for (let j = Math.max(0, i - 400); j < i; j++) {
      const paso = v[i] - v[j];
      // (volver a «1» es otro documento del mismo PDF: no es un salto)
      if ((paso >= 0 && paso <= 3) || (v[i] <= 1 && v[j] > 1)) {
        if (largo[j] + 1 > largo[i]) { largo[i] = largo[j] + 1; previo[i] = j; }
      }
    }
    if (largo[i] > largo[mejor]) mejor = i;
  }
  const quedan = new Set<Candidato>();
  for (let k = mejor; k >= 0; k = previo[k]) quedan.add(aps[k]);
  return aps.filter((a, i) => i >= m || quedan.has(a));
}

// «TITULO III» suelto antes del «TITULO II» (una cita que empieza linea): los
// titulos y libros tienen que ir creciendo; se quitan los que no.
function romano(v: string): number | null {
  if (/^\d+/.test(v)) return parseInt(v, 10);
  const o = ORDINALES[sinTildes(v.toLowerCase())];
  if (o !== undefined) return o;
  if (/^preliminar$/i.test(v)) return 0;
  const R: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  const u = v.toUpperCase();
  if (!/^[IVXLCDM]+$/.test(u)) return null;
  let t = 0;
  for (let i = 0; i < u.length; i++) {
    const a = R[u[i]], b = R[u[i + 1]] ?? 0;
    t += a < b ? -a : a;
  }
  return t;
}
function titulosEnOrden(c: Candidato[]): Candidato[] {
  const tops = c.filter((x) => x.tipo === "estructura" && x.nivel === 0);
  if (tops.length < 3) return c;
  const nums = tops.map((x) => romano(x.referencia.split(" ").slice(1).join(" ").replace(/[.ºª°]/g, "").trim()) ?? -1);
  const largo = nums.map(() => 1);
  const previo = nums.map(() => -1);
  let mejor = 0;
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < i; j++) {
      if (nums[j] < nums[i] && largo[j] + 1 > largo[i]) {
        largo[i] = largo[j] + 1;
        previo[i] = j;
      }
    }
    if (largo[i] > largo[mejor]) mejor = i;
  }
  // Varias normas en un PDF vuelven a empezar: solo se aplica si la secuencia buena
  // cubre casi todo.
  if (largo[mejor] < tops.length * 0.6) return c;
  const quedan = new Set<Candidato>();
  for (let k = mejor; k >= 0; k = previo[k]) quedan.add(tops[k]);
  return c.filter((x) => !(x.tipo === "estructura" && x.nivel === 0) || quedan.has(x));
}

// Lo mismo para titulos, capitulos y secciones, pero un «Capitulo I. Disposiciones
// generales» que vuelve a salir bajo otro titulo no es el del sumario: es otro
// capitulo. Solo es repeticion si en medio no hay un encabezado de mas rango.
function deduplicarEstructura(c: Candidato[]): Candidato[] {
  // La clave lleva la del encabezado de mas rango del que cuelga: el «Capitulo I»
  // del Titulo II del sumario y el del cuerpo son el mismo; el del Titulo III, otro.
  const padres: (string | undefined)[] = [];
  const claves = c.map((x) => {
    if (x.tipo !== "estructura") return x.clave;
    padres.length = x.nivel;
    const padre = [...padres].reverse().find((k) => k !== undefined) ?? "";
    padres[x.nivel] = x.clave;
    return x.clave + "@" + padre;
  });
  const ultima = new Map<string, number>();
  claves.forEach((k, i) => ultima.set(k, i));
  return c.filter((_, i) => ultima.get(claves[i]) === i);
}

function deduplicarUltima(c: Candidato[]): Candidato[] {
  const ultima = new Map<string, number>();
  c.forEach((x, i) => ultima.set(x.clave, i));
  return c.filter((x, i) => ultima.get(x.clave) === i);
}

function aEntrada(c: Candidato, estructural: boolean): EntradaIndice {
  return {
    clave: `${c.pagina}-${c.item}`,
    referencia: c.referencia,
    titulo: c.titulo.slice(0, 160),
    nivel: c.nivel,
    estructural,
    pagina: c.pagina,
    item: c.item,
  };
}

// ------------------------------------------------------------------ indice

// Articulo que ya saco el OCR de la norma (pf_articulo con origen «ocr»): trae su
// pagina, que es lo unico que se puede usar en un PDF escaneado sin capa de texto.
export type ArticuloOcr = { referencia: string | null; titulo: string | null; pagina_ini: number | null; orden: number | null };

export function indiceDesdePdf(paginas: PaginaPdf[], marcadores: MarcadorPdf[] = [], ocr: ArticuloOcr[] = []): IndicePdf {
  const r = indiceSinAvisos(paginas, marcadores, ocr);
  const avisos = avisosDelIndice(r, ocr);
  return avisos.length ? { ...r, avisos } : r;
}

// 13/12 (Jose: «los que tengan algún fallo, que lo digan con una nota»). Lo que el
// indice sabe que no ha salido bien, dicho en una frase:
//  - articulos que la base conoce y el indice no localiza en el PDF;
//  - el mismo rotulo dos o mas veces bajo el mismo padre;
//  - articulos que van hacia atras sin que la numeracion vuelva a empezar;
//  - titulos ilegibles (capa de texto o OCR malo);
//  - norma con articulado en la base cuyo indice va por paginas.
const NUM_REF = /^(?:art[ií]culo|article|artigo|artikulua|art)\s*\.?\s*(\d+)/i;
export function avisosDelIndice(r: IndicePdf, base: ArticuloOcr[]): string[] {
  const avisos: string[] = [];
  const nums = (lista: (string | null)[]) => new Set(lista.map((t) => (t ?? "").trim().match(NUM_REF)).filter(Boolean).map((m) => Number((m as RegExpMatchArray)[1])));
  const deBase = nums(base.map((a) => a.referencia));
  const enIndice = nums(r.entradas.map((e) => e.referencia));
  if (r.modo === "paginas") {
    if (deBase.size >= 3) avisos.push(`La norma tiene ${deBase.size} artículos, pero en este PDF no se pueden localizar: el índice va por páginas.`);
  } else if (deBase.size >= 3 && enIndice.size >= 3) {
    const faltan = [...deBase].filter((n) => !enIndice.has(n)).sort((a, b) => a - b);
    if (faltan.length) {
      const ej = faltan.slice(0, 5).join(", ") + (faltan.length > 5 ? "…" : "");
      avisos.push(faltan.length === 1
        ? `El artículo ${ej}, registrado en esta norma, no se localiza en el PDF y falta en el índice.`
        : `${faltan.length} artículos registrados en esta norma no se localizan en el PDF y faltan en el índice (${ej}).`);
    }
  }
  // repetidas bajo el mismo padre y orden de los articulos, por tramos (cada parte «g…» empieza de nuevo)
  let repetidas = 0;
  let atras = 0;
  let vistos = new Map<string, number>();
  let ultimo = -1;
  const pila: EntradaIndice[] = [];
  // fuera de sitio: articulo que apunta a una pagina anterior a la de otro de numero
  // menor (p. ej. el sumario: «Articulo 18» en la pag. 2 y «Articulo 1» en la 7).
  // Por tramos; si salen muchos es que la numeracion vuelve a empezar y no se cuenta.
  let tramo: { n: number; p: number }[] = [];
  let fueraDeSitio = 0;
  const cerrarTramo = () => {
    const malos = tramo.filter((a) => tramo.some((b) => b.n < a.n && b.p > a.p)).length;
    if (malos && malos <= Math.max(1, tramo.length * 0.3)) fueraDeSitio += malos;
    tramo = [];
  };
  for (const e of r.entradas) {
    if (e.clave.startsWith("g")) { vistos = new Map(); ultimo = -1; pila.length = 0; cerrarTramo(); continue; }
    while (pila.length && pila[pila.length - 1].nivel >= e.nivel) pila.pop();
    const ref = sinTildes(e.referencia.toLowerCase()).replace(/\s+/g, " ").trim();
    if (ref && r.modo !== "paginas") {
      const k = `${pila.length ? pila[pila.length - 1].clave : ""}|${e.nivel}|${ref}`;
      const n = (vistos.get(k) ?? 0) + 1;
      vistos.set(k, n);
      if (n === 2) repetidas++;
    }
    pila.push(e);
    const m = e.referencia.trim().match(NUM_REF);
    if (m) {
      const n = Number(m[1]);
      if (ultimo >= 0 && n < ultimo && n !== 1) atras++;
      ultimo = n;
      tramo.push({ n, p: e.pagina });
    }
  }
  cerrarTramo();
  if (fueraDeSitio) avisos.push(fueraDeSitio === 1
    ? "Un artículo del índice lleva a una página que no es la suya (seguramente la del sumario)."
    : `${fueraDeSitio} artículos del índice llevan a una página que no es la suya (seguramente la del sumario).`);
  if (repetidas) avisos.push(repetidas === 1
    ? "Una referencia sale dos veces en el índice: el documento la repite o se leyó dos veces."
    : `${repetidas} referencias salen repetidas en el índice: el documento las repite o se leyeron dos veces.`);
  if (atras) avisos.push(atras === 1
    ? "Un artículo no sigue el orden de la numeración: revisa su posición en el documento."
    : `${atras} artículos no siguen el orden de la numeración: revisa su posición en el documento.`);
  const ilegibles = r.entradas.filter((e) => e.titulo.trim().length >= 6 && !legible(e.titulo)).length;
  if (ilegibles && ilegibles >= Math.max(2, r.entradas.length * 0.05)) avisos.push(`${ilegibles} títulos del índice se leen mal (capa de texto o escaneo de mala calidad).`);
  return avisos;
}

const ETIQUETA_PDF = /^(?:bookmark\s*\d*|table|tbody|thead|tfoot|tr|td|th|p|span|figure|l|li|lbl|lbody|sect|part|div|document|toc|toci|link|h[1-6]?|annot|form|note|reference|caption|blockquote|nonstruct|private|artifact)$/i;

function indiceSinAvisos(paginas: PaginaPdf[], marcadores: MarcadorPdf[] = [], ocr: ArticuloOcr[] = []): IndicePdf {
  const porPagina = paginas.map((p, i) => lineasDePagina(p, i));
  // 14/12: marcadores que no son rotulos sino etiquetas internas del PDF («Table»,
  // «TR», «bookmark12»): no dicen nada y no llevan a ningun renglon. Se quitan; si no
  // queda indice de marcadores, sale del texto como en cualquier PDF sin ellos.
  const utiles = marcadores.filter((m) => !ETIQUETA_PDF.test((m.titulo ?? "").trim()));
  let r = indiceSoloPdf(porPagina, utiles.length === marcadores.length ? marcadores : utiles);
  if (r.modo !== "paginas") {
    // Numeracion que vuelve a empezar: cada tramo bajo su parte; listas fuera.
    const pulidas = agruparPartes(r.entradas, (p, item) => rotuloEncima(porPagina[p] ?? [], item));
    r = pulidas.filter((e) => !e.clave.startsWith("g")).length >= 3 ? { ...r, entradas: pulidas } : indicePorPaginas(titulosDePagina(porPagina, pulidas), r.sinTexto);
  }
  // 12/12: articulos que la base ya conoce (con su pagina) y que el PDF no dio.
  // 13/12 (Jose: «si sobra, se quita; si falta, se inserta»): un articulo que apunta a
  // una pagina anterior a la de otro de numero menor (la del sumario) se quita y se
  // busca su rotulo donde le toca, entre el articulo anterior y el siguiente.
  if (r.modo === "articulado") r = { ...r, entradas: recolocarFueraDeSitio(r.entradas, ocr, porPagina) };
  // 12/12: rotulos repetidos bajo el mismo padre (listas, «Capitulo 6» + «1 Objeto»,
  // la linea del sumario y la del cuerpo, cabeceras sin titulo).
  if (r.modo === "articulado" || r.modo === "apartados") r = { ...r, entradas: limpiarRepetidas(r.entradas) };
  // 15/12: indice por apartados o por marcadores sin articulos, y la base conoce el
  // articulado con su pagina (Sevilla, Santander, Benlloch…: 579 normas, 14.000
  // articulos fuera). Se buscan sus rotulos en el PDF; los que estan, entran.
  if ((r.modo === "apartados" || r.modo === "marcadores") && ocr.length) r = articuladoDesdeBase(r, ocr, porPagina);
  // Escaneado sin texto: si el OCR de la norma ya saco sus articulos con su pagina,
  // el indice son esos articulos (el salto va a su pagina; dentro de la pagina no se
  // sabe donde, porque el PDF no tiene texto). Solo si lo que saco es un articulado
  // de verdad: si es ruido o una fila por pagina, el indice va por paginas, con el
  // primer renglon de cada una cuando el OCR lo leyo bien.
  // 12/12: tambien con texto. Si el PDF no da articulado pero la base ya tiene
  // los articulos de la norma con su pagina, el indice son esos articulos.
  if (r.modo === "paginas") {
    const filas = ocr.filter((a) => !ES_FILA_PAGINA.test((a.referencia ?? "").trim()));
    const deOcr = ocrFiable(indiceDesdeOcr(filas, paginas.length));
    if (deOcr) return { modo: "ocr", sinTexto: r.sinTexto, entradas: agruparPartes(deOcr, () => "") };
  }
  if (r.modo === "paginas" && r.sinTexto) {
    const dePagina: string[] = new Array(paginas.length).fill("");
    const candidatas: string[][] = dePagina.map(() => []);
    for (const a of ocr) {
      const m = (a.referencia ?? "").trim().match(ES_FILA_PAGINA);
      const pag = a.pagina_ini ?? (m ? Number(m[1]) : null);
      if (!m || !pag || pag < 1 || pag > paginas.length) continue;
      const t = tituloLimpio(a.titulo ?? "");
      if (t.length >= 6 && legible(t)) candidatas[pag - 1].push(t);
    }
    return indicePorPaginas(sinCabeceras(candidatas), true);
  }
  if (r.modo === "marcadores" || r.modo === "articulado" || r.modo === "apartados") r = { ...r, entradas: situarEnSuRotulo(r.entradas, porPagina) };
  return r;
}

// 13/12 (Jose: «que todos los links lleven a su destino»). Entradas que saben su
// pagina pero no su renglon (el salto iba al principio de la pagina):
//  1. se busca su rotulo en la pagina, entre la entrada anterior y la siguiente que
//     ya tienen sitio (rotulo en dos renglones, «CAPITULO II» / «Aspectos generales»);
//  2. un grupo sin texto propio («[Disposiciones adicionales]» del BOE, «Parte 2»)
//     va adonde va su primera entrada.
// Lo que no se encuentra (firma, preambulo, capa de texto mala) sigue yendo a su pagina.
const normE = (t: string) => sinTildes(t.toLowerCase()).replace(/[^a-z0-9]+/g, " ").trim();
const FIRMA = /^(?:Dad[oa]\s+en\s+|En\s+)?[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚáéíóúñ' ]{2,40},\s*(?:a\s+|el\s+)?\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}/;
// 14/12: marcadores que apuntan todos a una pagina que no es la suya (un PDF que es
// un trozo de otro mayor y conserva los marcadores del original, corridos unas
// paginas). Si la mayoria de los rotulos no esta en su pagina pero aparecen, en orden,
// unas paginas mas alla y siempre con el mismo desfase, se llevan a donde estan.
const SUMARIO_LINEA = /(?:\.\s?){4,}\s*\d+\s*$/;
function paginasDesplazadas(res: EntradaIndice[], porPagina: Linea[][]): void {
  const est = res.filter((e) => e.clave.startsWith("m") && /^(?:art|cap|tit|sec|disposi|anex|annex)/.test(normE(e.referencia)));
  if (est.length < 5) return;
  const texto = (e: EntradaIndice) => `${e.referencia} ${e.titulo}`.trim();
  const fuera = est.filter((e) => e.item < 0 && lineaDelTitulo(porPagina[e.pagina] ?? [], texto(e)) < 0);
  if (fuera.length < est.length * 0.6) return;
  const limpias = porPagina.map((ls) => ls.filter((l) => !SUMARIO_LINEA.test(l.texto)));
  const halladas = new Map<EntradaIndice, { pagina: number; item: number }>();
  let p = 0, it = -1;
  for (const e of est) {
    const fin = halladas.size ? Math.min(limpias.length, p + 40) : limpias.length;
    for (let q = p; q < fin; q++) {
      const ls = q === p ? limpias[q].filter((l) => l.item > it) : limpias[q];
      const item = lineaDelTitulo(ls, texto(e));
      if (item >= 0) { halladas.set(e, { pagina: q, item }); p = q; it = item; break; }
    }
  }
  // (vale con la mitad: el trozo puede traer marcadores de capitulos que no contiene)
  if (halladas.size < Math.max(5, est.length * 0.5)) return;
  const cuenta = new Map<number, number>();
  for (const [e, h] of halladas) cuenta.set(h.pagina - e.pagina, (cuenta.get(h.pagina - e.pagina) ?? 0) + 1);
  const [desfase, veces] = [...cuenta].sort((a, b) => b[1] - a[1])[0];
  if (desfase === 0 || veces < halladas.size * 0.8) return;
  // Solo los rotulos de estructura: las demas entradas (portadas, nombres de
  // archivo) se quedan donde estaban.
  for (const e of est) {
    const h = halladas.get(e);
    if (h) { e.pagina = h.pagina; e.item = h.item; }
    else if (e.pagina + desfase >= 0 && e.pagina + desfase < porPagina.length) { e.pagina += desfase; e.item = -1; }
  }
}

export function situarEnSuRotulo(entradasIn: EntradaIndice[], porPagina: Linea[][]): EntradaIndice[] {
  if (!entradasIn.some((e) => e.item < 0)) return entradasIn;
  const res = entradasIn.map((e) => ({ ...e }));
  paginasDesplazadas(res, porPagina);
  const recolocadas = new Set<number>();
  for (let i = 0; i < res.length; i++) {
    const e = res[i];
    if (e.item < 0 && e.clave.startsWith("b")) {
      // Articulo que la base conoce y cuyo rotulo no se ve en un renglon: la capa
      // del OCR lo parte en dos, «Articulo» y debajo «67.-».
      const m = normE(e.referencia).match(/^art[a-z]* (\d+(?: \d+)*)((?: (?:bis|ter|quater))?)$/);
      if (m) {
        let tras = -1, antes = Infinity;
        // Entre el articulo anterior y el siguiente de la misma pagina (los titulos y
        // capitulos no valen de tope: la entrada sin sitio va delante de ellos).
        const esArticulo = (x: EntradaIndice) => x.item >= 0 && /^art/.test(normE(x.referencia));
        for (let j = i - 1; j >= 0 && res[j].pagina === e.pagina; j--) if (esArticulo(res[j])) { tras = res[j].item; break; }
        for (let j = i + 1; j < res.length && res[j].pagina === e.pagina; j++) if (esArticulo(res[j])) { antes = res[j].item; break; }
        const ls = (porPagina[e.pagina] ?? []).filter((l) => l.item > tras && l.item < antes);
        const num = new RegExp(`^${m[1]}${m[2]}( |$)${m[2] ? "" : "(?!bis|ter|quater)"}`);
        const nE = ls.map((l) => normE(l.texto));
        const esArt = (x: number) => /^art(?:iculo|icle|igo)?$/.test(nE[x]);
        const cerca = (x: number, f: (y: number) => boolean) => [x + 1, x - 1, x + 2].some((y) => y >= 0 && y < ls.length && f(y));
        // «Articulo» y, al lado, su numero suelto.
        let q = nE.findIndex((_, x) => esArt(x) && cerca(x, (y) => num.test(nE[y])));
        // «Articulo 5 0 .»: las cifras separadas.
        if (q < 0 && !m[2]) {
          const junto = new RegExp(`^art(?:iculo|icle|igo)?${m[1].replace(/ /g, "")}(?!\\d)`);
          q = ls.findIndex((l) => junto.test(sinTildes(l.texto.toLowerCase()).replace(/[^a-z0-9]/g, "")));
        }
        // Numero mal leido («Art. A Vigencia»): el renglon de articulo que lleva su titulo.
        const tit = normE(e.titulo).slice(0, 18);
        if (q < 0 && tit.length >= 8) {
          q = nE.findIndex((x, y) => /^art/.test(x) && (x.includes(tit) || (esArt(y) && cerca(y, (z) => nE[z].startsWith(tit)))));
        }
        if (q >= 0) { e.item = ls[q].item; recolocadas.add(e.pagina); }
      }
      continue;
    }
    if (e.item >= 0) continue;
    if (e.referencia === "[Firma]") {
      // «Madrid, 13 de febrero de 2025.–La Ministra…», despues de la ultima disposicion.
      let tras = -1;
      for (let j = i - 1; j >= 0 && res[j].pagina === e.pagina; j--) if (res[j].item >= 0) { tras = res[j].item; break; }
      const l = (porPagina[e.pagina] ?? []).find((x) => x.item > tras && FIRMA.test(x.texto));
      if (l) e.item = l.item;
      continue;
    }
    if (e.referencia.startsWith("[")) continue;
    const texto = e.clave.startsWith("g") ? e.titulo : `${e.referencia} ${e.titulo}`.trim();
    if (!texto) continue;
    let desde = -1, hasta = Infinity;
    for (let j = i - 1; j >= 0 && res[j].pagina === e.pagina; j--) if (res[j].item >= 0) { desde = res[j].item; break; }
    for (let j = i + 1; j < res.length && res[j].pagina === e.pagina; j++) if (res[j].item >= 0) { hasta = res[j].item; break; }
    if (hasta < desde) continue;
    e.item = lineaDelTitulo(porPagina[e.pagina] ?? [], texto, Math.max(0, desde), hasta);
    if (e.item < 0 && e.titulo && e.referencia && !e.clave.startsWith("g")) {
      // 14/12: el texto no lleva la referencia del marcador. «Art. 6.1 Vigencia» es
      // «6.1. Vigencia» en el PDF, o solo «Vigencia» cuando «Article 1.» es numeracion
      // automatica que no queda en la capa de texto: vale el renglon que es su titulo.
      const ls = (porPagina[e.pagina] ?? []).filter((l) => l.item > desde && l.item <= hasta);
      // Sin espacios: la capa de texto a veces parte palabras («POU M», «Disp osicions»).
      const junto = (t: string) => normE(t).replace(/ /g, "");
      const tE = junto(e.titulo);
      const nRef = (normE(e.referencia).match(/\d+(?: \d+)*$/) ?? [""])[0].replace(/ /g, "");
      let l = nRef && tE.length >= 4 ? ls.find((x) => junto(x.texto).startsWith(nRef + tE.slice(0, 20))) : undefined;
      if (!l && tE.length >= 6) l = ls.find((x) => { const n = junto(x.texto); return n === tE || (tE.length >= 15 && n.startsWith(tE)); });
      if (l) e.item = l.item;
    }
  }
  // 13/12 (Jose: «¿hay forma de inferirlo?»). Articulos de la base que siguen sin
  // renglon porque el OCR leyo mal el numero («Art. 3492,-» por 349, «Articu:zwu 64»
  // por 60): entre el articulo anterior y el siguiente ya situados de su pagina se
  // miran los renglones que empiezan por «Art…» y no son de nadie. Si hay tantos como
  // articulos faltan, se reparten en orden; si no, cada uno va al unico renglon cuyas
  // cifras se parecen a las suyas (las mismas con una de mas, de menos o cambiada).
  const cifras = (t: string) => (sinTildes(t).slice(0, 22).match(/\d/g) ?? []).join("");
  const parecidas = (a: string, b: string): boolean => {
    if (!a || !b) return false;
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    if (a.length === b.length) { let d = 0; for (let x = 0; x < a.length; x++) if (a[x] !== b[x]) d++; return d === 1 && a.length >= 2; }
    const [l, c] = a.length > b.length ? [a, b] : [b, a];
    for (let x = 0; x < l.length; x++) if (l.slice(0, x) + l.slice(x + 1) === c) return true;
    return false;
  };
  for (let i = 0; i < res.length; i++) {
    if (!(res[i].item < 0 && res[i].clave.startsWith("b"))) continue;
    const pag = res[i].pagina;
    let ini = i; while (ini > 0 && res[ini - 1].pagina === pag) ini--;
    let fin = i; while (fin + 1 < res.length && res[fin + 1].pagina === pag) fin++;
    const usados = new Set(res.slice(ini, fin + 1).filter((x) => x.item >= 0).map((x) => x.item));
    const esArt = (x: EntradaIndice) => /^art/.test(normE(x.referencia));
    // tramos de articulos sin sitio seguidos (sin otro articulo situado en medio)
    let j = ini;
    while (j <= fin) {
      if (!(res[j].item < 0 && res[j].clave.startsWith("b") && esArt(res[j]))) { j++; continue; }
      const grupo: EntradaIndice[] = [];
      let k = j;
      for (; k <= fin; k++) {
        if (res[k].item < 0 && res[k].clave.startsWith("b") && esArt(res[k])) grupo.push(res[k]);
        else if (esArt(res[k]) && res[k].item >= 0) break;
      }
      let tras = -1, antes = Infinity;
      for (let q = j - 1; q >= ini; q--) if (esArt(res[q]) && res[q].item >= 0) { tras = res[q].item; break; }
      if (k <= fin) antes = res[k].item;
      const libres = (porPagina[pag] ?? []).filter((l) => l.item > tras && l.item < antes && !usados.has(l.item) && /^A[Rr][Tt]/.test(l.texto.trim()) && !/^art(?:iculos|s)\b/.test(normE(l.texto)));
      if (libres.length === grupo.length) {
        grupo.forEach((g, x) => { g.item = libres[x].item; });
        recolocadas.add(pag);
      } else if (libres.length) {
        const tomados = new Set<number>();
        for (const g of grupo) {
          const n = (g.referencia.match(/\d/g) ?? []).join("");
          const c = libres.filter((l) => !tomados.has(l.item) && parecidas(cifras(l.texto), n));
          if (c.length === 1) { g.item = c[0].item; tomados.add(c[0].item); recolocadas.add(pag); }
        }
      }
      j = Math.max(k, j + 1);
    }
    i = fin;
  }
  // Las que acaban de encontrar su renglon se ordenan con las demas de su pagina.
  for (let i = 0; i < res.length; ) {
    let j = i;
    while (j < res.length && res[j].pagina === res[i].pagina) j++;
    const tramo = res.slice(i, j);
    if (recolocadas.has(res[i].pagina) && !tramo.some((x) => x.clave.startsWith("g") || x.referencia.startsWith("["))) {
      tramo.map((x, q) => ({ x, q })).sort((a, b) => (a.x.item < 0 || b.x.item < 0 ? a.q - b.q : a.x.item - b.x.item || a.q - b.q)).forEach((o, q) => { res[i + q] = o.x; });
    }
    i = j;
  }
  for (let i = res.length - 2; i >= 0; i--) {
    const e = res[i], hijo = res[i + 1];
    if (e.item >= 0 || hijo.item < 0 || hijo.nivel <= e.nivel) continue;
    if (hijo.pagina === e.pagina) e.item = hijo.item;
    else if (e.referencia.startsWith("[") && hijo.pagina > e.pagina) { e.pagina = hijo.pagina; e.item = hijo.item; }
  }
  return res;
}


// Articulos fuera de sitio: los que apuntan a una pagina anterior a la de otro de
// numero menor (la entrada del sumario tomada por encabezado). Solo si son pocos
// (hasta el 30 %): si son muchos, la numeracion vuelve a empezar y no se toca nada;
// tampoco si el indice va por partes. Cada uno se busca donde le toca, entre el
// articulo anterior y el siguiente: si su rotulo esta ahi, la entrada se lleva a esa
// pagina. Si no aparece, se quita cuando esta delante de todo el articulado (es el
// sumario); si no, se deja como estaba, con su aviso. Vale tambien para «Art. 2.9».
const NUM_COMPLETO = /^(?:art[ií]culo|article|artigo|artikulua|art)\s*\.?\s*(\d+(?:[.\-]\d+)*)\s*[ºª°o]?\s*(bis|ter|qu[aá]ter|quinquies|sexies)?/i;
const SUFIJOS = ["", "bis", "ter", "quater", "quinquies", "sexies"];
export function recolocarFueraDeSitio(entradas: EntradaIndice[], base: ArticuloOcr[], porPagina: Linea[][]): EntradaIndice[] {
  if (entradas.some((e) => e.clave.startsWith("g"))) return completarConBase(entradas, base, porPagina);
  type Art = { e: EntradaIndice; k: number[]; txt: string };
  const arts: Art[] = [];
  for (const e of entradas) {
    const m = e.referencia.trim().match(NUM_COMPLETO);
    if (!m) continue;
    const nums = m[1].split(/[.\-]/).filter(Boolean).map(Number);
    arts.push({ e, k: [...nums, -1, Math.max(0, SUFIJOS.indexOf(sinTildes((m[2] ?? "").toLowerCase())))], txt: m[1] });
  }
  // Se compara numero a numero; el -1 cierra el numero («2» < «2 bis» < «2.1»).
  const menor = (a: number[], b: number[]) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] ?? -2, y = b[i] ?? -2;
      if (x !== y) return x < y;
    }
    return false;
  };
  const malos = arts.filter((a) => arts.some((b) => menor(b.k, a.k) && b.e.pagina > a.e.pagina));
  if (!malos.length || malos.length > Math.max(1, arts.length * 0.3)) return completarConBase(entradas, base, porPagina);
  const esMalo = new Set(malos.map((a) => a.e));
  const sitio: { k: number[]; pagina: number }[] = arts.filter((a) => !esMalo.has(a.e)).map((a) => ({ k: a.k, pagina: a.e.pagina }));
  if (!sitio.length) return completarConBase(entradas, base, porPagina);
  const primera = Math.min(...sitio.map((x) => x.pagina));
  const n = porPagina.length;
  let res = entradas.filter((e) => !esMalo.has(e));
  let cambios = 0;
  for (const a of [...malos].sort((x, y) => (menor(x.k, y.k) ? -1 : 1))) {
    const antes = sitio.filter((c) => menor(c.k, a.k)).map((c) => c.pagina);
    const despues = sitio.filter((c) => menor(a.k, c.k)).map((c) => c.pagina);
    const lo = antes.length ? Math.max(...antes) : primera;
    const hi = despues.length ? Math.min(...despues) : n - 1;
    const re = new RegExp(`^\\W*art\\S*\\s*\\.?\\s*${a.txt.replace(/[.\-]/g, "[.\\-]")}(?![.\\-]?\\d)`, "i");
    let linea: Linea | undefined;
    for (let q = lo; q <= hi && !linea; q++) {
      linea = (porPagina[q] ?? []).find((l) => re.test(sinTildes(l.texto)) && !SUMARIO.test(l.texto) && !PUNTOS_GUIA.test(l.texto) && candidato(l)?.tipo === "articulo");
    }
    if (linea) {
      const c = candidato(linea) as Candidato;
      const nueva: EntradaIndice = { ...a.e, clave: `r${linea.pagina}-${linea.item}`, pagina: linea.pagina, item: linea.item, titulo: c.titulo || a.e.titulo.replace(/[\s.]*\d{1,4}\s*$/, "") };
      let pos = res.findIndex((e) => e.pagina > nueva.pagina || (e.pagina === nueva.pagina && e.item > nueva.item));
      if (pos < 0) pos = res.length;
      res = [...res.slice(0, pos), nueva, ...res.slice(pos)];
      sitio.push({ k: a.k, pagina: nueva.pagina });
      cambios++;
    } else if (a.e.pagina < primera) {
      cambios++; // delante de todo el articulado: era el sumario
    } else {
      // no se sabe: vuelve a su sitio de antes
      const orden = entradas.indexOf(a.e);
      let pos = res.findIndex((e) => entradas.indexOf(e) > orden && !e.clave.startsWith("r"));
      if (pos < 0) pos = res.length;
      res = [...res.slice(0, pos), a.e, ...res.slice(pos)];
    }
  }
  return completarConBase(cambios ? res : entradas, base, porPagina);
}

// 12/12 (Jose: «que no pase más»). El indice se saca del PDF, pero el PDF pierde
// articulos (capa de OCR mala, «Art 51.» sin punto, el filtro de secuencia): en el
// corpus faltaban 15.412 de 135.474 que la base ya tiene, cada uno con su pagina.
// Se añaden los que faltan, solo si su pagina cae entre la del articulo anterior y
// la del siguiente que si estan (si la numeracion vuelve a empezar, no se toca).
const NUM_ART = /^(?:art[ií]culo|article|artigo|artikulua|art)\s*\.?\s*(\d+)\s*[ºª°o]?\s*(bis|ter|qu[aá]ter)?\s*$/i;
export function completarConBase(entradas: EntradaIndice[], base: ArticuloOcr[], porPagina: Linea[][]): EntradaIndice[] {
  if (!base.length) return entradas;
  const n = porPagina.length;
  const clave = (m: RegExpMatchArray) => `${Number(m[1])}${m[2] ? " " + m[2].toLowerCase() : ""}`;
  const tiene = new Set<string>();
  const conocidos: { num: number; pagina: number }[] = [];
  let palabra = "Artículo";
  let nivel = 2;
  for (const e of entradas) {
    const m = e.referencia.trim().match(NUM_ART);
    if (!m) continue;
    tiene.add(clave(m));
    conocidos.push({ num: Number(m[1]), pagina: e.pagina });
    if (/^article/i.test(e.referencia)) palabra = "Article";
    else if (/^artigo/i.test(e.referencia)) palabra = "Artigo";
    nivel = e.nivel;
  }
  if (conocidos.length < 3) return entradas;
  const nuevas: EntradaIndice[] = [];
  const vistos = new Set<string>();
  // Por numero, y cada uno que entra cuenta para los siguientes: dos articulos de la
  // base con paginas cruzadas no entran los dos.
  const numBase = (a: ArticuloOcr) => {
    const m = (a.referencia ?? "").trim().match(NUM_ART);
    return m ? Number(m[1]) : Infinity;
  };
  for (const a of [...base].sort((x, y) => numBase(x) - numBase(y))) {
    const m = (a.referencia ?? "").trim().match(NUM_ART);
    if (!m) continue;
    const k = clave(m);
    if (tiene.has(k) || vistos.has(k)) continue;
    const num = Number(m[1]);
    const antes = conocidos.filter((c) => c.num < num).map((c) => c.pagina);
    const despues = conocidos.filter((c) => c.num > num).map((c) => c.pagina);
    if (!antes.length && !despues.length) continue;
    const lo = antes.length ? Math.max(...antes) : 0;
    const hi = despues.length ? Math.min(...despues) : n - 1;
    if (lo > hi) continue;
    // 13/12: la pagina sale del propio PDF. Si la base dice una pagina donde no esta
    // el articulo (otra edicion del documento), se busca su rotulo entre el anterior
    // y el siguiente que si estan; si no se ve, vale la de la base cuando cuadra.
    const re = new RegExp(`^\\W*art\\S*\\s*\\.?\\s*${num}\\b`, "i");
    const enPagina = (q: number) => (porPagina[q] ?? []).find((l) => re.test(sinTildes(l.texto)));
    const pb = a.pagina_ini !== null && a.pagina_ini >= 1 && a.pagina_ini <= n ? a.pagina_ini - 1 : -1;
    let p = -1;
    if (pb >= lo && pb <= hi && enPagina(pb)) p = pb;
    else for (let q = lo; q <= hi && p < 0; q++) if (enPagina(q)) p = q;
    if (p < 0) {
      // no se ve el rotulo (capa de texto mala o escaneado): vale la de la base si cuadra
      if (!(pb >= lo && pb <= hi)) continue;
      p = pb;
    }
    vistos.add(k);
    conocidos.push({ num, pagina: p });
    const linea = enPagina(p);
    const t = tituloLimpio(a.titulo ?? "");
    nuevas.push({
      clave: `b${p}-${linea ? linea.item : num}`,
      referencia: `${palabra} ${num}${m[2] ? " " + m[2].toLowerCase() : ""}`,
      titulo: t && legible(t) && !esFrase(t) ? t.slice(0, 160) : "",
      nivel,
      estructural: false,
      pagina: p,
      item: linea ? linea.item : -1,
    });
  }
  if (!nuevas.length) return entradas;
  const res = [...entradas];
  const numDe = (e: EntradaIndice) => {
    const m = e.referencia.trim().match(NUM_ART);
    return m ? Number(m[1]) : null;
  };
  for (const nueva of nuevas.sort((x, y) => x.pagina - y.pagina)) {
    const num = numDe(nueva) as number;
    // Va detras del ultimo articulo con numero menor; si no hay, delante del primero mayor.
    let pos = -1;
    for (let i = 0; i < res.length; i++) {
      const v = numDe(res[i]);
      if (v !== null && v < num && res[i].pagina <= nueva.pagina) pos = i;
    }
    if (pos >= 0) {
      // y detras de lo que cuelga de ese articulo en su misma pagina o antes (capitulos que abren)
      let j = pos + 1;
      while (j < res.length && numDe(res[j]) === null && !res[j].clave.startsWith("g") &&
        (res[j].pagina < nueva.pagina || (res[j].pagina === nueva.pagina && nueva.item >= 0 && res[j].item <= nueva.item))) j++;
      res.splice(j, 0, nueva);
    } else {
      const k = res.findIndex((e) => { const v = numDe(e); return v !== null && v > num; });
      res.splice(k < 0 ? res.length : k, 0, nueva);
    }
  }
  return res;
}


// 15/12. El indice sale por apartados o por marcadores sin un solo articulo, pero la
// base (pf_articulo) tiene el articulado de la norma con su pagina. Cada articulo de la
// base se busca en su pagina (o la de al lado) como encabezado de verdad: renglon que
// empieza por «Articulo N» y no es del sumario. Si aparecen al menos 5 y al menos el
// 40 % de los de la base (la base trae tambien citas: «Articulo 260» de otra ley), los
// que estan en orden entran en el indice, colgando del rotulo de encima. Los que no se
// ven en el PDF no entran: el aviso del indice ya los cuenta.
const NUM_BASE = /^(?:art[ií]culo|article|artigo|artikulua|art)\s*\.?\s*(\d+(?:\.\d+)*)\s*[ºª°o]?\s*(bis|ter|qu[aá]ter)?\s*$/i;
export function articuladoDesdeBase(r: IndicePdf, base: ArticuloOcr[], porPagina: Linea[][]): IndicePdf {
  if (r.entradas.filter((e) => NUM_COMPLETO.test(e.referencia.trim())).length >= 3) return r;
  const n = porPagina.length;
  const paginasDe = new Map<string, number[]>();
  for (const a of base) {
    const m = (a.referencia ?? "").trim().match(NUM_BASE);
    if (!m) continue;
    const k = `${m[1]}${m[2] ? " " + m[2].toLowerCase() : ""}`;
    const pb = a.pagina_ini !== null && a.pagina_ini >= 1 && a.pagina_ini <= n ? a.pagina_ini - 1 : -1;
    if (!paginasDe.has(k)) paginasDe.set(k, []);
    if (pb >= 0) paginasDe.get(k)!.push(pb);
  }
  if (paginasDe.size < 5) return r;
  // Rotulos de articulo del PDF, una pasada. El rotulo puede venir partido:
  // «ARTICULO» en un renglon y «12.- Objeto» en el siguiente; vale la union.
  const rotulos = new Map<string, Linea[]>();
  for (const ls of porPagina) {
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      const t = /^\W*(?:art[ií]culo|article|artigo|art\.?)\s*$/i.test(l.texto) && ls[i + 1] ? { ...l, texto: `${l.texto} ${ls[i + 1].texto}` } : l;
      if (SUMARIO.test(t.texto) || PUNTOS_GUIA.test(t.texto)) continue;
      const c = candidato(t);
      if (c?.tipo !== "articulo") continue;
      const m = c.referencia.match(NUM_BASE);
      if (!m) continue;
      const k = `${m[1]}${m[2] ? " " + m[2].toLowerCase() : ""}`;
      if (!rotulos.has(k)) rotulos.set(k, []);
      rotulos.get(k)!.push(t);
    }
  }
  type Hallado = { e: EntradaIndice; nums: number[] };
  const halladas: Hallado[] = [];
  const usadas = new Set<string>();
  for (const [k, pags] of paginasDe) {
    const [num, suf] = k.split(" ");
    const lista = rotulos.get(k) ?? [];
    const libre = (l: Linea) => !usadas.has(`${l.pagina}-${l.item}`);
    let linea: Linea | undefined;
    for (const pb of pags) {
      linea = lista.find((l) => libre(l) && Math.abs(l.pagina - pb) <= 1);
      if (linea) break;
    }
    // La pagina de la base puede ser la del sumario: vale el rotulo de otra pagina
    // (el orden de la numeracion, abajo, quita lo que no cuadre).
    if (!linea) linea = lista.find(libre);
    if (!linea) continue;
    usadas.add(`${linea.pagina}-${linea.item}`);
    const c = candidato(linea) as Candidato;
    halladas.push({
      nums: [...num.split(".").map(Number), -1, Math.max(0, SUFIJOS.indexOf(suf ?? ""))],
      e: { clave: `b${linea.pagina}-${linea.item}`, referencia: c.referencia, titulo: c.titulo, nivel: 2, estructural: false, pagina: linea.pagina, item: linea.item },
    });
  }
  if (halladas.length < 5 || halladas.length < paginasDe.size * 0.4) return r;
  // En el orden del documento, la numeracion tiene que ir creciendo: fuera los sueltos.
  halladas.sort((a, b) => a.e.pagina - b.e.pagina || a.e.item - b.e.item);
  const colas: number[][] = [], idxCola: number[] = [], previo: number[] = new Array(halladas.length).fill(-1);
  halladas.forEach((h, i) => {
    let lo = 0, hi = colas.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (menorIgual(colas[mid], h.nums)) lo = mid + 1; else hi = mid; }
    colas[lo] = h.nums; idxCola[lo] = i; previo[i] = lo > 0 ? idxCola[lo - 1] : -1;
  });
  const enOrden: EntradaIndice[] = [];
  for (let k = colas.length ? idxCola[colas.length - 1] : -1; k >= 0; k = previo[k]) enOrden.unshift(halladas[k].e);
  if (enOrden.length < 5) return r;
  // Cada articulo cuelga del rotulo que tiene encima; el apartado que cae en el mismo
  // renglon que un articulo es ese articulo leido como apartado y se quita.
  const sitio = new Set(enOrden.map((e) => `${e.pagina}-${e.item}`));
  const res = r.entradas.filter((e) => !sitio.has(`${e.pagina}-${e.item}`));
  for (const a of enOrden) {
    let pos = res.findIndex((e) => e.pagina > a.pagina || (e.pagina === a.pagina && e.item > a.item));
    if (pos < 0) pos = res.length;
    let padre = -1;
    for (let i = pos - 1; i >= 0; i--) if (!NUM_COMPLETO.test(res[i].referencia.trim())) { padre = i; break; }
    a.nivel = padre >= 0 ? Math.min(res[padre].nivel + 1, 4) : 0;
    res.splice(pos, 0, a);
  }
  return { ...r, modo: r.modo === "apartados" ? "articulado" : r.modo, entradas: res };
}

// 12/12 (Jose: «que no pase más»). En el corpus habia 1.360 indices con el mismo
// rotulo dos o mas veces bajo el mismo padre. Cuatro causas, cuatro reglas:
//  - «Capitulo 6» + «1 Objeto», «2 Clasificacion»…: el numero es «6.1», «6.2»…
//  - el mismo rotulo sin titulo (cabecera de pagina o cita) y con titulo: queda el que lo tiene
//  - el mismo rotulo con el mismo titulo (sumario y cuerpo): queda el ultimo
//  - una lista numerada tomada por apartados («3 Mediante ingreso…»): queda el que va
//    en mayusculas (si todos van igual, se quedan todos)
// Listas «1 Alineaciones, 2 Alturas…» que cuelgan de un apartado numerado
// (5.4.2) salen con nivel de titulo y se repiten por todo el documento: se sangran
// bajo su apartado. Solo series que empiezan en 1 justo detras de un apartado con
// puntos (o de nivel 1 o mas) y siguen 2, 3…, de al menos dos renglones.
export function sangrarListas(entradas: EntradaIndice[]): EntradaIndice[] {
  const out = entradas.slice();
  let cambia = false;
  for (let i = 1; i < out.length; i++) {
    const ancla = out[i - 1];
    if (ancla.clave.startsWith("g") || /^\d{1,2}$/.test(ancla.referencia.trim())) continue;
    if (!(ancla.nivel >= 1 || /\d\.\d/.test(ancla.referencia))) continue;
    if (out[i].referencia.trim() !== "1" || out[i].nivel > ancla.nivel) continue;
    let j = i;
    while (j + 1 < out.length && out[j + 1].referencia.trim() === String(j + 2 - i) && out[j + 1].nivel === out[i].nivel) j++;
    if (j === i) continue;
    for (let k = i; k <= j; k++) out[k] = { ...out[k], nivel: ancla.nivel + 1 };
    cambia = true;
    i = j;
  }
  return cambia ? out : entradas;
}

export function limpiarRepetidas(entradasIn: EntradaIndice[]): EntradaIndice[] {
  const entradas = sangrarListas(entradasIn);
  // padre de cada entrada: la ultima anterior de nivel menor (dentro de su parte)
  const padre: number[] = [];
  const pila: number[] = [];
  entradas.forEach((e, i) => {
    if (e.clave.startsWith("g")) { pila.length = 0; padre.push(-1); pila.push(i); return; }
    while (pila.length && !entradas[pila[pila.length - 1]].clave.startsWith("g") && entradas[pila[pila.length - 1]].nivel >= e.nivel) pila.pop();
    padre.push(pila.length ? pila[pila.length - 1] : -1);
    pila.push(i);
  });
  const grupos = new Map<string, number[]>();
  entradas.forEach((e, i) => {
    if (e.clave.startsWith("g") || !e.referencia.trim()) return;
    const k = `${padre[i]}|${e.nivel}|${sinTildes(e.referencia.toLowerCase()).replace(/\s+/g, " ").trim()}`;
    const l = grupos.get(k) ?? [];
    l.push(i);
    grupos.set(k, l);
  });
  const fuera = new Set<number>();
  const cambio = new Map<number, EntradaIndice>();
  const norm = (t: string) => sinTildes(t.toLowerCase()).replace(/[^a-z0-9]/g, "").slice(0, 12);
  for (const l of grupos.values()) {
    if (l.length < 2) continue;
    const es = l.map((i) => entradas[i]);
    // «Capitulo 6» + «1 Objeto»
    if (es.every((e) => /^\d{1,2}\s+\S/.test(e.titulo)) && /\d\s*$/.test(es[0].referencia.trim())) {
      for (const i of l) {
        const e = entradas[i];
        const m = e.titulo.match(/^(\d{1,2})\s+(.*)$/) as RegExpMatchArray;
        cambio.set(i, { ...e, referencia: `${e.referencia.trim()}.${m[1]}`, titulo: m[2] });
      }
      continue;
    }
    let vivos = l.filter((i) => !fuera.has(i));
    const conTitulo = vivos.filter((i) => entradas[i].titulo.trim());
    if (conTitulo.length && conTitulo.length < vivos.length) {
      for (const i of vivos) if (!entradas[i].titulo.trim()) fuera.add(i);
      vivos = conTitulo;
    }
    // mismo titulo: el ultimo (el del cuerpo, no el del sumario)
    const porTitulo = new Map<string, number[]>();
    for (const i of vivos) {
      const k = norm(entradas[i].titulo);
      porTitulo.set(k, [...(porTitulo.get(k) ?? []), i]);
    }
    for (const g of porTitulo.values()) for (const i of g.slice(0, -1)) fuera.add(i);
    vivos = vivos.filter((i) => !fuera.has(i));
  }
  if (!fuera.size && !cambio.size) return entradas;
  return entradas.map((e, i) => cambio.get(i) ?? e).filter((_, i) => !fuera.has(i));
}

const ES_FILA_PAGINA = /^p[aá]g(?:ina)?\.?\s*(\d+)$/i;
const ES_ENCABEZADO_OCR = /^(art|cap|sec|subsec|t[ií]t|anexo|annex|ap[eé]ndi|disposici|pre[aá]mbul|exposici|libro|llibre|parte?\b|\d)/i;

// Lo que saco el OCR antiguo vale de indice si la mayoria son encabezados de verdad.
// Se quitan las lineas de sumario, las citas («Articulo 2 | 91 de R.G.U.»), los
// numeros sueltos que no siguen la cuenta («45 ESCALA») y los titulos que son ruido.
export function ocrFiable(entradas: EntradaIndice[]): EntradaIndice[] | null {
  if (entradas.length < 3) return null;
  const buenas: EntradaIndice[] = [];
  let ultimoSuelto = 0;
  for (const e of entradas) {
    const ref = e.referencia.trim();
    if (!ES_ENCABEZADO_OCR.test(ref) || ref.length > 60) continue;
    if (PUNTOS_GUIA.test(e.titulo) || PUNTOS_GUIA.test(ref)) continue;
    const titulo = tituloLimpio(e.titulo);
    const esNumero = /^\d/.test(ref);
    const esArticulo = /^art/i.test(ref);
    // Cita, no encabezado: detras del articulo sigue la frase en minuscula o un numero.
    if (esArticulo && /^[a-záéíóúñ\d]/.test(titulo) && !/^\d+[.)]?\s*$/.test(titulo)) continue;
    if (esNumero) {
      if (!titulo || !legible(titulo) || esFrase(titulo)) continue;
      if (/^\d+$/.test(ref)) {
        const v = Number(ref);
        if (v > ultimoSuelto + 3 && v !== 1) continue;
        ultimoSuelto = v;
      }
    }
    buenas.push({ ...e, titulo: titulo && legible(titulo) ? titulo.slice(0, 140) : "" });
  }
  if (buenas.length < 3 || buenas.length < entradas.length * 0.5) return null;
  return buenas;
}

// Entradas del OCR: solo encabezados (no los subapartados «Articulo 4 · 2» del
// troceo), dentro del documento y con las paginas creciendo en el orden de la norma
// (lo que se sale de esa secuencia es troceo desordenado y se descarta).
export function indiceDesdeOcr(ocr: ArticuloOcr[], n: number): EntradaIndice[] {
  const filas = ocr
    .filter((a) => a.pagina_ini !== null && a.pagina_ini >= 1 && a.pagina_ini <= n && (a.referencia ?? "").trim() && !(a.referencia ?? "").includes(" · "))
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  // Subsecuencia mas larga con pagina no decreciente.
  const fin: number[] = [];
  const idx: number[] = [];
  const prev: number[] = new Array(filas.length).fill(-1);
  filas.forEach((f, i) => {
    const p = f.pagina_ini as number;
    let lo = 0, hi = fin.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (fin[m] <= p) lo = m + 1; else hi = m;
    }
    fin[lo] = p;
    idx[lo] = i;
    prev[i] = lo > 0 ? idx[lo - 1] : -1;
  });
  const quedan: number[] = [];
  for (let i = fin.length ? idx[fin.length - 1] : -1; i >= 0; i = prev[i]) quedan.unshift(i);
  const vistas = new Set<string>();
  const res: EntradaIndice[] = [];
  for (const i of quedan) {
    const f = filas[i];
    const ref = (f.referencia ?? "").trim().slice(0, 120);
    const k = ref.toLowerCase() + "|" + f.pagina_ini;
    if (vistas.has(k)) continue;
    vistas.add(k);
    const estructural = /^(t[ií]tol?|t[ií]tulo|cap[ií]tol?|cap[ií]tulo|secci[oó]n?|secci[oó]|libro|llibre|parte?)\b/i.test(ref);
    res.push({
      clave: `o${res.length}`,
      referencia: ref,
      titulo: (f.titulo ?? "").replace(/_/g, " ").trim().slice(0, 140),
      nivel: estructural ? 0 : 1,
      estructural,
      pagina: (f.pagina_ini as number) - 1,
      item: -1,
    });
  }
  return res;
}

// «Articulo 5. Objeto» de un marcador: numero por un lado y titulo por otro.
const MARCADOR_PARTES = new RegExp(
  "^((?:ART[IÍ]CULO|Art[ií]culo|ARTICLE|Article|ARTIGO|Artigo|Art\\.)\\s*(?:\\d+(?:[.\\-]\\d+)*\\s?[ºª°]?|[A-Za-zÁÉÍÓÚáéíóú]+)(?:\\s(?:bis|ter|qu[aá]ter))?" +
    "|(?:LIBRO|Libro|LLIBRE|Llibre|PARTE|Parte|T[IÍ]TULO|T[ií]tulo|T[IÍ]TOL|T[ií]tol|CAP[IÍ]TULO|Cap[ií]tulo|CAP[IÍ]TOL|Cap[ií]tol|CAP\\.|SECCI[OÓ]N?|Secci[oó]n?|SUBSECCI[OÓ]N?|Subsecci[oó]n?|ANEXO|Anexo|ANNEX|Annex|AP[EÉ]NDICE|Ap[eé]ndice)\\s+(?:[IVXLCDM]+|\\d+\\.?\\s?[ºª°]?|[A-Za-zÁÉÍÓÚáéíóú]+)" +
    "|(?:Disposici[oó]n?|DISPOSICI[OÓ]N?)\\s+\\S+(?:\\s+(?!de\\b)[a-záéíóú]+)?" +
    "|\\d{1,2}(?:\\.\\d{1,3}){0,3})" +
    "(?:\\s*[.:\\-–—)]+\\s*|\\s+)(\\S.*)$",
);
export function partirMarcador(t: string): { referencia: string; titulo: string } {
  const s = t.replace(/\s+/g, " ").trim();
  const m = s.match(MARCADOR_PARTES);
  // «1. Capitulo 1 «Conceptos generales»»: el numero de delante repite el del rotulo.
  if (m && /^\d+$/.test(m[1])) {
    const r = m[2].match(/^(?:cap[ií]tulo|t[ií]tulo|secci[oó]n|anexo|art[ií]culo)\s+(\d+)\b/i);
    if (r && r[1] === m[1]) return partirMarcador(m[2]);
  }
  if (m && m[1].length <= 45) return { referencia: m[1].replace(/[.:]$/, ""), titulo: m[2].replace(/[.:]$/, "").slice(0, 160) };
  // Sin numero: si es corto va tal cual; si es largo, es un titulo sin referencia.
  return s.length <= 60 ? { referencia: s.replace(/(?<=[a-záéíóúñ])[.:]$/, ""), titulo: "" } : { referencia: "", titulo: s.slice(0, 160) };
}

// Marcadores que no son encabezados: parrafos y elementos de lista que Word marca
// solos, y nombres de fichero.
function marcadorDeParrafo(t: string): boolean {
  const s = t.trim();
  if (/\.(pdf|docx?|dwg|jpe?g|png|tiff?)$/i.test(s)) return true;
  if (/^[–\-•▪·*○■□>]\s/.test(s)) return true;
  if (s.length > 160) return true;
  return s.length > 70 && /^[a-z]\s?[.)]\s/.test(s);
}

// Marcadores que traen titulos, capitulos y secciones todos al mismo nivel (los del
// BOE): se sangran por lo que son, para que un «Capitulo I» que se repite en cada
// titulo se vea debajo del suyo, y los articulos debajo de su capitulo o seccion.
function sangrarPorRango(entradas: EntradaIndice[]): EntradaIndice[] {
  const ESTR = [0, 2, 3, 4];
  const rg = entradas.map((e) => rango(e.referencia));
  const minimo = new Map<number, number>();
  entradas.forEach((e, i) => { if (ESTR.includes(rg[i])) minimo.set(rg[i], Math.min(minimo.get(rg[i]) ?? 9, e.nivel)); });
  const presentes = ESTR.filter((r) => minimo.has(r));
  if (presentes.length < 2 || new Set(presentes.map((r) => minimo.get(r))).size !== 1) return entradas;
  let ultimo = -1;
  return entradas.map((e, i) => {
    const r = rg[i];
    if (ESTR.includes(r)) {
      ultimo = Math.min(5, e.nivel + presentes.indexOf(r));
      return { ...e, nivel: ultimo, estructural: true };
    }
    if (r === 1) { ultimo = -1; return e; } // anexos y disposiciones cierran la estructura
    if (r === 6 && ultimo >= 0) return { ...e, nivel: Math.min(5, Math.max(e.nivel, ultimo + 1)) };
    return e;
  });
}

function indiceSoloPdf(porPagina: Linea[][], marcadores: MarcadorPdf[]): IndicePdf {
  const n = porPagina.length;
  const caracteres = porPagina.reduce((s, ls) => s + ls.reduce((t, l) => t + l.texto.length, 0), 0);
  const sinTexto = caracteres < 40 * Math.max(1, n) * 0.25;

  // 1. Marcadores del propio PDF.
  let buenos = marcadores.filter((m) => m.pagina !== null && m.pagina >= 0 && m.pagina < n && m.titulo.trim());
  // Marcadores que son nombres de fichero o codigos («33_001», «MEMORIA.pdf»): no
  // sirven de indice.
  const conPalabras = buenos.filter((m) => /[A-Za-zÁÉÍÓÚáéíóúÑñ]{4}/.test(m.titulo) && !/\.(pdf|docx?|dwg)$/i.test(m.titulo.trim()));
  if (conPalabras.length < buenos.length * 0.6) buenos = [];
  // Si la mitad son parrafos, los marcadores no son un indice; si son pocos, se quitan.
  const encabezados = buenos.filter((m) => !marcadorDeParrafo(m.titulo));
  buenos = encabezados.length < buenos.length * 0.5 ? [] : encabezados;
  const delTexto = buenos.length >= 3 && buenos.length < 10 ? indiceDelTexto(porPagina, sinTexto) : null;
  if (buenos.length >= 3 && !(delTexto && delTexto.modo !== "paginas" && delTexto.entradas.length > buenos.length * 2)) {
    return {
      modo: "marcadores",
      sinTexto,
      entradas: sangrarPorRango(buenos.map((m, i) => ({
        clave: `m${i}`,
        ...partirMarcador(m.titulo),
        nivel: Math.min(m.nivel, 5),
        estructural: m.nivel === 0,
        pagina: m.pagina as number,
        item: lineaDelTitulo(porPagina[m.pagina as number] ?? [], m.titulo),
      }))),
    };
  }

  return delTexto ?? indiceDelTexto(porPagina, sinTexto);
}

function indiceDelTexto(porPagina: Linea[][], sinTexto: boolean): IndicePdf {
  const n = porPagina.length;
  // 2 y 3. Encabezados del texto, sin las paginas de sumario.
  const cands: Candidato[] = [];
  porPagina.forEach((lineas) => {
    const deLaPagina: Candidato[] = [];
    const corte = finDeSumario(lineas, n);
    lineas.forEach((l, i) => {
      if (SUMARIO.test(l.texto)) return;
      // 13/12: entrada de sumario partida en dos renglones («Articulo 20.- … por el» y
      // debajo «Ayuntamiento …… 30»): el primero no lleva puntos y pasaba por encabezado.
      if (i < corte) return;
      const c = candidato(l);
      if (c) deLaPagina.push(c);
    });
    if (esPaginaSumario(lineas, deLaPagina)) return;
    cands.push(...deLaPagina);
  });

  const arts = deduplicarCitas(cands.filter((c) => c.tipo === "articulo"));
  const coherentes = articulosCoherentes(arts);
  if (coherentes.size >= 3) {
    const estructura = titulosEnOrden(deduplicarEstructura(cands.filter((c) => c.tipo === "estructura" || c.tipo === "otro")));
    const buenos = arts.filter((a) => coherentes.has(a));
    // Lo que va antes del articulado (memoria, justificacion) entra por sus apartados
    // principales, para que esas paginas tambien tengan indice.
    const primera = Math.min(...[...buenos, ...estructura].map((c) => c.pagina));
    const previos = sinSaltos(apartadosCoherentes(deduplicarUltima(cands.filter((c) => c.tipo === "apartado" && c.pagina < primera)))).filter((c) => c.nivel === 0 && mayusculas(c.titulo) >= 0.7 && /[A-ZÁÉÍÓÚÑ]{4}/.test(c.titulo));
    const todo = [...previos, ...estructura, ...buenos].sort((a, b) => a.pagina - b.pagina || a.item - b.item);
    return { modo: "articulado", sinTexto, entradas: todo.map((c) => aEntrada(c, c.tipo === "estructura")) };
  }

  const aps = sinSaltos(apartadosCoherentes(deduplicarUltima(cands.filter((c) => c.tipo === "apartado"))));
  const principales = aps.filter((a) => a.nivel <= 2);
  if (principales.length >= 3) {
    const otros = deduplicarUltima(cands.filter((c) => c.tipo === "otro" || c.tipo === "estructura"));
    const todo = [...principales, ...otros].sort((a, b) => a.pagina - b.pagina || a.item - b.item);
    return { modo: "apartados", sinTexto, entradas: todo.map((c) => aEntrada(c, c.nivel === 0 && c.tipo === "apartado" ? false : c.tipo === "estructura")) };
  }

  // 4. Una entrada por pagina.
  return indicePorPaginas(titulosDePagina(porPagina, cands.filter((c) => c.tipo !== "apartado" || mayusculas(c.titulo) >= 0.7).map((c) => aEntrada(c, false))), sinTexto);
}

// ------------------------------------------------------------------ por paginas

const claveLinea = (t: string) => sinTildes(t.toLowerCase()).replace(/[^a-z]/g, "").slice(0, 30);

// De los renglones candidatos de cada pagina, el primero que no es una cabecera que
// se repite de pagina en pagina (el nombre del plan, «NORMAS URBANISTICAS»…).
function sinCabeceras(candidatas: string[][]): string[] {
  const veces = new Map<string, number>();
  for (const c of candidatas) for (const k of new Set(c.map(claveLinea))) if (k.length >= 4) veces.set(k, (veces.get(k) ?? 0) + 1);
  const tope = Math.max(3, Math.ceil(candidatas.length * 0.2));
  return candidatas.map((c) => c.find((t) => (veces.get(claveLinea(t)) ?? 0) < tope && claveLinea(t).length >= 4) ?? "");
}

// Titulo de cada pagina para el indice por paginas: el encabezado que se haya
// reconocido en ella, si lo hay; si no, su primer renglon con cuerpo (dos palabras
// de verdad) que no sea la cabecera repetida.
function titulosDePagina(porPagina: Linea[][], encabezados: EntradaIndice[] = []): string[] {
  const dePagina = new Map<number, string>();
  for (const e of encabezados) {
    if (e.clave.startsWith("g") || dePagina.has(e.pagina)) continue;
    dePagina.set(e.pagina, `${e.referencia} ${e.titulo}`.trim());
  }
  const conCuerpo = (t: string) => t.split(/\s+/).filter((w) => w.replace(new RegExp(`[^${LETRA}]`, "g"), "").length >= 4).length >= 2;
  const libres = sinCabeceras(
    porPagina.map((ls) => ls.filter((l) => l.texto.length >= 10 && l.texto.length <= 160 && legible(l.texto) && conCuerpo(l.texto)).slice(0, 5).map((l) => tituloLimpio(l.texto))),
  );
  return libres.map((t, i) => dePagina.get(i) ?? t);
}

// El rotulo en mayusculas que va justo encima de donde vuelve a empezar la cuenta
// («ORDENANZA FISCAL N.º 3», «ANEJO DE CALCULO»): titulo de la parte.
function rotuloEncima(lineas: Linea[], item: number): string {
  const antes = lineas.filter((l) => l.item < item).slice(-6).reverse();
  const r = antes.find((l) => l.texto.length >= 8 && l.texto.length <= 120 && mayusculas(l.texto) >= 0.7 && legible(l.texto) && !candidato(l) && !/^(p[aá]g(ina|\.)?|hoja|folio)\s*\.?\s*\d/i.test(l.texto));
  return r ? tituloLimpio(r.texto) : "";
}

function indicePorPaginas(titulos: string[], sinTexto: boolean): IndicePdf {
  return {
    modo: "paginas",
    sinTexto,
    entradas: titulos.map((t, i) => ({
      clave: `p${i}`,
      referencia: `Página ${i + 1}`,
      titulo: t.slice(0, 90),
      nivel: 0,
      estructural: false,
      pagina: i,
      item: -1,
    })),
  };
}

// ------------------------------------------------------------------ partes

// Rango de un encabezado por lo que dice, para saber quien cuelga de quien: libro y
// titulo, anexo, capitulo, seccion, articulo y apartado numerado.
function rango(ref: string): number {
  const r = sinTildes(ref.toLowerCase()).trim();
  if (/^(libro|llibre|parte?|titulo|titol)\b/.test(r)) return 0;
  if (/^(anexo|annex|apendi|disposici|preambul|exposici)/.test(r)) return 1;
  if (/^cap(itulo|itol|\.)/.test(r)) return 2;
  if (/^seccio/.test(r)) return 3;
  if (/^subseccio/.test(r)) return 4;
  if (/^(art|article|artigo|artikulua)/.test(r)) return 6;
  if (/^\d{1,2}(\.\d{1,3}){0,3}\.?$/.test(r)) return 10 + r.replace(/\.$/, "").split(".").length;
  return 5;
}

function alPrincipio(ref: string, r: number): boolean {
  if (r >= 10) return Number(ref.split(".")[0]) <= 2;
  const v = ref.trim().split(/\s+/).slice(1).join(" ").replace(/[.ºª°]/g, "").trim();
  if (r === 6) return (numeroArticulo(v) ?? 99) <= 2;
  return (romano(v) ?? 99) <= 1;
}

// Cuando una referencia vuelve a salir («Articulo 1», «1», «Capitulo I») sin que en
// medio haya un encabezado de mas rango que lo explique, el PDF junta varios
// documentos: cada tramo va bajo una «Parte N» con el primer renglon de su pagina.
// Si lo que vuelve a empezar son uno o dos renglones numerados y luego sigue la
// cuenta de antes, era una lista del texto y se quita.
export function agruparPartes(entradas: EntradaIndice[], tituloDeParte: (pagina: number, item: number) => string): EntradaIndice[] {
  const E = entradas;
  const rg = E.map((e) => rango(e.referencia));
  const clave = (e: EntradaIndice) => sinTildes(e.referencia.toLowerCase()).replace(/[\s.]+$/, "").replace(/\s+/g, " ");
  const nums = (e: EntradaIndice) => e.referencia.replace(/\.$/, "").split(".").map(Number);
  const fuera = new Set<number>();
  const inicios: number[] = [];
  let vistos = new Map<string, number>();
  let desde = 0;
  for (let i = 0; i < E.length; i++) {
    if (fuera.has(i)) continue;
    const r = rg[i];
    if (r === 5 || r === 1 || !E[i].referencia) continue; // texto libre y anexos no abren parte
    const k = clave(E[i]);
    const previo = vistos.get(k);
    if (previo !== undefined && previo >= desde) {
      let explicado = false;
      for (let j = i - 1; j > previo && j >= i - 4000; j--) {
        if (fuera.has(j)) continue;
        if (rg[j] < r || E[j].nivel < E[i].nivel) { explicado = true; break; }
      }
      if (!explicado && r >= 10) {
        // ¿Lista de uno o dos renglones? Se mira cuanto dura la cuenta nueva antes
        // de que vuelva la de antes.
        const tramo: number[] = [i];
        let ultimo = nums(E[i]);
        for (let j = i + 1; j < E.length && tramo.length < 300; j++) {
          if (rg[j] < 10) break;
          const v = nums(E[j]);
          if (!(menorIgual(ultimo, v) && v[0] <= ultimo[0] + 1)) break;
          tramo.push(j);
          ultimo = v;
        }
        // Lista del texto, no otro documento: dos renglones, o todos en la misma pagina.
        if (tramo.length < 3 || E[tramo[tramo.length - 1]].pagina === E[i].pagina) {
          tramo.forEach((x) => fuera.add(x));
          continue;
        }
      }
      if (!explicado && r <= 4) {
        // Sumario sin puntos: un bloque de titulos y capitulos, sin articulos, que
        // vuelve a salir entero mas adelante. Se quita el bloque, no se abre parte.
        const bloque: number[] = [];
        for (let j = desde; j < i; j++) if (!fuera.has(j)) bloque.push(j);
        if (bloque.length >= 2 && !bloque.some((j) => rg[j] >= 6)) {
          const despues = new Set<string>();
          for (let j = i; j < E.length; j++) despues.add(clave(E[j]));
          const conClave = bloque.filter((j) => rg[j] <= 4 && rg[j] !== 1);
          if (conClave.filter((j) => despues.has(clave(E[j]))).length >= conClave.length * 0.6) {
            // (el preambulo que va justo antes del cuerpo se queda)
            const ultimoDelBloque = bloque[bloque.length - 1];
            bloque.forEach((j) => (j === ultimoDelBloque && /^(pre[aá]mbul|exposici)/i.test(E[j].referencia)) || fuera.add(j));
            desde = i;
            vistos = new Map([[k, i]]);
            continue;
          }
        }
      }
      // Solo abre parte lo que vuelve al principio («Articulo 1», «1», «Capitulo I»):
      // un «Capitulo 3» repetido suelto es una errata del documento.
      if (!explicado && !alPrincipio(E[i].referencia, r)) {
        vistos.set(k, i);
        continue;
      }
      if (!explicado) {
        inicios.push(i);
        desde = i;
        vistos = new Map();
      }
    }
    vistos.set(k, i);
  }
  if (!inicios.length && !fuera.size) return entradas;
  const res: EntradaIndice[] = [];
  const parte = (n: number, e: EntradaIndice): EntradaIndice => ({
    clave: `g${n}`, referencia: `Parte ${n}`, titulo: tituloDeParte(e.pagina, e.item).slice(0, 90), nivel: 0, estructural: true, pagina: e.pagina, item: -1,
  });
  // El renglon de la pagina no vale de titulo de la parte si es su primer apartado.
  const distinto = (p: EntradaIndice, e: EntradaIndice): EntradaIndice => {
    const a = claveLinea(p.titulo), b = claveLinea(`${e.referencia} ${e.titulo}`);
    return a && b && (a.includes(b.slice(0, 12)) || b.includes(a.slice(0, 12))) ? { ...p, titulo: "" } : p;
  };
  const primera = E.findIndex((_, i) => !fuera.has(i));
  let n = 1;
  E.forEach((e, i) => {
    if (fuera.has(i)) return;
    if (inicios.length && i === primera) res.push(distinto(parte(n++, e), e));
    if (inicios.includes(i)) res.push(distinto(parte(n++, e), e));
    res.push(e);
  });
  return res;
}

// Un mismo «Articulo N» repetido: si hay uno en una pagina de sumario ya se quito;
// de los que quedan vale el ultimo solo si el primero esta en las primeras paginas
// y el segundo despues (sumario sin puntos); si no, el primero (el segundo es una
// cita que empieza linea).
function deduplicarCitas(arts: Candidato[]): Candidato[] {
  const vistos = new Map<string, Candidato[]>();
  for (const a of arts) {
    const l = vistos.get(a.clave) ?? [];
    l.push(a);
    vistos.set(a.clave, l);
  }
  const fuera = new Set<Candidato>();
  for (const l of vistos.values()) {
    if (l.length < 2) continue;
    // Si la mayoria de duplicados van primero en un bloque de pocas paginas, era
    // sumario: queda el ultimo. Si no, queda el primero.
    const primero = l[0];
    const ultimo = l[l.length - 1];
    const quedar = primero.titulo && ultimo.titulo && primero.pagina < ultimo.pagina && sumarioProbable(arts, primero.pagina) ? ultimo : primero;
    l.forEach((x) => x !== quedar && fuera.add(x));
  }
  return arts.filter((a) => !fuera.has(a));
}

function sumarioProbable(arts: Candidato[], pagina: number): boolean {
  return arts.filter((a) => a.pagina === pagina).length >= 5;
}

// Donde esta en la pagina el encabezado de un marcador. 13/12: en el BOE (y en casi
// todo PDF con marcadores) el capitulo va en dos renglones («CAPÍTULO II» y debajo
// «Aspectos generales») y el marcador los trae juntos: no casaba con ninguno y el
// salto iba al principio de la pagina (7.782 de 12.447 capitulos, titulos y secciones
// del corpus). Ahora se prueba el renglon solo, el renglon con los siguientes y, si
// el titulo del marcador no es el del texto, el renglon que es justo el rotulo.
const CLASE_ROTULO: Record<string, string> = { capitulo: "c", capitol: "c", titulo: "t", titol: "t", seccion: "s", seccio: "s", subseccion: "ss", subseccio: "ss", libro: "l", llibre: "l", anexo: "a", annex: "a" };
function claseYNumero(xE: string): [string, number] | null {
  const m = xE.match(/^(capitulo|capitol|titulo|titol|seccion|seccio|subseccion|subseccio|libro|llibre|anexo|annex) ([a-z0-9]+)(?: |$)/);
  if (!m) return null;
  const n = romano(m[2]) ?? romano(m[2].replace(/a$/, "o")) ?? romano(m[2].replace(/a$/, ""));
  return n === null ? null : [CLASE_ROTULO[m[1]], n];
}

function lineaDelTitulo(todas: Linea[], titulo: string, desde = -1, hasta = Infinity): number {
  const lineas = desde < 0 && hasta === Infinity ? todas : todas.filter((l) => l.item >= desde && l.item <= hasta);
  const norm = (t: string) => sinTildes(t.toLowerCase()).replace(/[^a-z0-9]/g, "");
  // Con espacios, para saber donde acaba una palabra: «CAPITULO XXXI» no es el
  // principio de «CAPITULO XXXIII».
  const k = norm(titulo).slice(0, 40);
  if (k.length < 4) return -1;
  const kE = normE(titulo);
  const ns = lineas.map((x) => norm(x.texto));
  const nsE = lineas.map((x) => normE(x.texto));
  // 1. El rotulo entero («Disposicion final segunda» no es la «primera», que empieza
  //    igual), o el renglon que es el principio del rotulo hasta el final de una palabra.
  let i = ns.findIndex((x, q) => x.startsWith(k) || (x.length >= 8 && (kE === nsE[q] || kE.startsWith(nsE[q] + " "))));
  if (i >= 0) return lineas[i].item;
  // 2. El rotulo en varios renglones («CAPITULO II» y debajo «Aspectos generales»).
  for (i = 0; i < ns.length; i++) {
    let acc = ns[i];
    if (acc.length < 3 || !k.startsWith(acc)) continue;
    for (let j = i + 1; j < Math.min(ns.length, i + 4); j++) {
      acc += ns[j];
      if (acc.length >= k.length) { if (acc.startsWith(k)) return lineas[i].item; break; }
      if (!k.startsWith(acc)) break;
    }
  }
  // 3. El titulo del marcador no coincide con el del texto: vale el renglon que
  //    empieza por su referencia entera («Disposicion adicional decimotercera»).
  const refE = normE(partirMarcador(titulo).referencia);
  const art = refE.match(/^art[a-z]* (\d+(?: \d+)*(?: (?:bis|ter|quater))?)$/);
  if (art) {
    // «Art. 13» del marcador y «Articulo 13.-» en el texto.
    const re = new RegExp(`^art[a-z]* ${art[1]}( |$)(?!bis|ter|quater)`);
    i = nsE.findIndex((x) => re.test(x));
    return i >= 0 ? lineas[i].item : -1;
  }
  if (/[a-z]{3}/.test(refE) && refE.length >= 6) {
    i = nsE.findIndex((x) => x === refE || x.startsWith(refE + " "));
    if (i < 0) {
      // «Capitulo I» en el marcador y «CAPITULO PRIMERO» en el texto (o al reves).
      const cl = claseYNumero(refE);
      if (cl && refE.split(" ").length === 2) i = nsE.findIndex((x) => { const c = claseYNumero(x); return !!c && c[0] === cl[0] && c[1] === cl[1]; });
    }
    return i >= 0 ? lineas[i].item : -1;
  }
  const k12 = k.slice(0, 12);
  i = ns.findIndex((x) => x.startsWith(k12));
  return i >= 0 ? lineas[i].item : -1;
}

// Marcadores de pdf.js (getOutline) a una lista plana con su pagina.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function marcadoresDePdf(pdf: any): Promise<MarcadorPdf[]> {
  const res: MarcadorPdf[] = [];
  let outline: unknown[] | null = null;
  try {
    outline = await pdf.getOutline();
  } catch {
    return res;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recorrer = async (lista: any[], nivel: number) => {
    for (const o of lista) {
      if (res.length > 3000) return;
      let pagina: number | null = null;
      try {
        let dest = o.dest;
        if (typeof dest === "string") dest = await pdf.getDestination(dest);
        if (Array.isArray(dest) && dest[0]) pagina = typeof dest[0] === "number" ? dest[0] : await pdf.getPageIndex(dest[0]);
      } catch {
        pagina = null;
      }
      res.push({ titulo: String(o.title ?? "").replace(/\s+/g, " ").trim(), pagina, nivel });
      if (Array.isArray(o.items) && o.items.length) await recorrer(o.items, nivel + 1);
    }
  };
  if (Array.isArray(outline)) await recorrer(outline, 0);
  return res;
}

// Trozos de texto de una pagina de pdf.js con su posicion.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function itemsDePdfjs(items: any[]): ItemPdf[] {
  return items.map((it) =>
    typeof it?.str === "string"
      ? { str: it.str, x: it.transform?.[4] ?? 0, y: it.transform?.[5] ?? 0, eol: !!it.hasEOL }
      : { str: "", x: 0, y: 0, eol: false },
  );
}
