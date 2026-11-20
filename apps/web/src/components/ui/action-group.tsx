import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Wrapping actions, including buttons inside Motion wrappers. */
export function ActionGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'flex min-w-0 max-w-full flex-wrap items-center gap-2 [&>*]:min-w-0 [&>*]:max-w-full [&_button]:h-auto [&_button]:min-h-11 [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:break-words [&_button]:py-2 sm:[&_button]:min-h-8',
        className,
      )}
      {...props}
    />
  );
}
