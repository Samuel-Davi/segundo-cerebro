# Decisões

Registro curto de decisões de arquitetura e produto. Uma decisão nova entra como um ADR novo no fim; decisões antigas não são reescritas, só marcadas como substituídas.

## ADR-001: base copiada do Routinely (abordagem A)

**Status:** aceita em 2026-12-08.

**Contexto.** O Segundo Cérebro usa a mesma stack e as mesmas regras do Routinely (pnpm, Next.js 16, NestJS 11, Prisma 6, zod em `packages/shared`). Havia três caminhos: (A) copiar do Routinely só a base já testada (configuração, login, camada de IA, moldura web), tirando o que é de rotina; (B) gerar o projeto com os geradores do Next e do Nest e trazer as peças uma a uma; (C) extrair um pacote comum usado pelos dois repositórios.

**Decisão.** Abordagem A. Copiar a base do Routinely e remover o que é específico dele (rotinas, tarefas, compromissos, foco, matriz, demo, integrações, tokens de API). Os dois repositórios não compartilham código em tempo de execução.

**Consequências.**

- Rápido, e a base já vem com testes.
- Custo: sobras do Routinely podem escapar. A varredura com `grep` (listada no plano) e o lint/testes ajudam a achar.
- Correções de bug na base precisam ser portadas à mão entre os dois repositórios.
- Descartadas: B (mais lenta, e as configurações divergiriam com o tempo) e C (mexeria no Routinely agora e complicaria o deploy futuro).

## ADR-002: local primeiro; portas e Postgres próprios

**Status:** aceita em 2026-12-08.

**Contexto.** O Samuel quer rodar a fase 0 no próprio computador, ao lado do Routinely, que já usa as portas 3000, 3001 e 5432 e um container de Postgres com dados reais.

**Decisão.**

- Web na porta **3100** e API na **3101**; Postgres na **5433**, em um `docker compose` próprio, com volume próprio (`segundo-cerebro-db`) e container próprio (`segundo-cerebro-db`).
- Login com conta própria, mesmo local, para não refazer a autenticação ao ir para o online.
- Fuso guardado no `User`, sem tabela de preferências: é a única preferência que a base precisa.
- Nada online (sem deploy, sem remoto Git) até o Samuel pedir.

**Consequências.**

- Os dois projetos rodam juntos sem disputa de porta nem de dados. O custo é uns 60 MB a mais de Postgres.
- Qualquer comando deste repositório que apague volumes é proibido (`docker compose down -v`); o backup é `pnpm db:backup`.

## ADR-003: temas compartilhados entre as seções

**Status:** aceita em 2026-12-08.

**Contexto.** Aprendizados, Jardim e Portfólio são painéis com o mesmo formato, e cada um precisa de marcadores coloridos (temas) para classificar os itens. A tela de temas só entra na fase 1, quando houver algo para marcar.

**Decisão.**

- Um modelo `Theme` por usuário (`id`, `userId`, `name`, `color`, `createdAt`), usado pelas três seções.
- Unicidade por usuário sem diferenciar maiúsculas e espaços (`nameKey`): `" Leitura "` e `"leitura"` dão 409 `THEME_NAME_TAKEN`.
- A cor é o nome de uma paleta fixa de 8 nomes (por exemplo `indigo`, `amber`), não um hexadecimal. O visual define os tons depois, sem mudar os dados.
- Tema de outro usuário responde 404 em PATCH e DELETE; nunca é alterado.
- Na fase 0 os temas existem só pela API; a interface vem com a fase 1.

**Consequências.**

- As três seções ganham a mesma tabela sem duplicar código.
- Trocar a paleta visual não exige migração de dados.
