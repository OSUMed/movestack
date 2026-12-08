import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { Sidebar, SidebarProvider } from '@/components/ui/sidebar';
import { MobileMenuButton } from './MobileSidebar';
import { ThemeSidebarScene } from './ThemeSidebarScene';
import { THEMES } from '@/themes/registry';

vi.mock('next/navigation', () => ({ usePathname: () => '/today' }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }));
beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
});
afterEach(cleanup);

function mount(theme = THEMES[0]) {
  render(
    <SidebarProvider>
      <MobileMenuButton />
      <Sidebar>
        <a href="/today" onClick={(event) => event.preventDefault()}>
          Today
        </a>
        <ThemeSidebarScene
          motif={theme.motif}
          artworkSrc={theme.sidebarArtwork}
        />
      </Sidebar>
      <button>Background action</button>
    </SidebarProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
}

it.each(THEMES.filter((theme) => theme.sidebarArtwork))(
  'uses the existing $name artwork and modal semantics',
  async (theme) => {
    mount(theme);
    const dialog = await screen.findByRole('dialog', {
      name: 'Your workspace',
    });
    expect(dialog.querySelector('img')).toHaveAttribute(
      'src',
      theme.sidebarArtwork,
    );
    expect(screen.getByRole('link', { name: 'Today' })).toBeVisible();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Close navigation' }),
      ).toHaveFocus(),
    );
  },
);

it.each(THEMES.filter((theme) => !theme.sidebarArtwork))(
  'shows the illustrated $motif scene for $name, which has no artwork',
  async (theme) => {
    mount(theme);
    const dialog = await screen.findByRole('dialog', {
      name: 'Your workspace',
    });
    expect(dialog.querySelector('img')).toBeNull();
    expect(dialog.querySelector('svg')).not.toBeNull();
  },
);

it.each(['close', 'escape', 'link', 'backdrop'])(
  'dismisses via %s and restores focus',
  async (method) => {
    mount();
    await screen.findByRole('dialog');
    if (method === 'close')
      fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
    if (method === 'escape')
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    if (method === 'link') fireEvent.click(screen.getByRole('link'));
    if (method === 'backdrop') {
      const backdrop = document.querySelector(
        '[data-slot="mobile-navigation-backdrop"]',
      )!;
      fireEvent.mouseDown(backdrop);
      fireEvent.mouseUp(backdrop);
      fireEvent.click(backdrop);
    }
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Open navigation' }),
      ).toHaveFocus(),
    );
  },
);
