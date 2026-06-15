/**
 * Represents a feature flag as returned by the TrustyGorilla API.
 * The `key` field is set from the map key after parsing (not present in the JSON body).
 */
export interface RemoteFlag {
  /** Set from the map key after JSON parsing, not present in the flag body itself */
  key: string;

  /** Whether the flag is enabled at all */
  enabled: boolean;

  /** Evaluation strategy: "boolean" | "percentage" | "value" */
  strategy: 'boolean' | 'percentage' | 'value' | string;

  /** Human-readable description */
  description?: string;

  /** Arbitrary tags */
  tags?: string[];

  /** Percentage rollout (0–100), used when strategy === "percentage" */
  rollout?: number;

  /** The value returned when the flag evaluates to "on" */
  value?: unknown;

  /** The value returned when the flag evaluates to "off" */
  fallback_value?: unknown;

  /** Targeting rules (arbitrary JSON, for future use) */
  targeting_rules?: unknown;

  /** Variants (arbitrary JSON, for future use) */
  variants?: unknown;
}
