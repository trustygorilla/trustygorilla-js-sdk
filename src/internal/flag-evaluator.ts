import { RemoteFlag } from './remote-flag';

/** FNV-1a 32-bit offset basis */
const FNV_OFFSET_BASIS = 0x811c9dc5;
/** FNV-1a 32-bit prime */
const FNV_PRIME = 0x01000193;

/**
 * Computes a stable FNV-1a 32-bit hash of a UTF-8 string.
 * The result is a non-negative integer in the range [0, 2^32).
 */
function fnv1a32(str: string): number {
  const bytes = Buffer.from(str, 'utf8');
  let hash = FNV_OFFSET_BASIS;
  for (const byte of bytes) {
    // XOR with the byte, then multiply by prime, keeping result as uint32.
    hash = ((hash ^ byte) * FNV_PRIME) >>> 0;
  }
  return hash;
}

/**
 * Determines whether a flag is "on" for the given targeting key.
 *
 * - If the flag is disabled, always returns false.
 * - If strategy is "percentage", uses FNV-1a bucketing against the rollout value.
 * - Otherwise (strategy "boolean" or "value"), returns true when flag is enabled.
 */
export function isEnabled(flag: RemoteFlag, targetingKey?: string): boolean {
  if (!flag.enabled) {
    return false;
  }

  if (flag.strategy === 'percentage' && flag.rollout != null) {
    const seed = `${flag.key}:${targetingKey ?? ''}`;
    const hash = fnv1a32(seed);
    return hash % 100 < flag.rollout;
  }

  return true;
}

/**
 * Returns a human-readable reason string for how this flag was resolved.
 */
export function reasonFor(flag: RemoteFlag): string {
  if (!flag.enabled) {
    return 'DISABLED';
  }
  if (flag.strategy === 'percentage') {
    return 'SPLIT';
  }
  return 'STATIC';
}

/**
 * Evaluates the flag to a boolean value.
 *
 * - If the resolved node is a boolean, return it directly.
 * - Otherwise, return whether the flag evaluated to "on".
 */
export function booleanValue(
  flag: RemoteFlag,
  defaultValue: boolean,
  targetingKey?: string
): boolean {
  const on = isEnabled(flag, targetingKey);
  const node = on ? flag.value : flag.fallback_value;
  if (typeof node === 'boolean') {
    return node;
  }
  return on;
}

/**
 * Evaluates the flag to a string value.
 *
 * - null/undefined → defaultValue
 * - string → the string
 * - anything else → JSON.stringify
 */
export function stringValue(
  flag: RemoteFlag,
  defaultValue: string,
  targetingKey?: string
): string {
  const on = isEnabled(flag, targetingKey);
  const node = on ? flag.value : flag.fallback_value;
  if (node == null) {
    return defaultValue;
  }
  if (typeof node === 'string') {
    return node;
  }
  return JSON.stringify(node);
}

/**
 * Evaluates the flag to an integer value (truncated toward zero).
 *
 * - null/undefined or non-number → defaultValue
 * - number → Math.trunc(node)
 */
export function intValue(
  flag: RemoteFlag,
  defaultValue: number,
  targetingKey?: string
): number {
  const on = isEnabled(flag, targetingKey);
  const node = on ? flag.value : flag.fallback_value;
  if (node == null || typeof node !== 'number') {
    return defaultValue;
  }
  return Math.trunc(node);
}

/**
 * Evaluates the flag to a double (floating-point) value.
 *
 * - null/undefined or non-number → defaultValue
 * - number → the number as-is
 */
export function doubleValue(
  flag: RemoteFlag,
  defaultValue: number,
  targetingKey?: string
): number {
  const on = isEnabled(flag, targetingKey);
  const node = on ? flag.value : flag.fallback_value;
  if (node == null || typeof node !== 'number') {
    return defaultValue;
  }
  return node;
}

/**
 * Alias for doubleValue (same semantics in JavaScript).
 */
export const floatValue = doubleValue;

/**
 * Evaluates the flag to an arbitrary object/value.
 *
 * - null/undefined → defaultValue
 * - anything else → the raw parsed JSON value
 */
export function objectValue(
  flag: RemoteFlag,
  defaultValue: unknown,
  targetingKey?: string
): unknown {
  const on = isEnabled(flag, targetingKey);
  const node = on ? flag.value : flag.fallback_value;
  if (node == null) {
    return defaultValue;
  }
  return node;
}
