// Centro de Cultura Guinensi — notícias com fonte e data (v346).
// Recolhe feeds RSS nacionais/internacionais, filtra Guiné-Bissau,
// devolve só título/fonte/data/ligação. Itens automáticos ficam
// "em verificação" (ANG: fonte estatal, atribuir). Cache 15 minutos.
// Nunca inventa: se um feed falhar, a falha é declarada na resposta.

const FONTES = [
  { nome: 'ANG — Agência de Notícias da Guiné', categoria: 'nacional', estatal: true,
    feed: 'https://angnoticias.blogspot.com/feeds/posts/default?alt=rss', filtrar: false },
  { nome: 'RFI Português — África', categoria: 'media',
    feed: 'https://www.rfi.fr/pt/%C3%A1frica/rss', filtrar: true },
  { nome: 'DW — mundo (EN)', categoria: 'media',
    feed: 'https://rss.dw.com/rdf/rss-en-world', filtrar: true },
  { nome: 'France 24 (EN)', categoria: 'media',
    feed: 'https://www.france24.com/en/rss', filtrar: true },
  { nome: 'France 24 (FR)', categoria: 'media',
    feed: 'https://www.france24.com/fr/rss', filtrar: true },
  { nome: 'Al Jazeera (EN)', categoria: 'media',
    feed: 'https://www.aljazeera.com/xml/rss/all.xml', filtrar: true }
];

const TERMOS = ['guine-bissau', 'guinea-bissau', 'guinee-bissau', 'bissau'];

function normalizar(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function limpar(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ').trim();
}

function campo(bloco, nomes) {
  for (const nome of nomes) {
    const m = bloco.match(new RegExp('<' + nome + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + nome + '>', 'i'));
    if (m && limpar(m[1])) return limpar(m[1]);
    const a = bloco.match(new RegExp('<' + nome + '[^>]*href="([^"]+)"', 'i'));
    if (a) return a[1];
  }
  return '';
}

export function analisarFeed(xml, fonte) {
  const blocos = String(xml || '').match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  const itens = [];
  for (const bloco of blocos.slice(0, 60)) {
    const titulo = campo(bloco, ['title']);
    const ligacao = campo(bloco, ['link', 'guid', 'id']);
    if (!titulo || !/^https?:\/\//.test(ligacao)) continue;
    const resumo = campo(bloco, ['description', 'summary', 'content']);
    if (fonte.filtrar) {
      const texto = normalizar(titulo + ' ' + resumo);
      if (!TERMOS.some((t) => texto.includes(t))) continue;
    }
    const dataBruta = campo(bloco, ['pubDate', 'published', 'updated', 'dc:date', 'date']);
    const data = dataBruta ? new Date(dataBruta) : null;
    itens.push({
      titulo: titulo.slice(0, 240),
      ligacao,
      fonte: fonte.nome,
      categoria: fonte.categoria,
      estado: fonte.estatal
        ? 'Fonte estatal — atribuir à ANG · em verificação'
        : 'Notícia datada · em verificação',
      publicadoEm: data && !isNaN(data) ? data.toISOString() : null
    });
    if (itens.length >= 8) break;
  }
  return itens;
}

async function recolherFonte(fonte) {
  const controlo = new AbortController();
  const limite = setTimeout(() => controlo.abort(), 8000);
  try {
    const r = await fetch(fonte.feed, {
      signal: controlo.signal,
      headers: { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
      cf: { cacheTtl: 900, cacheEverything: true }
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const xml = (await r.text()).slice(0, 1500000);
    return { nome: fonte.nome, ok: true, itens: analisarFeed(xml, fonte) };
  } catch (e) {
    return { nome: fonte.nome, ok: false, erro: String(e && e.message || e).slice(0, 120), itens: [] };
  } finally {
    clearTimeout(limite);
  }
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const cache = (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
  const chaveCache = new Request(url.origin + '/api/noticias?cache=v346', { method: 'GET' });
  if (cache && url.searchParams.get('forcar') !== '1') {
    const guardado = await cache.match(chaveCache).catch(() => null);
    if (guardado) return guardado;
  }

  const resultados = await Promise.all(FONTES.map(recolherFonte));
  const vistos = new Set();
  const itens = [];
  for (const r of resultados) {
    for (const item of r.itens) {
      const chave = item.ligacao.split('#')[0].toLowerCase();
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      itens.push(item);
    }
  }
  itens.sort((a, b) => String(b.publicadoEm || '').localeCompare(String(a.publicadoEm || '')));

  const agora = new Date();
  const corpo = {
    versao: 'v346',
    recolhidoEm: agora.toISOString(),
    proximaAtualizacao: new Date(agora.getTime() + 15 * 60 * 1000).toISOString(),
    intervaloMinutos: 15,
    aviso: 'Itens automáticos: título, fonte, data e ligação. Em verificação até cruzamento/moderação; não é tempo real absoluto.',
    fontes: resultados.map(({ nome, ok, erro, itens: lista }) => ({ nome, ok, erro: erro || null, encontrados: lista.length })),
    itens: itens.slice(0, 30)
  };

  const resposta = new Response(JSON.stringify(corpo), {
    status: resultados.some((r) => r.ok) ? 200 : 502,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=900, stale-while-revalidate=3600',
      'x-centro-noticias': 'v346'
    }
  });
  if (cache && resposta.status === 200) {
    context.waitUntil(cache.put(chaveCache, resposta.clone()).catch(() => {}));
  }
  return resposta;
}
