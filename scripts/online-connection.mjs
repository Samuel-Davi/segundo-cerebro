// How the scripts reach the online database: the address is DIRECT_URL in .env.production
// (git-ignored), the direct one and not the pooled one. It is never printed, and goes to the
// Postgres tools through the environment, so it does not show in the list of processes.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The variables pg_dump and psql read to connect. Throws, with a message to show, if there is no address. */
export function onlineConnection(root) {
  const envFile = join(root, '.env.production');
  const line = existsSync(envFile)
    ? /^DIRECT_URL=(.+)$/m.exec(readFileSync(envFile, 'utf8'))
    : null;
  if (!line)
    throw new Error('coloque DIRECT_URL=… no arquivo .env.production, na raiz do projeto.');
  const address = line[1].trim().replace(/^['"]|['"]$/g, '');
  if (!URL.canParse(address)) throw new Error('o endereço em DIRECT_URL não é válido.');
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
