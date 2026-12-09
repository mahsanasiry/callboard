import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import messages from '../../../messages/en.json';
import { PickList } from './pick-list';

const options = [
  { id: 'a', label: 'Anika Sorensen', hint: 'Director of Photography' },
  { id: 'b', label: 'Mateo Ibarra', hint: 'First Assistant Camera' },
  { id: 'c', label: 'Reza Karimi', hint: 'Production Sound Mixer' },
];

function Harness({
  initial = [] as string[],
  onChange,
}: {
  initial?: string[];
  onChange?: (value: string[]) => void;
}) {
  const [selected, setSelected] = useState(initial);
  return (
    <NextIntlClientProvider locale="en" messages={messages}>
      <PickList
        legend="Crew"
        options={options}
        selected={selected}
        onChange={(value) => {
          setSelected(value);
          onChange?.(value);
        }}
        emptyMessage="Nobody to choose from."
      />
    </NextIntlClientProvider>
  );
}

describe('PickList', () => {
  it('lists every option with its hint and counts the selection', () => {
    render(<Harness initial={['b']} />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    expect(screen.getByText('Production Sound Mixer')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 of 3 selected');
    expect(screen.getByRole('checkbox', { name: /Mateo Ibarra/ })).toBeChecked();
  });

  it('adds and removes a choice', async () => {
    const user = userEvent.setup();
    const seen: string[][] = [];
    render(<Harness onChange={(value) => seen.push(value)} />);

    await user.click(screen.getByRole('checkbox', { name: /Reza Karimi/ }));
    await user.click(screen.getByRole('checkbox', { name: /Reza Karimi/ }));

    expect(seen).toEqual([['c'], []]);
  });

  it('searches names and hints', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'camera');

    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('checkbox')).toHaveLength(1);
    expect(within(list).getByRole('checkbox', { name: /Mateo Ibarra/ })).toBeInTheDocument();
  });

  it('selects and clears only what the search shows, keeping other choices', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['a']} />);

    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'mixer');
    await user.click(screen.getByRole('button', { name: 'Select shown' }));
    expect(screen.getByRole('status')).toHaveTextContent('2 of 3 selected');

    await user.click(screen.getByRole('button', { name: 'Clear shown' }));
    expect(screen.getByRole('status')).toHaveTextContent('1 of 3 selected');
  });

  it('says so when a search finds nothing', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'zzz');
    expect(screen.getByText('Nothing matches that search.')).toBeInTheDocument();
  });
});
