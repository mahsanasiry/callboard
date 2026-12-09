import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en.json';

vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/productions',
  Link: ({
    children,
    href,
    onClick,
    ...rest
  }: {
    children: ReactNode;
    href: string;
    onClick?: () => void;
    'aria-current'?: 'page';
    className?: string;
  }) => (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        onClick?.();
      }}
      {...rest}
    >
      {children}
    </a>
  ),
}));

const { MobileMenu } = await import('./mobile-menu');
const { AppNav } = await import('./app-nav');

const items = [
  { href: '/dashboard' as const, label: 'Dashboard' },
  { href: '/productions' as const, label: 'Productions' },
  { href: '/locations' as const, label: 'Locations' },
  { href: '/crew' as const, label: 'Crew' },
  { href: '/equipment' as const, label: 'Equipment' },
  { href: '/members' as const, label: 'Members' },
  { href: '/settings' as const, label: 'Settings' },
];

function renderMenu() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <MobileMenu
        items={items}
        navLabel="Primary"
        labels={{ open: 'Open menu', title: 'Menu', close: 'Close menu', language: 'Language' }}
        organizationName="Harbour Light Films"
      >
        <select aria-label="Language switcher" />
      </MobileMenu>
    </NextIntlClientProvider>,
  );
}

describe('MobileMenu', () => {
  it('starts closed with only a button to open it', () => {
    renderMenu();
    expect(screen.getByRole('button', { name: 'Open menu' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists every section, marks the current one and offers the language control', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));

    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    const navigation = within(dialog).getByRole('navigation', { name: 'Primary' });
    expect(within(navigation).getAllByRole('link')).toHaveLength(7);
    expect(within(navigation).getByRole('link', { name: 'Productions' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(navigation).getByRole('link', { name: 'Crew' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(within(dialog).getByText('Harbour Light Films')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Language switcher')).toBeInTheDocument();
  });

  it('closes after a section is chosen', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(await screen.findByRole('link', { name: 'Locations' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes with the close button and with Escape', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(await screen.findByRole('button', { name: 'Close menu' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('AppNav', () => {
  it('shows each section once and marks the current page', () => {
    render(<AppNav label="Primary" items={items} />);
    const navigation = screen.getByRole('navigation', { name: 'Primary', hidden: true });
    expect(within(navigation).getAllByRole('link', { hidden: true })).toHaveLength(7);
    expect(
      within(navigation).getByRole('link', { name: 'Productions', hidden: true }),
    ).toHaveAttribute('aria-current', 'page');
  });
});
