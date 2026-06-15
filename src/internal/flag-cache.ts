import { RemoteFlag } from './remote-flag';

/**
 * In-memory cache for feature flags.
 *
 * Node.js is single-threaded, so a plain Map is sufficient for thread safety.
 * The `update` method replaces the entire cache atomically by swapping the
 * internal Map reference.
 */
export class FlagCache {
  private cache: Map<string, RemoteFlag> = new Map();

  /**
   * Atomically replaces the entire cache with the provided flags.
   */
  update(flags: RemoteFlag[]): void {
    const next = new Map<string, RemoteFlag>();
    for (const flag of flags) {
      next.set(flag.key, flag);
    }
    this.cache = next;
  }

  /**
   * Returns the flag with the given key, or null if not found.
   */
  get(key: string): RemoteFlag | null {
    return this.cache.get(key) ?? null;
  }

  /**
   * Returns a snapshot of all flags currently in the cache.
   */
  all(): RemoteFlag[] {
    return Array.from(this.cache.values());
  }
}
