'use client';

import {
  suggestReferenceSchema,
  type ReferenceSuggestion,
  type SuggestReferenceInput,
} from '@segundo-cerebro/shared';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { suggestReference, useSuggestionStatus } from './api';

interface SuggestionProps {
  isPrint: boolean;
  /** What there is to read now; blank fields are left out. */
  read: () => SuggestReferenceInput;
  /** Puts the suggestion in the form and says what changed. */
  onSuggestion: (suggestion: ReferenceSuggestion) => string;
}

/** Asks the AI for type and themes. Not shown without AI: the form is complete without it. */
export function Suggestion({ isPrint, read, onSuggestion }: SuggestionProps) {
  const status = useSuggestionStatus();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);
  if (!status.data?.available) return null;

  const ask = async () => {
    const input = suggestReferenceSchema.safeParse(read());
    if (!input.success) {
      return setMessage(
        isPrint ? 'Escreva antes o título ou o porquê.' : 'Cole antes um link válido.',
      );
    }
    const controller = new AbortController();
    running.current = controller;
    setBusy(true);
    setMessage('');
    let next: string;
    try {
      const suggestion = await suggestReference(input.data, controller.signal);
      if (controller.signal.aborted) return; // the form is gone
      next = onSuggestion(suggestion);
    } catch (error) {
      if (controller.signal.aborted) return;
      next = errorMessage(error, 'A IA não respondeu. Escolha você.');
    }
    setBusy(false);
    setMessage(next);
  };

  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button onClick={() => void ask()} loading={busy}>
        {isPrint ? 'Sugerir temas' : 'Sugerir tipo e temas'}
      </Button>
      <p role="status" className="text-footnote text-label-secondary">
        {message ||
          (isPrint
            ? 'Envia o que você escreveu para a IA. A imagem não vai.'
            : 'Envia o link, o título e o porquê para a IA.')}
      </p>
    </div>
  );
}
