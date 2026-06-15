/**
 * @trustygorilla/js-sdk
 *
 * OpenFeature-compatible feature flag provider for the TrustyGorilla platform.
 *
 * Quick start:
 * ```ts
 * import { OpenFeature } from '@openfeature/server-sdk';
 * import { TrustyGorillaProvider, TrustyGorillaConfig } from '@trustygorilla/js-sdk';
 *
 * const config = new TrustyGorillaConfig({ apiKey: process.env.TG_API_KEY! });
 * await OpenFeature.setProviderAndWait(new TrustyGorillaProvider(config));
 *
 * const client = OpenFeature.getClient();
 * const enabled = await client.getBooleanValue('my-flag', false);
 * ```
 */

export { TrustyGorillaConfig } from './config';
export { TrustyGorillaProvider } from './provider';
export type { RemoteFlag } from './internal/remote-flag';
