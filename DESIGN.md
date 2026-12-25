---
name: Segundo Cérebro
description: Um caderno creme onde cada aprendizado aplicado ganha um carimbo com data.
colors:
  paper: '#f4ede1'
  paper-raised: '#fbf7ef'
  paper-sunk: '#ede4d5'
  ink: '#2b2118'
  ink-muted: '#6b5a4a'
  rule: 'rgb(43 33 24 / 0.14)'
  rule-faint: 'rgb(43 33 24 / 0.08)'
  rule-strong: '#8c8175'
  fill: 'color-mix(in srgb, #2b2118 6%, transparent)'
  fill-strong: 'color-mix(in srgb, #2b2118 11%, transparent)'
  stamp: '#a8442a'
  stamp-deep: '#8f3820'
  stamp-ink-on: '#fffaf2'
  stamp-soft: 'color-mix(in srgb, #a8442a 12%, transparent)'
  success: '#466e2f'
  warning: '#85600f'
  danger: '#a3243a'
  scrim: 'rgb(43 33 24 / 0.38)'
  material: 'rgb(244 237 225 / 0.88)'
  theme-indigo: '#4b55a8'
  theme-blue: '#2f6694'
  theme-teal: '#2a6f67'
  theme-green: '#466e2f'
  theme-amber: '#85600f'
  theme-orange: '#a24d1b'
  theme-rose: '#a8475e'
  theme-violet: '#7552a0'
  paper-dark: '#1d1712'
  paper-raised-dark: '#2a221b'
  paper-sunk-dark: '#17120e'
  ink-dark: '#efe5d4'
  ink-muted-dark: '#bcab95'
  rule-dark: 'rgb(239 229 212 / 0.14)'
  rule-faint-dark: 'rgb(239 229 212 / 0.07)'
  rule-strong-dark: '#80776b'
  fill-dark: 'color-mix(in srgb, #efe5d4 6%, transparent)'
  fill-strong-dark: 'color-mix(in srgb, #efe5d4 11%, transparent)'
  stamp-dark: '#e58a66'
  stamp-deep-dark: '#f09d7b'
  stamp-ink-on-dark: '#1d1712'
  stamp-soft-dark: 'color-mix(in srgb, #e58a66 12%, transparent)'
  success-dark: '#9cc47e'
  warning-dark: '#e0b45a'
  danger-dark: '#f2959a'
  scrim-dark: 'rgb(0 0 0 / 0.6)'
  material-dark: 'rgb(29 23 18 / 0.9)'
  theme-indigo-dark: '#9aa3e6'
  theme-blue-dark: '#7fb1dc'
  theme-teal-dark: '#73c2b6'
  theme-green-dark: '#9cc47e'
  theme-amber-dark: '#e0b45a'
  theme-orange-dark: '#ec9a62'
  theme-rose-dark: '#e695a8'
  theme-violet-dark: '#bb9ee6'
typography:
  display:
    fontFamily: "Piazzolla, Georgia, 'Times New Roman', serif"
    fontSize: '2rem'
    fontWeight: 600
    lineHeight: '2.5rem'
    letterSpacing: '-0.015em'
  title:
    fontFamily: "Piazzolla, Georgia, 'Times New Roman', serif"
    fontSize: '1.375rem'
    fontWeight: 600
    lineHeight: '1.75rem'
    letterSpacing: '-0.01em'
  headline:
    fontFamily: "Piazzolla, Georgia, 'Times New Roman', serif"
    fontSize: '1.0625rem'
    fontWeight: 600
    lineHeight: '1.5rem'
    letterSpacing: '-0.005em'
  body:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '0.9375rem'
    fontWeight: 400
    lineHeight: '1.5rem'
    letterSpacing: '0em'
  control:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '0.9375rem'
    fontWeight: 500
    lineHeight: '1.5rem'
    letterSpacing: '0em'
  footnote:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '0.8125rem'
    fontWeight: 400
    lineHeight: '1.25rem'
    letterSpacing: '0.005em'
  label:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '0.8125rem'
    fontWeight: 500
    lineHeight: '1.25rem'
    letterSpacing: '0.005em'
  caption:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '0.75rem'
    fontWeight: 400
    lineHeight: '1rem'
    letterSpacing: '0.01em'
  catalog-number:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '0.8125rem'
    fontWeight: 500
    lineHeight: '1.25rem'
    fontFeature: 'tnum'
  stamp-label:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '12px'
    fontWeight: 600
    letterSpacing: '0.12em'
  stamp-date:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: '13px'
    fontWeight: 700
    letterSpacing: '0.08em'
    fontFeature: 'tnum'
rounded:
  control: '0.375rem'
  card: '0.5rem'
  sheet: '0.75rem'
  full: '9999px'
spacing:
  '1': '4px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '5': '20px'
  '6': '24px'
  '8': '32px'
  '10': '40px'
components:
  button-primary:
    backgroundColor: '{colors.stamp}'
    textColor: '{colors.stamp-ink-on}'
    typography: '{typography.control}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '44px'
  button-primary-hover:
    backgroundColor: '{colors.stamp-deep}'
  button-secondary:
    backgroundColor: '{colors.fill}'
    textColor: '{colors.ink}'
    typography: '{typography.control}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '44px'
  button-secondary-hover:
    backgroundColor: '{colors.fill-strong}'
  button-ghost:
    textColor: '{colors.ink}'
    typography: '{typography.control}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '44px'
  button-ghost-hover:
    backgroundColor: '{colors.fill}'
  button-danger:
    backgroundColor: '{colors.fill}'
    textColor: '{colors.danger}'
    typography: '{typography.control}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '44px'
  button-danger-hover:
    backgroundColor: '{colors.fill-strong}'
  icon-button:
    textColor: '{colors.ink-muted}'
    rounded: '{rounded.full}'
    size: '44px'
  field:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    rounded: '{rounded.control}'
    padding: '0 12px'
    height: '44px'
  choice-chip:
    textColor: '{colors.ink}'
    typography: '{typography.footnote}'
    rounded: '{rounded.control}'
    padding: '0 12px'
    height: '44px'
  choice-chip-checked:
    backgroundColor: '{colors.fill}'
  status-chip:
    textColor: '{colors.ink-muted}'
    typography: '{typography.caption}'
    rounded: '{rounded.full}'
    padding: '0 12px'
    height: '28px'
  card:
    backgroundColor: '{colors.paper-raised}'
    rounded: '{rounded.card}'
    padding: '20px'
  sheet:
    backgroundColor: '{colors.paper-raised}'
    rounded: '{rounded.sheet}'
    width: '32rem'
  sheet-side:
    backgroundColor: '{colors.paper-raised}'
    rounded: '0'
    width: '28rem'
  toast:
    backgroundColor: '{colors.material}'
    textColor: '{colors.ink}'
    typography: '{typography.label}'
    rounded: '{rounded.full}'
    padding: '10px 16px'
  nav-item:
    textColor: '{colors.ink-muted}'
    typography: '{typography.control}'
    rounded: '{rounded.control}'
    padding: '0 12px'
    height: '44px'
  nav-item-current:
    backgroundColor: '{colors.fill-strong}'
    textColor: '{colors.ink}'
  tab-bar:
    backgroundColor: '{colors.material}'
    height: '4rem'
  stamp-sm:
    textColor: '{colors.stamp}'
    width: '100px'
    height: '42px'
  stamp-md:
    textColor: '{colors.stamp}'
    width: '120px'
    height: '52px'
---

# Design System: Segundo Cérebro

## Overview

**Creative North Star: "Caderneta de carimbos"**

O app é um caderno de papel creme onde aprender só conta quando vira uso. Cada aprendizado é uma linha numerada do catálogo, e cada aplicação num projeto deixa um carimbo terracota com a data. O carimbo é o único gesto expressivo da interface; tudo em volta fica quieto para ele ser visto.

A tela parece uma página pautada: chão de papel, texto em tinta marrom, fios finos separando as linhas. Títulos falam numa serifa de leitura, a Piazzolla. O que se lê no dia a dia, inclusive a ideia do aprendizado, e tudo o que se aciona está em Inter. A densidade é de ferramenta de trabalho: listas em linhas, poucas caixas, controles altos o bastante para o polegar.

O tema escuro é o mesmo caderno à noite: papel marrom-tinta, texto creme e um carimbo mais claro. Os papéis de cada cor são os mesmos nos dois temas; só os valores mudam.

A fonte da verdade é o código, em `apps/web/src/app/globals.css`. Lá há duas camadas: o vocabulário do caderno (papel, tinta, fio, carimbo) e os nomes semânticos que os componentes usam, apontados para ele. Este arquivo descreve o que foi construído.

**Key Characteristics:**

- Papel creme quente e tinta marrom, nunca branco puro nem preto puro no chão e no texto.
- Um só acento, o terracota do carimbo, usado também no que se aciona.
- Listas em linhas pautadas, com número de catálogo, em vez de grade de cartões.
- Carimbo com data e projeto, um pouco torto, que se move só logo depois da ação.
- Serifa nos títulos e Inter em todo o resto.
- Alvos de 44 px e foco visível em todos os controles.

## Colors

Uma folha creme, uma tinta marrom e uma almofada de carimbo terracota; oito cores pequenas servem só para reconhecer temas. No frontmatter, o sufixo `-dark` marca o valor do tema escuro do mesmo papel.

### Primary

- **Terracota de Carimbo** (claro #a8442a, escuro #e58a66): a tinta do carimbo, o fundo do botão principal, o anel de foco, o cursor de texto, a seleção (a 24%) e a marca do app. Também colore os links de texto que levam para fora do fluxo: o endereço do projeto, o link da vaga e a troca entre login e cadastro.
- **Terracota Fundo** (claro #8f3820, escuro #f09d7b): o botão principal com o ponteiro em cima. No claro escurece; no escuro clareia.
- **Tinta sobre Carimbo** (claro #fffaf2, escuro #1d1712): texto e ícone sobre terracota.
- **Terracota Diluída** (12% do terracota): só o círculo com a inicial da conta.

### Tertiary

As oito cores de tema: índigo, azul, verde-azulado, verde, âmbar, laranja, rosa e violeta. Aparecem apenas como um ponto de 10 px ao lado do nome do tema, e de 20 px na escolha de cor em Ajustes. O nome do tema fica sempre em tinta. Todas passam de 4,5:1 sobre o papel nos dois temas.

### Neutral

- **Papel** (claro #f4ede1, escuro #1d1712): o chão de todas as telas e o fundo dos campos.
- **Papel Solto** (claro #fbf7ef, escuro #2a221b): o que fica por cima do chão, como cartões, folhas e a opção marcada na troca de tema.
- **Papel Rebaixado** (claro #ede4d5, escuro #17120e): a barra lateral.
- **Tinta** (claro #2b2118, escuro #efe5d4): texto principal, botões secundários e discretos, e onde você está na navegação.
- **Tinta Clara** (claro #6b5a4a, escuro #bcab95): fonte do aprendizado, rótulos, dicas, número de catálogo e ícones em repouso.
- **Fio** (tinta a 14%): linhas entre itens, bordas da barra lateral e dos cartões. Existe uma versão mais leve para menus, a 8% no claro e 7% no escuro.
- **Fio Forte** (claro #8c8175, escuro #80776b): a borda que identifica um controle, em campos e chips. Passa de 3:1 sobre papel e sobre folha.
- **Lavagem** (tinta a 6% e a 11%): fundo dos botões secundários e da linha sob o ponteiro; a mais forte marca o item atual da navegação.

### Estados

- **Sucesso** (claro #466e2f, escuro #9cc47e): ícone da mensagem de sucesso.
- **Aviso** (claro #85600f, escuro #e0b45a): o motivo "Vence em 5 dias" na lista de projetos.
- **Erro** (claro #a3243a, escuro #f2959a): texto de validação, borda do campo recusado, ações que apagam e o motivo "Venceu há 3 dias".

### Named Rules

**Regra da Tinta de Carimbo.** Terracota pertence ao carimbo, ao que se aciona com mais importância e ao foco. Onde você está, o que está escolhido e as ações discretas ficam em tinta.

**Regra do Ponto.** A cor de um tema aparece só no ponto ao lado do nome. Ela nunca pinta fio, fundo, borda nem texto.

**Regra do Mesmo Caderno.** Uma cor nova nasce com valor nos dois temas e o mesmo papel em ambos. O escuro é escolhido à mão, não é uma inversão.

## Typography

**Display Font:** Piazzolla (com Georgia e Times New Roman de reserva)
**Body Font:** Inter (com a fonte do sistema de reserva)

**Character:** A Piazzolla é uma serifa de leitura compacta, com jeito de livro impresso; dá voz aos títulos. A Inter cuida do trabalho: listas, formulários, botões e o próprio texto das ideias. As duas são servidas pelo app, em arquivos variáveis.

### Hierarchy

- **Display** (600, 2rem, linha de 2.5rem): título da página, um por tela.
- **Title** (600, 1.375rem, linha de 1.75rem): seções, título das folhas, nome do projeto e da empresa ou órgão nas listas e os números dos contadores.
- **Headline** (600, 1.0625rem, linha de 1.5rem): nome do app e título dos estados vazios e de erro.
- **Body** (400, 0.9375rem, linha de 1.5rem): a ideia do aprendizado, descrições e texto dos campos, com no máximo 34rem (perto de 72 caracteres por linha) em texto corrido. Nos botões e na navegação usa peso 500; o item atual da navegação usa 600.
- **Footnote** (400, 0.8125rem, linha de 1.25rem): fonte do aprendizado, dicas, erros e chips. Como rótulo de campo e número de catálogo usa peso 500.
- **Caption** (400, 0.75rem, linha de 1rem): nomes de temas e de projetos na lista e abas do celular (peso 500, e 600 na atual).

Os degraus são 12, 13, 15, 17, 22 e 32 px. O texto do carimbo não entra nessa escala: "APLICADO" tem 12 px, peso 600 e espaço de 0.12em; a data tem 13 px, peso 700 e espaço de 0.08em.

### Named Rules

**Regra das Duas Vozes.** Piazzolla em títulos, nomes de projeto e de empresa ou órgão nas listas e números dos contadores. Inter no restante, inclusive na ideia do aprendizado.

**Regra do Piso de 12.** Nenhum texto da interface é menor que 12 px, nem dentro do carimbo pequeno.

**Regra das Colunas de Números.** Datas, contadores e números de catálogo usam algarismos de mesma largura.

## Layout

A base é uma grade de 4 px: as alturas de linha são múltiplos de 4 e os espaços entre blocos saem de 4, 8, 12, 16, 20, 24, 32 e 40 px. Dentro de um controle há meios passos de 2, 6 e 10 px, para aproximar um rótulo do campo ou um ponto do nome; eles não separam blocos.

No computador (a partir de 768 px), a barra lateral fixa tem 15rem e guarda navegação, troca de tema e conta. O conteúdo ocupa o resto, até 96rem, com 24 px de respiro ao lado da barra. No celular, a barra lateral dá lugar a uma barra de topo de 3.5rem e a uma barra de abas de 4rem embaixo, com 16 px de margem lateral, mais a área segura do aparelho.

O título fica à esquerda e as ações à direita, alinhados pela base, com 32 px até o conteúdo. A lista de aprendizados usa a largura toda. Projetos e Vagas ficam em até 48rem; detalhe do aprendizado e Ajustes, em até 42rem. No detalhe, as seções ficam a 32 px uma da outra; no projeto, a 40 px.

Cada linha da lista tem três colunas no computador: número (5rem), conteúdo e carimbos à direita. No celular vira uma coluna, o número entra na linha da fonte e os carimbos descem para baixo dos temas. Os filtros ficam sempre abertos a partir de 640 px; no celular, recolhem atrás de "Filtrar", que mostra quantos estão ativos.

### Named Rules

**Regra do Polegar.** Todo controle tem pelo menos 44 px de altura. No celular, a ação principal da lista de aprendizados flutua acima da barra de abas, à direita.

**Regra da Linha Pautada.** Coleções são linhas separadas por um fio, não grades de cartões. O cartão fica para um grupo de ajustes ou um formulário.

## Elevation & Depth

O sistema é quase plano. A profundidade vem de três tons de papel e de fios finos; sombra forte só existe no que flutua de verdade sobre a página. Barra de topo, barra de abas e mensagens usam papel translúcido com desfoque (20px, saturação de 180%), porque o conteúdo rola por baixo delas. Quem pede menos transparência ou mais contraste recebe esse fundo sólido.

### Shadow Vocabulary

- **Papel pousado** (claro `box-shadow: 0 1px 2px rgb(60 40 20 / 0.06), 0 0 0 1px rgb(43 33 24 / 0.14)`; escuro `box-shadow: 0 1px 2px rgb(0 0 0 / 0.35), 0 0 0 1px rgb(239 229 212 / 0.14)`): cartões e a opção marcada na troca de tema. O contorno de 1 px faz o trabalho; a sombra quase não aparece.
- **Folha solta** (claro `box-shadow: 0 16px 40px rgb(60 40 20 / 0.16), 0 2px 8px rgb(60 40 20 / 0.06)`; escuro `box-shadow: 0 16px 48px rgb(0 0 0 / 0.55), 0 0 0 1px rgb(239 229 212 / 0.08)`): folhas, mensagens e o botão flutuante do celular.

### Named Rules

**Regra do Papel Pousado.** Linhas, campos, botões e barra lateral não têm sombra. A sombra grande é só do que flutua sobre a página.

## Shapes

Os cantos são curtos, como os de papel bem cortado: controles com 6 px, cartões com 8 px e folhas com 12 px. No celular, a folha arredonda só os cantos de cima; a folha lateral do computador encosta na borda e fica reta. O círculo completo fica para botões só de ícone, pontos de tema, inicial da conta, o chip "quero aplicar" e as mensagens.

As bordas têm 1 px. Fio claro separa conteúdo; fio forte identifica um controle. A borda tracejada pertence ao que ainda espera um carimbo. O retângulo do carimbo, girado 3 graus para a esquerda, é a única forma fora do esquadro.

Ícones são traçados numa grade de 24, com traço de 1.75 e pontas redondas, na cor do texto. Nas telas aparecem de 12 a 24 px.

## Components

### Buttons

Firmes e calmos, com rótulos que dizem o que vai acontecer.

- **Shape:** canto curto (6px), 44 px de altura, 16 px de respiro lateral, Inter 500. Ícone de 18 px antes do texto, a 8 px dele.
- **Primary:** fundo terracota com a tinta própria. É o verbo da tela ou da linha: "Registrar", "Apliquei", "Salvar".
- **Secondary:** tinta sobre lavagem de 6%, para ações de apoio como "Editar" e "Filtrar".
- **Ghost:** só o texto em tinta, sem fundo até receber o ponteiro. Serve para "Cancelar", "Desfazer", "Trocar data" e "Desligar".
- **Danger:** texto na cor de erro sobre a lavagem, nunca um bloco vermelho. Serve para apagar, descartar e sair da conta.
- **Só ícone:** círculo de 44 px em tinta clara, sempre com nome acessível.
- **Hover / Focus:** o fundo muda em 120 ms. Ao apertar, o botão encolhe para 97% em 100 ms. O foco é um contorno terracota de 2 px, afastado 2 px.
- **Desativado e carregando:** opacidade de 50%. Ao carregar, um indicador aparece antes do texto, o rótulo continua visível e um segundo envio fica bloqueado.

### Chips

- **Escolha (temas e projetos no formulário):** caixa de 44 px com canto de 6 px e borda de fio forte; o tema traz o ponto de cor. Marcado, ganha borda em tinta, lavagem de 6% e um ícone de confirmação.
- **Situação ("quero aplicar"):** pílula de 28 px com borda tracejada e texto em tinta clara. Não é clicável; mostra o lugar onde o carimbo vai entrar.
- **Cor do tema:** alvo de 44 px com um ponto de 20 px. A escolhida ganha borda em tinta e lavagem, e o nome da cor aparece escrito embaixo.

### Cards / Containers

- **Corner Style:** 8 px.
- **Background:** papel solto sobre o papel da página.
- **Shadow Strategy:** "Papel pousado", descrita em Elevation & Depth.
- **Border:** o contorno de 1 px vem na própria sombra.
- **Internal Padding:** 20 px; no login e no cadastro, 24 px a partir de 640 px.
- **Uso:** grupos de Ajustes, login e cadastro. Listas não usam cartão.

### Inputs / Fields

- **Style:** papel da página como fundo, borda de fio forte, canto de 6 px, 44 px de altura e 12 px de respiro. O rótulo fica sempre visível acima, a 6 px, em tinta clara com peso 500. A dica ou o erro fica logo abaixo. Áreas de texto começam com pelo menos 80 px e podem crescer.
- **Select:** o controle nativo, com uma seta própria à direita.
- **Hover / Focus:** a borda passa a tinta clara com o ponteiro. No foco, fica terracota com mais 1 px em volta, sem o contorno afastado dos botões.
- **Error / Disabled:** borda, anel de foco e mensagem na cor de erro. Ao tentar salvar, o cursor vai para o primeiro campo recusado. Desativado fica com 50% de opacidade.

### Navigation

- **Destinos:** Aprendizados, Projetos, Vagas, Jardim, Portfólio e Ajustes, nessa ordem.
- **Barra lateral:** os seis, em linhas de 44 px com ícone de 20 px e nome em peso 500, em tinta clara. A atual fica em tinta, peso 600, sobre lavagem de 11%. Não leva terracota.
- **Barra de abas do celular:** cinco destinos, sem Ajustes, com ícone de 22 px sobre um nome de 12 px, em fundo translúcido. A aba atual muda só para tinta e peso 600.
- **Ajustes no celular:** ícone de 44 px na barra de topo, ao lado da troca de tema e da conta; na própria tela, fica sobre lavagem de 11%. Abaixo de 22rem de largura, o nome do app some para os três caberem.
- **Botão flutuante:** no celular, "Registrar" fica a 16 px da direita e a 16 px acima das abas, com a sombra "Folha solta". Na lista vazia ele some, porque o próprio estado vazio já convida a registrar. No computador, volta ao cabeçalho sem sombra.
- **Troca de tema:** três opções de ícone (sistema, claro, escuro) num trilho com lavagem; a escolhida é um pedaço de papel solto. Na barra de topo do celular, um botão passa de uma para a outra.
- **Voltar:** nas páginas de detalhe, o nome da lista com uma seta fica acima do título, em tinta clara.

### Número de catálogo

Cada aprendizado tem um número real, com pelo menos três algarismos: "nº 024". Ele aparece em Inter 500, 13 px, tinta clara e algarismos de mesma largura. O número é dado do registro, não a posição na lista.

### Carimbo

A assinatura do sistema. Traz "APLICADO" e a data ("10 DEZ 26") em terracota, girado 3 graus para a esquerda. A leitura em voz alta informa a data por extenso e o projeto.

- **Pequeno (100 × 42 px):** na lista de aprendizados, com uma moldura só e o nome do projeto embaixo.
- **Médio (120 × 52 px):** no detalhe do aprendizado e na página do projeto, com moldura dupla e um fio entre a palavra e a data.
- **Tinta irregular:** a textura falhada fica só na moldura e no fio. As letras saem inteiras para manter o contraste.
- **Movimento:** desce de 135% do tamanho, passa um pouco do ponto e assenta em 320 ms (`cubic-bezier(0.16, 1, 0.3, 1)`). Acontece só no item acionado, logo depois da ação, nunca ao abrir uma lista. Com movimento reduzido, aparece parado.

### Linha carimbada

Na página do projeto, a linha carimbada fica onde foi tocada durante aquela visita, com o carimbo e "Desfazer" ao lado. Só na próxima visita ela aparece em "Aplicado". No computador, o carimbo ocupa o lugar do botão, para um clique duplo não desfazer a ação. O foco do teclado vai para a própria linha.

### Linha de referência

Uma linha do Jardim: tipo e site em texto secundário; o título como link sublinhado, peso 500, com o ícone de abrir em outra aba; o porquê inteiro, em 34rem; os temas. Editar e apagar ficam à direita e, no celular, abaixo. Sem título, aparece o endereço sem `https://`. Num print, a miniatura (128 × 80 px, 96 no celular, cortada a partir do topo) fica à esquerda e abre a imagem, como o título; o site de origem, se houver, é um link ao lado do tipo. Não usa número de catálogo nem carimbo.

### Grupos da lista de projetos

A lista de Projetos se divide em "A classificar", "Ativos", "Pausados" e "Concluídos", nessa ordem, a 40 px um do outro. O título de cada grupo está na serifa, com a contagem entre parênteses. Grupo vazio não aparece.

- **A classificar:** nome, descrição em até duas linhas e três botões secundários, "Ativo", "Pausado" e "Concluído", à direita; no celular, abaixo. Não tem alfinete. A linha muda de grupo com uma mensagem rápida, e o foco vai para o projeto a classificar logo abaixo; se não houver, para um dos de cima; sem nenhum, para o próprio projeto no novo grupo.
- **Ativos:** por urgência, com o motivo escrito logo abaixo do nome, em 13 px e peso 500. Vencido usa a cor de erro e prazo perto, a de aviso; importante e parado ficam em tinta clara. A cor nunca vem sem o texto. Depois vêm o próximo passo, em até duas linhas, e as contagens.
- **Pausados e Concluídos:** só o nome, a contagem de aprendizados e o alfinete.
- **Mais de 3 ativos:** uma frase em tinta clara sob o título sugere terminar alguns. Não bloqueia nada.

### Linha de passo

Na página do projeto, "O que falta" e "Feito" vêm antes de "Quero aplicar". O passo aberto tem o texto à esquerda e, à direita, "Feito" (secundário) e um menu com editar, ordenar e apagar. O primeiro leva a palavra "Próximo" em peso 600: numa coluna própria no computador, antes do texto no celular. Texto longo quebra dentro da linha. O texto que não pôde ser salvo fica sob o campo "Novo passo", com "Não salvo" em 13 px na cor de erro e os botões "Tentar de novo" (secundário) e "Descartar" (discreto), que no celular ficam abaixo.

O passo feito fica em tinta clara, com a data ao lado do texto e "Reabrir" (discreto). Aparecem os 5 mais recentes, e "Ver todos" mostra o resto. **Passo feito não leva carimbo**, que só marca aprendizado aplicado. Depois de "Feito", o foco do teclado vai para a linha seguinte, não para um botão, para um segundo Enter não concluir outro passo.

### Ordem dos projetos

Na lista, só um alfinete por linha, cheio quando fixado. "Mudar ordem" troca as linhas por versões curtas, com alça de arrastar à esquerda e setas à direita; a linha arrastada sobe com a sombra "raised". Fixados formam um grupo separado por um espaço.

### Lista de vagas

Uma lista só, dividida pelo que cada item pede: "Proposta", "Próximos 7 dias", "Sem resposta", "Para decidir", "Aguardando" e "Encerradas", nessa ordem, a 40 px um do outro, com a contagem entre parênteses. Grupo vazio não aparece, e "Encerradas" começa fechado, com "Mostrar". O filtro "Todas", "Vagas" e "Concursos" só aparece quando há os dois tipos. "Adicionar" fica no cabeçalho, também no celular.

Cada linha traz a empresa ou o órgão na serifa, o cargo ao lado e, embaixo, a frase que explica o item, em 13 px, peso 500 e tinta clara. A linha inteira abre a página. Só "Sem resposta" ("Respondeu" e "Encerrar") e "Para decidir" ("Me candidatei" ou "Me inscrevi", e "Não me interessa") têm botões, secundários, à direita; no celular, abaixo. O item encerrado por "Encerrar" ou "Não me interessa" fica no lugar, com "Desfazer" (discreto), até a pessoa sair da tela. Não leva carimbo.

Na página do item, a etapa é trocada num menu; "Encerrar" pergunta "Como terminou?", e voltar para "Para decidir" pede confirmação, porque apaga datas.

### Mapa do jardim

Um mapa mental desenhado a fio, como num caderno: o centro é um pedaço de papel solto e os ramos saem dele por linhas de 1 px em fio forte, com canto arredondado. A cor do tema continua só no ponto ao lado do nome, nunca na linha.

- **No computador (a partir de 1280 px):** ramos dos dois lados, com o primeiro de cada lado na altura do centro. Num tema, os textos longos (aprendizados, links e prints) ficam à direita; os nomes curtos (projetos, temas que cruzam), à esquerda, alinhados ao centro.
- **Abaixo disso:** os mesmos ramos descem de um só tronco sob o centro.
- **Ramo cheio:** mostra seis itens e dobra o resto em "Mais N".
- **Lista e Mapa:** duas páginas, trocadas por um par de opções abaixo do título, então o "voltar" funciona entre elas.

### Página do portfólio

A única superfície pública, lida por recrutadores: um arquivo separado do app, com as mesmas cores e fontes e letra maior (texto em 17 px). Segue o claro ou escuro do aparelho.

- **Topo:** nome e, como título, a frase de apresentação na serifa (36 a 68 px). "Falar comigo" é o único bloco terracota; os outros links são texto sublinhado.
- **Projeto:** nome, descrição, tecnologias e link à esquerda; a história à direita, com o resultado na serifa, maior que o resto. No celular, uma coluna.
- **Do estudo para a prática:** cada aprendizado escolhido com o carimbo médio e a data real. É a assinatura da página.
- **Fim:** "Vamos conversar?" em papel solto, com o e-mail por extenso.
- **Campo vazio:** não deixa rótulo nem espaço.

### Escolher imagem

No formulário de print: área de borda tracejada em fio forte, com ícone e "Escolher imagem". Aceita toque, arrastar e, no formulário inteiro, colar. Com imagem, mostra a prévia e "Trocar imagem". O erro usa a cor de erro na borda e na frase abaixo.

### Sugestão da IA

Botão secundário acima de Tipo e Temas, sem ícone nem cor própria, com uma frase embaixo que diz o que é enviado. Depois, a mesma frase conta o que mudou no formulário. Nunca desmarca o que a pessoa escolheu.

### Folhas

- **Centro:** no celular, sobe de baixo e ocupa até 92% da altura; a partir de 640 px, fica no centro com até 32rem. É usada para confirmar o que apaga, e o foco começa em "Cancelar".
- **Lateral (FormSheet):** a partir de 768 px, encosta na direita, ocupa a altura toda e tem até 28rem. É usada para registrar e editar. O rodapé fica fixo com "Cancelar" e "Salvar".
- **Estrutura:** título na serifa, botão de fechar à direita, 20 px de respiro e um véu sobre a página. Escape e toque no véu fecham; o foco fica preso dentro e volta para quem abriu.
- **Proteção do texto:** se algo foi escrito, fechar troca o rodapé por "Descartar o que você escreveu?", com "Descartar" e "Continuar escrevendo". Durante o salvamento, a folha não fecha. Sair da tela guarda o rascunho; ao reabrir, "Rascunho recuperado." aparece sob o título.
- **No celular:** o formulário de novo aprendizado começa só com tipo de fonte e ideia; "Mais detalhes" mostra o resto.
- **Movimento:** entra subindo 32 px, de 98% para 100%, com mola sem rebote de 380 ms, e sai pelo mesmo caminho. Com movimento reduzido, só aparece e some em 150 ms.

### Mensagens rápidas (toasts)

Pílula translúcida com ícone colorido e texto em tinta de 13 px, peso 500. Fica no centro, embaixo; no celular, sobe acima das abas e do botão flutuante. Sucesso e informação duram 3,5 s, e erro dura 6 s. No máximo três aparecem juntas. São anunciadas a leitores de tela.

### Estados da página

- **Vazio:** ícone num círculo de 48 px, título curto, uma frase que explica o próximo passo e uma ação.
- **Erro:** a mesma estrutura, com ícone na cor de erro e "Tentar novamente" quando isso pode ajudar.
- **Carregando:** blocos em lavagem, do tamanho aproximado do conteúdo, com um brilho de 1,4 s que para quando há movimento reduzido.

## Do's and Don'ts

### Do:

- **Do:** use os nomes semânticos nos componentes e mude os valores no vocabulário do caderno, nos dois temas.
- **Do:** mostre no carimbo uma data e um projeto reais.
- **Do:** mantenha a linha carimbada no lugar até a próxima visita, com "Desfazer" ao lado.
- **Do:** dê a todo controle pelo menos 44 px e um foco visível em terracota.
- **Do:** mantenha contraste de 4,5:1 no texto e de 3:1 na borda dos campos, nos dois temas.
- **Do:** respeite o pedido de movimento reduzido: o carimbo aparece parado e as folhas só aparecem e somem.
- **Do:** separe itens de uma coleção com fios e deixe o número de catálogo na frente.

### Don't:

- **Don't:** não use a cor de um tema fora do ponto ao lado do nome.
- **Don't:** não use terracota para marcar onde você está nem em ações discretas.
- **Don't:** não anime carimbos ao carregar uma tela.
- **Don't:** não ponha textura sobre as letras do carimbo nem reduza o carimbo por escala; use um dos dois tamanhos.
- **Don't:** não escreva a ideia do aprendizado em serifa.
- **Don't:** não transforme listas em grades de cartões com etiquetas coloridas.
- **Don't:** não use texto menor que 12 px.
