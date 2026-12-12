'use client';

import type { Learning, LearningLink, SetLinkInput } from '@segundo-cerebro/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { BackLink, PageHeader } from '@/components/shell/app-shell';
import { DetailSkeleton } from '@/components/shell/detail-skeleton';
import { Button, ConfirmSheet, ErrorState, Input, Select, useToast } from '@/components/ui';
import { CatalogNumber } from '@/components/ui/catalog-number';
import { Stamp } from '@/components/ui/stamp';
import { useMe } from '@/features/auth/api';
import { useProjects } from '@/features/projects/api';
import { ThemeDot } from '@/features/themes/theme-dot';
import { errorMessage, isApiError } from '@/lib/api-client';
import { todayIn } from '@/lib/dates';
import { LINK_STATUS_LABEL, SOURCE_KIND_LABEL } from '@/lib/labels';
import { useFocusLanding } from '@/lib/focus-landing';
import { useAppDispatch } from '@/lib/store/hooks';
import { LEARNING_FORM_PANEL, panelOpened } from '@/lib/store/ui-slice';
import { useDeleteLearning, useLearning, useRemoveLink, useSetLink } from './api';
import { LearningFormPanel } from './learning-form';

export function LearningDetail({ id }: { id: string }) {
  const learning = useLearning(id);
  if (learning.data) return <DetailBody learning={learning.data} />;
  if (learning.isError) {
    const missing = isApiError(learning.error) && learning.error.status === 404;
    return (
      <>
        <PageHeader title="Aprendizado" />
        <ErrorState
          title={missing ? 'Aprendizado não encontrado' : undefined}
          message={missing ? 'Ele pode ter sido apagado.' : errorMessage(learning.error)}
          onRetry={missing ? undefined : () => void learning.refetch()}
        />
      </>
    );
  }
  return <LearningDetailSkeleton />;
}

export function LearningDetailSkeleton() {
  return (
    <DetailSkeleton
      label="Carregando aprendizado"
      back={{ href: '/aprendizados', label: 'Aprendizados' }}
    />
  );
}

function DetailBody({ learning }: { learning: Learning }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const toast = useToast();
  const remove = useDeleteLearning();
  const [confirming, setConfirming] = useState(false);
  /** The project stamped a moment ago: only its stamp plays the settle animation. */
  const [justApplied, setJustApplied] = useState<string | null>(null);

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(learning.id);
      router.replace('/aprendizados');
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível apagar.'));
      setConfirming(false);
    }
  };

  return (
    <>
      <BackLink href="/aprendizados">Aprendizados</BackLink>
      <PageHeader
        title={
          SOURCE_KIND_LABEL[learning.sourceKind] +
          (learning.sourceTitle ? ` · ${learning.sourceTitle}` : '')
        }
        actions={
          <>
            <Button
              icon="edit"
              onClick={() => dispatch(panelOpened({ type: LEARNING_FORM_PANEL, id: learning.id }))}
            >
              Editar
            </Button>
            <Button variant="danger" icon="trash" onClick={() => setConfirming(true)}>
              Apagar
            </Button>
          </>
        }
      />
      <div className="flex max-w-2xl flex-col gap-8">
        <CatalogNumber
          value={learning.number}
          className="-mt-6 text-footnote text-label-secondary"
        />
        <Block title="Ideia">
          <p className="max-w-[34rem] text-pretty text-body whitespace-pre-wrap [overflow-wrap:anywhere]">
            {learning.idea}
          </p>
        </Block>
        <Block title="Como aplicar">
          {learning.howToApply ? (
            <p className="max-w-[34rem] text-pretty text-body whitespace-pre-wrap [overflow-wrap:anywhere]">
              {learning.howToApply}
            </p>
          ) : (
            <p className="text-body text-label-secondary">
              Ainda não escrito. Use Editar para completar.
            </p>
          )}
        </Block>
        {learning.themes.length > 0 ? (
          <Block title="Temas">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {learning.themes.map((theme) => (
                <li key={theme.id} className="inline-flex items-center gap-2 text-body">
                  <ThemeDot color={theme.color} />
                  {theme.name}
                </li>
              ))}
            </ul>
          </Block>
        ) : null}
        <Block title="Projetos">
          <ProjectLinks learning={learning} justApplied={justApplied} onApplied={setJustApplied} />
        </Block>
      </div>
      <ConfirmSheet
        open={confirming}
        title="Apagar este aprendizado?"
        description="Ele e os carimbos dele somem. Não dá para desfazer."
        confirmLabel="Apagar"
        loading={remove.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setConfirming(false)}
      />
      <LearningFormPanel />
    </>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-serif text-title font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const LINK_SELECT_ID = 'ligar-a-projeto';
const linkId = (link: Pick<LearningLink, 'projectId'>) => `projeto-${link.projectId}`;

function ProjectLinks({
  learning,
  justApplied,
  onApplied,
}: {
  learning: Learning;
  justApplied: string | null;
  onApplied: (projectId: string | null) => void;
}) {
  const toast = useToast();
  const projects = useProjects();
  const setLink = useSetLink();
  const removeLink = useRemoveLink();
  const linked = new Set(learning.projects.map((link) => link.projectId));
  const landFocus = useFocusLanding();
  const available = projects.data?.filter((project) => !linked.has(project.id)) ?? [];

  const unlink = async (link: LearningLink) => {
    try {
      await removeLink.mutateAsync({ learningId: learning.id, projectId: link.projectId });
      toast.success(`Desligado de ${link.projectName}`);
      landFocus(LINK_SELECT_ID);
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível desligar.'));
    }
  };

  const linkTo = async (projectId: string) => {
    try {
      await setLink.mutateAsync({
        learningId: learning.id,
        projectId,
        input: { status: 'PLANNED' },
      });
      // Linking the last project takes the select away: go to the new line.
      landFocus(linkId({ projectId }));
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível ligar.'));
    }
  };

  /** Both stamping and undoing swap the buttons just used, so focus lands on the project's name. */
  const setStatus = async (
    link: LearningLink,
    input: SetLinkInput,
    done: string,
    failure: string,
  ): Promise<boolean> => {
    let saved = true;
    try {
      await setLink.mutateAsync({ learningId: learning.id, projectId: link.projectId, input });
      toast.success(done);
    } catch (error) {
      saved = false;
      toast.error(errorMessage(error, failure));
    }
    landFocus(linkId(link));
    return saved;
  };

  const apply = (link: LearningLink, appliedAt?: string) => {
    onApplied(link.projectId);
    return setStatus(
      link,
      appliedAt ? { status: 'APPLIED', appliedAt } : { status: 'APPLIED' },
      appliedAt
        ? `Data do carimbo de ${link.projectName} trocada`
        : `Aplicado em ${link.projectName}`,
      appliedAt ? 'Não foi possível trocar a data.' : 'Não foi possível carimbar.',
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {learning.projects.length === 0 ? (
        <p className="text-body text-label-secondary">Ainda não ligado a nenhum projeto.</p>
      ) : (
        <ul className="border-t border-rule">
          {learning.projects.map((link) => (
            <li
              key={link.projectId}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 border-b border-rule py-3"
            >
              <div className="min-w-0">
                <Link
                  id={linkId(link)}
                  href={`/projetos/${link.projectId}`}
                  className="inline-flex min-h-11 items-center text-body font-medium [overflow-wrap:anywhere] hover:underline"
                >
                  {link.projectName}
                </Link>
                <p className="text-footnote text-label-secondary">
                  {link.status === 'PLANNED'
                    ? LINK_STATUS_LABEL.PLANNED
                    : LINK_STATUS_LABEL.APPLIED}
                </p>
              </div>
              <Button
                variant="ghost"
                aria-label={`Desligar de ${link.projectName}`}
                onClick={() => void unlink(link)}
              >
                Desligar
              </Button>
              <div className="col-span-2">
                {link.status === 'APPLIED' && link.appliedAt ? (
                  <AppliedControls
                    link={link}
                    appliedAt={link.appliedAt}
                    animate={justApplied === link.projectId}
                    onUndo={() => {
                      onApplied(null);
                      void setStatus(
                        link,
                        { status: 'PLANNED' },
                        `Carimbo de ${link.projectName} desfeito`,
                        'Não foi possível desfazer.',
                      );
                    }}
                    onChangeDate={(date) => apply(link, date)}
                  />
                ) : (
                  <Button
                    variant="primary"
                    aria-label={`Apliquei em ${link.projectName}`}
                    loading={setLink.isPending && setLink.variables?.projectId === link.projectId}
                    onClick={() => void apply(link)}
                  >
                    Apliquei
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {available.length > 0 ? (
        <Select
          id={LINK_SELECT_ID}
          label="Ligar a um projeto"
          value=""
          onChange={(event) => {
            const projectId = event.target.value;
            if (projectId) void linkTo(projectId);
          }}
        >
          <option value="">Escolher…</option>
          {available.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </Select>
      ) : null}
    </div>
  );
}

function AppliedControls({
  link,
  appliedAt,
  animate,
  onUndo,
  onChangeDate,
}: {
  link: LearningLink;
  appliedAt: string;
  animate: boolean;
  onUndo: () => void;
  /** Resolves to whether it was saved; the editor stays open when it was not. */
  onChangeDate: (date: string) => Promise<boolean>;
}) {
  const me = useMe();
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(appliedAt);
  const today = todayIn(me.data?.timezone);
  const landFocus = useFocusLanding();
  const inputId = `data-${link.projectId}`;
  const changeId = `trocar-data-${link.projectId}`;

  const close = () => {
    setEditing(false);
    landFocus(changeId);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Stamp date={appliedAt} project={link.projectName} animate={animate} />
      {editing ? (
        <>
          <Input
            id={inputId}
            type="date"
            label="Data do carimbo"
            max={today}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
          <Button
            variant="primary"
            disabled={!date || date > today}
            onClick={() => void onChangeDate(date).then((saved) => saved && close())}
          >
            Salvar data
          </Button>
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
        </>
      ) : (
        <div className="flex">
          <Button
            id={changeId}
            variant="ghost"
            aria-label={`Trocar data do carimbo de ${link.projectName}`}
            onClick={() => {
              setDate(appliedAt);
              setEditing(true);
              landFocus(inputId);
            }}
          >
            Trocar data
          </Button>
          <Button
            variant="ghost"
            aria-label={`Desfazer carimbo de ${link.projectName}`}
            onClick={onUndo}
          >
            Desfazer
          </Button>
        </div>
      )}
    </div>
  );
}
