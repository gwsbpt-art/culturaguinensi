# Cópia, restauro e migração da IA GW (v351)

Objetivo: Suleimane Baldé conseguir guardar, restaurar e mudar a IA de alojamento sem depender de Cabral nem de uma única empresa.

## 1. Fazer cópia completa (gratuito)
Guardar pelo menos três cópias, em dois sítios diferentes, uma fora do computador principal:
1. **Código/dados:** descarregar o ZIP da versão e/ou clonar/exportar o repositório GitHub do dono. Confirmar que contém `index.html`, `ia.html`, `_worker.js`, `functions/`, `worker/`, `assets/ia-index.json`, `assets/ia-nucleo.json`, `assets/ia-propriedade.json`, PDF e estes documentos.
2. **Definições da engrenagem:** entrar como dono, abrir a engrenagem, desbloquear com o código e usar **Exportar cópia completa**. Guardar o JSON fora do site.
3. **Contas:** registar, sem palavras-passe, quais contas/projetos/bindings existem (Cloudflare, Firebase, GitHub, domínio/DNS). Nunca guardar códigos/chaves no ZIP.
4. Repetir antes de cada publicação importante e, no mínimo, uma vez por mês.

## 2. Verificar a cópia
- Abrir o ZIP e confirmar que não está vazio nem truncado.
- Confirmar no JSON da cópia: `schema`, `dono: "Suleimane Baldé"`, data, definições e propostas de edição.
- Guardar o SHA-256 mostrado na engrenagem junto da cópia. Se o ficheiro mudar, o resumo muda.
- Testar o site/app a partir da cópia antes de apagar qualquer versão antiga.

## 3. Restaurar definições
1. Publicar primeiro o pacote de código no alojamento escolhido pelo dono.
2. Configurar nas contas do dono: binding Workers AI `AI`, KV `OWNER_KV`, variável/secret `FIREBASE_WEB_API_KEY`; recuperação por e-mail apenas se o dono configurar provedor e remetente.
3. Entrar com a conta Firebase do dono, criar um **código novo** da engrenagem (o antigo não é exportado) e desbloquear.
4. Na engrenagem, usar **Restaurar cópia** e escolher o JSON exportado. O servidor valida/limpa definições e propostas; permissões bloqueadas continuam só do dono.
5. Confirmar autonomia, motores, custo máximo €0/apenas gratuito, privacidade, aprendizagem e fases antes de guardar/publicar qualquer alteração.

## 4. Migrar de alojamento
1. Escolher novo alojamento e rever termos/custos/privacidade. Não aceitar plano pago sem decisão expressa do dono.
2. Enviar o mesmo pacote. Em Cloudflare Pages por upload direto, manter `_worker.js` e `_routes.json`; as rotas `/api/ask`, `/api/owner` e `/api/noticias` devem responder JSON, nunca HTML.
3. Recriar bindings/secrets no novo serviço. Não copiar valores secretos por chat, email ou repositório.
4. Se o novo alojamento não executar servidor, a IA local/offline continua; generativo, engrenagem no servidor e notícias automáticas exigem serviço equivalente autorizado.
5. Atualizar domínio/DNS e ligações apenas por decisão do dono. Manter o alojamento antigo até o novo passar nos testes.

## 5. Testes obrigatórios depois de restaurar/migrar
- Site e app abrem em telemóvel e computador; 12 menus; PDF descarrega.
- Perguntas: “O que faz a ARN?”, “Como nasceu o guinensi?”, “Balanta Mané é um povo separado?” e uma pergunta fora do âmbito. Respostas com evidência/fontes ou recusa sem inventar.
- Offline: depois de abrir online, desligar a rede e confirmar a reserva local.
- Notícias: fonte, data/hora e estado; sem prometer tempo real absoluto.
- Engrenagem invisível a visitante/outra conta; visível só ao dono autenticado + código.
- Vídeos pausam ao sair; lupa amarela na capa; chatbot sem bola branca e balão com bandeira.

## 6. Reverter
Se algo falhar, voltar ao ZIP/deployment anterior guardado, restaurar a cópia de definições correspondente e repetir os testes. Não apagar a última cópia boa.
