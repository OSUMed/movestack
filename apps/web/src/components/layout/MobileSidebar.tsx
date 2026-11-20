'use client';

import { Dialog } from '@base-ui/react/dialog';
import { Menu, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { useSidebar } from '@/components/ui/sidebar';

export function MobileMenuButton() {
  const { openMobile, setOpenMobile } = useSidebar();
  return (
    <button
      id="mobile-navigation-trigger"
      type="button"
      aria-label="Open navigation"
      aria-haspopup="dialog"
      aria-expanded={openMobile}
      aria-controls={openMobile ? 'mobile-navigation' : undefined}
      onClick={() => setOpenMobile(true)}
      className="flex size-11 items-center justify-center rounded-xl transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Menu className="size-5" />
    </button>
  );
}

/** The desktop sidebar's exact children, presented as a modal on mobile.
 * Base UI owns focus trapping, Escape, outside presses and scroll locking. */
export function MobileSidebar({ children }: { children: ReactNode }) {
  const { openMobile, setOpenMobile } = useSidebar();
  const reducedMotion = useReducedMotion();
  const actions = useRef<Dialog.Root.Actions>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (previousPath.current !== pathname) actions.current?.close();
    previousPath.current = pathname;
  }, [pathname]);

  return (
    <Dialog.Root
      open={openMobile}
      actionsRef={actions}
      onOpenChange={(open, details) => {
        if (!open) details.preventUnmountOnClose();
        setOpenMobile(open);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop
          data-slot="mobile-navigation-backdrop"
          render={
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: openMobile ? 1 : 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
            />
          }
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px]"
        />
        <Dialog.Popup
          id="mobile-navigation"
          data-sidebar="sidebar"
          data-mobile="true"
          initialFocus={closeButton}
          finalFocus={() =>
            document.getElementById('mobile-navigation-trigger')
          }
          render={
            <motion.div
              initial={{ x: reducedMotion ? 0 : '-100%' }}
              animate={{ x: openMobile ? 0 : '-100%' }}
              transition={{
                duration: reducedMotion ? 0 : 0.24,
                ease: [0.22, 1, 0.36, 1],
              }}
              onAnimationComplete={() => {
                if (!openMobile) actions.current?.unmount();
              }}
            />
          }
          className="fixed inset-y-0 left-0 z-50 flex h-dvh w-[84vw] max-w-[360px] flex-col overflow-hidden rounded-r-2xl border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-2xl outline-none"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-sidebar-border px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
            <Dialog.Title className="text-xs font-semibold tracking-wide text-sidebar-foreground/70">
              Your workspace
            </Dialog.Title>
            <Dialog.Close
              ref={closeButton}
              aria-label="Close navigation"
              className="flex size-11 items-center justify-center rounded-xl hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-sidebar-ring"
            >
              <X className="size-5" />
            </Dialog.Close>
          </div>
          <nav
            aria-label="Main navigation"
            className="mobile-sidebar-content flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)] [&>[data-slot=sidebar-content]]:flex-none [&>[data-slot=sidebar-content]]:overflow-visible [&>[aria-hidden=true]]:mt-auto [&>[aria-hidden=true]]:shrink-0"
            onClick={(event) => {
              if ((event.target as HTMLElement).closest('a[href]'))
                actions.current?.close();
            }}
          >
            {children}
          </nav>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
