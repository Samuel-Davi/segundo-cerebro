'use client';

import Link from 'next/link';
import { PageHeader } from '@/components/shell/app-shell';
import { EmptyState, ErrorState, LoadingRegion, Skeleton } from '@/components/ui';
import { ThemeDot } from '@/features/themes/theme-dot';
import { errorMessage } from '@/lib/api-client';
import { GardenViews } from './garden-views';
import { MindMap, type Branch } from './mind-map';
import { sizeOf, type ThemeNode } from './theme-map';
import { useThemeMap } from './use-theme-map';

export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Every theme around the person's garden. Each one opens its own map. */
export function MapScreen() {
  const { map, error, retry } = useThemeMap();
  const used = map?.nodes.filter((node) => sizeOf(node) > 0) ?? [];
  const unused = map?.nodes.filter((node) => sizeOf(node) === 0) ?? [];
  const half = Math.ceil(used.length / 2);

  return (
    <>
      <PageHeader title="Jardim" />
      <GardenViews current="/jardim/mapa" />
      {map ? (
        used.length > 0 ? (
          <>
            <MindMap
              balance="even"
              center={
                <p>
                  <span className="block font-serif text-title font-semibold">Seus temas</span>
                  <span className="text-footnote text-label-secondary tabular-nums">
                    {count(used.length, 'tema em uso', 'temas em uso')}
                  </span>
                </p>
              }
              main={used.slice(0, half).map(toBranch)}
              other={used.slice(half).map(toBranch)}
            />
            <Leftovers unused={unused} loose={map.loose} />
          </>
        ) : (
          <EmptyState
            icon="sprout"
            title="O mapa ainda está vazio"
            description="Marque temas nos aprendizados e no que guardar no Jardim. Cada tema vira um ramo aqui."
          />
        )
      ) : error ? (
        <ErrorState message={errorMessage(error)} onRetry={retry} />
      ) : (
        <MapSkeleton />
      )}
    </>
  );
}

export function MapSkeleton() {
  return (
    <LoadingRegion label="Carregando mapa">
      <div className="flex flex-col gap-4 xl:flex-row xl:gap-12">
        <Skeleton className="h-20 w-full max-w-56 shrink-0" />
        <div className="flex flex-1 flex-col gap-4 pl-8 xl:pl-0">
          <Skeleton className="h-16 max-w-md" />
          <Skeleton className="h-16 max-w-md" />
          <Skeleton className="h-16 max-w-md" />
        </div>
      </div>
    </LoadingRegion>
  );
}

const toBranch = (node: ThemeNode): Branch => ({
  key: node.id,
  content: <ThemeBranch node={node} />,
});

function ThemeBranch({ node }: { node: ThemeNode }) {
  const { learnings, references, neighbours } = node;
  const contents = [
    learnings.length > 0 && count(learnings.length, 'aprendizado', 'aprendizados'),
    references.length > 0 && count(references.length, 'referência', 'referências'),
  ].filter(Boolean);
  const closest = neighbours.slice(0, 2).map((neighbour) => neighbour.name);
  return (
    <Link
      href={`/jardim/mapa/${node.id}`}
      className="block rounded-control px-3 py-2.5 hover:bg-fill"
    >
      <span className="flex items-center gap-2 xl:in-[.map-other]:justify-end">
        <ThemeDot color={node.color} />
        <span className="font-serif text-headline font-semibold [overflow-wrap:anywhere]">
          {node.name}
        </span>
      </span>
      <span className="block text-footnote text-label-secondary tabular-nums">
        {contents.join(' · ')}
      </span>
      {closest.length > 0 ? (
        <span className="block text-footnote text-label-secondary [overflow-wrap:anywhere]">
          Cruza com {closest.join(' e ')}
        </span>
      ) : null}
    </Link>
  );
}

/** What the map leaves out, so nobody looks for it there. */
function Leftovers({ unused, loose }: { unused: ThemeNode[]; loose: number }) {
  if (unused.length === 0 && loose === 0) return null;
  return (
    <div className="mt-10 flex max-w-[34rem] flex-col gap-1 text-footnote text-label-secondary">
      {unused.length > 0 ? (
        <p className="[overflow-wrap:anywhere]">
          Sem nada ainda: {unused.map((node) => node.name).join(', ')}.
        </p>
      ) : null}
      {loose > 0 ? (
        <p>{count(loose, 'item sem tema fica', 'itens sem tema ficam')} fora do mapa.</p>
      ) : null}
    </div>
  );
}
