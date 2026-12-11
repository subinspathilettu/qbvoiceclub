import { useEffect, useId, useMemo, useState } from 'react';
import { MEMBERS } from '../config/members';
import { DEFAULT_SPEAKER_NAME } from '../config/speechTypes';
import { Icon } from './Icon';

type SpeakerPickerProps = {
  /** Currently selected name; '' means Guest Speaker. */
  selected: string;
  onSelect: (name: string) => void;
  onClose: () => void;
};

export function SpeakerPicker({ selected, onSelect, onClose }: SpeakerPickerProps) {
  const [query, setQuery] = useState('');
  const titleId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? MEMBERS.filter((m) => m.toLowerCase().includes(q)) : MEMBERS;
  }, [query]);

  function choose(name: string) {
    onSelect(name);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-30 flex items-end justify-center bg-on-surface/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[85dvh] rounded-t-xl bg-surface-lowest pt-gutter-lg flex flex-col gap-gutter-md shadow-lg">
        <div className="flex items-center justify-between px-gutter-lg">
          <h2 id={titleId} className="text-headline-md text-on-surface">
            Select Speaker
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close speaker list"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full text-on-surface-variant hover:bg-surface-low"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="px-gutter-lg">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search members"
            aria-label="Search members"
            autoComplete="off"
            className="w-full rounded bg-surface-low border-0 px-gutter-md py-gutter-sm text-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-2 focus:ring-primary"
          />
        </div>

        <ul className="flex-1 overflow-y-auto overscroll-contain px-gutter-sm pb-[max(16px,env(safe-area-inset-bottom))]">
          {!query.trim() && (
            <PickerRow label={DEFAULT_SPEAKER_NAME} hint="Not on the list" selected={selected === ''} onClick={() => choose('')} />
          )}
          {filtered.map((name) => (
            <PickerRow key={name} label={name} selected={selected === name} onClick={() => choose(name)} />
          ))}
          {filtered.length === 0 && (
            <li className="px-gutter-md py-gutter-lg text-center text-body-md text-on-surface-variant">No member matches “{query.trim()}”.</li>
          )}
        </ul>
      </div>
    </div>
  );
}

type PickerRowProps = { label: string; hint?: string; selected: boolean; onClick: () => void };

function PickerRow({ label, hint, selected, onClick }: PickerRowProps) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        className={`w-full flex items-center justify-between gap-gutter-sm rounded px-gutter-md min-h-[48px] text-left transition-colors duration-state-change ${
          selected ? 'bg-primary-container text-on-primary-container' : 'text-on-surface hover:bg-surface-low'
        }`}
      >
        <span className="flex flex-col min-w-0">
          <span className="text-body-md truncate">{label}</span>
          {hint && <span className="text-body-sm text-on-surface-variant">{hint}</span>}
        </span>
        {selected && <Icon name="check" />}
      </button>
    </li>
  );
}
