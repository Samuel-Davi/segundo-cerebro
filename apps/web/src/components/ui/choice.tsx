import type { ReactNode } from 'react';
import { Button } from './button';
import { Input } from './field';
import { Icon } from './icon';

interface ChoiceChipProps {
  label: string;
  checked: boolean;
  onChange: () => void;
  dot?: ReactNode;
}

/** One option of a set where several may be on: a checkbox the size of a fingertip. */
export function ChoiceChip({ label, checked, onChange, dot }: ChoiceChipProps) {
  return (
    <label className="relative inline-flex h-11 cursor-pointer items-center gap-2 rounded-control border border-rule-strong px-3 text-footnote has-[:checked]:border-ink has-[:checked]:bg-fill has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]">
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      {dot}
      <span className="[overflow-wrap:anywhere]">{label}</span>
      {checked ? <Icon name="check" size={14} aria-hidden="true" /> : null}
    </label>
  );
}

interface InlineCreateProps {
  label: string;
  action: string;
  value: string;
  onChange: (value: string) => void;
  onCreate: () => void;
  busy: boolean;
  maxLength: number;
  /** For screens that move focus to the field. */
  inputId?: string;
}

/** Creates something a form needs without leaving it; Enter creates, it does not submit the form. */
export function InlineCreate({
  label,
  action,
  value,
  onChange,
  onCreate,
  busy,
  maxLength,
  inputId,
}: InlineCreateProps) {
  return (
    <div className="flex items-end gap-2">
      <Input
        id={inputId}
        label={label}
        containerClassName="min-w-0 flex-1"
        maxLength={maxLength}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onCreate();
          }
        }}
      />
      <Button onClick={onCreate} loading={busy} disabled={!value.trim()}>
        {action}
      </Button>
    </div>
  );
}
