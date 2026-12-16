import { responderPedido } from "../../worker/ia-core.js";

let indiceCache = null;
async function carregarIndice(request, env) {
  if (indiceCache) return indiceCache;
  const url = new URL("/assets/ia-index.json", request.url);
  const resposta = env.ASSETS ? await env.ASSETS.fetch(url) : await fetch(url);
  if (!resposta.ok) throw new Error("indice");
  indiceCache = await resposta.json();
  return indiceCache;
}
export async function onRequestPost(context) {
  return responderPedido(context.request, context.env, carregarIndice);
}
export async function onRequest(context) {
  if (context.request.method === "POST") return onRequestPost(context);
  return new Response(JSON.stringify({ erro: "metodo_nao_permitido" }), {
    status: 405,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
