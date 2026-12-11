# Segundo Cérebro, fase 1: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement **only your task** of this
> plan. Steps use checkbox (`- [ ]`) syntax. Each task runs in its own session; read the spec, the Global Constraints and
> your task, and stop when your task's last step is done.

**Goal:** aprendizados ligados a projetos com página própria, carimbo "aplicado" por projeto, contadores e gestão de
temas, no visual "Caderno creme" com a caderneta de carimbos.

**Architecture:** três modelos novos (`Learning`, `Project`, `LearningProject`) + `LearningTheme`, schemas zod em
`packages/shared`, dois módulos Nest (`projects`, `learnings`) no padrão controller → service → repository, e as telas no
web em `features/learnings`, `features/projects`, `features/settings` (temas). O visual entra primeiro como tokens e um
componente de carimbo; as telas usam os tokens.

**Tech Stack:** a mesma da fase 0 (pnpm, NestJS 11, Prisma 6, Postgres 5433, Next.js 16, React 19, Tailwind 4, TanStack
Query, Redux Toolkit, Vitest + MSW, Jest + supertest).

**Spec:** `docs/superpowers/specs/2026-12-11-fase-1-aprendizados-design.md`. Visual: contrato em
`apps/web/.impeccable/surfaces/src-app-app-aprendizados-page-tsx.md` e `PRODUCT.md`.

## Global Constraints

- Regras do `CLAUDE.md` do repo valem inteiras (portas 3100/3101/5433, nunca tocar no Routinely, migrations aditivas na 5433, sem LLM em testes, strict sem `any`).
- Branch `feat/<nome>` saído de `dev`; um commit por tarefa; **sem merge, sem remote, sem push**. Quem coordena faz o merge.
- UI em pt-BR; código e commits em inglês; commits terminam com a linha `Co-Authored-By` do modelo da sessão.
- Tipos de fonte e rótulos: `CLASS` Aula, `COURSE` Curso, `BOOK` Livro, `TALK` Palestra, `ARTICLE` Artigo, `OTHER` Outro.
- Status da ligação: `PLANNED` "quero aplicar", `APPLIED` "aplicado em [data]".
- Obrigatórios no cadastro: só `idea` e `sourceKind`.
- Visual: modo Operate; controles web padrão; a direção empresta só tipo, paleta, densidade e o gesto do carimbo. Nada de eyebrow/kicker acima de títulos, nada de barra lateral colorida em cartões, nada de emoji como ícone. Contraste AA nos temas claro e escuro, alvos ≥ 44 px no celular, `prefers-reduced-motion` respeitado.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` passam ao fim de cada tarefa.

## Review Focus

1. **Carimbo perto da meia-noite**: às 23:30 em Manaus (03:30 UTC do dia seguinte) o "aplicado hoje" grava a data de Manaus, não a UTC. Teste na Tarefa 2.
2. **Virada da semana**: "nesta semana" conta de segunda 00:00 a domingo 23:59 no fuso do usuário; um aprendizado de domingo 23:00 local não entra na semana seguinte. Teste na Tarefa 1.
3. **Ids de outro usuário** em `themeIds`/`projectIds`/rota de ligação: 404, nada ligado. Teste na Tarefa 2.
4. **Tema apagado** que estava em aprendizados: o aprendizado continua, só perde o tema. Teste na Tarefa 2.
5. **Texto longo** (ideia de 2000 caracteres, URL sem espaços) no celular: quebra dentro do cartão, sem rolagem horizontal. Classe `break-words`/`overflow-wrap:anywhere` na Tarefa 4 e captura de 375 px na Tarefa 6.

---

### Task 1: Schemas compartilhados e modelos do banco

**Modelo sugerido:** Sonnet.

**Files:**
- Create: `packages/shared/src/schemas/learning.ts`, `packages/shared/src/schemas/project.ts`, `packages/shared/src/week.ts`
- Modify: `packages/shared/src/index.ts`, `packages/shared/src/schemas/theme.ts` (extrair `normalizeName`, manter `normalizeThemeName` como alias)
- Modify: `apps/api/prisma/schema.prisma`; Create: `apps/api/prisma/migrations/<timestamp>_learnings_projects/migration.sql`
- Test: `packages/shared/src/schemas/learning.test.ts`, `packages/shared/src/schemas/project.test.ts`, `packages/shared/src/week.test.ts`

**Interfaces (Produces):**
- `SOURCE_KINDS`, `SourceKind`; `LINK_STATUSES = ['PLANNED','APPLIED']`, `LinkStatus`; `localDateSchema` (`YYYY-MM-DD`).
- `createLearningSchema {sourceKind, idea: trim 1..2000, sourceTitle?: trim 1..120, howToApply?: trim 1..2000, themeIds?: uuid[] ≤10, projectIds?: uuid[] ≤10}` (projetos entram como `PLANNED`); `updateLearningSchema` = os mesmos campos opcionais, ao menos um; `sourceTitle`/`howToApply` aceitam `null` para limpar; `themeIds` substitui o conjunto.
- `learningLinkSchema {projectId, projectName, status, appliedAt: localDate | null}`; `learningSchema {id, number, sourceKind, sourceTitle|null, idea, howToApply|null, themes: {id,name,color}[], projects: learningLinkSchema[], createdAt, updatedAt}`.
- `setLinkSchema {status, appliedAt?: localDate}` (data futura é checada na API, com o fuso).
- `learningFiltersSchema {theme?: uuid, project?: uuid, status?: 'PLANNED'|'APPLIED'|'NONE'}` (APPLIED = tem ligação aplicada; PLANNED = tem ligação planejada; NONE = sem ligações).
- `learningStatsSchema {total, applied, appliedPercent, thisWeek}`; `appliedPercent(applied: number, total: number): number` (arredonda; 0 quando total = 0).
- `createProjectSchema {name: trim 1..60, description?: trim 1..280, url?: http(s) ≤300}`, `updateProjectSchema` (parcial, ≥1; `description`/`url` aceitam `null`), `projectSchema {id, name, description|null, url|null, plannedCount, appliedCount, createdAt}`, `projectDetailSchema = projectSchema & {items: {learning: {id, number, idea, sourceKind, sourceTitle|null}, status, appliedAt|null}[]}`.
- `normalizeName(name: string): string` (trim + `toLocaleLowerCase('pt-BR')`).
- `localToday(timeZone: string, now: Date): string` e `localWeekRange(timeZone: string, now: Date): { start: Date; end: Date }` (segunda 00:00 local até a próxima segunda 00:00 local, em UTC).
- Prisma: `User.learningSeq Int @default(0)`; `Learning {id, userId, number, sourceKind SourceKind, sourceTitle?, idea, howToApply?, createdAt, updatedAt; @@unique([userId, number])}`; `LearningTheme {learningId, themeId; @@id([learningId, themeId])}`; `Project {id, userId, name, nameKey, description?, url?, createdAt; @@unique([userId, nameKey])}`; `LearningProject {learningId, projectId, status LinkStatus @default(PLANNED), appliedAt DateTime? @db.Date, createdAt; @@id([learningId, projectId])}`; todas as relações com `onDelete: Cascade`.

- [ ] **Step 1:** `git switch dev && git switch -c feat/learning-schemas`.
- [ ] **Step 2: Testes** (`week.test.ts`, `learning.test.ts`, `project.test.ts`):

```ts
// America/Manaus = UTC-4
expect(localToday('America/Manaus', new Date('2026-12-12T03:30:00Z'))).toBe('2026-12-11');
const w = localWeekRange('America/Manaus', new Date('2026-12-13T23:00:00-04:00')); // domingo
expect(w.start.toISOString()).toBe('2026-12-07T04:00:00.000Z');
expect(w.end.toISOString()).toBe('2026-12-14T04:00:00.000Z');
expect(localWeekRange('America/Manaus', new Date('2026-12-14T00:30:00-04:00')).start.toISOString()).toBe('2026-12-14T04:00:00.000Z');
expect(createLearningSchema.safeParse({ sourceKind: 'CLASS', idea: '  ' }).success).toBe(false);
expect(createLearningSchema.parse({ sourceKind: 'CLASS', idea: ' Índices ' })).toEqual({ sourceKind: 'CLASS', idea: 'Índices' });
expect(createLearningSchema.safeParse({ sourceKind: 'CLASS', idea: 'x'.repeat(2001) }).success).toBe(false);
expect(updateLearningSchema.safeParse({}).success).toBe(false);
expect(updateLearningSchema.parse({ howToApply: null })).toEqual({ howToApply: null });
expect(createProjectSchema.safeParse({ name: 'Routinely', url: 'javascript:alert(1)' }).success).toBe(false);
expect(createProjectSchema.safeParse({ name: 'Routinely', url: 'https://github.com/x/routinely' }).success).toBe(true);
expect(appliedPercent(3, 8)).toBe(38);
expect(appliedPercent(0, 0)).toBe(0);
expect(setLinkSchema.safeParse({ status: 'APPLIED', appliedAt: '2026-13-01' }).success).toBe(false);
```

- [ ] **Step 3:** Rodar `pnpm --filter @segundo-cerebro/shared test` → FAIL; implementar; → PASS. Usar `Intl.DateTimeFormat` com `timeZone` (sem nova dependência).
- [ ] **Step 4:** Modelos Prisma e migration aditiva contra a 5433 (conferir a URL antes). `pnpm --filter @segundo-cerebro/shared build`.
- [ ] **Step 5:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` → verde.
- [ ] **Step 6: Commit** `feat(shared): learning and project schemas, week helpers and tables`.

---

### Task 2: API de projetos e aprendizados

**Modelo sugerido:** Opus (numeração sem repetição, fuso, filtros, isolamento entre usuários).

**Files:**
- Create: `apps/api/src/projects/{projects.module,projects.controller,projects.service,projects.repository,projects.mapper}.ts`, `apps/api/src/learnings/{learnings.module,learnings.controller,learnings.service,learnings.repository,learnings.mapper}.ts`
- Modify: `apps/api/src/app.module.ts`
- Test: `apps/api/src/learnings/learnings.service.spec.ts`, `apps/api/test/projects.e2e-spec.ts`, `apps/api/test/learnings.e2e-spec.ts`

**Interfaces:**
- Consumes: Tarefa 1 inteira; `registerAndLogin`, `agentFor`, `resetDatabase` de `test/test-app.ts`; `AppError` (`AppError.conflict(code, msg)`, `AppError.notFound` ou equivalente existente); `Clock` de `src/common/clock.ts` para "agora" (testável).
- Produces (rotas, sem prefixo global):
  - `GET /projects` → `Project[]` (nome A→Z, pt-BR); `POST /projects` → 201; `GET /projects/:id` → `ProjectDetail` (itens: planejados primeiro por `createdAt` desc, depois aplicados por `appliedAt` desc); `PATCH /projects/:id`; `DELETE /projects/:id` → 204. Erro `PROJECT_NAME_TAKEN` 409.
  - `GET /learnings?theme&project&status` → `Learning[]` (`number` desc); `GET /learnings/stats` → `LearningStats`; `POST /learnings` → 201; `GET/PATCH/DELETE /learnings/:id`; `PUT /learnings/:id/projects/:projectId` (`SetLinkInput`) → `Learning`; `DELETE /learnings/:id/projects/:projectId` → `Learning`. Erro `APPLIED_DATE_IN_FUTURE` 400. Id alheio (aprendizado, tema, projeto) → 404 `NOT_FOUND`.
  - `number`: no `POST`, numa transação, `UPDATE "User" SET learningSeq = learningSeq + 1 ... RETURNING` e usa o valor; nunca reaproveita.
  - `APPLIED` sem `appliedAt` → `localToday(user.timezone, clock.now())`; `PLANNED` zera `appliedAt`.

- [ ] **Step 1:** `git switch dev && git switch -c feat/learnings-api` (depois do merge da Tarefa 1).
- [ ] **Step 2: Testes e2e** (`projects.e2e-spec.ts`):
  - cria `Routinely` → 201; `' routinely '` → 409 `PROJECT_NAME_TAKEN`; segundo usuário não vê nem edita (404).
  - `GET /projects/:id` mostra `plannedCount`/`appliedCount` e itens na ordem definida.
  - apagar projeto apaga as ligações; o aprendizado continua.
- [ ] **Step 3: Testes e2e** (`learnings.e2e-spec.ts`):
  - cria só com `{sourceKind:'CLASS', idea:'Índices'}` → 201, `number: 1`; o segundo → 2; apaga o 2 e cria outro → 3.
  - `themeIds` e `projectIds` de outro usuário → 404 e nada criado.
  - `PUT .../projects/:p {status:'APPLIED'}` com relógio em `2026-12-12T03:30:00Z` e usuário em `America/Manaus` → `appliedAt: '2026-12-11'`.
  - `appliedAt` no futuro (no fuso do usuário) → 400 `APPLIED_DATE_IN_FUTURE`; `PLANNED` depois de `APPLIED` → `appliedAt: null`.
  - filtros `theme`, `project`, `status=APPLIED|PLANNED|NONE` combinam (E).
  - `GET /learnings/stats`: total, aplicados (com ≥1 `APPLIED`), `appliedPercent` e `thisWeek` pela semana local.
  - apagar um tema usado: o aprendizado continua, sem o tema.
- [ ] **Step 4:** Rodar → FAIL. Implementar os módulos (repository sempre com `userId` no `where`; o relógio injetado vem do `Clock` existente ou de um provider equivalente sobrescrito no teste). Rodar → PASS.
- [ ] **Step 5:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` → verde.
- [ ] **Step 6: Commit** `feat(api): learnings and projects with per-project applied stamps`.

---

### Task 3: Fundação visual "Caderno creme" e carimbo

**Modelo sugerido:** Opus (decisões de design; usa a skill `impeccable`).

**Files:**
- Modify: `apps/web/src/app/globals.css` (tokens claro e escuro), `apps/web/src/app/layout.tsx` (fontes), `apps/web/src/components/shell/{app-shell,nav-links}.tsx`, `apps/web/src/components/ui/*` (só o que a nova paleta exigir), `apps/web/src/components/ui/icon.tsx` (ícone `folder` ou equivalente para Projetos)
- Create: `apps/web/src/app/fonts/<serifa>*.woff2`, `apps/web/src/components/ui/stamp.tsx`, `apps/web/src/components/ui/catalog-number.tsx`
- Test: `apps/web/src/components/ui/stamp.test.tsx`, `apps/web/src/components/shell/nav-links.test.tsx` (atualizado)

**Interfaces (Produces):**
- Tokens CSS: `--paper`, `--paper-raised`, `--ink`, `--ink-muted`, `--rule`, `--stamp` (terracotta), `--stamp-ink-on`, `--focus`, e `--theme-<cor>` para as 8 cores de `THEME_COLORS`, todos com par escuro em `:root[data-theme='dark']`.
- `<Stamp date="2026-12-11" project="Routinely" size?="sm"|"md" animate?: boolean />`: SVG com "APLICADO" e a data no formato `11 DEZ 26`, `aria-label="Aplicado em 11 de dezembro de 2026 no Routinely"`; animação de assentar só quando `animate` e sem `prefers-reduced-motion`.
- `<CatalogNumber value={24} />` → `nº 024` (números tabulares).
- `DESTINATIONS` = Aprendizados, Projetos (`/projetos`), Jardim, Portfólio, Ajustes.

- [ ] **Step 1:** `git switch dev && git switch -c feat/notebook-visual`.
- [ ] **Step 2:** Invocar a skill `impeccable` com o contrato da superfície; escolher a serifa de leitura (não Fraunces nem outra da lista de padrões dela) e baixar com `impeccable font-fetch`.
- [ ] **Step 3: Testes**: `stamp.test.tsx` (texto `11 DEZ 26`, `aria-label` completo, sem classe de animação quando `matchMedia('(prefers-reduced-motion: reduce)')` é verdadeiro); `nav-links.test.tsx` com os 5 destinos na ordem.
- [ ] **Step 4:** Implementar tokens, fontes, `Stamp`, `CatalogNumber`, navegação. Criar `app/(app)/projetos/page.tsx` com o `ComingSoon` temporário (a Tarefa 5 troca).
- [ ] **Step 5:** Conferir contraste AA de `--ink`, `--ink-muted` e do texto do carimbo nos dois temas (anotar as razões no commit). Rodar `impeccable detect` nos arquivos alterados e corrigir o que for mecânico.
- [ ] **Step 6:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build` → verde. Prints de login, Aprendizados (vazio) e Ajustes em 1440 px e 375 px, claro e escuro, em `docs/screenshots/fase-1/visual/`.
- [ ] **Step 7: Commit** `feat(web): notebook visual tokens, serif face and stamp component`.

---

### Task 4: Tela de Aprendizados (lista, registrar, detalhe)

**Modelo sugerido:** Sonnet.

**Files:**
- Create: `apps/web/src/features/learnings/{api.ts,learnings-screen.tsx,learning-form.tsx,learning-item.tsx,learning-detail.tsx,filters.tsx,stats-row.tsx,learnings.test.tsx}`, `apps/web/src/app/(app)/aprendizados/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/aprendizados/page.tsx`, `apps/web/src/lib/query-client.ts`, `apps/web/src/lib/labels.ts` (ou criar), `apps/web/src/lib/store/ui-slice.ts` (painel/rascunho do formulário, filtros)

**Interfaces:**
- Consumes: Tarefa 1 (schemas), Tarefa 2 (rotas), Tarefa 3 (`Stamp`, `CatalogNumber`, tokens). Temas: `GET/POST /themes`.
- Produces: `queryKeys.learnings {all, list(filters), detail(id), stats}`, `queryKeys.projects {all, list, detail(id)}`; hooks `useLearnings(filters)`, `useLearning(id)`, `useLearningStats()`, `useCreateLearning()`, `useUpdateLearning()`, `useDeleteLearning()`, `useSetLink()`, `useRemoveLink()`, `useProjects()`, `useCreateProject()` (a Tarefa 5 reusa os de projeto); `SOURCE_KIND_LABEL`, `LINK_STATUS_LABEL`.

- [ ] **Step 1:** `git switch dev && git switch -c feat/learnings-screen`.
- [ ] **Step 2: Testes** (`learnings.test.tsx`, MSW):
  - lista mostra `nº 002` antes de `nº 001`, fonte "Aula · Banco de Dados, aula 7", carimbo do projeto aplicado e "quero aplicar" do planejado.
  - contadores: `24`, `9`, `38%`, `3` vindos de `/learnings/stats`.
  - registrar com só a ideia envia `{sourceKind:'CLASS', idea}` (Aula é o padrão) e o item aparece; ideia vazia mostra erro e não envia.
  - criar tema na hora (`POST /themes`) e já marcá-lo no formulário.
  - no detalhe, "Apliquei" em um projeto envia `PUT .../projects/:id {status:'APPLIED'}` e mostra o carimbo; "Desfazer" envia `{status:'PLANNED'}`.
  - trocar a data do carimbo para `2026-12-01` envia `{status:'APPLIED', appliedAt:'2026-12-01'}`; o seletor de data não oferece dias depois de hoje.
  - filtro por tema muda a query para `?theme=<id>`.
  - estado vazio: "Nenhum aprendizado ainda" com o botão "Registrar o primeiro".
- [ ] **Step 3:** Rodar → FAIL; implementar. No celular (<768 px) o formulário é uma folha com tipo de fonte + ideia e "Mais detalhes" recolhido; no computador, painel lateral aberto. Botão "Registrar" alcançável pelo polegar no celular. Textos longos com `overflow-wrap:anywhere`. Rodar → PASS.
- [ ] **Step 4:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` → verde.
- [ ] **Step 5: Commit** `feat(web): learnings list, quick capture and stamp on apply`.

---

### Task 5: Projetos e gestão de temas

**Modelo sugerido:** Sonnet.

**Files:**
- Create: `apps/web/src/features/projects/{projects-screen.tsx,project-page.tsx,project-form.tsx,projects.test.tsx}`, `apps/web/src/app/(app)/projetos/[id]/page.tsx`, `apps/web/src/features/settings/{themes-section.tsx,themes.test.tsx}`
- Modify: `apps/web/src/app/(app)/projetos/page.tsx`, `apps/web/src/features/settings/settings-screen.tsx`, `apps/web/src/features/learnings/api.ts` (só se faltar hook de projeto)

**Interfaces:**
- Consumes: hooks e `queryKeys` da Tarefa 4; `Stamp`, `CatalogNumber` da Tarefa 3; rotas de projetos da Tarefa 2; `GET/POST/PATCH/DELETE /themes`.
- Produces: `useProject(id)`, `useUpdateProject()`, `useDeleteProject()`, `useThemes()`, `useUpdateTheme()`, `useDeleteTheme()`.

- [ ] **Step 1:** `git switch dev && git switch -c feat/projects-themes`.
- [ ] **Step 2: Testes**:
  - `/projetos`: item mostra "3 para aplicar · 5 aplicados"; "Novo projeto" cria; nome repetido mostra "Você já tem um projeto com esse nome.".
  - página do projeto: seções "Quero aplicar" e "Aplicado"; "Apliquei" numa linha planejada envia o `PUT` e a linha passa para "Aplicado" com carimbo.
  - apagar projeto com 5 carimbos pede confirmação "Apagar Routinely? 5 carimbos somem junto." e só então envia o `DELETE`.
  - Ajustes > Temas: lista, renomear, trocar cor (8 opções com nome acessível), apagar com confirmação.
- [ ] **Step 3:** Rodar → FAIL; implementar; → PASS.
- [ ] **Step 4:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` → verde.
- [ ] **Step 5: Commit** `feat(web): project pages and theme management`.

---

### Task 6: Revisão final do Impeccable, DESIGN.md e documentação

**Modelo sugerido:** Opus (julgamento de design e revisão).

**Files:**
- Create: `DESIGN.md`, `.impeccable/design.json` (pelo documentador do Impeccable)
- Modify: `docs/DECISIONS.md` (ADR-004 modelo aprendizado/projeto/ligação; ADR-005 visual "Caderno creme" com carimbo), `CLAUDE.md` (mapa e fase atual), `README.md` (o que já dá para fazer)
- Código: só correções apontadas pela revisão.

- [ ] **Step 1:** `git switch dev && git switch -c chore/phase-1-finish`.
- [ ] **Step 2:** Com dados de exemplo locais (criar pela API no banco `segundo_cerebro`, rotulados como exemplo; um aprendizado com ideia de 2000 caracteres e uma URL longa), seguir a etapa 7 de `new-work.md` da skill `impeccable`: `impeccable first-viewport` em `/aprendizados` e `/projetos/<id>` (desktop e 375 px, claro e escuro), `impeccable detect --json`, e o revisor `impeccable-finish-reviewer` com o contrato da superfície.
- [ ] **Step 3:** Aplicar a disposição do revisor (no máximo uma rodada de correção sem o Samuel; o que sobrar vai no relatório).
- [ ] **Step 4:** Documentador do Impeccable escreve `DESIGN.md` e `.impeccable/design.json`; escrever ADR-004, ADR-005, atualizar `CLAUDE.md` e `README.md`.
- [ ] **Step 5:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` → verde; apagar os dados de exemplo do banco de dev.
- [ ] **Step 6: Commit** `docs: phase 1 design system, ADRs and review fixes`.
