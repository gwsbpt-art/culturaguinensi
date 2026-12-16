# IA generativa híbrida — deploy gratuito (v334)

Autor/dono: **Suleimane Baldé**. Só publicar ou mudar alojamento com permissão dele.
Não ativar **Workers Paid**, não adicionar método de pagamento/cartão e não criar chaves API.

## Opção recomendada: Cloudflare Pages Functions
1. Publicar o pacote v334 no projeto Pages existente `culturaguinensi` (Production), mantendo `functions/api/ask.js`, `worker/ia-core.js`, `assets/ia-index.json` e `wrangler.toml`.
2. No painel Cloudflare Pages do projeto: **Settings → Functions → Bindings** (ou Workers AI bindings) adicionar binding **Workers AI** com nome exato **`AI`**, em Production e Preview se existir.
3. Variáveis (sem segredos): `AI_MODEL=@cf/google/gemma-4-26b-a4b-it` e `TECTO_NEURONS_DIA=8000`. Reserva no mesmo binding: `@cf/zai-org/glm-4.7-flash`. Nunca usar modelo fora da allowlist nem ativar plano pago.
4. Não ativar AI Gateway logging/cache. Não guardar perguntas. Aviso no site: não escrever dados pessoais.
5. Testar online: «Balanta Mané é um povo separado?», «O que faz a ARN?», «Quais são os órgãos de soberania?», «Qual é o preço do Bitcoin hoje?» (deve recusar), pergunta sem base (deve recusar). Confirmar citações [1]/[2] e links de evidência.
6. Se `/api/ask` falhar, quota acabar ou estiver offline, o frontend usa automaticamente a IA local. Isto é esperado e não deve gerar fatura no plano Free.

## Online/offline em qualquer parte do mundo
- Abrir o site uma vez online e instalar: Android/Chrome/Edge **Instalar aplicação**; iPhone/iPad Safari **Partilhar → Adicionar ao ecrã principal**; computador Chrome/Edge ícone de instalar na barra de endereço.
- A PWA guarda site, índice IA e ícones. Offline: menus, pesquisa e IA local funcionam com a última versão sincronizada; generativa exige internet.
- Ao voltar a internet, a app pede atualização do service worker e do índice e regista a data/hora da última sincronização no painel da IA.
- Notícias offline podem estar desatualizadas. A IA deve indicar última sincronização e nunca apresentar notícia guardada como atual sem fonte/data.

## Limites e proteção
- Pergunta máxima 500 caracteres; 5/min e 30/dia por visitante (aproximado, em memória); tecto próprio estimado de 8.000 Neurons/dia, abaixo dos 10.000 gratuitos.
- Sem excerto relevante, não chama o modelo. Resposta generativa sem citação é rejeitada e cai para excertos locais.
- Turnstile opcional: só ativar com sitekey no frontend e `TURNSTILE_SECRET` como **secret** do Pages/Worker; nunca escrever segredo no código ou `wrangler.toml`.
- GitHub Pages não executa `/api/ask`: lá funciona a IA local/offline; generativa fica no domínio Cloudflare. Para permitir chamada a partir de outro domínio seria preciso CORS/origens e decisão expressa do dono; não abrir por defeito.

## Atualizar conhecimento
Depois de alterar conteúdo aprovado: `python3 worker/gerar-indice.py index.html assets/ia-index.json`, rever amostras, testar perguntas-armadilha e só então publicar com permissão do dono.

## Engrenagem privada e autonomia do dono (v338)
- A engrenagem só é criada no ecrã depois de autenticação Firebase com o e-mail do dono; visitantes e outras contas não veem ícone nem painel.
- Criar namespace KV gratuito no Cloudflare e ligar ao Pages Production com nome exato `OWNER_KV`. Configurar `FIREBASE_WEB_API_KEY` como secret/variável do Pages. O código da engrenagem é criado pelo dono na primeira utilização; no KV fica apenas salt + hash PBKDF2. Nunca escrever o código no código-fonte, chat ou `wrangler.toml`.
- Exigir e-mail Firebase verificado antes de criar/usar o código. Tentativas de desbloqueio/recuperação são limitadas no servidor; sessão da engrenagem expira em 30 minutos e usa cookie HttpOnly/Secure/SameSite=Strict.
- Recuperação por e-mail: configurar `RESEND_API_KEY` como secret e `OWNER_EMAIL_FROM` como variável com remetente verificado. Sem provedor, a recuperação pode ser feita após reautenticação recente na conta Firebase verificada do dono. Ligação de recuperação expira em 30 minutos, uso único, token no fragmento do URL.
- Definições e registo de decisões ficam no KV. Publicar, alojamento/domínio, contas/termos e pagamentos continuam sempre só com autorização expressa de Suleimane Baldé.
- Acesso direto: `https://culturaguinensi.pages.dev/?ia=1#ia-centro`, QR em `assets/qr-ia-centro.png`, atalho PWA “IA GW”. WhatsApp/Telegram agora só partilham link; bot futuro exige conta oficial, servidor, privacidade e custos/limites revistos.

## v339 — aprender, evoluir e línguas
- Ciclo de aprendizagem seguro no menu IA: lacunas/perguntas sem resposta, fontes oficiais/académicas, avaliação com perguntas-armadilha, aprovação do dono; comunidade só gramática e vocabulário guinensi. Boatos e outras IA nunca são fonte.
- Resposta multilingue na língua do utilizador (prompt em `worker/ia-core.js`); guinensi só formas confirmadas; limites honestos para línguas com poucos recursos.
- Engrenagem do dono controla ritmo (manual/semanal/diário) e fontes do ciclo (`aprendizagem` em `functions/api/owner.js`, guardado em OWNER_KV). Sem Worker/cron ativo, o ciclo é preparação e propostas — nada é incorporado nem publicado automaticamente.

## v339 — editar através da IA (só dono)
- Na engrenagem (autenticação Firebase do dono + código), o dono pede qualquer edição: a IA classifica a área, mostra interpretação, pré-visualização e diferenças (antes/depois/mantém) e guarda a proposta no histórico (`owner:edits` no OWNER_KV, ações `edit-propose`/`edit-list`/`edit-decide`).
- Aprovar não publica: publicação é passo separado do dono. Rejeitar/reverter ficam registados; reverter significa restaurar a versão anterior antes de qualquer publicação.
- Permissões de ferramentas por área em `edicao` (site, conteúdo, design, PDF, traduções; ferramentas externas desligadas por omissão). Visitantes e outras contas não veem engrenagem nem área de edição.

## v340 — IA independente e híbrida
- **Núcleo próprio** em `assets/ia-nucleo.json` + `assets/ia-index.json`: dados, regras, fontes, avaliação e política de memória autorizada pertencem ao Centro/dono. Motores são adaptadores substituíveis em `worker/ia-core.js` (`ADAPTADORES`, `cadeiaDeMotores`); nenhum fornecedor, nem Cabral, é fonte da verdade.
- **Ordem padrão:** Cloudflare Workers AI (gratuito, tecto próprio) → adaptador genérico (desligado) → motor local de excertos. Falha, quota, lentidão ou resposta sem citação trocam automaticamente para o seguinte; offline usa o motor local da PWA.
- **Controlo do dono:** engrenagem privada guarda `hibrida` em `owner:settings` (modo, ordem, ligar/desligar motores, enviar excertos, apenas gratuito, custo máximo €/mês, privacidade). `/api/ask` lê essa configuração via `OWNER_KV`; sem KV valem padrões seguros. Configuração de fornecedores não sai no `public-settings`.
- **Adaptador genérico futuro:** só com autorização do dono na engrenagem **e** variáveis/secret no servidor: `IA_ADAPTADOR_URL` (https, base ou `/chat/completions`), `IA_ADAPTADOR_MODELO`, `IA_ADAPTADOR_CHAVE` (secret, se exigida) e `IA_ADAPTADOR_GRATUITO=1` quando o dono confirmar gratuidade/tecto 0. Nunca escrever chave no código, frontend ou `wrangler.toml`. Antes de ligar: rever termos, custos, retenção de dados e testar perguntas-armadilha.
- **Portabilidade:** exportar `ia-nucleo.json` + `ia-index.json` (público) ou núcleo+definições na engrenagem (sem código, chaves nem dados de visitantes); importar definições na engrenagem com validação/limpeza no servidor. Permissões bloqueadas continuam só do dono.
- **Limite honesto:** independente não é treinar modelo gigante próprio sem custos; é manter núcleo/dados/regras/memória e trocar o motor se um fornecedor mudar ou desaparecer.

## v341 — app própria IA GW
- App instalável separada do site em `ia.html`, manifesto próprio `assets/manifest-ia.webmanifest`, ícones `assets/icon-ia-*.png`, abertura/ecrã próprios, conversa com sugestões, `/api/ask` online e motor local offline sobre `assets/ia-index.json`.
- Link direto `https://culturaguinensi.pages.dev/ia.html`; QR `assets/qr-ia-app.png`. Instalar: Android/Chrome “Instalar aplicação”; iPhone/iPad Safari → Partilhar → Adicionar ao ecrã principal; computador pelo ícone de instalar.
- Voz: reconhecimento pt-PT quando o navegador/aparelho permite e leitura opcional da resposta; voz guinensi é futura e exige validação de falantes. Sem suporte, a app explica e mantém texto.
- Engrenagem na app só é criada/mostrada após autenticação Firebase do dono e desbloqueio com código via `/api/owner`; visitantes e outras contas não a veem. Definições completas continuam na engrenagem do Centro.
- Service worker guarda `ia.html`, manifesto/ícones/QR, núcleo e índice para offline. Lojas Google Play/App Store: futuro, com contas, revisão e taxas a confirmar na altura; não criar contas nem pagar agora.
- Layout da app: conversa moderna própria (sem copiar marca), ecrã inteiro, topo IA GW com estado, bolhas, sugestões, caixa fixa no fundo com enviar avião de papel, histórico só no aparelho, anexos/voz futuros, tema claro/escuro, telemóvel e computador.

## v345 — _worker.js para upload direto (correção /api/*)
- Problema: no **Direct Upload** (zip pelo painel), o Cloudflare Pages **não compila** a pasta `functions/`; `/api/noticias`, `/api/ask` e `/api/owner` devolviam o HTML do site.
- Correção: `_worker.js` na raiz (modo avançado), autónomo e sem imports, gerado por `node worker/gerar-worker.mjs` a partir de `worker/ia-core.js` + `functions/api/noticias.js` + `functions/api/owner.js`. Não editar `_worker.js` à mão.
- Rotas: `GET /api/noticias`, `POST /api/ask`, `POST /api/owner`; qualquer outra `/api/*` responde 404 JSON; o resto vai para `env.ASSETS` (estáticos). `_routes.json` limita a invocação do Worker a `/api/*` para não gastar pedidos nos ficheiros estáticos.
- Bindings Production a preservar (sem plano pago/cartão): Workers AI **`AI`**, KV **`OWNER_KV`**, variável/secret **`FIREBASE_WEB_API_KEY`**; `ASSETS` é fornecido pelo Pages. Recuperação por e-mail continua opcional (`RESEND_API_KEY` + `OWNER_EMAIL_FROM`), não configurada.
- A pasta `functions/` fica no pacote para Wrangler/Git, mas quem responde no upload direto é o `_worker.js`. Ao alterar fontes da API, regenerar e testar antes de publicar.
- Verificação após publicar (com permissão do dono): `/api/noticias` devolve JSON com `versao:"v345"`, fonte e data; `/api/ask` (POST, mesma origem) devolve JSON com evidência/fontes ou recusa fundamentada; `/api/owner` sem autenticação devolve erro JSON (nunca HTML); ícone do chatbot robô preservado.


## v346 — IA generativa confirmada (correção da reserva local)
- **Causa encontrada:** o Gemma 4 na Cloudflare devolve `choices[0].message.content` (chat.completion), mas o código só lia `response`; somavam-se raciocínio interno ligado com `max_tokens` curto, timeout de 12 s no site e rejeição total quando a citação não vinha exatamente como `[1]`. Resultado: respostas generativas válidas eram deitadas fora e entrava a reserva local.
- **Correção:** `extrairTextoModelo` aceita `response`, `choices[].message.content` e variantes documentadas (nunca expõe `reasoning`/`<think>`); Gemma/GLM são chamados com `chat_template_kwargs:{enable_thinking:false}`; prompt mais curto e conclusivo (conclusão primeiro, 2–4 frases); excertos mais curtos; prazo total do servidor ~34 s e 40 s no site/app.
- **Modelos gratuitos:** principal `@cf/google/gemma-4-26b-a4b-it`; em falha, resposta vazia ou timeout tenta `@cf/zai-org/glm-4.7-flash` no mesmo binding `AI`. Quota/tecto ou falta de acesso gratuito não repetem modelos: caem para reserva local com motivo.
- **Citações:** `[Fonte 1]`, `【1】`, `(1)` e `[1,2]` são normalizados para `[1]`; sem citação, pede uma reescrita curta com citações e, se ainda faltar, acrescenta a base citada. Só falha/quota/timeout/resposta vazia (ou modo local do dono) usam excertos locais.
- **Estado visível:** cada resposta traz `estadoMotor` (ex.: “IA generativa confirmada · Cloudflare Workers AI · gemma-4-26b-a4b-it” ou “Reserva local · quota/tecto gratuito atingido”), `modo`, `motor`, `modelo`, `tentativas` e `motivoFallback` quando aplicável. O cabeçalho já não promete generativa antes da resposta.
- **Verificação após publicar (com permissão do dono):** perguntar no site e em `ia.html` “O que faz a ARN?” e “Como nasceu o guinensi?”; confirmar texto conclusivo com `[1]`, fontes ligadas e estado “IA generativa confirmada”. Repetir uma pergunta-armadilha (Bitcoin) e confirmar recusa. Se aparecer reserva local, registar o `motivoFallback`/`tentativas` da resposta JSON de `POST /api/ask` (mesma origem) antes de mudar bindings; não ativar Workers Paid nem cartão.
- Notícias (`/api/noticias`, agora `versao:"v346"`), engrenagem do dono e ícone do chatbot robô preservados. Regenerar `_worker.js` com `node worker/gerar-worker.mjs` sempre que `worker/ia-core.js` mudar.

## v347 — sem robô na barra de pesquisa

- A barra da capa “Perguntar à IA GW” fica só com texto e a lupa normal azul e branca; o ícone do chatbot robô foi retirado apenas dessa barra.
- O robô mantém-se no botão flutuante, no menu IA, no painel do assistente e na app IA GW (`ia.html`).
- Cache v347 nos dois service workers; notícias `/api/noticias` com `versao:"v347"`; PDF completo v347. Publicar preservando `AI`, `OWNER_KV` e `FIREBASE_WEB_API_KEY`, sem plano pago.

## v348 — chatbot sem bola branca, balão com bandeira

- Botão flutuante do chatbot sem bola/círculo branco: fundo transparente, sem borda nem sombra de botão; só o robô, com sombra suave própria para leitura sobre fundos claros e escuros.
- O pequeno balão de mensagem do robô está pintado com a bandeira da Guiné-Bissau: faixa vermelha vertical à esquerda com estrela preta, amarelo em cima à direita e verde em baixo à direita. Ícones da app IA GW (regulares transparentes, maskable/apple sobre azul-escuro, favicons) regenerados do mesmo robô.
- Barra de pesquisa da capa continua sem robô (v347). Cache v348 nos dois service workers; notícias `/api/noticias` com `versao:"v348"`; PDF completo v348. Publicar preservando `AI`, `OWNER_KV` e `FIREBASE_WEB_API_KEY`, sem plano pago.

## v349 — lupa amarela na capa

- Lupa grossa amarela na barra “Perguntar à IA GW”, sem robô; chatbot sem bola branca e balão com bandeira preservados. Cache v349; notícias `versao:"v349"`; PDF completo v349. Publicar preservando `AI`, `OWNER_KV` e `FIREBASE_WEB_API_KEY`, sem plano pago.

## v350 — capa sem frase acima da pesquisa

- Retirada a frase visível imediatamente acima da barra “Perguntar à IA GW”; campo e lupa amarela preservados. Cache v350; notícias `versao:"v350"`; PDF completo v350. Publicar preservando `AI`, `OWNER_KV` e `FIREBASE_WEB_API_KEY`, sem plano pago.

## v351 — IA à total disposição do dono

- Dono: **Suleimane Baldé**. Código, núcleo, dados aprovados, regras, fontes, avaliação, definições e cópias sob controlo do dono, sem depender de Cabral.
- Documentos no pacote: `PROPRIEDADE-E-CONTROLO-IA.md`, `LICENCAS-TERCEIROS.md`, `COPIA-RESTAURO-MIGRACAO-IA.md`, `assets/ia-propriedade.json`.
- Engrenagem: estado das ligações sem valores secretos, ritmo de cópia, SHA-256 opcional, **Exportar cópia completa** (`backup-export`) e **Restaurar cópia** (`backup-restore`, confirmação + validação no servidor). Cópia inclui definições/decisões/propostas; guardar também ZIP/repositório do código.
- Nunca exportar código/hash da engrenagem, sessões, tokens, chaves, segredos ou dados de visitantes. Migração: mesmo pacote, recriar `AI`/`OWNER_KV`/`FIREBASE_WEB_API_KEY` nas contas do dono, criar código novo, restaurar e testar antes de desligar o antigo.
- Modelos/plataformas/obras de terceiros mantêm licenças/termos próprios; ícone do robô fornecido pelo dono deve ter licença original confirmada antes de uso comercial/marca/lojas.
- Cache v351; notícias `versao:"v351"`; PDF completo v351. Publicar só com permissão do dono, preservando bindings, sem plano pago.

## v352 — Layout super interativo da IA GW

- App `ia.html` em conversa de ecrã inteiro, histórico pesquisável, ações rápidas, fontes em cartões, estado do motor, copiar/ouvir/explicar melhor, voz/anexos preparados, tema e animações leves acessíveis.
- Chatbot com balão em formato de chat pintado com a bandeira da Guiné-Bissau, sem bola branca.
- Cache v352; notícias `versao:"v352"`; PDF completo v352. Não publicar sem permissão do dono; preservar bindings e plano gratuito.

## v355 — chatbot abre a app completa

- Tocar no chatbot flutuante, enviar a barra da capa ou usar o botão/perguntas do menu IA abre `ia.html` em ecrã inteiro; a janela pequena do assistente já não é apresentada.
- A pergunta e a conversa existente são transferidas no mesmo separador e a conversa atual da app fica guardada só no aparelho. O botão **← Centro** volta ao ponto de origem do site.
- Ligações antigas `?ia=1` e `?pergunta=...` no site redirecionam para a app completa. Lupa amarela e balão-bandeira preservados.
- Cache v355; notícias `versao:"v355"`; PDF completo v355. Não publicar sem permissão do dono; preservar `AI`, `OWNER_KV`, `FIREBASE_WEB_API_KEY` e plano gratuito.

## v356 — som nas cenas animadas

- Nas cenas interativas, tocar em **Ouvir** lê cada diálogo em voz **pt-PT** sincronizada com balão/legenda; sem toque não há som automático.
- Cada cena tem **🔊 Som/🔇 Sem som** (preferência guardada no aparelho), **Pausar/Continuar**, anterior/seguinte/repetir e paragem ao mudar de separador/app.
- No iPhone/iPad, a voz é desbloqueada pelo próprio toque em Ouvir; se o aparelho não tiver voz pt-PT instalada, usa a melhor voz portuguesa disponível sem pt-BR quando possível.
- Cache v356; notícias `versao:"v356"`; PDF completo v356. Não publicar sem permissão do dono; preservar `AI`, `OWNER_KV`, `FIREBASE_WEB_API_KEY` e plano gratuito.

## v357 — IA moderna e acesso aprovado

- App IA GW com layout moderno/sofisticado. Visitante sem conversa: criar conta Firebase, confirmar e-mail, pedir acesso; dono aprova/rejeita/revoga na engrenagem e gera código de uso único válido 7 dias (servidor guarda só salt+hash). Utente confirma código para entrar. `/api/ask` exige conta aprovada/dono.
- Cache v357; notícias `versao:"v357"`; PDF completo v357. Não publicar sem permissão do dono; preservar `AI`, `OWNER_KV`, `FIREBASE_WEB_API_KEY` e plano gratuito.

## v358 — conta e código de confirmação

- Diagnóstico do erro da captura: a app escondia o erro real do Firebase e mostrava logo o campo do código do dono. Agora cada erro tem mensagem específica (e-mail já registado, e-mail inválido, palavra-passe fraca, método desativado, domínio não autorizado, rede, muitas tentativas).
- Fluxo claro em 4 passos: criar conta → abrir a **ligação** de confirmação enviada pelo Firebase para o e-mail (não é código numérico; verificar spam/promoções) → pedir acesso → introduzir o **código do dono**, que só aparece depois de Suleimane Baldé aprovar na engrenagem.
- Botões novos: **Reenviar confirmação do e-mail** (intervalo mínimo de 1 minuto), **Já confirmei o e-mail** e **Esqueci a palavra-passe**.
- Configuração Firebase a confirmar pelo dono: Authentication → Sign-in method → **Email/Password ativado**; Authentication → Settings → Authorized domains deve incluir `culturaguinensi.pages.dev`, `gwsbpt-art.github.io` e `centro-de-cultura-guinensi.firebaseapp.com`. Sem isto, criar conta/confirmar e-mail pode falhar com `auth/operation-not-allowed` ou `auth/unauthorized-domain`.
- Cache v358; notícias `versao:"v358"`; PDF completo v358. Não publicar sem permissão do dono; preservar `AI`, `OWNER_KV`, `FIREBASE_WEB_API_KEY` e plano gratuito.

## v359 — contas IA Clerk com código por e-mail

- Contas novas da app IA GW usam **Clerk**: nome/e-mail → código de **6 dígitos** enviado para o e-mail → pedir acesso → aprovação/código do dono na engrenagem. Sem palavra-passe na IA.
- Servidor valida JWT Clerk por JWKS (RS256, emissor, exp/nbf, sessão e `azp`) e confirma e-mail/nome na Backend API com `CLERK_SECRET_KEY`. Pedidos ficam `clerk:<user_id>` no `OWNER_KV`.
- Configurar no Cloudflare Production: `CLERK_PUBLISHABLE_KEY` (variável pública), `CLERK_SECRET_KEY` (**secret**), opcionais `CLERK_FRONTEND_API` e `CLERK_AUTHORIZED_PARTIES`. Preservar `AI`, `OWNER_KV` e `FIREBASE_WEB_API_KEY` como reserva das contas antigas.
- Criar app gratuita e ativar Email + Email verification code seguindo `CLERK-CONTAS-IA.md`. Nunca escrever valores reais no pacote/chat/repositório.
- Cache v359; notícias `versao:"v359"`; PDF completo v359. Não publicar sem permissão do dono; sem plano pago.


## v362 — Clerk Core 3, contraste e som

- ClerkJS 6/Core 3: `signUp.verifications.sendEmailCode/verifyEmailCode`, `signIn.emailCode.sendCode/verifyCode` e `finalize()`; erros `{ error }` traduzidos em mensagens claras.
- Contraste forçado da resposta da IA e do menu focado (fundo amarelo, texto azul-escuro, contorno visível).
- Frases guinensi com botão altifalante “Ouvir frase” (TTS pt-PT lento, parar ao tocar outra vez); cenas animadas mantêm Ouvir/Som visíveis.
- Não publicar sem autorização do dono; confirmar código Clerk real após publicação autorizada.
