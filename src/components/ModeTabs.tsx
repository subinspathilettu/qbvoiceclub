import { useRef, type KeyboardEvent } from 'react';
import { SPEECH_TYPE_ORDER, SPEECH_TYPES, type SpeechTypeId } from '../config/speechTypes';

type ModeTabsProps = { value: SpeechTypeId; onChange: (id: SpeechTypeId) => void; disabled: boolean };

export function ModeTabs({ value, onChange, disabled }: ModeTabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent, index: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + SPEECH_TYPE_ORDER.length) % SPEECH_TYPE_ORDER.length;
    refs.current[next]?.focus();
    onChange(SPEECH_TYPE_ORDER[next]);
  }

  return (
    <section aria-label="Speech mode">
      <div role="tablist" aria-label="Speech mode" className="grid grid-cols-2 p-gutter-xs rounded-full bg-surface-container">
        {SPEECH_TYPE_ORDER.map((id, i) => {
          const selected = id === value;
          return (
            <button
              key={id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="tab"
              type="button"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              disabled={disabled && !selected}
              onClick={() => onChange(id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`rounded-full py-gutter-sm px-gutter-md min-h-[44px] text-label-lg transition-colors duration-state-change ease-state-change disabled:opacity-50 disabled:cursor-not-allowed ${
                selected ? 'bg-surface-lowest text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {SPEECH_TYPES[id].label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
