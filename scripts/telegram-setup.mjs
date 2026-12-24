// Turns the Telegram bot on: tells Telegram the address of the API and fills the bot's menu.
//
//   pnpm telegram:setup
//
// Run it after the bot's variables are in the API project on Vercel and published (see README).
// The token and the secret are typed hidden, are never printed and are not saved anywhere.
// Running it again is safe.
import { connectBot } from './connect-bot.mjs';
import { hiddenTerminal } from './hidden-terminal.mjs';

function fail(message) {
  console.error(`\ntelegram:setup parou: ${message}`);
  process.exit(1);
}

if (!process.stdin.isTTY) fail('rode direto em um terminal.');
const terminal = hiddenTerminal(() => fail('cancelado.'));

console.log(
  'Use o endereço fixo da API: na Vercel, em "Domains" do projeto da API. É o mesmo valor de\nAPI_INTERNAL_URL no projeto do site. O endereço de uma única publicação não serve.\n',
);
const address = (await terminal.ask('Endereço fixo da API, com https://: ')).trim();
if (!URL.canParse(address) || new URL(address).protocol !== 'https:') {
  fail('o endereço precisa começar com https://.');
}

console.log('\nNada aparece na tela enquanto você digita ou cola os próximos dois.');
const token = (await terminal.askHidden('Token do bot (BotFather): ')).trim();
if (!/^\d+:[\w-]+$/.test(token)) {
  fail('isso não parece um token do BotFather: são números, dois-pontos e um código.');
}
const secret = (await terminal.askHidden('TELEGRAM_WEBHOOK_SECRET, igual ao da Vercel: ')).trim();
// What Telegram accepts.
if (!/^[\w-]{1,256}$/.test(secret)) {
  fail(
    'o Telegram só aceita um segredo com letras sem acento, números, _ e -. Gere outro com "openssl rand -hex 32".',
  );
}
terminal.close();

console.log('\nConferindo a API e falando com o Telegram…');
try {
  await connectBot({ api: new URL(address).origin, token, secret });
} catch (error) {
  fail(error.message);
}
console.log('Pronto. Mande /hoje para o bot no Telegram.');
