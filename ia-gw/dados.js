// Djumbai (IA GW) — dados locais de exemplo.
// Estrutura pronta para receber o conteúdo real do Centro de Cultura Guinensi.
// Regra: só exemplos validados ou marcados «por validar». Nunca inventar guinensi.
window.IA_GW_DADOS = {
  versao: "0.1.0-codigo-proprio",
  ultimaSincronizacao: "21 de dezembro de 2026",
  fontes: [
    { titulo: "Centro de Cultura Guinensi", tipo: "site do Centro", estado: "validado", url: "https://culturaguinensi.pages.dev/" },
    { titulo: "Kunfentu na bankulé — Kantigas di speransa, Huco Monteiro", tipo: "livro, ortografia de referência", estado: "referência" },
    { titulo: "Validação coletiva da gramática e do vocabulário do guinensi", tipo: "comunidade", estado: "em validação" }
  ],
  dicionario: [
    { guinensi: "Ikuma!", portugues: "Olá! (saudação)", ingles: "Hello!", estado: "validado" },
    { guinensi: "kume", portugues: "comer", ingles: "to eat", estado: "validado" },
    { guinensi: "mindjor", portugues: "melhor", ingles: "", estado: "por validar" },
    { guinensi: "pabia", portugues: "porque / porquê", ingles: "", estado: "por validar" },
    { guinensi: "ami ku el", portugues: "eu e ele", ingles: "", estado: "por validar" },
    { guinensi: "Bon dia", portugues: "bom dia (formal)", ingles: "", estado: "por validar" },
    { guinensi: "bo tardi", portugues: "boa tarde (usual)", ingles: "", estado: "por validar" },
    { guinensi: "bo noti", portugues: "boa noite (usual)", ingles: "", estado: "por validar" }
  ],
  pronomes: [
    { forma: "ami", significado: "eu" },
    { forma: "el", significado: "ele / ela" },
    { forma: "anos", significado: "nós" },
    { forma: "abos", significado: "vocês (pronome forte)" }
  ],
  marcadores: [
    { forma: "ta", funcao: "presente / habitual, antes do verbo", exemplo: "ami ta kume", estado: "por validar" },
    { forma: "na", funcao: "progressivo, antes do verbo", exemplo: "N na bai skola", estado: "por validar" },
    { forma: "ba", funcao: "passado, depois do verbo", exemplo: "", estado: "por validar" },
    { forma: "dja", funcao: "já, depois do verbo", exemplo: "", estado: "por validar" },
    { forma: "ka", funcao: "negação, antes do verbo (nka junto)", exemplo: "", estado: "por validar" },
    { forma: "pa", funcao: "finalidade, antes do verbo", exemplo: "", estado: "por validar" }
  ],
  licoes: [
    { nivel: "Começar", titulo: "Saudações", texto: "Ikuma! é a saudação do Centro. Formal: Bon dia, Bon tardi, Bon noiti. Usual: Bon dia, bo tardi, bo noti.", estado: "por validar" },
    { nivel: "Dia a dia", titulo: "ta e na", texto: "O verbo não muda; mudam o pronome e os marcadores. ta marca presente/habitual e na marca progressivo, antes do verbo.", estado: "por validar" },
    { nivel: "Conversar", titulo: "abos e bo", texto: "abos é o pronome forte «vocês». bo é marcador na frase, sem significado sozinho: bo bin, bo kume, bo bisti. Não se diz «abos bo bin».", estado: "por validar" },
    { nivel: "Explicar", titulo: "dja depois do verbo", texto: "dja e ba vêm depois do verbo; ta, na e ka vêm antes do verbo.", estado: "por validar" },
    { nivel: "Confiança", titulo: "Validar em comunidade", texto: "A gramática e o vocabulário do guinensi são apresentados para validação coletiva. O futuro ainda está em validação.", estado: "por validar" }
  ],
  quiz: [
    { tema: "Língua", pergunta: "Como se diz «comer» em guinensi?", opcoes: ["kume", "mindjor", "pabia"], certa: 0, fonte: "Dicionário do Centro, exemplo validado" },
    { tema: "Língua", pergunta: "Qual é a saudação do Centro de Cultura Guinensi?", opcoes: ["Ikuma!", "Bon tardi", "bo noti"], certa: 0, fonte: "Centro de Cultura Guinensi, capa do site" },
    { tema: "Gramática", pergunta: "Onde fica o marcador «dja»?", opcoes: ["Antes do verbo", "Depois do verbo", "No fim da pergunta"], certa: 1, fonte: "Regras validadas pelo Centro, por validar em comunidade" }
  ],
  respostasChat: [
    { chaves: ["kume", "comer", "eat"], resposta: "«kume» significa «comer» em português e «to eat» em inglês.", fontes: ["Dicionário do Centro"], confianca: "alto", estado: "validado" },
    { chaves: ["ikuma", "olá", "ola", "saudação", "saudacao"], resposta: "«Ikuma!» é a saudação do Centro de Cultura Guinensi.", fontes: ["Centro de Cultura Guinensi"], confianca: "alto", estado: "validado" },
    { chaves: ["mindjor"], resposta: "Escreve-se «mindjor», não «midjor». O significado registado é «melhor», ainda por validar em comunidade.", fontes: ["Correções do Centro", "Validação coletiva"], confianca: "médio", estado: "por validar" },
    { chaves: ["pabia", "porque", "porquê"], resposta: "Escreve-se «pabia» para «porque/porquê». Não se usa a forma cabo-verdiana correspondente.", fontes: ["Correções do Centro"], confianca: "médio", estado: "por validar" },
    { chaves: ["huco", "ortografia", "escrever"], resposta: "A ortografia de referência do guinensi é a dos escritores guineenses, especialmente Huco Monteiro, autor de «Kunfentu na bankulé».", fontes: ["Huco Monteiro, Kunfentu na bankulé"], confianca: "alto", estado: "referência" },
    { chaves: ["futuro", "conjugador", "verbo", "marcador"], resposta: "O verbo não muda; mudam o pronome e os marcadores ta, na, ba, dja, ka e pa. A formação do futuro ainda está em validação, por isso não a apresento como regra fechada.", fontes: ["Gramática do Centro, em validação coletiva"], confianca: "médio", estado: "por validar" }
  ]
};
