(function(){
"use strict";
var D=window.IA_GW_DADOS;
var $=function(s){return document.querySelector(s)};
var $$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function guardar(k,v){try{localStorage.setItem("ia-gw:"+k,JSON.stringify(v))}catch(e){}}
function ler(k,p){try{var v=localStorage.getItem("ia-gw:"+k);return v?JSON.parse(v):p}catch(e){return p}}

function ir(ecra,aba){
  $$("section.ecra").forEach(function(s){s.classList.toggle("ativo",s.id==="ecra-"+ecra)});
  $$("nav.inferior button").forEach(function(b){
    if(b.getAttribute("data-ir")===ecra){b.setAttribute("aria-current","page")}else{b.removeAttribute("aria-current")}
  });
  if(ecra==="dicionario"&&aba){mostrarAba(aba)}
  window.scrollTo({top:0,behavior:"smooth"});
  try{history.replaceState(null,"","#"+ecra)}catch(e){}
}
document.addEventListener("click",function(ev){
  var b=ev.target.closest("[data-ir]");
  if(b){ir(b.getAttribute("data-ir"),b.getAttribute("data-aba"))}
});

function mostrarAba(aba){
  var dic=aba!=="gramatica";
  $("#aba-dicionario").setAttribute("aria-selected",dic?"true":"false");
  $("#aba-gramatica").setAttribute("aria-selected",dic?"false":"true");
  $("#painel-dicionario").hidden=!dic;
  $("#painel-gramatica").hidden=dic;
}
$("#aba-dicionario").addEventListener("click",function(){mostrarAba("dicionario")});
$("#aba-gramatica").addEventListener("click",function(){mostrarAba("gramatica")});

/* Dicionário trilíngue */
function cartaoPalavra(p){
  var ingles=p.ingles?esc(p.ingles):"translation to be validated / tradução por validar";
  var etiqueta=p.estado==="validado"
    ?'<span class="etiqueta validado">validado</span>'
    :'<span class="etiqueta">por validar</span>';
  return '<article class="bloco"><p class="palavra">'+esc(p.guinensi)+'</p>'+
    '<dl class="tabela"><dt>guinensi</dt><dd>'+esc(p.guinensi)+'</dd>'+
    '<dt>português</dt><dd>'+esc(p.portugues)+'</dd>'+
    '<dt>inglês</dt><dd>'+ingles+'</dd></dl>'+etiqueta+'</article>';
}
function pesquisarDicionario(q){
  q=(q||"").trim().toLowerCase();
  var lista=D.dicionario.filter(function(p){
    return !q||[p.guinensi,p.portugues,p.ingles].join(" ").toLowerCase().indexOf(q)>-1;
  });
  $("#resultados-dicionario").innerHTML=lista.length?lista.map(cartaoPalavra).join("")
    :'<div class="bloco"><p>Sem resultados nas fontes locais. Não invento traduções: esta palavra fica <strong>por validar</strong>.</p></div>';
}
$("#campo-dicionario").addEventListener("input",function(){pesquisarDicionario(this.value)});
pesquisarDicionario("");

/* Gramática / conjugador */
var pronomeSel=D.pronomes[0], marcadorSel=D.marcadores[0];
function chips(id,itens,sel,cb){
  var caixa=$(id);caixa.innerHTML="";
  itens.forEach(function(item){
    var b=document.createElement("button");
    b.type="button";b.className="chip";b.textContent=item.forma;
    b.setAttribute("aria-pressed",item===sel?"true":"false");
    b.addEventListener("click",function(){cb(item)});
    caixa.appendChild(b);
  });
}
function desenharGramatica(){
  chips("#chips-pronomes",D.pronomes,pronomeSel,function(p){pronomeSel=p;desenharGramatica()});
  chips("#chips-marcadores",D.marcadores,marcadorSel,function(m){marcadorSel=m;desenharGramatica()});
  $("#explicacao-marcador").innerHTML=
    "<p><strong>"+esc(pronomeSel.forma)+"</strong> ("+esc(pronomeSel.significado)+") + marcador <strong>"+esc(marcadorSel.forma)+"</strong>: "+esc(marcadorSel.funcao)+".</p>"+
    (marcadorSel.exemplo?"<p>Exemplo: <strong>"+esc(marcadorSel.exemplo)+"</strong></p>":"")+
    '<span class="etiqueta">por validar</span>';
}
desenharGramatica();

/* Perguntar: Djumbai, site primeiro e web assinalada */
var conversa=ler("conversa",[]);
function ligacoesHtml(texto){
  return esc(texto).replace(/\n/g,"<br>").replace(/(https?:\/\/[^\s<]+)/g,function(u){
    var limpo=u.replace(/[.,;:]$/,""),resto=u.slice(limpo.length);
    return '<a href="'+limpo+'" target="_blank" rel="noopener noreferrer">'+limpo+"</a>"+resto;
  });
}
function fonteHtml(f){
  if(f&&typeof f==="object"&&f.url){
    return '<a href="'+esc(f.url)+'" target="_blank" rel="noopener noreferrer">'+esc(f.nome||f.url)+"</a>";
  }
  return ligacoesHtml(String(f));
}
function desenharConversa(){
  $("#conversa").innerHTML=conversa.map(function(m){
    if(m.quem==="utilizador"){return (m.hora?'<div class="hora-conversa">'+esc(m.hora)+"</div>":"")+'<div class="mensagem utilizador">'+esc(m.texto)+"</div>"}
    return '<div class="mensagem ia"><p>'+ligacoesHtml(m.texto)+'</p><p class="meta">Fontes: '+(m.fontes||[]).map(fonteHtml).join("; ")+
      " · Confiança: "+esc(m.confianca)+" · Estado: "+esc(m.estado)+"</p></div>";
  }).join("");
}
function responder(pergunta){
  var q=pergunta.toLowerCase();
  for(var d=0;d<D.dicionario.length;d++){
    var p=D.dicionario[d];
    if([p.guinensi,p.portugues,p.ingles].join(" ").toLowerCase().indexOf(q.replace(/[«»?.]/g,"").trim())>-1&&q.trim().length>2){
      return {resposta:p.guinensi+" (guinensi) · "+p.portugues+" (português) · "+(p.ingles||"tradução por validar")+" (inglês).",
        fontes:["Dicionário do Centro"],confianca:p.estado==="validado"?"alto":"médio",estado:p.estado};
    }
  }
  for(var i=0;i<D.respostasChat.length;i++){
    var r=D.respostasChat[i];
    for(var j=0;j<r.chaves.length;j++){if(q.indexOf(r.chaves[j])>-1)return r}
  }
  return {resposta:"Não tenho fonte segura do Centro sobre isso. Posso ajudar com o dicionário, a gramática em validação e as fontes do Centro.",
    fontes:["Centro de Cultura Guinensi"],confianca:"baixo",estado:"por validar"};
}

// Pesquisa em todo o conteudo do site (indice local sob demanda).
var indiceSite=null;
function normalizar(t){return (t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");}
function baseSite(){return location.pathname.indexOf("/ia-gw/")>-1?"../":"https://culturaguinensi.pages.dev/";}
function pesquisarSite(texto){
 var sinonimos={instalo:"instalar",instala:"instalar",offline:"internet",mudo:"mudar",fica:"fica",descarrego:"descarregar",baixo:"descarregar"};
 var termos=normalizar(texto).split(/[^a-z0-9]+/).filter(function(t){return t.length>2;})
   .map(function(t){return sinonimos[t]||t;}).filter(function(t){return ["qual","onde","ficam","fica","como","quando","quem","sobre","para","esta","este","isso"].indexOf(t)<0;});
 if(!indiceSite||!termos.length)return [];
 return indiceSite.documentos.map(function(d){
  var titulo=normalizar(d.titulo),corpo=normalizar(d.texto),pontos=0;
  var achados=0;
  termos.forEach(function(t){if(titulo.indexOf(t)>-1){pontos+=5;achados++;}else if(corpo.indexOf(t)>-1){pontos+=1;achados++;}});
  return {d:d,pontos:achados===termos.length?pontos:0};
 }).filter(function(r){return r.pontos>=5;})
   .sort(function(a,b){return b.pontos-a.pontos;}).slice(0,8).map(function(r){return r.d;});
}

// Dialogo Djumbai: responde a tudo, esclarecendo sempre a origem.
// 1) No site: indice local + modelo gratuito /api/ask (Workers AI) quando dentro do site.
// 2) Fora do site: web gratuita (noticias datadas do Centro / Wikipedia), selo externo.
// 3) Sem fonte fiavel: diz que nao sabe, sem inventar.
var ultimoTema="";
function limparHtml(t){return (t||"").replace(/<[^>]+>/g,"").replace(/&quot;/g,'"').replace(/&amp;/g,"&");}
function perguntarModeloSite(texto){
 if(location.pathname.indexOf("/ia-gw/")<0)return Promise.resolve(null);
 return fetch("../api/ask",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({pergunta:texto,origem:"site"})})
  .then(function(r){return r.ok?r.json():null;})
  .then(function(d){
   if(!d||!d.texto||d.modo==="recusa")return null;
   var fontes=(d.fontes||[]).map(function(f){return {nome:f.titulo,url:baseSite()+"#"+f.ancora};});
   return {resposta:"Está no site Centro. "+d.texto,fontes:fontes.length?fontes:["Centro de Cultura Guinensi"],
    confianca:d.confianca||"média",estado:"Está no site Centro"};
  }).catch(function(){return null;});
}
function pesquisarNoticias(texto){
 var url=(location.pathname.indexOf("/ia-gw/")>-1?"../api/noticias":"https://culturaguinensi.pages.dev/api/noticias");
 return fetch(url).then(function(r){return r.ok?r.json():fetch("https://culturaguinensi.pages.dev/api/noticias").then(function(r2){return r2.ok?r2.json():null;});}).catch(function(){return fetch("https://culturaguinensi.pages.dev/api/noticias").then(function(r2){return r2.ok?r2.json():null;}).catch(function(){return null;});}).then(function(d){
  if(!d||!d.itens||!d.itens.length)return null;
  var termos=normalizar(texto).split(/[^a-z0-9]+/).filter(function(t){return t.length>3;});
  var itens=d.itens.filter(function(i){var t=normalizar(i.titulo+" "+i.fonte);return termos.some(function(x){return t.indexOf(x)>-1;});});
  if(!itens.length&&/guine|bissau|noticia|hoje|atual/.test(normalizar(texto)))itens=d.itens.slice(0,3);
  if(!itens.length)return null;
  var linhas=itens.slice(0,3).map(function(i){return i.titulo+" — "+i.fonte+(i.publicadoEm?", "+i.publicadoEm.slice(0,10):"")+", "+i.ligacao;});
  return {resposta:"Não está no site — fonte externa. Notícias recentes (em verificação):\n"+linhas.join("\n")+"\nIsto não é conteúdo do Centro nem está validado por ele.",
   fontes:itens.slice(0,3).map(function(i){return {nome:i.fonte+(i.publicadoEm?" ("+i.publicadoEm.slice(0,10)+")":""),url:i.ligacao};}),confianca:"médio, confirmar na fonte",estado:"Não está no site — fonte externa"};
 }).catch(function(){return null;});
}
var CAPITAIS_CONHECIDAS={
 "frança":{artigo:"França",capital:"Paris"},"espanha":{artigo:"Espanha",capital:"Madrid"},
 "portugal":{artigo:"Portugal",capital:"Lisboa"},"guiné-bissau":{artigo:"Guiné-Bissau",capital:"Bissau"},
 "senegal":{artigo:"Senegal",capital:"Dacar"},"cabo verde":{artigo:"Cabo Verde",capital:"Praia"},
 "angola":{artigo:"Angola",capital:"Luanda"},"moçambique":{artigo:"Moçambique",capital:"Maputo"},
 "brasil":{artigo:"Brasil",capital:"Brasília"},"itália":{artigo:"Itália",capital:"Roma"},
 "alemanha":{artigo:"Alemanha",capital:"Berlim"},"reino unido":{artigo:"Reino Unido",capital:"Londres"},
 "estados unidos":{artigo:"Estados Unidos",capital:"Washington, D.C."}};
function consultaWikipedia(texto){
 // Acentos contam: França (país) nao e Franca (cidade brasileira).
 var t=texto.replace(/\?+$/,"").trim();
 var cap=t.match(/capital\s+(?:de|da|do|das|dos)\s+(.+)$/i);
 if(cap){
  var pais=cap[1].trim().replace(/[.!]+$/,"");
  var conhecido=CAPITAIS_CONHECIDAS[pais.toLocaleLowerCase("pt-PT")];
  if(conhecido)return {consulta:conhecido.artigo,capital:pais,artigoExato:conhecido.artigo,capitalConhecida:conhecido.capital};
  return {consulta:pais,capital:pais,artigoExato:pais};
 }
 t=t.replace(/^(qual|quais|quem|onde|quando|como|o que|que)\s+(escreveu|se chama|se chamam|é|são|foi|foram|era|fica|ficam|e|sao)?\s+/i,"");
 t=t.replace(/^(a|o|um|uma)\s+/i,"");
 return {consulta:t.trim()||texto,capital:null};
}
function fraseCapital(extrato,pais){
 var frases=(extrato||"").split(/(?<=[.!?])\s+/);
 for(var i=0;i<frases.length;i++){
  var m=frases[i].match(/capital[^.!?]*?\s[eé]\s+([A-ZÀ-Þ][^.,;()]+)/);
  if(m)return "A capital de "+pais+" é "+m[1].trim()+".";
 }
 for(var j=0;j<frases.length;j++){if(/capital/i.test(frases[j]))return frases[j].trim();}
 return null;
}
function pesquisarWikipedia(texto,lang){
 var q=consultaWikipedia(texto);
 var base="https://"+lang+".wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exsentences=8&redirects=1";
 var url=q.artigoExato?base+"&titles="+encodeURIComponent(q.artigoExato)
  :base+"&generator=search&gsrlimit=8&gsrsearch="+encodeURIComponent(q.consulta);
 return fetch(url).then(function(r){return r.json();}).then(function(d){
  var paginas=Object.keys((d.query&&d.query.pages)||{}).map(function(k){return d.query.pages[k];})
   .filter(function(p){return p.extract&&!/^(Portal|Lista|Predefinição|Categoria):/i.test(p.title)&&!/desambiguação/i.test(p.title);});
  if(q.artigoExato){
   // Validacao com acentos: rejeita Franca quando a pergunta e Franca com cedilha.
   paginas=paginas.filter(function(p){return p.title.toLocaleLowerCase("pt-PT")===q.artigoExato.toLocaleLowerCase("pt-PT");});
  }
  if(!paginas.length)return null;
  var termos=normalizar(q.consulta).split(/[^a-z0-9]+/).filter(function(t){return t.length>2;});
  function pontos(p){
   var titulo=normalizar(p.title),extrato=normalizar(p.extract),n=0;
   if(p.title.toLocaleLowerCase("pt-PT")===q.consulta.toLocaleLowerCase("pt-PT"))n+=200;
   else if(titulo===normalizar(q.consulta))n-=100; // mesmo nome sem acentos: artigo diferente
   termos.forEach(function(t){if(titulo.indexOf(t)>-1)n+=20;else if(extrato.indexOf(t)>-1)n+=2;});
   if(q.capital&&/capital/i.test(p.extract))n+=15;
   return n-(p.index||0);
  }
  paginas.sort(function(a,b){return pontos(b)-pontos(a);});
  var p=paginas[0],nome=lang==="pt"?"Wikipédia em português":"Wikipedia in English";
  var lig=p.fullurl||("https://"+lang+".wikipedia.org/wiki/"+encodeURIComponent(p.title.replace(/ /g,"_")));
  var corpo="";
  if(q.capitalConhecida)
   corpo="A capital de "+q.artigoExato+" é "+q.capitalConhecida+".";
  else if(q.capital)corpo=fraseCapital(p.extract,q.artigoExato||q.capital)||"";
  if(!corpo){
   var frases=p.extract.split(/(?<=[.!?])\s+/).filter(Boolean);
   var chave=termos[0];
   var escolhidas=frases.filter(function(f){return chave&&normalizar(f).indexOf(chave)>-1;}).slice(0,2);
   corpo=(escolhidas.length?escolhidas:frases.slice(0,2)).join(" ");
  }
  return {resposta:"Não está no site — fonte externa. "+corpo+" Fonte: "+nome+", artigo «"+p.title+"», consultada em "+
    new Date().toLocaleDateString("pt-PT")+". Isto não é conteúdo do Centro nem está validado por ele.",
   fontes:[{nome:nome+" — "+p.title,url:lig}],confianca:"médio, confirmar na fonte",estado:"Não está no site — fonte externa"};
 }).catch(function(){return null;});
}
function pesquisarWeb(texto){
 var atual=/hoje|atual|noticia|ultima|recente|agora|2026/.test(normalizar(texto));
 var primeira=atual?pesquisarNoticias(texto):Promise.resolve(null);
 return primeira.then(function(r){return r||pesquisarWikipedia(texto,"pt");})
  .then(function(r){return r||pesquisarWikipedia(texto,"en");})
  .then(function(r){return r||pesquisarNoticias(texto);});
}
function perguntar(texto){
  texto=(texto||"").trim();if(!texto)return;
  if(!indiceSite){
    fetch("indice-site.json").then(function(r){return r.json();})
    .then(function(d){indiceSite=d;perguntar(texto);})
    .catch(function(){indiceSite={documentos:[]};perguntar(texto);});
    return;
  }
  if(texto.length<25&&ultimoTema&&/^(e |onde|quando|quem|como|porque)/i.test(texto))texto=ultimoTema+" — "+texto;
  ultimoTema=texto;
  function registar(rr){
   conversa.push({quem:"utilizador",texto:texto,hora:new Date().toLocaleTimeString("pt-PT",{hour:"2-digit",minute:"2-digit"})});
   conversa.push({quem:"ia",texto:rr.resposta,fontes:rr.fontes,confianca:rr.confianca,estado:rr.estado});
   guardar("conversa",conversa);desenharConversa();
  }
  var r=responder(texto);
  var resultados=pesquisarSite(texto);
  if(resultados.length||r.estado==="validado"){
    perguntarModeloSite(texto).then(function(modelo){
     if(modelo)return registar(modelo);
     if(resultados.length){
      var grupos={};
      resultados.forEach(function(d){(grupos[d.menu]=grupos[d.menu]||[]).push(d);});
      var linhas=Object.keys(grupos).map(function(menu){
        return menu+": "+grupos[menu].map(function(d){
          return d.titulo+" — "+d.texto.slice(0,160)+"… ("+baseSite()+(d.ancora.indexOf("/")>-1?d.ancora:"#"+d.ancora)+")";
        }).join(" | ");
      });
      registar({resposta:"Está no site Centro. "+(r.estado==="validado"?r.resposta+"\n":"")+"Encontrei no site:\n"+linhas.join("\n"),
       fontes:["Centro de Cultura Guinensi, índice do site"],confianca:"alto",estado:"Está no site Centro"});
     }else{
      registar({resposta:"Está no site Centro. "+r.resposta,fontes:r.fontes,confianca:r.confianca,estado:"Está no site Centro"});
     }
    });
  }else{
   pesquisarWeb(texto).then(function(ext){
    registar(ext||{resposta:"Não está no site Centro e não encontrei fonte externa fiável para responder sem inventar. Reformule a pergunta ou consulte as Fontes.",
     fontes:["Sem fonte fiável encontrada"],confianca:"baixo",estado:"Não está no site — sem fonte fiável"});
   });
  }
}
$("#form-pergunta").addEventListener("submit",function(ev){
  ev.preventDefault();perguntar($("#campo-pergunta").value);$("#campo-pergunta").value="";
});
$("#apagar-conversa").addEventListener("click",function(){conversa=[];guardar("conversa",conversa);desenharConversa()});
["O que significa «kume»","Como se diz «comer» em guinensi?"].forEach(function(s){
  var b=document.createElement("button");
  b.type="button";b.className="opcao";b.textContent=s;
  b.addEventListener("click",function(){perguntar(s)});
  $("#sugestoes").appendChild(b);
});
desenharConversa();
$("#estado-indice").textContent="Respostas do índice local. Última sincronização: "+D.ultimaSincronizacao+".";

/* Aprender: lições e quiz */
var vistas=ler("licoes-vistas",[]);
function desenharProgresso(){
  var n=vistas.length,total=D.licoes.length;
  $("#texto-progresso").textContent=n+" de "+total+" lições vistas. O progresso fica guardado neste aparelho.";
  $("#barra-progresso").style.width=(total?Math.round(n/total*100):0)+"%";
  $("#desc-progresso").textContent=n+" de "+total+" lições vistas";
}
function desenharLicoes(){
  $("#lista-licoes").innerHTML=D.licoes.map(function(l,i){
    var vista=vistas.indexOf(i)>-1;
    return '<article class="bloco"><p class="suave">'+esc(l.nivel)+'</p><h3>'+esc(l.titulo)+'</h3><p>'+esc(l.texto)+'</p>'+
      '<p><span class="etiqueta">por validar</span></p>'+
      '<button class="botao '+(vista?"secundario":"")+'" type="button" data-licao="'+i+'">'+(vista?"Vista ✓":"Marcar como vista")+"</button></article>";
  }).join("");
  $$("[data-licao]").forEach(function(b){
    b.addEventListener("click",function(){
      var i=Number(b.getAttribute("data-licao"));
      if(vistas.indexOf(i)===-1){vistas.push(i);guardar("licoes-vistas",vistas)}
      desenharLicoes();desenharProgresso();
    });
  });
}
desenharLicoes();desenharProgresso();

var quizFeito=ler("quiz",{});
function desenharQuiz(){
  $("#quiz").innerHTML=D.quiz.map(function(q,qi){
    var escolhida=quizFeito[qi];
    var opcoes=q.opcoes.map(function(o,oi){
      var classe="opcao";
      if(escolhida!=null){if(oi===q.certa)classe+=" certa";else if(oi===escolhida)classe+=" errada"}
      return '<button class="'+classe+'" type="button" data-quiz="'+qi+'" data-opcao="'+oi+'">'+esc(o)+"</button>";
    }).join("");
    var retorno=escolhida==null?"":'<p class="meta">'+(escolhida===q.certa?"Certo. ":"Não é essa. ")+"Fonte: "+esc(q.fonte)+"</p>";
    return '<article class="bloco"><p class="suave">'+esc(q.tema)+'</p><h3>'+esc(q.pergunta)+"</h3>"+opcoes+retorno+"</article>";
  }).join("");
  $$("[data-quiz]").forEach(function(b){
    b.addEventListener("click",function(){
      quizFeito[b.getAttribute("data-quiz")]=Number(b.getAttribute("data-opcao"));
      guardar("quiz",quizFeito);desenharQuiz();
    });
  });
}
desenharQuiz();

/* Modo Escolas */
var perfil=ler("perfil-escola","");
var textoPerfil={
  Professor:"O professor cria atividades e fichas a partir das fontes do Centro e acompanha o progresso da turma.",
  Aluno:"O aluno é gratuito: faz lições e quiz, responde às atividades e vê o seu progresso.",
  Escola:"A escola gere turmas e professores."
};
function desenharPerfil(){
  $$("#chips-perfis .chip").forEach(function(b){
    b.setAttribute("aria-pressed",b.getAttribute("data-perfil")===perfil?"true":"false");
  });
  $("#explicacao-perfil").innerHTML="<p>"+esc(textoPerfil[perfil]||"Escolhe um perfil para ver o que pode fazer nesta versão.")+"</p>";
  $("#desc-perfil").textContent=perfil?("Perfil: "+perfil):"Sem perfil escolhido";
}
$$("#chips-perfis .chip").forEach(function(b){
  b.addEventListener("click",function(){perfil=b.getAttribute("data-perfil");guardar("perfil-escola",perfil);desenharPerfil()});
});
desenharPerfil();

/* Fontes */
$("#lista-fontes").innerHTML=D.fontes.map(function(f){
  var titulo=f.url?'<a href="'+esc(f.url)+'" target="_blank" rel="noopener">'+esc(f.titulo)+"</a>":esc(f.titulo);
  return '<article class="bloco"><h3>'+titulo+'</h3><p class="suave">'+esc(f.tipo)+'</p><span class="etiqueta'+(f.estado==="validado"?" validado":"")+'">'+esc(f.estado)+"</span></article>";
}).join("");

/* Conta / offline / privacidade */
$("#desc-indice").textContent=D.dicionario.length+" registos e "+D.fontes.length+" fontes. Última sincronização: "+D.ultimaSincronizacao+".";
function estadoRede(){
  $("#estado-rede").textContent=navigator.onLine
    ?"Com internet: respostas locais desta versão, prontas a ligar às fontes do Centro."
    :"Sem internet: a responder do índice local guardado neste aparelho.";
}
window.addEventListener("online",estadoRede);
window.addEventListener("offline",estadoRede);
estadoRede();
$("#apagar-dados").addEventListener("click",function(){
  ["conversa","licoes-vistas","quiz","perfil-escola"].forEach(function(k){
    try{localStorage.removeItem("ia-gw:"+k)}catch(e){}
  });
  conversa=[];vistas=[];quizFeito={};perfil="";
  desenharConversa();desenharLicoes();desenharProgresso();desenharQuiz();desenharPerfil();
  alert("Dados deste aparelho apagados.");
});

/* Arranque por âncora e service worker offline */
var inicial=(location.hash||"").replace("#","");
if(["inicio","perguntar","dicionario","aprender","escolas","fontes","conta"].indexOf(inicial)>-1){ir(inicial)}
if("serviceWorker" in navigator&&location.protocol.indexOf("http")===0){
  navigator.serviceWorker.register("sw.js").catch(function(){});
}
// Barra de pesquisa da pagina inicial.
(function(){
 var form=document.getElementById("form-pesquisa-inicio");
 if(!form)return;
 form.addEventListener("submit",function(ev){
  ev.preventDefault();
  var texto=document.getElementById("campo-pesquisa-inicio").value.trim();
  if(!texto)return;
  ir("perguntar");perguntar(texto);
  document.getElementById("campo-pesquisa-inicio").value="";
 });
})();
// Pergunta vinda da barra de pesquisa/assistente permanente do site.
window.DjumbaiPerguntar=function(texto){ir("perguntar");perguntar(String(texto).slice(0,500));};
window.addEventListener("message",function(ev){
 if(ev.origin!==location.origin)return;
 if(ev.data&&ev.data.tipo==="ia-gw-pergunta"&&ev.data.texto){ir("perguntar");perguntar(String(ev.data.texto).slice(0,500));}
});

// Barra Mensagem: mais mostra sugestoes, microfone usa reconhecimento de voz se existir.
(function(){
 var campo=document.getElementById("campo-pergunta"),mic=document.getElementById("botao-microfone"),
     enviar=document.getElementById("botao-enviar"),estado=document.getElementById("estado-microfone");
 if(campo)campo.addEventListener("input",function(){
  var tem=campo.value.trim().length>0;mic.hidden=tem;enviar.hidden=!tem;});
 var mais=document.getElementById("botao-mais");
 if(mais)mais.addEventListener("click",function(){
  var s=document.getElementById("sugestoes");s.hidden=!s.hidden;});
 if(mic)mic.addEventListener("click",function(){
  var Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Rec){estado.textContent="Microfone não disponível neste navegador. Escreva a mensagem.";return;}
  var rec=new Rec();rec.lang="pt-PT";rec.interimResults=false;
  estado.textContent="A ouvir… fale agora.";
  rec.onresult=function(e){campo.value=e.results[0][0].transcript;
   campo.dispatchEvent(new Event("input"));estado.textContent="";};
  rec.onerror=function(){estado.textContent="Não foi possível ouvir. Escreva a mensagem.";};
  rec.start();
 });
})();
})();

// Instalacao PWA: Android Chrome usa beforeinstallprompt; iPhone Safari e manual.
(function(){
 var pedido=null,botao=document.getElementById("botao-instalar"),estado=document.getElementById("estado-instalar");
 if(!botao)return;
 window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();pedido=e;});
 botao.addEventListener("click",function(){
  if(pedido){pedido.prompt();pedido.userChoice.then(function(r){
   estado.textContent=r.outcome==="accepted"?"Instalação aceite. O Djumbai fica no ecrã principal.":"Instalação cancelada. Pode tentar outra vez quando quiser.";
   pedido=null;});return;}
  var ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  estado.textContent=ios?"No iPhone: abra no Safari, toque em Partilhar e depois em «Adicionar ao ecrã principal».":"Se já está instalada, abra-a pelo ecrã principal. Senão, use o menu do navegador: «Instalar aplicação» ou «Adicionar ao ecrã principal».";
 });
 window.addEventListener("appinstalled",function(){estado.textContent="Djumbai instalado neste aparelho.";});
})();

// Instalar simples (nome e e-mail) e criar conta opcional com codigo.
(function(){
 var estado=document.getElementById("estado-instalar");
 var botaoInstalar=document.getElementById("botao-instalar");
 if(botaoInstalar)botaoInstalar.addEventListener("click",function(){
  var nome=(document.getElementById("instalar-nome")||{}).value||"";
  var email=(document.getElementById("instalar-email")||{}).value||"";
  if(nome.trim()&&email.indexOf("@")>0){
   try{localStorage.setItem("ia-gw-registo-instalar",JSON.stringify({nome:nome.trim(),email:email.trim()}));}catch(e){}
  }
 },true);
 var criar=document.getElementById("botao-criar-conta"),estadoConta=document.getElementById("estado-conta");
 if(criar)criar.addEventListener("click",function(){
  var nome=document.getElementById("conta-nome").value.trim();
  var email=document.getElementById("conta-email").value.trim();
  var passe=document.getElementById("conta-palavra-passe").value;
  if(!nome||email.indexOf("@")<1||passe.length<6){
   estadoConta.textContent="Preencha nome, e-mail válido e palavra-passe com pelo menos seis caracteres.";return;}
  // Clerk ainda nao esta ligado nesta aplicacao nova: nao fingir conta criada nem enviar codigo.
  document.getElementById("passo-codigo").hidden=false;
  estadoConta.textContent="Dados prontos. O envio do código de confirmação por e-mail ainda está a ser ligado; a conta só fica concluída depois de confirmar o código. Pode continuar a utilizar sem conta.";
  document.getElementById("conta-palavra-passe").value="";
 });
 var confirmar=document.getElementById("botao-confirmar-codigo");
 if(confirmar)confirmar.addEventListener("click",function(){
  estadoConta.textContent="Confirmação ainda não ligada ao serviço de e-mail. Nenhum código foi aceite nem guardado; pode utilizar sem conta.";
  document.getElementById("conta-codigo").value="";
 });


})();
