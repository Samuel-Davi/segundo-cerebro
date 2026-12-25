# Segundo Cérebro, fase 6 (vagas e concursos): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** uma seção Vagas que mostra quem não respondeu, o que tem data e o que falta decidir, com avisos no bot e uma entrada
para a busca diária.

**Architecture:** uma tabela `Opportunity` e um módulo `opportunities` na API (controller → service → repository). Grupo, dias
sem resposta e textos são funções puras em `packages/shared`, usadas pela tela e pelo bot. A busca escreve por uma rota própria,
com segredo próprio.

**Tech Stack:** a do repo (zod, NestJS 11, Prisma 6, Postgres 5433, Next.js 16, TanStack Query, Redux Toolkit, Vitest, Jest +
supertest). Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-25-fase-6-vagas-e-concursos-design.md`

## Global Constraints

- O `CLAUDE.md` do repo vale inteiro. Tudo na branch `feat/vagas`, saída de `dev`; um commit por tarefa; sem merge, push,
  publicação ou escrita no banco online sem o OK do Samuel.
- Repositório público: empresas, órgãos e links inventados em código, teste e documentação. Nenhum segredo ou e-mail real.
- Nenhum teste chama o Telegram, o GitHub ou um LLM.
- Tudo dentro da conta da pessoa: o item de outra pessoa não existe (404).
- Datas de calendário (`AAAA-MM-DD`, `@db.Date`); "hoje" por `localToday` no fuso da pessoa; hora atual por `Clock`.
- Migration só aditiva. Grupo, dias sem resposta e "passou do prazo" nunca são gravados.
- Telas: `DESIGN.md` antes de mexer, cores só por token, alvos de 44 px, foco devolvido quando um botão some, sem carimbo.
- Nada daqui aparece na página do portfólio.
- Limites: 10 dias sem resposta (a partir do 11º), 7 dias para "próximos", 14 dias em Para decidir.

## Review Focus

- **Etapa mudada em dois lugares** (app aberto e botão antigo do bot): o bot só encerra o que ainda está sem resposta, e só
  reabre o que foi encerrado como "Não respondeu" (tarefa 5).
- **Envio da busca depois de ele mexer:** item encerrado, editado ou inscrito não perde nada (tarefa 7).
- **Toque duplo em "Encerrar":** não pode encerrar a linha que subiu para o lugar da primeira (tarefa 3).
- **Entrevista marcada e depois remarcada, ou sem data:** a contagem de silêncio não pode começar antes da entrevista (tarefa 1).
- **Título ou resumo enorme vindo da busca:** é cortado sem quebrar um caractere, e a mensagem do bot continua abaixo de 4096
  (tarefas 5 e 7).

---

## Entrega 1: painel e bot

### Task 1: formato e regras em `packages/shared`

**Files:**
- Create: `packages/shared/src/schemas/opportunity.ts`, `packages/shared/src/opportunities.ts`
- Modify: `packages/shared/src/index.ts`, `packages/shared/src/attention.ts` (exportar `daysBetween` e `STALE_DAYS`)
- Test: `packages/shared/src/schemas/opportunity.test.ts`, `packages/shared/src/opportunities.test.ts`

**Interfaces (Produces):**

```ts
export const OPPORTUNITY_KINDS = ['JOB', 'EXAM'] as const;
export const OPPORTUNITY_STAGES = ['TO_DECIDE', 'APPLIED', 'INTERVIEW', 'OFFER'] as const;
export const OPPORTUNITY_OUTCOMES =
  ['NOT_INTERESTED', 'NO_REPLY', 'REJECTED', 'ACCEPTED', 'PASSED', 'FAILED', 'WITHDRAWN'] as const;
export function stagesFor(kind: OpportunityKind): readonly OpportunityStage[];
export function outcomesFor(kind: OpportunityKind, stage: OpportunityStage): readonly OpportunityOutcome[];

export type Opportunity; // id, kind, organization, title, url, place, source, score, summary, notes, stage, outcome,
// closedOn, closesOn, appliedOn, repliedOn, eventOn, eventTime, imported: boolean, createdAt
export const createOpportunitySchema, updateOpportunitySchema; // CreateOpportunityInput, UpdateOpportunityInput

export type OpportunityGroup = 'OFFER' | 'SOON' | 'SILENT' | 'TO_DECIDE' | 'WAITING' | 'CLOSED';
/** "Não respondeu", "Recusada"...: o app e o bot usam o mesmo nome. */
export const OPPORTUNITY_OUTCOME_TEXT: Record<OpportunityOutcome, string>;
export function silentDays(o: Opportunity, today: string): number | null;
export function opportunityGroup(o: Opportunity, timeZone: string, now: Date): OpportunityGroup;
/** Na ordem da tela, sem grupos vazios, cada um já ordenado. */
export function groupOpportunities(list: Opportunity[], timeZone: string, now: Date):
  { group: OpportunityGroup; items: Opportunity[] }[];
/** A linha que explica o item; null quando não há o que dizer. */
export function opportunityText(o: Opportunity, timeZone: string, now: Date): string | null;
export interface OpportunityAttention { opportunity: Opportunity; reason: 'EVENT' | 'CLOSING' | 'SILENT'; days: number }
export function opportunitiesAttention(list: Opportunity[], timeZone: string, now: Date): OpportunityAttention[];
/** Silêncio entra no resumo no 11º dia e depois a cada 7; os outros motivos, sempre. */
export function belongsInSummary(item: OpportunityAttention): boolean;
```

**Regras que os nomes não dizem:**
- `createOpportunitySchema`: `kind`, `organization` (1 a 120) e `title` (1 a 200) obrigatórios; `url` (`webUrlSchema`, 2000),
  `place` (120), `source` (60), `notes` (1000), `closesOn`, `eventOn`, `eventTime` (`HH:MM`, só com `eventOn`), `stage`
  (`TO_DECIDE`, o padrão, ou `APPLIED`) e `appliedOn` opcionais.
- `updateOpportunitySchema`: os mesmos campos, menos `kind`, opcionais e com `null` para limpar os que não são obrigatórios;
  `appliedOn` não aceita `null`; `stage` com qualquer etapa; `outcome` (nulo reabre) e `replied: true`. Ao menos um campo.
- `outcomesFor`: em `TO_DECIDE`, só `NOT_INTERESTED`. Depois, vaga: `NO_REPLY`, `REJECTED`, `ACCEPTED`, `WITHDRAWN`; concurso:
  `PASSED`, `FAILED`, `WITHDRAWN`.
- A data do evento só conta para vaga em `INTERVIEW` e concurso em `APPLIED`.
- `silentDays`: só vaga aberta em `APPLIED` ou `INTERVIEW`; conta da mais recente entre `appliedOn`, `repliedOn` e o evento já
  ocorrido; nulo com evento futuro ou sem nenhuma data.
- Grupo é o primeiro que servir: `CLOSED` (encerrada ou passou do prazo), `TO_DECIDE`, `OFFER`, `SOON` (evento de hoje até 7
  dias), `SILENT`, `WAITING`. **Ordem na tela:** `OFFER`, `SOON`, `SILENT`, `TO_DECIDE`, `WAITING`, `CLOSED`.
- Ordem dentro do grupo: `SOON` e `WAITING`, data do evento mais próxima e depois candidatura mais antiga; `SILENT`, mais dias;
  `TO_DECIDE`, `closesOn` mais próximo e depois maior nota; `CLOSED`, `closedOn` mais recente, e por fim as que passaram do prazo.
- Passou do prazo: aberta, `TO_DECIDE`, com `closesOn` antes de hoje ou, sem ele, `createdAt` há mais de 14 dias.

**Textos** (`dd/mm`, com o ano quando não é o atual; hoje, amanhã ou "em N dias" até 7 dias):

| Caso | Texto |
| --- | --- |
| Evento em até 7 dias | "Entrevista hoje, 14:00", "Prova amanhã", "Prova em 5 dias" |
| Evento distante | "Entrevista em 20/01, 14:00", "Prova em 07/03" |
| Evento passado, ainda sem silêncio | "Entrevista há 4 dias"; concurso: "Prova há 5 dias, aguardando resultado" |
| Sem data | "Entrevista sem data", "Prova sem data" |
| Sem resposta | "Sem resposta há 11 dias" |
| Aplicada | "Aplicada hoje", "Aplicada há 1 dia", "Aplicada há 4 dias" |
| Proposta | "Proposta recebida" |
| Para decidir | "Inscrição até 04/01" ou, em até 7 dias, "Inscrição acaba hoje", "amanhã", "em 3 dias"; vaga usa "Candidatura"; com nota, " · Nota 82" ao fim; só a nota: "Nota 82" |
| Encerrada | "Não respondeu", "Recusada", "Aceita", "Aprovado", "Não passei", "Desisti", "Não me interessa" ou "Passou do prazo" |

- [ ] **Step 1: testes que falham.** Um caso por linha das tabelas e das regras, com `America/Manaus` e
  `now = 2027-01-10T12:00:00Z`. Limites obrigatórios: silêncio com 10 e 11 dias; evento há 11 dias, hoje, em 7 e em 8 dias;
  `closesOn` hoje e ontem; 14 e 15 dias em Para decidir; entrevista futura com candidatura de 30 dias não é silêncio;
  `belongsInSummary` com 11, 12, 17 e 18 dias; a ordem dos grupos e a de cada grupo; etapa e resultado inválidos por tipo.
- [ ] **Step 2:** `pnpm --filter @segundo-cerebro/shared test` falha.
- [ ] **Step 3:** implementar. `opportunitiesAttention` ordena `EVENT`, `CLOSING`, `SILENT`; os dois primeiros pela data mais
  próxima, o último por mais dias. `CLOSING` vale para `TO_DECIDE` com `closesOn` de hoje até 7 dias.
- [ ] **Step 4:** testes passam; `pnpm --filter @segundo-cerebro/shared build`; `pnpm lint && pnpm typecheck`.
- [ ] **Step 5:** commit `feat: add the rules for jobs and public exams`.

### Task 2: tabela e rotas na API

**Files:**
- Modify: `apps/api/prisma/schema.prisma`, `apps/api/src/app.module.ts`
- Create: migration por `prisma migrate dev --name opportunities`;
  `apps/api/src/opportunities/opportunities.{module,controller,service,repository,mapper}.ts`
- Test: `apps/api/test/opportunities.e2e-spec.ts`

**Interfaces:**
- Consumes: tudo da tarefa 1.
- Produces: `OpportunitiesService` exportado pelo módulo, com `list(userId)`, `get(userId, id)`, `create(userId, input)`,
  `update(userId, id, input)`, `remove(userId, id)`, todos devolvendo `Opportunity` (menos `remove`), e
  `closeSilent(userId, id)` e `reopenSilent(userId, id)`: `Promise<{ changed: boolean; opportunity: Opportunity | null }>`.

**Tabela:** os campos da spec, com enums `OpportunityKind`, `OpportunityStage` e `OpportunityOutcome`; datas `@db.Date`;
`eventTime String?`; `edited Boolean @default(false)`; `createdAt` e `updatedAt`; `@@unique([userId, externalId])`;
`onDelete: Cascade` com o usuário.

**Regras do service, sempre dentro de `lockUser` e com o estado final validado:**
- Sair de `TO_DECIDE` sem `appliedOn` grava hoje. Voltar para `TO_DECIDE` limpa `appliedOn` e `repliedOn`.
- Ir para `INTERVIEW` ou `OFFER`, ou `replied: true`, grava `repliedOn` hoje.
- `outcome` grava `closedOn` hoje; `outcome: null` limpa os dois e mantém a etapa. Sem `eventOn` no estado final, `eventTime` fica nulo.
- `edited` vira verdadeiro quando muda de valor `organization`, `title`, `url`, `place`, `source`, `closesOn` ou, em concurso,
  `eventOn`.
- Etapa que não vale para o tipo, ou `replied` em `TO_DECIDE`: 400 `INVALID_STAGE`. Resultado que não vale: 400 `INVALID_OUTCOME`.
- Apagar item com `externalId`: 409 `IMPORTED_OPPORTUNITY`, "O que veio da busca não se apaga. Encerre."
- `closeSilent` só fecha (como `NO_REPLY`) o que ainda está sem resposta há mais de 10 dias; `reopenSilent` só reabre o que está
  com `NO_REPLY`. Fora disso, `changed: false`.

- [ ] **Step 1: e2e que falham**, com `Clock` falso: CRUD; cada regra acima; reabrir devolve etapa e datas; `closeSilent` duas
  vezes; item de outra pessoa em `GET`, `PATCH` e `DELETE` dá 404; sem sessão dá 401; `/portfolio` não traz nada de vagas.
- [ ] **Step 2:** `pnpm db:backup`, migration local, conferir que o SQL só cria tipos, tabela, índice e chave.
- [ ] **Step 3:** implementar como em `src/projects`, com Swagger.
- [ ] **Step 4:** `pnpm test:e2e`, lint e typecheck passam.
- [ ] **Step 5:** commit `feat: store jobs and public exams`.

### Task 3: menu e lista de Vagas

**Files:**
- Modify: `apps/web/src/components/shell/{nav-links,app-shell}.tsx`, `apps/web/src/components/ui/icon.tsx`,
  `apps/web/src/lib/{labels,query-client}.ts`, `apps/web/src/test/fixtures.ts`
- Create: `apps/web/src/app/(app)/vagas/page.tsx`,
  `apps/web/src/features/opportunities/{api.ts,opportunities-screen.tsx,opportunity-groups.tsx,reply-sheet.tsx}`
- Test: `apps/web/src/components/shell/nav-links.test.tsx`, `apps/web/src/features/opportunities/opportunities.test.tsx`

**Interfaces:**
- Consumes: `groupOpportunities`, `opportunityText`, `/opportunities`.
- Produces: `useOpportunities()`, `useOpportunity(id)`, `useCreateOpportunity()`, `useUpdateOpportunity()`,
  `useDeleteOpportunity()`, `<ReplySheet opportunity open onClose />`, `queryKeys.opportunities`, `opportunityFixture()`.

**Decisões:**
- `DESTINATIONS` passa a ter seis, com Vagas (`/vagas`, ícone novo `clipboard`) depois de Projetos. A barra do celular mostra
  todos menos Ajustes, que vira um link com ícone no topo, com nome acessível "Ajustes" e `aria-current`. Conferir em 320 px: se
  faltar espaço, some o texto da marca, nunca um botão.
- Títulos: "Proposta", "Próximos 7 dias", "Sem resposta", "Para decidir", "Aguardando", "Encerradas", com a contagem. Encerradas
  começa fechada, com "Mostrar" e "Esconder".
- Botões da linha: Sem resposta tem "Respondeu" e "Encerrar"; Para decidir tem "Me candidatei" (concurso: "Me inscrevi") e "Não
  me interessa". Nomes acessíveis incluem a empresa. Os outros grupos só abrem a página.
- Depois de "Encerrar" ou "Não me interessa", a linha fica onde estava, como "Encerrada: não respondeu" (ou "Encerrada: não me
  interessa") com "Desfazer", até sair da tela, e o foco vai para "Desfazer".
- `ReplySheet`: "O que veio?" com Entrevista (data e hora opcionais), Proposta, Recusada e Outra resposta. Envia
  `{ stage: 'INTERVIEW', eventOn, eventTime }`, `{ stage: 'OFFER' }`, `{ replied: true, outcome: 'REJECTED' }` ou
  `{ replied: true }`.
- O filtro usa `SegmentedControl` e só aparece quando há os dois tipos. Vazio: "Nenhuma vaga ainda". Os
  botões Adicionar, no topo e no vazio, chegam na tarefa 4, com o formulário.
- O toque duplo é barrado como em `UnclassifiedRow` (`event.detail < 2` e `aria-disabled` enquanto salva).

- [ ] **Step 1: testes que falham:** menu (seis no lateral, cinco na barra, Ajustes no topo); cada grupo com seu texto e seus
  botões; encerrar, desfazer e o foco; toque duplo não encerra a segunda; as quatro respostas e o que cada uma envia; falha
  mantém a linha e avisa; filtro; Encerradas; vazio, erro e carregando.
- [ ] **Step 2:** implementar; testes passam.
- [ ] **Step 3:** `pnpm lint && pnpm typecheck && pnpm test`; ver a tela em 320, 375 e 1280 px, nos dois temas.
- [ ] **Step 4:** commit `feat: show jobs and public exams by what they need`.

### Task 4: cadastro e página da vaga

**Files:**
- Create: `apps/web/src/app/(app)/vagas/[id]/{page,loading}.tsx`,
  `apps/web/src/features/opportunities/{opportunity-form,opportunity-page}.tsx`
- Modify: `apps/web/src/lib/store/ui-slice.ts` (`OPPORTUNITY_FORM_PANEL`), `opportunities-screen.tsx`
- Test: `apps/web/src/features/opportunities/opportunity-page.test.tsx`

**Interfaces:** Consumes: os hooks e o `ReplySheet` da tarefa 3; `FormSheet`, `useDraft` e `changesFrom` como em `project-form.tsx`.

**Decisões:**
- Formulário: Tipo (só ao criar), Empresa ou Órgão, Cargo, Link, Local, Origem, "Já me candidatei" com a data (só ao criar), fim
  da inscrição, data da prova (concurso) ou da entrevista (vaga em Entrevista) com hora, e Anotações. Em edição, também a data
  da candidatura, quando houver. Envia só o que mudou.
- Lista: botão "Adicionar" no topo e no estado vazio.
- Página: em Para decidir, inclusive o que passou do prazo, "Me candidatei" (ou "Me inscrevi") e "Não me interessa"; o texto da situação, link que abre em outra aba, nota, "Por que a busca indicou", datas, anotações; a etapa, que pode
  ser trocada entre as do tipo; "Respondeu" quando couber; "Encerrar", que pergunta o resultado entre os de `outcomesFor`; e
  "Reabrir" quando encerrada. "Apagar" só com `imported: false`, com confirmação.

- [ ] **Step 1: testes que falham:** criar vaga e concurso; campos por tipo; editar envia só a diferença; rascunho mantido;
  trocar etapa; encerrar com cada resultado válido; reabrir; Apagar ausente no que veio da busca; 404.
- [ ] **Step 2:** implementar; testes passam; lint e typecheck.
- [ ] **Step 3:** ver no navegador, com teclado e em 375 px.
- [ ] **Step 4:** commit `feat: add and follow a job or public exam`.

### Task 5: avisos no bot

**Files:**
- Modify: `apps/api/src/telegram/{messages,bot.service,daily.service,telegram.module}.ts`
- Test: `apps/api/src/telegram/messages.spec.ts`, `apps/api/test/telegram.e2e-spec.ts`, `apps/api/test/telegram-daily.e2e-spec.ts`

**Interfaces:**
- Consumes: `opportunitiesAttention`, `belongsInSummary`, `opportunityText`, `OpportunitiesService`.
- Produces: `dayMessage(projects, opportunities, options): BotMessage | null`, que junta o bloco de projetos de hoje com o novo.
  Com `greeting: true` aplica `belongsInSummary`.

**Textos literais:** "1 candidatura pede atenção:" ou "2 candidaturas pedem atenção:"; linha "1. Empresa C, Dev júnior ·
Entrevista amanhã, 14:00"; até 3 linhas e "E mais 2 no app."; botões "Encerrar: Empresa A" (`encerrar:<id>`) e "Abrir vagas"
(`${appUrl}/vagas`). Respostas: "Encerrada: Empresa A, Estágio full stack. Não respondeu.", com "Desfazer" (`reabrir:<id>`);
"Reaberta: Empresa A, Estágio full stack."; "Essa vaga já mudou. Veja no app."; "Essa vaga não existe mais."

"Bom dia! " vem só no primeiro bloco que existir. Sem projeto com motivo, a linha "Não consegui ler o GitHub de" continua fora.

- [ ] **Step 1: testes que falham:** só projetos (texto idêntico ao de hoje), só candidaturas, os dois; mais de 3; silêncio de
  12 dias aparece no `/hoje` e não no resumo; dia só com silêncio de 12 dias não manda resumo; encerrar e desfazer; botão antigo
  depois de responder, encerrar de outro jeito ou apagar; nomes no tamanho máximo cabem em 4096.
- [ ] **Step 2:** implementar; `pnpm test && pnpm test:e2e`, lint e typecheck passam.
- [ ] **Step 3:** commit `feat: tell what jobs and exams need on Telegram`.

### Task 6: documentar a entrega 1

**Files:** `docs/DECISIONS.md` (ADR-016), `PRODUCT.md`, `CLAUDE.md`, `DESIGN.md`, `README.md`

- [ ] **Step 1:** ADR-016 curto: seção própria em vez de Projetos; silêncio calculado e nunca gravado; encerrar guarda a etapa;
  aviso semanal. `DESIGN.md`: menu de seis, barra de cinco e Ajustes no topo. `CLAUDE.md`: mapa e situação da fase.
- [ ] **Step 2:** lint, typecheck, testes, e2e, build e `pnpm check:secrets` (o `JWT_SECRET` de exemplo local já falha antes).
- [ ] **Step 3:** commit `docs: document jobs and public exams`.

---

## Entrega 2: entrada da busca

### Task 7: `POST /opportunities/import`

**Files:**
- Create: `apps/api/src/opportunities/{import.controller,import.guard,import.service,import-config}.ts`, `docs/vagas-import.md`
- Modify: `packages/shared/src/schemas/opportunity.ts`, `apps/api/src/opportunities/opportunities.{module,repository}.ts`,
  `apps/api/src/common/proxy-only.ts`, `apps/api/src/config/env.ts`, `.env.example`, `apps/api/test/test-env.ts`,
  `docs/DECISIONS.md`, `README.md`, `CLAUDE.md`
- Test: `packages/shared/src/schemas/opportunity.test.ts`, `apps/api/src/common/proxy-only.spec.ts`,
  `apps/api/test/opportunities-import.e2e-spec.ts`

**Interfaces:**
- Consumes: a tabela e o mapper da tarefa 2, `safeEqual`.
- Produces: `importedOpportunitySchema` (um item) e a resposta
  `{ items: { externalId: string | null; result: 'created' | 'updated' | 'unchanged' | 'rejected'; error?: string; stage?: OpportunityStage; outcome?: OpportunityOutcome | null }[] }`,
  na ordem do envio.

**Decisões:**
- `IMPORT_SECRET` e `TELEGRAM_USER_EMAIL` ligam a rota; falta de uma: 404. Segredo ausente ou errado: 401, antes de ler o corpo.
  Conta inexistente: erro 500 com o motivo no log, sem o e-mail.
- Corpo: `{ items: unknown[] }`, de 1 a 100, senão 400. Cada item é validado sozinho. `externalId` tem até 300 caracteres. Texto
  longo é cortado por caractere (`Array.from`) no limite do campo. `eventOn` em vaga é ignorado.
- `externalId` repetido no envio: vale o último, e as duas posições respondem o mesmo resultado.
- Tudo numa transação com `lockUser`. Procura por `externalId`; senão, por `url` igual com `externalId` nulo, e grava o id nele.
- Atualiza só com valor não vazio. Com `edited`, só preenche campo nulo. Com `outcome`, não muda nada (`unchanged`). Etapa,
  resultado, anotações, `appliedOn` e `repliedOn` nunca mudam. Não marca `edited`.
- `docs/vagas-import.md`: endereço (sem o real), cabeçalho, exemplo, tabela de campos, respostas, o que mandar, que reenviar é
  seguro, e que uma falha não pode impedir o e-mail da busca.

- [ ] **Step 1: testes que falham:** um por decisão acima; `proxyOnly` abre só o caminho exato (`/opportunities/import/x` e
  `/opportunities` continuam fechados); reenvio idêntico responde `unchanged`; inscrição prorrogada volta para Para decidir;
  inscrito recebe a data da prova nova e continua inscrito; um item inválido não impede os outros.
- [ ] **Step 2:** implementar; todos os testes, lint, typecheck e build passam.
- [ ] **Step 3:** commit `feat: let the job search send what it finds`.

---

## Publicação (só com o OK do Samuel)

1. `pnpm db:backup:online` e conferir o arquivo.
2. O build da API com a ferramenta da própria Vercel, numa cópia temporária e sem banco: a CI não faz essa conferência de tipos,
   e foi ela que derrubou a publicação do bot.
3. Juntar em `dev` e `main`, enviar, conferir a CI, as duas publicações, `/login`, `/api/health`, `/api/opportunities` (401) e,
   com a entrega 2, `/opportunities/import` (404 até haver o segredo, depois 401 sem ele).
4. Entrega 2: o Samuel cria `IMPORT_SECRET` na Vercel (Production), publica de novo e leva `docs/vagas-import.md` à outra sessão.
5. Depois do primeiro envio, o Samuel abre cada concurso em que está inscrito, em Para decidir ou em Encerradas, e toca em "Me
   inscrevi". Sem isso, os de inscrição acabada ficam em Encerradas como "Passou do prazo", sem aviso da prova.
6. `CLAUDE.md` e `PRODUCT.md` dizem o que está no ar.
