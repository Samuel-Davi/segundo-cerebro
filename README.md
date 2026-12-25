# Segundo Cérebro

App pessoal que junta num lugar só **Aprendizados** (banco de estudos), **Projetos**, **Vagas** (candidaturas e concursos), **Jardim** (links e prints guardados) e **Portfólio** (carreira). A ideia central: um aprendizado só conta quando vira uso num projeto.

Funciona no computador e no celular. O meu está online com cadastro fechado, porque guarda dados pessoais; para experimentar, [rode no seu computador](#como-subir). A página que a seção Portfólio gera está em [samuel-davi.github.io](https://samuel-davi.github.io).

## O que já dá para fazer

- **Registrar um aprendizado** só com a ideia e o tipo de fonte (aula, curso, livro, palestra, artigo), no celular ou no computador, e completar depois com a fonte, como aplicar e os temas.
- **Ligar o aprendizado a projetos** e marcar **"Apliquei"**: o projeto recebe um carimbo com a data, que pode ser trocada ou desfeita.
- **Acompanhar o andamento dos projetos**: situação, meta, prazo e lista de passos, com os ativos em ordem de urgência e o motivo escrito.
- **Consultar os projetos pelo Telegram** (opcional): o que pede atenção, o próximo passo de cada um e marcar um passo como feito com um toque. De manhã chega um resumo, só quando algo pede atenção. O último envio ao GitHub conta como novidade do projeto.
- **Acompanhar vagas e concursos** (ainda não publicado no meu app online): cadastrar à mão, marcar a etapa, ver há quantos dias uma empresa não responde, encerrar e reabrir. Uma busca automática também pode [enviar o que encontra](docs/vagas-import.md). Com o bot ligado, ele avisa de entrevista, prova, fim de inscrição e falta de resposta.
- **Fixar projetos** e mudar a ordem deles.
- **Abrir a página de um projeto** e ver o que você quer aplicar nele e o que já aplicou.
- **Acompanhar os contadores** (total, aplicados, % aplicado, nesta semana) e filtrar por tema, projeto e situação.
- **Guardar links e prints no Jardim** com o porquê de cada um, nos mesmos temas dos aprendizados, e achar depois por texto, tema ou tipo. O título do link vem sozinho.
- **Ver o mapa por tema**: cada tema com seus aprendizados, links, prints e projetos, e os temas que cruzam com ele.
- **Pedir à IA uma sugestão** de tipo e temas (opcional: aparece quando há `GEMINI_API_KEY` no `.env`; a imagem de um print nunca é enviada).
- **Ajustar** nome, fuso, aparência clara ou escura e os temas (criar, renomear, mudar a cor, apagar).

O Portfólio monta uma página para recrutadores, num arquivo `index.html` que você baixa. Publicar é um passo à parte.

No celular, dá para **instalar como aplicativo**. No Android, "Compartilhar" de outro app abre o Jardim com o link preenchido.

## Como é feito

Monorepo em TypeScript, com os mesmos schemas zod validando a API, os formulários e a saída da IA.

| Parte             | Com o quê                                                                       |
| ----------------- | ------------------------------------------------------------------------------- |
| `apps/web`        | Next.js 16, React 19, Tailwind 4, TanStack Query (dados) e Redux (estado de UI) |
| `apps/api`        | NestJS 11, Prisma 6, PostgreSQL 16                                              |
| `packages/shared` | Schemas zod, cores dos temas e contas de data no fuso da pessoa                 |
| Testes            | Vitest, Testing Library e MSW na web; Jest e Supertest, com banco real, na API  |
| Online            | Vercel e Neon, em São Paulo; testes no GitHub Actions                           |

Algumas escolhas que valem a leitura: [como a API busca o título de um link sem alcançar a rede interna](docs/DECISIONS.md#adr-008-título-prints-e-sugestão-da-ia-no-jardim), [limites de tentativa que funcionam com várias cópias da API](docs/DECISIONS.md#adr-012-app-online-na-vercel-e-na-neon) e [app instalável que não guarda dados no aparelho](docs/DECISIONS.md#adr-013-app-instalável-sem-guardar-dados-no-aparelho).

O código foi escrito com o Claude Code; as decisões de produto e de visual são minhas, e os desenhos de cada fase estão em [docs/superpowers](docs/superpowers).

Para o guia técnico (regras, mapa do código, cuidados), veja [CLAUDE.md](CLAUDE.md). Decisões ficam em [docs/DECISIONS.md](docs/DECISIONS.md), o produto em [PRODUCT.md](PRODUCT.md) e o visual em [DESIGN.md](DESIGN.md).

## Requisitos

- Node 24 (`.nvmrc`)
- pnpm (versão do campo `packageManager` do `package.json`)
- Docker, para o Postgres local

## Como subir

```bash
cp .env.example .env     # ajuste JWT_SECRET antes de usar para valer
pnpm install
pnpm db:up               # Postgres na porta 5433
pnpm dev                 # shared em watch + API (3101) + web (3100)
```

Abra <http://localhost:3100>, crie uma conta e entre. A documentação da API fica em <http://localhost:3101/docs>.

O Postgres usa a porta **5433**, aberta só para o próprio computador, e um volume próprio.

## Como testar

```bash
pnpm lint
pnpm typecheck
pnpm test            # unidade (API e web)
pnpm test:e2e        # API com banco segundo_cerebro_test (precisa do db:up)
pnpm build
```

Nenhum teste chama um LLM, o Telegram ou o GitHub de verdade.

## Online

Dois projetos na Vercel, do mesmo repositório, e um banco na Neon (**Postgres 16**, São Paulo). Só a `main` publica. Os segredos são digitados nos painéis, nunca no repositório (ADR-012).

| Projeto | Pasta      | Variáveis (só em Production)                                                                                      |
| ------- | ---------- | ----------------------------------------------------------------------------------------------------------------- |
| API     | `apps/api` | `DATABASE_URL` (endereço com pool), `DIRECT_URL` (endereço direto), `JWT_SECRET`, `PROXY_SECRET`, `TRUST_PROXY=1` |
| Site    | `apps/web` | `API_INTERNAL_URL` (endereço da API), `PROXY_SECRET` (o mesmo da API)                                             |

Cada segredo dessa tabela é um texto próprio, gerado com `openssl rand -base64 48`. O cadastro fica fechado; para abrir por um momento, `REGISTRATION_ENABLED=true` na API.

## Bot do Telegram

Opcional. Roda na própria API, então responde com o computador desligado (ADR-015). Comandos: `/hoje`, `/proximo`, `/proximo` com parte do nome de um projeto, `/feito` e `/ajuda`. O resumo da manhã sai entre 7h e 7h59 de Manaus. `/hoje` e o resumo trazem um segundo bloco, com até três vagas ou concursos: entrevista ou prova e fim de inscrição nos próximos 7 dias, e vaga sem resposta há mais de 10, que tem o botão "Encerrar" (com "Desfazer"). No resumo, a falta de resposta aparece no 11º dia e depois uma vez por semana.

### Ligar

1. **Backup:** `pnpm db:backup:online`, porque a publicação atualiza o banco.
2. **Criar o bot:** no Telegram, mande `/newbot` ao [@BotFather](https://t.me/BotFather) e guarde o token. Tem de ser um bot só para isto: ligar aqui um que já é usado em outro lugar faz o outro parar de receber mensagens. Abra a conversa com ele e mande `/start`; sem isso, ele não pode escrever para você.
3. **Variáveis:** digite no projeto da **API** na Vercel, só em Production:

   | Variável                                  | O que é                                                                                        |
   | ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
   | `TELEGRAM_BOT_TOKEN`                      | O token do BotFather                                                                           |
   | `TELEGRAM_CHAT_ID`                        | O número do seu chat (abaixo)                                                                  |
   | `TELEGRAM_USER_EMAIL`                     | O e-mail da conta do app que o bot atende                                                      |
   | `TELEGRAM_WEBHOOK_SECRET` e `CRON_SECRET` | Dois segredos diferentes, cada um gerado com `openssl rand -hex 32`                            |
   | `APP_URL` (opcional)                      | O endereço do site, com `https://`. Sem ele, não há os botões "Abrir projetos" e "Abrir vagas" |
   | `GITHUB_TOKEN` (opcional)                 | Token só de leitura (abaixo). Sem ele, só repositórios públicos, e o GitHub limita as leituras |

   As cinco primeiras são obrigatórias. Se faltar alguma, o bot fica desligado, o app funciona igual e o log da API diz qual falta.

4. **Publicar:** uma variável nova ou mudada só vale depois de uma nova publicação da API (na Vercel, "Redeploy").
5. **Conectar:** `pnpm telegram:setup`, no seu terminal. Ele confere a API e cadastra o endereço dela e os comandos no Telegram. Nada é gravado, e pode ser repetido. Ele pede:
   - **O endereço fixo da API:** na Vercel, em "Domains" do projeto da API. É o mesmo valor de `API_INTERNAL_URL` no projeto do site. O endereço de uma única publicação não serve.
   - **O token e o `TELEGRAM_WEBHOOK_SECRET`:** não aparecem na tela.
6. **Testar:** mande `/ajuda` e `/hoje` ao bot. Se algo falhar:
   - **Nenhum dos dois responde:** confira o `TELEGRAM_CHAT_ID` e o `TELEGRAM_BOT_TOKEN` na Vercel. Se você mudou o segredo na Vercel, repita o passo 5.
   - **`/hoje` responde "Não consegui agora. Tente de novo.":** confira o `TELEGRAM_USER_EMAIL`.
   - **`/ajuda` responde e `/hoje` não:** confira o `APP_URL`, que o Telegram pode ter recusado. É só o endereço do site, sem `/projetos`.

**O número do chat** é o mesmo em todos os bots com que você conversa: se já usa outro, copie o dele. Se não, faça isto depois do `/start` e antes do passo 5. Cole o token (ele não aparece) e procure o número em `"chat":{"id":…`:

```bash
read -rs T && echo "url=https://api.telegram.org/bot$T/getUpdates" | curl -s -K -; unset T
```

**O token do GitHub:** em Settings → Developer settings → Fine-grained tokens, escolha "Only select repositories" com os repositórios necessários e, em permissões, só **Metadata: Read-only**. Ele tem validade: quando vencer, o próximo resumo enviado avisa que não conseguiu ler o GitHub. Um repositório privado de outra pessoa pode ficar fora do alcance do token; nesse caso, os resumos dizem que não conseguiram ler aquele projeto.

### Desligar

Apague as variáveis `TELEGRAM_*` e `CRON_SECRET` do projeto da API na Vercel e publique de novo. O GitHub também deixa de ser lido. Se usa a entrada da busca de vagas, mantenha o `TELEGRAM_USER_EMAIL`.

Se o token vazou, revogue-o no BotFather (`/revoke`). Só isso não desliga o bot: ele para de responder, mas a API continua tentando mandar o resumo.

## Entrada da busca de vagas

Opcional, e ainda não publicada no meu app online. Outro programa manda as vagas e os concursos que encontrou para `POST /opportunities/import`, na API, e eles aparecem em "Para decidir". Para ligar, digite no projeto da **API** na Vercel, só em Production, e publique de novo:

| Variável              | O que é                                                              |
| --------------------- | -------------------------------------------------------------------- |
| `IMPORT_SECRET`       | Um segredo só para isto, gerado com `openssl rand -hex 32`           |
| `TELEGRAM_USER_EMAIL` | O e-mail da conta que recebe os itens, o mesmo do bot (se já existe) |

Sem uma das duas, ou com um segredo de menos de 32 caracteres, a rota responde 404. Quem envia precisa do endereço da API, do segredo e de [docs/vagas-import.md](docs/vagas-import.md), que explica os campos e as respostas. Para desligar, apague o `IMPORT_SECRET` e publique de novo.

## Backup

```bash
pnpm db:backup       # grava backups/segundo-cerebro-AAAA-MM-DD.sql
```

O app online tem o seu: `pnpm db:backup:online` grava `backups/segundo-cerebro-online-AAAA-MM-DD.sql`. Antes, crie o arquivo `.env.production` na raiz (fora do git) com `DIRECT_URL=` e o endereço direto do banco na Neon.

Esqueceu a senha? `pnpm password:reset` define outra no banco local e `pnpm password:reset:online`, no app online (usa o mesmo `.env.production`). A senha é digitada no terminal, sem aparecer, e as sessões abertas são encerradas.

Esses comandos precisam do container `segundo-cerebro-db` de pé (`pnpm db:up`). A pasta `backups/` fica fora do git.

Um backup só protege se sair do computador: copie o arquivo `.sql` mais recente para um HD externo ou para outro lugar seguro, por exemplo:

```bash
cp backups/segundo-cerebro-*.sql /caminho/do/disco-externo/
```

Para restaurar um arquivo em um banco vazio: `docker compose exec -T db psql -U segundo -d segundo_cerebro < backups/<arquivo>.sql`.

**Nunca** rode `docker compose down -v`: ele apaga o volume com os dados.

## Licença

[MIT](LICENSE). As fontes Inter e Piazzolla seguem a SIL Open Font License; os textos estão em [apps/web/src/app/fonts](apps/web/src/app/fonts).
