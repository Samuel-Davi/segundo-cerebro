'use client';

import type { Portfolio } from '@segundo-cerebro/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { BackLink, PageHeader } from '@/components/shell/app-shell';
import {
  Banner,
  Button,
  EmptyState,
  ErrorState,
  LoadingRegion,
  SegmentedControl,
  Skeleton,
} from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { usePortfolio } from './api';
import { readiness } from './readiness';
import { loadPageFonts, renderPage } from './render-page';

const SIZES = [
  { value: 'wide', label: 'Computador' },
  { value: 'phone', label: 'Celular' },
] as const;

export function PreviewScreen() {
  const portfolio = usePortfolio();
  return (
    <>
      <BackLink href="/portfolio">Portfólio</BackLink>
      {portfolio.data ? (
        // While it refreshes, the page may still show a learning that is no longer applied.
        <Preview portfolio={portfolio.data} refreshing={portfolio.isFetching} />
      ) : (
        <>
          <PageHeader title="Prévia" />
          {portfolio.isError ? (
            <ErrorState
              message={errorMessage(portfolio.error)}
              onRetry={() => void portfolio.refetch()}
            />
          ) : (
            <PageSkeleton />
          )}
        </>
      )}
    </>
  );
}

const PageSkeleton = () => (
  <LoadingRegion label="Montando a página">
    <Skeleton className="h-[70vh]" />
  </LoadingRegion>
);

function Preview({ portfolio, refreshing }: { portfolio: Portfolio; refreshing: boolean }) {
  const { missing, advice } = readiness(portfolio);
  const [size, setSize] = useState<(typeof SIZES)[number]['value']>('wide');
  const { html, failed } = usePageHtml(portfolio);

  const download = () => {
    if (!html) return;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'index.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <PageHeader
        title="Prévia"
        description="É exatamente o arquivo que você baixa. Ele só fica público quando você o publicar."
        actions={
          <Button
            variant="primary"
            icon="download"
            disabled={missing.length > 0 || !html || refreshing}
            onClick={download}
          >
            Baixar página
          </Button>
        }
      />
      <div className="flex flex-col gap-4">
        {missing.length > 0 ? (
          <Banner tone="warning" title="Ainda não dá para baixar">
            Falta {new Intl.ListFormat('pt-BR').format(missing)}.
          </Banner>
        ) : advice.length > 0 ? (
          <Banner title="Dá para melhorar">{advice.join(' ')}</Banner>
        ) : null}
        {!portfolio.displayName && portfolio.projects.length === 0 ? (
          <EmptyState
            icon="briefcase"
            title="Nada para mostrar ainda"
            description="Escreva a apresentação e escolha um projeto. A página aparece aqui."
          />
        ) : failed ? (
          <ErrorState message="Não foi possível montar a página. Recarregue e tente de novo." />
        ) : html ? (
          <>
            {/* A phone already shows the phone size. */}
            <div className="hidden md:block">
              <SegmentedControl
                label="Tamanho da prévia"
                options={SIZES}
                value={size}
                onChange={setSize}
              />
            </div>
            <iframe
              title="Prévia da página"
              srcDoc={html}
              // No scripts, no access to the app; links may open in a normal tab.
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              className={cn(
                'h-[75vh] min-h-96 w-full rounded-card shadow-card',
                size === 'phone' && 'md:w-[24.375rem]',
              )}
            />
          </>
        ) : (
          <PageSkeleton />
        )}
      </div>
    </>
  );
}

/** Undefined while it is being made. Without the fonts the page still works, so it goes on. */
function usePageHtml(portfolio: Portfolio) {
  const fonts = useQuery({
    queryKey: ['page-fonts'],
    queryFn: loadPageFonts,
    staleTime: Infinity,
    retry: 1,
  });
  const ready = !fonts.isPending;
  const [made, setMade] = useState<{ from: Portfolio; html?: string }>();
  useEffect(() => {
    if (!ready) return;
    let current = true;
    renderPage(portfolio, fonts.data ?? null).then(
      (html) => current && setMade({ from: portfolio, html }),
      () => current && setMade({ from: portfolio }),
    );
    return () => {
      current = false;
    };
  }, [portfolio, ready, fonts.data]);
  // Never hand over a file made from older data.
  const done = made?.from === portfolio ? made : undefined;
  return { html: done?.html, failed: done !== undefined && done.html === undefined };
}
