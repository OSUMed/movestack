import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MobileNavigationSettings } from './MobileNavigationSettings';
import { MobileNav } from '@/components/layout/MobileNav';
import { NAV_ITEMS } from '@/components/layout/navigation';
import {
  DEFAULT_MOBILE_NAV,
  useMobileNavStore,
  validMobileNav,
} from '@/stores/mobileNavStore';

vi.mock('next/navigation', () => ({ usePathname: () => '/exercises/edit' }));
beforeEach(() => {
  localStorage.clear();
  useMobileNavStore.setState({ hrefs: [...DEFAULT_MOBILE_NAV] });
});
afterEach(cleanup);

it('defaults to four shortcuts, limits selections to five, and can hide or restore all', () => {
  render(
    <>
      <MobileNavigationSettings />
      <MobileNav items={NAV_ITEMS} />
    </>,
  );
  const nav = screen.getByRole('navigation', { name: 'Quick navigation' });
  expect(
    within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(['Today', 'Exercises', 'Analytics', 'Plan']);
  // An unselected child route must not incorrectly highlight Exercises.
  expect(
    within(nav).getByRole('link', { name: 'Exercises' }),
  ).not.toHaveAttribute('aria-current');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Collections' }));
  expect(within(nav).getAllByRole('link')).toHaveLength(5);
  expect(screen.getByRole('checkbox', { name: 'Community' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Today' }));
  expect(screen.getByRole('checkbox', { name: 'Community' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Hide all' }));
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Restore defaults' }));
  expect(screen.getAllByRole('link')).toHaveLength(4);
});

it('persists an intentionally empty bar and restores it on hydration', async () => {
  useMobileNavStore.getState().setHrefs([]);
  useMobileNavStore.setState({ hrefs: [...DEFAULT_MOBILE_NAV] });
  localStorage.setItem(
    'movestack:mobile-navigation',
    JSON.stringify({ state: { hrefs: [] }, version: 0 }),
  );
  await useMobileNavStore.persist.rehydrate();
  expect(useMobileNavStore.getState().hrefs).toEqual([]);
});

it('sanitizes saved preferences', () => {
  expect(validMobileNav(null)).toEqual(DEFAULT_MOBILE_NAV);
  expect(validMobileNav(['/today', '/today', '/missing'])).toEqual(['/today']);
  expect(validMobileNav(NAV_ITEMS.map((item) => item.href))).toHaveLength(5);
});
