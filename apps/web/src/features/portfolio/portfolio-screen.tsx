'use client';

import {
  PORTFOLIO_MAX_PROJECTS,
  type Portfolio,
  type PortfolioProject,
} from '@segundo-cerebro/shared';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/shell/app-shell';
import {
  Button,
  ButtonLink,
  ConfirmSheet,
  ErrorState,
  IconButton,
  LoadingRegion,
  Select,
  Skeleton,
  useToast,
} from '@/components/ui';
import { useProjects } from '@/features/projects/api';
import { errorMessage } from '@/lib/api-client';
import { useFocusLanding } from '@/lib/focus-landing';
import { useAppDispatch, useClosePanelOnLeave } from '@/lib/store/hooks';
import {
  panelOpened,
  PORTFOLIO_PROFILE_PANEL,
  PORTFOLIO_PROJECT_PANEL,
} from '@/lib/store/ui-slice';
import {
  usePortfolio,
  useRemovePortfolioProject,
  useReorderPortfolio,
  useSetPortfolioProject,
} from './api';
import { ProfileFormPanel } from './profile-form';
import { PortfolioProjectPanel } from './project-form';

const PROJECTS_HEADING_ID = 'projetos-do-portfolio';

export function PortfolioScreen() {
  const portfolio = usePortfolio();
  useClosePanelOnLeave();
  return (
    <>
      <PageHeader
        title="Portfólio"
        description="A página que você vai mandar para recrutadores. Nada aqui é público até você publicar."
        actions={
          portfolio.data ? (
            <ButtonLink href="/portfolio/previa" variant="primary">
              Ver a página
            </ButtonLink>
          ) : null
        }
      />
      {portfolio.data ? (
        <div className="flex max-w-3xl flex-col gap-10">
          <Profile portfolio={portfolio.data} />
          <Projects projects={portfolio.data.projects} />
          <ProfileFormPanel portfolio={portfolio.data} />
          <PortfolioProjectPanel projects={portfolio.data.projects} />
        </div>
      ) : portfolio.isError ? (
        <ErrorState
          message={errorMessage(portfolio.error)}
          onRetry={() => void portfolio.refetch()}
        />
      ) : (
        <LoadingRegion label="Carregando portfólio">
          <div className="flex max-w-3xl flex-col gap-4">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-28" />
            <Skeleton className="mt-6 h-7 w-32" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        </LoadingRegion>
      )}
    </>
  );
}

function Profile({ portfolio }: { portfolio: Portfolio }) {
  const dispatch = useAppDispatch();
  const { displayName, headline, about, email, linkedinUrl, githubUrl, resumeUrl } = portfolio;
  const contacts = [
    email,
    linkedinUrl && 'LinkedIn',
    githubUrl && 'GitHub',
    resumeUrl && 'Currículo',
  ].filter(Boolean);
  const lines: [string, ReactNode][] = [
    ['Nome', displayName],
    ['Frase', headline],
    ['Sobre', about],
    ['Contatos', contacts.join(', ')],
  ];
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="font-serif text-title font-semibold">Apresentação</h2>
        <Button
          icon="edit"
          aria-label="Editar apresentação"
          onClick={() => dispatch(panelOpened({ type: PORTFOLIO_PROFILE_PANEL }))}
        >
          Editar
        </Button>
      </div>
      <dl className="border-t border-rule">
        {lines.map(([label, value]) => (
          <div
            key={label}
            className="grid gap-x-6 border-b border-rule py-3 sm:grid-cols-[6rem_minmax(0,1fr)]"
          >
            <dt className="text-footnote leading-6 text-label-secondary">{label}</dt>
            <dd className="line-clamp-4 max-w-[34rem] text-body whitespace-pre-line [overflow-wrap:anywhere]">
              {value || <span className="text-label-secondary">Em branco</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function told(project: PortfolioProject): string {
  const parts = [
    project.problem && 'problema',
    project.contribution && 'o que você fez',
    project.result && 'resultado',
    project.technologies.length > 0 && 'tecnologias',
    project.learnings.length > 0 &&
      (project.learnings.length === 1
        ? '1 aprendizado'
        : `${project.learnings.length} aprendizados`),
  ].filter(Boolean);
  return parts.length > 0 ? `Conta: ${parts.join(', ')}` : 'Ainda sem história';
}

function Projects({ projects }: { projects: PortfolioProject[] }) {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const reorder = useReorderPortfolio();
  const remove = useRemovePortfolioProject();
  const landFocus = useFocusLanding();
  const [removing, setRemoving] = useState<PortfolioProject | null>(null);
  const open = (id: string) => dispatch(panelOpened({ type: PORTFOLIO_PROJECT_PANEL, id }));

  const move = async (index: number, step: 1 | -1) => {
    const ids = projects.map((project) => project.projectId);
    const [from, to] = [ids[index], ids[index + step]];
    if (reorder.isPending || from === undefined || to === undefined) return;
    ids[index] = to;
    ids[index + step] = from;
    try {
      await reorder.mutateAsync(ids);
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível mudar a ordem.'));
    }
  };

  const confirmRemoval = async () => {
    if (!removing) return;
    try {
      await remove.mutateAsync(removing.projectId);
      landFocus(PROJECTS_HEADING_ID);
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível tirar.'));
    }
    setRemoving(null);
  };

  return (
    <section>
      <h2
        id={PROJECTS_HEADING_ID}
        tabIndex={-1}
        className="mb-1 w-fit font-serif text-title font-semibold"
      >
        Projetos
      </h2>
      <p className="mb-3 text-footnote text-label-secondary">
        Até {PORTFOLIO_MAX_PROJECTS}, com os mais fortes primeiro.
      </p>
      {projects.length > 0 ? (
        <ol className="border-t border-rule">
          {projects.map((project, index) => {
            const { projectId, name } = project;
            return (
              <li
                key={projectId}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-rule py-3"
              >
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-serif text-headline font-semibold [overflow-wrap:anywhere]">
                    {name}
                  </p>
                  <p className="text-footnote text-label-secondary">{told(project)}</p>
                </div>
                <div className="-ml-3 flex sm:ml-0">
                  {/* aria-disabled, not disabled: reaching the end must not drop keyboard focus. */}
                  <IconButton
                    icon="chevron-up"
                    label={`Subir ${name}`}
                    aria-disabled={index === 0}
                    className="aria-disabled:opacity-40"
                    onClick={() => void move(index, -1)}
                  />
                  <IconButton
                    icon="chevron-down"
                    label={`Descer ${name}`}
                    aria-disabled={index === projects.length - 1}
                    className="aria-disabled:opacity-40"
                    onClick={() => void move(index, 1)}
                  />
                  <IconButton
                    icon="edit"
                    label={`Editar ${name} no portfólio`}
                    onClick={() => open(projectId)}
                  />
                  <IconButton
                    icon="close"
                    label={`Tirar ${name} do portfólio`}
                    onClick={() => setRemoving(project)}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
      <AddProject chosen={projects.map((project) => project.projectId)} onAdded={open} />
      <ConfirmSheet
        open={removing !== null}
        title={`Tirar ${removing?.name ?? ''} do portfólio?`}
        description="O que você escreveu sobre ele para a página some. O projeto e os aprendizados continuam."
        confirmLabel="Tirar"
        loading={remove.isPending}
        onConfirm={() => void confirmRemoval()}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
}

function AddProject({ chosen, onAdded }: { chosen: string[]; onAdded: (id: string) => void }) {
  const toast = useToast();
  const projects = useProjects();
  const add = useSetPortfolioProject();
  const [picked, setPicked] = useState('');
  if (!projects.data) return null;
  if (chosen.length >= PORTFOLIO_MAX_PROJECTS) {
    return (
      <p className="mt-4 text-footnote text-label-secondary">
        A página está cheia. Para pôr outro projeto, tire um.
      </p>
    );
  }
  const available = projects.data.filter((project) => !chosen.includes(project.id));
  if (available.length === 0) {
    return (
      <p className="mt-4 text-body text-label-secondary">
        {projects.data.length === 0 ? 'Você ainda não tem projetos. ' : 'Todos já estão aqui. '}
        <Link href="/projetos" className="text-label underline underline-offset-4">
          Criar em Projetos
        </Link>
      </p>
    );
  }
  const submit = async () => {
    try {
      await add.mutateAsync({
        id: picked,
        input: {
          problem: null,
          contribution: null,
          result: null,
          technologies: [],
          learningIds: [],
        },
      });
      setPicked('');
      onAdded(picked);
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível adicionar.'));
    }
  };
  return (
    <div className="mt-4 flex max-w-md items-end gap-2">
      <Select
        label="Adicionar projeto"
        containerClassName="min-w-0 flex-1"
        value={picked}
        onChange={(event) => setPicked(event.target.value)}
      >
        <option value="">Escolha</option>
        {available.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </Select>
      <Button icon="plus" disabled={!picked} loading={add.isPending} onClick={() => void submit()}>
        Adicionar
      </Button>
    </div>
  );
}
