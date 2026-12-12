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

/** The small one is drawn, not scaled: one frame and no rule, so its words keep the 12 px floor. */
const SIZES = {
  sm: { width: 100, height: 42, label: 18, date: 33 },
  md: { width: 120, height: 52, label: 21.5, date: 42 },
} as const;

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
 * frame, APLICADO and the date. The frame's ink is slightly uneven, like a real stamp; the words
 * print whole, so they keep their contrast. It sits a few degrees off square.
 */
export function Stamp({ date, project, size = 'md', animate = false, className }: StampProps) {
  // useId may carry characters that are awkward inside url(#…); keep it to [a-z0-9_-].
  const inkId = `stamp-ink-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const reduceMotion = usePrefersReducedMotion();
  const { width, height, label, date: dateLine } = SIZES[size];
  const center = width / 2;

  return (
    <svg
      role="img"
      aria-label={describeStamp(date, project)}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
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
      <g filter={`url(#${inkId})`} fill="none" stroke="currentColor">
        <rect x="2" y="2" width={width - 4} height={height - 4} rx="6" strokeWidth="2.5" />
        {size === 'md' ? (
          <>
            <rect x="6.5" y="6.5" width="107" height="39" rx="3" strokeWidth="1" />
            <line x1="18" y1="27" x2="102" y2="27" strokeWidth="1" />
          </>
        ) : null}
      </g>
      <g fill="currentColor" textAnchor="middle">
        <text x={center} y={label} className="stamp-label">
          APLICADO
        </text>
        <text x={center} y={dateLine} className="stamp-date">
          {formatStampDate(date)}
        </text>
      </g>
    </svg>
  );
}
