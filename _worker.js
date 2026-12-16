// Centro de Cultura Guinensi — _worker.js (v346, modo avançado Cloudflare Pages)
// GERADO por worker/gerar-worker.mjs a partir de worker/ia-core.js e
// functions/api/{noticias,owner}.js — não editar à mão; editar as fontes
// e regenerar. Upload direto não compila functions/: este ficheiro é que
// faz /api/noticias, /api/ask e /api/owner responderem JSON (não HTML).
// Bindings Production: AI, OWNER_KV, FIREBASE_WEB_API_KEY (+ ASSETS do Pages).
const __iaCore = (() => {
// Centro de Cultura Guinensi — IA independente e híbrida (v346: generativa confirmada)
// Núcleo próprio: dados/regras/fontes/avaliação do Centro (assets/ia-nucleo.json
// + assets/ia-index.json). Motores generativos são adaptadores substituíveis:
// Cloudflare Workers AI hoje, adaptador genérico gratuito amanhã, motor local
// sempre. Sem depender de Cabral nem de uma empresa única.
// Sem chaves no frontend. Sem guardar perguntas. Só excertos do índice do site.

const MODELOS_PERMITIDOS = [
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/zai-org/glm-4.7-flash"
];
const MODELO_PADRAO = MODELOS_PERMITIDOS[0];

const STOP = new Set(("a o e de do da dos das em no na nos nas um uma uns umas que qual quais quem como onde quando porque por para com sem sobre ao aos à às é são foi foram ser está estão tem têm me te se lhe lhes isso isto esse essa este esta seu sua seus suas meu minha nosso nossa já mais muito também só apenas entre depois antes durante faz fazem dizer diz explica").split(" "));
const SINONIMOS = {
  crioulo:["guinensi"], kriol:["guinensi"], guineense:["guinensi"],
  etnia:["povo","povos"], etnias:["povos"], tribo:["povo"],
  bairro:["bairros"], bairros:["bairro"],
  reguladora:["arn"], telecomunicacoes:["arn","tic"], internet:["arn","digital"],
  soberania:["presidente","assembleia","governo","tribunais"],
  extincao:["ameacada","preservacao","desafios"], ameacada:["extincao","preservacao"],
  cidadao:["manual","direitos","deveres"], civica:["manual","cidadao"],
  eleicoes:["eleicao","transicao"], eleicao:["eleicoes","transicao"]
};
const GUARDAS = [
  {re:/balanta mane.*(separad|outro povo|etnia separada)/, texto:"Balanta Mané não é apresentado como povo separado: fica dentro da ficha Balanta, como subgrupo explicado sem divisão. O RGPH 2009 contou categorias estatísticas separadas, mas isso não divide culturalmente o povo.", ancora:"povos-balanta"},
  {re:/(povo|etnia).*(extinto|extinta|desapareceu)/, texto:"Não há prova de extinção de nenhum povo inteiro. O site distingue língua ameaçada, práticas em risco e desafios de preservação de extinção do povo.", ancora:"unidade-na-diversidade"},
  {re:/madina.*(bairro autonomo|bairro separado|bairro independente)/, texto:"Madina fica como zona histórica dentro de Cuntum Madina, com história oral registada e validação documental pendente; não é apresentada como bairro autónomo separado de Cuntum Madina.", ancora:"bairros-bissau"},
  {re:/arn.*(censura|censor|policia|tribunal|prender|multa.*conteudo)/, texto:"A ARN regula telecomunicações e TIC; não é polícia, tribunal nem censor. Conteúdo, crime e julgamento seguem outras vias.", ancora:"autoridade-reguladora-nacional"},
  {re:/(petroleo|bauxite|fosfato).*(receita|producao|exporta|ganha|riqueza atual)/, texto:"Petróleo, bauxite e fosfato devem ser tratados como potencial ou exploração a confirmar, não como produção nem receita atual comprovada.", ancora:"geografia"},
  {re:/(bitcoin|futebol|marte|lotaria|bolsa|preco.*hoje)/, texto:"Isso está fora do âmbito do Centro e sem base no site. Pergunte sobre cultura, história, povos, língua guinensi, geografia, Estado ou educação cívica da Guiné-Bissau.", ancora:"ia-centro"},
  {re:/(palavra|termo|traducao).*(inventa|cria).*(guinensi|crioulo)/, texto:"Não invento palavras em guinensi. Sem forma confirmada em referência ou validação, a resposta deve assinalar o termo como por confirmar.", ancora:"lingua"}
];

function normalizar(s){
  return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\s-]/g," ").replace(/\s+/g," ").trim();
}
function termos(pergunta){
  const base = normalizar(pergunta).split(" ").filter(t=>t.length>2 && !STOP.has(t));
  const out = new Set(base);
  for(const t of base) for(const s of (SINONIMOS[t]||[])) out.add(s);
  return [...out];
}
function contar(texto, termo){
  let n=0, i=0; while((i=texto.indexOf(termo,i))>=0){ n++; i+=termo.length; if(n>8) break; } return n;
}
function recuperar(indice, pergunta, limite=4){
  const ts = termos(pergunta); if(!ts.length) return [];
  const docs = Array.isArray(indice)?indice:(indice.documentos||[]);
  const df = new Map(); for(const t of ts) df.set(t,0);
  const preparados = docs.map(d=>{
    const titulo = normalizar(d.titulo||""), menu = normalizar(d.menu||""), texto = normalizar(d.texto||"");
    for(const t of ts) if(titulo.includes(t)||texto.includes(t)) df.set(t,df.get(t)+1);
    return {d,titulo,menu,texto};
  });
  const N = Math.max(docs.length,1), resultados=[];
  for(const p of preparados){
    let score=0, cobertura=0;
    for(const t of ts){
      const idf = Math.log(1 + N/(1+df.get(t)));
      const ct = contar(p.titulo,t), cm = contar(p.menu,t), cx = contar(p.texto,t);
      if(ct||cm||cx) cobertura++;
      score += idf*(ct*7 + cm*3 + Math.min(cx,5)*1.6);
    }
    if(cobertura) score *= (0.55 + cobertura/ts.length);
    if(p.d.menu==="Quiz") score*=0.45; if(p.d.menu==="Fontes") score*=0.7;
    if(score>0) resultados.push({doc:p.d,score:Math.round(score*10)/10,cobertura});
  }
  resultados.sort((a,b)=>b.score-a.score);
  const vistos=new Set(), finais=[];
  for(const r of resultados){
    const chave=(r.doc.ancora||"")+"|"+String(r.doc.texto||"").slice(0,80);
    if(vistos.has(chave)) continue; vistos.add(chave); finais.push(r);
    if(finais.length>=limite) break;
  }
  return finais;
}
function estadoDe(texto){
  const n=normalizar(texto);
  if(/por validar|em validacao|nao confirmado|por confirmar|divergencia|em verificacao/.test(n)) return "Por validar / em verificação";
  if(/estimad|potencial|aproximadamente|cerca de/.test(n)) return "Estimado ou potencial, com data e cautela";
  if(/20(09|1[0-9]|2[0-6])/.test(n)) return "Datado nas fontes do site";
  return "Confirmado no conteúdo do site";
}
function json(corpo,status=200){
  return new Response(JSON.stringify(corpo),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
}
function origemPermitida(request, env){
  const url=new URL(request.url), origin=request.headers.get("origin"), referer=request.headers.get("referer");
  const permitidas=new Set([url.origin]);
  for(const o of String(env.ORIGENS_PERMITIDAS||"").split(",").map(s=>s.trim()).filter(Boolean)) permitidas.add(o);
  if(origin) return permitidas.has(origin);
  if(referer){ try{return permitidas.has(new URL(referer).origin);}catch{return false;} }
  return false;
}
// Limites em memória do isolate: aproximados, sem guardar IP nem pergunta.
const baldes=new Map(); let diaGlobal="", neuronsHoje=0;
function limitar(chave, agora){
  const dia=new Date(agora).toISOString().slice(0,10);
  if(dia!==diaGlobal){diaGlobal=dia;neuronsHoje=0;baldes.clear();}
  const b=baldes.get(chave)||{minuto:0,contMin:0,dia,contDia:0};
  const minuto=Math.floor(agora/60000);
  if(b.minuto!==minuto){b.minuto=minuto;b.contMin=0;}
  if(b.dia!==dia){b.dia=dia;b.contDia=0;}
  b.contMin++; b.contDia++; baldes.set(chave,b);
  if(baldes.size>5000) baldes.clear();
  return b.contMin<=5 && b.contDia<=30;
}
async function chaveVisitante(request){
  const ip=request.headers.get("cf-connecting-ip")||"sem-ip";
  const dados=new TextEncoder().encode(ip+"|"+new Date().toISOString().slice(0,10));
  const hash=await crypto.subtle.digest("SHA-256",dados);
  return [...new Uint8Array(hash)].slice(0,12).map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function verificarTurnstile(request, env, token){
  if(!env.TURNSTILE_SECRET) return true;
  if(!token) return false;
  const form=new FormData(); form.set("secret",env.TURNSTILE_SECRET); form.set("response",token);
  const ip=request.headers.get("cf-connecting-ip"); if(ip) form.set("remoteip",ip);
  const r=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:form});
  const d=await r.json().catch(()=>({})); return d.success===true;
}
function extrairTextoModelo(saida){
  // v346: o Gemma 4 na Cloudflare devolve chat.completion
  // (choices[0].message.content), não apenas {response}. Aceitar os formatos
  // documentados sem expor raciocínio interno (reasoning/think nunca é resposta).
  if(typeof saida==="string") return saida;
  if(!saida||typeof saida!=="object") return "";
  const candidatos=[
    saida.response, saida.output_text, saida.text,
    saida.result?.response, saida.result?.output_text, saida.result?.text,
    saida.message?.content, saida.result?.message?.content,
    saida.choices?.[0]?.message?.content, saida.choices?.[0]?.text,
    saida.result?.choices?.[0]?.message?.content, saida.result?.choices?.[0]?.text
  ];
  for(const c of candidatos){
    if(typeof c==="string"&&c.trim()) return c;
    if(Array.isArray(c)){
      const t=c.map(x=>typeof x==="string"?x:(x?.text||x?.content||"")).join(" ").trim();
      if(t) return t;
    }
  }
  return "";
}
function normalizarCitacoes(texto,totalFontes){
  let t=String(texto||"");
  t=t.replace(/\[\s*(?:fonte\s*)?(\d+(?:\s*[,;]\s*\d+)*)\s*\]/gi,(m,grupo)=>grupo.split(/[,;]/).map(x=>x.trim()).filter(n=>Number(n)>=1&&Number(n)<=totalFontes).map(n=>"["+Number(n)+"]").join(""));
  t=t.replace(/【\s*(\d+)\s*】/g,(m,n)=>Number(n)>=1&&Number(n)<=totalFontes?"["+Number(n)+"]":"");
  t=t.replace(/\(\s*(?:fonte\s*)?(\d+)\s*\)/gi,(m,n)=>Number(n)>=1&&Number(n)<=totalFontes?"["+Number(n)+"]":m);
  return t;
}
function limparResposta(texto, totalFontes){
  let t=String(texto||"")
    .replace(/<think>[\s\S]*?<\/think>/gi,"")
    .replace(/<\|channel\|>analysis[\s\S]*?<\|channel\|>final/gi,"")
    .replace(/https?:\/\/\S+/gi,"").replace(/\s+/g," ").trim();
  t=normalizarCitacoes(t,totalFontes);
  t=t.replace(/\[(\d+)\]/g,(m,n)=>Number(n)>=1&&Number(n)<=totalFontes?m:"");
  t=t.replace(/\s+([,.;:!?])/g,"$1").replace(/([.!?])\s*(\[\d+\])/g," $2$1").trim();
  if(t.length>1400) t=t.slice(0,1397).trim()+"…";
  return t;
}
function codigoErro(e){
  const m=String(e?.message||e||"").toLowerCase();
  if(/tecto_neurons|quota|rate.?limit|too many|429|neurons/.test(m)) return "quota";
  if(/timeout|timed out|abort/.test(m)) return "timeout";
  if(/sem_citacao/.test(m)) return "sem_citacao";
  if(/resposta_vazia|empty/.test(m)) return "resposta_vazia";
  if(/403|5035|paid|upgrade/.test(m)) return "modelo_sem_acesso_gratuito";
  if(/404|410|not found|deprecated|no such model/.test(m)) return "modelo_indisponivel";
  const http=m.match(/http_(\d{3})/); if(http) return "http_"+http[1];
  return "falha_motor";
}
async function comTimeout(promessa,ms){
  let timer; const limite=Math.max(1000,ms||15000);
  try{
    return await Promise.race([promessa,new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error("timeout_motor")),limite);})]);
  }finally{clearTimeout(timer);}
}

// --- v340: adaptadores de motor (independência híbrida) ---
const ADAPTADORES = [
  {id:"local", nome:"Motor local do Centro", custo:"0", dependencia:"nenhuma empresa"},
  {id:"cloudflare", nome:"Cloudflare Workers AI", custo:"gratuito com tecto", dependencia:"substituível"},
  {id:"generico", nome:"Adaptador genérico compatível", custo:"definido pelo dono", dependencia:"substituível"}
];
const ORDEM_PADRAO=["cloudflare","generico","local"];
function normalizarConfigHibrida(bruta, env={}){
  const h=(bruta&&typeof bruta==="object")?bruta:{};
  const modo=["auto","local","generativo"].includes(h.modo)?h.modo:(["auto","local","generativo"].includes(env.IA_MODO)?env.IA_MODO:"auto");
  let ordem=Array.isArray(h.ordem)?h.ordem:String(env.IA_ORDEM||"").split(",").map(x=>x.trim()).filter(Boolean);
  ordem=[...new Set(ordem.filter(x=>ORDEM_PADRAO.includes(x)))];
  for(const id of ORDEM_PADRAO) if(!ordem.includes(id)) ordem.push(id);
  if(!ordem.includes("local")) ordem.push("local");
  const custo=Number(h.custoMaximoEUR);
  return {
    modo, ordem,
    cloudflare:h.cloudflare!==false,
    generico:h.generico===true,
    enviarExcertosExternos:h.enviarExcertosExternos===true,
    apenasGratuito:h.apenasGratuito!==false,
    custoMaximoEUR:Number.isFinite(custo)&&custo>=0?Math.min(custo,1000):0,
    privacidade:["minima","equilibrada"].includes(h.privacidade)?h.privacidade:"minima"
  };
}
async function lerConfigHibrida(env){
  let guardada=null;
  try{
    if(env.OWNER_KV){
      const raw=await env.OWNER_KV.get("owner:settings");
      if(raw) guardada=(JSON.parse(raw)||{}).hibrida||null;
    }
  }catch{ guardada=null; }
  return normalizarConfigHibrida(guardada,env);
}
function cadeiaDeMotores(config, env){
  if(config.modo==="local") return ["local"];
  return config.ordem.filter(id=>{
    if(id==="local") return true;
    if(id==="cloudflare") return config.cloudflare && !!env.AI;
    if(id==="generico"){
      if(!config.generico || !config.enviarExcertosExternos) return false;
      if(!env.IA_ADAPTADOR_URL || !env.IA_ADAPTADOR_MODELO) return false;
      // Custo: o código não consegue provar a fatura de terceiros.
      // Com tecto 0/apenas gratuito, exige declaração expressa do dono no servidor.
      if((config.apenasGratuito || config.custoMaximoEUR<=0) && env.IA_ADAPTADOR_GRATUITO!=="1") return false;
      return true;
    }
    return false;
  });
}
async function gerarCloudflare(env, mensagens, tecto, prazoFinal){
  const preferido=MODELOS_PERMITIDOS.includes(env.AI_MODEL)?env.AI_MODEL:MODELO_PADRAO;
  const modelos=[preferido,...MODELOS_PERMITIDOS.filter(m=>m!==preferido)];
  const tentativas=[]; let ultimoErro=null;
  for(let i=0;i<modelos.length;i++){
    const modelo=modelos[i], inicio=Date.now();
    const restante=(prazoFinal||Date.now()+30000)-Date.now();
    if(restante<2500){tentativas.push({motor:"cloudflare",modelo,resultado:"timeout",ms:0});break;}
    const custoEstimado=36;
    if(neuronsHoje+custoEstimado>tecto){
      tentativas.push({motor:"cloudflare",modelo,resultado:"quota",ms:0});
      const e=new Error("tecto_neurons"); e.tentativas=tentativas; throw e;
    }
    neuronsHoje+=custoEstimado;
    try{
      const entrada={messages:mensagens,max_tokens:360,temperature:0.1,chat_template_kwargs:{enable_thinking:false}};
      let saida;
      try{
        saida=await comTimeout(env.AI.run(modelo,entrada),Math.min(Number(env.IA_TIMEOUT_MS)||(i===0?18000:12000),restante));
      }catch(e){
        // Se um modelo não aceitar o interruptor de raciocínio, repetir uma vez sem ele.
        if(!/chat_template|enable_thinking|unknown|unsupported|invalid.*parameter/i.test(String(e?.message||e))) throw e;
        delete entrada.chat_template_kwargs;
        saida=await comTimeout(env.AI.run(modelo,entrada),Math.min(12000,Math.max(2500,(prazoFinal||Date.now()+30000)-Date.now())));
      }
      const texto=extrairTextoModelo(saida);
      if(!texto.trim()) throw new Error("resposta_vazia");
      tentativas.push({motor:"cloudflare",modelo,resultado:"ok",ms:Date.now()-inicio});
      return {texto,modelo,tentativas};
    }catch(e){
      ultimoErro=e;
      tentativas.push({motor:"cloudflare",modelo,resultado:codigoErro(e),ms:Date.now()-inicio});
      // Quota/sem acesso gratuito não melhora trocando de modelo na mesma conta.
      if(["quota","modelo_sem_acesso_gratuito"].includes(codigoErro(e))) break;
    }
  }
  const erro=ultimoErro||new Error("timeout_motor"); erro.tentativas=tentativas; throw erro;
}
async function gerarGenerico(env, mensagens, prazoFinal){
  let url=String(env.IA_ADAPTADOR_URL||"").trim();
  if(!/^https:\/\//i.test(url)) throw new Error("adaptador_url_invalida");
  if(!/\/chat\/completions\/?$/.test(url)) url=url.replace(/\/$/,"")+"/chat/completions";
  const ctrl=new AbortController();
  const restante=Math.max(2500,(prazoFinal||Date.now()+30000)-Date.now());
  const timer=setTimeout(()=>ctrl.abort(),Math.min(20000,restante));
  const inicio=Date.now();
  try{
    const headers={"content-type":"application/json"};
    if(env.IA_ADAPTADOR_CHAVE) headers.authorization="Bearer "+env.IA_ADAPTADOR_CHAVE; // secret do servidor, nunca frontend
    const r=await fetch(url,{method:"POST",headers,signal:ctrl.signal,body:JSON.stringify({model:env.IA_ADAPTADOR_MODELO,messages:mensagens,max_tokens:360,temperature:0.1})});
    if(!r.ok) throw new Error("adaptador_http_"+r.status);
    const d=await r.json().catch(()=>({}));
    const texto=extrairTextoModelo(d);
    if(!texto.trim()) throw new Error("resposta_vazia");
    return {texto,modelo:String(env.IA_ADAPTADOR_MODELO),tentativas:[{motor:"generico",modelo:String(env.IA_ADAPTADOR_MODELO),resultado:"ok",ms:Date.now()-inicio}]};
  }catch(e){
    e.tentativas=[{motor:"generico",modelo:String(env.IA_ADAPTADOR_MODELO||""),resultado:codigoErro(e),ms:Date.now()-inicio}];
    throw e;
  }finally{ clearTimeout(timer); }
}
async function responderPedido(request, env, carregarIndice){
  if(request.method!=="POST") return json({erro:"metodo_nao_permitido"},405);
  if(!origemPermitida(request,env)) return json({erro:"origem_nao_permitida",fallback:true},403);
  let corpo; try{corpo=await request.json();}catch{return json({erro:"json_invalido",fallback:true},400);}
  const pergunta=String(corpo.pergunta||"").trim();
  if(pergunta.length<3||pergunta.length>500) return json({erro:"pergunta_invalida",fallback:true},400);
  if(!(await verificarTurnstile(request,env,corpo.turnstileToken))) return json({erro:"verificacao_falhou",fallback:true},403);
  if(!limitar(await chaveVisitante(request),Date.now())) return json({erro:"limite_visitante",fallback:true},429);

  const n=normalizar(pergunta);
  for(const g of GUARDAS) if(g.re.test(n)) return json({texto:g.texto,estado:"Confirmado no site / recusa fundamentada",confianca:"alta",modo:"guarda",motor:"local",estadoMotor:"Regra de rigor do Centro (sem chamar o motor generativo)",fontes:[{titulo:"Ver a secção",ancora:g.ancora}]});

  let indice; try{indice=await carregarIndice(request,env);}catch{return json({erro:"indice_indisponivel",fallback:true},503);}
  const resultados=recuperar(indice,pergunta,4);
  if(!resultados.length||resultados[0].score<7||resultados[0].cobertura===0){
    return json({texto:"Não encontrei base suficiente no site para responder sem inventar. Reformule com um povo, região, língua, instituição ou tema do Centro, ou consulte as Fontes.",estado:"Sem evidência suficiente no site",confianca:"alta na recusa",modo:"recusa",motor:"local",estadoMotor:"Sem evidência suficiente; motor generativo não chamado",fontes:[{titulo:"Fontes do Centro",ancora:"fontes"}]});
  }
  const fontes=resultados.map((r,i)=>({n:i+1,titulo:(r.doc.menu?r.doc.menu+" · ":"")+(r.doc.titulo||"Secção do site"),ancora:r.doc.ancora||"inicio",url:r.doc.url||undefined,fonte:r.doc.fonte||undefined}));
  const excertos=resultados.map((r,i)=>`[${i+1}] ${r.doc.titulo||""}\n${String(r.doc.texto||"").slice(0,760)}`).join("\n\n");
  const estado=estadoDe(resultados.map(r=>r.doc.texto).join(" "));
  const confianca=resultados[0].score>=16?"alta":(resultados[0].score>=10?"média":"baixa");

  // v340: núcleo próprio + motores substituíveis, com troca automática.
  // Qualquer falha/limite/sem citação cai para o motor seguinte e, no fim,
  // para os excertos locais. O dono controla fornecedores/custos/privacidade
  // na engrenagem (owner:settings.hibrida); sem KV, valem os padrões seguros.
  const mensagens=[
    {role:"system",content:"És a IA GW do Centro de Cultura Guinensi. Responde na língua da pergunta (português europeu por omissão; guinensi só com formas confirmadas nos excertos). Usa SOMENTE os excertos numerados; não uses conhecimento externo nem inventes datas, números, leis, contactos ou palavras. Começa pela conclusão direta em 2 a 4 frases curtas. Coloca citações exatamente como [1] ou [2] junto de cada afirmação factual. Distingue confirmado, datado, estimado/potencial e por validar. Se os excertos não chegarem, diz isso claramente. Não escrevas URLs nem raciocínio interno. Alterações, alojamento, contas e pagamentos só com permissão do dono, Suleimane Baldé."},
    {role:"user",content:`Pergunta: ${pergunta}\n\nExcertos do site:\n${excertos}`}
  ];
  const config=await lerConfigHibrida(env);
  const cadeia=cadeiaDeMotores(config,env);
  const tentados=[], tentativas=[];
  const tecto=Number(env.TECTO_NEURONS_DIA||8000);
  const prazoFinal=Date.now()+34000;
  let motivoFallback=config.modo==="local"?"modo_local_dono":(cadeia.some(m=>m!=="local")?"falha_motor":"sem_motor_generativo");
  for(const motor of cadeia){
    if(motor==="local") break;
    tentados.push(motor);
    try{
      let saida=motor==="cloudflare"?await gerarCloudflare(env,mensagens,tecto,prazoFinal):await gerarGenerico(env,mensagens,prazoFinal);
      tentativas.push(...(saida.tentativas||[]));
      let texto=limparResposta(saida.texto,fontes.length);
      let citacaoReparada=null;
      if(texto.length>=25&&!/\[\d+\]/.test(texto)){
        // Não deitar fora uma resposta substantiva só por faltar o formato [n]:
        // pedir uma reescrita curta com citações; se falhar, juntar a base citada.
        try{
          const reparo=[
            {role:"system",content:"Reescreve a resposta em 2 a 4 frases, sem acrescentar factos. Usa só os excertos e coloca citações exatamente como [1] ou [2] junto das afirmações."},
            {role:"user",content:`Pergunta: ${pergunta}\n\nResposta a corrigir: ${texto}\n\nExcertos:\n${excertos}`}
          ];
          const saida2=motor==="cloudflare"?await gerarCloudflare(env,reparo,tecto,prazoFinal):await gerarGenerico(env,reparo,prazoFinal);
          tentativas.push(...(saida2.tentativas||[]).map(t=>({...t,reparoCitacao:true})));
          const texto2=limparResposta(saida2.texto,fontes.length);
          if(texto2.length>=25&&/\[\d+\]/.test(texto2)){texto=texto2;saida=saida2;citacaoReparada="reescrita_com_citacoes";}
        }catch(e){tentativas.push(...(e.tentativas||[]).map(t=>({...t,reparoCitacao:true})));}
        if(!/\[\d+\]/.test(texto)){
          texto=texto.replace(/[.!?]?$/,"")+". Base nas fontes do Centro: "+fontes.slice(0,2).map(f=>"["+f.n+"]").join(" ")+".";
          citacaoReparada="fontes_acrescentadas";
        }
      }
      if(texto.length<25||!/\[\d+\]/.test(texto)) throw new Error("resposta_vazia");
      const nomeModelo=String(saida.modelo||"").split("/").pop();
      return json({texto,estado,confianca:confianca+" (evidência no site; não é certeza absoluta)",modo:"generativa",motor,modelo:saida.modelo,estadoMotor:"IA generativa confirmada · "+(motor==="cloudflare"?"Cloudflare Workers AI":"adaptador autorizado")+" · "+nomeModelo,citacaoReparada,cadeiaTentada:tentados,tentativas,nucleo:"proprio-v346",fontes});
    }catch(e){
      tentativas.push(...(e.tentativas||[{motor,resultado:codigoErro(e)}]));
      motivoFallback=codigoErro(e);
      // Só falha/quota/timeout/resposta vazia passam ao seguinte; citação é reparada acima.
    }
  }
  const modoLocal=config.modo==="local"?"local-servidor":(tentados.length?"fallback-excertos":"local-servidor");
  const rotulos={quota:"quota/tecto gratuito atingido",timeout:"tempo limite do motor generativo",resposta_vazia:"motor generativo devolveu resposta vazia",modelo_indisponivel:"modelo generativo indisponível",modelo_sem_acesso_gratuito:"modelo sem acesso no plano gratuito",sem_motor_generativo:"sem motor generativo ligado",modo_local_dono:"modo local definido pelo dono",falha_motor:"falha do motor generativo"};
  return json({texto:resultados.slice(0,2).map(r=>String(r.doc.texto||"").slice(0,420)).join(" "),estado,confianca,modo:modoLocal,motor:"local",estadoMotor:"Reserva local · "+(rotulos[motivoFallback]||motivoFallback),motivoFallback,cadeiaTentada:[...tentados,"local"],tentativas,nucleo:"proprio-v346",fontes});
}
return { responderPedido };
})();

const __noticias = (() => {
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

function analisarFeed(xml, fonte) {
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

async function onRequestGet(context) {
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
return { onRequestGet, analisarFeed };
})();

const __owner = (() => {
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
async function onRequestPost(context) {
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
async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  return json({ erro: 'metodo_nao_permitido' }, 405);
}
return { onRequest, onRequestPost };
})();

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
