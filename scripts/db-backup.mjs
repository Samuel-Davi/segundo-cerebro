// Dumps the local Segundo Cérebro database to backups/segundo-cerebro-YYYY-MM-DD.sql.
//
//   pnpm db:backup
//
// Runs pg_dump inside the project's own Postgres container (segundo-cerebro-db). Never touches
// the Routinely container or its port. The backups/ folder is git-ignored.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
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

let dump;
try {
  dump = execFileSync(
    'docker',
    ['compose', 'exec', '-T', 'db', 'pg_dump', '-U', 'segundo', 'segundo_cerebro'],
    {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
} catch (error) {
  const stderr = error && typeof error.stderr === 'string' ? error.stderr.trim() : '';
  fail(
    `não consegui rodar pg_dump no container segundo-cerebro-db. Suba o banco com "pnpm db:up" ` +
      `e confira com "docker compose ps".${stderr ? `\nDetalhe: ${stderr}` : ''}`,
  );
}

// Recent pg_dump releases print a bare "--" banner line before the header. Drop it so the file
// starts with the header line; the rest of the dump is untouched.
const header = '-- PostgreSQL database dump';
const headerAt = dump.indexOf(header);
if (
  headerAt < 0 ||
  dump
    .slice(0, headerAt)
    .split('\n')
    .some((line) => line.trim() !== '' && line.trim() !== '--')
) {
  fail('a saída do pg_dump não parece um dump do PostgreSQL; nenhum arquivo foi gravado.');
}
const body = dump.slice(headerAt);

mkdirSync(backupDir, { recursive: true });
const file = join(backupDir, `segundo-cerebro-${localDate()}.sql`);
writeFileSync(file, body, 'utf8');
console.log(`Backup gravado em ${file}`);
