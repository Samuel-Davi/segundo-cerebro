# Segundo Cérebro, fase 5, entrega 2: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** um bot do Telegram que mostra o que é urgente, marca passos como feitos e manda um resumo de manhã, com o computador
desligado.

**Architecture:** o bot vive na API. O Telegram chama `POST /telegram/webhook`; o agendamento da Vercel chama
`GET /telegram/daily`, que lê a data do último envio de cada repositório no GitHub e manda o resumo. Os textos são funções puras,
a urgência vem de `packages/shared` e os passos mudam pelo `StepsService` que já existe.

**Tech Stack:** a do repo (zod, NestJS 11, Prisma 6, Postgres 5433, Next.js 16, Vitest, Jest + supertest). `fetch` do Node para
Telegram e GitHub. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-24-fase-5-bot-do-telegram-design.md`

## Global Constraints

- O `CLAUDE.md` do repo vale inteiro. Tudo na branch `feat/telegram-bot`, saída de `dev`; um commit por tarefa; sem merge, push,
  publicação ou escrita no banco online sem o OK do Samuel.
- Repositório público: exemplos com projetos inventados; nenhum token, chat ou e-mail real em código, teste, log ou commit.
- Nenhum teste chama o Telegram, o GitHub ou um LLM. Os clientes reais só são testados com um `fetch` falso.
- Token, segredos e o endereço `https://api.telegram.org/bot<token>` nunca aparecem em log ou em mensagem de erro.
- Todo o trabalho termina **antes** de responder à requisição: na Vercel, a função pode congelar logo depois da resposta.
- Mensagens em pt-BR, texto puro (sem `parse_mode`), sem emoji. Texto copiado da spec é literal.
- Hora atual sempre por `Clock`; "hoje" sempre por `localToday` no fuso da pessoa.
- Rotas novas usam `@Public()` e um guard próprio: 404 com o bot desligado, 401 com segredo ausente ou errado.

## Review Focus

- **Botão antigo ou entrega repetida:** passo já feito, reaberto ou apagado não muda nada, nem `progressAt`, e o bot explica
  (tarefa 3).
- **`.env` local com token de verdade:** os testes não podem usá-lo; `test-env.ts` esvazia as variáveis (tarefa 3).
- **Link que não é um repositório** (perfil, outro site, repositório privado, renomeado ou apagado): a data anterior fica, e os
  outros projetos são lidos (tarefa 2).
- **Link trocado enquanto o GitHub é lido:** a data do repositório antigo não pode ser gravada no novo (tarefa 2).
- **Nomes e passos com `_`, `*`, `<` ou no tamanho máximo:** chegam como foram escritos, em até 4096 caracteres (tarefa 3).

---

### Task 1: último envio conta como novidade

**Files:**
- Modify: `packages/shared/src/schemas/project.ts`, `packages/shared/src/attention.ts`, `apps/api/prisma/schema.prisma`,
  `apps/api/src/projects/projects.mapper.ts`, `apps/api/src/projects/projects.repository.ts`,
  `apps/web/src/features/projects/project-page.tsx`, `apps/web/src/test/fixtures.ts`
- Create: `apps/api/prisma/migrations/<data>_telegram_bot/migration.sql` (por `prisma migrate dev --name telegram_bot`)
- Test: `packages/shared/src/attention.test.ts`, `apps/api/test/projects.e2e-spec.ts`, `apps/api/test/portfolio.e2e-spec.ts`,
  `apps/web/src/features/projects/projects.test.tsx`

**Interfaces:**
- Produces: `Project.pushedAt: string | null` (instante ISO); colunas `Project.pushedAt DateTime? @db.Timestamptz(3)` e
  `User.summarySentOn DateTime? @db.Date`; `projectAttention` e `sortByAttention` passam a exigir `pushedAt` na entrada.

- [ ] **Step 1: testes de `attention` que falham.** `at()` ganha `pushedAt: null`. Novo caso:

```ts
it('counts the last push as news, whichever is later', () => {
  const old = '2026-12-01T12:00:00Z';
  expect(of({ progressAt: old, pushedAt: '2026-12-20T12:00:00Z' }).reason).toBe('NONE');
  expect(of({ progressAt: old, pushedAt: '2026-12-12T12:00:00Z' })).toEqual({ reason: 'STALE', days: 11 });
  expect(of({ progressAt: '2026-12-12T12:00:00Z', pushedAt: old })).toEqual({ reason: 'STALE', days: 11 });
  expect(of({ progressAt: '2026-12-20T12:00:00Z', pushedAt: null }).reason).toBe('NONE');
});
```

- [ ] **Step 2:** `pnpm --filter @segundo-cerebro/shared test` falha no caso novo.
- [ ] **Step 3: schema e regra.** `pushedAt: isoDateTimeSchema.nullable()` em `projectSchema`, com o comentário "Last push to the
  project's GitHub repository; written by the server". A regra `STALE` usa a data mais recente entre as duas. Testes passam;
  depois, `pnpm --filter @segundo-cerebro/shared build`.
- [ ] **Step 4: e2e que falham.** Em `projects.e2e-spec.ts`: projeto novo traz `pushedAt: null`; com `pushedAt` gravado pelo
  Prisma, `PATCH` de `url` para outro valor devolve `pushedAt: null`, e `PATCH` de nome ou da mesma `url` o mantém; `pushedAt`
  enviado no corpo do `PATCH` é ignorado ou recusado, nunca gravado. Em `portfolio.e2e-spec.ts`: grave `pushedAt` no projeto e
  acrescente `'pushedAt'` à lista `hidden`.
- [ ] **Step 5: migration e API.** `pnpm db:backup` antes. A migration só tem dois `ADD COLUMN` anuláveis. O mapper devolve
  `pushedAt`; `ProjectsRepository.update` grava `pushedAt: null` quando `differs(input.url, current.url)`.
- [ ] **Step 6: tela.** Teste em `projects.test.tsx`: com `pushedAt: '2026-12-21T15:00:00.000Z'`, a página do projeto mostra
  "Último envio ao GitHub: 21/12/2026"; com nulo, não mostra o texto. A linha fica logo abaixo do link, em `text-footnote
  text-label-secondary`, com a data no fuso de `useAttentionZone` (`shortDate(localToday(timeZone, new Date(pushedAt)))`).
- [ ] **Step 7:** `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm test:e2e` passam.
- [ ] **Step 8:** commit `feat: count the last GitHub push as project news`.

### Task 2: ler o GitHub

**Files:**
- Create: `apps/api/src/github/{repository-of,github-client,pushes.service,github.module}.ts`,
  `apps/api/src/testing/fake-github-client.ts`
- Modify: `apps/api/src/config/env.ts`, `apps/api/src/app.module.ts`, `apps/api/test/test-env.ts`
- Test: `apps/api/src/github/{repository-of,github-client}.spec.ts`, `apps/api/test/pushes.e2e-spec.ts`

**Interfaces:**
- Consumes: `Project.pushedAt` (tarefa 1).
- Produces:

```ts
interface Repository { owner: string; repo: string }
function repositoryOf(url: string | null): Repository | null;
abstract class GithubClient { abstract pushedAt(repository: Repository): Promise<Date> } // lança se não conseguir
class HttpGithubClient extends GithubClient { constructor(config: AppConfig, doFetch?: typeof fetch) }
class PushesService { refresh(userId: string): Promise<string[]> } // nomes dos projetos que falharam, na ordem da lista
class FakeGithubClient extends GithubClient { readonly calls: Repository[]; readonly replies: Map<string, Date | Error> } // chave 'dono/repo'
```

- [ ] **Step 1: testes de `repositoryOf` que falham.** Aceita `https://github.com/ana/horta`, `http://www.github.com/ana/horta/`,
  `https://github.com/ana/horta.git` e `https://github.com/ana/horta/tree/dev?x=1#y`, todos com `{ owner: 'ana', repo: 'horta' }`.
  Devolve nulo para `null`, `https://github.com/ana`, `https://gitlab.com/ana/horta`, `https://github.com.exemplo.com/ana/horta`,
  `https://github.com/ana/..` e `https://github.com/an%2Fa/horta`.
- [ ] **Step 2: implementar.** Dono `[A-Za-z0-9-]{1,39}`; repositório `[A-Za-z0-9._-]{1,100}`, menos `.` e `..`.
- [ ] **Step 3: testes do cliente que falham,** com `doFetch` falso: chama exatamente `https://api.github.com/repos/ana/horta`;
  manda `Authorization: Bearer` só com `GITHUB_TOKEN`; devolve a data de `pushed_at`; lança em 403, 404, `pushed_at` nulo e JSON
  inválido; a mensagem do erro não contém o token.
- [ ] **Step 4: implementar.** `GITHUB_TOKEN: optionalSecret` no env; `AbortSignal.timeout(8000)`; cabeçalhos
  `Accept: application/vnd.github+json` e `User-Agent: segundo-cerebro`. Validar a resposta com zod.
- [ ] **Step 5: e2e de `PushesService` que falha,** com `FakeGithubClient` no lugar de `GithubClient`:
  - só projetos **ativos** com repositório são lidos, e só os da pessoa;
  - uma falha devolve `['App de treinos']`, mantém a data anterior dele e grava as dos outros;
  - `progressAt` não muda;
  - se a `url` muda durante a leitura (a resposta falsa altera o banco), nada é gravado naquele projeto.
- [ ] **Step 6: implementar.** Leituras em paralelo; gravar com `updateMany({ where: { id, userId, url: urlLida } })`. Falha vai
  para o log com nome do repositório e motivo. `test-env.ts` define `GITHUB_TOKEN = ''`.
- [ ] **Step 7:** `pnpm lint`, `pnpm typecheck`, testes e e2e da API passam.
- [ ] **Step 8:** commit `feat: read the last push of each active project from GitHub`.

### Task 3: conversar com o bot

**Files:**
- Create: `apps/api/src/telegram/{telegram-config,telegram-client,update.schema,messages,bot.service,telegram.guard,telegram.controller,telegram.module}.ts`,
  `apps/api/src/common/safe-equal.ts`, `apps/api/src/testing/fake-telegram-client.ts`
- Modify: `apps/api/src/config/env.ts`, `apps/api/src/common/proxy-only.ts`, `apps/api/src/app.module.ts` (módulo e `redact`),
  `apps/api/src/projects/{projects.module,steps.repository,steps.service}.ts`, `apps/api/test/test-env.ts`
- Test: `apps/api/src/telegram/{telegram-config,telegram-client,messages}.spec.ts`, `apps/api/src/common/proxy-only.spec.ts`,
  `apps/api/test/telegram.e2e-spec.ts`

**Interfaces:**
- Consumes: `ProjectsService.list/get`, `StepsService.update`, `sortByAttention`, `projectAttention`, `attentionText`.
- Produces:

```ts
interface TelegramConfig { token: string; chatId: string; userEmail: string; webhookSecret: string; cronSecret: string; appUrl?: string }
const TELEGRAM_CONFIG: symbol; // provider: TelegramConfig | null
type Button = { text: string; data: string } | { text: string; url: string };
interface BotMessage { text: string; buttons: Button[] } // um botão por linha
abstract class TelegramClient {
  abstract send(message: BotMessage): Promise<void>;
  abstract answerButton(id: string): Promise<void>;
}
class FakeTelegramClient extends TelegramClient { readonly sent: BotMessage[]; readonly answered: string[]; failing: boolean }
function safeEqual(given: string, expected: string): boolean; // sha256 + timingSafeEqual, extraído de proxy-only
class BotService { handle(update: TelegramUpdate): Promise<void>; owner(): Promise<{ id: string; timezone: string }> }
// messages.ts, tudo puro; `projects` chega na ordem de ProjectsService.list
function todayMessage(projects: Project[], o: { timeZone: string; now: Date; appUrl?: string; greeting?: boolean; unread?: string[] }): BotMessage | null; // nulo sem nenhum motivo
function nextStepsMessage(projects: Project[], o: { timeZone: string; now: Date }): BotMessage;
function projectMessage(project: ProjectDetail, o: { timeZone: string; now: Date }): BotMessage;
function pickDoneMessage(projects: Project[], o: { timeZone: string; now: Date }): BotMessage;
function findByName(projects: Project[], name: string): Project[]; // ativos e pausados
// StepsRepository e StepsService
find(userId: string, stepId: string): Promise<{ projectId: string; text: string; doneOn: Date | null } | null>;
```

- [ ] **Step 1: testes de configuração que falham.** Env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_USER_EMAIL`,
  `TELEGRAM_WEBHOOK_SECRET`, `CRON_SECRET` e `APP_URL`, todos `optionalSecret`. Sem nenhum dos cinco primeiros, a configuração é
  nula e nada vai ao log. Com só parte deles, é nula, **a API sobe** e o log de aviso traz os nomes que faltam, sem valores.
  `APP_URL` inválida é tratada como ausente. `TELEGRAM_USER_EMAIL` passa por `emailSchema`, como no login; inválido conta como
  faltando.
- [ ] **Step 2: implementar** `telegram-config.ts`. `test-env.ts` esvazia as seis variáveis; o e2e do bot troca `TELEGRAM_CONFIG`.
- [ ] **Step 3: testes de `messages` que falham.** Fixe estes textos:

```
3 projetos pedem atenção:

1. Site da padaria · Vence em 2 dias
   Próximo: testar o formulário no celular
2. App de receitas · Importante
   Próximo: revisar a busca
3. App de treinos · Sem novidade há 16 dias
   Sem próximo passo
```

  - Botões, nessa ordem: `Feito: Site da padaria` (`feito:<id do passo>`), `Feito: App de receitas` e `Abrir projetos`
    (`<APP_URL>/projetos`), este só com `appUrl`.
  - `greeting` põe "Bom dia! " na frente. Um só: "1 projeto pede atenção:". Com 5 motivos: "5 projetos pedem atenção:", 3 na
    lista e, depois de uma linha em branco, "E mais 2 no app."
  - `unread: ['App de treinos']` termina com "Não consegui ler o GitHub de: App de treinos." Acima de 5 nomes: "… e mais N."
  - `nextStepsMessage`: `1. Site da padaria: testar o formulário no celular`, ou `2. App de treinos: sem próximo passo`; até 10,
    depois "E mais N no app." Sem ativos: "Nenhum projeto ativo. Classifique os seus no app."
  - `projectMessage`: nome; "Ativo · Vence em 2 dias" ou "Pausado"; "Meta: …" se houver; "Próximos passos:" com até 3 numerados,
    ou "Sem próximo passo."; botão `Feito: <passo>` para o primeiro.
  - `pickDoneMessage`: "Qual passo você terminou?", um botão `<projeto>: <passo>` por ativo com passo, até 10. Nenhum passo:
    "Nenhum passo aberto nos projetos ativos."
  - `findByName`: "RECEITAS" e "receitás" acham "App de receitas"; nome igual vence os parciais; concluído e a classificar ficam
    fora.
  - `<b>`, `_x_` e `*y*` saem iguais; com nomes de 60 e passos de 200 caracteres, todo texto tem no máximo 4096.
- [ ] **Step 4: implementar `messages.ts`.** Os testes passam.
- [ ] **Step 5: testes do cliente que falham,** com `doFetch` falso: `send` faz `POST` em `sendMessage` com `chat_id`, `text`,
  `reply_markup.inline_keyboard` (uma linha por botão, `callback_data` ou `url`) e sem `parse_mode`; resposta com `ok: false`,
  status 500 ou `fetch` que lança viram erro com o nome do método e sem o token. Tempo limite de 8 segundos.
- [ ] **Step 6: implementar o cliente,** `safeEqual`, a lista de caminhos livres de `proxyOnly`
  (`/health`, `/telegram/webhook`, `/telegram/daily`, só iguais) e o `redact` de
  `req.headers["x-telegram-bot-api-secret-token"]`. Teste de `proxyOnly`: os três passam sem segredo; `/projects`,
  `/telegram/outro` e `/telegram/webhook/x` respondem 403.
- [ ] **Step 7: e2e de `POST /telegram/webhook` que falham.** O corpo é o do Telegram:
  `{ message: { chat: { id }, text } }` ou `{ callback_query: { id, data, message: { chat: { id } } } }`.
  - Sem configuração: 404. Segredo ausente ou errado: 401, nada enviado.
  - Outro chat, corpo desconhecido ou sem texto: 200, nada enviado nem alterado.
  - `/hoje` traz a lista; sem motivos, "Nada pede atenção hoje." `/hoje@meu_bot` também funciona.
  - `/proximo`, `/proximo receitas`, nome ambíguo ("Achei mais de um: App de receitas, Receitas da avó. Escreva mais do nome.") e
    nome sem resultado ("Não achei um projeto ativo ou pausado com esse nome.").
  - `/feito` só oferece botões, e `/feito receitas` também; o banco não muda.
  - `/start`, `/ajuda` e texto solto mostram os comandos.
  - Botão `feito:<id>`: o passo fica feito, `answered` tem o id, a resposta é "Feito: revisar a busca. Próximo: trocar as fotos"
    (ou "Feito: revisar a busca. Sem próximo passo.") com o botão `Desfazer` (`desfazer:<id>`).
  - O mesmo botão outra vez: "Esse passo já estava feito.", e `progressAt` não muda. `desfazer`: o passo volta ao topo, com
    "Desfeito: revisar a busca." Repetido: "Esse passo já está na lista."
  - Passo apagado, de outra pessoa ou dado inválido: "Esse passo não existe mais.", nada muda.
  - Conta de `TELEGRAM_USER_EMAIL` inexistente ou erro do banco: 200 e "Não consegui agora. Tente de novo."
  - Telegram fora do ar (`failing`) ao responder um botão: 200, e o passo continua feito.
- [ ] **Step 8: implementar** `BotService`, guard, controller (`@HttpCode(200)`) e módulo. `ProjectsModule` exporta os dois
  services. `find` busca o passo por `project: { userId }`. Falha em `answerButton` não impede a mudança nem a mensagem.
- [ ] **Step 9:** `pnpm lint`, `pnpm typecheck`, testes e e2e da API passam.
- [ ] **Step 10:** commit `feat: answer /hoje, /proximo and /feito on Telegram`.

### Task 4: resumo da manhã

**Files:**
- Create: `apps/api/src/telegram/daily.service.ts`
- Modify: `apps/api/src/telegram/{telegram.controller,telegram.guard,telegram.module}.ts`, `apps/api/vercel.json`
- Test: `apps/api/test/telegram-daily.e2e-spec.ts`

**Interfaces:**
- Consumes: `PushesService.refresh`, `todayMessage`, `TelegramClient.send`, `BotService.owner`, `User.summarySentOn`.
- Produces: `DailyService.run(): Promise<{ sent: boolean }>`; `GET /telegram/daily` responde esse objeto.

- [ ] **Step 1: e2e que falham,** com `Clock`, Telegram e GitHub falsos:
  - sem configuração, 404; `Authorization` ausente ou errado, 401; um token de login válido também é 401;
  - com urgência: `{ sent: true }`, uma mensagem que começa com "Bom dia! ";
  - o GitHub é lido **antes** de calcular: projeto parado há 16 dias com envio de ontem não aparece;
  - sem motivo: `{ sent: false }`, nada enviado;
  - segunda chamada no mesmo dia, e duas ao mesmo tempo (`Promise.all`): só uma mensagem; no dia seguinte, outra;
  - o dia é o de Manaus: `2026-12-24T03:30Z` e `2026-12-24T11:00Z` são dias diferentes;
  - GitHub falhando em um projeto: a mensagem sai com "Não consegui ler o GitHub de: …";
  - Telegram fora do ar: resposta 5xx sem token no corpo, e outra chamada no mesmo dia não envia.
- [ ] **Step 2: implementar.** Reservar o dia com um único `updateMany` em `User`, com `summarySentOn` nulo ou anterior a hoje;
  contagem 0 encerra com `{ sent: false }`. Só depois ler o GitHub, montar e enviar.
- [ ] **Step 3: agendar.** Em `apps/api/vercel.json`: `"crons": [{ "path": "/telegram/daily", "schedule": "0 11 * * *" }]`.
- [ ] **Step 4:** `pnpm lint`, `pnpm typecheck`, testes e e2e da API passam.
- [ ] **Step 5:** commit `feat: send a morning summary on Telegram`.

### Task 5: ligar o bot e documentar

**Files:**
- Create: `scripts/telegram-setup.mjs`, `scripts/hidden-terminal.mjs`
- Modify: `scripts/reset-password.mjs`, `package.json`, `.env.example`, `README.md`, `CLAUDE.md`, `PRODUCT.md`,
  `docs/DECISIONS.md`, `scripts/check-secrets.mjs` (`SECRET_NAMES` ganha `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`,
  `CRON_SECRET` e `GITHUB_TOKEN`)

**Interfaces:**
- Consumes: as rotas e variáveis das tarefas 3 e 4.
- Produces: `pnpm telegram:setup`; `hiddenTerminal(onCancel: () => never): { ask(label): Promise<string>; askHidden(label): Promise<string>; close(): void }`,
  usado também por `reset-password.mjs`, sem mudar o comportamento dele;
  `connectBot({ api, token, secret }, doFetch = fetch): Promise<void>`.

- [ ] **Step 1: `connectBot`.** Em ordem, parando no primeiro problema com uma mensagem em pt-BR, sem token:
  1. `GET <api>/health` precisa dar 200; senão, "a Vercel não deixa chamar esse endereço de fora, ou ele está errado".
  2. `POST <api>/telegram/webhook` sem segredo precisa dar 401; 404 quer dizer que faltam variáveis na API ou uma publicação.
  3. `setWebhook` com `url`, `secret_token`, `allowed_updates: ['message', 'callback_query']` e `drop_pending_updates: true`.
  4. `setMyCommands` com `hoje` ("O que pede atenção agora"), `proximo` ("Próximo passo de cada projeto"), `feito` ("Marcar um
     passo como feito") e `ajuda` ("Lista de comandos").
- [ ] **Step 2: o comando.** Pede o endereço da API (só `https`), o token e o `TELEGRAM_WEBHOOK_SECRET`, os dois últimos sem
  mostrar. Exige terminal. Nada é gravado em disco.
- [ ] **Step 3: conferir** com um `fetch` falso, num script temporário fora do repo: caminho feliz e cada parada. Num
  pseudoterminal, com o banco local descartável, `password:reset` ainda recusa senha curta e repetição diferente, e não mostra a
  senha.
- [ ] **Step 4: documentar.** ADR-015 (bot na API, leitura diária do GitHub, dois caminhos fora do `PROXY_SECRET`, configuração
  por variáveis, um resumo por dia sem nova tentativa); README com o passo a passo de ligar e desligar o bot, na ordem: backup
  online, criar o bot, variáveis na Vercel, publicar, `pnpm telegram:setup`; `.env.example` com as variáveis vazias; `CLAUDE.md`
  (mapa, comandos e os cuidados novos); `PRODUCT.md` (entrega 2 pronta, ainda não publicada).
- [ ] **Step 5: verificação final.** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` e `pnpm build` passam. A página
  de um projeto com último envio é vista no celular e no computador, nos dois temas.
- [ ] **Step 6:** commit `feat: add the Telegram setup command and docs`.

## Publicação (só com o OK do Samuel)

1. `pnpm db:backup:online`.
2. O Samuel cria o bot no BotFather e digita as variáveis no projeto da API na Vercel. Nenhum segredo passa pelo chat.
3. Merge em `dev` e `main`, push, CI e as duas publicações conferidos. O mesmo push publica a API e o site: só confie no
   site depois que a API nova estiver no ar.
4. O Samuel roda `pnpm telegram:setup` e manda `/hoje` com o computador desligado.
5. No dia seguinte, conferir se o resumo chegou. Depois, `CLAUDE.md` e `PRODUCT.md` deixam de dizer "ainda não
   publicada".
