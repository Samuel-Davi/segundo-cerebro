// Dumps the local Segundo Cérebro database to backups/segundo-cerebro-YYYY-MM-DD.sql.
//
//   pnpm db:backup
//
// Runs pg_dump inside the project's own Postgres container (segundo-cerebro-db). Never touches
// the Routinely container or its port. The backups/ folder is git-ignored.
import { spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readSync, renameSync, rmSync } from 'node:fs';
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

mkdirSync(backupDir, { recursive: true });
const file = join(backupDir, `segundo-cerebro-${localDate()}.sql`);
// Straight to disk (prints make the dump too big for memory), and under another name until it is
// known to be good: a failed run never replaces the backup already made today.
const partial = `${file}.partial`;

const output = openSync(partial, 'w');
const { status, error, stderr } = spawnSync(
  'docker',
  ['compose', 'exec', '-T', 'db', 'pg_dump', '-U', 'segundo', 'segundo_cerebro'],
  { cwd: root, stdio: ['ignore', output, 'pipe'], encoding: 'utf8' },
);
closeSync(output);
if (error || status !== 0) {
  rmSync(partial);
  const detail = (stderr || error?.message || '').trim();
  fail(
    `não consegui rodar pg_dump no container segundo-cerebro-db. Suba o banco com "pnpm db:up" ` +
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
