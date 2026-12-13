import { NextResponse } from 'next/server';
import { z } from 'zod';

/** showPath: false for customer-facing routes, whose messages are written as sentences. */
type ParseOptions = { showPath?: boolean };

type ParseResult<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

/** First issue as one readable line, e.g. "price: Expected number, received string". */
export function describeIssues(error: z.ZodError, withPath = true): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid request body';
  const path = withPath ? issue.path.join('.') : '';
  return path ? `${path}: ${issue.message}` : issue.message;
}

/** 400 response for a body that failed validation. */
export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 });
}

/**
 * Read a JSON body and check it against a schema.
 *
 *   const parsed = await parseBody(request, createTableSchema);
 *   if (!parsed.ok) return parsed.response;
 *   const { name } = parsed.data;
 *
 * Malformed JSON and schema failures both answer 400 with `{ error }`.
 */
export async function parseBody<S extends z.ZodTypeAny>(
  request: Request,
  schema: S,
  options: ParseOptions = {},
): Promise<ParseResult<z.output<S>>> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { ok: false, response: badRequest('Request body must be valid JSON') };
  }
  return parseValue(json, schema, options);
}

/** Same as parseBody for a value already in hand (e.g. one branch of a body). */
export function parseValue<S extends z.ZodTypeAny>(
  value: unknown,
  schema: S,
  { showPath = true }: ParseOptions = {},
): ParseResult<z.output<S>> {
  const result = schema.safeParse(value);
  if (!result.success)
    return { ok: false, response: badRequest(describeIssues(result.error, showPath)) };
  return { ok: true, data: result.data };
}

// Field helpers live in a client-safe module so forms can share them.
export * from './schemas/fields';
