/* IA GW — Modo Escolas (v375, fundido da v369 sobre a v374) · Autor: Suleimane Baldé
   Local e offline: usa apenas as fontes do site (assets/ia-index.json,
   guardado pelo service worker). Sem servidor, sem conta, sem custos.
   Guinensi: só formas já validadas no Centro; o resto fica «por validar». */
(function(){'use strict';
var CHAVE='centro-ia-escola-v369';
function $(id){return document.getElementById(id);}
function ler(){try{return JSON.parse(localStorage.getItem(CHAVE))||{};}catch(e){return{};}}
function gravar(d){try{localStorage.setItem(CHAVE,JSON.stringify(d));}catch(e){}}
var dados=ler(); dados.modo=dados.modo||'professor'; dados.turma=dados.turma||''; dados.progresso=dados.progresso||[]; dados.temas=dados.temas||{};
var docs=null;
function carregarDocs(){ if(docs) return Promise.resolve(docs);
  return fetch('assets/ia-index.json').then(function(r){return r.json();}).then(function(j){docs=j.documentos||[];return docs;})
  .catch(function(){docs=[];return docs;}); }
function norm(t){return (t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function procurar(tema){ var termos=norm(tema).split(/\s+/).filter(function(x){return x.length>2;});
  return (docs||[]).map(function(d){var h=norm(d.titulo+' '+d.menu+' '+d.texto);var p=0;
    termos.forEach(function(t){if(h.indexOf(t)>-1)p++;}); return {d:d,p:p};})
    .filter(function(x){return x.p>0;}).sort(function(a,b){return b.p-a.p;}).slice(0,4).map(function(x){return x.d;}); }
var GUINENSI=[['Bon dia','Bom dia (formal)'],['bo tardi','boa tarde (usual)'],['bo noti','boa noite (usual)'],
 ['N na tarbadja','Estou a trabalhar'],['ami ku el','eu e ele'],['mindjor','melhor'],['pabia','porque / porquê']];
function base(tema,idade,disc){ var fontes=procurar(tema);
  var txt=fontes.length?fontes.map(function(d){return '• '+d.titulo+' ('+d.menu+'): '+d.texto.slice(0,280);}).join('\n')
    :'Sem fonte no site para este tema. A IA GW não inventa: fica registado como lacuna por validar.';
  return {fontes:fontes,txt:txt}; }
function gerar(tipo){
  var tema=($('escola-tema').value||'').trim()||'Guiné-Bissau';
  var idade=$('escola-idade').value, disc=$('escola-disc').value;
  carregarDocs().then(function(){ var b=base(tema,idade,disc); var out='';
    dados.temas[tema]=(dados.temas[tema]||0)+1;
    if(tipo==='plano') out='PLANO DE AULA — '+tema+'\nIdade/nível: '+idade+' · Disciplina: '+disc+'\n\nObjetivos: compreender o tema com fontes do Centro; distinguir facto confirmado de material por validar.\n\n1. Abertura (5 min): pergunta inicial sobre '+tema+'.\n2. Leitura guiada (15 min):\n'+b.txt+'\n3. Atividade (15 min): em pares, resumir em três frases e indicar a fonte.\n4. Fecho (5 min): uma pergunta de verificação e uma dúvida para validar.\n\nFontes: menus do Centro indicados acima; ligações completas no menu Fontes.';
    else if(tipo==='ficha') out='FICHA DE TRABALHO — '+tema+' ('+idade+', '+disc+')\n\nLeia:\n'+b.txt+'\n\nResponda:\n1. Qual é a ideia principal?\n2. Que facto está confirmado e qual está por validar?\n3. Escreva uma frase com as suas palavras.\n4. Que pergunta faria a um mais velho ou a um professor sobre este tema?';
    else if(tipo==='quiz'){ var qs=b.fontes.slice(0,3).map(function(d,i){return (i+1)+'. Sobre «'+d.titulo+'» ('+d.menu+'), o que afirma o Centro?\n   a) '+d.texto.slice(0,90)+'…\n   b) Não há informação no site.\n   c) É um boato sem fonte.\n   Resposta certa: a';});
      out='QUIZ — '+tema+'\n\n'+(qs.length?qs.join('\n\n'):'Sem fontes suficientes no site para quiz deste tema. Não inventamos perguntas sem fonte.'); }
    else if(tipo==='aluno') out='EXPLICAÇÃO SIMPLES — '+tema+'\n\n'+b.txt+'\n\nExemplo para pensar: relacione o tema com a sua tabanca, bairro ou escola.\nVerifique: consegue explicar em duas frases? Se não, volte a ler e sublinhe as palavras difíceis.';
    else if(tipo==='guinensi') out='GUINENSI NA ESCOLA — formas validadas no Centro\n\n'+GUINENSI.map(function(g){return '• '+g[0]+' — '+g[1];}).join('\n')+'\n\nDitado: o professor lê cada forma; o aluno escreve e compara.\nDiálogo: cumprimentar, apresentar-se e despedir-se só com as formas acima.\nRegra: palavra nova entra como sugestão para validação coletiva; nunca é ensinada como certa sem validação.';
    $('escola-saida').textContent=out;
    dados.progresso.push({quando:new Date().toISOString(),tipo:tipo,tema:tema,modo:dados.modo,turma:dados.turma});
    gravar(dados); renderProgresso(); });
}
function renderProgresso(){ var el=$('escola-progresso'); if(!el)return;
  var n=dados.progresso.length;
  var temas=Object.keys(dados.temas).sort(function(a,b){return dados.temas[b]-dados.temas[a];}).slice(0,5);
  el.textContent='Progresso neste aparelho: '+n+' atividade(s).'+(dados.turma?' Turma: '+dados.turma+'.':'')+(temas.length?' Temas mais trabalhados: '+temas.join(', ')+'.':''); }
function relatorio(){ var linhas=['RELATÓRIO IA GW — MODO ESCOLAS (local, offline)','Turma: '+(dados.turma||'sem código'),
  'Atividades: '+dados.progresso.length,'','Temas e dificuldades (contagem local):'];
  Object.keys(dados.temas).forEach(function(t){linhas.push('- '+t+': '+dados.temas[t]);});
  linhas.push('','Nota: dados só neste aparelho. Turmas ligadas entre aparelhos, contas de escola e relatórios centrais são fase seguinte, com servidor e autorização do dono.');
  return linhas.join('\n'); }
function init(){ if(!$('escola-painel'))return;
  document.querySelectorAll('[data-escola-modo]').forEach(function(b){ b.addEventListener('click',function(){
    dados.modo=b.getAttribute('data-escola-modo'); gravar(dados);
    document.querySelectorAll('[data-escola-modo]').forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});
    $('escola-modo-nota').textContent={professor:'Modo Professor: planos de aula, atividades, fichas e perguntas por idade e disciplina.',
      aluno:'Modo Aluno: explicações simples, exemplos, quiz e correção a partir das fontes.',
      escola:'Modo Escola: código de turma local, progresso, relatório exportável e formação de professores.'}[dados.modo]; }); });
  $('escola-turma-guardar').addEventListener('click',function(){ dados.turma=($('escola-turma').value||'').trim().toUpperCase(); gravar(dados); renderProgresso(); });
  if(dados.turma) $('escola-turma').value=dados.turma;
  document.querySelectorAll('[data-escola-gerar]').forEach(function(b){ b.addEventListener('click',function(){gerar(b.getAttribute('data-escola-gerar'));}); });
  $('escola-exportar').addEventListener('click',function(){ var blob=new Blob([relatorio()],{type:'text/plain;charset=utf-8'});
    var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='relatorio-escola-ia-gw.txt'; a.click(); });
  $('escola-copiar').addEventListener('click',function(){ var t=$('escola-saida').textContent; if(navigator.clipboard&&t) navigator.clipboard.writeText(t); });
  $('escola-apagar').addEventListener('click',function(){ dados={modo:dados.modo,turma:'',progresso:[],temas:{}}; gravar(dados); renderProgresso(); $('escola-saida').textContent=''; });
  renderProgresso(); carregarDocs();
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
window.CentroEscola={gerar:gerar,relatorio:relatorio,dados:function(){return dados;}};
})();
