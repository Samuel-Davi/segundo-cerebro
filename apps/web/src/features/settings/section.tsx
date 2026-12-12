import type { ReactNode } from 'react';

/** One card of the Ajustes screen. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card bg-surface p-5 shadow-card">
      <h2 className="mb-4 font-serif text-title font-semibold">{title}</h2>
      {children}
    </section>
  );
}
