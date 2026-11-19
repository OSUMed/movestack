/** Shared guard for desktop navigation and the exercise selection toolbar. */
export function ignoreShortcut(event: KeyboardEvent) {
  const target = event.target instanceof Element ? event.target : null;
  return (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    !window.matchMedia('(min-width: 768px) and (pointer: fine)').matches ||
    !!target?.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="slider"]',
    ) ||
    !!document.querySelector(
      '[role="dialog"], [role="alertdialog"], dialog[open], [role="menu"], [role="listbox"]',
    )
  );
}
