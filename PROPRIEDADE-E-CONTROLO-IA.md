# IA GW — propriedade e controlo total do dono (v351)

**Dono/autor:** Suleimane Baldé — Centro de Cultura Guinensi.
**Regra:** a IA fica à total disposição do dono. Publicar, mudar alojamento ou domínio, ligar contas/conectores, aceitar termos e pagar são sempre decisões expressas de Suleimane Baldé.

## O que é do dono/Centro
- O nome e a identidade do projeto **IA GW — Centro de Cultura Guinensi**, dentro dos direitos que o dono detém sobre a sua criação.
- O código-fonte do pacote (site, app `ia.html`, `_worker.js`, `functions/`, `worker/`, service workers), salvo componentes e conteúdos de terceiros identificados em `LICENCAS-TERCEIROS.md`.
- O núcleo próprio: dados e conteúdo aprovados do Centro, `assets/ia-index.json`, `assets/ia-nucleo.json`, `assets/ia-capacidades.json`, `assets/ia-propriedade.json`, regras, fontes, avaliação/perguntas-armadilha, registo de correções e memória apenas autorizada.
- As definições, decisões e propostas de edição guardadas na engrenagem (`owner:settings`, `owner:edits`), exportáveis pelo dono.
- As cópias/exportações feitas pelo dono e os repositórios/pacotes guardados nas contas dele.

## O que não passa a ser do dono
- Modelos generativos de terceiros (por exemplo, modelos servidos pela Cloudflare), plataformas, redes, lojas, fontes externas e obras de terceiros continuam dos respetivos titulares e sujeitos às suas licenças/termos.
- Contas de visitantes, palavras-passe, códigos, chaves e segredos nunca são exportados. O código da engrenagem existe apenas como salt + hash no servidor; numa migração cria-se um código novo.
- “Total disposição” não significa autonomia sem limites: serviços gratuitos têm tectos, termos e disponibilidade variáveis. O desenho híbrido permite trocar de motor/alojamento sem perder o núcleo.

## Sem depender de Cabral
- A IA local funciona do pacote e do índice guardados, online ou offline depois da primeira sincronização.
- O código, os dados, as regras e as instruções de cópia/restauro/migração vão no pacote. Qualquer pessoa autorizada pelo dono pode manter o sistema a partir destes ficheiros e das contas do dono.
- Cabral, outra IA ou um fornecedor nunca são fonte factual nem condição para o núcleo local funcionar.

## Contas que devem ficar só do dono
Manter em nome e sob controlo de Suleimane Baldé, com palavra-passe forte, verificação em dois passos e recuperação atualizada:
1. Google/Firebase do Centro (conta do dono e projeto Firebase).
2. Cloudflare (Pages, Workers AI, KV `OWNER_KV`, domínio/DNS se existir).
3. GitHub (repositório e GitHub Pages).
4. Netlify, enquanto existir, e qualquer futuro domínio, loja ou conector.
Não partilhar códigos de verificação. Rever acessos e revogar sessões/aplicações que já não sejam necessárias.

## Controlo na engrenagem
A engrenagem só aparece ao dono autenticado e exige o código privado. Nela o dono controla autonomia, fontes, notícias, análise, alertas, aprendizagem, edição, motores/fornecedores, custos, privacidade, fases/capacidades, exportação e restauro. Visitantes e outras contas não veem a engrenagem.


Atualização v356: som pt-PT nas cenas animadas com controlo do visitante, mantendo propriedade, engrenagem só do dono e exportação/restauro.
