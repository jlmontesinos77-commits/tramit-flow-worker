"use strict";
var IDXB = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // ../tn/src/lib/indice-pdf.ts
  var indice_pdf_exports = {};
  __export(indice_pdf_exports, {
    agruparPartes: () => agruparPartes,
    completarConBase: () => completarConBase,
    indiceDesdeOcr: () => indiceDesdeOcr,
    indiceDesdePdf: () => indiceDesdePdf,
    itemsDePdfjs: () => itemsDePdfjs,
    legible: () => legible,
    lineasDePagina: () => lineasDePagina,
    marcadoresDePdf: () => marcadoresDePdf,
    ocrFiable: () => ocrFiable,
    partirMarcador: () => partirMarcador,
    tituloLimpio: () => tituloLimpio
  });
  function lineasDePagina(p, pagina) {
    if (!p) return [];
    const res = [];
    let actual = null;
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
  var ORDINALES = {
    primero: 1,
    primer: 1,
    segundo: 2,
    tercero: 3,
    tercer: 3,
    cuarto: 4,
    quinto: 5,
    sexto: 6,
    septimo: 7,
    setimo: 7,
    octavo: 8,
    noveno: 9,
    decimo: 10,
    undecimo: 11,
    duodecimo: 12,
    decimotercero: 13,
    decimocuarto: 14,
    decimoquinto: 15,
    decimosexto: 16,
    decimoseptimo: 17,
    decimoctavo: 18,
    decimonoveno: 19,
    vigesimo: 20,
    unico: 1,
    segon: 2,
    quart: 4,
    cinque: 5,
    sise: 6,
    sete: 7,
    vuite: 8,
    nove: 9,
    dese: 10,
    unic: 1,
    primeiro: 1,
    terceiro: 3
  };
  var sinTildes = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  var SUMARIO = /(\.{4,}|…{2,}|_{4,}|·{4,}|\s{4,})\s*\d{1,4}\s*$|\s\.\s?\.\s?\.\s?\.[\s.]*\d{1,4}\s*$/;
  var ESTRUCTURA = /^(LIBRO|LLIBRE|PARTE|PART|T[IÍ]TULO|T[IÍ]TOL|CAP[IÍ]TULO|CAP[IÍ]TOL|SECCI[OÓ]N?|SUBSECCI[OÓ]N?|Libro|Llibre|Parte|Part|T[ií]tulo|T[ií]tol|Cap[ií]tulo|Cap[ií]tol|Secci[oó]n?|Subsecci[oó]n?)\s+([IVXLCDM]+\b|\d+\.?\s?[ºª°]?|[A-Za-zÁÉÍÓÚáéíóú]+(?:\s|$|\.))/;
  var NIVEL_ESTRUCTURA = {
    libro: 0,
    llibre: 0,
    parte: 0,
    part: 0,
    titulo: 0,
    titol: 0,
    capitulo: 1,
    capitol: 1,
    seccion: 2,
    seccio: 2,
    subseccion: 3,
    subseccio: 3
  };
  var ARTICULO = /^(?:ART[IÍ]CULO|Art[ií]culo|ARTICLE|Article|ARTIGO|Artigo|ARTIKULUA|Artikulua|ART\s?\.|Art\s?\.|Art[ºo°]\.?|ARTº|ART(?=\s+\d)|Art(?=\s+\d))\s*(\d+(?:[.\-]\d+)*|[A-Za-zÁÉÍÓÚáéíóú]+)\s*(?:[ºo°ª]\.?)?\s*(bis|ter|qu[aá]ter|quinquies|sexies)?\b\s*(.*)$/;
  var OTROS = /^(Disposici[oó]n\s+(?:adicional|transitoria|derogatoria|final)\b.*|DISPOSICI[OÓ]N\s+(?:ADICIONAL|TRANSITORIA|DEROGATORIA|FINAL)\b.*|DISPOSICIONES\s+(?:ADICIONALES|TRANSITORIAS|DEROGATORIAS|FINALES)\b.*|Disposiciones\s+(?:adicionales|transitorias|derogatorias|finales)\b.*|Disposici[oó]\s+(?:addicional|transit[oò]ria|derogat[oò]ria|final)\b.*|DISPOSICI[OÓ]\s+(?:ADDICIONAL|TRANSIT[OÒ]RIA|DEROGAT[OÒ]RIA|FINAL)\b.*|ANEXO\b.*|ANNEX\b.*|Anexo\s+[IVXLC\d]+\b.*|Annex\s+[IVXLC\d]+\b.*|PRE[AÁ]MBULO\b.*|PRE[AÀ]MBUL\b.*|Pre[aá]mbulo\s*$|Pre[aà]mbul\s*$|EXPOSICI[OÓ]N DE MOTIVOS\b.*|Exposici[oó]n de motivos\s*$)/;
  var APARTADO = /^(\d{1,2}(?:\.\d{1,2}){0,3})\.?[\s.\-–—)]+([A-ZÁÉÍÓÚÑÜ¿«"][^]{2,})$/;
  function mayusculas(s) {
    const letras = s.replace(/[^A-Za-zÁÉÍÓÚÑÜáéíóúñü]/g, "");
    if (!letras) return 0;
    return letras.replace(/[^A-ZÁÉÍÓÚÑÜ]/g, "").length / letras.length;
  }
  function claveCon(ref, titulo) {
    const t = sinTildes(titulo.toLowerCase()).replace(/[^a-z0-9]/g, "").slice(0, 20);
    return sinTildes(ref.toLowerCase()).replace(/\s+/g, " ").trim() + "|" + t;
  }
  function numeroArticulo(n) {
    const d = n.match(/^\d+/);
    if (d) return Number(d[0]);
    const o = ORDINALES[sinTildes(n.toLowerCase())];
    return o ?? null;
  }
  var LETRA = "A-Za-z\xC1\xC9\xCD\xD3\xDA\xC0\xC8\xD2\xDC\xCF\xD1\xC7\xE1\xE9\xED\xF3\xFA\xE0\xE8\xF2\xFC\xEF\xF1\xE7";
  function legible(t) {
    const s = t.trim();
    if (!s) return false;
    if (!new RegExp(`[${LETRA}]*[AEIOU\xC1\xC9\xCD\xD3\xDA\xC0\xC8\xD2aeiou\xE1\xE9\xED\xF3\xFA\xE0\xE8\xF2][${LETRA}]*`).test(s)) return false;
    const palabras = s.split(/\s+/).filter((w) => new RegExp(`[${LETRA}]`).test(w));
    const letras = (w) => w.replace(new RegExp(`[^${LETRA}]`, "g"), "").length;
    const conVocal = (w) => /[AEIOUÁÉÍÓÚÀÈÒaeiouáéíóúàèò]/.test(w);
    if (!palabras.some((w) => letras(w) >= 4 && conVocal(w)) && palabras.filter((w) => letras(w) >= 3 && conVocal(w)).length < 2) return false;
    const sueltas = palabras.filter((w) => w.replace(new RegExp(`[^${LETRA}]`, "g"), "").length <= 1).length;
    if (palabras.length >= 4 && sueltas / palabras.length > 0.4) return false;
    const ruido = (s.match(/[~|=_¬^`{}<>\\#*¡!?¿;]/g) ?? []).length;
    return ruido / s.length <= 0.12;
  }
  function tituloLimpio(t) {
    let s = t.replace(/_/g, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/^[\s|~=¬»«—–\-.,:;\]\[)(]+(?=\S)/, "");
    s = s.replace(/^["“”'’]\s+/, "");
    s = s.replace(/(\s[~|=¬]+|[~|=¬]+\s|\s[—–]{2,}).*$/, "");
    const corte = s.search(new RegExp(`(?<=[${LETRA})]{3})\\.\\s?[-\u2013\u2014]\\s|(?<=[${LETRA})]{3})\\.\\s+(?=[A-Z\xC1\xC9\xCD\xD3\xDA\xBF][a-z\xE1\xE9\xED\xF3\xFA\xF1]+\\s)`));
    if (corte >= 3) s = s.slice(0, corte);
    return s.replace(/\.\s+\S{1,2}$/, "").replace(/[\s.:\-–—|]+$/, "").trim();
  }
  var FRASE = /^(El|La|Los|Las|Un|Una|Unos|Unas|Se|Si|En|Cuando|Para|Por|Como|Cualquier|Todo|Toda|Todos|Todas|Sin|No|Queda|Quedan|Ser[áa]n?|Deber[áa]n?|Podr[áa]n?|Els|Les|Qualsevol|Quan|Per|Tot|Tots|Aquest|Aquesta|Este|Esta|Estos|Estas|Dicho|Dicha|Ning[uú]n|Ninguna|Cada|Una vegada|Pel que)\s/;
  var A_MEDIAS = /\s(de|del|la|el|los|las|que|y|e|o|u|en|a|al|con|por|para|un|una|se|su|sus|i|amb|els|les|dels|pel|per|lo|como|sobre|entre|seg[uú]n)$/i;
  function esFrase(titulo) {
    const n = titulo.split(/\s+/).length;
    if (A_MEDIAS.test(titulo)) return true;
    return n > 6 && FRASE.test(titulo);
  }
  var PUNTOS_GUIA = /\.{5,}|(?:\.\s){4,}|…{2,}|_{5,}/;
  function candidato(l) {
    const t = l.texto;
    if (t.length > 220) return null;
    if (PUNTOS_GUIA.test(t)) return null;
    let m = t.match(ESTRUCTURA);
    if (m) {
      const resto = t.slice(m[0].length).trim();
      const val = m[2].trim().replace(/\.$/, "");
      if (/^[A-Za-zÁÉÍÓÚáéíóú]+$/.test(val) && !/^[IVXLCDM]+$/.test(val) && ORDINALES[sinTildes(val.toLowerCase())] === void 0 && !/^preliminar$/i.test(val)) {
        return null;
      }
      if (resto && !/^[.\-–—:)|]/.test(resto) && !/^[A-ZÁÉÍÓÚÑ¿«"\d]/.test(resto)) return null;
      const tipoE = sinTildes(m[1].toLowerCase());
      return {
        ...l,
        tipo: "estructura",
        referencia: `${m[1]} ${val}`.replace(/\s+/g, " "),
        titulo: tituloLimpio(resto),
        nivel: NIVEL_ESTRUCTURA[tipoE] ?? 1,
        clave: claveCon(`${tipoE} ${val}`, resto)
      };
    }
    m = t.match(ARTICULO);
    if (m) {
      m[1] = m[1].replace(/\s+/g, "");
      const num = numeroArticulo(m[1]);
      if (num === null) return null;
      const resto = (m[3] ?? "").trim();
      if (resto && !/^[.\-–—:)|]/.test(resto) && !/^[A-ZÁÉÍÓÚÑ¿«"]/.test(resto) && !/^,\s*[A-ZÁÉÍÓÚÑ]/.test(resto)) return null;
      if (/^(de|del|y|o|en|a)\b/i.test(resto)) return null;
      const palabra = /^article/i.test(t) ? "Article" : /^artigo/i.test(t) ? "Artigo" : /^artikulua/i.test(t) ? "Artikulua" : "Art\xEDculo";
      const ref = `${palabra} ${m[1]}${m[2] ? " " + m[2] : ""}`;
      return {
        ...l,
        tipo: "articulo",
        referencia: ref,
        titulo: tituloLimpio(resto),
        nivel: 2,
        num,
        nums: /^\d/.test(m[1]) ? m[1].split(/[.\-]/).filter(Boolean).map(Number) : [num],
        clave: sinTildes(`art ${m[1]} ${m[2] ?? ""}`.toLowerCase()).trim()
      };
    }
    m = t.match(OTROS);
    if (m) {
      const an = t.match(/^(ANEXO|Anexo|ANNEX|Annex)(\s+(?:[IVXLC]+|\d+|[A-Z])\b)?\s*[.:\-–—]*\s*(.*)$/);
      if (an) {
        const resto = an[3].trim();
        if (/^[,;]/.test(resto) || /^(y|e|o|i|de|del|que|en|para|al|a|se|con)\b/.test(resto) || /^[a-záéíóúñ]/.test(resto) || /[a-záéíóúñ]-$/.test(resto)) return null;
        const ref = `${an[1]}${an[2] ?? ""}`.replace(/\s+/g, " ");
        return { ...l, tipo: "otro", referencia: ref, titulo: tituloLimpio(resto).slice(0, 160), nivel: 1, clave: claveCon(ref, resto) };
      }
      const partes = t.split(/[.\-–—:]\s+/);
      return {
        ...l,
        tipo: "otro",
        referencia: partes[0].slice(0, 80),
        titulo: partes.slice(1).join(". ").slice(0, 160),
        nivel: 1,
        clave: claveCon(partes[0], partes.slice(1).join(" "))
      };
    }
    m = t.match(APARTADO);
    if (m && t.length <= 140) {
      const titulo = tituloLimpio(m[2]);
      if (titulo.length < 3 || !legible(titulo)) return null;
      if (/\d[.,]\d{2}(\s*(€|euros?|ptas?|%))?\s*\W*$/i.test(titulo)) return null;
      const esTitulo = mayusculas(titulo) >= 0.7 || titulo.length <= 80 && !/[,;]$/.test(titulo) && titulo.split(" ").length <= 10 && !esFrase(titulo);
      if (!esTitulo) return null;
      if (/^[,;]/.test(titulo)) return null;
      if (/^\d{4}$/.test(m[1])) return null;
      const prof = m[1].split(".").length;
      return {
        ...l,
        tipo: "apartado",
        referencia: m[1],
        titulo,
        nivel: prof - 1,
        clave: claveCon(`ap ${m[1]}`, titulo)
      };
    }
    return null;
  }
  function esPaginaSumario(lineas, cands) {
    if (lineas.length < 6) return false;
    const conNumero = lineas.filter((l) => /\s\d{1,4}\s*$/.test(l.texto)).length;
    if (conNumero >= 6 && conNumero / lineas.length >= 0.4) return true;
    if (/^\s*(INDICE|ÍNDICE|SUMARIO|Índice|Indice|Sumario)\b/.test(lineas.slice(0, 4).map((l) => l.texto).join(" "))) return true;
    const aps = cands.filter((c) => c.tipo === "apartado");
    const letras = lineas.reduce((s, l) => s + l.texto.length, 0);
    if (aps.length >= 5 && new Set(aps.map((c) => c.referencia.split(".")[0])).size >= 3 && letras / aps.length < 250) return true;
    return cands.length >= 8 && cands.length / lineas.length >= 0.55;
  }
  function articulosCoherentes(arts) {
    const tramos = [];
    let tramo = [];
    for (const a of arts) {
      if (a.num === 1 && tramo.length >= 3 && tramo.some((x) => (x.num ?? 0) >= 3)) {
        tramos.push(tramo);
        tramo = [];
      }
      tramo.push(a);
    }
    if (tramo.length) tramos.push(tramo);
    const quedan = /* @__PURE__ */ new Set();
    for (const t of tramos) {
      const colas = [];
      const idxCola = [];
      const previo = new Array(t.length).fill(-1);
      t.forEach((a, i) => {
        const v = a.nums ?? [a.num ?? 0];
        let lo = 0, hi = colas.length;
        while (lo < hi) {
          const mid = lo + hi >> 1;
          if (menorIgual(colas[mid], v)) lo = mid + 1;
          else hi = mid;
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
  function numeros(ref) {
    return ref.split(".").map((x) => Number(x));
  }
  function menorIgual(a, b) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      if (a[i] !== b[i]) return a[i] < b[i];
    }
    return a.length <= b.length;
  }
  function apartadosCoherentes(aps) {
    const tramos = [];
    let tramo = [];
    for (const a of aps) {
      const v = numeros(a.referencia);
      if (v.length === 1 && v[0] === 1 && tramo.length >= 3 && tramo.some((x) => numeros(x.referencia)[0] >= 2)) {
        tramos.push(tramo);
        tramo = [];
      }
      tramo.push(a);
    }
    if (tramo.length) tramos.push(tramo);
    const refs = tramos.map((t) => new Set(t.map((x) => x.clave)));
    const validos = tramos.filter((t, i) => {
      if (i === 0 && tramos.length > 1 && numeros(t[0].referencia)[0] > 1) return false;
      const r = refs[i];
      return !refs.slice(i + 1).some((o) => [...r].filter((x) => o.has(x)).length >= Math.max(2, r.size * 0.5));
    });
    const quedan = /* @__PURE__ */ new Set();
    for (const t of validos) {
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
  function sinSaltos(aps) {
    const m = Math.min(aps.length, 1500);
    if (m < 2) return aps;
    const v = aps.slice(0, m).map((a) => numeros(a.referencia)[0]);
    const largo = new Array(m).fill(1);
    const previo = new Array(m).fill(-1);
    let mejor = 0;
    for (let i = 0; i < m; i++) {
      for (let j = Math.max(0, i - 400); j < i; j++) {
        const paso = v[i] - v[j];
        if (paso >= 0 && paso <= 3 || v[i] <= 1 && v[j] > 1) {
          if (largo[j] + 1 > largo[i]) {
            largo[i] = largo[j] + 1;
            previo[i] = j;
          }
        }
      }
      if (largo[i] > largo[mejor]) mejor = i;
    }
    const quedan = /* @__PURE__ */ new Set();
    for (let k = mejor; k >= 0; k = previo[k]) quedan.add(aps[k]);
    return aps.filter((a, i) => i >= m || quedan.has(a));
  }
  function romano(v) {
    if (/^\d+/.test(v)) return parseInt(v, 10);
    const o = ORDINALES[sinTildes(v.toLowerCase())];
    if (o !== void 0) return o;
    if (/^preliminar$/i.test(v)) return 0;
    const R = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1e3 };
    const u = v.toUpperCase();
    if (!/^[IVXLCDM]+$/.test(u)) return null;
    let t = 0;
    for (let i = 0; i < u.length; i++) {
      const a = R[u[i]], b = R[u[i + 1]] ?? 0;
      t += a < b ? -a : a;
    }
    return t;
  }
  function titulosEnOrden(c) {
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
    if (largo[mejor] < tops.length * 0.6) return c;
    const quedan = /* @__PURE__ */ new Set();
    for (let k = mejor; k >= 0; k = previo[k]) quedan.add(tops[k]);
    return c.filter((x) => !(x.tipo === "estructura" && x.nivel === 0) || quedan.has(x));
  }
  function deduplicarEstructura(c) {
    const padres = [];
    const claves = c.map((x) => {
      if (x.tipo !== "estructura") return x.clave;
      padres.length = x.nivel;
      const padre = [...padres].reverse().find((k) => k !== void 0) ?? "";
      padres[x.nivel] = x.clave;
      return x.clave + "@" + padre;
    });
    const ultima = /* @__PURE__ */ new Map();
    claves.forEach((k, i) => ultima.set(k, i));
    return c.filter((_, i) => ultima.get(claves[i]) === i);
  }
  function deduplicarUltima(c) {
    const ultima = /* @__PURE__ */ new Map();
    c.forEach((x, i) => ultima.set(x.clave, i));
    return c.filter((x, i) => ultima.get(x.clave) === i);
  }
  function aEntrada(c, estructural) {
    return {
      clave: `${c.pagina}-${c.item}`,
      referencia: c.referencia,
      titulo: c.titulo.slice(0, 160),
      nivel: c.nivel,
      estructural,
      pagina: c.pagina,
      item: c.item
    };
  }
  function indiceDesdePdf(paginas, marcadores = [], ocr = []) {
    const porPagina = paginas.map((p, i) => lineasDePagina(p, i));
    let r = indiceSoloPdf(porPagina, marcadores);
    if (r.modo !== "paginas") {
      const pulidas = agruparPartes(r.entradas, (p, item) => rotuloEncima(porPagina[p] ?? [], item));
      r = pulidas.filter((e) => !e.clave.startsWith("g")).length >= 3 ? { ...r, entradas: pulidas } : indicePorPaginas(titulosDePagina(porPagina, pulidas), r.sinTexto);
    }
    if (r.modo === "articulado") r = { ...r, entradas: completarConBase(r.entradas, ocr, porPagina) };
    if (r.modo === "paginas") {
      const filas = ocr.filter((a) => !ES_FILA_PAGINA.test((a.referencia ?? "").trim()));
      const deOcr = ocrFiable(indiceDesdeOcr(filas, paginas.length));
      if (deOcr) return { modo: "ocr", sinTexto: r.sinTexto, entradas: agruparPartes(deOcr, () => "") };
    }
    if (r.modo === "paginas" && r.sinTexto) {
      const dePagina = new Array(paginas.length).fill("");
      const candidatas = dePagina.map(() => []);
      for (const a of ocr) {
        const m = (a.referencia ?? "").trim().match(ES_FILA_PAGINA);
        const pag = a.pagina_ini ?? (m ? Number(m[1]) : null);
        if (!m || !pag || pag < 1 || pag > paginas.length) continue;
        const t = tituloLimpio(a.titulo ?? "");
        if (t.length >= 6 && legible(t)) candidatas[pag - 1].push(t);
      }
      return indicePorPaginas(sinCabeceras(candidatas), true);
    }
    return r;
  }
  var NUM_ART = /^(?:art[ií]culo|article|artigo|artikulua|art)\s*\.?\s*(\d+)\s*[ºª°o]?\s*(bis|ter|qu[aá]ter)?\s*$/i;
  function completarConBase(entradas, base, porPagina) {
    if (!base.length) return entradas;
    const n = porPagina.length;
    const clave = (m) => `${Number(m[1])}${m[2] ? " " + m[2].toLowerCase() : ""}`;
    const tiene = /* @__PURE__ */ new Set();
    const conocidos = [];
    let palabra = "Art\xEDculo";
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
    const nuevas = [];
    const vistos = /* @__PURE__ */ new Set();
    const numBase = (a) => {
      const m = (a.referencia ?? "").trim().match(NUM_ART);
      return m ? Number(m[1]) : Infinity;
    };
    for (const a of [...base].sort((x, y) => numBase(x) - numBase(y))) {
      const m = (a.referencia ?? "").trim().match(NUM_ART);
      if (!m || a.pagina_ini === null || a.pagina_ini < 1 || a.pagina_ini > n) continue;
      const k = clave(m);
      if (tiene.has(k) || vistos.has(k)) continue;
      const num = Number(m[1]);
      const p = a.pagina_ini - 1;
      const antes = conocidos.filter((c) => c.num < num).map((c) => c.pagina);
      const despues = conocidos.filter((c) => c.num > num).map((c) => c.pagina);
      if (antes.length && Math.max(...antes) > p) continue;
      if (despues.length && Math.min(...despues) < p) continue;
      if (!antes.length && !despues.length) continue;
      vistos.add(k);
      conocidos.push({ num, pagina: p });
      const re = new RegExp(`^\\W*art\\S*\\s*\\.?\\s*${num}\\b`, "i");
      const linea = (porPagina[p] ?? []).find((l) => re.test(sinTildes(l.texto)));
      const t = tituloLimpio(a.titulo ?? "");
      nuevas.push({
        clave: `b${p}-${linea ? linea.item : num}`,
        referencia: `${palabra} ${num}${m[2] ? " " + m[2].toLowerCase() : ""}`,
        titulo: t && legible(t) && !esFrase(t) ? t.slice(0, 160) : "",
        nivel,
        estructural: false,
        pagina: p,
        item: linea ? linea.item : -1
      });
    }
    if (!nuevas.length) return entradas;
    const res = [...entradas];
    const numDe = (e) => {
      const m = e.referencia.trim().match(NUM_ART);
      return m ? Number(m[1]) : null;
    };
    for (const nueva of nuevas.sort((x, y) => x.pagina - y.pagina)) {
      const num = numDe(nueva);
      let pos = -1;
      for (let i = 0; i < res.length; i++) {
        const v = numDe(res[i]);
        if (v !== null && v < num && res[i].pagina <= nueva.pagina) pos = i;
      }
      if (pos >= 0) {
        let j = pos + 1;
        while (j < res.length && numDe(res[j]) === null && !res[j].clave.startsWith("g") && (res[j].pagina < nueva.pagina || res[j].pagina === nueva.pagina && nueva.item >= 0 && res[j].item <= nueva.item)) j++;
        res.splice(j, 0, nueva);
      } else {
        const k = res.findIndex((e) => {
          const v = numDe(e);
          return v !== null && v > num;
        });
        res.splice(k < 0 ? res.length : k, 0, nueva);
      }
    }
    return res;
  }
  var ES_FILA_PAGINA = /^p[aá]g(?:ina)?\.?\s*(\d+)$/i;
  var ES_ENCABEZADO_OCR = /^(art|cap|sec|subsec|t[ií]t|anexo|annex|ap[eé]ndi|disposici|pre[aá]mbul|exposici|libro|llibre|parte?\b|\d)/i;
  function ocrFiable(entradas) {
    if (entradas.length < 3) return null;
    const buenas = [];
    let ultimoSuelto = 0;
    for (const e of entradas) {
      const ref = e.referencia.trim();
      if (!ES_ENCABEZADO_OCR.test(ref) || ref.length > 60) continue;
      if (PUNTOS_GUIA.test(e.titulo) || PUNTOS_GUIA.test(ref)) continue;
      const titulo = tituloLimpio(e.titulo);
      const esNumero = /^\d/.test(ref);
      const esArticulo = /^art/i.test(ref);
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
  function indiceDesdeOcr(ocr, n) {
    const filas = ocr.filter((a) => a.pagina_ini !== null && a.pagina_ini >= 1 && a.pagina_ini <= n && (a.referencia ?? "").trim() && !(a.referencia ?? "").includes(" \xB7 ")).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
    const fin = [];
    const idx = [];
    const prev = new Array(filas.length).fill(-1);
    filas.forEach((f, i) => {
      const p = f.pagina_ini;
      let lo = 0, hi = fin.length;
      while (lo < hi) {
        const m = lo + hi >> 1;
        if (fin[m] <= p) lo = m + 1;
        else hi = m;
      }
      fin[lo] = p;
      idx[lo] = i;
      prev[i] = lo > 0 ? idx[lo - 1] : -1;
    });
    const quedan = [];
    for (let i = fin.length ? idx[fin.length - 1] : -1; i >= 0; i = prev[i]) quedan.unshift(i);
    const vistas = /* @__PURE__ */ new Set();
    const res = [];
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
        pagina: f.pagina_ini - 1,
        item: -1
      });
    }
    return res;
  }
  var MARCADOR_PARTES = new RegExp(
    "^((?:ART[I\xCD]CULO|Art[i\xED]culo|ARTICLE|Article|ARTIGO|Artigo|Art\\.)\\s*(?:\\d+(?:[.\\-]\\d+)*\\s?[\xBA\xAA\xB0]?|[A-Za-z\xC1\xC9\xCD\xD3\xDA\xE1\xE9\xED\xF3\xFA]+)(?:\\s(?:bis|ter|qu[a\xE1]ter))?|(?:LIBRO|Libro|LLIBRE|Llibre|PARTE|Parte|T[I\xCD]TULO|T[i\xED]tulo|T[I\xCD]TOL|T[i\xED]tol|CAP[I\xCD]TULO|Cap[i\xED]tulo|CAP[I\xCD]TOL|Cap[i\xED]tol|CAP\\.|SECCI[O\xD3]N?|Secci[o\xF3]n?|SUBSECCI[O\xD3]N?|Subsecci[o\xF3]n?|ANEXO|Anexo|ANNEX|Annex|AP[E\xC9]NDICE|Ap[e\xE9]ndice)\\s+(?:[IVXLCDM]+|\\d+\\.?\\s?[\xBA\xAA\xB0]?|[A-Za-z\xC1\xC9\xCD\xD3\xDA\xE1\xE9\xED\xF3\xFA]+)|(?:Disposici[o\xF3]n?|DISPOSICI[O\xD3]N?)\\s+\\S+(?:\\s+(?!de\\b)[a-z\xE1\xE9\xED\xF3\xFA]+)?|\\d{1,2}(?:\\.\\d{1,3}){0,3})(?:\\s*[.:\\-\u2013\u2014)]+\\s*|\\s+)(\\S.*)$"
  );
  function partirMarcador(t) {
    const s = t.replace(/\s+/g, " ").trim();
    const m = s.match(MARCADOR_PARTES);
    if (m && m[1].length <= 45) return { referencia: m[1].replace(/[.:]$/, ""), titulo: m[2].replace(/[.:]$/, "").slice(0, 160) };
    return s.length <= 60 ? { referencia: s.replace(/(?<=[a-záéíóúñ])[.:]$/, ""), titulo: "" } : { referencia: "", titulo: s.slice(0, 160) };
  }
  function marcadorDeParrafo(t) {
    const s = t.trim();
    if (/\.(pdf|docx?|dwg|jpe?g|png|tiff?)$/i.test(s)) return true;
    if (/^[–\-•▪·*○■□>]\s/.test(s)) return true;
    if (s.length > 160) return true;
    return s.length > 70 && /^[a-z]\s?[.)]\s/.test(s);
  }
  function sangrarPorRango(entradas) {
    const ESTR = [0, 2, 3, 4];
    const rg = entradas.map((e) => rango(e.referencia));
    const minimo = /* @__PURE__ */ new Map();
    entradas.forEach((e, i) => {
      if (ESTR.includes(rg[i])) minimo.set(rg[i], Math.min(minimo.get(rg[i]) ?? 9, e.nivel));
    });
    const presentes = ESTR.filter((r) => minimo.has(r));
    if (presentes.length < 2 || new Set(presentes.map((r) => minimo.get(r))).size !== 1) return entradas;
    let ultimo = -1;
    return entradas.map((e, i) => {
      const r = rg[i];
      if (ESTR.includes(r)) {
        ultimo = Math.min(5, e.nivel + presentes.indexOf(r));
        return { ...e, nivel: ultimo, estructural: true };
      }
      if (r === 1) {
        ultimo = -1;
        return e;
      }
      if (r === 6 && ultimo >= 0) return { ...e, nivel: Math.min(5, Math.max(e.nivel, ultimo + 1)) };
      return e;
    });
  }
  function indiceSoloPdf(porPagina, marcadores) {
    const n = porPagina.length;
    const caracteres = porPagina.reduce((s, ls) => s + ls.reduce((t, l) => t + l.texto.length, 0), 0);
    const sinTexto = caracteres < 40 * Math.max(1, n) * 0.25;
    let buenos = marcadores.filter((m) => m.pagina !== null && m.pagina >= 0 && m.pagina < n && m.titulo.trim());
    const conPalabras = buenos.filter((m) => /[A-Za-zÁÉÍÓÚáéíóúÑñ]{4}/.test(m.titulo) && !/\.(pdf|docx?|dwg)$/i.test(m.titulo.trim()));
    if (conPalabras.length < buenos.length * 0.6) buenos = [];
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
          pagina: m.pagina,
          item: lineaDelTitulo(porPagina[m.pagina] ?? [], m.titulo)
        })))
      };
    }
    return delTexto ?? indiceDelTexto(porPagina, sinTexto);
  }
  function indiceDelTexto(porPagina, sinTexto) {
    const n = porPagina.length;
    const cands = [];
    porPagina.forEach((lineas) => {
      const deLaPagina = [];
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
      const estructura = titulosEnOrden(deduplicarEstructura(cands.filter((c) => c.tipo === "estructura" || c.tipo === "otro")));
      const buenos = arts.filter((a) => coherentes.has(a));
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
    return indicePorPaginas(titulosDePagina(porPagina, cands.filter((c) => c.tipo !== "apartado" || mayusculas(c.titulo) >= 0.7).map((c) => aEntrada(c, false))), sinTexto);
  }
  var claveLinea = (t) => sinTildes(t.toLowerCase()).replace(/[^a-z]/g, "").slice(0, 30);
  function sinCabeceras(candidatas) {
    const veces = /* @__PURE__ */ new Map();
    for (const c of candidatas) for (const k of new Set(c.map(claveLinea))) if (k.length >= 4) veces.set(k, (veces.get(k) ?? 0) + 1);
    const tope = Math.max(3, Math.ceil(candidatas.length * 0.2));
    return candidatas.map((c) => c.find((t) => (veces.get(claveLinea(t)) ?? 0) < tope && claveLinea(t).length >= 4) ?? "");
  }
  function titulosDePagina(porPagina, encabezados = []) {
    const dePagina = /* @__PURE__ */ new Map();
    for (const e of encabezados) {
      if (e.clave.startsWith("g") || dePagina.has(e.pagina)) continue;
      dePagina.set(e.pagina, `${e.referencia} ${e.titulo}`.trim());
    }
    const conCuerpo = (t) => t.split(/\s+/).filter((w) => w.replace(new RegExp(`[^${LETRA}]`, "g"), "").length >= 4).length >= 2;
    const libres = sinCabeceras(
      porPagina.map((ls) => ls.filter((l) => l.texto.length >= 10 && l.texto.length <= 160 && legible(l.texto) && conCuerpo(l.texto)).slice(0, 5).map((l) => tituloLimpio(l.texto)))
    );
    return libres.map((t, i) => dePagina.get(i) ?? t);
  }
  function rotuloEncima(lineas, item) {
    const antes = lineas.filter((l) => l.item < item).slice(-6).reverse();
    const r = antes.find((l) => l.texto.length >= 8 && l.texto.length <= 120 && mayusculas(l.texto) >= 0.7 && legible(l.texto) && !candidato(l) && !/^(p[aá]g(ina|\.)?|hoja|folio)\s*\.?\s*\d/i.test(l.texto));
    return r ? tituloLimpio(r.texto) : "";
  }
  function indicePorPaginas(titulos, sinTexto) {
    return {
      modo: "paginas",
      sinTexto,
      entradas: titulos.map((t, i) => ({
        clave: `p${i}`,
        referencia: `P\xE1gina ${i + 1}`,
        titulo: t.slice(0, 90),
        nivel: 0,
        estructural: false,
        pagina: i,
        item: -1
      }))
    };
  }
  function rango(ref) {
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
  function alPrincipio(ref, r) {
    if (r >= 10) return Number(ref.split(".")[0]) <= 2;
    const v = ref.trim().split(/\s+/).slice(1).join(" ").replace(/[.ºª°]/g, "").trim();
    if (r === 6) return (numeroArticulo(v) ?? 99) <= 2;
    return (romano(v) ?? 99) <= 1;
  }
  function agruparPartes(entradas, tituloDeParte) {
    const E = entradas;
    const rg = E.map((e) => rango(e.referencia));
    const clave = (e) => sinTildes(e.referencia.toLowerCase()).replace(/[\s.]+$/, "").replace(/\s+/g, " ");
    const nums = (e) => e.referencia.replace(/\.$/, "").split(".").map(Number);
    const fuera = /* @__PURE__ */ new Set();
    const inicios = [];
    let vistos = /* @__PURE__ */ new Map();
    let desde = 0;
    for (let i = 0; i < E.length; i++) {
      if (fuera.has(i)) continue;
      const r = rg[i];
      if (r === 5 || r === 1 || !E[i].referencia) continue;
      const k = clave(E[i]);
      const previo = vistos.get(k);
      if (previo !== void 0 && previo >= desde) {
        let explicado = false;
        for (let j = i - 1; j > previo && j >= i - 4e3; j--) {
          if (fuera.has(j)) continue;
          if (rg[j] < r || E[j].nivel < E[i].nivel) {
            explicado = true;
            break;
          }
        }
        if (!explicado && r >= 10) {
          const tramo = [i];
          let ultimo = nums(E[i]);
          for (let j = i + 1; j < E.length && tramo.length < 300; j++) {
            if (rg[j] < 10) break;
            const v = nums(E[j]);
            if (!(menorIgual(ultimo, v) && v[0] <= ultimo[0] + 1)) break;
            tramo.push(j);
            ultimo = v;
          }
          if (tramo.length < 3 || E[tramo[tramo.length - 1]].pagina === E[i].pagina) {
            tramo.forEach((x) => fuera.add(x));
            continue;
          }
        }
        if (!explicado && r <= 4) {
          const bloque = [];
          for (let j = desde; j < i; j++) if (!fuera.has(j)) bloque.push(j);
          if (bloque.length >= 2 && !bloque.some((j) => rg[j] >= 6)) {
            const despues = /* @__PURE__ */ new Set();
            for (let j = i; j < E.length; j++) despues.add(clave(E[j]));
            const conClave = bloque.filter((j) => rg[j] <= 4 && rg[j] !== 1);
            if (conClave.filter((j) => despues.has(clave(E[j]))).length >= conClave.length * 0.6) {
              const ultimoDelBloque = bloque[bloque.length - 1];
              bloque.forEach((j) => j === ultimoDelBloque && /^(pre[aá]mbul|exposici)/i.test(E[j].referencia) || fuera.add(j));
              desde = i;
              vistos = /* @__PURE__ */ new Map([[k, i]]);
              continue;
            }
          }
        }
        if (!explicado && !alPrincipio(E[i].referencia, r)) {
          vistos.set(k, i);
          continue;
        }
        if (!explicado) {
          inicios.push(i);
          desde = i;
          vistos = /* @__PURE__ */ new Map();
        }
      }
      vistos.set(k, i);
    }
    if (!inicios.length && !fuera.size) return entradas;
    const res = [];
    const parte = (n2, e) => ({
      clave: `g${n2}`,
      referencia: `Parte ${n2}`,
      titulo: tituloDeParte(e.pagina, e.item).slice(0, 90),
      nivel: 0,
      estructural: true,
      pagina: e.pagina,
      item: -1
    });
    const distinto = (p, e) => {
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
  function deduplicarCitas(arts) {
    const vistos = /* @__PURE__ */ new Map();
    for (const a of arts) {
      const l = vistos.get(a.clave) ?? [];
      l.push(a);
      vistos.set(a.clave, l);
    }
    const fuera = /* @__PURE__ */ new Set();
    for (const l of vistos.values()) {
      if (l.length < 2) continue;
      const primero = l[0];
      const ultimo = l[l.length - 1];
      const quedar = primero.titulo && ultimo.titulo && primero.pagina < ultimo.pagina && sumarioProbable(arts, primero.pagina) ? ultimo : primero;
      l.forEach((x) => x !== quedar && fuera.add(x));
    }
    return arts.filter((a) => !fuera.has(a));
  }
  function sumarioProbable(arts, pagina) {
    return arts.filter((a) => a.pagina === pagina).length >= 5;
  }
  function lineaDelTitulo(lineas, titulo) {
    const k = sinTildes(titulo.toLowerCase()).replace(/[^a-z0-9]/g, "").slice(0, 24);
    if (k.length < 4) return -1;
    const l = lineas.find((x) => sinTildes(x.texto.toLowerCase()).replace(/[^a-z0-9]/g, "").startsWith(k.slice(0, 12)));
    return l ? l.item : -1;
  }
  async function marcadoresDePdf(pdf) {
    const res = [];
    let outline = null;
    try {
      outline = await pdf.getOutline();
    } catch {
      return res;
    }
    const recorrer = async (lista, nivel) => {
      for (const o of lista) {
        if (res.length > 3e3) return;
        let pagina = null;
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
  function itemsDePdfjs(items) {
    return items.map(
      (it) => typeof it?.str === "string" ? { str: it.str, x: it.transform?.[4] ?? 0, y: it.transform?.[5] ?? 0, eol: !!it.hasEOL } : { str: "", x: 0, y: 0, eol: false }
    );
  }
  return __toCommonJS(indice_pdf_exports);
})();
