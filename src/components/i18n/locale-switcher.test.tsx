import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en.json';

const replace = vi.fn();

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/productions',
}));

const { LocaleSwitcher } = await import('./locale-switcher');

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

beforeEach(() => {
  replace.mockReset();
});

function renderSwitcher(variant?: 'select' | 'responsive') {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <LocaleSwitcher {...(variant ? { variant } : {})} />
    </NextIntlClientProvider>,
  );
}

describe('LocaleSwitcher', () => {
  it('offers every language by its own name', () => {
    renderSwitcher('select');
    const select = screen.getByRole('combobox', { name: 'Language' });
    expect(select).toHaveValue('en');
    expect(screen.getByRole('option', { name: 'فارسی' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'English' })).toBeInTheDocument();
  });

  it('changes the language of the page you are on', async () => {
    const user = userEvent.setup();
    renderSwitcher('select');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'fa');

    expect(replace).toHaveBeenCalledWith('/productions', { locale: 'fa' });
  });

  it('does nothing when the current language is chosen again', async () => {
    const user = userEvent.setup();
    renderSwitcher('select');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'en');
    expect(replace).not.toHaveBeenCalled();
  });

  it('is a compact icon button as well as a select when responsive, so narrow screens do not overflow', async () => {
    const user = userEvent.setup();
    renderSwitcher();

    expect(screen.getByRole('combobox', { name: 'Language' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Language' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'فارسی' }));

    expect(replace).toHaveBeenCalledWith('/productions', { locale: 'fa' });
  });
});
