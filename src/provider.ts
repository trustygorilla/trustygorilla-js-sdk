import {
  Provider,
  ResolutionDetails,
  EvaluationContext,
  FlagNotFoundError,
  StandardResolutionReasons,
  JsonValue,
} from '@openfeature/server-sdk';

import { TrustyGorillaConfig } from './config';
import { ApiClient } from './internal/api-client';
import { FlagCache } from './internal/flag-cache';
import { FlagPoller } from './internal/flag-poller';
import { RemoteFlag } from './internal/remote-flag';
import {
  booleanValue,
  stringValue,
  intValue,
  doubleValue,
  objectValue,
  isEnabled,
  reasonFor,
} from './internal/flag-evaluator';

/**
 * Maps a TrustyGorilla reason string to an OpenFeature StandardResolutionReason.
 */
function toOpenFeatureReason(
  reason: string
): typeof StandardResolutionReasons[keyof typeof StandardResolutionReasons] {
  switch (reason) {
    case 'DISABLED':
      return StandardResolutionReasons.DISABLED;
    case 'SPLIT':
      return StandardResolutionReasons.SPLIT;
    default:
      return StandardResolutionReasons.STATIC;
  }
}

/**
 * OpenFeature `Provider` implementation backed by the TrustyGorilla feature
 * flag service.
 *
 * Usage:
 * ```ts
 * import { OpenFeature } from '@openfeature/server-sdk';
 * import { TrustyGorillaProvider, TrustyGorillaConfig } from '@trustygorilla/js-sdk';
 *
 * const config = new TrustyGorillaConfig({ apiKey: 'my-api-key' });
 * await OpenFeature.setProviderAndWait(new TrustyGorillaProvider(config));
 * ```
 */
export class TrustyGorillaProvider implements Provider {
  readonly metadata = { name: 'TrustyGorilla' } as const;

  private readonly config: TrustyGorillaConfig;
  private readonly cache: FlagCache;
  private readonly client: ApiClient;
  private readonly poller: FlagPoller;

  constructor(config: TrustyGorillaConfig) {
    this.config = config;
    this.cache = new FlagCache();
    this.client = new ApiClient(config.apiUrl, config.apiKey);
    this.poller = new FlagPoller(
      this.client,
      this.cache,
      config.pollIntervalSeconds
    );
  }

  /**
   * Called by the OpenFeature SDK when this provider is registered.
   * Starts the background polling loop.
   */
  async initialize(): Promise<void> {
    this.poller.start();
  }

  /**
   * Called by the OpenFeature SDK when this provider is shut down.
   * Stops the background polling loop.
   */
  async onClose(): Promise<void> {
    this.poller.stop();
  }

  // ─── OpenFeature evaluation methods ─────────────────────────────────────────

  getBooleanEvaluation(
    flagKey: string,
    defaultValue: boolean,
    context?: EvaluationContext
  ): ResolutionDetails<boolean> {
    const flag = this.resolveFlag(flagKey);
    const targetingKey = context?.targetingKey;
    return {
      value: booleanValue(flag, defaultValue, targetingKey),
      reason: toOpenFeatureReason(reasonFor(flag)),
    };
  }

  getStringEvaluation(
    flagKey: string,
    defaultValue: string,
    context?: EvaluationContext
  ): ResolutionDetails<string> {
    const flag = this.resolveFlag(flagKey);
    const targetingKey = context?.targetingKey;
    return {
      value: stringValue(flag, defaultValue, targetingKey),
      reason: toOpenFeatureReason(reasonFor(flag)),
    };
  }

  getNumberEvaluation(
    flagKey: string,
    defaultValue: number,
    context?: EvaluationContext
  ): ResolutionDetails<number> {
    const flag = this.resolveFlag(flagKey);
    const targetingKey = context?.targetingKey;
    return {
      value: doubleValue(flag, defaultValue, targetingKey),
      reason: toOpenFeatureReason(reasonFor(flag)),
    };
  }

  getObjectEvaluation<T extends JsonValue>(
    flagKey: string,
    defaultValue: T,
    context?: EvaluationContext
  ): ResolutionDetails<T> {
    const flag = this.resolveFlag(flagKey);
    const targetingKey = context?.targetingKey;
    return {
      value: (objectValue(flag, defaultValue, targetingKey) as T) ?? defaultValue,
      reason: toOpenFeatureReason(reasonFor(flag)),
    };
  }

  // ─── Extra helpers ───────────────────────────────────────────────────────────

  /**
   * Returns all flags currently held in the cache.
   */
  getAllFlags(): RemoteFlag[] {
    return this.cache.all();
  }

  /**
   * Checks whether a specific flag is enabled for the given targeting key,
   * without going through OpenFeature resolution.
   */
  isFlagEnabled(flagKey: string, targetingKey?: string): boolean {
    const flag = this.cache.get(flagKey);
    if (!flag) return false;
    return isEnabled(flag, targetingKey);
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  private resolveFlag(flagKey: string): RemoteFlag {
    const flag = this.cache.get(flagKey);
    if (!flag) {
      throw new FlagNotFoundError(
        `Flag "${flagKey}" not found in TrustyGorilla cache`
      );
    }
    return flag;
  }
}
