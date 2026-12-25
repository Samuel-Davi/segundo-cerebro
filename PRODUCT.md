# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primeiro, o Samuel**: estudante universitário e desenvolvedor que mantém projetos pessoais (Routinely, o próprio Segundo Cérebro, atividades da faculdade). Registra o que aprende em aulas, cursos, livros, palestras e artigos para aplicar nos projetos.
- **Depois, outras pessoas**: o app vai para o portfólio dele com a ideia de que outras pessoas possam usá-lo. Cada pessoa tem a própria conta; o app precisa fazer sentido para quem não conhece o jeito do Samuel de organizar.

## Product Purpose

Um "segundo cérebro" pessoal que junta três acervos num lugar só: **aprendizados** (o que aprendi, de onde veio, como aplicar), **jardim digital** (links e prints guardados por tema) e **portfólio de carreira** (entregas, resultados, palestras, feedbacks). Sucesso é o que foi aprendido virar algo real: um aprendizado aplicado num projeto. Ao lado dos acervos, **Vagas** acompanha candidaturas e concursos, para saber quem não respondeu, o que tem data marcada e o que falta decidir.

## Positioning

O aprendizado não para numa anotação: ele aponta para os **projetos** onde vai ser usado, e cada projeto tem uma página com o que quer aplicar e o que já aplicou. A ligação aula → aprendizado → projeto é o que um app de notas comum não tem.

## Operating Context

- Registro **nos dois aparelhos**: anota rápido no celular (saindo da aula) e completa depois no computador.
- A fonte mais comum hoje é uma **aula da faculdade** (ex.: "Banco de Dados, aula 7").
- O app está **online e instalável no celular** (2026-12-13), com cadastro fechado; precisa de internet para abrir. No computador roda a cópia de desenvolvimento (web 3100, API 3101).

## Capabilities and Constraints

- Fase 0 pronta: login com conta, barra lateral (Aprendizados, Jardim, Portfólio, Ajustes), temas compartilhados (API), Ajustes (nome, fuso, tema claro/escuro).
- Fase 1 pronta: aprendizados com fonte, ideia, como aplicar, temas e projetos ligados; projetos com página própria; status por ligação "quero aplicar" / "apliquei em [data]"; contadores (total, temas, aplicados, % aplicado, desta semana).
- Fase 2 pronta: jardim digital. Guardar links e prints com o porquê, temas e busca; título automático; sugestão de tipo e temas pela IA; mapa por tema, que junta aprendizados, jardim e projetos.
- Fase 3 pronta: portfólio para **recrutadores**, e o objetivo é que entrem em contato. Apresentação, até 5 projetos com história e aprendizados aplicados, prévia, download e página publicada em https://samuel-davi.github.io. Falta: imagens e publicar pelo próprio app.
- Fase 4 pronta: app online, instalável, e "Compartilhar" do Android abrindo o jardim com o link.
- Fase 5 (andamento dos projetos), entrega 1 pronta e no ar: situação, meta, prazo, importante e lista de passos por projeto; ativos ordenados por urgência, com o motivo escrito. Tudo preenchido à mão.
- Fase 5, entrega 2 no ar: bot do Telegram que mostra o que pede atenção e o próximo passo de cada projeto, marca um passo como feito por botão e manda um resumo de manhã, só quando há urgência. O último envio ao GitHub, lido uma vez por dia, conta como novidade. Vem depois: a revisão semanal pelo bot (entrega 3).
- Fase 6 (vagas e concursos), entregas 1 e 2 prontas, ainda não publicadas: cada vaga ou concurso com a etapa atual, grupos pelo que pede atenção, contagem dos dias sem resposta (mais de 10) e avisos no bot de entrevista, prova, fim de inscrição e falta de resposta. Cadastro à mão e entrada do que a busca diária encontra, que nunca desfaz o que foi marcado; ela só liga quando o segredo dela for criado.
- Adiado: revisão semanal com IA (resumo + 3 itens para aplicar).
- IA: Gemini com cota diária dividida com o Routinely; sempre com alternativa sem IA.
- UI em pt-BR.

## Brand Commitments

- Nome: **Segundo Cérebro**.
- Direção visual escolhida pelo Samuel (2026-12-11): **"Caderno creme"**: fundo creme, títulos com serifa, destaque terracota. Detalhes em DESIGN.md.

## Evidence on Hand

- Os exemplos nos mockups e testes ("Índices compostos…", "Dependências apontam para dentro") são ilustrativos; o conteúdo real fica só no app. Não inventar números de uso nem depoimentos.

## Product Principles

1. **Aprender para aplicar**: toda tela empurra um aprendizado na direção de um projeto.
2. **Rápido no celular, completo no computador**: registrar cabe numa mão; organizar tem espaço.
3. **Pessoal primeiro, compartilhável depois**: nada que só faça sentido para o Samuel fica escondido em atalhos que outra pessoa não entenderia.
4. **Nunca depende da IA**: a IA sugere; tudo funciona sem ela.

## Accessibility & Inclusion

- Contraste WCAG AA nos dois temas (claro e escuro), alvos de toque de pelo menos 44 px no celular, foco visível no teclado e respeito a `prefers-reduced-motion`.
