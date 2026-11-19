'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ignoreShortcut } from '@/lib/keyboard-shortcuts';

const destinations = [
  ['t', 'Today', '/today'],
  ['e', 'Exercises', '/exercises'],
  ['d', 'Edit Exercises', '/exercises/edit'],
  ['c', 'Collections', '/collections'],
  ['w', 'Workouts', '/workouts'],
  ['a', 'Analytics', '/analytics'],
  ['f', 'Focus', '/focus'],
  ['p', 'Plan', '/plan'],
] as const;

export function NavigationShortcuts() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    let pending = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function dismiss() {
      pending = false;
      clearTimeout(timer);
      setOpen(false);
    }
    function keydown(event: KeyboardEvent) {
      if (ignoreShortcut(event)) {
        dismiss();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
        if (pending) {
          event.preventDefault();
          event.stopPropagation();
          dismiss();
        }
        return;
      }
      const key = event.key.toLowerCase();
      if (pending) {
        // Capture phase consumes the second key before selection actions run.
        event.preventDefault();
        event.stopPropagation();
        dismiss();
        const destination = destinations.find(([letter]) => letter === key);
        if (destination) router.push(destination[2]);
      } else if (key === 'g') {
        event.preventDefault();
        pending = true;
        setOpen(true);
        timer = setTimeout(dismiss, 2000);
      }
    }
    window.addEventListener('keydown', keydown, true);
    window.addEventListener('blur', dismiss);
    window.addEventListener('pointerdown', dismiss);
    window.addEventListener('focusin', dismiss);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', keydown, true);
      window.removeEventListener('blur', dismiss);
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('focusin', dismiss);
    };
  }, [router]);

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
          transition={{ duration: reducedMotion ? 0 : 0.12 }}
          className="fixed right-6 bottom-24 z-50 hidden w-64 rounded-xl border bg-popover p-4 text-popover-foreground shadow-lg md:block"
          aria-label="Navigation shortcuts"
        >
          <p className="mb-3 text-sm font-semibold" role="status">
            Go to…
          </p>
          <ul className="space-y-2">
            {destinations.map(([key, label]) => (
              <li
                key={key}
                className="flex items-center justify-between text-sm"
              >
                <span>{label}</span>
                <kbd className="rounded border bg-muted px-1.5 text-xs uppercase text-muted-foreground">
                  {key}
                </kbd>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Esc to dismiss</p>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
