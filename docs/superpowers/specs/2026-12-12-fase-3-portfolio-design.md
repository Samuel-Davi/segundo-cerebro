# Segundo Cérebro: fase 3 (portfólio)

Data: 2026-12-12. Situação: **aguardando a aprovação do Samuel**.

## Intenção

Quem lê são **recrutadores**, e o Samuel quer que eles **entrem em contato** (pedido dele). Sucesso é um recrutador abrir um
link, entender em menos de um minuto o que ele faz e achar o contato sem procurar.

## Metas

- Editar o portfólio no app: apresentação, contatos e de 1 a 5 projetos escolhidos, na ordem que ele quiser.
- Contar cada projeto como problema, o que ele fez, resultado e tecnologias.
- Mostrar, se ele marcar, aprendizados aplicados naquele projeto: é o que um currículo comum não mostra.
- Ver no app exatamente a página que será publicada.
- Baixar a página como um arquivo `index.html`, pronto para hospedagem gratuita.

## Fora de escopo

- App online e instalável no celular. O Samuel quer isso **no futuro**; ver "Depois".
- Formulário de contato, contador de visitas, versão em inglês, geração de currículo, textos por IA.
- Palestras, feedbacks e linha do tempo do ano (a ideia antiga da tela vazia): não ajudam o recrutador a decidir agora.

## O que tornaria a fase um fracasso

- Algo privado ir parar na página sem ele ter escolhido.
- O contato ficar escondido, ou a página abrir mal no celular.
- Texto ou número inventado. Campo vazio não aparece na página; nada é preenchido por conta própria.
- A prévia ser diferente do arquivo baixado.

## Abordagens consideradas

| | Como | Troca |
| --- | --- | --- |
| **A (escolhida)** | Montar no app e publicar só a página. | Dados e conta continuam no computador. Atualizar exige publicar de novo. |
| B | Colocar o app inteiro online, com endereço público. | Atualiza na hora, mas exige servidor, banco e segurança antes do primeiro link. |
| C | Site separado, com textos próprios. | Mais rápido, mas em dois lugares, e a seção do app ficaria vazia. |

O Samuel escolheu **A** em 2026-12-12.

## A página do recrutador

1. Nome, uma frase sobre o que faz e o que procura, botão **Falar comigo** e os links.
2. Projetos: nome, imagem, problema, o que fez, resultado, tecnologias, link e "O que apliquei".
3. Sobre, em um parágrafo curto, e o contato de novo.

Uma página só, em pt-BR, sem JavaScript e sem pedir nada a outros sites (fontes e imagens vão dentro do arquivo). Claro e
escuro conforme o aparelho. Contraste AA. A direção visual parte do "Caderno creme" e é definida na construção; o carimbo
pode aparecer só em "aplicado em [data]", como no app.

## No app

- `/portfolio`: formulário de apresentação e contatos, lista dos projetos escolhidos e o botão "Adicionar projeto", que parte
  dos projetos já cadastrados. Nome, descrição e link vêm do projeto e não são copiados.
- A ordem muda com botões "subir" e "descer", que funcionam no celular e no teclado.
- `/portfolio/previa`: a página num quadro isolado, com "Baixar página".
- Antes de baixar, um aviso diz o que falta (sem contato, sem projeto). Sem nenhum contato não dá para baixar, porque a
  página não cumpriria o objetivo.

## Dados (só tabelas novas)

- `Portfolio` (uma por pessoa): `displayName`, `headline`, `about`, `email`, `linkedinUrl`, `githubUrl`, `resumeUrl`. Todos
  opcionais. O e-mail **não** é copiado da conta: ele digita o que quer tornar público.
- `PortfolioProject`: `projectId`, `position`, `problem`, `contribution`, `result`, `technologies` (até 8). Some junto com o
  projeto.
- `PortfolioLearning`: os aprendizados aplicados que ele marcou para aparecer (até 3 por projeto). Nenhum vem marcado. Só a
  ideia e a data aparecem; "como aplicar", fonte e número ficam de fora. Desfazer o carimbo tira o aprendizado da página.
- `PortfolioImage` (segunda entrega): uma por projeto, no Postgres, como os prints (ADR-008).

## Como a página é gerada

Uma função única recebe os dados e devolve o HTML. A prévia mostra esse texto num `iframe` com `sandbox`, e o download salva o
mesmo texto. Todo texto digitado é escapado e os links só podem ser `http(s)` ou `mailto:`.

## Entregas

1. **Escrever, ver e baixar**: dados, API, edição, prévia e arquivo, sem imagens.
2. **Imagens** dos projetos, reduzidas no navegador antes de salvar, para a página continuar leve.
3. **Publicar** com o Samuel, quando os textos estiverem prontos. Escolha minha: GitHub Pages, gratuito e na conta que ele já
   tem. Criar o repositório e enviar o arquivo só acontecem com o OK dele na hora.

Cada entrega segue o fluxo do repo: branch própria, testes primeiro, suíte completa, telas vistas no Chrome, ADR e merge com
aprovação.

## Depois: app online e instalável

Pedido do Samuel em 2026-12-12 para o futuro. Esta fase não cria obstáculo: dados ficam na API por usuário, e a mesma função
pode passar a servir um endereço público. Vai precisar de um desenho próprio (hospedagem, banco, imagens fora do banco,
segurança da conta, instalação no celular e custo).

## Decisões minhas, para ele conferir

- Até 5 projetos e 3 aprendizados por projeto, para caber numa leitura rápida.
- Contato por e-mail e LinkedIn; sem telefone, que numa página pública atrai spam.
- Página só em português nesta fase.
- Currículo entra como link, não como arquivo, porque um PDF costuma ter telefone e endereço.
