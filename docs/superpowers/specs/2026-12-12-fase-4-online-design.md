# Segundo Cérebro: fase 4 (online e no celular)

Data: 2026-12-12. Situação: aprovada pelo Samuel em 2026-12-12; passos 1 a 5 feitos em 2026-12-13 (ADR-012) e teste no celular aprovado. Entrega 2 pronta em 2026-12-13 (ADR-013).

## Intenção

O Samuel quer o app **online e instalável no celular** (pedido dele). Sucesso é sair da aula, abrir o ícone no celular, registrar o que aprendeu e completar depois no computador, com os mesmos dados e sem depender do computador ligado.

## Metas

- Um endereço próprio, com login, que funciona em qualquer aparelho.
- Só o Samuel entra: cadastro fechado.
- Os dados de hoje continuam lá, completos, com números e carimbos iguais.
- Instalar no celular, com ícone e tela cheia.
- Custo zero.

## Fora de escopo

- Usar sem internet, sincronizar com o banco do computador, notificações e loja de aplicativos.
- Publicar o portfólio pelo app (continua sendo baixar e enviar) e as imagens dos projetos.
- Outras pessoas usando o app.

## O que tornaria a fase um fracasso

- Perder ou expor um dado dele.
- Ficar em dúvida sobre qual é o app "de verdade" e registrar no lugar errado.
- Esperar tanto para abrir que anotar no caderno seja mais rápido.

## Caminhos considerados

| Caminho | Por que sim | Por que não |
| --- | --- | --- |
| **A. Vercel (site e API) + Neon** | Grátis, sem a espera de 1 minuto, atualiza a cada merge na `main` | A API precisa de ajustes para rodar como função |
| B. Vercel + Render + Neon | Quase sem mudança; é como o Fluxo roda | O Render grátis dorme após 15 minutos e leva até 1 minuto para voltar |
| C. Computador dele + Tailscale | Dados só com ele | Só funciona com o computador ligado |

**Escolhido pelo Samuel: A.** O B fica de reserva: a imagem Docker da API continua no repositório.

## Como fica

```
celular / computador ──► site (Vercel, São Paulo) ──/api/*──► API (Vercel, São Paulo) ──► Postgres (Neon, São Paulo)
```

Dois projetos na Vercel, do mesmo repositório privado no GitHub. Só a `main` publica: `dev` e as outras branches não geram versão online, então nenhuma versão de teste alcança o banco real. As migrations rodam na publicação da API, antes de ela entrar no ar; se falharem, a versão anterior continua.

### Segurança

- **API fechada.** A API só responde a quem manda um segredo que só o site conhece (`/health` é a exceção). Sem isso, qualquer pessoa poderia chamar a API direto.
- **Endereço do visitante.** A Vercel sobrescreve o `X-Forwarded-For` entre o site e a API, então todos pareceriam o mesmo visitante. O site passa o endereço num cabeçalho próprio, aceito só junto do segredo.
- **Limite de tentativas no banco.** Hoje fica na memória de um processo; com funções, cada cópia teria a sua contagem. Vira uma tabela, com o e-mail e o endereço guardados só como resumo (hash), apagados depois da janela.
- **Cadastro fechado** (já é o padrão em produção), documentação da API desligada online e páginas fora dos buscadores.
- **Segredos** ficam só nos painéis da Vercel e da Neon, digitados pelo Samuel. Nunca no repositório, na conversa ou nos registros.

### Dados

- **O app online vira o único de verdade.** O do computador vira ambiente de desenvolvimento e mostra uma faixa dizendo isso, para ninguém registrar no lugar errado.
- **Só a conta do Samuel é copiada.** As contas de teste antigas ficam para trás. A cópia é feita num banco temporário no computador, limpo ali e só então enviado. O banco local não é alterado nem apagado.
- A conferência compara, tabela por tabela, a contagem e o conteúdo dos dois lados. A troca só vale depois dela.
- **Backup.** O plano grátis da Neon só volta até 6 horas. `pnpm db:backup:online` baixa uma cópia completa para `backups/`, fora do git, e a faixa do app local avisa quando a última tiver mais de 7 dias.

### Prints

O limite por envio na Vercel é 4,5 MB. A imagem é reduzida no aparelho antes de enviar (até 2000 px no lado **menor**, para um print comprido continuar legível, em WebP), e o limite da API cai de 8 MB para 4 MB. Assim, o espaço grátis da Neon (1 GB) rende milhares de prints.

## Entregas

1. **Online.** Os ajustes acima, a prova com banco vazio, a cópia dos dados e a troca.
2. **No celular.** Ícone, tela cheia, aviso de "sem internet" e, no Android, "Compartilhar → Segundo Cérebro", que abre o formulário do jardim com o link preenchido. No iPhone dá para instalar, mas não aparecer no "Compartilhar": lá, é copiar e colar. Nada pessoal fica guardado no aparelho para uso sem internet.

## Ordem da entrega 1 e o que depende do Samuel

| Passo | Quem | Precisa de OK na hora |
| --- | --- | --- |
| 1. Ajustar o código, com testes | Claude | Merge na `dev` |
| 2. Criar o repositório privado e enviar o código | Claude | **Sim** |
| 3. Entrar na Vercel e na Neon, criar o banco e digitar os segredos | Samuel, com passo a passo | |
| 4. Prova com banco vazio: login, registrar, print, jardim, tempo para abrir | Claude, com conta de exemplo | **Sim** (publica o app vazio) |
| 5. Copiar os dados e conferir | Claude | **Sim** (envia dados pessoais à Neon) |
| 6. Entrar pelo celular e confirmar | Samuel | |

**Maior risco:** a API em NestJS rodar bem como função dentro deste monorepo. Por isso o passo 4 vem antes de qualquer dado pessoal. Se não funcionar, ou se abrir depois de parado levar mais de 5 segundos, o plano vira o B e os outros ajustes são aproveitados.

## Decisões minhas, para o Samuel conferir

- Região São Paulo nos três serviços, a mais próxima de Manaus entre as oferecidas.
- O portfólio continua em `samuel-davi.github.io`, separado do app.
- A sugestão da IA no jardim começa desligada online. Para ligar, o Samuel digita a chave do Gemini no painel.
- A sessão dura 30 dias, como hoje.
- Antes do passo 5, ele troca a senha por uma longa e única, porque o login passa a ficar exposto na internet.

## Limites conferidos na documentação (2026-12-12)

- Vercel Hobby: 1 milhão de chamadas, 4 horas de processamento e 100 GB por mês; função de até 250 MB; região `gru1`.
- Neon Free: 1 GB, 100 horas de computação e 5 GB de transferência por mês; dorme após 5 minutos; volta no tempo até 6 horas; região `aws-sa-east-1`.

## Como saber que deu certo

- Lint, typecheck, testes, e2e, build e `check:secrets` passando, com testes novos para o segredo da API, o endereço do visitante, o limite no banco e a redução dos prints.
- Online: chamada direta à API recusada, cadastro recusado, 11ª tentativa de login bloqueada, print enviado e aberto.
- Contagens e conteúdo iguais nos dois bancos.
- O Samuel registra um aprendizado no celular, fora de casa, e o vê no computador.
