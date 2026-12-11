'use client';

import { useId } from 'react';
import { cn } from '@/lib/cn';
import { usePrefersReducedMotion } from '@/lib/reduced-motion';

const MONTHS_SHORT = [
  'JAN',
  'FEV',
  'MAR',
  'ABR',
  'MAI',
  'JUN',
  'JUL',
  'AGO',
  'SET',
  'OUT',
  'NOV',
  'DEZ',
];
const MONTHS_LONG = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/**
 * Reads a calendar date (`YYYY-MM-DD`, as the API sends `appliedAt`) without going through
 * `Date`, so no time zone can move the stamp to the day before.
 */
function parseCalendarDate(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) throw new Error(`Stamp: expected YYYY-MM-DD, got "${date}"`);
  const [, year, month, day] = match as unknown as [string, string, string, string];
  return { year: Number(year), month: Number(month) - 1, day: Number(day) };
}

export function formatStampDate(date: string): string {
  const { year, month, day } = parseCalendarDate(date);
  return `${String(day).padStart(2, '0')} ${MONTHS_SHORT[month]} ${String(year % 100).padStart(2, '0')}`;
}

export function describeStamp(date: string, project?: string): string {
  const { year, month, day } = parseCalendarDate(date);
  const when = `Aplicado em ${day} de ${MONTHS_LONG[month]} de ${year}`;
  return project ? `${when} no ${project}` : when;
}

const SIZES = { sm: { width: 96, height: 42 }, md: { width: 120, height: 52 } } as const;

export interface StampProps {
  /** The day it was applied, `YYYY-MM-DD` in the user's time zone. */
  date: string;
  /** The project that received it; read to assistive tech. */
  project?: string;
  size?: keyof typeof SIZES;
  /** Settle onto the page (only right after "apliquei"; never on a list render). */
  animate?: boolean;
  className?: string;
}

/**
 * The dated terracotta stamp a project gives a learning when it is applied: a rubber-stamp
 * frame, APLICADO and the date. The ink is slightly uneven, like a real stamp, and it sits
 * a few degrees off square.
 */
export function Stamp({ date, project, size = 'md', animate = false, className }: StampProps) {
  // useId may carry characters that are awkward inside url(#…); keep it to [a-z0-9_-].
  const inkId = `stamp-ink-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const reduceMotion = usePrefersReducedMotion();
  const { width, height } = SIZES[size];

  return (
    <svg
      role="img"
      aria-label={describeStamp(date, project)}
      width={width}
      height={height}
      viewBox="0 0 120 52"
      className={cn('stamp shrink-0', animate && !reduceMotion && 'stamp-settle', className)}
    >
      <defs>
        <filter id={inkId} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.5 0 0 0 1.72"
            result="ink"
          />
          <feComposite in="SourceGraphic" in2="ink" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${inkId})`} fill="currentColor" stroke="currentColor">
        <rect x="2" y="2" width="116" height="48" rx="6" fill="none" strokeWidth="2.5" />
        <rect x="6.5" y="6.5" width="107" height="39" rx="3" fill="none" strokeWidth="1" />
        <text x="60" y="22" textAnchor="middle" stroke="none" className="stamp-label">
          APLICADO
        </text>
        <line x1="22" y1="27.5" x2="98" y2="27.5" strokeWidth="1" />
        <text x="60" y="41.5" textAnchor="middle" stroke="none" className="stamp-date">
          {formatStampDate(date)}
        </text>
      </g>
    </svg>
  );
}
