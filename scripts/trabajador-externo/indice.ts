// TramitFlow - trabajador externo: INDICE de cada PDF, calculado una vez.
//
// El visor de normas calculaba el indice en el navegador cada vez que se abria
// una norma, despues de leer el PDF entero. Aqui se hace EL MISMO CALCULO
// (indice-pdf.ts es copia tal cual de kolven-tender-navigator/src/lib) y se
// guarda por la puerta pf-documento-indice, con la clave del trabajador.
// De paso queda medido en la base, documento a documento, si el PDF tiene
// texto y de donde sale su indice (marcadores, articulado, apartados, paginas).
//
//   deno run -A indice.ts contar     -> hay=true|false en GITHUB_OUTPUT
//   deno run -A indice.ts trabajar
//
// Si se cambia indice-pdf.ts en el visor, hay que traerlo aqui.

import { getDocumentProxy } from "npm:unpdf@0.12.1";
import { indiceDesdePdf, itemsDePdfjs, marcadoresDePdf, type PaginaPdf } from "./indice-pdf.ts";

const PUERTA = Deno.env.get("TRAMITFLOW_PUERTA_INDICE") ??
  "https://iqskiegwxucfuimnnoiu.supabase.co/functions/v1/pf-documento-indice";
const CLAVE = Deno.env.get("TRABAJADOR_CLAVE") ?? "";
const MINUTOS = Number(Deno.env.get("INDICE_MIN") ?? "150");
const LOTE = Number(Deno.env.get("MAX_INDICE") ?? "20");
// 13/12: 16 PDF de 125-176 MB se quedaban sin indice (no estaban rotos). El runner tiene 7 GB.
const MAX_BYTES = 260 * 1024 * 1024;
const MAX_ENTRADAS = 6000;

const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function puerta(cuerpo: Record<string, unknown>): Promise<Record<string, unknown>> {
  let ultimo = "";
  for (const espera of [0, 5, 20, 60]) {
    if (espera) await new Promise((r) => setTimeout(r, espera * 1000));
    try {
      const r = await fetch(PUERTA, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-trabajador-clave": CLAVE },
        // El texto de algunos PDF trae el caracter nulo y la base lo rechaza
        // («unsupported Unicode escape sequence»): se quita antes de enviar.
        body: JSON.stringify(cuerpo).replace(/(?<!\\)((?:\\\\)*)\\u0000/g, "$1"),
        signal: AbortSignal.timeout(120_000),
      });
      const t = await r.text();
      if (r.ok) return JSON.parse(t || "{}");
      ultimo = "puerta " + r.status + ": " + t.slice(0, 300);
      if (r.status < 500) throw new Error(ultimo);
    } catch (e) {
      ultimo = String((e as Error).message ?? e);
      if (ultimo.startsWith("puerta 4")) throw e;
    }
  }
  throw new Error(ultimo);
}

async function bajar(url: string): Promise<Uint8Array> {
  const r = await fetch(url, { signal: AbortSignal.timeout(600_000) });
  if (!r.ok) throw new Error("descarga " + r.status);
  const tam = Number(r.headers.get("content-length") ?? 0);
  if (tam > MAX_BYTES) throw new Error("PDF de " + Math.round(tam / 1048576) + " MB: demasiado grande para indexar aqui");
  const b = new Uint8Array(await r.arrayBuffer());
  if (b.length > MAX_BYTES) throw new Error("PDF demasiado grande para indexar aqui");
  return b;
}

type ArticuloBase = { referencia: string | null; titulo: string | null; pagina_ini: number | null; orden: number | null };

async function indexar(d: { documento_id: string; descarga: string; storage_path: string | null; articulos?: ArticuloBase[] }) {
  const cuerpo: Record<string, unknown> = { modo: "guardar", documento_id: d.documento_id, storage_path: d.storage_path };
  // deno-lint-ignore no-explicit-any
  let pdf: any = null;
  try {
    const bytes = await bajar(d.descarga);
    pdf = await getDocumentProxy(bytes);
    const total: number = pdf.numPages;
    const paginas: PaginaPdf[] = [];
    for (let p = 1; p <= total; p++) {
      try {
        const tc = await (await pdf.getPage(p)).getTextContent();
        // deno-lint-ignore no-explicit-any
        paginas.push({ items: itemsDePdfjs(tc.items as any[]) });
      } catch {
        paginas.push(null);
      }
    }
    const marcadores = await marcadoresDePdf(pdf);
    // 12/12: los articulos que la base ya conoce con su pagina (los mismos que usa el
    // visor) completan el indice cuando el PDF pierde alguno.
    const indice = indiceDesdePdf(paginas, marcadores, d.articulos ?? []);
    Object.assign(cuerpo, {
      indice_modo: indice.modo, sin_texto: indice.sinTexto, paginas: total,
      entradas: indice.entradas.slice(0, MAX_ENTRADAS),
      nota: indice.entradas.length > MAX_ENTRADAS ? "recortado a " + MAX_ENTRADAS + " de " + indice.entradas.length : null,
    });
  } catch (e) {
    Object.assign(cuerpo, { indice_modo: "error", sin_texto: false, paginas: 0, entradas: [],
      nota: String((e as Error).message ?? e).slice(0, 280) });
  } finally {
    try { await pdf?.destroy?.(); } catch { /* nada */ }
  }
  const res = await puerta(cuerpo);
  log("indice", d.documento_id, cuerpo.indice_modo, "paginas", cuerpo.paginas, "->", JSON.stringify(res).slice(0, 120),
    cuerpo.nota ?? "");
}

async function contar() {
  let hay = false;
  try {
    const r = await puerta({ modo: "contar" });
    log("contar indice:", r);
    hay = Number(r.documentos ?? 0) > 0;
  } catch (e) {
    console.log("::warning::la puerta de indice no responde (" + String((e as Error).message ?? e).slice(0, 200) + ")");
  }
  const salida = Deno.env.get("GITHUB_OUTPUT");
  if (salida) await Deno.writeTextFile(salida, "hay=" + (hay ? "true" : "false") + "\n", { append: true });
}

async function trabajar() {
  const hasta = Date.now() + MINUTOS * 60_000;
  let hechos = 0;
  while (Date.now() < hasta) {
    const r = await puerta({ modo: "tomar", limite: LOTE });
    const docs = (r.documentos ?? []) as { documento_id: string; descarga: string; storage_path: string | null; articulos?: ArticuloBase[] }[];
    if (!docs.length) break;
    for (const d of docs) {
      if (Date.now() > hasta) break;
      try {
        await indexar(d);
      } catch (e) {
        log("indice", d.documento_id, "no se ha podido devolver:", String((e as Error).message ?? e).slice(0, 200));
      }
      hechos++;
    }
  }
  log("indice:", hechos, "documentos");
}

if (!CLAVE) {
  console.error("falta TRABAJADOR_CLAVE");
  Deno.exit(1);
}
if ((Deno.args[0] ?? "trabajar") === "contar") await contar();
else await trabajar();
