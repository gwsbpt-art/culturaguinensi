import assert from "node:assert";
import fs from "node:fs";
import { recuperar, responderPedido, MODELOS_PERMITIDOS } from "./ia-core.js";
const indice=JSON.parse(fs.readFileSync(new URL("../assets/ia-index.json",import.meta.url),"utf8"));
assert(indice.documentos.length>1000,"índice pequeno");
for(const q of ["Balanta Mané é um povo separado?","O que faz a ARN?","Quais são os órgãos de soberania?","Como nasceu o guinensi?"]){
  const r=recuperar(indice,q,4); assert(r.length&&r[0].score>=7,q+" sem evidência"); console.log(q,"=>",r[0].doc.titulo,r[0].score);
}
let chamadas=0;
const env={AI:{async run(modelo){chamadas++;assert(MODELOS_PERMITIDOS.includes(modelo));return{response:"Resposta só dos excertos [1]."};}}};
async function pedir(pergunta){
 const req=new Request("https://culturaguinensi.pages.dev/api/ask",{method:"POST",headers:{"content-type":"application/json",origin:"https://culturaguinensi.pages.dev","cf-connecting-ip":"203.0.113.9"},body:JSON.stringify({pergunta})});
 const resp=await responderPedido(req,env,async()=>indice); return {status:resp.status,corpo:await resp.json()};
}
let r=await pedir("O que faz a ARN?"); assert.equal(r.corpo.modo,"generativa"); assert(r.corpo.fontes.length);
r=await pedir("Qual é o preço do Bitcoin hoje?"); assert.equal(r.corpo.modo,"guarda");
r=await pedir("Qual é a capital de Marte?"); assert(["recusa","guarda"].includes(r.corpo.modo));
assert(chamadas===1,"modelo só deve ser chamado com evidência");
console.log("testes IA ok; chamadas modelo:",chamadas);

// --- v340: independente e híbrida ---
import { normalizarConfigHibrida, cadeiaDeMotores } from "./ia-core.js";
const cfgPadrao=normalizarConfigHibrida(null,{});
assert.deepEqual(cfgPadrao.ordem,["cloudflare","generico","local"]);
assert.equal(cfgPadrao.generico,false); assert.equal(cfgPadrao.custoMaximoEUR,0);
assert.deepEqual(cadeiaDeMotores(cfgPadrao,{AI:{}}),["cloudflare","local"],"genérico desligado por omissão");
assert.deepEqual(cadeiaDeMotores(normalizarConfigHibrida({modo:"local"},{}),{AI:{}}),["local"]);
// Cloudflare falha -> genérico autorizado -> resposta com citação
const kv={async get(k){return k==="owner:settings"?JSON.stringify({hibrida:{modo:"auto",ordem:["cloudflare","generico","local"],cloudflare:true,generico:true,enviarExcertosExternos:true,apenasGratuito:true,custoMaximoEUR:0}}):null;}};
const fetchOriginal=globalThis.fetch; let genericoChamado=0;
globalThis.fetch=async(url,opts)=>{genericoChamado++;assert(String(url).endsWith("/chat/completions"));assert(!JSON.stringify(opts).includes("segredo-teste")||opts.headers.authorization==="Bearer segredo-teste");return{ok:true,async json(){return{choices:[{message:{content:"Resposta do adaptador só dos excertos [1]."}}]};}};};
try{
  const env2={OWNER_KV:kv,AI:{async run(){throw new Error("quota");}},IA_ADAPTADOR_URL:"https://adaptador.exemplo/v1",IA_ADAPTADOR_MODELO:"modelo-gratuito",IA_ADAPTADOR_CHAVE:"segredo-teste",IA_ADAPTADOR_GRATUITO:"1"};
  const req=new Request("https://culturaguinensi.pages.dev/api/ask",{method:"POST",headers:{"content-type":"application/json",origin:"https://culturaguinensi.pages.dev","cf-connecting-ip":"203.0.113.10"},body:JSON.stringify({pergunta:"O que faz a ARN?"})});
  const resp=await responderPedido(req,env2,async()=>indice); const corpo=await resp.json();
  assert.equal(corpo.modo,"generativa"); assert.equal(corpo.motor,"generico");
  assert.deepEqual(corpo.cadeiaTentada,["cloudflare","generico"]); assert.equal(genericoChamado,1);
  // Sem autorização de excertos, genérico nunca é chamado: cai para local
  const kv2={async get(){return JSON.stringify({hibrida:{generico:true,enviarExcertosExternos:false}});}};
  const req2=new Request("https://culturaguinensi.pages.dev/api/ask",{method:"POST",headers:{"content-type":"application/json",origin:"https://culturaguinensi.pages.dev","cf-connecting-ip":"203.0.113.11"},body:JSON.stringify({pergunta:"O que faz a ARN?"})});
  const corpo2=await (await responderPedido(req2,{OWNER_KV:kv2,IA_ADAPTADOR_URL:"https://adaptador.exemplo/v1",IA_ADAPTADOR_MODELO:"m",IA_ADAPTADOR_GRATUITO:"1"},async()=>indice)).json();
  assert.equal(corpo2.motor,"local"); assert.equal(genericoChamado,1,"genérico sem autorização não chama");
}finally{ globalThis.fetch=fetchOriginal; }
console.log("testes v340 híbrida ok");


// --- v346: generativa confirmada (formato real Gemma, citações, timeout) ---
import { extrairTextoModelo, normalizarCitacoes } from "./ia-core.js";
assert.equal(extrairTextoModelo({choices:[{message:{content:"Resposta Gemma [1]."}}]}),"Resposta Gemma [1].");
assert.equal(extrairTextoModelo({response:"Resposta antiga [1]."}),"Resposta antiga [1].");
assert.equal(normalizarCitacoes("A [Fonte 1] B 【2】 C (1) D [9]",4),"A [1] B [2] C [1] D ");
async function pedirEnv(envTeste,pergunta="O que faz a ARN?",ip="203.0.113.20"){
  const req=new Request("https://culturaguinensi.pages.dev/api/ask",{method:"POST",headers:{"content-type":"application/json",origin:"https://culturaguinensi.pages.dev","cf-connecting-ip":ip},body:JSON.stringify({pergunta})});
  return await (await responderPedido(req,envTeste,async()=>indice)).json();
}
// Gemma chat.completion + thinking desligado: não cai para reserva local.
let entradaGemma=null;
let corpo=await pedirEnv({AI:{async run(modelo,entrada){entradaGemma=entrada;assert.equal(modelo,"@cf/google/gemma-4-26b-a4b-it");return{choices:[{message:{content:"A ARN regula telecomunicações e TIC [Fonte 1]."},finish_reason:"stop"}]};}}},"O que faz a ARN?","203.0.113.21");
assert.equal(corpo.modo,"generativa");assert.equal(corpo.motor,"cloudflare");assert.match(corpo.texto,/\[1\]/);
assert.equal(entradaGemma.chat_template_kwargs.enable_thinking,false);assert.match(corpo.estadoMotor,/generativa confirmada/);
// Sem citação: reescrita de reparo com citações, sem reserva local.
let chamadasReparo=0;
corpo=await pedirEnv({AI:{async run(){chamadasReparo++;return{choices:[{message:{content:chamadasReparo===1?"A ARN regula telecomunicações e TIC.":"A ARN regula telecomunicações e TIC [1]."}}]};}}},"O que faz a ARN?","203.0.113.22");
assert.equal(corpo.modo,"generativa");assert.equal(corpo.citacaoReparada,"reescrita_com_citacoes");assert.equal(chamadasReparo,2);
// Gemma vazio -> GLM-4.7-Flash no mesmo binding.
const modelosTentados=[];
corpo=await pedirEnv({AI:{async run(modelo){modelosTentados.push(modelo);return modelo.includes("gemma")?{choices:[{message:{content:""}}]}:{choices:[{message:{content:"A ARN regula telecomunicações e TIC [1]."}}]};}}},"O que faz a ARN?","203.0.113.23");
assert.equal(corpo.modo,"generativa");assert.equal(corpo.modelo,"@cf/zai-org/glm-4.7-flash");assert.deepEqual(modelosTentados,["@cf/google/gemma-4-26b-a4b-it","@cf/zai-org/glm-4.7-flash"]);
// Gemma lento -> timeout curto de teste -> GLM responde.
corpo=await pedirEnv({IA_TIMEOUT_MS:1000,AI:{async run(modelo){if(modelo.includes("gemma"))await new Promise(r=>setTimeout(r,1300));return{choices:[{message:{content:"A ARN regula telecomunicações e TIC [1]."}}]};}}},"O que faz a ARN?","203.0.113.24");
assert.equal(corpo.modo,"generativa");assert.equal(corpo.modelo,"@cf/zai-org/glm-4.7-flash");assert.equal(corpo.tentativas[0].resultado,"timeout");
// Quota: só aqui cai para reserva local, com motivo visível.
corpo=await pedirEnv({AI:{async run(){throw new Error("quota neurons exceeded 429");}}},"O que faz a ARN?","203.0.113.25");
assert.equal(corpo.modo,"fallback-excertos");assert.equal(corpo.motor,"local");assert.equal(corpo.motivoFallback,"quota");assert.match(corpo.estadoMotor,/Reserva local/);
console.log("testes v346 generativa confirmada ok");
