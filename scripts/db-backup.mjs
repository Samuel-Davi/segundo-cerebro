// Dumps a Segundo Cérebro database to the git-ignored backups/ folder.
//
//   pnpm db:backup          the local one, to backups/segundo-cerebro-YYYY-MM-DD.sql
//   pnpm db:backup:online   the online one, to backups/segundo-cerebro-online-YYYY-MM-DD.sql
//
// Runs pg_dump inside the project's own Postgres container (segundo-cerebro-db). Never touches
// the Routinely container or its port. The online address is read from ONLINE_DATABASE_URL in
// .env.online (git-ignored): the direct one, not the pooled one. It is never printed, and reaches
// pg_dump through the environment, so it does not show in the list of processes.
import { spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const backupDir = join(root, 'backups');

function localDate() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function fail(message) {
  console.error(`db:backup falhou: ${message}`);
  process.exit(1);
}

/** What pg_dump reads from the environment to reach the online database. */
function onlineConnection() {
  const envFile = join(root, '.env.online');
  const line = existsSync(envFile)
    ? /^ONLINE_DATABASE_URL=(.+)$/m.exec(readFileSync(envFile, 'utf8'))
    : null;
  if (!line) fail('coloque ONLINE_DATABASE_URL=… no arquivo .env.online, na raiz do projeto.');
  const address = line[1].trim().replace(/^['"]|['"]$/g, '');
  if (!URL.canParse(address)) fail('o endereço em ONLINE_DATABASE_URL não é válido.');
  const url = new URL(address);
  return {
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1),
    PGSSLMODE: url.searchParams.get('sslmode') ?? 'require',
  };
}

mkdirSync(backupDir, { recursive: true });
const connection = process.argv.includes('--online') ? onlineConnection() : {};
const online = process.argv.includes('--online');
const file = join(backupDir, `segundo-cerebro-${online ? 'online-' : ''}${localDate()}.sql`);
// Straight to disk (prints make the dump too big for memory), and under another name until it is
// known to be good: a failed run never replaces the backup already made today.
const partial = `${file}.partial`;

const output = openSync(partial, 'w');
const { status, error, stderr } = spawnSync(
  'docker',
  [
    'compose',
    'exec',
    '-T',
    ...Object.keys(connection).flatMap((name) => ['-e', name]),
    'db',
    'pg_dump',
    ...(online ? ['--no-owner', '--no-privileges'] : ['-U', 'segundo', 'segundo_cerebro']),
  ],
  {
    cwd: root,
    stdio: ['ignore', output, 'pipe'],
    encoding: 'utf8',
    env: { ...process.env, ...connection },
  },
);
closeSync(output);
if (error || status !== 0) {
  rmSync(partial);
  const detail = (stderr || error?.message || '').trim();
  fail(
    `não consegui rodar pg_dump no container segundo-cerebro-db${online ? ' contra o banco online' : ''}. Suba o banco com "pnpm db:up" ` +
      `e confira com "docker compose ps".${detail ? `\nDetalhe: ${detail}` : ''}`,
  );
}

const start = Buffer.alloc(200);
const input = openSync(partial, 'r');
readSync(input, start);
closeSync(input);
if (!start.includes('-- PostgreSQL database dump')) {
  rmSync(partial);
  fail('a saída do pg_dump não parece um dump do PostgreSQL; nenhum arquivo foi gravado.');
}
renameSync(partial, file);
console.log(`Backup gravado em ${file}`);
