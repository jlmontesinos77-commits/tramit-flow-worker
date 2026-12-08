// TramitFlow - trabajador externo: troceo de un texto por articulos.
//
// EL MISMO CALCULO que las edge functions: trocear-articulos.ts es copia tal
// cual de kolven-normas/supabase/functions/pf-ingesta-texto/_shared. Si se
// cambia alli, hay que traerlo aqui.
//
//   deno run -A trocear.ts <fichero.txt> [minimo]   -> JSON {modo, paginas, trozos}
import { readFileSync } from "node:fs";
import process from "node:process";
import { trocearNorma } from "./trocear-articulos.ts";

const texto = readFileSync(process.argv[2], "utf8");
const minimo = Math.max(2, Number(process.argv[3] ?? 4));
const r = trocearNorma(texto, { minimo, estiloReferencia: "articulo" });
process.stdout.write(JSON.stringify({
  modo: r.modo, paginas: r.paginas,
  trozos: r.trozos.map((t) => ({
    referencia: t.referencia, titulo: t.titulo ? t.titulo.slice(0, 300) : null, texto: t.texto,
    pagina_ini: t.pagina_ini, pagina_fin: t.pagina_fin, tipo: t.tipo,
  })),
}));
