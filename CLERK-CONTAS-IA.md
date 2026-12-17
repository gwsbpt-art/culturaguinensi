# Conta da app IA GW — só criar conta + código por e-mail (v365)

Dono: **Suleimane Baldé**. Três coisas separadas:

1. **Site — IA livre, sem conta** (menu IA, barra da capa e chatbot).
2. **App IA GW (`ia.html`) — só criar conta + código por e-mail.**
   Escreve o e-mail, recebe o código de 6 dígitos nesse e-mail, confirma e a
   conversa abre logo. **Sem aprovação do dono e sem código do dono.**
3. **Instalar o site — conta separada só com e-mail + palavra-passe, sem
   código** (conta do site/Firebase). Não é a conta da app.

A **engrenagem do dono continua separada e segura**: só aparece ao e-mail do
dono e pede o **código próprio da engrenagem** (salt + hash PBKDF2 no
`OWNER_KV`, sessão HttpOnly de 30 minutos, tentativas limitadas). Esse código
não aprova utentes nem confirma contas.

## Configuração Clerk (app)

Clerk Core 3 (`@clerk/clerk-js@6`): `signUp.create({emailAddress})` →
`signUp.verifications.sendEmailCode()` → `verifyEmailCode({code})` →
`finalize()`; conta existente: `signIn.emailCode.sendCode({emailAddress})` →
`verifyCode({code})` → `finalize()`.

No Clerk Dashboard da app «Centro de Cultura Guinensi IA GW», confirmar:
**Email address** ativo e **Email verification code** ativo. Plano gratuito
(Hobby), sem cartão e sem extras pagos; confirmar sempre os limites atuais
na página de preços da Clerk.

## Cloudflare Pages (Production)

| Nome | Tipo |
|---|---|
| `CLERK_PUBLISHABLE_KEY` | variável |
| `CLERK_SECRET_KEY` | **secret** |
| `CLERK_FRONTEND_API`, `CLERK_AUTHORIZED_PARTIES` | opcionais |
| `AI`, `OWNER_KV`, `FIREBASE_WEB_API_KEY` | preservar os existentes |

Nenhum valor real de chave fica no código, no ZIP ou no PDF.

## Como o servidor decide

- `POST /api/ask` origem `site`: responde sem conta.
- `POST /api/ask` origem `app` (ou Referer `ia`/`ia.html`): exige token de
  conta válida (Clerk JWKS/RS256/iss/exp/nbf/azp + Backend API, ou reserva
  Firebase). Conta válida entra logo — **sem aprovação no KV**.
- `POST /api/owner` `access-status` (compatibilidade): conta válida devolve
  `estado:"aprovado", semCodigo:true`. Já não há `access-list`,
  `access-approve`, `access-reject` nem `access-revoke`.
- Engrenagem: só dono, e-mail do dono verificado + código próprio + sessão.

## Testar depois de publicar (não publicado nesta versão)

1. Site: IA conversa sem pedir conta.
2. App: criar conta com e-mail de teste, receber e confirmar o código de 6
   dígitos — conversa abre logo, sem pedir nada ao dono.
3. Instalar site: criar/entrar só com e-mail + palavra-passe, sem código.
4. Dono: engrenagem visível só para ele e desbloqueio com o código próprio.
5. Confirmar no telemóvel real antes de dizer que está pronto.
