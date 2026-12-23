# Segundo Cérebro, fase 5, entrega 1: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a tela Projetos mostra onde cada projeto está, o que falta e o que é mais urgente, com tudo preenchido à mão.

**Architecture:** `Project` ganha situação, meta, prazo e importância, e a tabela nova `ProjectStep` guarda o que falta. A regra
de urgência é uma função pura em `packages/shared`; a API devolve dados crus e a tela agrupa e ordena. Toda rota de passo devolve
o `ProjectDetail` inteiro.

**Tech Stack:** a do repo (zod em `packages/shared`, NestJS 11, Prisma 6, Postgres 5433, Next.js 16, React 19, TanStack Query,
Vitest + MSW, Jest + supertest). Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-23-fase-5-andamento-dos-projetos-design.md`

## Global Constraints

- O `CLAUDE.md` do repo vale inteiro. Tudo numa branch só, `feat/project-progress`, saída de `dev`; um commit por tarefa; sem
  merge, push, publicação ou escrita no banco online sem o OK do Samuel.
- UI em pt-BR; código e commits em inglês; commits terminam com a linha `Co-Authored-By` do modelo da sessão.
- Repositório público: só projetos inventados em testes, exemplos, commits e capturas.
- Limites: `goal` e `text` de passo com 1 a 200 caracteres (com `trim`); até 100 passos por projeto; prazo perto = 0 a 7 dias;
  parado = mais de 10 dias; aviso com mais de 3 ativos.
- `dueOn` e `doneOn` são datas de calendário (`AAAA-MM-DD`, `@db.Date`); na tela, nunca passam por `new Date(...)`.
- Cores só por token, alvos de 44 px, contraste AA, `[overflow-wrap:anywhere]` em todo texto digitado. Passo feito não usa
  `<Stamp>`.
- Cada tarefa termina com `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` passando.

## Review Focus

1. **Perto da meia-noite:** às 23:30 em Manaus (já é o dia seguinte em UTC), um prazo de hoje diz "Vence hoje" e um passo
   concluído recebe a data de Manaus. Testes nas Tarefas 1 e 2.
2. **Internet lenta ao adicionar passos em sequência:** o que é digitado enquanto o anterior salva não some, e um passo que falhou
   volta ao campo. Teste na Tarefa 3.
3. **Toque duplo em "Feito":** conclui um passo só, nunca o seguinte. Teste na Tarefa 3.
4. **Celular e computador abertos juntos:** se a lista de passos mudou no outro aparelho, a ordem não é sobrescrita; aparece o
   aviso e a lista atual. Testes nas Tarefas 2 e 3.
5. **Editar só o nome pelo formulário**, que envia todos os campos, não faz um projeto parado parecer atualizado. Teste na
   Tarefa 1.

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `packages/shared/src/schemas/project.ts` | Campos novos e schemas de passo |
| `packages/shared/src/attention.ts` (novo) | Regra de urgência, ordem e texto do motivo |
| `apps/api/src/projects/projects.*.ts` | Campos novos em `/projects` |
| `apps/api/src/projects/steps.{controller,service,repository}.ts` (novos) | Rotas de passo |
| `apps/web/src/features/projects/project-steps.tsx` (novo) | "O que falta" e "Feito" |
| `apps/web/src/features/projects/project-groups.tsx` (novo) | Grupos e linhas da lista |
| `apps/web/src/features/projects/{project-form,project-page,projects-screen,api}.ts(x)` | Formulário, cabeçalho, tela e chamadas |

---

### Task 1: Schemas, urgência, banco e campos do projeto na API

**Files:**
- Modify: `packages/shared/src/schemas/project.ts`, `packages/shared/src/index.ts`, `apps/api/prisma/schema.prisma`,
  `apps/api/src/projects/projects.{repository,service,mapper}.ts`, `apps/web/src/test/fixtures.ts`
- Create: `packages/shared/src/attention.ts`, `apps/api/prisma/migrations/<timestamp>_project_progress/migration.sql`
- Test: `packages/shared/src/attention.test.ts`, `packages/shared/src/schemas/project.test.ts`,
  `apps/api/test/projects.e2e-spec.ts`; ajustar os testes da web que montam um `Project`

**Interfaces (Produces):**

```ts
// schemas/project.ts
PROJECT_STAGES = ['ACTIVE', 'PAUSED', 'DONE'] as const; type ProjectStage
PROJECT_MAX_STEPS = 100
createProjectSchema  // + stage?, goal?, dueOn?, important?
updateProjectSchema  // + stage?, goal?: string | null, dueOn?: string | null, important?   (stage não aceita null)
projectStepSchema    // { id, text, doneOn: string | null }              type ProjectStep
projectSchema        // + stage: ProjectStage | null, goal: string | null, dueOn: string | null, important: boolean,
                     //   progressAt: string | null, nextStep: { id, text } | null, openSteps: number, doneSteps: number
projectDetailSchema  // + steps: ProjectStep[]  (abertos na ordem; depois feitos, doneOn mais recente primeiro)
createProjectStepSchema // { text }                                      type CreateProjectStepInput
updateProjectStepSchema // { text?, done?: boolean }, ao menos um        type UpdateProjectStepInput
projectStepOrderSchema  // { stepIds: uniqueIds(PROJECT_MAX_STEPS, ...) } type ProjectStepOrderInput

// attention.ts
type AttentionReason = 'OVERDUE' | 'DUE_SOON' | 'IMPORTANT' | 'STALE' | 'NONE'
interface Attention { reason: AttentionReason; days: number } // dias de atraso, até o prazo ou sem novidade; 0 nos outros
projectAttention(project: Pick<Project, 'stage' | 'dueOn' | 'important' | 'progressAt'>, timeZone: string, now: Date): Attention
sortByAttention<T extends Pick<Project, 'stage' | 'dueOn' | 'important' | 'progressAt'>>(projects: T[], timeZone: string, now: Date): T[]
attentionText(attention: Attention): string | null

// apps/web/src/test/fixtures.ts
projectFixture(overrides?: Partial<Project>): Project // nome 'Routinely', stage 'ACTIVE', sem prazo, sem passos
```

Prisma: enum `ProjectStage`; `Project.stage ProjectStage?`, `goal String?`, `dueOn DateTime? @db.Date`,
`important Boolean @default(false)`, `progressAt DateTime? @db.Timestamptz(3)`; `ProjectStep { id, projectId, text, position Int,
doneOn DateTime? @db.Date, createdAt; @@index([projectId]) }`, com `onDelete: Cascade`.

- [ ] **Step 1:** `git switch dev && git switch -c feat/project-progress`; commit do spec e deste plano:
  `docs: design and plan the project progress phase`.
- [ ] **Step 2: Testes da urgência** (`attention.test.ts`), com `TZ = 'America/Manaus'` e `now = 2026-12-24T03:30:00Z` (23:30 do dia
  23 em Manaus). `at(overrides)` parte de `{ stage: 'ACTIVE', dueOn: null, important: false, progressAt: '2026-12-23T12:00:00Z' }`:

```ts
const of = (o) => projectAttention(at(o), TZ, now);
expect(of({ dueOn: '2026-12-20' })).toEqual({ reason: 'OVERDUE', days: 3 });
expect(of({ dueOn: '2026-12-23' })).toEqual({ reason: 'DUE_SOON', days: 0 }); // hoje em Manaus, ontem em UTC
expect(of({ dueOn: '2026-12-30' })).toEqual({ reason: 'DUE_SOON', days: 7 });
expect(of({ dueOn: '2026-12-31' })).toEqual({ reason: 'NONE', days: 0 });
expect(of({ dueOn: '2026-12-31', important: true })).toEqual({ reason: 'IMPORTANT', days: 0 });
expect(of({ important: true, dueOn: '2026-12-20' }).reason).toBe('OVERDUE');
expect(of({ progressAt: '2026-12-13T12:00:00Z' }).reason).toBe('NONE'); // 10 dias
expect(of({ progressAt: '2026-12-12T12:00:00Z' })).toEqual({ reason: 'STALE', days: 11 });
expect(of({ stage: 'PAUSED', dueOn: '2026-12-20' }).reason).toBe('NONE');
expect(of({ stage: null, important: true }).reason).toBe('NONE');
// Ordem: vencido há mais tempo, vencido, prazo perto importante, prazo perto (mesma data), importante, parado, resto.
// Dois projetos sem motivo mantêm a ordem de entrada.
expect(sortByAttention(shuffled, TZ, now).map((p) => p.name)).toEqual([
  'Vencido 5', 'Vencido 1', 'Perto importante', 'Perto', 'Importante', 'Parado', 'Resto A', 'Resto B',
]);
expect(attentionText({ reason: 'OVERDUE', days: 1 })).toBe('Venceu há 1 dia');
expect(attentionText({ reason: 'OVERDUE', days: 3 })).toBe('Venceu há 3 dias');
expect(attentionText({ reason: 'DUE_SOON', days: 0 })).toBe('Vence hoje');
expect(attentionText({ reason: 'DUE_SOON', days: 1 })).toBe('Vence amanhã');
expect(attentionText({ reason: 'DUE_SOON', days: 5 })).toBe('Vence em 5 dias');
expect(attentionText({ reason: 'IMPORTANT', days: 0 })).toBe('Importante');
expect(attentionText({ reason: 'STALE', days: 14 })).toBe('Sem novidade há 14 dias');
expect(attentionText({ reason: 'NONE', days: 0 })).toBeNull();
```

- [ ] **Step 3: Testes dos schemas** (`project.test.ts`): `goal` de 201 caracteres, `dueOn: '2026-13-01'`, `stage: null` e passo com
  `text: '  '` são recusados; `updateProjectSchema.parse({ goal: null, dueOn: null })` passa; `updateProjectStepSchema` recusa `{}`.
- [ ] **Step 4:** `pnpm --filter @segundo-cerebro/shared test` → FAIL. Implementar. → PASS. Dias entre duas datas: diferença de
  `Date.parse` das strings `AAAA-MM-DD` dividida por 86 400 000. "Hoje" e o dia de `progressAt` saem de `localToday`.
- [ ] **Step 5: Migration.** Conferir que o endereço em uso aponta para `localhost:5433`, rodar `pnpm db:backup` e depois
  `pnpm --filter @segundo-cerebro/api prisma:migrate --name project_progress`. O SQL só pode ter `CREATE TYPE`, `CREATE TABLE`,
  `ADD COLUMN`, `CREATE INDEX` e `ADD CONSTRAINT`.
- [ ] **Step 6: Testes e2e** (`projects.e2e-spec.ts`, com o `FakeClock` de `learnings.e2e-spec.ts`):
  - `POST { name }` → `stage: null, goal: null, dueOn: null, important: false, progressAt: null, nextStep: null, openSteps: 0,
    doneSteps: 0`; atualizar o `toEqual` do primeiro teste.
  - `POST { name, stage: 'ACTIVE' }` → `progressAt` igual ao relógio.
  - `PATCH { goal: 'Publicar' }` num projeto sem situação → 200 e `progressAt` continua nulo.
  - `'keeps progressAt when only the name changes'`: avançar o relógio 1 dia, `PATCH` com `name` novo e os mesmos `stage`, `goal`,
    `dueOn` e `important` → `progressAt` não muda; `PATCH { pinned: true }` → não muda; `PATCH { important: true }` → muda.
  - `PATCH { stage: null }` → 400; `PATCH { goal: null, dueOn: null }` limpa os dois; `GET /projects/:id` traz `steps: []`.
- [ ] **Step 7:** `pnpm test:e2e` → FAIL. Implementar. → PASS. O `update` do repositório compara a linha atual com o que chegou, na
  mesma transação, e recebe `now: Date` do serviço, que passa a injetar `Clock`. `progressAt` só é gravado se um dos quatro campos
  mudou e a situação resultante não é nula. Passos ordenados por `position` e depois `createdAt`; feitos, por `doneOn` e depois
  `createdAt`, ambos do mais recente.
- [ ] **Step 8:** Criar `projectFixture` e usá-lo em `projects.test.tsx`, `portfolio.test.tsx` e `learnings.test.tsx`. Suíte
  completa → verde.
- [ ] **Step 9: Commit** `feat: project stage, goal, due date and attention rule`.

---

### Task 2: API dos passos

**Files:**
- Create: `apps/api/src/projects/steps.controller.ts`, `steps.service.ts`, `steps.repository.ts`
- Modify: `apps/api/src/projects/projects.module.ts`
- Test: `apps/api/test/project-steps.e2e-spec.ts`

**Interfaces:**
- Consumes: schemas de passo e `ProjectsService.get(userId, id): Promise<ProjectDetail>`; `lockUser`, `Clock`, `localToday`,
  `fromLocalDate`.
- Produces: todas devolvem `ProjectDetail`.
  - `POST /projects/:id/steps` → 201, no fim dos abertos. No limite: 409 `PROJECT_STEPS_LIMIT`, "Este projeto já tem 100 passos.
    Apague alguns para continuar."
  - `PATCH /projects/:id/steps/:stepId` → 200. `done: true` grava a data de hoje no fuso da pessoa; se já estava feito, mantém a
    data. `done: false` põe o passo no topo; se já estava aberto, mantém o lugar.
  - `PUT /projects/:id/steps/order` → 200. Se não forem exatamente os abertos: 409 `STEPS_CHANGED`, "A lista de passos mudou. Confira
    e tente de novo."
  - `DELETE /projects/:id/steps/:stepId` → 200.

- [ ] **Step 1: Testes e2e:**
  - `'the first open step is the next one'`: criar A, B, C → `steps` A, B, C; `nextStep.text` A; `openSteps` 3. Concluir A →
    `nextStep` B, `openSteps` 2, `doneSteps` 1. O `GET /projects` mostra os mesmos números.
  - `'reopening puts the step back on top'`: concluir A e B, reabrir B → abertos `['B', 'C']`.
  - `'stamps the day in the user time zone'`: relógio em `2026-12-24T03:30:00Z` → `doneOn: '2026-12-23'`; concluir de novo no dia
    seguinte → a data não muda.
  - `'reorders open steps only'`: `[C, A, B]` → essa ordem. Faltando um, com id de outro projeto ou com um passo feito → 409
    `STEPS_CHANGED` e nada muda. Id repetido → 400.
  - `'counts as progress'`: num projeto ativo, criar, editar, concluir, reabrir, ordenar e apagar gravam cada um o relógio em
    `progressAt`. Num projeto sem situação, `progressAt` continua nulo.
  - `'stops at 100 steps'`: 100 criados pelo Prisma; o próximo `POST` → 409 `PROJECT_STEPS_LIMIT`.
  - `"hides another user's steps"`: as quatro rotas com projeto alheio → 404. Passo do projeto X pela rota do projeto Y → 404.
  - Apagar o projeto apaga os passos (`prisma.projectStep.count()` → 0).
- [ ] **Step 2:** `pnpm test:e2e` → FAIL (404 nas rotas). Implementar. → PASS. Cada escrita é uma transação com `lockUser`, que
  confere o dono do projeto antes e grava `progressAt` com `updateMany({ where: { id, userId, stage: { not: null } } })`. Fim =
  maior `position` dos abertos + 1; topo = menor `position` dos abertos − 1.
- [ ] **Step 3:** Suíte completa → verde. **Commit** `feat(api): project steps`.

---

### Task 3: Formulário e página do projeto

**Files:**
- Create: `apps/web/src/features/projects/project-steps.tsx`
- Modify: `apps/web/src/features/projects/{api.ts,project-form.tsx,project-page.tsx}`, `apps/web/src/lib/{dates,labels}.ts`,
  `apps/web/src/components/ui/choice.tsx`
- Test: `apps/web/src/features/projects/project-steps.test.tsx`, `apps/web/src/features/projects/projects.test.tsx`

**Interfaces:**
- Consumes: Tarefas 1 e 2; `useMe`, `useFocusLanding`, `Menu`, `MenuItem`, `ConfirmSheet`, `InlineCreate`, `Select`, `Input`.
- Produces:
  - `api.ts`: `useCreateStep`, `useUpdateStep`, `useReorderSteps`, `useDeleteStep`, cada um recebendo `projectId`. Mesmo `scope`
    (`project-steps`), para sair um pedido por vez. No sucesso, gravam o detalhe no cache e invalidam `queryKeys.projects.list`; no
    erro, invalidam o detalhe.
  - `useAttentionZone(): string` em `api.ts`: fuso de `useMe`, ou o do navegador enquanto ele não chega.
  - `ProjectSteps({ project }: { project: ProjectDetail })`.
  - `shortDate(date: string): string` em `dates.ts` (`'2026-12-30'` → `'30/12/2026'`, cortando a string).
  - `PROJECT_STAGE_LABEL` em `labels.ts`: Ativo, Pausado, Concluído.
  - `InlineCreate` ganha `inputId?: string`.

- [ ] **Step 1: Testes do formulário** (`projects.test.tsx`):
  - Novo projeto só com nome envia `{ name: 'Faculdade', stage: 'ACTIVE' }`; meta, prazo e importante preenchidos vão como `goal`,
    `dueOn: '2026-12-30'` e `important: true`.
  - Editar envia sempre `goal`, `dueOn` (`null` se vazios) e `important`. Num projeto sem situação, o campo mostra "A classificar" e
    `stage` não é enviado enquanto ela não for escolhida; num já classificado, essa opção não existe.
- [ ] **Step 2: Testes da página** (`project-steps.test.tsx`):
  - Cabeçalho: ativo, importante e com prazo em 7 dias → "Ativo · Importante · Prazo: 30/12/2026 (vence em 7 dias)" e "Meta: Publicar a
    primeira versão". Prazo distante, ou projeto pausado → só a data. Sem situação → "A classificar".
  - O primeiro passo aberto, e só ele, traz "Próximo". Sem passos: "Nada na lista. Qual é o próximo passo?"
  - Clicar em "Feito: Testar no celular" envia `{ done: true }`; o foco vai para a linha do passo seguinte ou, se era o último, para o
    título "O que falta".
  - `'a double click completes one step'`: `userEvent.dblClick` com resposta atrasada → um `PATCH` só, e o segundo passo segue aberto.
  - `'keeps what is typed while the previous step is saving'`: digitar A e Enter com resposta atrasada, digitar B → o campo continua
    com B depois da resposta. Com erro 500 e o campo vazio, A volta ao campo e o aviso de erro aparece.
  - Menu: "Fazer primeiro", "Subir" e "Descer" enviam a ordem completa dos abertos; as duas primeiras ficam desativadas no primeiro
    passo e "Descer" no último. Resposta 409 → aviso com a mensagem da API e a lista recarregada.
  - "Editar" troca o texto por um campo com Salvar e Cancelar; Enter salva, Escape cancela, e o foco volta à linha.
  - "Apagar" pede confirmação ("Apagar este passo?") antes de enviar.
  - "Feito (7)" mostra 5 e o botão "Ver todos (7)". "Reabrir" envia `{ done: false }` e o foco vai para a linha reaberta. Nenhum
    carimbo aparece nessa parte (`queryByRole('img')` nulo).
- [ ] **Step 3:** `pnpm --filter @segundo-cerebro/web test` → FAIL. Implementar. → PASS.
  - Situação é um `Select`, porque o `SegmentedControl` fica fora do teclado quando nada está escolhido. Prazo é
    `Input type="date"`, com a dica "Opcional. O prazo da fase atual.". Importante é uma caixa de marcar com linha de 44 px.
  - O campo de novo passo limpa ao enviar e só devolve o texto se falhar com o campo vazio.
  - Linhas com `id="passo-<id>"` e `tabIndex={-1}`, para receber o foco sem que um segundo Enter conclua outro passo.
- [ ] **Step 4:** Suíte completa → verde. **Commit** `feat(web): project stage, goal and steps on the project page`.

---

### Task 4: Tela Projetos em grupos

**Files:**
- Create: `apps/web/src/features/projects/project-groups.tsx`
- Modify: `apps/web/src/features/projects/projects-screen.tsx`
- Test: `apps/web/src/features/projects/projects.test.tsx`

**Interfaces:**
- Consumes: `sortByAttention`, `projectAttention`, `attentionText`, `useAttentionZone`, `useUpdateProject`, `PROJECT_STAGE_LABEL`.
- Produces: `ProjectGroups({ projects }: { projects: Project[] })`; `ProjectRow` e `projectCounts` passam para este arquivo.

- [ ] **Step 1: Testes:**
  - `'groups the projects by stage'`: títulos nesta ordem, com a contagem: "A classificar (1)", "Ativos (2)", "Pausados (1)",
    "Concluídos (1)". Grupo vazio não aparece.
  - `'orders active projects by urgency and says why'`: um fixado sem motivo e um vencido há 3 dias → o vencido vem primeiro, com
    "Venceu há 3 dias". Sem motivo, nenhuma linha de motivo.
  - Linha ativa com 2 passos abertos e 3 feitos → "Próximo: Testar no celular" e "3 de 5 passos feitos · 2 para aplicar · 1 aplicado".
    Sem passos → "Sem próximo passo" e só a contagem de aprendizados. Todos feitos → "Sem próximo passo" e "5 de 5 passos feitos".
  - Pausados e concluídos: só nome e contagem de aprendizados. A classificar: nome, descrição e os três botões, sem alfinete.
  - `'classifies with one tap'`: "Marcar App de receitas como Ativo" envia `{ stage: 'ACTIVE' }`, avisa "App de receitas agora está em
    Ativos." e o foco vai para o próximo a classificar; no último, para a linha do próprio projeto no grupo novo.
  - 4 ativos → "4 ativos. Com até 3, fica mais fácil terminar."; 3 ativos → sem a frase.
  - Os testes atuais de alfinete, ordem e lista vazia continuam passando; a descrição sai da linha do projeto ativo.
- [ ] **Step 2:** `pnpm --filter @segundo-cerebro/web test` → FAIL. Implementar. → PASS. O motivo usa `text-danger` quando vencido,
  `text-warning` com prazo perto e `text-label-secondary` nos outros. O link de cada linha tem `id="projeto-<id>"`. No celular, os
  três botões descem para baixo do nome.
- [ ] **Step 3:** Suíte completa → verde. **Commit** `feat(web): projects grouped by stage and sorted by urgency`.

---

### Task 5: Garantia do portfólio, conferência visual e documentação

**Files:**
- Modify: `docs/DECISIONS.md`, `DESIGN.md`, `PRODUCT.md`, `CLAUDE.md`, `README.md`
- Test: `apps/api/test/portfolio.e2e-spec.ts`

- [ ] **Step 1: Teste** `'shows nothing about the progress of a project'`: projeto no portfólio com `goal: 'meta-privada'`,
  `dueOn: '2027-01-31'`, `important: true` e um passo `'passo-privado'` → `JSON.stringify` do `GET /portfolio` não contém
  `meta-privada`, `2027-01-31`, `passo-privado`, `stage`, `important` nem `progressAt`. Passa de primeira, porque é uma trava. Para
  provar que ela funciona, acrescentar `goal: true` ao `select` e ao mapper do portfólio, ver falhar e desfazer.
- [ ] **Step 2: Ver no navegador**, com `pnpm dev` e uma conta de teste no banco local, em 375 px e 1280 px, claro e escuro: lista com
  os quatro grupos, página do projeto e formulário. Incluir um passo de 200 caracteres sem espaços: quebra dentro da linha, sem
  rolagem horizontal. Conferir pelo teclado: classificar, concluir, reabrir e ordenar.
- [ ] **Step 3: Documentos.** ADR-014 (passos em vez de campo "próximo passo"; urgência calculada em `packages/shared`; por que a
  urgência vence o alfinete; `progressAt` só do servidor). `DESIGN.md`: grupos da lista e linha de passo. `PRODUCT.md`: fase 5,
  entrega 1. `CLAUDE.md`: mapa, e a regra de que passo feito não leva carimbo. `README.md`: uma linha em "O que já dá para fazer".
- [ ] **Step 4:** Suíte completa e `pnpm check:secrets` → verde. **Commit** `docs: project progress (ADR-014)`.

---

## Depois do plano (cada passo com o OK do Samuel)

1. Merge em `dev`.
2. `pnpm db:backup:online`, e só então merge em `main` e push, que publicam os dois projetos na Vercel. A tela de Projetos pode
   falhar por instantes se o site ficar pronto antes da API; se durar, publicar o site de novo depois dela.
3. O Samuel classifica os projetos reais pelo celular.
