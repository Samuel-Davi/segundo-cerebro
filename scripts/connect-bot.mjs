// Connects the Telegram bot to the API. Kept apart from telegram-setup.mjs, which asks the
// questions, so that it can be run with a fake `fetch`.
const TIMEOUT_MS = 10_000;

const COMMANDS = [
  { command: 'hoje', description: 'O que pede atenção agora' },
  { command: 'proximo', description: 'Próximo passo de cada projeto' },
  { command: 'feito', description: 'Marcar um passo como feito' },
  { command: 'ajuda', description: 'Lista de comandos' },
];

/**
 * Checks that the API can be reached from outside and has the bot on, then registers its address
 * and the command menu with Telegram. Stops at the first problem, with a message to show that
 * never has the token, the secret or the Telegram address, which carries the token.
 */
export async function connectBot({ api, token, secret }, doFetch = fetch) {
  // A redirect counts as a refusal: Vercel's login page, at the end of one, answers 200.
  const statusOf = async (path, options) => {
    const response = await doFetch(`${api}${path}`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      ...options,
    }).catch(() => null);
    return response?.status;
  };

  const health = await statusOf('/health');
  if (health !== 200) {
    throw new Error(
      `${api}/health ${answered(health)}: a Vercel não deixa chamar esse endereço de fora, ou ele está errado.`,
    );
  }

  const webhook = '/telegram/webhook';
  const closed = await statusOf(webhook, { method: 'POST' });
  // 403 comes from a version older than the bot, where PROXY_SECRET closes this path too.
  if (closed === 404 || closed === 403) {
    throw new Error(
      'o bot está desligado na API. Faltam variáveis na Vercel, ou falta publicar de novo depois de criá-las.',
    );
  }
  if (closed !== 401) {
    throw new Error(
      `${api}${webhook} ${answered(closed)}, e devia recusar com 401 quem chega sem o segredo.`,
    );
  }

  const telegram = `https://api.telegram.org/bot${token}`;
  const callTelegram = async (method, body) => {
    const response = await doFetch(`${telegram}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => null); // The error of `fetch` can quote the address, token and all.
    if (!response) return 'não consegui falar com o Telegram. Confira a internet e tente de novo.';
    const answer = await response.json().catch(() => null);
    if (response.ok && answer?.ok === true) return null;
    if (response.status === 401 || response.status === 404) {
      return 'o Telegram não reconheceu o token. Confira no BotFather.';
    }
    const reason = String(answer?.description ?? 'sem explicação')
      .replaceAll(telegram, '[endereço]')
      .replaceAll(token, '[token]')
      .replaceAll(secret, '[segredo]');
    return `o Telegram recusou (${response.status}): ${reason}.`;
  };

  const refused = await callTelegram('setWebhook', {
    url: `${api}${webhook}`,
    secret_token: secret,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: true,
  });
  if (refused) throw new Error(refused);

  const noMenu = await callTelegram('setMyCommands', { commands: COMMANDS });
  if (noMenu) throw new Error(`o bot já recebe mensagens, mas ficou sem o menu: ${noMenu}`);
}

const answered = (status) => (status ? `respondeu ${status}` : 'não respondeu');
