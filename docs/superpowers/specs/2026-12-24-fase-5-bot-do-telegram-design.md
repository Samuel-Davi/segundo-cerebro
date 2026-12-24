# Segundo Cérebro: fase 5 (andamento dos projetos), entrega 2: bot do Telegram

Data: 2026-12-24. Situação: aprovada pelo Samuel em 2026-12-24.

## Intenção

O painel da entrega 1 só ajuda quando o Samuel lembra de abrir o app. Com o bot, ele fica sabendo o que é mais urgente e marca
o que terminou **longe do computador**, e um resumo de manhã avisa sem ele precisar perguntar.

Sucesso é ler o resumo do dia no celular, saber em qual projeto mexer e marcar um passo como feito com um toque.

## Metas

- Responder `/hoje`, `/proximo` e `/feito` com o computador desligado.
- Mandar um resumo por dia, de manhã, **só quando algum projeto pede atenção**.
- Fazer o que foi enviado ao GitHub contar como novidade do projeto, sem registro à mão.
- Usar a mesma regra de urgência do app, para os dois nunca discordarem.

## Fora de escopo

- Revisão semanal (entrega 3).
- Criar ou editar projetos, passos, metas e prazos pelo Telegram: isso continua no app.
- GitLab, pastas sem repositório no GitHub e alterações ainda não enviadas.
- Qualquer mudança no agentbridge.
- Tela de configuração do bot, mais de uma pessoa, grupos e IA.

## O que tornaria a entrega um fracasso

- O resumo virar ruído e ele silenciar o bot.
- Um passo ser marcado como feito sem ele ter pedido.
- Alguém de fora conseguir ler ou mudar os projetos pelo bot.
- Um token aparecer no repositório, em log ou em mensagem.

## Abordagens consideradas

Onde o bot roda:

| | Como | Troca |
| --- | --- | --- |
| **API na Vercel (escolhida)** | O Telegram chama a API a cada mensagem. | Funciona com o computador desligado e não precisa de outro servidor. A primeira resposta depois de um tempo parado pode demorar alguns segundos. |
| agentbridge | O bot atual ganha os comandos. | Já existe, mas depende do computador ligado e de um acesso próprio à API. |
| VPS | Um servidor só para o bot. | Sempre ligado, mas custa e dá manutenção. |

Como chegam os dados do git:

| | Como | Troca |
| --- | --- | --- |
| **A. A API lê o GitHub (escolhida)** | Uma vez por dia, antes do resumo. | Pouca configuração. Só vê o que foi enviado, com até um dia de atraso. |
| B. O GitHub avisa a API | A cada envio. | Na hora, mas pede configuração em cada repositório. |
| C. O agentbridge lê as pastas | O computador manda os dados. | Vê também o que não está no GitHub, mas depende do computador ligado. |

O Samuel escolheu o bot longe do computador, com resumo de manhã, e o caminho **A**, em 2026-12-24.

## A conversa

É um **bot novo**, criado no BotFather: o Telegram não deixa um mesmo bot receber mensagens pela API e pelo agentbridge.

O resumo da manhã e o `/hoje` mostram os ativos com motivo de urgência, até 3, na ordem do app:

```
Bom dia! 3 projetos pedem atenção:

1. Site da padaria · Vence em 2 dias
   Próximo: testar o formulário no celular
2. App de receitas · Importante
   Próximo: revisar a busca
3. App de treinos · Sem novidade há 16 dias
   Sem próximo passo

[Feito: Site da padaria]
[Feito: App de receitas]
[Abrir projetos]
```

| Comando | Resposta |
| --- | --- |
| `/hoje` | A lista acima, a qualquer hora. Sem nenhum motivo: "Nada pede atenção hoje." Com mais de 3: "E mais 2 no app." |
| `/proximo` | O próximo passo de cada projeto ativo, por urgência, até 10. |
| `/proximo receitas` | Situação, motivo, meta e os 3 próximos passos desse projeto, com o botão Feito para o primeiro. |
| `/feito` | "Qual passo você terminou?", com um botão para o próximo passo de cada ativo, até 10. |
| `/start`, `/ajuda` ou outro texto | A lista de comandos. |

- **O nome** pode ser só uma parte, sem diferenciar maiúsculas ou acentos. Um nome igual vence. Se vários servirem, o bot lista
  os nomes; se nenhum, diz que não achou. Vale para projetos ativos e pausados.
- **Marcar é sempre por botão**, e o botão aponta para um passo exato. Nenhum texto digitado marca nada: se o Telegram repetir
  a mensagem, ou se o botão for de uma mensagem antiga, o passo errado não é marcado.
- Depois do toque, o bot responde "Feito: revisar a busca. Próximo: trocar as fotos", com o botão **Desfazer**, que devolve o
  passo ao topo da lista. Se o passo já estava feito ou foi apagado, ele diz isso e não muda nada.
- Mensagens em texto puro, sem formatação: nomes e passos vão como foram escritos. Sem emoji como ícone.

## O resumo da manhã

- Todo dia, entre **7h e 7h59 de Manaus** (11h UTC). O plano gratuito da Vercel não garante o minuto.
- Primeiro lê o GitHub, depois calcula a urgência e manda. Sem nenhum motivo, não manda nada.
- No máximo um por dia, mesmo se a Vercel chamar duas vezes: a data do dia é gravada antes do envio. Se o envio falhar, naquele
  dia não há resumo, a falha vai para o log e o `/hoje` continua funcionando.

## Dados do GitHub

- Lidos uma vez por dia para cada projeto **ativo** cujo link seja `https://github.com/dono/repositorio`, com ou sem `.git`,
  barra final ou caminho depois.
- O dado é a data do **último envio ao repositório, em qualquer branch** (`pushed_at`). Só a branch principal não serviria: o
  trabalho costuma ficar em outras. Envios de colegas também contam.
- "Sem novidade" passa a contar da data **mais recente** entre a última atualização no app e o último envio. Um envio nunca
  marca passo, muda situação ou altera `progressAt`.
- A página do projeto mostra "Último envio ao GitHub: 21/12/2026", quando houver.
- Se a leitura de um projeto falhar, fica a data anterior e o resumo termina com "Não consegui ler o GitHub de: App de treinos."
  Uma falha não impede as outras leituras nem o resumo.

## Dados

Migration aditiva:

- `Project.pushedAt`: instante do último envio, gravado só pelo servidor. Volta a nulo quando o link do projeto muda.
- `User.summarySentOn`: data (`@db.Date`), no fuso da pessoa, do último resumo.

`pushedAt` entra no `Project` de `packages/shared`, e `projectAttention` passa a usá-lo. Ele não vai para a página do portfólio.

## API

- `POST /telegram/webhook`: recebe as mensagens. Exige o cabeçalho `X-Telegram-Bot-Api-Secret-Token`.
- `GET /telegram/daily`: o resumo. Chamado pelo agendamento da Vercel (`crons` em `apps/api/vercel.json`), exige
  `Authorization: Bearer` com `CRON_SECRET`.
- As duas são chamadas de fora do site, então saem do bloqueio do `PROXY_SECRET`, só esses dois caminhos exatos. Cada uma
  confere o próprio segredo, em tempo constante, antes de qualquer outra coisa.
- O Telegram chama o endereço da própria API, não o do site. O `pnpm telegram:setup` confere antes se esse endereço responde
  `/health` de fora; se a Vercel o estiver protegendo, ele para e explica.
- Mensagem de outro chat é ignorada em silêncio, com resposta 200. Erro interno também responde 200, com "Não consegui agora.
  Tente de novo.", para o Telegram não ficar repetindo.
- O botão leva só o id do passo: o Telegram limita esse dado a 64 bytes, e dois ids não cabem. O projeto é achado pelo passo,
  sempre dentro da conta da pessoa.
- Concluir e reabrir usam o `StepsService` que já existe, com as mesmas regras do app.
- O GitHub é lido em `api.github.com`, endereço fixo, com dono e repositório validados e limite de 8 segundos por leitura. Por
  isso não passa pelo `PageReader` (ADR-008).

## Configuração

Tudo fica nas variáveis da API na Vercel, digitadas pelo Samuel. Sem as do Telegram, as duas rotas respondem 404 e o app
funciona como hoje. Com só uma parte delas, o bot fica desligado e o log diz qual falta: um erro na configuração do bot nunca
derruba o app.

| Variável | O que é |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | O token do bot novo, do BotFather |
| `TELEGRAM_CHAT_ID` | O chat do Samuel. É o mesmo número que o agentbridge usa |
| `TELEGRAM_USER_EMAIL` | A conta do app que o bot atende |
| `TELEGRAM_WEBHOOK_SECRET` e `CRON_SECRET` | Dois segredos gerados com `openssl rand -hex 32` |
| `APP_URL` | O endereço do site, para o botão "Abrir projetos". Sem ela, o botão não aparece |
| `GITHUB_TOKEN` | Opcional: token só de leitura. Sem ele, só repositórios públicos, com risco de esbarrar no limite do GitHub |

`pnpm telegram:setup`, rodado pelo Samuel no próprio terminal, pede o token e o segredo sem mostrá-los, diz ao Telegram o
endereço da API e cadastra os comandos no menu do bot. Para desligar o bot, apagam-se as variáveis do
Telegram e `CRON_SECRET`, e a API é publicada de novo. Revogar o token no BotFather só faz o bot parar de responder; é o
certo se o token vazou.

## Testes

- Nenhum teste chama o Telegram ou o GitHub: cada um tem um cliente falso em `apps/api/src/testing`.
- Cobertura obrigatória: segredo ausente ou errado; outro chat; mensagem repetida; botão antigo, de passo feito e de passo
  apagado; nome ambíguo; dois resumos no mesmo dia; dia sem urgência; GitHub fora do ar; troca de link; portfólio sem `pushedAt`.

## Pronto quando

- Com o computador desligado, os três comandos respondem no celular, e um passo marcado ali aparece feito no app.
- O resumo chega de manhã com a mesma ordem e os mesmos motivos da tela Projetos.
- Um envio ao GitHub tira o projeto de "Sem novidade" no dia seguinte.
- Lint, typecheck, testes, e2e e build passam; ADR-015, README e `.env.example` atualizados.
- Publicado com o OK do Samuel, depois de `pnpm db:backup:online`.

## Decisões minhas, para o Samuel conferir

- **"Esperando você" sai do plano.** A entrega 1 previa esse motivo para agentes parados. O agentbridge já avisa isso no bot
  dele, e trazê-lo para cá voltaria a depender do computador.
- **Resumo todos os dias, inclusive fim de semana**, com até 3 projetos.
- **`/feito` sempre pede um toque**, em vez de marcar direto.
- **Envio de colega conta como novidade** nos projetos em grupo.
- **Configuração por variáveis**, sem tela, porque só uma pessoa usa.

## Fica com quem constrói

Os textos menores, a divisão em arquivos dentro de `apps/api/src/telegram` e `apps/api/src/github`, e a divisão em tarefas.
