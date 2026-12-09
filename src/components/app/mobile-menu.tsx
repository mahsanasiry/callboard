'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useState, type ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { NavIcon, useIsCurrent, type NavItem } from './nav-items';

interface MobileMenuProps {
  items: readonly NavItem[];
  navLabel: string;
  labels: { open: string; title: string; close: string; language: string };
  organizationName: string | null;
  /** The language switcher, rendered on the server and shown inside the menu. */
  children: ReactNode;
}

/** Everything the top bar shows on a wide screen, in a panel opened from a button in the header. */
export function MobileMenu({
  items,
  navLabel,
  labels,
  organizationName,
  children,
}: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const isCurrent = useIsCurrent();

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label={labels.open}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-ink hover:border-ink-subtle xl:hidden"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 start-0 z-50 flex w-[min(20rem,88vw)] flex-col gap-6 overflow-y-auto border-e border-line bg-surface p-5 shadow-overlay"
        >
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="font-display text-xl font-semibold">
              {labels.title}
            </Dialog.Title>
            <Dialog.Close
              aria-label={labels.close}
              className="inline-flex size-11 items-center justify-center rounded-full hover:bg-raised"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </Dialog.Close>
          </div>

          {organizationName ? (
            <p className="-mt-3 text-sm text-ink-muted">{organizationName}</p>
          ) : null}

          <nav aria-label={navLabel}>
            <ul className="flex flex-col gap-1">
              {items.map((item) => {
                const current = isCurrent(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={current ? 'page' : undefined}
                      onClick={() => {
                        setOpen(false);
                      }}
                      className={`flex min-h-12 items-center gap-3 rounded-md px-3 no-underline ${
                        current ? 'bg-accent-soft font-medium' : 'text-ink hover:bg-raised'
                      }`}
                    >
                      <NavIcon href={item.href} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-auto flex flex-col gap-2 border-t border-line pt-5">
            <p className="field-label">{labels.language}</p>
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
