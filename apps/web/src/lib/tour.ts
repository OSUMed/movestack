/** The ~5-step interactive product tour. Each step highlights one real,
 * already-rendered element (tagged with a `data-tour` attribute) on its
 * own route - see components/tour/ProductTour.tsx for the engine that
 * drives Driver.js across these route changes. */
export interface TourStepDef {
  id: string;
  /** Route to navigate to before highlighting this step's element. */
  route: string;
  /** Matches a `data-tour="..."` attribute already present in the page. */
  selector: string;
  title: string;
  description: string;
}

export const TOUR_STEPS: TourStepDef[] = [
  {
    id: 'today',
    route: '/today',
    selector: '[data-tour="tour-today"]',
    title: 'Today',
    description:
      'This is where your scheduled exercises show up each day. Tap Complete as you go - MoveStack tracks your practice from here.',
  },
  {
    id: 'exercises',
    route: '/exercises',
    selector: '[data-tour="tour-exercises"]',
    title: 'Exercise Library',
    description:
      'Search your library, filter by collection, and browse everything you track - starting with the Starter Library if you imported it.',
  },
  {
    id: 'focus',
    route: '/exercises',
    selector: '[data-tour="tour-focus"]',
    title: 'Focus Basket',
    description:
      'Hover or tap a row to reveal quick actions - the list icon adds an exercise to your Focus Basket, a temporary set you can practice through in one guided session.',
  },
  {
    id: 'edit',
    route: '/exercises/edit',
    selector: '[data-tour="tour-edit"]',
    title: 'Edit Exercises',
    description:
      'Manage practice goals and collections for many exercises at once - set priority, weekly targets, and organize everything in one save.',
  },
  {
    id: 'analytics',
    route: '/analytics',
    selector: '[data-tour="tour-analytics"]',
    title: 'Analytics',
    description:
      'See your adherence and consistency over 7, 14, or 28 days, and spot what needs attention.',
  },
];
