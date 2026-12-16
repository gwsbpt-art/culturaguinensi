import { responderPedido } from "./ia-core.js";

// Worker autónomo opcional. No Pages, usar functions/api/ask.js.
let indiceCache = null;
async function carregarIndice(request, env) {
  if (indiceCache) return indiceCache;
  const origem = env.SITE_ORIGIN || new URL(request.url).origin;
  const resposta = await fetch(new URL("/assets/ia-index.json", origem));
  if (!resposta.ok) throw new Error("indice");
  indiceCache = await resposta.json();
  return indiceCache;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/ask") return responderPedido(request, env, carregarIndice);
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Não encontrado", { status: 404 });
  }
};
