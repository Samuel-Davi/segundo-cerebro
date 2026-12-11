# Segundo Cérebro — guia para agentes

App pessoal local-first com três seções (banco de aprendizados, jardim digital, portfólio de carreira) sobre uma base comum: login, temas e Ajustes. UI e textos em **pt-BR**; código, nomes, commits e símbolos em **inglês**.

Fase atual: **fase 0 (base)**. Spec e plano em `docs/superpowers/`.

## Regras que não mudam

- **TanStack Query = server state. Redux Toolkit = UI state.** Nunca duplique dados da API no Redux.
- **Schemas zod em `packages/shared`** são a única fonte de verdade para DTOs, formulários e saída da IA.
- **Nenhum teste ou CI chama um LLM real.** Use `FakeLlmProvider` (`apps/api/src/testing`).
- TypeScript `strict`, sem `any`.
- Migrations só aditivas, escritas contra o Postgres local da porta 5433.
- Decisão nova → ADR curto em `docs/DECISIONS.md`.

## Mapa

```
packages/shared   schemas zod (auth, usuário, erros, temas), paleta de cores de tema
apps/api          NestJS 11: controller → service → repository (Prisma 6)
  src/auth        cookies first-party, refresh token com rotação, rate limit, guarda de cadastro
  src/users       PATCH /users/me (nome, fuso, senha)
  src/themes      GET/POST /themes, PATCH/DELETE /themes/:id
  src/ai          LlmProvider, GeminiProvider, LlmClient (backoff/retry), prompts/*.md (sem uso ainda)
  src/health      GET /health
apps/web/src      Next.js 16 App Router
  app/(auth)      login e cadastro
  app/(app)       aprendizados, jardim, portfolio (estado vazio) e ajustes
  app/api         proxy /api/* para a API (cookies first-party)
  components      shell (barra lateral, troca de tema) e ui
  features        auth, sections (estado vazio), settings
  lib             api-client, query-client, store (Redux)
docs/             DECISIONS.md (ADRs), superpowers/ (spec e plano), screenshots/fase-0/ (fora do git)
scripts/          db-backup.mjs, check-secrets.mjs
```

## Portas e banco

- Web **3100**, API **3101** (sem prefixo global; Swagger em `/docs`).
- Postgres **5433**, container `segundo-cerebro-db`, volume `segundo-cerebro-db`, bancos `segundo_cerebro` (dev) e `segundo_cerebro_test` (e2e).
- Nenhum padrão pode cair em 3000, 3001 ou 5432: isso é do Routinely, que roda ao lado.

## Comandos

```bash
pnpm db:up          # só o Postgres (Docker), porta 5433
pnpm dev            # shared em watch + API :3101 + web :3100
pnpm lint && pnpm typecheck && pnpm test
pnpm test:e2e       # API com supertest, banco segundo_cerebro_test
pnpm build
pnpm db:backup      # pg_dump para backups/segundo-cerebro-AAAA-MM-DD.sql
pnpm check:secrets  # rodar depois de pnpm build
```

Uma fase de trabalho só termina com lint, typecheck, testes, e2e e build passando. Um commit por tarefa, em Conventional Commits.

## Fluxo de git

- Trabalho em `feat/<nome>`, `fix/<nome>` ou `chore/<nome>` saído de `dev`; merge em `dev` é feito por quem coordena, nunca pelo agente.
- Sem remoto até o Samuel pedir. Nada de push sem pedido.

## Cuidados

- **Nunca rode `docker compose down -v`**: o volume local guarda dados reais. Faça `pnpm db:backup` antes de migrations arriscadas.
- **Nunca toque no Routinely**: não edite `routinely/`, não leia o `.env` dele, não use porta 5432 nem o container `routinely-db-1`.
- A chave do Gemini fica só no `.env` local (vazia por padrão) e nunca é logada nem impressa.
- Depois de mexer em `packages/shared`, rode `pnpm --filter @segundo-cerebro/shared build` (API e typecheck do front usam o `dist`; os testes usam o código-fonte). O `pnpm dev` já faz isso, e o `tsup.config.ts` mantém o `dist/` entre rebuilds em modo watch: limpá-lo a cada rebuild apagava os `.d.ts` enquanto a API compilava, e ela não subia.
- O cookie de sessão sai da API (3101) e volta pelo proxy `/api/*` do web (3100): `API_INTERNAL_URL` aponta para a API, `NEXT_PUBLIC_API_URL` fica vazio.
- Horários: fuso guardado no `User` (padrão `America/Manaus`); nomes de tema são únicos por usuário sem diferenciar maiúsculas ou espaços.
- Foco visível (`focus-visible`, anel de foco) é intencional para teclado; não remover.
- Copiado do Routinely: a base veio de lá (ADR-001). Não há mais dependência do repositório dele.
