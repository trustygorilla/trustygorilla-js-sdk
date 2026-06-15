/**
 * Configuration for the TrustyGorilla SDK.
 */
export class TrustyGorillaConfig {
  /** Base URL of the TrustyGorilla API. */
  readonly apiUrl: string;

  /** API key used for authentication. Must not be empty. */
  readonly apiKey: string;

  /** How often to poll for flag updates, in seconds. */
  readonly pollIntervalSeconds: number;

  constructor(options: {
    apiKey: string;
    apiUrl?: string;
    pollIntervalSeconds?: number;
  }) {
    if (!options.apiKey || options.apiKey.trim() === '') {
      throw new Error(
        '[TrustyGorilla] apiKey is required and must not be empty'
      );
    }

    this.apiKey = options.apiKey;
    this.apiUrl = options.apiUrl ?? 'https://api.trustygorilla.com';
    this.pollIntervalSeconds = options.pollIntervalSeconds ?? 30;
  }
}
