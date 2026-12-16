// Centro de Cultura Guinensi — engrenagem privada do dono (v365: conta da app só criar conta + código por e-mail, sem aprovação/código do dono; engrenagem separada com código próprio; Firebase reserva)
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
  propriedade: { ritmoCopia:'manual', verificarIntegridade:true, guardarCodigoFonte:true },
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

// --- v365 Clerk Core 3 (código por e-mail): JWT de sessão verificado no servidor (JWKS + azp/exp/nbf) ---
let clerkJwksCache = { url:'', exp:0, keys:[] };
function clerkFrontendApi(env) {
  const direct = String(env.CLERK_FRONTEND_API || '').trim().replace(/\/$/, '');
  if (/^https:\/\/[a-z0-9.-]+$/i.test(direct)) return direct;
  const pk = String(env.CLERK_PUBLISHABLE_KEY || '').trim();
  const part = pk.split('_')[2] || '';
  if (!part) return '';
  try {
    const host = new TextDecoder().decode(fromB64url(part)).replace(/\$$/, '');
    return /^[a-z0-9.-]+$/i.test(host) ? 'https://' + host : '';
  } catch { return ''; }
}
function clerkConfigured(env) { return !!(env.CLERK_PUBLISHABLE_KEY && env.CLERK_SECRET_KEY && clerkFrontendApi(env)); }
function looksClerkToken(token) {
  const c = decodeJwtPayload(token);
  return String(c.sub || '').startsWith('user_') || /clerk/i.test(String(c.iss || ''));
}
async function clerkJwks(env) {
  const url = clerkFrontendApi(env) + '/.well-known/jwks.json';
  if (clerkJwksCache.url === url && clerkJwksCache.exp > Date.now() && clerkJwksCache.keys.length) return clerkJwksCache.keys;
  const r = await fetch(url, { headers:{ accept:'application/json' } });
  if (!r.ok) throw new Error('clerk_jwks');
  const d = await r.json().catch(() => ({}));
  const keys = Array.isArray(d.keys) ? d.keys : [];
  if (!keys.length) throw new Error('clerk_jwks_vazio');
  clerkJwksCache = { url, exp: Date.now() + 60 * 60 * 1000, keys };
  return keys;
}
async function verifyClerk(env, token) {
  if (!clerkConfigured(env)) return { error:'clerk_nao_configurado', status:503 };
  if (!token || typeof token !== 'string') return { error:'autenticacao_necessaria', status:401 };
  const parts = token.split('.');
  if (parts.length !== 3) return { error:'autenticacao_invalida', status:401 };
  let header, claims;
  try {
    header = JSON.parse(new TextDecoder().decode(fromB64url(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(fromB64url(parts[1])));
  } catch { return { error:'autenticacao_invalida', status:401 }; }
  const now = Math.floor(Date.now() / 1000), skew = 60;
  const frontend = clerkFrontendApi(env);
  if (header.alg !== 'RS256' || claims.iss !== frontend || !claims.sub || !claims.sid) return { error:'autenticacao_invalida', status:401 };
  if (!claims.exp || claims.exp < now - skew || (claims.nbf && claims.nbf > now + skew)) return { error:'autenticacao_expirada', status:401 };
  const allowed = String(env.CLERK_AUTHORIZED_PARTIES || 'https://culturaguinensi.pages.dev,https://gwsbpt-art.github.io')
    .split(',').map(s => s.trim()).filter(Boolean);
  if (!claims.azp || !allowed.includes(claims.azp)) return { error:'origem_token_nao_autorizada', status:401 };
  let keys;
  try { keys = await clerkJwks(env); } catch { return { error:'clerk_indisponivel', status:503 }; }
  const jwk = keys.find(k => !header.kid || k.kid === header.kid);
  if (!jwk) return { error:'autenticacao_invalida', status:401 };
  let valid = false;
  try {
    const key = await crypto.subtle.importKey('jwk', jwk, { name:'RSASSA-PKCS1-v1_5', hash:'SHA-256' }, false, ['verify']);
    valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, fromB64url(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  } catch { valid = false; }
  if (!valid) return { error:'autenticacao_invalida', status:401 };
  // E-mail/nome vêm da Backend API com a secret key (nunca do frontend).
  const r = await fetch('https://api.clerk.com/v1/users/' + encodeURIComponent(claims.sub), {
    headers:{ authorization:'Bearer ' + env.CLERK_SECRET_KEY, accept:'application/json' }
  });
  if (!r.ok) return { error:'clerk_utilizador_indisponivel', status:503 };
  const user = await r.json().catch(() => ({}));
  const emails = Array.isArray(user.email_addresses) ? user.email_addresses : [];
  const primary = emails.find(e => e.id === user.primary_email_address_id) || emails[0] || {};
  const email = String(primary.email_address || '').toLowerCase();
  if (!email || user.banned || user.locked) return { error:'autenticacao_invalida', status:401 };
  return {
    provider:'clerk', uid:'clerk:' + claims.sub, clerkUserId:claims.sub, email,
    nome:[user.first_name, user.last_name].filter(Boolean).join(' '),
    emailVerified: primary.verification?.status === 'verified',
    authTime: Number(claims.iat || 0) * 1000, claims, user
  };
}

async function verifyOwner(env, idToken) {
  if (looksClerkToken(idToken)) {
    const c = await verifyClerk(env, idToken);
    if (c.error) return c;
    if (c.email !== OWNER_EMAIL) return { error: 'apenas_dono', status: 403 };
    return c;
  }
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
  return { provider:'firebase-reserva', user, claims, emailVerified: user.emailVerified === true || claims.email_verified === true, authTime: Number(claims.auth_time || 0) * 1000 };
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
    capacidadesCompletas: {
      memoriaAutorizada: base.capacidadesCompletas?.memoriaAutorizada === true,
      documentosImagensAudio: base.capacidadesCompletas?.documentosImagensAudio === true,
      tarefasLembretes: base.capacidadesCompletas?.tarefasLembretes !== false,
      proatividade: base.capacidadesCompletas?.proatividade === true,
      voz: base.capacidadesCompletas?.voz === true,
      conectores: base.capacidadesCompletas?.conectores === true,
      faseMaxima: Math.max(0, Math.min(4, Number.isFinite(Number(base.capacidadesCompletas?.faseMaxima)) ? Math.trunc(Number(base.capacidadesCompletas.faseMaxima)) : 0))
    },
    propriedade: {
      ritmoCopia: ['manual','semanal','mensal'].includes(base.propriedade?.ritmoCopia) ? base.propriedade.ritmoCopia : 'manual',
      verificarIntegridade: base.propriedade?.verificarIntegridade !== false,
      guardarCodigoFonte: base.propriedade?.guardarCodigoFonte !== false
    },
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

function cleanEdits(input) {
  if (!Array.isArray(input)) return [];
  return input.slice(-100).map((e, i) => ({
    id: String(e?.id || ('EDT-RESTAURADA-' + (i + 1))).slice(0, 80),
    at: String(e?.at || new Date().toISOString()).slice(0, 40),
    pedido: String(e?.pedido || '').slice(0, 2000),
    interpretacao: String(e?.interpretacao || '').slice(0, 1000),
    area: String(e?.area || 'site').slice(0, 80),
    diferencas: String(e?.diferencas || '').slice(0, 4000),
    estado: String(e?.estado || 'proposta — aguarda aprovação do dono').slice(0, 240),
    ...(e?.decidedAt ? { decidedAt: String(e.decidedAt).slice(0, 40) } : {})
  })).filter(e => e.pedido.length >= 8);
}
function ownershipStatus(env) {
  return {
    dono: 'Suleimane Baldé', versao: 'v360',
    bindings: { AI: !!env.AI, OWNER_KV: !!env.OWNER_KV, CLERK_PUBLISHABLE_KEY: !!env.CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY: !!env.CLERK_SECRET_KEY, CLERK_FRONTEND_API: !!clerkFrontendApi(env), FIREBASE_WEB_API_KEY_reserva: !!env.FIREBASE_WEB_API_KEY, recuperacaoEmail: !!(env.RESEND_API_KEY && env.OWNER_EMAIL_FROM) },
    documentos: ['PROPRIEDADE-E-CONTROLO-IA.md','LICENCAS-TERCEIROS.md','COPIA-RESTAURO-MIGRACAO-IA.md','assets/ia-propriedade.json'],
    nuncaExportar: ['código da engrenagem/hash','sessões','tokens de recuperação','chaves/segredos','dados pessoais de visitantes']
  };
}

const ACCESS_CODE_MS = 7 * 24 * 60 * 60 * 1000;
async function verifyUser(env, idToken) {
  if (looksClerkToken(idToken)) return verifyClerk(env, idToken);
  // Reserva: contas antigas Firebase do site continuam a ser aceites no servidor.
  if (!env.FIREBASE_WEB_API_KEY) return { error: clerkConfigured(env) ? 'autenticacao_invalida' : 'clerk_nao_configurado', status: clerkConfigured(env) ? 401 : 503 };
  if (!idToken || typeof idToken !== 'string') return { error: 'autenticacao_necessaria', status: 401 };
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(env.FIREBASE_WEB_API_KEY), {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({idToken})});
  if (!r.ok) return { error: 'autenticacao_invalida', status: 401 };
  const data = await r.json().catch(() => ({})); const user = data.users && data.users[0];
  if (!user || !user.localId || user.disabled) return { error: 'autenticacao_invalida', status: 401 };
  return { provider:'firebase-reserva', user, uid:String(user.localId), email:String(user.email||'').toLowerCase(), nome:String(user.displayName||''), emailVerified:user.emailVerified===true };
}
function accessKey(uid){return 'access:user:'+uid;}
async function getAccess(env,uid){const raw=await env.OWNER_KV.get(accessKey(uid));return raw?JSON.parse(raw):null;}
async function saveAccess(env,rec){rec.updatedAt=new Date().toISOString();await env.OWNER_KV.put(accessKey(rec.uid),JSON.stringify(rec));return rec;}
function publicAccess(rec,auth){
 if(auth.email===OWNER_EMAIL)return {estado:'aprovado',dono:true};
 if(!rec)return {estado:'sem_pedido'};
 return {estado:rec.estado||'pendente',pedidoEm:rec.requestedAt||null,aprovadoEm:rec.approvedAt||null,codigoExpiraEm:rec.codeExpiresAt||null};
}
function accessCode(){const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const b=crypto.getRandomValues(new Uint8Array(8));return [...b].map(x=>a[x%a.length]).join('');}
async function listAccess(env){let cursor,out=[];do{const page=await env.OWNER_KV.list({prefix:'access:user:',cursor});for(const k of page.keys){const raw=await env.OWNER_KV.get(k.name);if(raw){const r=JSON.parse(raw);out.push({uid:r.uid,provider:r.provider||'firebase-reserva',nome:r.nome||'',email:r.email||'',estado:r.estado,requestedAt:r.requestedAt||null,approvedAt:r.approvedAt||null,codeExpiresAt:r.codeExpiresAt||null,updatedAt:r.updatedAt||null});}}cursor=page.list_complete?null:page.cursor;}while(cursor);return out.sort((a,b)=>String(b.requestedAt||'').localeCompare(String(a.requestedAt||'')));}
export async function onRequestPost(context) {
  const { request, env } = context;
  let body = {};
  try { body = await request.json(); } catch { return json({ erro: 'json_invalido' }, 400); }
  const action = String(body.action || '');
  if (action === 'clerk-config') {
    return json({ ok:true, versao:'v365', configurado:clerkConfigured(env),
      publishableKey: env.CLERK_PUBLISHABLE_KEY || null,
      frontendApi: clerkFrontendApi(env) || null,
      emFalta: [!env.CLERK_PUBLISHABLE_KEY && 'CLERK_PUBLISHABLE_KEY', !env.CLERK_SECRET_KEY && 'CLERK_SECRET_KEY'].filter(Boolean),
      firebaseReserva: !!env.FIREBASE_WEB_API_KEY });
  }
  if (!env.OWNER_KV) return json({ erro: 'servidor_nao_configurado', detalhe: 'Falta binding OWNER_KV no Cloudflare Pages.' }, 503);

  if (action === 'public-settings') {
    const s = await getSettings(env);
    const { decisoes, hibrida, capacidadesCompletas, propriedade, ...publico } = s; // fornecedores/custos/propriedade só na engrenagem do dono
    return json({ settings: publico });
  }


  if (['access-status','access-request','access-redeem'].includes(action)) {
    // v365: compatibilidade — conta válida entra logo. Sem pedido,
    // sem aprovação do dono e sem código do dono.
    const userAuth = await verifyUser(env, body.clerkToken || body.idToken);
    if (userAuth.error) return json({ erro: userAuth.error }, userAuth.status);
    return json({ ok:true, acesso:{ estado:'aprovado', semCodigo:true } });
  }

  const auth = await verifyOwner(env, body.clerkToken || body.idToken);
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
  if (action === 'ownership-status') {
    return json({ ok: true, propriedade: ownershipStatus(env), sessionExpires: session.expires });
  }
  if (action === 'backup-export') {
    const rawEdits = await env.OWNER_KV.get('owner:edits');
    const backup = {
      schema: 'centro-cultura-guinensi/ia-copia-dono/v1', versao: 'v360',
      exportadoEm: new Date().toISOString(), dono: 'Suleimane Baldé',
      definicoes: await getSettings(env), propostasEdicao: cleanEdits(rawEdits ? JSON.parse(rawEdits) : []),
      codigoFonte: 'Guardar também o ZIP da versão e/ou o repositório GitHub do dono; esta cópia não contém código-fonte.',
      nucleo: ['assets/ia-nucleo.json','assets/ia-index.json','assets/ia-capacidades.json','assets/ia-propriedade.json'],
      documentos: ownershipStatus(env).documentos,
      nota: 'Sem código da engrenagem, hash/salt, sessões, tokens, chaves, segredos nem dados pessoais de visitantes. Numa migração, recriar bindings/secrets e código novo.'
    };
    await saveSettings(env, await getSettings(env), 'Cópia completa exportada pelo dono (sem segredos)');
    return json({ ok: true, backup, sessionExpires: session.expires });
  }
  if (action === 'backup-restore') {
    const backup = body.backup;
    if (!backup || backup.schema !== 'centro-cultura-guinensi/ia-copia-dono/v1' || backup.dono !== 'Suleimane Baldé') {
      return json({ erro: 'copia_invalida', detalhe: 'Use uma cópia completa exportada da engrenagem do dono.' }, 400);
    }
    if (body.confirmacao !== 'RESTAURAR') return json({ erro: 'confirmacao_necessaria', detalhe: 'Confirme o restauro na engrenagem.' }, 400);
    const settings = await saveSettings(env, backup.definicoes || {}, 'Cópia completa restaurada pelo dono (validada; nada publicado)');
    const edits = cleanEdits(backup.propostasEdicao || backup.edits || []);
    await env.OWNER_KV.put('owner:edits', JSON.stringify(edits));
    return json({ ok: true, settings, propostasEdicao: edits.length, sessionExpires: session.expires });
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

  // v365: sem pedidos/aprovações de acesso — conta + código por e-mail basta.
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
