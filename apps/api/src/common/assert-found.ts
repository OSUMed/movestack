import { NotFoundException } from '@nestjs/common';

/**
 * Narrows a possibly-null lookup to its value, or throws 404.
 *
 * Every lookup in this app is already scoped to the authenticated user
 * (`WHERE owner_id = ...`, directly or via a parent resource), so "not
 * found" and "found but not yours" are indistinguishable on purpose - this
 * never leaks whether a resource exists for someone else.
 */
export function assertFound<T>(
  value: T | null | undefined,
  message: string,
): T {
  if (value == null) {
    throw new NotFoundException(message);
  }
  return value;
}
