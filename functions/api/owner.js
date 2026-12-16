// Centro de Cultura Guinensi — engrenagem privada do dono (v342: autonomia + aprendizagem + IA independente híbrida + capacidades completas por fases)
// O código de acesso nunca fica no código-fonte nem no navegador:
// no servidor guarda-se apenas salt + hash PBKDF2 no Cloudflare KV (OWNER_KV).
const OWNER_EMAIL = 'gw.sb.pt@gmail.com';
const SESSION_MS = 30 * 60 * 1000;
const RECOVERY_MS = 30 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const PBKDF2_ITERATIONS = 210000;
const DEFAULT_SETTINGS = {
  nivel: 'sugerir',
  fontes: true,
  noticias: true,
  analise: false,
  alertas: true,
  velocidade: true,
  capacidades: { pesquisaWeb:true, memoriaAutorizada:false, documentos:true, analise:true, tarefas:'sugerir', ferramentas:'preparar', voz:false, imagem:false },
  aprendizagem: { ritmo:'semanal', fontesOficiais:true, fontesAcademicas:true, comunidadeGramatica:true, avaliacaoAutomatica:true, multilingue:true },
  edicao: { site:true, conteudo:true, design:true, pdf:true, traducoes:true, ferramentasExternas:false },
  hibrida: { modo:'auto', ordem:['cloudflare','generico','local'], cloudflare:true, generico:false, enviarExcertosExternos:false, apenasGratuito:true, custoMaximoEUR:0, privacidade:'minima' },
  capacidadesCompletas: { memoriaAutorizada:false, documentosImagensAudio:false, tarefasLembretes:true, proatividade:false, voz:false, conectores:false, faseMaxima:0 },
  permissoes: { publicar: 'dono', alojamento: 'dono', pagar: 'dono' },
  decisoes: []
};
function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });
}
function b64url(bytes) {
  let s = ''; bytes.forEach(b => s += String.fromCharCode(b));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return b64url(new Uint8Array(d));
}
async function pbkdf2(code, saltB64, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64url(saltB64), iterations }, key, 256);
  return b64url(new Uint8Array(bits));
}
function safeEqual(a, b) {
  const x = new TextEncoder().encode(String(a)); const y = new TextEncoder().encode(String(b));
  let diff = x.length ^ y.length; const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i % x.length] || 0) ^ (y[i % y.length] || 0);
  return diff === 0;
}
function validCode(code) {
  return typeof code === 'string' && code.length >= 8 && code.length <= 64 && !/^\d+$/.test(code);
}
function decodeJwtPayload(token) {
  try { return JSON.parse(new TextDecoder().decode(fromB64url(String(token).split('.')[1] || ''))); } catch { return {}; }
}
async function verifyOwner(env, idToken) {
  if (!env.FIREBASE_WEB_API_KEY) return { error: 'firebase_nao_configurado', status: 503 };
  if (!idToken || typeof idToken !== 'string') return { error: 'autenticacao_necessaria', status: 401 };
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(env.FIREBASE_WEB_API_KEY), {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken })
  });
  if (!r.ok) return { error: 'autenticacao_invalida', status: 401 };
  const data = await r.json().catch(() => ({}));
  const user = data.users && data.users[0];
  const claims = decodeJwtPayload(idToken);
  if (!user || String(user.email || '').toLowerCase() !== OWNER_EMAIL || user.disabled) return { error: 'apenas_dono', status: 403 };
  return { user, claims, emailVerified: user.emailVerified === true || claims.email_verified === true, authTime: Number(claims.auth_time || 0) * 1000 };
}
function cookieValue(request, name) {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) { const [k, ...v] = part.trim().split('='); if (k === name) return decodeURIComponent(v.join('=')); }
  return '';
}
async function createSession(env) {
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await sha256(token); const expires = Date.now() + SESSION_MS;
  await env.OWNER_KV.put('owner:session:' + hash, JSON.stringify({ expires }), { expirationTtl: Math.ceil(SESSION_MS / 1000) });
  return { token, expires };
}
function sessionCookie(token, maxAge) {
  return `centro_owner_session=${encodeURIComponent(token)}; Path=/api/owner; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}
async function requireSession(env, request) {
  const token = cookieValue(request, 'centro_owner_session');
  if (!token) return null;
  const hash = await sha256(token);
  const raw = await env.OWNER_KV.get('owner:session:' + hash);
  if (!raw) return null;
  const s = JSON.parse(raw);
  if (!s.expires || s.expires <= Date.now()) { await env.OWNER_KV.delete('owner:session:' + hash); return null; }
  return { hash, expires: s.expires };
}
async function attemptKey(request, action) {
  const ip = request.headers.get('cf-connecting-ip') || 'sem-ip';
  return 'owner:attempt:' + action + ':' + await sha256(ip + '|' + OWNER_EMAIL);
}
async function checkAttempts(env, request, action) {
  const key = await attemptKey(request, action);
  const raw = await env.OWNER_KV.get(key);
  const rec = raw ? JSON.parse(raw) : { count: 0, lockedUntil: 0 };
  if (rec.lockedUntil > Date.now()) return { key, rec, locked: true };
  return { key, rec, locked: false };
}
async function failAttempt(env, key, rec) {
  rec.count = Number(rec.count || 0) + 1;
  if (rec.count >= MAX_ATTEMPTS) { rec.lockedUntil = Date.now() + LOCK_MS; rec.count = 0; }
  await env.OWNER_KV.put(key, JSON.stringify(rec), { expirationTtl: 3600 });
}
function cleanSettings(input, previous) {
  const base = { ...DEFAULT_SETTINGS, ...(previous || {}), ...(input || {}) };
  const nivel = ['manual', 'sugerir', 'preparar'].includes(base.nivel) ? base.nivel : 'sugerir';
  return {
    nivel,
    fontes: base.fontes !== false,
    noticias: base.noticias !== false,
    analise: base.analise === true,
    alertas: base.alertas !== false,
    velocidade: base.velocidade !== false,
    capacidades: {
      pesquisaWeb: base.capacidades?.pesquisaWeb !== false,
      memoriaAutorizada: base.capacidades?.memoriaAutorizada === true,
      documentos: base.capacidades?.documentos !== false,
      analise: base.capacidades?.analise !== false,
      tarefas: ['manual','sugerir','preparar'].includes(base.capacidades?.tarefas) ? base.capacidades.tarefas : 'sugerir',
      ferramentas: ['manual','sugerir','preparar'].includes(base.capacidades?.ferramentas) ? base.capacidades.ferramentas : 'preparar',
      voz: base.capacidades?.voz === true,
      imagem: base.capacidades?.imagem === true
    },
    aprendizagem: {
      ritmo: ['manual','semanal','diario'].includes(base.aprendizagem?.ritmo) ? base.aprendizagem.ritmo : 'semanal',
      fontesOficiais: base.aprendizagem?.fontesOficiais !== false,
      fontesAcademicas: base.aprendizagem?.fontesAcademicas !== false,
      comunidadeGramatica: base.aprendizagem?.comunidadeGramatica !== false,
      avaliacaoAutomatica: base.aprendizagem?.avaliacaoAutomatica !== false,
      multilingue: base.aprendizagem?.multilingue !== false
    },
    edicao: {
      site: base.edicao?.site !== false,
      conteudo: base.edicao?.conteudo !== false,
      design: base.edicao?.design !== false,
      pdf: base.edicao?.pdf !== false,
      traducoes: base.edicao?.traducoes !== false,
      ferramentasExternas: base.edicao?.ferramentasExternas === true
    },
    hibrida: (() => {
      const h = base.hibrida || {};
      let ordem = Array.isArray(h.ordem) ? h.ordem.filter(x => ['cloudflare','generico','local'].includes(x)) : ['cloudflare','generico','local'];
      ordem = [...new Set(ordem)];
      for (const id of ['cloudflare','generico','local']) if (!ordem.includes(id)) ordem.push(id);
      const custo = Number(h.custoMaximoEUR);
      return {
        modo: ['auto','local','generativo'].includes(h.modo) ? h.modo : 'auto',
        ordem,
        cloudflare: h.cloudflare !== false,
        generico: h.generico === true,
        enviarExcertosExternos: h.enviarExcertosExternos === true,
        apenasGratuito: h.apenasGratuito !== false,
        custoMaximoEUR: Number.isFinite(custo) && custo >= 0 ? Math.min(custo, 1000) : 0,
        privacidade: ['minima','equilibrada'].includes(h.privacidade) ? h.privacidade : 'minima'
      };
    })(),
    capacidadesCompletas: { memoriaAutorizada:false, documentosImagensAudio:false, tarefasLembretes:true, proatividade:false, voz:false, conectores:false, faseMaxima:0 },
  permissoes: { publicar: 'dono', alojamento: 'dono', pagar: 'dono' },
    decisoes: Array.isArray(base.decisoes) ? base.decisoes.slice(-50) : []
  };
}
async function getSettings(env) {
  const raw = await env.OWNER_KV.get('owner:settings');
  return cleanSettings(raw ? JSON.parse(raw) : null, null);
}
async function saveSettings(env, settings, decision) {
  const clean = cleanSettings(settings, settings);
  if (decision) clean.decisoes = [...clean.decisoes, { at: new Date().toISOString(), decision: String(decision).slice(0, 240) }].slice(-50);
  await env.OWNER_KV.put('owner:settings', JSON.stringify(clean));
  return clean;
}
async function setCode(env, code) {
  const salt = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await pbkdf2(code, salt, PBKDF2_ITERATIONS);
  await env.OWNER_KV.put('owner:code', JSON.stringify({ salt, hash, iterations: PBKDF2_ITERATIONS, createdAt: new Date().toISOString() }));
}
async function revokeSessions(env) {
  let cursor;
  do {
    const page = await env.OWNER_KV.list({ prefix: 'owner:session:', cursor });
    await Promise.all(page.keys.map(k => env.OWNER_KV.delete(k.name)));
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
}
export async function onRequestPost(context) {
  const { request, env } = context;
  let body = {};
  try { body = await request.json(); } catch { return json({ erro: 'json_invalido' }, 400); }
  const action = String(body.action || '');
  if (!env.OWNER_KV) return json({ erro: 'servidor_nao_configurado', detalhe: 'Falta binding OWNER_KV no Cloudflare Pages.' }, 503);

  if (action === 'public-settings') {
    const s = await getSettings(env);
    const { decisoes, hibrida, capacidadesCompletas, ...publico } = s; // fornecedores/custos só na engrenagem do dono
    return json({ settings: publico });
  }

  const auth = await verifyOwner(env, body.idToken);
  if (auth.error) return json({ erro: auth.error }, auth.status);
  const codeRaw = await env.OWNER_KV.get('owner:code');
  const configured = !!codeRaw;

  if (action === 'status') {
    const session = configured ? await requireSession(env, request) : null;
    return json({ dono: true, emailVerified: auth.emailVerified, configured, unlocked: !!session, sessionExpires: session?.expires || null, recoveryEmailConfigured: !!(env.RESEND_API_KEY && env.OWNER_EMAIL_FROM) });
  }
  if (!auth.emailVerified) return json({ erro: 'email_dono_por_verificar' }, 403);

  if (action === 'setup') {
    if (configured) return json({ erro: 'codigo_ja_criado' }, 409);
    if (!validCode(body.code)) return json({ erro: 'codigo_fraco', detalhe: 'Use 8 a 64 caracteres, não apenas números.' }, 400);
    await setCode(env, body.code);
    await saveSettings(env, await getSettings(env), 'Código da engrenagem criado pelo dono');
    const session = await createSession(env);
    return json({ ok: true, sessionExpires: session.expires }, 200, { 'set-cookie': sessionCookie(session.token, SESSION_MS / 1000) });
  }

  if (action === 'unlock') {
    if (!configured) return json({ erro: 'codigo_nao_criado' }, 409);
    const att = await checkAttempts(env, request, 'unlock');
    if (att.locked) return json({ erro: 'tentativas_bloqueadas', lockedUntil: att.rec.lockedUntil }, 429);
    const rec = JSON.parse(codeRaw);
    const hash = await pbkdf2(String(body.code || ''), rec.salt, rec.iterations || PBKDF2_ITERATIONS);
    if (!safeEqual(hash, rec.hash)) { await failAttempt(env, att.key, att.rec); return json({ erro: 'codigo_incorreto' }, 401); }
    await env.OWNER_KV.delete(att.key);
    const session = await createSession(env);
    return json({ ok: true, sessionExpires: session.expires }, 200, { 'set-cookie': sessionCookie(session.token, SESSION_MS / 1000) });
  }

  if (action === 'recovery-request') {
    const att = await checkAttempts(env, request, 'recovery');
    if (att.locked) return json({ erro: 'tentativas_bloqueadas', lockedUntil: att.rec.lockedUntil }, 429);
    await failAttempt(env, att.key, att.rec);
    if (!env.RESEND_API_KEY || !env.OWNER_EMAIL_FROM) return json({ erro: 'email_recuperacao_nao_configurado', detalhe: 'Configure RESEND_API_KEY e OWNER_EMAIL_FROM como secrets/variáveis no Cloudflare.' }, 503);
    const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const hash = await sha256(token);
    await env.OWNER_KV.put('owner:recovery:' + hash, JSON.stringify({ expires: Date.now() + RECOVERY_MS }), { expirationTtl: RECOVERY_MS / 1000 });
    const link = 'https://culturaguinensi.pages.dev/?ia=1#ia-centro&recuperar=' + encodeURIComponent(token);
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.OWNER_EMAIL_FROM, to: [OWNER_EMAIL], subject: 'Centro de Cultura Guinensi — recuperar código da engrenagem', text: 'Suleimane Baldé, use esta ligação única durante 30 minutos para criar um novo código da engrenagem da IA:\n\n' + link + '\n\nSe não pediu, ignore este e-mail.' })
    });
    if (!r.ok) return json({ erro: 'email_recuperacao_falhou' }, 502);
    return json({ ok: true, detalhe: 'Ligação de recuperação enviada para o e-mail do dono.' });
  }

  if (action === 'recovery-reset') {
    if (!validCode(body.code)) return json({ erro: 'codigo_fraco' }, 400);
    let allowed = false;
    if (body.token) {
      const hash = await sha256(String(body.token));
      const raw = await env.OWNER_KV.get('owner:recovery:' + hash);
      const rec = raw ? JSON.parse(raw) : null;
      allowed = !!rec && rec.expires > Date.now();
      if (allowed) await env.OWNER_KV.delete('owner:recovery:' + hash);
    } else if (auth.authTime && Date.now() - auth.authTime <= 10 * 60 * 1000) {
      allowed = true; // recuperação pela conta/e-mail do dono com autenticação recente
    }
    if (!allowed) return json({ erro: 'recuperacao_invalida_ou_expirada' }, 401);
    await setCode(env, body.code);
    await revokeSessions(env);
    await saveSettings(env, await getSettings(env), 'Código da engrenagem recuperado pelo dono');
    const session = await createSession(env);
    return json({ ok: true, sessionExpires: session.expires }, 200, { 'set-cookie': sessionCookie(session.token, SESSION_MS / 1000) });
  }

  const session = await requireSession(env, request);
  if (!session) return json({ erro: 'sessao_expirada' }, 401);

  if (action === 'settings-get') return json({ settings: await getSettings(env), sessionExpires: session.expires });
  if (action === 'settings-save') {
    const settings = await saveSettings(env, body.settings, body.decision || 'Definições de autonomia guardadas pelo dono');
    return json({ ok: true, settings, sessionExpires: session.expires });
  }
  if (action === 'edit-list') {
    const raw = await env.OWNER_KV.get('owner:edits');
    return json({ edits: raw ? JSON.parse(raw) : [], sessionExpires: session.expires });
  }
  if (action === 'edit-propose') {
    const pedido = String(body.pedido || '').trim().slice(0, 2000);
    if (pedido.length < 8) return json({ erro: 'pedido_curto', detalhe: 'Descreva a alteração pedida.' }, 400);
    const raw = await env.OWNER_KV.get('owner:edits');
    const edits = raw ? JSON.parse(raw) : [];
    const edit = {
      id: 'EDT-' + Date.now().toString(36).toUpperCase(),
      at: new Date().toISOString(),
      pedido,
      interpretacao: String(body.interpretacao || '').slice(0, 1000),
      area: String(body.area || 'site').slice(0, 80),
      diferencas: String(body.diferencas || '').slice(0, 4000),
      estado: 'proposta — aguarda aprovação do dono'
    };
    edits.push(edit);
    await env.OWNER_KV.put('owner:edits', JSON.stringify(edits.slice(-100)));
    await saveSettings(env, await getSettings(env), 'Proposta de edição ' + edit.id + ' criada pelo dono (sem publicar)');
    return json({ ok: true, edit, sessionExpires: session.expires });
  }
  if (action === 'edit-decide') {
    const decisao = ['aprovada','rejeitada','revertida'].includes(body.decisao) ? body.decisao : null;
    if (!decisao) return json({ erro: 'decisao_invalida' }, 400);
    const raw = await env.OWNER_KV.get('owner:edits');
    const edits = raw ? JSON.parse(raw) : [];
    const edit = edits.find(e => e.id === body.id);
    if (!edit) return json({ erro: 'edicao_nao_encontrada' }, 404);
    edit.estado = decisao === 'aprovada' ? 'aprovada pelo dono — publicação separada, ainda não publicada'
      : decisao === 'rejeitada' ? 'rejeitada pelo dono' : 'revertida pelo dono — restaurar versão anterior antes de publicar';
    edit.decidedAt = new Date().toISOString();
    await env.OWNER_KV.put('owner:edits', JSON.stringify(edits));
    await saveSettings(env, await getSettings(env), 'Edição ' + edit.id + ': ' + decisao + ' pelo dono');
    return json({ ok: true, edit, sessionExpires: session.expires });
  }
  if (action === 'lock') {
    await env.OWNER_KV.delete('owner:session:' + session.hash);
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
  }
  return json({ erro: 'acao_desconhecida' }, 400);
}
export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  return json({ erro: 'metodo_nao_permitido' }, 405);
}
