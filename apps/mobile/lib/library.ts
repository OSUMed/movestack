// The web app's library, bulk-edit, quick-add and weekly target rules, reused
// as-is so the two apps can never disagree. Pure modules with no web-only
// dependencies; see apps/web/src/lib.
export * from '../../web/src/lib/exerciseLibrary';
export * from '../../web/src/lib/weeklyTarget';
export * from '../../web/src/lib/bulkEdit';
export {
  freshProgress,
  providerFor,
  runQuickAdd,
  type QuickAddProgress,
} from '../../web/src/lib/quickAdd';
export * from '../../web/src/lib/analyticsTable';
