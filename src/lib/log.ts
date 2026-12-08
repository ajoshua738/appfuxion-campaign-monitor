/**
 * Development logging. Messages carry ids, counts and statuses only: never recipient data
 * or response bodies. Silent in tests and release builds.
 */
export function log(scope: string, message: string): void {
  if (__DEV__ && process.env.NODE_ENV !== 'test') console.log(`[${scope}] ${message}`);
}
