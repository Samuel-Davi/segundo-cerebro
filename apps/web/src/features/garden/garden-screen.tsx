'use client';

import type { Reference } from '@segundo-cerebro/shared';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shell/app-shell';
import {
  Button,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  LoadingRegion,
  Skeleton,
  useToast,
} from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import {
  gardenFiltersChanged,
  panelOpened,
  REFERENCE_FORM_PANEL,
  selectGardenFilters,
} from '@/lib/store/ui-slice';
import { useDeleteReference, useReferences } from './api';
import { GardenFiltersBar } from './filters';
import { GardenViews } from './garden-views';
import { ReferenceFormPanel } from './reference-form';
import { ReferenceItem, referenceRowId } from './reference-item';
import { searchReferences, titleOf } from './search';
import { useSharedReference } from './shared';

const KEEP_BUTTON_ID = 'guardar-referencia';

export function GardenScreen() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const filters = useAppSelector(selectGardenFilters);
  const references = useReferences();
  const remove = useDeleteReference();
  const [deleting, setDeleting] = useState<Reference | null>(null);
  /** Where the keyboard goes once a deleted line, and the button that deleted it, are gone. */
  const [landing, setLanding] = useState<{ id: string } | null>(null);

  useSharedReference();

  useEffect(() => {
    if (landing)
      (document.getElementById(landing.id) ?? document.getElementById(KEEP_BUTTON_ID))?.focus();
  }, [landing]);

  const all = references.data ?? [];
  const shown = searchReferences(all, filters);
  const filtering = Boolean(filters.text?.trim() || filters.theme || filters.kind);
  const openForm = (id?: string) => dispatch(panelOpened({ type: REFERENCE_FORM_PANEL, id }));

  const confirmDelete = async (reference: Reference) => {
    const index = shown.findIndex((item) => item.id === reference.id);
    const neighbour = shown[index + 1] ?? shown[index - 1];
    try {
      await remove.mutateAsync(reference.id);
      toast.success('Referência apagada');
      setLanding({ id: neighbour ? referenceRowId(neighbour.id) : KEEP_BUTTON_ID });
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível apagar.'));
    }
    setDeleting(null);
  };

  return (
    <>
      <PageHeader
        title="Jardim"
        actions={
          // On a phone it floats above the tab bar, under the thumb. An empty list has its own invite.
          references.data?.length === 0 ? undefined : (
            <Button
              id={KEEP_BUTTON_ID}
              variant="primary"
              icon="plus"
              data-fab
              onClick={() => openForm()}
              className="fixed right-4 bottom-[calc(var(--tabbar-height)+1rem+env(safe-area-inset-bottom))] z-30 shadow-float md:static md:z-auto md:shadow-none"
            >
              Guardar
            </Button>
          )
        }
      />
      <GardenViews current="/jardim" />
      {references.data ? (
        all.length === 0 ? (
          <EmptyState
            icon="sprout"
            title="Nada guardado ainda"
            description="Cole um link ou um print e anote por que ele vale a volta. Os temas são os mesmos dos aprendizados."
            action={
              <Button id={KEEP_BUTTON_ID} variant="primary" icon="plus" onClick={() => openForm()}>
                Guardar o primeiro
              </Button>
            }
          />
        ) : (
          <>
            <GardenFiltersBar />
            <p role="status" className="mt-4 text-footnote text-label-secondary tabular-nums">
              {filtering ? `${shown.length} de ` : ''}
              {all.length} {all.length === 1 ? 'referência' : 'referências'}
            </p>
            {shown.length > 0 ? (
              <ul>
                {shown.map((reference) => (
                  <ReferenceItem
                    key={reference.id}
                    reference={reference}
                    onEdit={() => openForm(reference.id)}
                    onDelete={() => setDeleting(reference)}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState
                icon="sprout"
                compact
                title="Nada com essa busca"
                description="Nenhuma referência combina com a escolha."
                action={
                  <Button onClick={() => dispatch(gardenFiltersChanged({}))}>Limpar busca</Button>
                }
              />
            )}
          </>
        )
      ) : references.isError ? (
        <ErrorState
          message={errorMessage(references.error)}
          onRetry={() => void references.refetch()}
        />
      ) : (
        <LoadingRegion label="Carregando referências">
          <Skeleton className="mb-3 h-20" />
          <Skeleton className="mb-3 h-20" />
          <Skeleton className="h-20" />
        </LoadingRegion>
      )}
      <ConfirmSheet
        open={deleting !== null}
        title="Apagar esta referência?"
        description={`“${deleting ? titleOf(deleting) : ''}” sai do jardim. Não dá para desfazer.`}
        confirmLabel="Apagar"
        loading={remove.isPending}
        onConfirm={() => {
          if (deleting) void confirmDelete(deleting);
        }}
        onCancel={() => setDeleting(null)}
      />
      <ReferenceFormPanel references={all} />
    </>
  );
}
