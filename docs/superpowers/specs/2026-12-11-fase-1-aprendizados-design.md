# Segundo Cérebro: fase 1 (aprendizados e projetos)

Data: 2026-12-11. Parte B do plano (`ideias-claude/PLANO.md`, item 5), sobre a base da fase 0.

## Intenção

O Samuel quer guardar o que aprende (hoje, principalmente aulas da faculdade) **para aplicar nos projetos dele**. Exemplo real
que ele deu: algo de uma aula da faculdade que ele queria usar num projeto. Sucesso é um aprendizado virar uso real num
projeto, e ele quer olhar para trás **por projeto**: cada projeto com uma página que mostra o que ele quer aplicar ali e o
que já aplicou.

Primeiro usuário é ele; depois o app vai para o portfólio e outras pessoas podem usar com a própria conta (PRODUCT.md).

## Metas

- Cadastrar, editar e apagar **aprendizados**: tipo de fonte, nome da fonte, a ideia, como aplicar, temas e projetos.
- Cadastrar, editar e apagar **projetos**, cada um com **página própria**.
- Ligar um aprendizado a **vários projetos**; cada ligação tem status **"quero aplicar"** ou **"aplicado em [data]"**.
- **Carimbar** ("apliquei") e desfazer o carimbo.
- Contadores no topo de Aprendizados: total, aplicados, % aplicado, nesta semana.
- Gerenciar **temas** (criar, renomear, mudar cor, apagar) e criar tema na hora, dentro do cadastro.
- Registrar rápido no celular (só a ideia e o tipo de fonte são obrigatórios) e completar depois no computador.
- Visual "Caderno creme" com o gesto da caderneta de carimbos (contrato em
  `apps/web/.impeccable/surfaces/src-app-app-aprendizados-page-tsx.md`).

## Fora de escopo

- **Revisão semanal** com IA (decisão do Samuel: fica para depois).
- Jardim digital, portfólio e qualquer uso de IA.
- Busca de texto, importação/exportação, anexos, Markdown na ideia (texto simples com quebras de linha).
- Deploy (continua local).

## O que tornaria a fase um fracasso

- Registrar no celular exigir preencher tudo de uma vez.
- O carimbo virar enfeite sem informação (ele carrega a data e o projeto).
- A página do projeto não deixar claro o que falta aplicar.
- Visual que pareça o "creme genérico de IA": o creme precisa vir com o gesto e a numeração, não sozinho.

## Restrições

- Mesmas regras do `CLAUDE.md` do repo: zod em `packages/shared`, TanStack Query + Redux só para UI, strict sem `any`,
  migrations aditivas na 5433, sem LLM em testes, UI em pt-BR, código em inglês, fluxo `feat/*` → `dev`.
- Modo **Operate**: navegação e controles padrão da web; a direção empresta só tipo, paleta, densidade e o gesto.
- Contraste AA nos temas claro e escuro; alvos de 44 px no celular; `prefers-reduced-motion` respeitado.

## Abordagens consideradas

| | Como | Troca |
| --- | --- | --- |
| **A (escolhida)** | Três tabelas: `Learning`, `Project` e a ligação `LearningProject` (status + data do carimbo). | Bate com o pedido; o portfólio reaproveita `Project` depois. Três cadastros. |
| B | Projeto como etiqueta dentro do aprendizado. | Simples, mas sem página nem descrição de projeto; carimbo por projeto improvisado. |
| C | "Item" genérico para aprendizado, entrega e referência. | Complexidade sem uso hoje; o portfólio nem tem design. |

O Samuel escolheu **A** em 2026-12-11.

## Dados

- `Learning`: `id`, `userId`, `number` (sequencial por usuário, começa em 1, nunca reaproveitado), `sourceKind`
  (`CLASS` "Aula", `COURSE` "Curso", `BOOK` "Livro", `TALK` "Palestra", `ARTICLE` "Artigo", `OTHER` "Outro"),
  `sourceTitle?` (ex.: "Banco de Dados, aula 7"), `idea` (obrigatório), `howToApply?`, `createdAt`, `updatedAt`.
- `LearningTheme`: ligação muitos-para-muitos com `Theme` (já existe), `onDelete: Cascade` dos dois lados.
- `Project`: `id`, `userId`, `name` (único por usuário, sem diferenciar maiúsculas/espaços, como os temas), `description?`,
  `url?`, `createdAt`.
- `LearningProject`: `learningId`, `projectId`, `status` (`PLANNED` | `APPLIED`), `appliedAt?` (data local do carimbo),
  `createdAt`. Chave única no par. Apagar aprendizado ou projeto apaga as ligações.
- "Aplicado" (contador): aprendizado com pelo menos uma ligação `APPLIED`. "% aplicado" = aplicados ÷ total, arredondado.
  "Nesta semana": criados de segunda a domingo da semana atual, no fuso do usuário.

## API

- `GET /learnings?theme=&project=&status=` (lista do mais novo para o mais antigo, com temas e ligações), `POST /learnings`,
  `GET /learnings/:id`, `PATCH /learnings/:id`, `DELETE /learnings/:id`.
- `GET /learnings/stats` → `{ total, applied, appliedPercent, thisWeek }`.
- `PUT /learnings/:id/projects/:projectId` (cria ou muda a ligação: `{ status, appliedAt? }`; `APPLIED` sem data usa hoje no
  fuso do usuário), `DELETE /learnings/:id/projects/:projectId`.
- `GET /projects` (com contagem de planejados e aplicados), `POST /projects`, `GET /projects/:id` (com as ligações e seus
  aprendizados), `PATCH /projects/:id`, `DELETE /projects/:id`.
- Temas: a API da fase 0 já serve.
- Tudo filtrado por `userId`; id alheio → 404.

## Telas

- **Aprendizados** (`/aprendizados`): título, botão "Registrar", contadores, filtros (tema, projeto, status), lista. Cada
  item: nº de catálogo, fonte, ideia, temas e, por projeto ligado, um carimbo (aplicado) ou um selo "quero aplicar".
  Estado vazio convida a registrar o primeiro.
- **Registrar / editar aprendizado**: no celular, uma folha que sobe com tipo de fonte + ideia à vista e o resto recolhido
  ("Mais detalhes"); no computador, painel lateral com tudo aberto. Temas: escolher ou criar na hora. Projetos: escolher ou
  criar na hora, cada um com o status.
- **Aprendizado** (`/aprendizados/[id]`): tudo do item, com "Apliquei" por projeto (carimba a data de hoje, pode trocar a
  data) e "Desfazer".
- **Projetos** (`/projetos`): lista com nome, descrição e "3 para aplicar · 5 aplicados". Botão "Novo projeto".
- **Projeto** (`/projetos/[id]`): nome, descrição, link; "Quero aplicar" (com "Apliquei" direto na linha) e "Aplicado"
  (carimbos com data), mais recentes primeiro.
- **Ajustes > Temas**: listar, renomear, mudar cor (paleta de 8), apagar com confirmação.
- **Navegação**: barra lateral e abas do celular com Aprendizados, Projetos, Jardim, Portfólio, Ajustes (5 abas).

## Visual

Direção fixada no contrato do Impeccable (link acima): papel creme, tinta marrom, terracotta como tinta do carimbo e da
ação principal, cor do tema só em pontos/fios, títulos numa serifa de leitura (não Fraunces) e interface em Inter, números
tabulares, grade de 4 px. Modo escuro "caderno à noite". O gesto: "Apliquei" assenta um carimbo datado. A construção passa
pela revisão final do Impeccable, e o `DESIGN.md` é escrito a partir do que ficar pronto.

## Decisões que tomei (o Samuel pode corrigir)

- Tipos de fonte: Aula, Curso, Livro, Palestra, Artigo, Outro.
- Só **ideia** e **tipo de fonte** são obrigatórios (para o registro rápido no celular).
- A lista é uma lista com filtro por tema, não colunas por tema (o plano antigo falava em colunas; em tela de trabalho e
  no celular a lista com filtro é mais clara).
- Número de catálogo nunca é reaproveitado depois de apagar.
- A data do carimbo é a de hoje por padrão e pode ser trocada, nunca para o futuro.
- Link de projeto só `http(s)`. Apagar projeto com carimbos pede confirmação dizendo quantos carimbos somem.
- Gerenciar temas fica em Ajustes; criar tema também dá na hora, no cadastro.

## O que fica com quem construir

Nomes de arquivos e componentes, a serifa exata (dentro do contrato), o desenho do carimbo em SVG, a ordem das tarefas e
como dividir os commits.

## Pronto quando

Dá para, no celular, registrar um aprendizado só com a ideia; no computador, completar, ligar a dois projetos, carimbar um e
ver o carimbo na página do projeto e na lista; contadores certos; temas gerenciáveis; claro e escuro passam no contraste;
`pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` passam; revisão final do Impeccable com veredito
e `DESIGN.md` escrito.
