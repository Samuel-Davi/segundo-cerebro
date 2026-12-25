# Enviar vagas e concursos para o Segundo Cérebro

Contrato da rota que recebe o que uma busca automática encontrou. Quem envia só precisa deste arquivo e de um cliente HTTP.

```
POST https://ENDERECO-DA-API/opportunities/import
Authorization: Bearer SEGREDO
Content-Type: application/json
```

- **`ENDERECO-DA-API`** é o endereço da API, não o do site. O caminho é exatamente esse, sem barra no fim.
- **`SEGREDO`** é o valor de `IMPORT_SECRET` na API. Os dois vêm do dono do app. Guarde-os fora do código (variável de ambiente, por exemplo) e nunca os escreva em log.
- O corpo é JSON em UTF-8, com **1 a 100 itens** e até 4 MB. Com mais de 100, divida em vários envios.

## Exemplo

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
    },
    {
      "externalId": "site-de-vagas:12345",
      "kind": "JOB",
      "organization": "Empresa D",
      "title": "Estágio web",
      "url": "https://exemplo.com/vagas/12345",
      "place": "Remoto",
      "source": "Site de vagas",
      "score": 82,
      "summary": "Pede React e aceita quem está começando."
    }
  ]
}
```

Com o corpo em `itens.json` e o segredo na variável `IMPORT_SECRET`:

```bash
curl --max-time 60 https://ENDERECO-DA-API/opportunities/import \
  -H "Authorization: Bearer $IMPORT_SECRET" \
  -H "Content-Type: application/json" \
  --data-binary @itens.json
```

## Campos de um item

| Campo          | Obrigatório | O que é                                                | Limite                               |
| -------------- | ----------- | ------------------------------------------------------ | ------------------------------------ |
| `externalId`   | sim         | Id do item na busca. É por ele que o app o reconhece   | 300 caracteres; acima disso, recusa  |
| `kind`         | sim         | `JOB` (vaga) ou `EXAM` (concurso)                      | Só esses dois, em maiúsculas         |
| `organization` | sim         | Empresa ou órgão                                       | 120 caracteres; o resto é cortado    |
| `title`        | sim         | Cargo                                                  | 200 caracteres; o resto é cortado    |
| `url`          | não         | Link, `http` ou `https`                                | 2000 caracteres; acima disso, recusa |
| `place`        | não         | Local                                                  | 120 caracteres; o resto é cortado    |
| `source`       | não         | De onde veio                                           | 60 caracteres; o resto é cortado     |
| `score`        | não         | Nota dada pela busca                                   | Número inteiro de 0 a 100, sem aspas |
| `summary`      | não         | Por que a busca indicou                                | 500 caracteres; o resto é cortado    |
| `closesOn`     | não         | Último dia para se inscrever ou se candidatar          | Data `AAAA-MM-DD`                    |
| `eventOn`      | não         | Dia da prova. Só vale para concurso; em vaga, ignorado | Data `AAAA-MM-DD`                    |

- `null`, `""` e texto só com espaços valem como campo não enviado.
- Qualquer outro campo é ignorado.
- **O `externalId` precisa ser o mesmo todos os dias** para o mesmo item, e diferente entre itens. Um prefixo com a origem ajuda. Se ele mudar, o item entra de novo, como outro.
- Se o mesmo `externalId` aparecer duas vezes num envio, vale o último, e as duas posições recebem a mesma resposta.

## Resposta

`200`, com um resultado por item, **na ordem do envio**:

```json
{
  "items": [
    {
      "externalId": "pci:orgao-x-2027",
      "result": "updated",
      "stage": "APPLIED",
      "outcome": null
    },
    {
      "externalId": "site-de-vagas:12345",
      "result": "rejected",
      "error": "score: use um número inteiro de 0 a 100"
    }
  ]
}
```

| `result`    | O que aconteceu                                                                  |
| ----------- | -------------------------------------------------------------------------------- |
| `created`   | Item novo, em "Para decidir"                                                     |
| `updated`   | Já existia e algo mudou                                                          |
| `unchanged` | Já existia e nada foi gravado                                                    |
| `rejected`  | Não foi guardado. `error` diz o campo e o motivo. Os outros itens seguem normais |

- `externalId` é o que foi enviado, ou `null` se não era um texto.
- `stage` e `outcome` são os do app e não vêm em `rejected`.
- `stage`: `TO_DECIDE` (para decidir), `APPLIED` (candidatou-se ou inscreveu-se), `INTERVIEW` (entrevista) ou `OFFER` (proposta). Concurso só tem os dois primeiros.
- `outcome`: `null` enquanto está aberto. Encerrado, é `NOT_INTERESTED` (não interessa), `NO_REPLY` (não respondeu), `REJECTED` (recusada), `ACCEPTED` (aceita), `PASSED` (aprovado), `FAILED` (não passou) ou `WITHDRAWN` (desistiu).

**Para saber em quais concursos a pessoa está inscrita:** `stage` igual a `APPLIED` com `outcome` igual a `null`.

### Quando o envio inteiro falha

Nada é guardado. O corpo traz `code` e `message`.

| Status | Motivo                                                                 | Tentar de novo?               |
| ------ | ---------------------------------------------------------------------- | ----------------------------- |
| `400`  | O corpo não é JSON válido, ou `items` não é uma lista de 1 a 100 itens | Não; corrija o envio          |
| `401`  | Segredo ausente ou errado                                              | Não; confira o segredo        |
| `403`  | O caminho não é exatamente `/opportunities/import`                     | Não; confira o endereço       |
| `404`  | A entrada está desligada na API, ou o endereço está errado             | Não; avise o dono do app      |
| `413`  | O envio passa de 4 MB                                                  | Não; divida em envios menores |
| `5xx`  | Falha na API                                                           | Sim, uma ou duas vezes        |

Sem resposta (rede ou tempo esgotado), também pode repetir. Use um tempo limite de 60 segundos: a primeira chamada do dia pode demorar alguns segundos.

## O que mandar

- **Vagas** aprovadas pelo filtro (hoje, nota 70 ou mais).
- **Concursos** com inscrição aberta e aqueles em que a pessoa está inscrita, para a data da prova chegar quando sair ou mudar.
- **O link é o daquela oportunidade**, nunca uma página geral (a lista de vagas da empresa, o site da banca). Se o dono do app cadastrou um item à mão e já o encerrou, todo item novo com o mesmo link e o mesmo tipo responde `unchanged` e não é guardado.
- **Edital com vários cargos:** mande um item só, pelo edital, ou um link diferente para cada cargo.
- Mande todos eles a cada busca, não só os novos: é assim que as datas se atualizam e que a resposta traz a etapa. O que deixa de ser enviado continua no app.

## Concurso em que a pessoa já está inscrita

Todo item novo entra em "Para decidir", mesmo o de um concurso em que ela já se inscreveu: a rota não recebe a etapa. Se o envio traz `closesOn` e esse dia já passou, ele vai para Encerradas, como "Passou do prazo", e o app não avisa da data da prova.

Por isso, depois do primeiro envio, ela precisa abrir cada um desses concursos, em Para decidir ou em Encerradas, e tocar em "Me inscrevi". É uma vez só para cada um: os envios seguintes não mudam a etapa. Avise-a disso.

## Reenviar é seguro

Mandar o mesmo item outra vez não cria cópia nem desfaz o que a pessoa marcou:

- Etapa, resultado, anotações e data da candidatura nunca mudam.
- Um campo vazio ou ausente nunca apaga o que havia.
- Se a pessoa editou o item, a busca só preenche o que está vazio.
- Um item encerrado não muda. O que só passou do prazo muda: com um `closesOn` novo, uma inscrição prorrogada volta para "Para decidir".
- Se a pessoa já tinha cadastrado o item à mão, com o mesmo link e o mesmo tipo, ele é ligado ao `externalId`, sem cópia. O que ela digitou fica. Um item cadastrado à mão e já encerrado não é ligado (veja "O que mandar").
- O tipo de um item não muda: o mesmo `externalId` com outro `kind` é recusado.

## Uma falha aqui não pode parar a busca

O envio é um extra. Se a busca também manda um e-mail, por exemplo, ele tem de sair do mesmo jeito: faça o envio depois dele, ou dentro de um bloco que captura qualquer erro, sempre com tempo limite. No log, anote o status, o `code` e os `error` dos itens recusados, nunca o segredo.
