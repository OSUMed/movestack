import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { PlanCalendar } from './PlanCalendar';
afterEach(cleanup);
it('shows one full-width day on mobile with selectable nearby dates and daily navigation', () => {
  const select = vi.fn(),
    next = vi.fn();
  render(
    <DndContext>
      <PlanCalendar
        days={['2026-11-18', '2026-11-19', '2026-11-20']}
        windowSize={3}
        agendaDate="2026-11-19"
        onDateSelect={select}
        onWindowSizeChange={vi.fn()}
        items={[]}
        selected={null}
        onPrev={vi.fn()}
        onNext={next}
        onToday={vi.fn()}
        onSelect={vi.fn()}
        onMove={vi.fn()}
        onRemove={vi.fn()}
      />
    </DndContext>,
  );
  expect(screen.getAllByText('Nothing planned')).toHaveLength(1);
  expect(
    screen.getByRole('button', { pressed: true, name: /November 19/ }),
  ).toHaveAccessibleName(/November 19/);
  fireEvent.click(screen.getByRole('button', { name: /November 20/ }));
  expect(select).toHaveBeenCalledWith('2026-11-20');
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }));
  expect(next).toHaveBeenCalledOnce();
  expect(
    screen.queryByRole('button', { name: '2 weeks' }),
  ).not.toBeInTheDocument();
});

it('offers two full-width day columns and a toggle back to one day', () => {
  const change = vi.fn();
  render(
    <DndContext>
      <PlanCalendar
        days={['2026-11-18', '2026-11-19', '2026-11-20']}
        windowSize={3}
        agendaDate="2026-11-19"
        mobileDayCount={2}
        onMobileDayCountChange={change}
        onWindowSizeChange={vi.fn()}
        items={[]}
        selected={null}
        onPrev={vi.fn()}
        onNext={vi.fn()}
        onToday={vi.fn()}
        onSelect={vi.fn()}
        onMove={vi.fn()}
        onRemove={vi.fn()}
      />
    </DndContext>,
  );
  expect(screen.getAllByText('Nothing planned')).toHaveLength(2);
  expect(screen.getByRole('button', { name: '2 days' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(
    screen.getByRole('button', { name: 'Next 2 days' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '1 day' }));
  expect(change).toHaveBeenCalledWith(1);
});
