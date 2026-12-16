// Centro de Cultura Guinensi — gera _worker.js (modo avançado Pages)
// Uso: node worker/gerar-worker.mjs
// O upload direto (Direct Upload) do Cloudflare Pages não compila a pasta
// functions/; sem _worker.js, /api/* cai no HTML do site. Este gerador junta
// as fontes aprovadas num único _worker.js autónomo, sem imports, para que
// Direct Upload e Wrangler sirvam as mesmas rotas:
//   GET  /api/noticias  ·  POST /api/ask  ·  POST /api/owner
//   resto -> env.ASSETS (ficheiros estáticos)
// Bindings esperados em Production: AI (Workers AI), OWNER_KV (KV),
// FIREBASE_WEB_API_KEY (variável/secret). ASSETS é fornecido pelo Pages.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (p) => readFileSync(join(raiz, p), 'utf8');
const semExport = (src) => src.replace(/^export (?=(?:async )?function|const|let|var|class)/gm, '');
const modulo = (nome, src, devolver) =>
  'const ' + nome + ' = (() => {\n' + semExport(src).trim() + '\nreturn { ' + devolver + ' };\n})();\n';

const cabecalho = [
  '// Centro de Cultura Guinensi — _worker.js (v346, modo avançado Cloudflare Pages)',
  '// GERADO por worker/gerar-worker.mjs a partir de worker/ia-core.js e',
  '// functions/api/{noticias,owner}.js — não editar à mão; editar as fontes',
  '// e regenerar. Upload direto não compila functions/: este ficheiro é que',
  '// faz /api/noticias, /api/ask e /api/owner responderem JSON (não HTML).',
  '// Bindings Production: AI, OWNER_KV, FIREBASE_WEB_API_KEY (+ ASSETS do Pages).',
  ''
].join('\n');

const router = `
// --- Roteador v346: API em JSON, resto estático via ASSETS ---
let indiceCache = null;
async function carregarIndice(request, env) {
  if (indiceCache) return indiceCache;
  const url = new URL('/assets/ia-index.json', request.url);
  const resposta = env.ASSETS ? await env.ASSETS.fetch(new Request(url)) : await fetch(url);
  if (!resposta.ok) throw new Error('indice');
  indiceCache = await resposta.json();
  return indiceCache;
}
function jsonApi(corpo, status) {
  return new Response(JSON.stringify(corpo), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
  });
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    let caminho = url.pathname;
    if (caminho.length > 1 && caminho.endsWith('/')) caminho = caminho.slice(0, -1);
    const contexto = {
      request, env, params: {}, data: {},
      waitUntil: (p) => { if (ctx && ctx.waitUntil) ctx.waitUntil(p); },
      next: async () => (env.ASSETS ? env.ASSETS.fetch(request) : jsonApi({ erro: 'assets_indisponiveis' }, 503))
    };
    try {
      if (caminho === '/api/noticias') {
        if (request.method !== 'GET' && request.method !== 'HEAD') return jsonApi({ erro: 'metodo_nao_permitido' }, 405);
        const resposta = await __noticias.onRequestGet(contexto);
        if (request.method === 'HEAD') return new Response(null, { status: resposta.status, headers: resposta.headers });
        return resposta;
      }
      if (caminho === '/api/ask') {
        if (request.method !== 'POST') return jsonApi({ erro: 'metodo_nao_permitido' }, 405);
        return await __iaCore.responderPedido(request, env, carregarIndice);
      }
      if (caminho === '/api/owner') {
        return await __owner.onRequest(contexto);
      }
      if (caminho === '/api' || caminho.startsWith('/api/')) {
        return jsonApi({ erro: 'rota_nao_encontrada' }, 404);
      }
    } catch (e) {
      console.error('api_erro', caminho, String(e && e.message || e));
      return jsonApi({ erro: 'interno_api', fallback: true }, 500);
    }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return jsonApi({ erro: 'assets_indisponiveis' }, 503);
  }
};
`;

const saida = cabecalho +
  modulo('__iaCore', ler('worker/ia-core.js'), 'responderPedido') + '\n' +
  modulo('__noticias', ler('functions/api/noticias.js'), 'onRequestGet, analisarFeed') + '\n' +
  modulo('__owner', ler('functions/api/owner.js'), 'onRequest, onRequestPost') +
  router;
writeFileSync(join(raiz, '_worker.js'), saida);
console.log('_worker.js gerado:', saida.length, 'bytes');
