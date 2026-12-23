# Segundo Cérebro: fase 5 (andamento dos projetos), entrega 1

Data: 2026-12-23. Situação: aprovada pelo Samuel em 2026-12-23.

## Intenção

O Samuel tem muitos projetos em paralelo e quer um lugar só para **conferir o progresso, saber onde está em cada um, o que
falta e o que é mais urgente** (pedido dele). Hoje a página de um projeto mostra só os aprendizados.

Sucesso é abrir Projetos no celular e saber, em menos de um minuto, em qual projeto mexer e qual é o próximo passo.

## A fase inteira

1. **Painel** (este documento): situação, meta, passos, prazo e urgência, preenchidos à mão.
2. **Coleta e Telegram:** o bot lê o git e envia fatos ao app, e responde `/hoje`, `/proximo` e `/feito`.
3. **Revisão semanal** pelo Telegram.

As entregas 2 e 3 terão desenho próprio. Esta precisa ser útil mesmo que as outras nunca aconteçam.

## Metas da entrega 1

- Dizer a situação de cada projeto: ativo, pausado ou concluído.
- Guardar a meta da fase atual, o prazo e se é importante.
- Listar o que falta, em ordem. **O primeiro passo aberto é o próximo passo.**
- Ordenar os ativos por urgência e escrever o motivo.
- Classificar os projetos que já existem com um toque em cada.

## Fora de escopo

- Dados do git, token para o bot e qualquer mudança no agentbridge (entrega 2).
- Horários, estimativas e agenda: continuam no Routinely. Não há sincronização entre os dois.
- Prazo por passo, subtarefas, responsáveis, histórico de fases, gráficos e notificações.
- IA.

## O que tornaria a entrega um fracasso

- Dar tanto trabalho para manter que ele pare de atualizar em duas semanas.
- A ordem parecer aleatória. Toda posição por urgência precisa ter o motivo escrito.
- Os aprendizados perderem espaço: "aprender para aplicar" continua sendo o centro do app.
- Meta, passo ou prazo aparecer na página pública do portfólio.

## Abordagens consideradas

| | Como | Troca |
| --- | --- | --- |
| **A (escolhida)** | Segundo Cérebro como painel; o agentbridge coleta e avisa. | Já está online, com uma página por projeto. O bot vai precisar de um acesso próprio à API. |
| B | Só o bot, com um arquivo no computador. | Mais rápido, mas sem visão geral, e depende do computador ligado. |
| C | App novo ou Notion. | Começa pronto ou do zero, mas é mais um lugar para manter. |

O Samuel escolheu **A** em 2026-12-23.

Para "o que falta", a escolha foi uma **lista de passos**, e não um campo "próximo passo" mais um texto "o que falta": com
dois campos, concluir algo exigiria editar os dois, e um deles ficaria velho.

## A tela Projetos

Continua em `/projetos`, sem item novo no menu, porque as cinco abas do celular já estão ocupadas. A lista passa a ter grupos:

```
Projetos                          [Mudar ordem] [Novo projeto]

A classificar (12)
  App de receitas            [Ativo] [Pausado] [Concluído]

Ativos (2)
  Site da padaria                                      [alfinete]
  Vence em 7 dias
  Próximo: testar o formulário no celular
  3 de 5 passos feitos · 2 para aplicar · 1 aplicado

  App de treinos                                       [alfinete]
  Sem novidade há 14 dias
  Sem próximo passo
  0 para aplicar · 4 aplicados

Pausados (4)
  Jogo da velha                                        [alfinete]

Concluídos (3)
  Blog antigo                                          [alfinete]
```

- **A classificar** só aparece enquanto houver projeto sem situação. Um toque define a situação; a linha muda de grupo, com
  aviso, e o foco vai para o próximo projeto da lista.
- **Pausados e Concluídos** mostram só nome e contagem de aprendizados. Grupo vazio não aparece.
- Com mais de 3 ativos, uma linha discreta diz: "4 ativos. Com até 3, fica mais fácil terminar." Não bloqueia nada.
- "Mudar ordem" continua igual, com todos os projetos.

## Urgência

Vale só para projetos **ativos**. O primeiro motivo que servir decide o lugar:

| Ordem | Motivo | Quando | Texto |
| --- | --- | --- | --- |
| 1 | Prazo vencido | prazo antes de hoje | "Venceu há 3 dias" |
| 2 | Prazo perto | de hoje até daqui a 7 dias | "Vence hoje", "Vence amanhã", "Vence em 5 dias" |
| 3 | Importante | marcado por ele | "Importante" |
| 4 | Parado | mais de 10 dias sem atualização | "Sem novidade há 14 dias" |
| 5 | Nenhum | o resto | sem texto |

- Dentro dos motivos 1 e 2, o prazo mais antigo vem primeiro, e o importante desempata. Depois, em todos, vale a ordem que já
  existe (fixados, posição e nome).
- **Atualização** é mudar situação, meta, prazo ou importância, ou criar, editar, concluir, reabrir, ordenar ou apagar um passo.
  Mudar nome, descrição, link ou alfinete não conta, nem carimbar um aprendizado.
- "Hoje" é a data no fuso da pessoa.
- A regra é uma função pura em `packages/shared`, com testes. A tela usa agora, e a API usará a mesma na entrega 2, para o
  Telegram e o app nunca discordarem.

A entrega 2 acrescenta "Esperando você" entre 2 e 3 e faz commits contarem como atualização.

## A página do projeto

Acima de "Quero aplicar" entram duas partes:

```
Site da padaria                              [Editar] [Apagar]
Ativo · Importante · Prazo: 30/12/2026 (vence em 7 dias)
Meta: publicar a primeira versão

O que falta
  Próximo  Testar o formulário no celular    [Feito] [...]
           Trocar as fotos                   [Feito] [...]
  [ Novo passo                      ] [Adicionar]

Feito (3)
  Montar a página inicial · 20/12/2026       [Reabrir]
```

- **Editar** abre o formulário atual, com situação, meta, prazo e importante. Projeto novo começa como Ativo.
- Adicionar um passo é digitar e apertar Enter. O campo fica pronto para o próximo.
- O menu de cada passo tem Editar, Fazer primeiro, Subir, Descer e Apagar.
- "Feito" mostra os 5 mais recentes e um botão para ver todos. **Reabrir** põe o passo de volta no topo, como próximo.
- Os botões Feito e Reabrir somem ao ser usados: o foco vai para um lugar estável (`useFocusLanding`).
- Feito é texto com data, **sem carimbo**: o carimbo só marca aprendizado aplicado (DESIGN.md).
- Concluir o projeto não mexe nos passos abertos.

## Dados

Migration aditiva; nada do que existe muda.

`Project` ganha:

- `stage`: `ACTIVE`, `PAUSED`, `DONE` ou nulo. Nulo é "a classificar", o estado de todos os projetos de hoje.
- `goal`: até 200 caracteres, opcional.
- `dueOn`: data de calendário (`@db.Date`), opcional. Data passada é aceita.
- `important`: sim ou não; começa em não.
- `progressAt`: instante da última atualização, gravado só pelo servidor. Nulo enquanto a classificar.

`ProjectStep`, tabela nova: `projectId`, `text` (até 200 caracteres), `position`, `doneOn` (data no fuso da pessoa; nulo enquanto
aberto) e `createdAt`. Some junto com o projeto. Até 100 passos por projeto.

## API

- `POST /projects` e `PATCH /projects/:id` aceitam `stage`, `goal`, `dueOn` e `important`. `null` limpa meta e prazo. Sem `stage`
  no `POST`, o projeto nasce a classificar. Depois de classificado, não volta a ficar sem situação; editar os outros campos de um
  projeto a classificar é permitido.
- `GET /projects` traz também `progressAt`, o próximo passo e as contagens de passos abertos e feitos. A ordem da resposta não
  muda, porque os filtros e formulários a usam; quem agrupa e ordena por urgência é a tela.
- `GET /projects/:id` traz também os passos.
- `POST /projects/:id/steps`, `PATCH` e `DELETE /projects/:id/steps/:stepId` criam, editam, concluem, reabrem e apagam.
- `PUT /projects/:id/steps/order` recebe todos os passos abertos e responde 409 se a lista mudou, como a ordem dos projetos.
- Projeto ou passo de outra pessoa responde 404.

## Cuidados

- **Portfólio:** ele já escolhe os campos do projeto um a um. Um teste garante que os campos novos não chegam à página gerada.
- **Repositório público:** exemplos e testes usam projetos inventados. Nome de cliente, prazo e passo reais ficam só no banco.
- **Publicação:** a migration roda no build da API. Se o site for publicado antes da API, a tela de Projetos falha até a API
  terminar. Publicar exige `pnpm db:backup:online` antes, a API no ar primeiro e o OK do Samuel.

## Pronto quando

- Todos os projetos reais estão classificados pelo celular.
- Projetos com prazo vencido, prazo perto, importante e parado aparecem nessa ordem, com o motivo.
- Concluir o próximo passo faz o seguinte ocupar o lugar, e reabrir devolve o passo à lista.
- A página do portfólio continua sem nenhum campo novo.
- Lint, typecheck, testes, e2e e build passam; telas vistas no celular e no computador, nos dois temas; ADR-014 e DESIGN.md
  atualizados.

## Decisões minhas, para o Samuel conferir

- **O próximo passo é o primeiro da lista**, e não um campo separado.
- **Entre os ativos, a urgência vence o alfinete.** O alfinete só desempata ali; nos outros grupos funciona como hoje.
- **"Importante" é sim ou não**, sem níveis.
- **Um prazo por projeto**, o da fase atual.
- **O app continua abrindo em Aprendizados.**
- Os números: 7 dias para "perto", 10 para "parado" e 3 ativos sugeridos.

## Fica com quem constrói

O arranjo fino e os textos menores, dentro do DESIGN.md; os componentes; a divisão em tarefas.
