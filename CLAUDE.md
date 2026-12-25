# Segundo Cérebro — guia para agentes

App pessoal com seções (banco de aprendizados, projetos, vagas e concursos, jardim digital, portfólio de carreira) sobre uma base comum: login, temas e Ajustes. UI e textos em **pt-BR**; código, nomes, commits e símbolos em **inglês**.

As quatro primeiras fases estão prontas: aprendizados e projetos, jardim, portfólio (página em https://samuel-davi.github.io, ADR-010; faltam as imagens dos projetos) e o app online, instalável no celular (ADR-012 e ADR-013). Da fase 5, andamento dos projetos (ADR-014), estão no ar a entrega 1 (situação, meta, prazo e passos) e a entrega 2, o bot do Telegram (ADR-015); a revisão semanal vem depois. Da fase 6, vagas e concursos (ADR-016), a entrega 1 (tela, cadastro à mão e avisos no bot) e a entrega 2 (a rota que recebe o que a busca diária encontra) estão prontas em `feat/vagas`, ainda não publicadas; falta criar o `IMPORT_SECRET`, sem o qual a rota responde 404. Online está o que vale: o banco local é só cópia de trabalho. Só a `main` publica; push, publicação, qualquer escrita no banco online e qualquer mudança na página do portfólio pedem o OK do Samuel, um a um. O repositório é público: nada pessoal em código, documentação, testes ou commits. Specs e planos em `docs/superpowers/`. Produto em `PRODUCT.md`, visual em `DESIGN.md`.

## Regras que não mudam

- **TanStack Query = server state. Redux Toolkit = UI state.** Nunca duplique dados da API no Redux.
- **Schemas zod em `packages/shared`** são a única fonte de verdade para DTOs, formulários e saída da IA.
- **Nenhum teste ou CI chama um LLM, o Telegram ou o GitHub reais.** Use os clientes falsos de `apps/api/src/testing`.
- TypeScript `strict`, sem `any`.
- Migrations só aditivas, escritas contra o Postgres local da porta 5433.
- Decisão nova → ADR curto em `docs/DECISIONS.md`.

## Mapa

```
packages/shared   schemas zod (auth, usuário, erros, temas, aprendizados, projetos, referências), cores de tema, week.ts (hoje e semana no fuso), attention.ts (urgência dos projetos), opportunities.ts (grupo, texto e avisos de vagas e concursos)
apps/api          NestJS 11: controller → service → repository (Prisma 6)
  src/auth        cookies first-party, refresh token com rotação, rate limit, guarda de cadastro
  src/users       PATCH /users/me (nome e fuso); a senha é PUT /auth/password, que encerra as outras sessões
  src/themes      GET/POST /themes, PATCH/DELETE /themes/:id
  src/learnings   /learnings (filtros, /stats) e PUT/DELETE /learnings/:id/projects/:projectId (carimbo)
  src/projects    /projects (fixados e ordem, /order), /projects/:id (com os aprendizados ligados) e /projects/:id/steps (passos, /order)
  src/opportunities /opportunities: vagas e concursos (etapa, resposta, encerrar e reabrir) e POST /opportunities/import (entrada da busca diária)
  src/references  /references: links e prints do jardim (a busca é no navegador), /preview (título), /suggestion (IA), /:id/image
  src/portfolio   /portfolio: apresentação, projetos escolhidos, ordem e aprendizados mostrados (tudo privado)
  src/telegram    bot: POST /telegram/webhook (comandos e botões) e GET /telegram/daily (resumo da manhã, cron em vercel.json); todos os textos em messages.ts
  src/github      último envio de cada projeto ativo (pushedAt), lido uma vez por dia, antes do resumo
  src/links       PageReader: lê a página de um link sem alcançar a rede interna
  src/ai          LlmProvider, GeminiProvider, LlmClient (backoff/retry), prompts/*.md
  src/health      GET /health
apps/web/src      Next.js 16 App Router
  app/(auth)      login e cadastro
  app/(app)       aprendizados, projetos e vagas (lista e [id]), jardim (lista, mapa e mapa/[id]), ajustes, portfolio (edição) e portfolio/previa
  app/api         proxy /api/* para a API (cookies first-party)
  components      shell (barra lateral, abas, troca de tema) e ui (stamp.tsx é o carimbo)
  features        auth, garden, learnings, opportunities, projects, portfolio (page.tsx é a página pública), themes (com ThemePicker), settings (com temas)
  lib             api-client, query-client, store (Redux), focus-landing (foco depois de uma ação)
docs/             DECISIONS.md (ADRs), vagas-import.md (contrato da entrada da busca), superpowers/ (spec e plano), screenshots/ (fora do git)
scripts/          db-backup.mjs, check-secrets.mjs, reset-password.mjs, telegram-setup.mjs (perguntas) e connect-bot.mjs (chamadas), hidden-terminal.mjs (digitar sem mostrar), online-connection.mjs (endereço do banco online)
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
pnpm db:backup:online # o mesmo, do banco online (DIRECT_URL em .env.production)
pnpm password:reset # senha esquecida: define outra no banco local (rode você mesmo, num terminal)
pnpm password:reset:online # o mesmo, no banco online: só o Samuel roda (DIRECT_URL em .env.production)
pnpm telegram:setup # liga o bot à API online: só o Samuel roda, num terminal (passo a passo no README)
pnpm check:secrets  # rodar depois de pnpm build
```

Uma fase de trabalho só termina com lint, typecheck, testes, e2e e build passando. Um commit por tarefa, em Conventional Commits.

## Fluxo de git

- Trabalho em `feat/<nome>`, `fix/<nome>` ou `chore/<nome>` saído de `dev`; merge em `dev` é feito por quem coordena, nunca pelo agente.
- Nada de push sem pedido.

## Visual

- Antes de mexer em tela, leia `DESIGN.md` e o contrato em `apps/web/.impeccable/surfaces/`. Cores só por token (`globals.css`), nunca hexadecimal no componente.
- O carimbo (`<Stamp>`) só marca "aplicado em [data]"; `animate` só logo depois da ação. Passo de projeto feito leva texto e data, nunca carimbo. Nada de rótulo pequeno acima de título, barra colorida na lateral de cartão ou emoji como ícone.
- Contraste AA nos dois temas e alvos de 44 px no celular.

## Cuidados

- **Um `pnpm dev` ou `pnpm build` por pasta**: o Nest apaga `apps/api/dist` ao começar e derruba a API que já estiver rodando. Para trabalhar em paralelo, use um `git worktree` com outro `.env` (portas e bancos próprios).
- **Nunca rode `docker compose down -v`**: o volume local guarda dados reais. Faça `pnpm db:backup` antes de migrations arriscadas.
- **Nunca toque no Routinely**: não edite `routinely/`, não leia o `.env` dele, não use porta 5432 nem o container `routinely-db-1`.
- A chave do Gemini fica só no `.env` local (vazia por padrão) e nunca é logada nem impressa.
- Depois de mexer em `packages/shared`, rode `pnpm --filter @segundo-cerebro/shared build` (API e typecheck do front usam o `dist`; os testes usam o código-fonte). O `pnpm dev` já faz isso, e o `tsup.config.ts` mantém o `dist/` entre rebuilds em modo watch: limpá-lo a cada rebuild apagava os `.d.ts` enquanto a API compilava, e ela não subia.
- O cookie de sessão sai da API (3101) e volta pelo proxy `/api/*` do web (3100): `API_INTERNAL_URL` aponta para a API, `NEXT_PUBLIC_API_URL` fica vazio.
- O carimbo é uma data de calendário (`AAAA-MM-DD`, `@db.Date`) no fuso do usuário: não converta com `new Date(...)` na tela. O `number` do aprendizado nunca é reaproveitado.
- Botão que some ao ser usado (ex.: "Apliquei") precisa devolver o foco (`useFocusLanding`); painel guardado no Redux fecha ao sair da tela (`useClosePanelOnLeave`). Formulário em painel usa `FormSheet` (um salvamento por vez, pergunta antes de descartar) e `useDraft` (o rascunho sobrevive ao "voltar"; ADR-006).
- Toda página aberta a partir de um endereço digitado passa pelo `PageReader`; nunca um `fetch` direto na API (ADR-008).
- A página do portfólio (`features/portfolio/page.tsx`) vai para fora do app: sem script, sem pedir nada a outros sites, e só com o que a pessoa escolheu. Campo novo ali é informação pública. As cores são cópia de `globals.css` (há teste).
- `public/sw.js` só guarda a página de "sem internet": nunca páginas ou respostas da API (ADR-013).
- A Vercel confere os tipos da API por conta própria e não segue os atalhos do pnpm: `undici-types` está em `apps/api` só para ela achar os tipos do `fetch`. Sem ele, a publicação falha mesmo com a CI verde.
- Online a API roda em várias cópias: nada de contagem ou estado em memória (use `common/rate-limiter.ts`), e corpo de requisição de até 4 MB. `PROXY_SECRET` fecha a API a quem não é o site (ADR-012).
- Fora do `PROXY_SECRET`, além de `/health`, só `/telegram/webhook`, `/telegram/daily` (ADR-015) e `/opportunities/import` (ADR-016), cada um com o próprio segredo, conferido antes de tudo. O token do bot vai no endereço do Telegram: nunca em log ou em mensagem de erro.
- Na Vercel a função pode congelar depois da resposta: todo o trabalho termina antes dela, nada fica pendente.
- No bot, nenhum texto digitado marca passo: só botão, que aponta para um passo exato. Um botão antigo ou repetido não muda nada.
- Grupo, dias sem resposta e "passou do prazo" de uma vaga são calculados em `opportunities.ts`, nunca gravados; tela e bot usam a mesma regra. Encerrar guarda o resultado e não mexe na etapa (ADR-016).
- A entrada da busca nunca muda etapa, resultado, anotações ou datas da pessoa, e num item `edited` só preenche o que está vazio. Mudou o que ela aceita ou responde? Atualize `docs/vagas-import.md`: quem envia só tem esse arquivo.
- No bot, "Encerrar" de uma vaga só vale enquanto ela está sem resposta, e "Desfazer" só reabre o que está como "Não respondeu".
- `pushedAt` (volta a nulo quando o link muda) e `summarySentOn` são gravados só pelo servidor; um envio nunca altera `progressAt`.
- Horários: fuso guardado no `User` (padrão `America/Manaus`); nomes de tema são únicos por usuário sem diferenciar maiúsculas ou espaços.
- Foco visível (`focus-visible`, anel de foco) é intencional para teclado; não remover.
- Copiado do Routinely: a base veio de lá (ADR-001). Não há mais dependência do repositório dele.
