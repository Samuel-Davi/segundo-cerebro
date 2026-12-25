# Segundo Cérebro: fase 6, vagas e concursos

Data: 2026-12-25. Situação: aprovada pelo Samuel em 2026-12-25.

## Intenção

A busca diária do Samuel (outro projeto, no computador dele) já encontra e avalia vagas e concursos, mas nada registra o que
aconteceu depois da candidatura. O que ele mais perde de vista é **quem não respondeu**.

Sucesso é abrir Vagas no celular e saber, em menos de um minuto, quem sumiu, o que tem data marcada e o que falta decidir.

## Metas

- Guardar cada vaga ou concurso com a etapa atual.
- Contar sozinho há quantos dias uma empresa está sem responder, e encerrar com um toque.
- Avisar pelo bot de entrevista, prova, fim de inscrição e falta de resposta.
- Receber da busca o que passou no filtro, sem nunca desfazer o que ele marcou.

## Fora de escopo

- Cobrar retorno, contatos de recrutador e modelos de mensagem: ele quer só encerrar.
- Mudanças no projeto da busca. Outra sessão cuida disso, com o contrato descrito aqui.
- Guardar currículos ou editais, ler e-mails, agenda, gráficos e IA.
- Etapas de projeto ou carimbo em vagas, e qualquer coisa daqui na página pública do portfólio.

## O que tornaria a entrega um fracasso

- "Para decidir" virar uma pilha que ninguém olha.
- O resumo da manhã repetir a mesma vaga todo dia até ele silenciar o bot.
- Um envio da busca trazer de volta o que ele descartou, ou mudar uma etapa.
- Dar mais trabalho para manter do que uma planilha.

## Abordagens consideradas

| | Como | Troca |
| --- | --- | --- |
| **1. Seção nova no Segundo Cérebro (escolhida)** | Tabela, tela e entrada próprias. | Chega ao celular e ao bot, com as etapas certas. É a que dá mais trabalho. |
| 2. Usar Projetos | Cada vaga seria um projeto. | Quase pronta, mas mistura vagas com projetos, e as situações não servem. |
| 3. Completar o painel da busca | As etapas ficariam no computador. | A busca já está lá, mas não há celular nem bot. |

O Samuel escolheu o caminho **1** em 2026-12-25.

## Etapas

| Etapa | Vaga | Concurso |
| --- | --- | --- |
| `TO_DECIDE` | Para decidir | Para decidir |
| `APPLIED` | Aplicada | Inscrito |
| `INTERVIEW` | Entrevista | não existe |
| `OFFER` | Proposta | não existe |

- **"Em espera" não é etapa.** Toda vaga aplicada espera resposta; o app mostra há quantos dias.
- **"Prova marcada" e "aguardando resultado" também não.** Vêm da data da prova: antes dela, "Prova em 07/03"; depois, "Prova há
  5 dias, aguardando resultado". Sem data, "Prova sem data".
- **Encerrar guarda o resultado** e mantém a etapa em que estava, para "Reabrir" devolver tudo como era.

| Resultado | Vale para |
| --- | --- |
| Não me interessa | os dois, em Para decidir |
| Não respondeu, Recusada, Aceita | vaga |
| Aprovado, Não passei | concurso |
| Desisti | os dois, depois de Para decidir |

**Sai sozinho de Para decidir**, sem gravar nada, o que passou do prazo: a inscrição encerrou ou, sem data de encerramento, faz
mais de 14 dias que entrou no app. Vai para Encerradas como "Passou do prazo", e ainda dá para tocar em "Me candidatei".

## Sem resposta

Vale para vagas em Aplicada ou Entrevista, ainda abertas. Conta os dias desde a data mais recente entre a candidatura, a última
resposta e a entrevista. Com entrevista futura, não conta. **Com mais de 10 dias, a vaga está sem resposta**, o mesmo limite de
um projeto parado.

## A tela Vagas

```
Vagas                                          [Adicionar]
[Todas] [Vagas] [Concursos]

Próximos 7 dias (1)
  Empresa C · Dev júnior
  Entrevista amanhã, 14:00

Sem resposta (2)
  Empresa A · Estágio full stack
  Sem resposta há 18 dias            [Respondeu] [Encerrar]
  Empresa B · Dev júnior
  Sem resposta há 11 dias            [Respondeu] [Encerrar]

Para decidir (2)
  Órgão X · Analista de TI
  Inscrição até 04/01                [Me inscrevi] [Não me interessa]
  Empresa D · Estágio web
  Nota 82                        [Me candidatei] [Não me interessa]

Aguardando (2)
  Órgão Y · Técnico de TI
  Prova em 07/03
  Empresa E · Dev full stack
  Aplicada há 4 dias

Encerradas (9)                                        [Mostrar]
```

- Cada item aparece em **um grupo só**, o primeiro que servir: Encerradas, Para decidir, Proposta, Próximos 7 dias, Sem
  resposta, Aguardando. Na tela, Proposta vem antes de todos e Encerradas por último, fechado. Grupo vazio não aparece.
- **Ordem dentro do grupo:** data mais próxima; mais dias sem resposta; em Para decidir, fim da inscrição mais próximo e depois
  a maior nota; em Encerradas, a mais recente.
- **"Me candidatei"** (ou "Me inscrevi") guarda a data de hoje, que pode ser corrigida depois.
- **"Encerrar"** em Sem resposta fecha como "Não respondeu", sem perguntar. A linha vira "Encerrada: não respondeu", com
  "Desfazer", até ele sair da tela. "Não me interessa" faz o mesmo. Sem relógio: o aviso que some em segundos não serve para isso.
- **"Respondeu"** pergunta o que veio: Entrevista (data e hora opcionais), Proposta, Recusada ou Outra resposta. Esta última só
  recomeça a contagem.
- O filtro por tipo só aparece quando existem os dois.
- Cada item tem página própria, `/vagas/[id]`: link, local, origem, nota, por que a busca indicou, datas, anotações, etapa,
  Encerrar ou Reabrir, e Editar.
- **Apagar** só existe para o que foi cadastrado à mão. O que veio da busca se encerra; apagado, voltaria no envio seguinte.

**Menu:** Vagas entra depois de Projetos. No computador são seis itens. No celular, a barra continua com cinco: Vagas entra e
Ajustes vira um ícone no topo, ao lado do tema e de Sair.

## No bot

O `/hoje` e o resumo da manhã ganham um segundo bloco, depois dos projetos, com até 3 itens:

```
2 candidaturas pedem atenção:

1. Empresa C, Dev júnior · Entrevista amanhã, 14:00
2. Empresa A, Estágio full stack · Sem resposta há 18 dias

[Encerrar: Empresa A]
[Abrir vagas]
```

- Entram, nesta ordem: entrevista ou prova nos próximos 7 dias; fim de inscrição, em Para decidir, nos próximos 7 dias; sem
  resposta. A regra é a mesma da tela, em `packages/shared`.
- **Sem virar ruído:** no resumo da manhã, uma vaga sem resposta aparece no 11º dia e depois uma vez por semana. No `/hoje`,
  aparece sempre. Entrevista, prova e inscrição aparecem todo dia dentro dos 7.
- O resumo sai se houver projeto **ou** candidatura com motivo. "Nada pede atenção hoje." só quando não há nenhum dos dois.
- "Encerrar" fecha como "Não respondeu" e responde com "Desfazer". Se a vaga já mudou, ou não está mais sem resposta, o bot diz
  isso e não muda nada.
- Item novo em Para decidir não gera aviso: o e-mail da busca já faz isso. A busca e o resumo rodam perto das 7h, então uma
  inscrição que acaba logo pode entrar só no resumo do dia seguinte; no `/hoje`, entra na hora.
- Com mais de 3, "E mais 2 no app."

## Dados

Migration aditiva, com uma tabela `Opportunity`:

| Campo | O que é |
| --- | --- |
| `kind` | `JOB` ou `EXAM` |
| `organization`, `title` | empresa ou órgão (até 120) e cargo (até 200), obrigatórios |
| `url`, `place`, `source` | link (até 2000), local (até 120) e origem (até 60), opcionais |
| `score`, `summary` | nota de 0 a 100 e por que a busca indicou (até 500), opcionais |
| `notes` | anotações dele (até 1000) |
| `stage`, `outcome`, `closedOn` | etapa, resultado (nulo enquanto aberta) e dia em que encerrou |
| `closesOn` | último dia para se inscrever ou candidatar |
| `appliedOn`, `repliedOn` | dia da candidatura e da última resposta |
| `eventOn`, `eventTime` | dia da entrevista ou prova e hora local (`HH:MM`), opcional |
| `externalId`, `edited` | id na busca, único por pessoa, e se ele já editou o item pelo formulário |

As datas são de calendário (`@db.Date`), no fuso da pessoa, como no resto do app. Grupo, dias sem resposta e "passou do prazo"
são calculados por funções puras em `packages/shared`, nunca gravados.

## API

- `GET` e `POST /opportunities`; `GET`, `PATCH` e `DELETE /opportunities/:id`. Tudo dentro da conta da pessoa.
- A API recusa etapa ou resultado que não vale para o tipo.
- `POST /opportunities/import`: a entrada da busca, descrita abaixo.

## A entrada da busca

Fora do bloqueio do `PROXY_SECRET`, só nesse caminho exato, como as rotas do bot. Exige `Authorization: Bearer` com
`IMPORT_SECRET`, conferido em tempo constante antes de tudo. A conta é a de `TELEGRAM_USER_EMAIL`, que já está na Vercel. Sem uma
das duas variáveis, responde 404.

```json
{
  "items": [
    {
      "externalId": "pci:orgao-x-2027",
      "kind": "EXAM",
      "organization": "Órgão X",
      "title": "Analista de TI",
      "url": "https://exemplo.com/orgao-x",
      "place": "Manaus/AM",
      "source": "PCI Concursos",
      "summary": "Salário de R$ 5.000. Prova em Manaus.",
      "closesOn": "2027-01-04",
      "eventOn": "2027-03-07"
    }
  ]
}
```

- `externalId`, `kind`, `organization` e `title` são obrigatórios. `score` também é aceito. `eventOn` só vale para concurso.
- Até 100 itens por envio. Um item inválido não derruba os outros: ele volta como `rejected`, com o motivo. Só um envio fora do
  formato, ou com mais de 100 itens, recebe 400.
- Texto acima do limite é cortado, não recusado. Dois itens com o mesmo `externalId` no mesmo envio: vale o último.
- **Enviar de novo é seguro.** Item novo entra em Para decidir. Se já existe um com o mesmo `externalId`, ou o mesmo link sem
  `externalId`, ele é atualizado:
  - etapa, resultado, anotações e data da candidatura nunca mudam;
  - campo vazio no envio nunca apaga o que havia;
  - depois que ele editou o item, a busca só preenche o que está vazio;
  - item encerrado não muda. O que só passou do prazo muda: uma inscrição prorrogada volta para Para decidir.
- A resposta traz, por item, `externalId`, `result` (`created`, `updated`, `unchanged` ou `rejected`), `stage` e `outcome`. Com isso a busca
  sabe em quais concursos ele se inscreveu, sem ele marcar em dois lugares.
- **O que a busca deve mandar:** vagas aprovadas (hoje, nota 70 ou mais) e concursos abertos ou inscritos. Uma falha no envio não
  pode impedir o e-mail.

O contrato vai para `docs/vagas-import.md`, para a outra sessão usar.

## Entregas

1. **Painel e bot:** tabela, tela, cadastro à mão e avisos. Útil mesmo que a busca nunca envie nada.
2. **Entrada da busca:** a rota, o contrato e a variável `IMPORT_SECRET`, digitada pelo Samuel.

Cada publicação pede o OK do Samuel, depois de `pnpm db:backup:online`.

## Testes

Cobertura obrigatória: limite de 10 dias (10 e 11); entrevista futura e passada; prova hoje e ontem; prazo de inscrição hoje e
ontem; 14 e 15 dias em Para decidir; etapa inválida para o tipo; reabrir devolve a etapa; 11º, 12º e 18º dia no resumo; botão
antigo do bot; item de outra pessoa; segredo ausente ou errado; envio repetido, item editado, encerrado, prorrogado, inválido e campo vazio; link já
cadastrado à mão; portfólio sem nada daqui.

## Pronto quando

- Ele cadastra uma vaga no celular, marca a candidatura e, passados mais de 10 dias, ela aparece em Sem resposta e no `/hoje`.
- "Encerrar" funciona com um toque no app e no bot, e dá para desfazer.
- Um envio repetido não cria cópia nem muda o que ele marcou.
- Lint, typecheck, testes, e2e e build passam; ADR-016, `PRODUCT.md`, `CLAUDE.md`, README e `.env.example` atualizados.

## Decisões minhas, para o Samuel conferir

- **"Próximos 7 dias" vem antes de "Sem resposta".** O esboço da conversa tinha o contrário, mas uma entrevista amanhã não pode
  ficar embaixo. Prova distante fica em Aguardando.
- **14 dias** para uma vaga sair de Para decidir.
- **Aviso semanal**, e não diário, de quem não respondeu.
- **A conta da busca é a mesma do bot**, para não criar outra variável de e-mail.
- **O painel do Segundo Cérebro passa a ser o lugar de marcar "inscrito".** O painel da busca continua existindo, mas quem manda é
  este.

## Fica com quem constrói

Os textos menores, os nomes de arquivos e a divisão em tarefas.
