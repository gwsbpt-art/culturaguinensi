#!/usr/bin/env node
// Ciclo de avaliação: compara recuperação local e, se houver endpoint autorizado,
// resposta generativa. Não treina modelo nem incorpora texto de outra IA como facto.
import fs from "node:fs";
import { recuperar, MODELOS_PERMITIDOS } from "./ia-core.js";
const indice=JSON.parse(fs.readFileSync(new URL("../assets/ia-index.json",import.meta.url),"utf8"));
const banco=JSON.parse(fs.readFileSync(new URL("./perguntas-avaliacao-ia.json",import.meta.url),"utf8"));
const endpoint=process.env.CENTRO_IA_ENDPOINT||""; // ex.: https://culturaguinensi.pages.dev/api/ask (só com permissão do dono)
const relatorio={data:new Date().toISOString(),modelosPermitidos:MODELOS_PERMITIDOS,regra:banco.regra,resultados:[]};
for(const item of banco.perguntas){
  const local=recuperar(indice,item.pergunta,4);
  const linha={...item,local:{score:local[0]?.score||0,evidencia:local.map(r=>({titulo:r.doc.titulo,ancora:r.doc.ancora,score:r.score}))},generativa:null,decisao:"rever"};
  if(endpoint){
    try{
      const r=await fetch(endpoint,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({pergunta:item.pergunta})});
      linha.generativa={status:r.status,corpo:await r.json().catch(()=>null)};
    }catch(e){linha.generativa={erro:String(e)};}
  }
  linha.lacuna=!local.length||local[0].score<7;
  linha.proposta=linha.lacuna?"Procurar fonte segura, rever índice/sinónimos e pedir permissão ao dono antes de incorporar.":"Manter; rever citações e clareza PT-PT.";
  relatorio.resultados.push(linha);
}
const saida=new URL("./relatorio-avaliacao-ia.json",import.meta.url);
fs.writeFileSync(saida,JSON.stringify(relatorio,null,2));
console.log(`Avaliação: ${relatorio.resultados.length} perguntas; lacunas=${relatorio.resultados.filter(x=>x.lacuna).length}; endpoint=${endpoint||"não usado"}`);
console.log("Nada foi incorporado. Incorporação exige fonte segura e permissão de Suleimane Baldé.");
