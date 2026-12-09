'use client';

import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';

export interface PickOption {
  id: string;
  label: string;
  hint?: string;
}

interface PickListProps {
  legend: string;
  options: readonly PickOption[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  emptyMessage: string;
}

/** A searchable group of checkboxes for choosing several items from a known set. */
export function PickList({ legend, options, selected, onChange, emptyMessage }: PickListProps) {
  const t = useTranslations('PickList');
  const [query, setQuery] = useState('');
  const searchId = useId();

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle === '') return options;
    return options.filter((option) =>
      `${option.label} ${option.hint ?? ''}`.toLowerCase().includes(needle),
    );
  }, [options, query]);

  const chosen = new Set(selected);

  function toggle(id: string) {
    onChange(chosen.has(id) ? selected.filter((value) => value !== id) : [...selected, id]);
  }

  function selectVisible() {
    onChange([...new Set([...selected, ...visible.map((option) => option.id)])]);
  }

  function clearVisible() {
    const hidden = new Set(visible.map((option) => option.id));
    onChange(selected.filter((id) => !hidden.has(id)));
  }

  if (options.length === 0) return <p className="notice">{emptyMessage}</p>;

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="font-medium">{legend}</legend>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={searchId} className="sr-only">
          {t('search')}
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          placeholder={t('search')}
          className="control min-w-0 flex-1 sm:max-w-xs"
          autoComplete="off"
        />
        <button type="button" className="button-quiet" onClick={selectVisible}>
          {t('selectVisible')}
        </button>
        <button type="button" className="button-quiet" onClick={clearVisible}>
          {t('clearVisible')}
        </button>
      </div>
      <p className="text-sm text-ink-muted" role="status">
        {t('selected', { count: selected.length, total: options.length })}
      </p>
      {visible.length === 0 ? (
        <p className="notice">{t('noMatches')}</p>
      ) : (
        <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-surface">
          {visible.map((option) => (
            <li key={option.id}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-raised">
                <input
                  type="checkbox"
                  checked={chosen.has(option.id)}
                  onChange={() => {
                    toggle(option.id);
                  }}
                  className="size-5 shrink-0 accent-accent"
                />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{option.label}</span>
                  {option.hint ? (
                    <span className="truncate text-sm text-ink-subtle">{option.hint}</span>
                  ) : null}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
