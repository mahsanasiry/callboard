'use client';

import { Link } from '@/i18n/navigation';
import { useIsCurrent, type NavItem } from './nav-items';

interface AppNavProps {
  label: string;
  items: readonly NavItem[];
}

/** The main navigation for wide screens; narrower ones use the menu button instead. */
export function AppNav({ label, items }: AppNavProps) {
  const isCurrent = useIsCurrent();

  return (
    <nav aria-label={label} className="hidden xl:block">
      <ul className="flex items-center gap-1">
        {items.map((item) => {
          const current = isCurrent(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? 'page' : undefined}
                className={`inline-flex min-h-10 items-center rounded-md px-3.5 text-sm whitespace-nowrap no-underline ${
                  current
                    ? 'bg-accent-soft font-medium'
                    : 'text-ink-muted hover:bg-raised hover:text-ink'
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
