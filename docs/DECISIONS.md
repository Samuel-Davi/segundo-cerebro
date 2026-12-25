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

## ADR-004: aprendizado, projeto e a ligação entre eles

**Status:** aceita em 2026-12-11.

**Contexto.** O Samuel registra o que aprende para usar nos projetos dele e quer olhar para trás por projeto: o que quer aplicar ali e o que já aplicou. Um mesmo aprendizado pode servir a vários projetos. Havia três caminhos: (A) três tabelas, com a ligação guardando o status e a data; (B) projeto como etiqueta dentro do aprendizado; (C) um "item" genérico para aprendizado, entrega e referência.

**Decisão.** Abordagem A.

- `Learning` (fonte, ideia, como aplicar), `Project` (nome, descrição, link) e `LearningProject`, a ligação única por par, com `status` (`PLANNED` ou `APPLIED`) e `appliedAt`. Os temas do ADR-003 entram por `LearningTheme`. Apagar um lado apaga só as ligações, nunca o outro lado.
- O carimbo pertence à **ligação**, não ao aprendizado: o mesmo aprendizado pode estar aplicado num projeto e planejado em outro. "Aplicado", nos contadores, é ter ao menos uma ligação aplicada.
- `appliedAt` é uma **data de calendário** (`@db.Date`) no fuso do usuário, sem hora. O servidor usa o "hoje" desse fuso e recusa datas futuras; a tela lê `AAAA-MM-DD` sem passar por `Date`, para o carimbo não mudar de dia.
- `number` é sequencial por usuário (`User.learningSeq`) e nunca é reaproveitado, nem depois de apagar.
- `projectIds` no `PATCH /learnings/:id` substitui o conjunto: quem fica mantém status e data, quem entra começa como `PLANNED`. O status de uma ligação só muda em `PUT /learnings/:id/projects/:projectId`.
- Id de outro usuário, em qualquer campo ou rota, responde 404.

**Consequências.**

- O portfólio pode reaproveitar `Project` quando chegar.
- São três cadastros para manter, e desfazer um carimbo perde a data antiga: não há histórico.
- Descartadas: B (projeto sem página nem descrição) e C (complexidade sem uso hoje).

## ADR-005: visual "Caderno creme" com carimbo datado

**Status:** aceita em 2026-12-11.

**Contexto.** A fase 0 tinha um visual neutro, herdado da base. O Samuel escolheu a direção "Caderno creme": fundo creme, títulos com serifa, destaque terracota. Creme sozinho virou o visual padrão de muita interface gerada por IA, então a direção precisava de algo que só este app tem.

**Decisão.**

- O gesto do app é o **carimbo**: "Apliquei" assenta no item uma marca terracota com a data. Ele sempre carrega informação (data e projeto) e só se move logo depois da ação; com `prefers-reduced-motion`, aparece parado.
- Na página do projeto, a linha carimbada **fica onde foi tocada**, com "Desfazer", e só vai para "Aplicado" na próxima visita. Se ela mudasse de seção na hora, no celular o carimbo cairia fora da tela e um segundo toque carimbaria a linha seguinte.
- Terracota é a tinta do carimbo e do que se aciona: botão principal, foco e poucos links (o do projeto e os do login); as ações secundárias ficam na tinta do texto. A cor de um tema aparece só no ponto ao lado do nome.
- Títulos em **Piazzolla** e interface em **Inter**, as duas servidas pelo próprio app. Cada aprendizado mostra o número de catálogo (nº 024).
- O escuro é o mesmo caderno à noite (papel marrom-tinta, texto creme, carimbo mais claro), não uma inversão de cores.
- Os tokens têm duas camadas em `globals.css`: o vocabulário do caderno (`--paper`, `--ink`, `--rule`, `--stamp`) e os nomes semânticos que os componentes usam (`canvas`, `label`, `accent`).
- O `DESIGN.md` e o `.impeccable/design.json` descrevem o que foi construído; o código é a fonte.

**Consequências.**

- Mudar um tom é mexer em um token; os componentes não citam cores.
- As telas novas (jardim, portfólio) herdam o caderno. O carimbo continua reservado para "aplicado"; usá-lo como enfeite tira o sentido dele.
- O detector do Impeccable aponta o fundo creme e a Inter como escolhas comuns demais. São decisões do Samuel e ficam.

## ADR-006: rascunho dos formulários no Redux

**Status:** aceita em 2026-12-12.

**Contexto.** O painel fecha ao sair da tela, e o "voltar" do navegador levava junto o que já tinha sido escrito, sem perguntar.

**Decisão.** Desde a primeira mudança, os valores do formulário ficam em `ui.drafts`, um por formulário e por item editado (`draftKey`, `useDraft`). O rascunho volta ao reabrir o formulário, com o aviso "Rascunho recuperado.", e some ao salvar, descartar ou trocar de conta (entrar e sair). Guardar foi preferido a um aviso de saída, que interrompe e não funciona bem com o "voltar".

**Consequências.**

- Continua valendo "Redux é estado de UI": rascunho ainda não é dado da API.
- Fica só na memória: recarregar ou fechar a aba perde o rascunho, e nada do que foi escrito fica gravado no navegador.
- Um rascunho pode citar um tema ou projeto já apagado; o envio leva só o que o formulário ainda mostra.

## ADR-007: jardim digital em três entregas, ainda local

**Status:** aceita em 2026-12-12.

**Contexto.** O jardim junta cadastro, captura automática, prints, IA e mapa mental. O `PRODUCT.md` previa colocar o app online antes dele, porque muito link nasce no celular. O Samuel preferiu começar pelo jardim.

**Decisão.**

- Três entregas: **(1) guardar e encontrar** links; (2) título automático, prints e sugestão da IA; (3) mapa por tema. Esta ADR cobre a primeira.
- Uma referência (`Reference`) exige só o link e o tipo. "Por que guardei" é opcional para não travar a captura, e tem até 500 caracteres porque a lista o mostra inteiro: não há página de detalhe.
- Os temas são os mesmos dos aprendizados (`ReferenceTheme`).
- A API devolve o jardim inteiro e a **busca roda no navegador**: responde a cada letra e ignora acentos sem extensão no Postgres.

**Consequências.**

- Sem o app online, só dá para guardar no computador ou com o celular na rede de casa.
- Com milhares de referências, a lista precisará de paginação e a busca passará para a API.
- Prints vão exigir armazenamento de arquivos, um tipo novo em `ReferenceKind` e link opcional: mudanças que não quebram o que já foi guardado (feito na ADR-008).

## ADR-008: título, prints e sugestão da IA no jardim

**Status:** aceita em 2026-12-12.

**Contexto.** A segunda entrega da ADR-007. Ela faz a API abrir endereços digitados por alguém, guardar arquivos pela primeira vez e usar a IA pela primeira vez.

**Decisão.**

- **Título:** o formulário pede o título à API (`POST /references/preview`) ao colar ou sair do campo, e espera por ele só se a pessoa salvar antes. Nunca troca um título escrito por ela. Página sem título não é erro.
- **Endereços seguros:** `PageReader` só abre endereços da internet aberta. O IP é conferido na própria conexão e em cada redirecionamento, para ninguém usar a API para alcançar a máquina ou a rede de casa. Limites: 6 s, 1 MB, 30 por minuto. Para o YouTube, usa o endereço público de incorporação, porque a página esconde o título.
- **Prints:** tipo `PRINT`, com a imagem no Postgres (`ReferenceImage`), e não em pasta: entra no `pnpm db:backup`, some junto com a referência e não pede configuração. PNG, JPEG ou WebP de até 8 MB (hoje 4 MB: ADR-012), conferidos pelos bytes. SVG fica de fora porque pode conter script. Um print não vira link, e a imagem não é trocada: guarda-se outro.
- **IA:** só roda quando a pessoa clica em "Sugerir", preenche o formulário e não salva nada. Recebe endereço sem a parte depois do `?`, título, descrição da página, porquê e nomes dos temas; nunca a imagem. Sem chave, o botão não aparece. Até 40 por dia e por pessoa, contados na memória (hoje no banco: ADR-012), porque a cota é dividida com o Routinely.

**Consequências.**

- Sites que bloqueiam robôs ou montam a página no navegador ficam sem título.
- A lista mostra a imagem inteira reduzida pelo navegador. Online, valem miniaturas e um armazenamento de arquivos próprio.
- O rascunho guarda o texto de um print, não a imagem: ao recuperar, o formulário pede a imagem de novo.
- O `db:backup` grava direto no disco, porque com prints o arquivo não cabe mais na memória.

## ADR-009: mapa por tema

**Status:** aceita em 2026-12-12.

**Contexto.** A terceira entrega da ADR-007. Os temas são os mesmos em aprendizados e jardim, mas cada lista só mostrava a sua parte.

**Decisão.**

- O mapa mostra **tudo o que tem tema**, não só o jardim: aprendizados, links, prints e os projetos a que os aprendizados estão ligados. É a ligação entre eles que nenhuma lista mostra.
- Dois níveis, cada um com endereço próprio: `/jardim/mapa` (todos os temas) e `/jardim/mapa/:id` (um tema no centro). Um tema "cruza" com outro quando algum item tem os dois.
- É **calculado no navegador** (`buildThemeMap`) a partir das listas que o app já busca. Sem endpoint nem tabela novos.
- Ramos em HTML com linhas em CSS, e não um grafo de nós soltos nem uma biblioteca: o texto quebra, o teclado e o leitor de tela funcionam, e cabe no celular.

**Consequências.**

- Não dá para arrastar nós nem dar zoom.
- Quando as listas passarem a ter paginação, o mapa vai precisar de um endpoint próprio.

## ADR-010: portfólio como página gerada

**Status:** aceita em 2026-12-12.

**Contexto.** O portfólio é para recrutadores entrarem em contato, então precisa de um link público. O app só roda no computador do Samuel. Desenho completo em `docs/superpowers/specs/2026-12-12-fase-3-portfolio-design.md`.

**Decisão.**

- Monta-se no app e publica-se **só a página**: um `index.html` sem script, com fontes dentro e uma política (CSP) que bloqueia qualquer pedido a outros sites. O resto do app continua privado.
- Uma função (`renderPage`) gera o texto com `react-dom/server`, que escapa tudo o que foi digitado. A prévia mostra esse texto num `iframe` com `sandbox` e o download salva o mesmo texto.
- Nada é público por padrão: o e-mail da conta não é copiado, nenhum aprendizado vem marcado, e de um aprendizado saem só a ideia e a data. Desfazer o carimbo tira o aprendizado da página.
- Nome, descrição e link vêm de `Project`, sem cópia. A história fica em `PortfolioProject` e some junto com o projeto.
- Sem nome, contato ou projeto, não dá para baixar.

**Consequências.**

- Mudou algo, é preciso baixar e publicar de novo.
- As cores da página são uma cópia das de `globals.css`; um teste acusa diferença.
- Quando o app for online, a mesma função pode servir um endereço público.

**Publicação (2026-12-12).** A página está em https://samuel-davi.github.io, no repositório público `Samuel-Davi/samuel-davi.github.io` (GitHub Pages, branch `main`, só o `index.html`). Cada atualização é um novo download, enviado com o OK do Samuel.

## ADR-011: projetos fixados e ordem própria

**Status:** aceita em 2026-12-12.

**Contexto.** A lista de projetos era sempre alfabética. Com 17 projetos, os do momento ficavam no meio.

**Decisão.**

- `Project.pinned` põe o projeto no topo; `Project.position` guarda o lugar. Quem nunca foi arrumado tem posição nula e fica no fim, por nome: sem arrumar nada, a lista continua alfabética.
- `PUT /projects/order` recebe **todos** os projetos na nova ordem e recusa (409) se a lista mudou. Os fixados vêm antes sempre, e cada grupo é arrumado separadamente.
- A ordem muda num modo à parte ("Mudar ordem"), com alça de arrastar e setas. A lista do dia a dia só ganha o alfinete.

**Consequências.**

- A mesma ordem vale onde os projetos são escolhidos (filtros e formulários).
- A ordem do portfólio continua sendo outra, escolhida lá.

## ADR-012: app online na Vercel e na Neon

**Status:** aceita em 2026-12-12. No ar desde 2026-12-13, com os dados do Samuel.

**Contexto.** O Samuel quer registrar pelo celular, sem depender do computador ligado e sem custo. Desenho completo em `docs/superpowers/specs/2026-12-12-fase-4-online-design.md`.

**Decisão.**

- Dois projetos na Vercel (`apps/web` e `apps/api`), em São Paulo, e Postgres na Neon. Só a `main` publica. O build da API gera o cliente do Prisma (o cache da Vercel guarda o antigo) e roda as migrations antes de entrar no ar.
- **API fechada:** com `PROXY_SECRET`, a API recusa (403) quem não manda o segredo; só `/health` fica aberto (hoje também os dois caminhos do bot: ADR-015). Em produção ele é obrigatório. O site manda o endereço do visitante em `X-Client-Ip`, aceito só junto do segredo, porque a Vercel troca o `X-Forwarded-For` entre os dois.
- **Limites no banco** (`RateLimit`): login, títulos de link e sugestões da IA. Uma contagem por janela fixa, feita num comando só, com a chave guardada como resumo (HMAC) e apagada depois da janela.
- **Prints:** acima de 1 MB, o navegador reduz antes de enviar (lado menor até 2000 px, 16 milhões de pixels no total). A API guarda até 4 MB.
- Em produção não há Swagger. O site não pode ser aberto dentro de outro site nem entra nos buscadores.
- `ONLINE_APP_URL` no `.env` local liga a faixa que diz que aquela é a cópia de desenvolvimento e cobra o backup depois de 7 dias.

**Consequências.**

- `JWT_SECRET` também protege as chaves dos limites: trocá-lo encerra as sessões e zera as contagens.
- O banco da Neon precisa ser **Postgres 16**: o `pg_dump` do container não lê versões mais novas.
- O Dockerfile da API continua no repositório, como reserva se a função não servir.

## ADR-013: app instalável, sem guardar dados no aparelho

**Status:** aceita em 2026-12-13.

**Contexto.** Aberto pelo ícone do celular, o app ainda mostrava a barra do navegador. É a entrega 2 da fase 4.

**Decisão.**

- `app/manifest.ts` e os ícones em PNG fazem o app abrir em janela própria. No iPhone, quem faz isso são as tags `apple-*` do `layout.tsx`.
- `public/sw.js` guarda só `/offline.html` e `/theme.js`, e só responde quando a página não carrega. Nenhuma página ou resposta da API fica no aparelho. Mudou um dos dois arquivos? Troque a versão em `CACHE`.
- Com o app aberto e sem conexão, uma faixa no topo avisa que não dá para salvar.
- No Android, "Compartilhar" abre `/jardim?title=…&text=…&url=…`; o formulário é preenchido e o endereço é limpo em seguida. Nada é salvo sem a pessoa confirmar.
- `theme.js` define a cor da barra do celular (`theme-color`), porque ela segue o tema escolhido no app, e não só o do sistema.

**Consequências.**

- O link compartilhado passa pelo endereço da página e pode aparecer nos registros de acesso da Vercel.
- Imagens não podem ser compartilhadas direto para o jardim; o print continua sendo escolhido no formulário.

## ADR-014: andamento dos projetos, com passos e urgência calculada

**Status:** aceita em 2026-12-23.

**Contexto.** A página de um projeto mostrava só os aprendizados. O Samuel toca muitos projetos ao mesmo tempo e quer ver onde está em cada um, o que falta e o que é mais urgente. É a entrega 1 da fase 5; o bot do Telegram e a revisão semanal vêm depois. Desenho completo em `docs/superpowers/specs/2026-12-23-fase-5-andamento-dos-projetos-design.md`.

**Decisão.**

- `Project` ganha situação (`stage`), meta, prazo e importante. Situação nula é "a classificar", o estado dos projetos que já existiam; depois de classificado, um projeto não volta a ela.
- O que falta é uma **lista de passos** (`ProjectStep`), e o primeiro aberto é o próximo. Um campo "próximo passo" ao lado de um texto "o que falta" pediria duas edições a cada avanço, e um dos dois ficaria velho.
- A urgência **não é guardada**: `attention.ts`, em `packages/shared`, calcula o motivo com a data de hoje no fuso da pessoa. "Hoje" acompanha o dia enquanto o app está aberto. Só vale para ativos, e o primeiro motivo que servir decide: prazo vencido, prazo em até 7 dias, importante, mais de 10 dias sem atualização. A regra fica ali para a API usar a mesma quando o bot chegar.
- Entre os ativos, a **urgência vence o alfinete**, que só desempata (ADR-011). Se um fixado sem prazo ficasse acima de um vencido, a lista deixaria de dizer em que mexer. Nos outros grupos, a ordem continua a mesma.
- `progressAt`, a data da última atualização, é gravada **só pelo servidor**: quando situação, meta, prazo ou importância mudam de valor, a cada gravação nos passos e quando um projeto é criado já com situação. Nome, descrição, link, alfinete e carimbo não contam. Enquanto o projeto está a classificar, fica nula.

**Consequências.**

- `GET /projects` mantém a ordem de antes, usada nos filtros e formulários; quem agrupa e ordena por urgência é a tela.
- Os campos novos não vão para a página do portfólio, que escolhe os seus um a um; um teste e2e trava isso.
- "Sem novidade" mede o que foi registrado no app, não o trabalho feito no projeto (hoje também conta o último envio ao GitHub: ADR-015).
- Reabrir um passo perde a data em que ele foi feito: não há histórico.

## ADR-015: bot do Telegram na API, com leitura diária do GitHub

**Status:** aceita em 2026-12-24.

**Contexto.** O painel da ADR-014 só ajuda quando o Samuel lembra de abrir o app. Ele quer saber o que é mais urgente e marcar o que terminou longe do computador, sem pagar por um servidor. É a entrega 2 da fase 5. Desenho completo em `docs/superpowers/specs/2026-12-24-fase-5-bot-do-telegram-design.md`.

**Decisão.**

- **O bot roda na API da Vercel**, e o Telegram a chama a cada mensagem. É um bot novo, que atende um chat e uma conta só. O bot que já existia depende do computador ligado, e um VPS custa e dá manutenção.
- A ordem e os motivos vêm do mesmo `attention.ts` da tela Projetos, para os dois nunca discordarem.
- **Marcar é sempre por botão**, que leva o id de um passo exato. Texto digitado não marca nada: uma mensagem repetida ou um botão antigo não pode concluir o passo errado.
- **A API lê o GitHub uma vez por dia**, antes do resumo: `pushed_at` de cada projeto ativo com link de lá, em qualquer branch, gravado em `Project.pushedAt`. "Sem novidade" conta da data mais recente entre ele e `progressAt`, que um envio nunca altera. O GitHub avisar a API seria na hora, mas pediria configuração em cada repositório. O endereço é fixo, com dono e repositório validados, então não passa pelo `PageReader` (ADR-008).
- **Dois caminhos ficam fora do `PROXY_SECRET`** (ADR-012), porque quem chama não é o site: `/telegram/webhook` e `/telegram/daily`. Cada um confere o próprio segredo, em tempo constante, antes de qualquer outra coisa. Outro chat é ignorado em silêncio.
- **Configuração por variáveis**, sem tela, porque só uma pessoa usa. Sem as cinco obrigatórias, os dois caminhos respondem 404 e o log diz qual falta; um erro ali nunca derruba o app.
- **Um resumo por dia, sem nova tentativa.** O dia é reservado em `User.summarySentOn` antes de ler o GitHub e enviar, porque a Vercel pode chamar duas vezes. Sem nenhum motivo de urgência, nada é enviado.

**Consequências.**

- Se algo falhar depois de reservar o dia, não há resumo até o seguinte; a falha vai para o log e o `/hoje` continua funcionando.
- O envio ao GitHub aparece com até um dia de atraso, e o de colegas também conta. O que não foi enviado, ou está fora do GitHub, não conta.
- Com o bot desligado, o GitHub também não é lido, e `pushedAt` para no tempo.
- O horário é fixo em UTC (11h, 7h em Manaus) e o plano gratuito da Vercel não garante o minuto. O fuso da pessoa só decide que dia é.
- A primeira resposta depois de um tempo parado pode demorar alguns segundos.
- Nomes de projetos e passos passam pelo Telegram e ficam no histórico da conversa.

## ADR-016: vagas e concursos em seção própria

**Status:** aceita em 2026-12-25.

**Contexto.** Uma busca diária, em outro projeto, já encontra vagas e concursos, mas nada registrava o que acontecia depois da candidatura, e o que mais se perde de vista é quem não respondeu. Desenho completo em `docs/superpowers/specs/2026-12-25-fase-6-vagas-e-concursos-design.md`; esta ADR cobre as entregas 1 (tela e bot) e 2 (a entrada da busca).

**Decisão.**

- **Seção própria**, com a tabela `Opportunity`, e não um projeto por vaga: as etapas e os resultados são outros, e as duas listas ficariam misturadas.
- Grupo, dias sem resposta e "passou do prazo" são **calculados** por `opportunities.ts`, em `packages/shared`, com o hoje do fuso da pessoa, **nunca gravados**. A tela e o bot usam a mesma regra. Uma vaga aplicada ou em entrevista está sem resposta depois de mais de 10 dias, o limite de um projeto parado.
- **Encerrar guarda o resultado** (`outcome` e `closedOn`) e não muda a etapa: depois de "Encerrar", reabrir (na tela ou no "Desfazer" do bot) devolve tudo como era. Já uma recusa registrada em "Respondeu" grava também a data da resposta, que reabrir não desfaz. "Em espera" e "prova marcada" não são etapas; vêm das datas.
- No bot, `/hoje` e o resumo da manhã listam **no máximo 3 itens**, primeiro entrevista ou prova, depois fim de inscrição, depois falta de resposta, e contam o resto em "E mais N no app.". No resumo da manhã, uma falta de resposta **aparece no 11º dia e depois uma vez por semana**, para não repetir a mesma vaga até o bot ser silenciado; entrevista, prova e fim de inscrição entram todo dia, do 7º dia antes até o próprio dia, e o fim de inscrição só enquanto o item está em Para decidir.
- No menu, Vagas entra depois de Projetos. No celular a barra continua com cinco: Ajustes vira um ícone no topo.
- **A busca envia para `POST /opportunities/import`**, fora do `PROXY_SECRET` só nesse caminho exato, como os do bot (ADR-015). O segredo é próprio (`IMPORT_SECRET`), e a conta é a de `TELEGRAM_USER_EMAIL`; sem uma das duas variáveis, 404. O segredo é conferido **antes de ler o corpo**, e só depois dele o limite sobe de 100 kB para 4 MB. Contrato em `docs/vagas-import.md`.
- **Reenviar é seguro.** O item é reconhecido pelo id da busca ou, se foi cadastrado à mão, pelo mesmo link e tipo. Etapa, resultado, anotações e datas da pessoa nunca mudam, campo vazio não apaga nada, e item encerrado não muda. No que ela editou ou cadastrou à mão (`edited`), a busca só preenche o que está vazio.
- Cada item é conferido sozinho: um inválido volta como recusado e não derruba os outros. Texto longo é cortado; link e id, nunca, porque cortados seriam outros.

**Consequências.**

- Se o resumo não sair no dia certo, aquela falta de resposta só volta nele na semana seguinte; no `/hoje`, continua entrando, mas com mais de 3 itens pode ficar só na contagem.
- A entrada da busca está pronta, mas não publicada, e só liga quando o `IMPORT_SECRET` for criado. Nota e por que indicou só ela preenche; no cadastro à mão ficam vazios.
- Depois de editar um item, ou de a busca se ligar a um cadastrado à mão, uma data nova que a busca encontre não entra se a antiga estiver preenchida.
- Um item encerrado que foi cadastrado à mão não é ligado à busca: enquanto existir, segura todo item com o mesmo link e tipo.
- Nada daqui vai para a página do portfólio.
