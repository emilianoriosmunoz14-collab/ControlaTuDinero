
import { z } from 'zod';

// Limite de INT UNSIGNED en MySQL.
const MAX_ID = 4_294_967_295;

export const positiveIdSchema = z
  .union([
    z.number(),
    z.string().regex(/^\d+$/),
  ])
  .transform(Number)
  .pipe(
    z.number().int().positive().max(MAX_ID),
  );

export function parsePositiveId(
  value: unknown,
): number | null {
  const result = positiveIdSchema.safeParse(value);

  return result.success ? result.data : null;
}
