'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronUp, ChevronDown, ListTodo, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useExercises } from '@/hooks/useExercises';
import { useFocusStore } from '@/stores/focusStore';

/** Compact floating widget showing the Focus Basket outside the Focus
 * Session itself - visible on Today/Exercises whenever at least one
 * exercise has been added. While a session is active it collapses to a
 * one-line "Resume Focus Session" link rather than disappearing entirely -
 * there's otherwise no other way back into /focus once you've navigated
 * away, short of editing the URL. */
export function FloatingFocusBasket() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: exercises } = useExercises();
  const basketIds = useFocusStore((s) => s.basketIds);
  const sessionActive = useFocusStore((s) => s.sessionActive);
  const removeFromBasket = useFocusStore((s) => s.removeFromBasket);
  const moveInBasket = useFocusStore((s) => s.moveInBasket);
  const startSession = useFocusStore((s) => s.startSession);
  const [expanded, setExpanded] = useState(false);

  const hidden = pathname.startsWith('/focus');
  const items = basketIds
    .map((id) => exercises?.find((e) => e.id === id))
    .filter((e) => e != null);

  if (hidden || items.length === 0) return null;

  if (sessionActive) {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
          className="fixed right-3 bottom-20 z-30 md:right-6 md:bottom-6"
        >
          <Button className="shadow-lg" onClick={() => router.push('/focus')}>
            <Play className="size-4" /> Resume Focus Session
          </Button>
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {items.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
          className="fixed right-3 bottom-20 z-30 w-[min(320px,calc(100vw-1.5rem))] md:right-6 md:bottom-6"
        >
          <div className="overflow-hidden rounded-xl border bg-card shadow-lg">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex w-full items-center gap-2 px-4 py-3 text-left"
              aria-expanded={expanded}
            >
              <ListTodo className="size-4 text-primary" />
              <span className="flex-1 text-sm font-medium">
                Focus Basket · {items.length} exercise
                {items.length !== 1 ? 's' : ''}
              </span>
              {expanded ? (
                <ChevronDown className="size-4 text-muted-foreground" />
              ) : (
                <ChevronUp className="size-4 text-muted-foreground" />
              )}
            </button>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: 'easeInOut' }}
                  style={{ overflow: 'hidden' }}
                >
                  <ul className="max-h-56 space-y-1 overflow-y-auto border-t px-2 py-2">
                    {items.map((e, i) => (
                      <li
                        key={e.id}
                        className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm hover:bg-accent/50"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {e.name}
                        </span>
                        <button
                          type="button"
                          aria-label={`Move ${e.name} up`}
                          disabled={i === 0}
                          onClick={() => moveInBasket(e.id, -1)}
                          className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
                        >
                          <ChevronUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${e.name} down`}
                          disabled={i === items.length - 1}
                          onClick={() => moveInBasket(e.id, 1)}
                          className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
                        >
                          <ChevronDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${e.name} from Focus Basket`}
                          onClick={() => removeFromBasket(e.id)}
                          className="rounded p-1 text-muted-foreground hover:bg-accent"
                        >
                          <X className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="border-t p-2">
              <Button
                className="w-full"
                onClick={() => {
                  startSession();
                  router.push('/focus');
                }}
              >
                Start Focus
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
