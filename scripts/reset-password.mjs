// Sets a new password for an account of the LOCAL database, for when the current one is forgotten.
//
//   pnpm password:reset
//
// Whoever can run this can already read the whole local database, so it asks for no old password.
// The new one is typed hidden, is never printed, and only its hash leaves this process. Every open
// session of the account ends, as when the password is changed in the app. Nothing online changes.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

const root = resolve(import.meta.dirname, '..');
const requireFromApi = createRequire(join(root, 'apps/api/package.json'));
const { hash } = requireFromApi('@node-rs/argon2');
const { passwordSchema } = requireFromApi('@segundo-cerebro/shared');

// Same cost as apps/api/src/auth/auth.service.ts.
const ARGON2 = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

function fail(message) {
  console.error(`\npassword:reset parou: ${message} A senha não mudou.`);
  process.exit(1);
}

function query(sql) {
  const { status, error, stdout, stderr } = spawnSync(
    'docker',
    // prettier-ignore
    ['compose', 'exec', '-T', 'db', 'psql', '-U', 'segundo', '-d', 'segundo_cerebro', '-qAt', '-v', 'ON_ERROR_STOP=1'],
    { cwd: root, input: sql, encoding: 'utf8' },
  );
  if (error || status !== 0) {
    fail(
      `não consegui usar o banco local (suba com "pnpm db:up"). ${(stderr || error?.message || '').trim()}`,
    );
  }
  return stdout.trim();
}

if (!process.stdin.isTTY) fail('rode direto em um terminal.');

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
terminal.on('SIGINT', () => fail('cancelado.'));

async function askHidden(label) {
  process.stdout.write(label);
  hidden = true;
  const answer = await terminal.question('');
  hidden = false;
  process.stdout.write('\n');
  return answer;
}

const accounts = JSON.parse(
  query(`SELECT coalesce(json_agg(a ORDER BY a.learnings DESC, a.email), '[]') FROM (
    SELECT u.id, u.name, u.email,
      (SELECT count(*) FROM "Learning" l WHERE l."userId" = u.id) AS learnings
    FROM "User" u) a;`),
);
if (accounts.length === 0) fail('não há contas no banco local.');

console.log('Contas no app deste computador:\n');
accounts.forEach((account, index) => {
  console.log(
    `  ${index + 1}. ${account.name} · ${account.email} · ${account.learnings} aprendizado(s)`,
  );
});
const choice = (await terminal.question('\nNúmero da conta: ')).trim();
const account = /^\d+$/.test(choice) ? accounts[Number(choice) - 1] : undefined;
if (!account) fail('esse número não está na lista.');

console.log(`\nNova senha para ${account.email}. Nada aparece na tela enquanto você digita.`);
let password;
while (!password) {
  const typed = await askHidden('Nova senha: ');
  const checked = passwordSchema.safeParse(typed);
  if (!checked.success) console.log(`${checked.error.issues[0].message}. Tente de novo.`);
  else if ((await askHidden('Repita a senha: ')) !== typed)
    console.log('As duas não são iguais. Tente de novo.');
  else password = typed;
}
terminal.close();

// The id comes from the database and an argon2 hash has no quotes: both are safe in the SQL.
const changed = query(`BEGIN;
UPDATE "User" SET "passwordHash" = '${await hash(password, ARGON2)}' WHERE id = '${account.id}' RETURNING 1;
UPDATE "RefreshToken" SET "revokedAt" = now() WHERE "userId" = '${account.id}' AND "revokedAt" IS NULL;
COMMIT;`);
if (changed !== '1') fail('a conta não foi encontrada.');
console.log(`\nSenha trocada. Entre de novo no app com ${account.email} e a senha nova.`);
