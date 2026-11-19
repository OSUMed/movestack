import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { NavigationShortcuts } from './NavigationShortcuts';
import { ignoreShortcut } from '@/lib/keyboard-shortcuts';
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
const router = { push };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

beforeEach(() => {
  vi.useFakeTimers();
  push.mockClear();
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it.each([
  ['t', '/today'],
  ['e', '/exercises'],
  ['d', '/exercises/edit'],
  ['c', '/collections'],
  ['w', '/workouts'],
  ['a', '/analytics'],
  ['f', '/focus'],
])('navigates with G %s and consumes the second key', (key, path) => {
  render(<NavigationShortcuts />);
  const action = vi.fn();
  window.addEventListener('keydown', action);
  fireEvent.keyDown(window, { key: 'g' });
  expect(screen.getByText('Go to…')).toBeInTheDocument();
  action.mockClear();
  fireEvent.keyDown(window, { key });
  expect(push).toHaveBeenCalledWith(path);
  expect(action).not.toHaveBeenCalled();
  window.removeEventListener('keydown', action);
});
it('expires and dismisses with Escape without navigation', () => {
  render(<NavigationShortcuts />);
  fireEvent.keyDown(window, { key: 'g' });
  act(() => vi.advanceTimersByTime(2100));
  fireEvent.keyDown(window, { key: 't' });
  expect(push).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'g' });
  fireEvent.keyDown(window, { key: 'Escape' });
  fireEvent.keyDown(window, { key: 't' });
  expect(push).not.toHaveBeenCalled();
});
it('ignores typing, dialogs, composition, and mobile', () => {
  const { rerender } = render(
    <>
      <NavigationShortcuts />
      <input aria-label="Search" />
      <div contentEditable suppressContentEditableWarning>
        <span>Editable</span>
      </div>
    </>,
  );
  for (const target of [
    screen.getByRole('textbox'),
    screen.getByText('Editable'),
  ]) {
    fireEvent.keyDown(target, { key: 'g' });
    fireEvent.keyDown(target, { key: 't' });
  }
  rerender(
    <>
      <NavigationShortcuts />
      <div role="dialog" />
    </>,
  );
  fireEvent.keyDown(window, { key: 'g' });
  fireEvent.keyDown(window, { key: 't' });
  rerender(<NavigationShortcuts />);
  fireEvent.keyDown(window, { key: 'g', isComposing: true });
  fireEvent.keyDown(window, { key: 't' });
  vi.mocked(window.matchMedia).mockReturnValue({
    matches: false,
  } as MediaQueryList);
  fireEvent.keyDown(window, { key: 'g' });
  fireEvent.keyDown(window, { key: 't' });
  expect(push).not.toHaveBeenCalled();
});
it('guard rejects repeats and already consumed events', () => {
  expect(
    ignoreShortcut(new KeyboardEvent('keydown', { key: 't', repeat: true })),
  ).toBe(true);
  const event = new KeyboardEvent('keydown', { cancelable: true });
  event.preventDefault();
  expect(ignoreShortcut(event)).toBe(true);
});
