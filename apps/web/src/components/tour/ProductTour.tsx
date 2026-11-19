'use client';

import { driver, type Driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { TOUR_STEPS } from '@/lib/tour';
import { useTourStore } from '@/stores/tourStore';

/** Resolves a step's target lazily, straight from the live DOM - this is
 * what lets Driver.js's own `waitForElement` pick the element up once a
 * route change finishes rendering the next page, without us having to
 * poll for it ourselves. */
function elementGetter(selector: string) {
  return () => document.querySelector(selector) as Element;
}

/**
 * Drives the ~5-step interactive product tour across real routes.
 *
 * Driver.js only knows how to highlight elements on the current page; the
 * move between pages is handled here by overriding the Next/Back clicks to
 * navigate first and then let Driver.js's own element-waiting take over
 * (`waitForElement` + `onElementMissing: 'previousAction'`, which also
 * covers "target unavailable" gracefully instead of leaving a broken
 * overlay). See lib/tour.ts for the step definitions.
 *
 * Mounted once in AppShell so it survives navigation; renders nothing
 * itself (all UI is Driver.js's own overlay/popover).
 */
export function ProductTour() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const reducedMotion = useReducedMotion();
  const active = useTourStore((s) => s.active);
  const stop = useTourStore((s) => s.stop);
  const driverRef = useRef<Driver | null>(null);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!active) {
      driverRef.current?.destroy();
      driverRef.current = null;
      return;
    }

    function goToStep(index: number) {
      const step = TOUR_STEPS[index];
      if (!step) return;
      if (pathnameRef.current !== step.route) router.push(step.route);
    }

    const d = driver({
      animate: !reducedMotion,
      overlayOpacity: 0.55,
      stagePadding: 6,
      smoothScroll: true,
      allowClose: true,
      disableActiveInteraction: true,
      showProgress: true,
      progressText: 'Step {{current}} of {{total}}',
      showButtons: ['next', 'previous', 'close'],
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Finish',
      closeBtnLabel: 'Skip',
      popoverClass: 'movestack-tour-popover',
      // Gives a route change time to finish rendering before giving up -
      // this is also what makes a missing/renamed target fail gracefully
      // (onElementMissing below) instead of throwing or hanging.
      waitForElement: 4000,
      onElementMissing: 'previousAction',
      steps: TOUR_STEPS.map((step) => ({
        element: elementGetter(step.selector),
        popover: { title: step.title, description: step.description },
      })),
      onNextClick: (_el, _step, opts) => {
        if (opts.driver.isLastStep()) {
          opts.driver.destroy();
          return;
        }
        const nextIndex = (opts.driver.getActiveIndex() ?? -1) + 1;
        goToStep(nextIndex);
        opts.driver.moveNext();
      },
      onPrevClick: (_el, _step, opts) => {
        const prevIndex = (opts.driver.getActiveIndex() ?? 0) - 1;
        goToStep(prevIndex);
        opts.driver.movePrevious();
      },
      onCloseClick: (_el, _step, opts) => opts.driver.destroy(),
      onDoneClick: (_el, _step, opts) => opts.driver.destroy(),
      // Fires however the tour ends (finish, skip, escape, overlay click) -
      // the single place that restores normal interaction by syncing our
      // store back to "not active".
      onDestroyed: () => stop(),
    });

    driverRef.current = d;
    goToStep(0);
    d.drive(0);

    return () => {
      d.destroy();
      if (driverRef.current === d) driverRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return null;
}
