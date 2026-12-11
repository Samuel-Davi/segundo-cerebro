# Segundo Cérebro

App pessoal e local para reunir três painéis: **Aprendizados** (banco de estudos), **Jardim** (registro visual) e **Portfólio** (carreira). Hoje a base: login, cadastro, barra lateral com as três seções vazias, **Ajustes** (nome, fuso, tema, sair) e a API de temas.

Roda só no computador por enquanto. Para o guia técnico (regras, mapa do código, cuidados), veja [CLAUDE.md](CLAUDE.md). Decisões ficam em [docs/DECISIONS.md](docs/DECISIONS.md).

## Requisitos

- Node 22 (`.nvmrc`)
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

O Postgres deste projeto usa a porta **5433** e seu próprio volume, então convive com o Routinely (5432) sem misturar dados.

## Como testar

```bash
pnpm lint
pnpm typecheck
pnpm test            # unidade (API e web)
pnpm test:e2e        # API com banco segundo_cerebro_test (precisa do db:up)
pnpm build
```

Nenhum teste chama um LLM de verdade.

## Backup

```bash
pnpm db:backup       # grava backups/segundo-cerebro-AAAA-MM-DD.sql
```

O comando precisa do container `segundo-cerebro-db` de pé (`pnpm db:up`). A pasta `backups/` fica fora do git.

Um backup só protege se sair do computador: copie o arquivo `.sql` mais recente para um HD externo ou para outro lugar seguro, por exemplo:

```bash
cp backups/segundo-cerebro-*.sql /caminho/do/disco-externo/
```

Para restaurar um arquivo em um banco vazio: `docker compose exec -T db psql -U segundo -d segundo_cerebro < backups/<arquivo>.sql`.

**Nunca** rode `docker compose down -v`: ele apaga o volume com os dados.
