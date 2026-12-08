# Segundo Cérebro, fase 0: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement **only your task** of this
> plan. Steps use checkbox (`- [ ]`) syntax for tracking. Each task runs in its own session; read the spec, the Global
> Constraints and your task, and stop when your task's last step is done.

**Goal:** um monorepo `segundo-cerebro` que sobe localmente com login, barra lateral com três seções vazias, Ajustes e a
API de temas, copiado da base do Routinely sem nada específico dele.

**Architecture:** cópia seletiva do Routinely (`~/Desktop/myarchives/studies/github/routinely`, só leitura): pnpm
monorepo com `packages/shared` (zod), `apps/api` (NestJS 11 + Prisma 6, Postgres local na 5433) e `apps/web` (Next.js
16 App Router). Cada tarefa copia os arquivos do Routinely, remove o que é de rotina e ajusta nomes, portas e textos.

**Tech Stack:** Node 22, pnpm (mesma versão do `packageManager` do Routinely), TypeScript strict, zod, NestJS 11,
Prisma 6, Postgres 16 (Docker), Next.js 16, React 19, Tailwind 4, TanStack Query, Redux Toolkit, Jest + supertest,
Vitest + MSW.

**Spec:** `~/Desktop/myarchives/studies/github/ideias-claude/specs/2026-12-08-segundo-cerebro-fase-0-design.md`
(a Tarefa 1 copia spec e plano para `docs/superpowers/` do repositório novo).

## Global Constraints

- Repositório: `~/Desktop/myarchives/studies/github/segundo-cerebro`. Pacotes `@segundo-cerebro/shared`, `@segundo-cerebro/api`, `@segundo-cerebro/web`.
- Portas: web **3100**, API **3101**, Postgres **5433** (`docker compose` próprio, volume `segundo-cerebro-db`). Nenhum padrão pode cair em 3000, 3001 ou 5432.
- Bancos: `segundo_cerebro` (dev) e `segundo_cerebro_test` (e2e), usuário/senha `segundo`/`segundo`.
- **Nunca** ler, copiar ou usar `routinely/.env`, nem conectar em Supabase. **Nunca** alterar nada dentro de `routinely/`. **Nunca** `docker compose down -v`. Não mexer no container `routinely-db-1`.
- `GEMINI_API_KEY` fica vazio no `.env` local; nenhum teste chama um LLM real (`FakeLlmProvider`).
- TypeScript strict, sem `any`. Schemas zod em `packages/shared` são a fonte única de DTOs.
- TanStack Query = dados do servidor; Redux Toolkit = estado de UI.
- UI em pt-BR; código, nomes e commits em inglês; Conventional Commits; commit message termina com `Co-Authored-By: Claude <noreply@anthropic.com>` (ou a linha de atribuição que a sessão receber).
- Migrations só aditivas e escritas contra o Postgres local da 5433.
- Git: só local, sem `remote`, sem push. Cada tarefa trabalha num branch `feat/<nome>` saído de `dev` e **não** faz merge: quem coordena revisa, faz merge em `dev` e apaga o branch.
- Uma tarefa só termina com `pnpm lint && pnpm typecheck && pnpm test` (e `pnpm test:e2e` a partir da Tarefa 2, `pnpm build` a partir da Tarefa 2) passando.

## Review Focus

1. **Rodar junto com o Routinely**: com o Routinely ligado em 3000/3001/5432, `pnpm dev` aqui sobe em 3100/3101/5433 sem erro de porta. Coberto por `env.spec.ts` (padrões) na Tarefa 2 e pela verificação manual da Tarefa 5.
2. **Login atrás do proxy do Next em porta não padrão**: o cookie de sessão emitido pela API (3101) via proxy `/api/*` do web (3100) volta nas próximas requisições. Coberto pelo `api-proxy.test.ts` adaptado (Tarefa 4) e pelo e2e de auth (Tarefa 2).
3. **Nome de tema repetido com maiúsculas/espaços** (`" Leitura "` × `"leitura"`): deve dar 409 `THEME_NAME_TAKEN`, não duplicar. Teste na Tarefa 3.
4. **Tema de outro usuário**: PATCH/DELETE em id alheio responde 404, nunca altera. Teste na Tarefa 3.
5. **E-mail já cadastrado / fuso inválido em Ajustes**: 409 com mensagem em pt-BR no cadastro; 400 `VALIDATION_ERROR` para fuso que não é IANA. Testes na Tarefa 2.

---

### Task 1: Esqueleto do monorepo e `packages/shared`

**Modelo sugerido:** Sonnet (cópia e limpeza de configuração; pouca lógica).

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc*`/`.prettierignore` (os que o Routinely tiver), `.gitignore` (inclui `.env`, `backups/`, `node_modules`, `dist`, `.next`), `.husky/pre-commit`, `scripts/check-secrets.mjs`, `.env.example`, `docker-compose.yml`, `.github/workflows/ci.yml`
- Create: `packages/shared/{package.json,tsconfig*.json,vitest.config.*}`, `packages/shared/src/{index.ts,time.ts,schemas/auth.ts,schemas/common.ts,schemas/user.ts,schemas/theme.ts}`
- Test: `packages/shared/src/schemas/theme.test.ts`, `packages/shared/src/time.test.ts` (só as funções mantidas)
- Create: `docs/superpowers/specs/2026-12-08-segundo-cerebro-fase-0-design.md` e `docs/superpowers/plans/2026-12-08-segundo-cerebro-fase-0.md` (cópias de `ideias-claude/`)

**Interfaces:**
- Produces (shared):
  - `THEME_COLORS = ['indigo','blue','teal','green','amber','orange','rose','violet'] as const`, `ThemeColor`
  - `themeNameSchema` (string, `trim`, 1..40), `createThemeSchema {name, color}`, `updateThemeSchema` (parcial, ao menos um campo), `themeSchema {id: uuid, name, color, createdAt: ISO string}`, tipos `Theme`, `CreateThemeInput`, `UpdateThemeInput`
  - `normalizeThemeName(name: string): string` → `trim` + `toLocaleLowerCase('pt-BR')` (usado pela API para unicidade)
  - `userSchema {id, name, email, timezone}`, `updateMeSchema {name?, timezone?}` (timezone validado por `isValidTimeZone`), tipos `User`, `UpdateMeInput`
  - auth: os mesmos schemas de registro/login do Routinely, sem nada de demo
  - `isValidTimeZone`, `DEFAULT_TIMEZONE` (de `time.ts`; descarte as funções de semana/grade/blocos)
  - `errorResponseSchema`/códigos de erro comuns de `schemas/common.ts`

- [ ] **Step 1:** `mkdir` do repositório, `git init -b main`, commit vazio inicial `chore: initial commit`, `git switch -c dev`, `git switch -c feat/scaffold`.
- [ ] **Step 2:** Copiar os arquivos de raiz do Routinely, trocando `routinely` → `segundo-cerebro` em nomes, filtros (`--filter @segundo-cerebro/shared`) e textos. Remover scripts `eval:ai`, `demo:reset`, `api-token`. Adicionar `"db:backup": "node scripts/db-backup.mjs"` só na Tarefa 5 (não aqui).
- [ ] **Step 3:** `docker-compose.yml` só com `db` (postgres:16-alpine, `POSTGRES_USER/PASSWORD=segundo`, `POSTGRES_DB=segundo_cerebro`, porta `5433:5432`, volume `segundo-cerebro-db`, healthcheck igual ao do Routinely, container `name` sem prefixo `routinely`). `.env.example` com `DATABASE_URL=postgresql://segundo:segundo@localhost:5433/segundo_cerebro?schema=public`, `DIRECT_URL` igual, `PORT=3101`, `CORS_ORIGINS=http://localhost:3100`, `API_URL=http://localhost:3101`, `GEMINI_API_KEY=`, e as demais variáveis de auth que o Routinely exige (segredos de JWT com valor de exemplo). Criar `.env` local copiando `.env.example` (não versionado).
- [ ] **Step 4:** `ci.yml`: um job com Postgres de serviço na 5433, `pnpm install --frozen-lockfile`, lint, typecheck, test, test:e2e, build. Sem deploy.
- [ ] **Step 5: Escrever os testes de `theme.test.ts`**

```ts
expect(createThemeSchema.parse({ name: '  Leitura  ', color: 'teal' })).toEqual({ name: 'Leitura', color: 'teal' });
expect(createThemeSchema.safeParse({ name: '   ', color: 'teal' }).success).toBe(false);
expect(createThemeSchema.safeParse({ name: 'x'.repeat(41), color: 'teal' }).success).toBe(false);
expect(createThemeSchema.safeParse({ name: 'Leitura', color: '#ff0000' }).success).toBe(false);
expect(updateThemeSchema.safeParse({}).success).toBe(false);
expect(normalizeThemeName('  Álgebra ')).toBe('álgebra');
expect(updateMeSchema.safeParse({ timezone: 'Mars/Base' }).success).toBe(false);
expect(updateMeSchema.parse({ timezone: 'America/Manaus' })).toEqual({ timezone: 'America/Manaus' });
```

- [ ] **Step 6:** Rodar `pnpm --filter @segundo-cerebro/shared test` → FAIL (módulo não existe). Implementar os schemas. Rodar de novo → PASS.
- [ ] **Step 7:** `pnpm install`, `docker compose up -d db`, `pnpm lint && pnpm typecheck && pnpm test` → tudo verde (só o shared tem testes ainda; os apps entram nas próximas tarefas).
- [ ] **Step 8: Commit** `chore: scaffold monorepo and shared schemas` em `feat/scaffold`.

---

### Task 2: API base (auth, usuários, IA, saúde)

**Modelo sugerido:** Opus (muitos arquivos interligados: auth com refresh token, guards, env, e2e; um erro aqui contamina tudo).

**Files:**
- Create (copiados e limpos de `routinely/apps/api`): `apps/api/{package.json,tsconfig*.json,nest-cli.json,Dockerfile,jest.config.ts}`, `src/{main.ts,setup-app.ts,app.module.ts}`, `src/auth/*` (sem endpoint/serviço de demo), `src/users/{users.module.ts,users.repository.ts}`, `src/common/*`, `src/config/{config.module.ts,env.ts}`, `src/health/*`, `src/prisma/*`, `src/ai/{llm-provider.ts,llm-client.ts,parse-structured.ts,prompt-loader.ts,providers/*,ai.module.ts}`, `src/testing/{fake-llm-provider.ts,jest-setup.ts}`
- Create: `src/users/{users.controller.ts,users.service.ts}` (novo `PATCH /users/me`)
- Create: `prisma/schema.prisma`, `prisma/migrations/<timestamp>_init/migration.sql`
- Test: `src/config/env.spec.ts`, `src/auth/rate-limiter.spec.ts`, `src/common/all-exceptions.filter.spec.ts`, `src/ai/{llm-client,parse-structured,prompt-loader}.spec.ts` (adaptados), `test/{jest-e2e.config.ts,global-setup.ts,test-app.ts,test-env.ts,auth.e2e-spec.ts,users.e2e-spec.ts}`

**Interfaces:**
- Consumes: schemas da Tarefa 1 (`userSchema`, `updateMeSchema`, auth).
- Produces:
  - Rotas: `GET /health`, `GET /auth/config`, `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` → `User`, `PATCH /users/me` (body `UpdateMeInput`) → `User`. Prefixo global igual ao do Routinely.
  - Prisma: `User {id uuid, name, email unique, passwordHash, timezone String @default("America/Manaus"), createdAt}`, `RefreshToken` igual ao do Routinely. Sem `isDemo`, `scheduleChangedAt`, `Preferences`, `AiUsage`, `ApiToken`.
  - Decorators/guards reaproveitáveis: `@Public()`, `@CurrentUser()`, `JwtAuthGuard` global, `ZodValidationPipe`, `AppError(code, message, status=400)`.
  - `test/test-app.ts`: helper que cria app e um usuário logado (`registerAndLogin(agent)`), usado pela Tarefa 3.

- [ ] **Step 1:** `git switch dev && git switch -c feat/api-base` (depois do merge da Tarefa 1).
- [ ] **Step 2: Testes de `env.spec.ts`**: com só `DATABASE_URL` definido, `PORT === 3101` e `CORS_ORIGINS` igual a `['http://localhost:3100']`; sem `DATABASE_URL` lança erro; `GEMINI_API_KEY='   '` vira `undefined`. Remover do `env.ts` tudo de planejamento, demo, cota de IA, `DEFAULT_USER_ID`/`SEED_USER_ID`.
- [ ] **Step 3:** Copiar os módulos listados, remover referências a módulos fora da lista, ajustar imports para `@segundo-cerebro/shared`. `pnpm --filter @segundo-cerebro/api typecheck` → limpo.
- [ ] **Step 4:** Escrever `schema.prisma` e gerar a migration inicial com `prisma migrate dev --name init` contra `DATABASE_URL` da 5433 (conferir que a URL contém `:5433/segundo_cerebro` antes de rodar).
- [ ] **Step 5: e2e** (`test-env.ts` aponta para `segundo_cerebro_test` na 5433; `global-setup.ts` cria o banco e aplica migrations):
  - `auth.e2e-spec.ts`: adaptar o do Routinely sem os casos de demo; manter cadastro, login, refresh com rotação, logout, rate limit; **e-mail repetido → 409 com mensagem em pt-BR**.
  - `users.e2e-spec.ts`: `PATCH /users/me {name:'Samuel', timezone:'America/Sao_Paulo'}` → 200 e `GET /auth/me` reflete; `{timezone:'Mars/Base'}` → 400 `VALIDATION_ERROR`; sem cookie → 401.
- [ ] **Step 6:** Implementar `UsersController`/`UsersService.updateMe(userId, input): Promise<User>`. Rodar `pnpm test && pnpm test:e2e` → PASS.
- [ ] **Step 7:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` → verde. `pnpm --filter @segundo-cerebro/api dev` sobe e `curl localhost:3101/<prefixo>/health` → 200.
- [ ] **Step 8: Commit** `feat(api): auth, users and AI base copied from Routinely`.

---

### Task 3: Temas (modelo + API)

**Modelo sugerido:** Sonnet (CRUD seguindo o padrão já existente).

**Files:**
- Modify: `apps/api/prisma/schema.prisma` (model `Theme`), Create: `prisma/migrations/<timestamp>_themes/migration.sql`
- Create: `apps/api/src/themes/{themes.module.ts,themes.controller.ts,themes.service.ts,themes.repository.ts,themes.mapper.ts}`
- Modify: `apps/api/src/app.module.ts`
- Test: `apps/api/test/themes.e2e-spec.ts`, `apps/api/src/themes/themes.service.spec.ts`

**Interfaces:**
- Consumes: `createThemeSchema`, `updateThemeSchema`, `themeSchema`, `normalizeThemeName` (Tarefa 1); `registerAndLogin`, `@CurrentUser()`, `AppError` (Tarefa 2).
- Produces: `Theme {id, userId, name, nameKey, color, createdAt}` com `@@unique([userId, nameKey])` (`nameKey = normalizeThemeName(name)`); rotas `GET /themes` → `Theme[]` ordenado por nome; `POST /themes` → 201 `Theme`; `PATCH /themes/:id` → `Theme`; `DELETE /themes/:id` → 204. Erros: `THEME_NAME_TAKEN` (409), `NOT_FOUND` (404). Futuras tabelas `*Theme` vão referenciar `Theme.id` com `onDelete: Cascade`.

- [ ] **Step 1:** `git switch dev && git switch -c feat/themes` (depois do merge da Tarefa 2).
- [ ] **Step 2: Escrever `themes.e2e-spec.ts`**:
  - cria `{name:'Leitura', color:'teal'}` → 201; `GET` lista 1.
  - cria `{name:' leitura ', color:'amber'}` → 409 `THEME_NAME_TAKEN`.
  - renomeia para `'Leitura '` o próprio tema → 200 (não conflita consigo mesmo).
  - cor `'#ff0000'` → 400.
  - segundo usuário: `GET` vazio; `PATCH`/`DELETE` no id do primeiro → 404 e o tema continua lá.
  - `DELETE` → 204 e some da lista.
- [ ] **Step 3:** Rodar → FAIL (rota inexistente).
- [ ] **Step 4:** Migration aditiva (escrever o SQL ou `migrate dev --create-only` contra a 5433 e revisar), módulo, repository (`where: { id, userId }` em toda leitura/escrita), service traduzindo `P2002` em `THEME_NAME_TAKEN`.
- [ ] **Step 5:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` → verde.
- [ ] **Step 6: Commit** `feat(api): themes shared by all sections`.

---

### Task 4: Web base (moldura, login, seções, Ajustes)

**Modelo sugerido:** Sonnet (cópia e limpeza grande, mas o padrão está pronto no Routinely).

**Files:**
- Create (copiados e limpos de `routinely/apps/web`): `apps/web/{package.json,next.config.*,tsconfig.json,postcss.config.*,vitest.config.*,eslint.config.*,AGENTS.md}`, `src/app/{layout.tsx,providers.tsx,error.tsx,not-found.tsx,globals.css,fonts/*,api/[...path]/*}`, `src/app/(auth)/{layout.tsx,login/page.tsx,cadastro/page.tsx}`, `src/components/ui/*`, `src/components/shell/{app-shell.tsx,nav-links.tsx,theme-switch.tsx,theme-switch.test.tsx}`, `src/features/auth/{api.ts,auth-card.tsx,login-screen.tsx,register-screen.tsx,user-menu.tsx,auth.test.tsx}`, `src/lib/{api-client.ts,api-proxy.ts,cn.ts,env.ts,query-client.ts,session-expiry.ts,theme.ts,store/*}` e seus testes, `src/proxy.ts`, `src/proxy.test.ts`, `src/test/{render.tsx,server.ts,setup.ts,fixtures.ts}`, `public/theme.js`
- Create: `src/app/(app)/{layout.tsx,page.tsx,aprendizados/page.tsx,jardim/page.tsx,portfolio/page.tsx,ajustes/page.tsx}`, `src/features/sections/coming-soon.tsx`, `src/features/settings/{api.ts,settings-screen.tsx,settings.test.tsx}`
- Test: `src/features/sections/coming-soon.test.tsx`, `src/features/settings/settings.test.tsx`, `src/components/shell/nav-links.test.tsx`

**Interfaces:**
- Consumes: `User`, `UpdateMeInput`, `updateMeSchema` (Tarefa 1); rotas `GET /auth/me`, `PATCH /users/me`, `POST /auth/logout` (Tarefa 2).
- Produces: `DESTINATIONS` em `nav-links.tsx` = Aprendizados `/aprendizados`, Jardim `/jardim`, Portfólio `/portfolio`, Ajustes `/ajustes` (ícones do `icon.tsx`, adicionando os que faltarem); `queryKeys.me`; `useMe()`, `useUpdateMe()`; `<ComingSoon title description />`.

Textos fixos (pt-BR):
- Aprendizados: "Registre o que aprendeu, a fonte e como aplicar. Uma revisão por semana mostra o que ainda falta pôr em prática."
- Jardim: "Guarde links e prints com o porquê de cada um e veja tudo ligado por tema."
- Portfólio: "Junte entregas, resultados, palestras e feedbacks do ano, por mês e por tipo."
- Selo das três: "Em breve".

- [ ] **Step 1:** `git switch dev && git switch -c feat/web-base` (depois do merge da Tarefa 2; não depende da Tarefa 3).
- [ ] **Step 2:** Copiar os arquivos, trocar marca para "Segundo Cérebro", `dev` na porta 3100, `API_URL` padrão `http://localhost:3101`. Remover tudo de calendário, rotina, tarefas, compromissos, foco, matriz, histórico, demo e aviso de privacidade da IA. `Redux`: só o que a moldura usa (tema, painéis).
- [ ] **Step 3: Testes**:
  - `nav-links.test.tsx`: renderiza exatamente os 4 destinos acima, nessa ordem, e marca o ativo pelo pathname.
  - `coming-soon.test.tsx`: mostra título, descrição e "Em breve".
  - `settings.test.tsx` (MSW): carrega nome e fuso de `GET /auth/me`; salvar envia `PATCH /users/me {name, timezone}`; fuso inválido mostra erro sem enviar; "Sair" chama `POST /auth/logout` e navega para `/login`.
  - `api-proxy.test.ts` adaptado: encaminha `Set-Cookie` da API para o cliente com a origem 3100.
- [ ] **Step 4:** Rodar → FAIL; implementar as rotas (`/` redireciona para `/aprendizados`), `ComingSoon`, `SettingsScreen` (nome, fuso como `select` com os fusos do Brasil + campo livre validado, seletor de tema, sair). Rodar → PASS.
- [ ] **Step 5:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build` → verde.
- [ ] **Step 6:** Subir API e web (`pnpm dev`), criar conta, entrar, navegar nas 4 seções, trocar tema, sair. Tirar um print de cada tela (desktop e 375 px) e salvar em `docs/screenshots/fase-0/` (fora do git se o `.gitignore` preferir; diga onde ficou).
- [ ] **Step 7: Commit** `feat(web): shell, auth screens, empty sections and settings`.

---

### Task 5: Backup, documentação, varredura e verificação final

**Modelo sugerido:** Haiku (tarefas mecânicas; a varredura é `grep` com lista fixa).

**Files:**
- Create: `scripts/db-backup.mjs`, `CLAUDE.md`, `README.md`, `docs/DECISIONS.md`
- Modify: `package.json` (script `db:backup`), `.gitignore` (confirma `backups/`)

**Interfaces:**
- Consumes: tudo das Tarefas 1–4 já em `dev`.
- Produces: `pnpm db:backup` → `backups/segundo-cerebro-YYYY-MM-DD.sql` via `docker compose exec -T db pg_dump -U segundo segundo_cerebro`; sai com código ≠ 0 e mensagem clara se o container não estiver de pé.

- [ ] **Step 1:** `git switch dev && git switch -c chore/docs-backup`.
- [ ] **Step 2:** `db-backup.mjs` + script; rodar `pnpm db:backup` e conferir que o arquivo existe e começa com `-- PostgreSQL database dump`.
- [ ] **Step 3:** `CLAUDE.md` adaptado do Routinely (regras, mapa, comandos, cuidados; portas 3100/3101/5433; fluxo `feat/*` → `dev`). `README.md` curto em pt-BR: o que é, como subir (`cp .env.example .env`, `pnpm install`, `pnpm db:up`, `pnpm dev`), como testar, como fazer backup e copiar `backups/` para fora do computador. `docs/DECISIONS.md` com ADR-001 (base copiada do Routinely, abordagem A), ADR-002 (local primeiro; portas e Postgres próprios), ADR-003 (temas compartilhados, `nameKey`, cores por nome).
- [ ] **Step 4: Varredura**: `grep -rniE 'routine|rotina|commitment|compromisso|\btask|tarefa|focus|foco|matrix|matriz|demo|routinely' --exclude-dir={node_modules,.next,dist,.git} --exclude=pnpm-lock.yaml .` → só podem sobrar menções intencionais em `docs/` (ADR-001, spec, plano) e na linha "copiado do Routinely". Corrigir o resto.
- [ ] **Step 5:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` → verde. Com o Routinely parado ou ligado, `pnpm dev` aqui sobe em 3100/3101.
- [ ] **Step 6: Commit** `docs: README, CLAUDE.md, ADRs and db backup script`.
