'use client';

import type { Learning, Reference } from '@segundo-cerebro/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BackLink, PageHeader } from '@/components/shell/app-shell';
import { EmptyState, ErrorState, Icon } from '@/components/ui';
import { catalogNumber } from '@/components/ui/catalog-number';
import { ThemeDot } from '@/features/themes/theme-dot';
import { errorMessage } from '@/lib/api-client';
import { REFERENCE_KIND_LABEL } from '@/lib/labels';
import { printUrl } from './api';
import { count, MapSkeleton } from './map-screen';
import { MindMap, type Branch } from './mind-map';
import { siteOf, titleOf } from './search';
import { sizeOf, type MapProject, type Neighbour, type ThemeNode } from './theme-map';
import { useThemeMap } from './use-theme-map';

/** How many entries a branch shows before folding the rest: past this it is a list, not a map. */
const SHOWN = 6;

const Back = () => <BackLink href="/jardim/mapa">Mapa</BackLink>;

/** One theme in the middle, and everything tied to it around. */
export function ThemeMapScreen({ id }: { id: string }) {
  const { map, error, retry } = useThemeMap();
  if (!map && !error) return <ThemeMapSkeleton />;
  const node = map?.nodes.find((theme) => theme.id === id);
  return (
    <>
      <Back />
      {node ? (
        <NodeMap key={node.id} node={node} />
      ) : (
        <>
          <PageHeader title="Tema" />
          {error ? (
            <ErrorState message={errorMessage(error)} onRetry={retry} />
          ) : (
            <ErrorState title="Tema não encontrado" message="Ele pode ter sido apagado." />
          )}
        </>
      )}
    </>
  );
}

export function ThemeMapSkeleton() {
  return (
    <>
      <Back />
      <MapSkeleton />
    </>
  );
}

function NodeMap({ node }: { node: ThemeNode }) {
  const { learnings, references, projects, neighbours } = node;
  if (sizeOf(node) === 0) {
    return (
      <>
        <PageHeader title={node.name} />
        <EmptyState
          icon="sprout"
          title="Nada neste tema ainda"
          description="Marque este tema num aprendizado ou em algo do Jardim e ele aparece aqui."
        />
      </>
    );
  }
  const main = [
    branch('Aprendizados', learnings, (item) => <LearningLeaf learning={item} />),
    branch('Links e prints', references, (item) => <ReferenceLeaf reference={item} />),
  ].filter((item) => item !== null);
  const other = [
    branch('Projetos', projects, (item) => <ProjectLeaf project={item} />),
    branch('Temas que cruzam', neighbours, (item) => <NeighbourLeaf theme={item} />),
  ].filter((item) => item !== null);
  return (
    <MindMap
      balance="texts"
      center={
        <h1 className="inline-flex items-center gap-2.5 text-title font-semibold [overflow-wrap:anywhere]">
          <ThemeDot color={node.color} className="size-3" />
          {node.name}
        </h1>
      }
      main={main}
      other={other}
    />
  );
}

function branch<T extends { id: string }>(
  title: string,
  items: T[],
  leaf: (item: T) => ReactNode,
): Branch | null {
  if (items.length === 0) return null;
  const list = (part: T[]) => (
    <ul className="map-leaves">
      {part.map((item) => (
        <li key={item.id}>{leaf(item)}</li>
      ))}
    </ul>
  );
  const rest = items.slice(SHOWN);
  return {
    key: title,
    content: (
      <section>
        <h2 className="px-3 py-2.5 text-headline font-semibold">
          {title}{' '}
          <span className="font-sans text-footnote font-medium text-label-secondary tabular-nums">
            {items.length}
          </span>
        </h2>
        {list(items.slice(0, SHOWN))}
        {rest.length > 0 ? (
          <details className="group">
            <summary className="pressable inline-flex h-11 list-none items-center gap-1.5 rounded-control px-3 text-footnote font-medium hover:bg-fill [&::-webkit-details-marker]:hidden">
              <Icon
                name="chevron-down"
                size={16}
                className="text-label-secondary group-open:rotate-180"
              />
              Mais {rest.length}
            </summary>
            {list(rest)}
          </details>
        ) : null}
      </section>
    ),
  };
}

const LEAF = 'block rounded-control px-3 py-2 hover:bg-fill';

function LeafText({ meta, children }: { meta: string; children: ReactNode }) {
  return (
    <>
      <span className="block text-footnote text-label-secondary tabular-nums [overflow-wrap:anywhere]">
        {meta}
      </span>
      {children}
    </>
  );
}

function LearningLeaf({ learning }: { learning: Learning }) {
  const applied = learning.projects.some((link) => link.status === 'APPLIED');
  const state = applied ? ' · aplicado' : learning.projects.length > 0 ? ' · quero aplicar' : '';
  return (
    <Link href={`/aprendizados/${learning.id}`} className={LEAF}>
      <LeafText meta={`${catalogNumber(learning.number)}${state}`}>
        <span className="line-clamp-2 max-w-[34rem] text-body [overflow-wrap:anywhere]">
          {learning.idea}
        </span>
      </LeafText>
    </Link>
  );
}

function ReferenceLeaf({ reference }: { reference: Reference }) {
  const { id, kind, url } = reference;
  const site = url ? ` · ${siteOf(url)}` : '';
  return (
    <a
      href={kind === 'PRINT' ? printUrl(id) : (url ?? undefined)}
      target="_blank"
      rel="noopener noreferrer"
      className={LEAF}
    >
      <LeafText meta={`${REFERENCE_KIND_LABEL[kind]}${site}`}>
        <span className="flex max-w-[34rem] items-center gap-2 text-body">
          <span className="line-clamp-2 [overflow-wrap:anywhere]">{titleOf(reference)}</span>
          <Icon name="external" size={14} className="shrink-0 text-label-secondary" />
          <span className="sr-only"> (abre em outra aba)</span>
        </span>
      </LeafText>
    </a>
  );
}

function ProjectLeaf({ project }: { project: MapProject }) {
  const { applied, planned } = project;
  const meta = [
    applied > 0 && count(applied, 'aplicado', 'aplicados'),
    planned > 0 && `${planned} a aplicar`,
  ].filter(Boolean);
  return (
    <Link href={`/projetos/${project.id}`} className={LEAF}>
      <LeafText meta={meta.join(' · ')}>
        <span className="text-body [overflow-wrap:anywhere]">{project.name}</span>
      </LeafText>
    </Link>
  );
}

function NeighbourLeaf({ theme }: { theme: Neighbour }) {
  return (
    <Link href={`/jardim/mapa/${theme.id}`} className={LEAF}>
      <LeafText meta={`${theme.shared} em comum`}>
        <span className="flex items-center gap-2 text-body xl:justify-end">
          <ThemeDot color={theme.color} />
          <span className="[overflow-wrap:anywhere]">{theme.name}</span>
        </span>
      </LeafText>
    </Link>
  );
}
