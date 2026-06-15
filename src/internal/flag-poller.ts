import { ApiClient } from './api-client';
import { FlagCache } from './flag-cache';

/**
 * Periodically polls the TrustyGorilla API and keeps the FlagCache up to date.
 *
 * On `start()`:
 *   1. Performs an immediate fetch.
 *   2. Schedules subsequent fetches every `intervalSeconds` seconds.
 *
 * On `stop()`:
 *   Cancels the interval timer.
 */
export class FlagPoller {
  private readonly client: ApiClient;
  private readonly cache: FlagCache;
  private readonly intervalMs: number;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(client: ApiClient, cache: FlagCache, intervalSeconds: number) {
    this.client = client;
    this.cache = cache;
    this.intervalMs = intervalSeconds * 1000;
  }

  /**
   * Starts the poller. Fetches immediately, then on the configured interval.
   */
  start(): void {
    // Kick off the first fetch right away (fire-and-forget).
    void this.refresh();

    this.timer = setInterval(() => {
      void this.refresh();
    }, this.intervalMs);

    // Do not prevent the Node.js process from exiting when the poller is active.
    if (this.timer.unref) {
      this.timer.unref();
    }
  }

  /**
   * Stops the poller and cancels the interval timer.
   */
  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /**
   * Fetches flags from the API and updates the cache.
   * Errors are caught and logged so the poller never crashes.
   */
  private async refresh(): Promise<void> {
    try {
      const flags = await this.client.fetchFlags();
      if (flags !== null) {
        this.cache.update(flags);
      }
    } catch (err) {
      console.warn('[TrustyGorilla] FlagPoller refresh error:', err);
    }
  }
}
