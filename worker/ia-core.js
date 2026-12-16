// Centro de Cultura Guinensi — IA independente e híbrida (v346: generativa confirmada)
// Núcleo próprio: dados/regras/fontes/avaliação do Centro (assets/ia-nucleo.json
// + assets/ia-index.json). Motores generativos são adaptadores substituíveis:
// Cloudflare Workers AI hoje, adaptador genérico gratuito amanhã, motor local
// sempre. Sem depender de Cabral nem de uma empresa única.
// Sem chaves no frontend. Sem guardar perguntas. Só excertos do índice do site.

export const MODELOS_PERMITIDOS = [
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/zai-org/glm-4.7-flash"
];
export const MODELO_PADRAO = MODELOS_PERMITIDOS[0];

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

export function normalizar(s){
  return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\s-]/g," ").replace(/\s+/g," ").trim();
}
export function termos(pergunta){
  const base = normalizar(pergunta).split(" ").filter(t=>t.length>2 && !STOP.has(t));
  const out = new Set(base);
  for(const t of base) for(const s of (SINONIMOS[t]||[])) out.add(s);
  return [...out];
}
function contar(texto, termo){
  let n=0, i=0; while((i=texto.indexOf(termo,i))>=0){ n++; i+=termo.length; if(n>8) break; } return n;
}
export function recuperar(indice, pergunta, limite=4){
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
export function estadoDe(texto){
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
export function extrairTextoModelo(saida){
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
export function normalizarCitacoes(texto,totalFontes){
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
export const ADAPTADORES = [
  {id:"local", nome:"Motor local do Centro", custo:"0", dependencia:"nenhuma empresa"},
  {id:"cloudflare", nome:"Cloudflare Workers AI", custo:"gratuito com tecto", dependencia:"substituível"},
  {id:"generico", nome:"Adaptador genérico compatível", custo:"definido pelo dono", dependencia:"substituível"}
];
const ORDEM_PADRAO=["cloudflare","generico","local"];
export function normalizarConfigHibrida(bruta, env={}){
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
export async function lerConfigHibrida(env){
  let guardada=null;
  try{
    if(env.OWNER_KV){
      const raw=await env.OWNER_KV.get("owner:settings");
      if(raw) guardada=(JSON.parse(raw)||{}).hibrida||null;
    }
  }catch{ guardada=null; }
  return normalizarConfigHibrida(guardada,env);
}
export function cadeiaDeMotores(config, env){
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
export async function responderPedido(request, env, carregarIndice){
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
