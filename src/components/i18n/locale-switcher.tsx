'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { LOCALES, locales, isLocale } from '@/i18n/locales';
import { usePathname, useRouter } from '@/i18n/navigation';

interface LocaleSwitcherProps {
  /**
   * `select` is always the full select. `responsive` is a select from the small
   * breakpoint up and a compact icon button below it, where the select is too wide.
   */
  variant?: 'select' | 'responsive';
  className?: string;
}

function useLocaleChange() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function change(next: string) {
    if (!isLocale(next) || next === locale) return;
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  }

  return { locale, change, isPending };
}

function LocaleSelect({ className }: { className?: string }) {
  const t = useTranslations('Common');
  const { locale, change, isPending } = useLocaleChange();

  return (
    <label className={`inline-flex items-center text-sm ${className ?? ''}`}>
      <span className="sr-only">{t('language')}</span>
      <select
        value={locale}
        disabled={isPending}
        onChange={(event) => {
          change(event.target.value);
        }}
        className="control w-full"
      >
        {locales.map((code) => (
          <option key={code} value={code} lang={code} dir={LOCALES[code].direction}>
            {LOCALES[code].nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}

function LocaleMenu({ className }: { className?: string }) {
  const t = useTranslations('Common');
  const { locale, change } = useLocaleChange();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={t('language')}
        className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-ink hover:border-ink-subtle ${className ?? ''}`}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.4 3.8 5.4 3.8 9S14.5 18.6 12 21c-2.5-2.4-3.8-5.4-3.8-9S9.5 5.4 12 3Z" />
        </svg>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-40 min-w-44 rounded-lg border border-line bg-surface p-1.5 shadow-overlay"
        >
          <DropdownMenu.RadioGroup value={locale} onValueChange={change}>
            {locales.map((code) => (
              <DropdownMenu.RadioItem
                key={code}
                value={code}
                lang={code}
                dir={LOCALES[code].direction}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 outline-none data-[highlighted]:bg-sunken"
              >
                <span className="flex-1">{LOCALES[code].nativeName}</span>
                <DropdownMenu.ItemIndicator>
                  <svg
                    viewBox="0 0 24 24"
                    className="size-4 text-accent"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m5 12 5 5L20 7" />
                  </svg>
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function LocaleSwitcher({ variant = 'responsive', className }: LocaleSwitcherProps) {
  if (variant === 'select') return <LocaleSelect {...(className ? { className } : {})} />;

  return (
    <>
      <LocaleSelect className={`hidden sm:inline-flex ${className ?? ''}`} />
      <LocaleMenu className="sm:hidden" />
    </>
  );
}
