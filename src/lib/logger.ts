/**
 * Server-side logging: one JSON line per event (time, level, message and the
 * error with its stack), so the host's log viewer can filter and search them.
 * The only file in src allowed to use the console (see eslint.config.mjs).
 */

type Level = 'error' | 'warn' | 'info';

function describe(error: unknown) {
  if (error instanceof Error)
    return { name: error.name, message: error.message, stack: error.stack };
  return { message: String(error) };
}

function write(level: Level, message: string, error?: unknown) {
  const entry = {
    time: new Date().toISOString(),
    level,
    message,
    ...(error === undefined ? {} : { error: describe(error) }),
  };
  console[level](JSON.stringify(entry));
}

export const logger = {
  error: (message: string, error?: unknown) => write('error', message, error),
  warn: (message: string, error?: unknown) => write('warn', message, error),
  info: (message: string) => write('info', message),
};
