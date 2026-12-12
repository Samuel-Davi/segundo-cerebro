import type { Learning, Reference, Theme } from '@segundo-cerebro/shared';

type ThemeRef = Pick<Theme, 'id' | 'name' | 'color'>;

/** A theme that shares entries with another one. */
export interface Neighbour extends ThemeRef {
  shared: number;
}

/** A project reached through the theme's learnings, and what it did with them. */
export interface MapProject {
  id: string;
  name: string;
  applied: number;
  planned: number;
}

export interface ThemeNode extends ThemeRef {
  learnings: Learning[];
  references: Reference[];
  projects: MapProject[];
  neighbours: Neighbour[];
}

export interface ThemeMap {
  /** The fullest themes first; the ones with nothing stay, at the end. */
  nodes: ThemeNode[];
  /** Entries no theme leads to. */
  loose: number;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR');
export const sizeOf = (node: ThemeNode) => node.learnings.length + node.references.length;

function projectsOf(learnings: Learning[]): MapProject[] {
  const projects = new Map<string, MapProject>();
  for (const { projectId: id, projectName: name, status } of learnings.flatMap((l) => l.projects)) {
    const project = projects.get(id) ?? { id, name, applied: 0, planned: 0 };
    project[status === 'APPLIED' ? 'applied' : 'planned'] += 1;
    projects.set(id, project);
  }
  return [...projects.values()].sort(
    (a, b) => b.applied - a.applied || b.planned - a.planned || byName(a, b),
  );
}

function neighboursOf(themeId: string, entries: { themes: ThemeRef[] }[]): Neighbour[] {
  const neighbours = new Map<string, Neighbour>();
  for (const theme of entries.flatMap((entry) => entry.themes)) {
    if (theme.id === themeId) continue;
    const neighbour = neighbours.get(theme.id) ?? { ...theme, shared: 0 };
    neighbour.shared += 1;
    neighbours.set(theme.id, neighbour);
  }
  return [...neighbours.values()].sort((a, b) => b.shared - a.shared || byName(a, b));
}

/** Everything that carries a theme, seen from each theme. Entries keep the order of their lists. */
export function buildThemeMap(
  themes: ThemeRef[],
  learnings: Learning[],
  references: Reference[],
): ThemeMap {
  const nodes = themes.map(({ id, name, color }) => {
    const has = (entry: { themes: ThemeRef[] }) => entry.themes.some((theme) => theme.id === id);
    const own = { learnings: learnings.filter(has), references: references.filter(has) };
    return {
      id,
      name,
      color,
      ...own,
      projects: projectsOf(own.learnings),
      neighbours: neighboursOf(id, [...own.learnings, ...own.references]),
    };
  });
  return {
    nodes: nodes.sort((a, b) => sizeOf(b) - sizeOf(a) || byName(a, b)),
    loose: [...learnings, ...references].filter((entry) => entry.themes.length === 0).length,
  };
}
