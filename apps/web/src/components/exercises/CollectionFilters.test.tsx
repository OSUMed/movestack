import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { CollectionFilters } from './CollectionFilters';
afterEach(cleanup);
const collections = Array.from({ length: 7 }, (_, i) => ({
  id: String(i),
  name: `Collection ${i + 1}`,
}));
function Filters() {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <CollectionFilters
      collections={collections}
      selected={selected}
      onSelect={setSelected}
    />
  );
}
it('shows four collections, expands the rest, and keeps a selected extra filter visible when folded', () => {
  render(<Filters />);
  expect(screen.getAllByRole('button', { name: /Collection/ })).toHaveLength(4);
  fireEvent.click(screen.getByRole('button', { name: 'See more' }));
  expect(screen.getAllByRole('button', { name: /Collection/ })).toHaveLength(7);
  fireEvent.click(screen.getByRole('button', { name: 'Collection 7' }));
  fireEvent.click(screen.getByRole('button', { name: 'See less' }));
  expect(screen.getAllByRole('button', { name: /Collection/ })).toHaveLength(4);
  expect(screen.getByRole('button', { name: 'Collection 7' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  fireEvent.click(screen.getByRole('button', { name: 'All' }));
  expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
it('does not show expansion when there are only four collections', () => {
  render(
    <CollectionFilters
      collections={collections.slice(0, 4)}
      selected={null}
      onSelect={vi.fn()}
    />,
  );
  expect(
    screen.queryByRole('button', { name: 'See more' }),
  ).not.toBeInTheDocument();
});
