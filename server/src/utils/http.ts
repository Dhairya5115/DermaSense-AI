import type { ZodType } from 'zod';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

/** Validate unknown input with a Zod schema, throwing a clean 400 ApiError on failure. */
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join('.') || '(root)',
      message: issue.message,
    }));
    throw new ApiError(400, `Validation failed: ${details[0]?.message ?? 'invalid input'}`, details);
  }
  return result.data;
}

/** Normalise a date to UTC midnight (YYYY-MM-DD key). */
export function startOfUtcDay(input: Date | string): Date {
  const d = typeof input === 'string' ? new Date(input) : new Date(input.getTime());
  if (Number.isNaN(d.getTime())) throw new ApiError(400, 'Invalid date');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}
