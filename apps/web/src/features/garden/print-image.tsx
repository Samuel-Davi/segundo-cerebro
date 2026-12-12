'use client';

import { useState } from 'react';
import { refreshSession } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { printUrl } from './api';

/**
 * A stored print. The browser asks for images by itself, without the API client: when the
 * session expired in the meantime, it is renewed and the image asked for once more.
 */
export function PrintImage({ id, className }: { id: string; className?: string }) {
  const [renewed, setRenewed] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- private file, behind the session cookie
    <img
      src={renewed ? `${printUrl(id)}?renewed` : printUrl(id)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => {
        if (!renewed) void refreshSession().then((ok) => ok && setRenewed(true));
      }}
      className={cn('rounded-control border border-rule bg-fill', className)}
    />
  );
}
