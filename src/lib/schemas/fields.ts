import { z } from 'zod';
import { isValidObjectId } from '@/lib/utils';

/*
 * Zod field helpers shared by API routes and react-hook-form schemas.
 * No server imports here: this file is bundled into client forms.
 */

/**
 * Error option for a field whose own message should show only when it is
 * missing; any other type mismatch keeps Zod's default message.
 */
export const whenMissing = (message: string) => ({
  error: (issue: { input?: unknown }) => (issue.input === undefined ? message : undefined),
});

/** A trimmed string that must not be empty. */
export const requiredText = (label: string, max = 200) =>
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? `${label} is required` : `${label} must be text`,
    })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`);

/** An optional trimmed string; empty or null stay as given so routes keep their own defaults. */
export const optionalText = (max = 1000) => z.string().trim().max(max).nullish();

/** A 24-hex MongoDB id. */
export const objectId = (label = 'id') =>
  z.string(whenMissing(`${label} is required`)).refine(isValidObjectId, `Invalid ${label}`);

/**
 * A number typed into a form arrives as a string ('' when empty); API callers
 * may send a real number. Both are accepted; '' is "required", junk is "not a number".
 */
const numeric = (label: string) =>
  z
    .union([z.number(), z.string()], {
      error: (issue) =>
        issue.input === undefined ? `${label} is required` : `${label} must be a number`,
    })
    .transform((value, ctx) => {
      if (typeof value === 'number') return value;
      const trimmed = value.trim();
      if (!trimmed) {
        ctx.addIssue({ code: 'custom', message: `${label} is required` });
        return z.NEVER;
      }
      const parsed = Number(trimmed);
      if (Number.isNaN(parsed)) {
        ctx.addIssue({ code: 'custom', message: `${label} must be a number` });
        return z.NEVER;
      }
      return parsed;
    });

/** An amount of money ≥ 0. */
export const money = (label: string) =>
  numeric(label).pipe(
    z.number().finite(`${label} must be a number`).min(0, `${label} cannot be negative`),
  );

/** Optional money: missing, null or '' means "not given". */
export const optionalMoney = (label: string) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), money(label).optional());

/** A whole number ≥ 0. Chain .pipe-safe refinements with `count(label, min, max)`. */
export const count = (label: string, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  numeric(label).pipe(
    z
      .number()
      .finite(`${label} must be a number`)
      .int(`${label} must be a whole number`)
      .min(min, min === 0 ? `${label} cannot be negative` : `${label} must be at least ${min}`)
      .max(max, `${label} must be at most ${max}`),
  );

export const optionalCount = (label: string) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), count(label).optional());

/** Booleans sent either as true/false or "true"/"false". */
export const flag = z.preprocess(
  (v) => (v === 'true' ? true : v === 'false' ? false : v),
  z.boolean({
    error: (issue) => (issue.input === undefined ? undefined : 'Expected true or false'),
  }),
);

/** Pakistani-style phone numbers: digits with optional +, spaces, dashes, brackets. */
export const phoneNumber = (label = 'Phone number') =>
  z
    .string(whenMissing(`${label} is required`))
    .trim()
    .min(1, `${label} is required`)
    .regex(/^[0-9+\-\s()]+$/, `${label} can only contain digits, +, - and spaces`)
    .refine((v) => v.replace(/\D/g, '').length >= 7, `${label} is too short`)
    .refine((v) => v.replace(/\D/g, '').length <= 15, `${label} is too long`);
