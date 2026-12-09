import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en.json';

const push = vi.fn();
const createProductionAction = vi.fn();
const checkProductionNameAction = vi.fn();

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push }),
  Link: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('../actions', () => ({
  createProductionAction: (...args: unknown[]) => createProductionAction(...args) as unknown,
  checkProductionNameAction: (...args: unknown[]) => checkProductionNameAction(...args) as unknown,
}));

const { ProductionWizard, DRAFT_STORAGE_KEY } = await import('./production-wizard');

const crewId = '11111111-1111-4111-8111-111111111111';
const locationId = '22222222-2222-4222-8222-222222222222';
const equipmentId = '33333333-3333-4333-8333-333333333333';

function renderWizard() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <ProductionWizard
        locations={[{ id: locationId, label: 'Old Dock', hint: '12 Quay Road' }]}
        crew={[{ id: crewId, label: 'Anika Sorensen', hint: 'Director of Photography' }]}
        equipment={[{ id: equipmentId, label: 'Cine Camera A Body', hint: 'camera' }]}
      />
    </NextIntlClientProvider>,
  );
}

async function fillBasics(user: ReturnType<typeof userEvent.setup>, name = 'Harbour Lights') {
  await user.type(screen.getByLabelText('Name'), name);
  await user.click(screen.getByRole('button', { name: 'Next' }));
}

beforeEach(() => {
  localStorage.clear();
  push.mockReset();
  createProductionAction.mockReset();
  checkProductionNameAction.mockReset().mockResolvedValue(true);
});

describe('ProductionWizard', () => {
  it('starts on the first of six steps and says so', () => {
    renderWizard();
    expect(screen.getByRole('heading', { name: 'Basics' })).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 6')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Basics/, current: 'step' })).toBeInTheDocument();
  });

  it('will not move on from a step that has an error, and puts focus on the problem', async () => {
    const user = userEvent.setup();
    renderWizard();

    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('This field is required.')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveFocus();
    expect(screen.getByText('Step 1 of 6')).toBeInTheDocument();
  });

  it('checks the dates against each other on the dates step', async () => {
    const user = userEvent.setup();
    renderWizard();
    await fillBasics(user);

    await user.type(screen.getByLabelText('First shoot day'), '2027-03-10');
    await user.type(screen.getByLabelText('Last shoot day'), '2027-03-01');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      await screen.findByText("The end date can't be before the start date."),
    ).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 6')).toBeInTheDocument();
  });

  it('keeps what was typed when going back', async () => {
    const user = userEvent.setup();
    renderWizard();
    await fillBasics(user);
    expect(screen.getByRole('heading', { name: 'Dates' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByLabelText('Name')).toHaveValue('Harbour Lights');
  });

  it('warns while typing that a name is already used', async () => {
    const user = userEvent.setup();
    checkProductionNameAction.mockResolvedValue(false);
    renderWizard();

    await user.type(screen.getByLabelText('Name'), 'Harbour Lights');
    await user.tab();

    expect(await screen.findByText('Another item already uses this name.')).toBeInTheDocument();
  });

  it('saves a draft as the person works and restores it after a refresh', async () => {
    const user = userEvent.setup();
    const first = renderWizard();
    await fillBasics(user, 'Salt Flats');

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(DRAFT_STORAGE_KEY) ?? '{}')).toMatchObject({
        step: 'dates',
        values: { name: 'Salt Flats' },
      });
    });
    first.unmount();

    renderWizard();
    expect(
      await screen.findByText('We restored the draft you were working on.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dates' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Salt Flats');
  });

  it('can throw the draft away', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ step: 'crew', values: { name: 'Old idea', status: 'planning' } }),
    );
    renderWizard();

    await user.click(await screen.findByRole('button', { name: 'Start over' }));

    expect(screen.getByRole('heading', { name: 'Basics' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('ignores a damaged draft', () => {
    localStorage.setItem(DRAFT_STORAGE_KEY, '{not json');
    renderWizard();
    expect(screen.getByRole('heading', { name: 'Basics' })).toBeInTheDocument();
    expect(
      screen.queryByText('We restored the draft you were working on.'),
    ).not.toBeInTheDocument();
  });

  it('creates the production with everything chosen, clears the draft and returns to the list', async () => {
    const user = userEvent.setup();
    createProductionAction.mockResolvedValue({ status: 'created', id: 'new-id' });
    renderWizard();
    await fillBasics(user);

    await user.type(screen.getByLabelText('First shoot day'), '2027-03-01');
    await user.type(screen.getByLabelText('Last shoot day'), '2027-03-10');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await user.click(await screen.findByRole('checkbox', { name: /Old Dock/ }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('checkbox', { name: /Anika Sorensen/ }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('checkbox', { name: /Cine Camera A Body/ }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByRole('heading', { name: 'Review' })).toBeInTheDocument();
    expect(screen.getByText('Anika Sorensen')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create production' }));

    await waitFor(() => {
      expect(createProductionAction).toHaveBeenCalledWith({
        name: 'Harbour Lights',
        description: '',
        status: 'planning',
        startsOn: '2027-03-01',
        endsOn: '2027-03-10',
        locationIds: [locationId],
        crewIds: [crewId],
        equipmentIds: [equipmentId],
      });
    });
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith('/productions?created=Harbour%20Lights');
    });
    expect(localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('takes the person back to the step with the problem when the server refuses', async () => {
    const user = userEvent.setup();
    createProductionAction.mockResolvedValue({
      status: 'error',
      fieldErrors: { name: 'name.taken' },
    });
    renderWizard();
    await fillBasics(user);
    for (let step = 0; step < 4; step += 1) {
      await user.click(await screen.findByRole('button', { name: 'Next' }));
    }
    await user.click(await screen.findByRole('button', { name: 'Create production' }));

    expect(await screen.findByRole('heading', { name: 'Basics' })).toBeInTheDocument();
    expect(await screen.findByText('Another item already uses this name.')).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(DRAFT_STORAGE_KEY) ?? '{}')).toMatchObject({
        values: { name: 'Harbour Lights' },
      });
    });
  });
});
