# Segundo Cérebro: fase 0 (base do repositório)

Data: 2026-12-08. Parte B do `PLANO.md`.

## Intenção

O Samuel quer um "segundo cérebro" pessoal que reúna três projetos de um carrossel do Instagram: **banco de
aprendizados**, **jardim digital** e **portfólio de carreira**. Os três são painéis pessoais com o mesmo formato
(cadastro, listas, temas, estatísticas), então vivem num só app, em vez de três.

A fase 0 entrega só a base: um app que sobe, tem login, uma barra lateral com as três seções vazias e a tabela de temas
que as três vão usar. Ela existe para que a fase 1 (banco de aprendizados) comece direto na funcionalidade.

## Metas

- Repositório em `~/Desktop/myarchives/studies/github/segundo-cerebro`, com a mesma stack e as mesmas regras do Routinely, para o Samuel não manter dois jeitos
  de trabalhar.
- Roda **no computador do Samuel** (decisão dele, 2026-12-08). Nada online ainda.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` passando desde o primeiro commit.
- Login com conta própria, cadastro, sair, tema claro/escuro.
- Barra lateral: **Aprendizados**, **Jardim**, **Portfólio**, **Ajustes**. As três primeiras mostram um estado vazio
  "Em breve".
- Modelo `Theme` e API de temas (listar, criar, renomear/mudar cor, apagar), com testes.
- Backup do banco por um comando.

## Fora de escopo (fases seguintes)

- Qualquer funcionalidade das três seções, inclusive a tela de temas (entra na fase 1, quando houver algo para marcar).
- Upload de arquivos. Só o jardim (prints) e o portfólio (fotos) precisam; a peça de armazenamento entra lá.
- Deploy, Vercel, Render, Supabase. Decidido quando o jardim chegar (ele precisa do celular).
- Visual definitivo. A fase 0 usa uma moldura neutra; o visual é escolhido com mockups antes da primeira tela real.
- Prompts de IA. A camada de IA é copiada, mas nenhuma funcionalidade a usa ainda.

## O que tornaria a fase um fracasso

- Sobras do Routinely no app (rotas, textos, tabelas, variáveis de ambiente de rotina/compromissos/tarefas).
- Tocar no Routinely ou no banco dele (o container `routinely-db-1` guarda dados reais).
- Subir algo para o GitHub sem o Samuel pedir.

## Restrições

- Mesmas regras do `routinely/CLAUDE.md`: zod em `packages/shared` como fonte única; TanStack Query para dados do
  servidor e Redux para estado de UI; TypeScript strict sem `any`; nenhum teste chama um LLM real; migrations
  aditivas; um commit por fase em Conventional Commits; UI em pt-BR, código e commits em inglês.
- Não pode conflitar com o Routinely rodando ao mesmo tempo: **portas 3100 (web) e 3101 (API)**, **Postgres na 5433**.
- A chave do Gemini, quando usada, é a mesma do Routinely; a cota diária é dividida.
- Máquina: 14 GB de RAM, disco com ~21 GB livres. Tudo ligado deve ficar perto de 1 GB.

## Abordagens consideradas

| | Como | Troca |
| --- | --- | --- |
| **A (escolhida)** | Copiar do Routinely só a base (configuração, login, IA, moldura web, componentes) e tirar o que é rotina. | Rápido e já testado; o custo é caçar sobras, o que o lint e os testes ajudam a achar. |
| B | Gerar com os geradores do Next/Nest e trazer as peças uma a uma. | Base limpa, mas mais lenta e as configurações divergem do Routinely com o tempo. |
| C | Extrair um pacote comum usado pelos dois repositórios. | Nada duplicado, mas mexe no Routinely agora e complica deploy; exagero para dois apps pessoais. |

O Samuel escolheu **A** em 2026-12-08.

## O que entra, peça por peça

**Raiz**: `package.json` (scripts iguais, nomes `@segundo-cerebro/*`), `pnpm-workspace.yaml`, `tsconfig.base.json`,
`eslint.config.mjs`, Prettier, husky + lint-staged, `scripts/check-secrets.mjs`, `.gitignore` (inclui `backups/`),
`.env.example`, `docker-compose.yml` (só o serviço `db` na 5433, volume próprio), CI do GitHub Actions (pronta para
quando houver repositório remoto).

**`packages/shared`**: schemas de auth/usuário/erros que a base usa, `themeSchema`/`createThemeSchema`/
`updateThemeSchema` (nome 1..40, único por usuário sem diferenciar maiúsculas; cor de uma paleta fixa de 8 nomes, para o
visual decidir os tons depois). Sem nada de rotina, tarefas, compromissos, foco ou matriz.

**`apps/api`** (NestJS 11, Prisma 6):
- Copiados: `auth` (cookies first-party, refresh token com rotação, rate limiter, guarda de cadastro), `users`
  (sem `demo-limits`), `common`, `config` (env só com o que a base usa), `health`, `prisma`, `ai` só com
  `llm-provider`, `llm-client`, `parse-structured`, `prompt-loader`, providers e `FakeLlmProvider`.
- Fora: `routines`, `tasks`, `fixed-commitments`, `focus`, `integrations`, `api-tokens`, `demo`, `preferences` (o fuso
  vai para o `User`), cota/throttler da IA (voltam junto da primeira função que usar IA).
- Prisma: `User` (id, name, email, passwordHash, timezone, createdAt), `RefreshToken`, `Theme` (id, userId, name, color,
  createdAt; `@@unique([userId, nameLower])` ou índice equivalente). Primeira migration gerada **contra o Postgres local
  da 5433**.
- Novo módulo `themes` (controller → service → repository): `GET/POST /themes`, `PATCH/DELETE /themes/:id`.
- Testes: unidade dos serviços copiados que continuam, e2e de auth e de temas no banco `segundo_cerebro_test`.

**`apps/web`** (Next.js 16, React 19, Tailwind 4):
- Copiados: `app/layout`, `providers`, `error`, `not-found`, proxy `/api/*`, `(auth)/login` e `(auth)/cadastro`,
  `components/ui`, `components/shell` (app-shell, nav-links, theme-switch), `features/auth`, `lib` (api-client,
  query-client, store), setup de testes com MSW.
- Rotas: `/aprendizados`, `/jardim`, `/portfolio` (estado vazio "Em breve" com uma frase do que a seção vai fazer),
  `/ajustes` (nome, fuso, tema, sair). `/` redireciona para `/aprendizados`.
- Tokens visuais do Routinely mantidos por enquanto, com o nome do app trocado.

**Docs**: `CLAUDE.md` (adaptado), `README.md` curto (como subir e testar), `docs/DECISIONS.md` com ADR-001 (base
copiada do Routinely), ADR-002 (local primeiro, portas e banco próprios), ADR-003 (temas compartilhados).

**Backup**: `pnpm db:backup` roda `pg_dump` do banco local para `backups/segundo-cerebro-AAAA-MM-DD.sql`. Copiar para
fora do computador fica com o Samuel (o README diz como).

**Git**: repositório local com `main` e `dev`, mesmo fluxo do Routinely (feature branch → `dev`). Sem remoto até o
Samuel pedir.

## Decisões que tomei (o Samuel pode corrigir)

- **Postgres próprio na porta 5433** em vez de um banco novo dentro do container do Routinely. Custa ~60 MB a mais, mas
  isola os dados reais do Routinely de qualquer comando deste repo.
- **Login com conta**, mesmo local, para não refazer ao ir para o online.
- **Fuso no `User`**, sem tabela de preferências: é a única preferência que a base precisa.
- **Temas na fase 0 só pela API**; a tela vem com a fase 1.
- **Cor do tema como nome de paleta** (ex.: `indigo`, `amber`), não hexadecimal, para o visual definir os tons.
- **Sem upload e sem cota de IA** até a funcionalidade que precisa deles.

## O que fica com quem construir

Ordem dos commits dentro da fase, nomes de arquivos novos, e como varrer as sobras (sugestão: `grep -ri` por
`routine|rotina|commitment|compromisso|task|tarefa|focus|foco|matrix|demo` ao final).

## Pronto quando

`pnpm db:up && pnpm dev` sobe o app em `localhost:3100`; dá para criar conta, entrar, navegar pelas quatro seções, trocar
o tema e sair; `curl` autenticado cria e lista temas; todos os comandos de verificação passam; nenhuma sobra do Routinely
aparece na varredura; o Routinely continua funcionando sem alteração.
