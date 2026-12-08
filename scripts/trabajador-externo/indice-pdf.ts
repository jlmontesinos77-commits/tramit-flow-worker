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
  /^(?:ART[IÍ]CULO|Art[ií]culo|ARTICLE|Article|ARTIGO|Artigo|ARTIKULUA|Artikulua|ART\s?\.|Art\s?\.|Art[ºo°]\.?|ARTº)\s*(\d+(?:[.\-]\d+)*|[A-Za-zÁÉÍÓÚáéíóú]+)\s*(?:[ºo°ª]\.?)?\s*(bis|ter|qu[aá]ter|quinquies|sexies)?\b\s*(.*)$/;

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
      titulo: resto.replace(/^[.\-–—:]\s*/, ""), nivel: NIVEL_ESTRUCTURA[tipoE] ?? 1,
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
    if (resto && !/^[.\-–—:)|]/.test(resto) && !/^[A-ZÁÉÍÓÚÑ¿«"]/.test(resto)) return null;
    if (/^(de|del|y|o|en|a)\b/i.test(resto)) return null;
    // Se respeta la lengua del documento: «Article 5» (ca/val), «Artigo 5» (gl).
    const palabra = /^article/i.test(t) ? "Article" : /^artigo/i.test(t) ? "Artigo" : /^artikulua/i.test(t) ? "Artikulua" : "Artículo";
    const ref = `${palabra} ${m[1]}${m[2] ? " " + m[2] : ""}`;
    return {
      ...l, tipo: "articulo", referencia: ref, titulo: resto.replace(/^[.\-–—:)|]\s*/, ""), nivel: 2, num,
      nums: /^\d/.test(m[1]) ? m[1].split(/[.\-]/).filter(Boolean).map(Number) : [num],
      clave: sinTildes(`art ${m[1]} ${m[2] ?? ""}`.toLowerCase()).trim(),
    };
  }
  m = t.match(OTROS);
  if (m) {
    const partes = t.split(/[.\-–—:]\s+/);
    return {
      ...l, tipo: "otro", referencia: partes[0].slice(0, 80), titulo: partes.slice(1).join(". ").slice(0, 160), nivel: 1,
      clave: claveCon(partes[0], partes.slice(1).join(" ")),
    };
  }
  m = t.match(APARTADO);
  if (m && t.length <= 140) {
    const titulo = m[2].trim();
    // Un apartado es un titulo: en mayusculas, o corto y terminado sin seguir la frase.
    const esTitulo = mayusculas(titulo) >= 0.7 || (titulo.length <= 90 && !/[,;]$/.test(titulo) && /\.$|[A-Za-zÁÉÍÓÚáéíóú]$/.test(titulo) && titulo.split(" ").length <= 12);
    if (!esTitulo) return null;
    if (/^[,;]/.test(titulo)) return null;
    if (/^\d{4}$/.test(m[1])) return null; // un año
    const prof = m[1].split(".").length;
    return {
      ...l, tipo: "apartado", referencia: m[1], titulo: titulo.replace(/[.:]$/, ""), nivel: prof - 1,
      clave: claveCon(`ap ${m[1]}`, titulo),
    };
  }
  return null;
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
  const r = indiceSoloPdf(paginas, marcadores);
  // Escaneado sin texto: si el OCR de la norma ya saco sus articulos con su pagina,
  // el indice son esos articulos (el salto va a su pagina; dentro de la pagina no se
  // sabe donde, porque el PDF no tiene texto).
  if (r.modo === "paginas" && r.sinTexto) {
    const deOcr = indiceDesdeOcr(ocr, paginas.length);
    if (deOcr.length >= 3) return { modo: "ocr", sinTexto: true, entradas: deOcr };
  }
  return r;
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

function indiceSoloPdf(paginas: PaginaPdf[], marcadores: MarcadorPdf[]): IndicePdf {
  const n = paginas.length;
  const porPagina = paginas.map((p, i) => lineasDePagina(p, i));
  const caracteres = porPagina.reduce((s, ls) => s + ls.reduce((t, l) => t + l.texto.length, 0), 0);
  const sinTexto = caracteres < 40 * Math.max(1, n) * 0.25;

  // 1. Marcadores del propio PDF.
  let buenos = marcadores.filter((m) => m.pagina !== null && m.pagina >= 0 && m.pagina < n && m.titulo.trim());
  // Marcadores que son nombres de fichero o codigos («33_001», «MEMORIA.pdf»): no
  // sirven de indice.
  const conPalabras = buenos.filter((m) => /[A-Za-zÁÉÍÓÚáéíóúÑñ]{4}/.test(m.titulo) && !/\.(pdf|docx?|dwg)$/i.test(m.titulo.trim()));
  if (conPalabras.length < buenos.length * 0.6) buenos = [];
  const delTexto = buenos.length >= 3 && buenos.length < 10 ? indiceDelTexto(porPagina, sinTexto) : null;
  if (buenos.length >= 3 && !(delTexto && delTexto.modo !== "paginas" && delTexto.entradas.length > buenos.length * 2)) {
    return {
      modo: "marcadores",
      sinTexto,
      entradas: buenos.map((m, i) => ({
        clave: `m${i}`,
        referencia: m.titulo.trim().slice(0, 120),
        titulo: "",
        nivel: Math.min(m.nivel, 5),
        estructural: m.nivel === 0,
        pagina: m.pagina as number,
        item: lineaDelTitulo(porPagina[m.pagina as number] ?? [], m.titulo),
      })),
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
    for (const l of lineas) {
      if (SUMARIO.test(l.texto)) continue;
      const c = candidato(l);
      if (c) deLaPagina.push(c);
    }
    if (esPaginaSumario(lineas, deLaPagina)) return;
    cands.push(...deLaPagina);
  });

  const arts = deduplicarCitas(cands.filter((c) => c.tipo === "articulo"));
  const coherentes = articulosCoherentes(arts);
  if (coherentes.size >= 3) {
    const estructura = titulosEnOrden(deduplicarUltima(cands.filter((c) => c.tipo === "estructura" || c.tipo === "otro")));
    const buenos = arts.filter((a) => coherentes.has(a));
    // Lo que va antes del articulado (memoria, justificacion) entra por sus apartados
    // principales, para que esas paginas tambien tengan indice.
    const primera = Math.min(...[...buenos, ...estructura].map((c) => c.pagina));
    const previos = apartadosCoherentes(deduplicarUltima(cands.filter((c) => c.tipo === "apartado" && c.pagina < primera))).filter((c) => c.nivel === 0 && mayusculas(c.titulo) >= 0.7 && /[A-ZÁÉÍÓÚÑ]{4}/.test(c.titulo));
    const todo = [...previos, ...estructura, ...buenos].sort((a, b) => a.pagina - b.pagina || a.item - b.item);
    return { modo: "articulado", sinTexto, entradas: todo.map((c) => aEntrada(c, c.tipo === "estructura")) };
  }

  const aps = apartadosCoherentes(deduplicarUltima(cands.filter((c) => c.tipo === "apartado")));
  const principales = aps.filter((a) => a.nivel <= 2);
  if (principales.length >= 3) {
    const otros = deduplicarUltima(cands.filter((c) => c.tipo === "otro" || c.tipo === "estructura"));
    const todo = [...principales, ...otros].sort((a, b) => a.pagina - b.pagina || a.item - b.item);
    return { modo: "apartados", sinTexto, entradas: todo.map((c) => aEntrada(c, c.nivel === 0 && c.tipo === "apartado" ? false : c.tipo === "estructura")) };
  }

  // 4. Una entrada por pagina.
  return {
    modo: "paginas",
    sinTexto,
    entradas: Array.from({ length: n }, (_, i) => ({
      clave: `p${i}`,
      referencia: `Página ${i + 1}`,
      titulo: (porPagina[i]?.find((l) => l.texto.length >= 6)?.texto ?? "").slice(0, 90),
      nivel: 0,
      estructural: false,
      pagina: i,
      item: -1,
    })),
  };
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

function lineaDelTitulo(lineas: Linea[], titulo: string): number {
  const k = sinTildes(titulo.toLowerCase()).replace(/[^a-z0-9]/g, "").slice(0, 24);
  if (k.length < 4) return -1;
  const l = lineas.find((x) => sinTildes(x.texto.toLowerCase()).replace(/[^a-z0-9]/g, "").startsWith(k.slice(0, 12)));
  return l ? l.item : -1;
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
