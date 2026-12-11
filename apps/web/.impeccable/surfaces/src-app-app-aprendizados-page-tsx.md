---
version: 1
slug: 'src-app-app-aprendizados-page-tsx'
primary_target: 'src/app/(app)/aprendizados/page.tsx'
related_targets: []
---

# Aprendizados e Projetos (fase 1)

Scope: telas de Aprendizados (lista, cadastro, detalhe) e de Projetos (lista e página do projeto). Visitor mode: **Operate**.

Audience and task: o Samuel (e, depois, outras pessoas com conta própria) registra o que aprendeu (fonte, ideia, como aplicar, temas, projetos ligados), rápido no celular e com calma no computador, e marca quando aplicou num projeto. Content: aprendizados reais dele; nada de números ou depoimentos inventados.

Constraints: componentes web padrão (botões, inputs, selects, abas, listas); a direção empresta só tipo, paleta, densidade e um gesto. Contraste AA nos temas claro e escuro, alvos de 44 px no celular.

## Direction contract

THESIS: aprender só conta quando vira uso; o app trata cada aplicação como um carimbo datado que um projeto recebe. Recusa o padrão de app de notas (cartões iguais com etiqueta colorida) e o "creme de IA" sem objeto.

OWN-WORLD: papel creme levemente quente como chão, tinta marrom-escura no texto, terracotta como tinta de carimbo e de ação principal; cor de cada tema só nos fios e pontos de tema. Títulos numa serifa de leitura (não Fraunces), interface em Inter, números tabulares. Cada aprendizado tem número de catálogo (nº 024). Escuro = caderno à noite: chão marrom-tinta, texto creme, carimbo terracotta mais claro.

STORY: o visitante vê quantos aprendizados tem e quantos já viraram carimbo; registra um novo em segundos; abre um projeto e vê a caderneta: o que quer aplicar e os carimbos do que já aplicou.

FIRST VIEWPORT: barra lateral (Aprendizados, Projetos, Jardim, Portfólio, Ajustes); no topo, título "Aprendizados" com o botão "Registrar" à direita; uma linha de contadores (total, aplicados, % aplicado, nesta semana); abaixo, a lista de aprendizados mais recentes, cada item com nº, fonte, ideia, temas e, à direita, o carimbo quando aplicado. No celular, "Registrar" fixo ao alcance do polegar.

FORM: caderneta de carimbos, candidato 5 da lista própria (fichário com abas, caderno espiral, fichas catalográficas, caderno de laboratório, caderneta de carimbos, quadro de cortiça, diário de classe); seed:fe6e6c49bbc4eecc. Pin do usuário: "Caderno creme" (fundo creme, títulos com serifa, destaque terracota), escolhido em 2026-12-11. Gesto: "apliquei" carimba data em terracotta no item, com um assentar curto (reduced-motion: aparece sem movimento). Raises: grade de espaçamento estrita de 4 px (do Crouwel); numeração de catálogo como dado real (do Saville); escala tipográfica com degraus claros (do Metro).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
