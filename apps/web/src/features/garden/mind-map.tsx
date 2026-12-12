import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Branch {
  key: string;
  content: ReactNode;
}

interface MindMapProps {
  center: ReactNode;
  /** The side with the long texts: right of the centre, and first on a narrow screen. */
  main: Branch[];
  other: Branch[];
  /** `even`: both sides are alike. `texts`: `main` gets most of the width. */
  balance: 'even' | 'texts';
}

/**
 * A centre with branches on both sides. On a narrow screen the same branches hang from one trunk
 * under the centre. The lines are CSS (`.map-*` in globals.css): they follow any height without
 * measuring anything.
 */
export function MindMap({ center, main, other, balance }: MindMapProps) {
  const both = main.length > 0 && other.length > 0;
  return (
    <div
      className={cn(
        'map',
        both && 'map-both',
        both && (balance === 'texts' ? 'map-texts' : 'map-even'),
      )}
    >
      <div className="map-center">
        <div className="min-w-0 rounded-card bg-surface-raised px-5 py-3 shadow-raised xl:max-w-64 xl:text-center">
          {center}
        </div>
      </div>
      {main.length > 0 ? <Side branches={main} className="map-main" /> : null}
      {other.length > 0 ? <Side branches={other} className="map-other" /> : null}
    </div>
  );
}

function Side({ branches, className }: { branches: Branch[]; className: string }) {
  return (
    <ul className={cn('map-side', className)}>
      {branches.map(({ key, content }) => (
        <li key={key} className="map-branch">
          {content}
        </li>
      ))}
    </ul>
  );
}
