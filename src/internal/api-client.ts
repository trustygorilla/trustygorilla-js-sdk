import { RemoteFlag } from './remote-flag';

interface FlagsResponse {
  flags: Record<string, Omit<RemoteFlag, 'key'>>;
}

/**
 * HTTP client for the TrustyGorilla Flags API.
 *
 * Uses native `fetch` (available in Node 18+).
 * Implements ETag-based conditional requests to avoid unnecessary data transfer.
 */
export class ApiClient {
  private readonly apiUrl: string;
  private readonly apiKey: string;
  private lastETag: string | null = null;

  constructor(apiUrl: string, apiKey: string) {
    this.apiUrl = apiUrl;
    this.apiKey = apiKey;
  }

  /**
   * Fetches the current set of feature flags from the API.
   *
   * Returns an array of RemoteFlag on success, null if the cache is still
   * valid (HTTP 304), or an empty array on non-200/304 responses.
   */
  async fetchFlags(): Promise<RemoteFlag[] | null> {
    const url = `${this.apiUrl}/v1/flags`;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: 'application/json',
    };

    if (this.lastETag !== null) {
      headers['If-None-Match'] = this.lastETag;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers,
        // Native fetch does not expose connect/read timeout via a simple option.
        // We use AbortSignal.timeout for an overall request deadline (Node 17.3+).
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      console.warn('[TrustyGorilla] HTTP request failed:', err);
      return [];
    }

    if (response.status === 304) {
      // Cache is still valid — caller should keep using the existing data.
      return null;
    }

    if (response.status !== 200) {
      console.warn(
        `[TrustyGorilla] Unexpected response status ${response.status} from ${url}`
      );
      return [];
    }

    // Store the ETag for future conditional requests.
    const etag = response.headers.get('ETag');
    if (etag) {
      this.lastETag = etag;
    }

    let body: FlagsResponse;
    try {
      body = (await response.json()) as FlagsResponse;
    } catch (err) {
      console.warn('[TrustyGorilla] Failed to parse JSON response:', err);
      return [];
    }

    if (!body || typeof body.flags !== 'object' || body.flags === null) {
      console.warn('[TrustyGorilla] Response missing "flags" object');
      return [];
    }

    const flags: RemoteFlag[] = Object.entries(body.flags).map(
      ([key, flagBody]) => ({
        ...(flagBody as Omit<RemoteFlag, 'key'>),
        key,
      })
    );

    return flags;
  }
}
