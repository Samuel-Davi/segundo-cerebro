import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const DAY_MS = 24 * 60 * 60 * 1000;
const BACKUP = /^segundo-cerebro-online-(\d{4}-\d{2}-\d{2})\.sql$/;

/** Whole days since the newest online backup; `null` without one. */
export function daysSinceBackup(files: string[], now: Date): number | null {
  const newest = files
    .flatMap((file) => BACKUP.exec(file)?.[1] ?? [])
    .sort()
    .at(-1);
  if (!newest) return null;
  return Math.max(
    0,
    Math.floor((now.getTime() - new Date(`${newest}T00:00:00`).getTime()) / DAY_MS),
  );
}

function backupFiles(): string[] {
  try {
    // turbopackIgnore: only read on the person's computer, never bundled.
    return readdirSync(join(/* turbopackIgnore: true */ process.cwd(), '../../backups'));
  } catch {
    return [];
  }
}

/**
 * On the computer, once the app is online (`ONLINE_APP_URL` in the local `.env`): says that this
 * copy is not the real one, and when the online data was last backed up.
 */
export function LocalNotice() {
  const url = process.env.ONLINE_APP_URL;
  if (!url) return null;
  const days = daysSinceBackup(backupFiles(), new Date());
  return (
    <p className="border-b border-rule bg-surface px-4 py-2 text-footnote md:pl-[calc(var(--sidebar-width)+1.5rem)]">
      Esta é a cópia de desenvolvimento: o que você registrar aqui não vai para o app online.{' '}
      <a href={url} className="font-medium underline underline-offset-4">
        Abrir o app online
      </a>
      {days === null || days > 7 ? (
        <span className="mt-1 block text-danger">
          {days === null
            ? 'Ainda não há backup do app online.'
            : `O último backup do app online tem ${days} dias.`}{' '}
          Rode <code>pnpm db:backup:online</code>.
        </span>
      ) : null}
    </p>
  );
}
