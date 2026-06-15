import { RemoteFlag } from '../internal/remote-flag';
import {
  isEnabled,
  reasonFor,
  booleanValue,
  stringValue,
  intValue,
  doubleValue,
  objectValue,
} from '../internal/flag-evaluator';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeFlag(overrides: Partial<RemoteFlag> = {}): RemoteFlag {
  return {
    key: 'test-flag',
    enabled: true,
    strategy: 'boolean',
    ...overrides,
  };
}

// ─── isEnabled ───────────────────────────────────────────────────────────────

describe('isEnabled', () => {
  it('returns false when flag is disabled', () => {
    const flag = makeFlag({ enabled: false });
    expect(isEnabled(flag)).toBe(false);
  });

  it('returns true for a simple boolean flag', () => {
    const flag = makeFlag({ enabled: true, strategy: 'boolean' });
    expect(isEnabled(flag)).toBe(true);
  });

  it('returns true for a "value" strategy flag', () => {
    const flag = makeFlag({ enabled: true, strategy: 'value' });
    expect(isEnabled(flag)).toBe(true);
  });

  describe('percentage strategy', () => {
    it('includes a user whose hash falls below rollout', () => {
      // We need a flag + targetingKey combination whose FNV-1a hash % 100 < rollout.
      // Roll out to 100% → everyone included.
      const flag = makeFlag({ strategy: 'percentage', rollout: 100 });
      expect(isEnabled(flag, 'any-user')).toBe(true);
    });

    it('excludes a user whose hash falls at or above rollout', () => {
      // 0% rollout → no one included.
      const flag = makeFlag({ strategy: 'percentage', rollout: 0 });
      expect(isEnabled(flag, 'any-user')).toBe(false);
    });

    it('uses an empty string for targetingKey when none is supplied', () => {
      // With rollout 100 it should always be true even without a key.
      const flag = makeFlag({ strategy: 'percentage', rollout: 100 });
      expect(isEnabled(flag)).toBe(true);
    });

    it('produces deterministic bucketing for a known seed', () => {
      // "test-flag:user-42" → FNV-1a 32-bit.
      // We verify determinism: the same inputs always give the same output.
      const flag = makeFlag({ strategy: 'percentage', rollout: 50 });
      const resultA = isEnabled(flag, 'user-42');
      const resultB = isEnabled(flag, 'user-42');
      expect(resultA).toBe(resultB);
    });

    it('produces different buckets for different targeting keys', () => {
      const flag = makeFlag({ key: 'split-flag', strategy: 'percentage', rollout: 50 });
      // With 50% rollout and many users, we expect some variation.
      const results = new Set<boolean>();
      for (let i = 0; i < 200; i++) {
        results.add(isEnabled(flag, `user-${i}`));
      }
      // Both true and false should appear with 200 users at 50%.
      expect(results.has(true)).toBe(true);
      expect(results.has(false)).toBe(true);
    });

    it('falls through to true when rollout is null/undefined', () => {
      // When rollout is not set, percentage strategy behaves like boolean.
      const flag = makeFlag({ strategy: 'percentage', rollout: undefined });
      expect(isEnabled(flag, 'some-user')).toBe(true);
    });
  });
});

// ─── reasonFor ───────────────────────────────────────────────────────────────

describe('reasonFor', () => {
  it('returns DISABLED when flag is disabled', () => {
    expect(reasonFor(makeFlag({ enabled: false }))).toBe('DISABLED');
  });

  it('returns SPLIT for a percentage flag', () => {
    expect(reasonFor(makeFlag({ strategy: 'percentage' }))).toBe('SPLIT');
  });

  it('returns STATIC for a boolean flag', () => {
    expect(reasonFor(makeFlag({ strategy: 'boolean' }))).toBe('STATIC');
  });

  it('returns STATIC for a value flag', () => {
    expect(reasonFor(makeFlag({ strategy: 'value' }))).toBe('STATIC');
  });
});

// ─── booleanValue ────────────────────────────────────────────────────────────

describe('booleanValue', () => {
  it('returns the value node when it is a boolean true', () => {
    const flag = makeFlag({ enabled: true, value: true });
    expect(booleanValue(flag, false)).toBe(true);
  });

  it('returns the value node when it is a boolean false', () => {
    const flag = makeFlag({ enabled: true, value: false });
    expect(booleanValue(flag, true)).toBe(false);
  });

  it('returns isEnabled result when value node is not a boolean', () => {
    const flag = makeFlag({ enabled: true, value: 'not-a-bool' });
    expect(booleanValue(flag, false)).toBe(true); // flag is on
  });

  it('uses fallback_value when flag is off (disabled)', () => {
    const flag = makeFlag({ enabled: false, fallback_value: true });
    expect(booleanValue(flag, false)).toBe(true);
  });

  it('returns isEnabled(false) when node is non-boolean and flag is disabled', () => {
    const flag = makeFlag({ enabled: false, fallback_value: 'off-value' });
    expect(booleanValue(flag, true)).toBe(false);
  });
});

// ─── stringValue ─────────────────────────────────────────────────────────────

describe('stringValue', () => {
  it('returns the string value when flag is on', () => {
    const flag = makeFlag({ enabled: true, value: 'hello' });
    expect(stringValue(flag, 'default')).toBe('hello');
  });

  it('returns default when value is null', () => {
    const flag = makeFlag({ enabled: true, value: null });
    expect(stringValue(flag, 'default')).toBe('default');
  });

  it('returns default when value is undefined', () => {
    const flag = makeFlag({ enabled: true });
    expect(stringValue(flag, 'fallback')).toBe('fallback');
  });

  it('JSON-serializes a non-string value', () => {
    const flag = makeFlag({ enabled: true, value: { x: 1 } });
    expect(stringValue(flag, 'default')).toBe('{"x":1}');
  });

  it('returns fallback_value as string when flag is off', () => {
    const flag = makeFlag({ enabled: false, fallback_value: 'off' });
    expect(stringValue(flag, 'default')).toBe('off');
  });
});

// ─── intValue ────────────────────────────────────────────────────────────────

describe('intValue', () => {
  it('returns truncated integer for a whole number', () => {
    const flag = makeFlag({ enabled: true, value: 42 });
    expect(intValue(flag, 0)).toBe(42);
  });

  it('truncates a float toward zero', () => {
    const flag = makeFlag({ enabled: true, value: 3.9 });
    expect(intValue(flag, 0)).toBe(3);
  });

  it('truncates a negative float toward zero', () => {
    const flag = makeFlag({ enabled: true, value: -2.7 });
    expect(intValue(flag, 0)).toBe(-2);
  });

  it('returns defaultValue when value is null', () => {
    const flag = makeFlag({ enabled: true, value: null });
    expect(intValue(flag, 99)).toBe(99);
  });

  it('returns defaultValue when value is a non-number', () => {
    const flag = makeFlag({ enabled: true, value: 'not-a-number' });
    expect(intValue(flag, 7)).toBe(7);
  });

  it('returns fallback_value int when flag is off', () => {
    const flag = makeFlag({ enabled: false, fallback_value: 5 });
    expect(intValue(flag, 0)).toBe(5);
  });
});

// ─── doubleValue ─────────────────────────────────────────────────────────────

describe('doubleValue', () => {
  it('returns a float value as-is', () => {
    const flag = makeFlag({ enabled: true, value: 3.14 });
    expect(doubleValue(flag, 0)).toBeCloseTo(3.14);
  });

  it('returns defaultValue when value is null', () => {
    const flag = makeFlag({ enabled: true, value: null });
    expect(doubleValue(flag, 2.71)).toBeCloseTo(2.71);
  });

  it('returns defaultValue when value is non-number', () => {
    const flag = makeFlag({ enabled: true, value: 'pi' });
    expect(doubleValue(flag, 3.14)).toBeCloseTo(3.14);
  });

  it('returns fallback_value double when flag is off', () => {
    const flag = makeFlag({ enabled: false, fallback_value: 1.5 });
    expect(doubleValue(flag, 0)).toBeCloseTo(1.5);
  });
});

// ─── objectValue ─────────────────────────────────────────────────────────────

describe('objectValue', () => {
  it('returns the raw object when flag is on', () => {
    const obj = { color: 'blue', size: 10 };
    const flag = makeFlag({ enabled: true, value: obj });
    expect(objectValue(flag, null)).toEqual(obj);
  });

  it('returns an array value as-is', () => {
    const arr = [1, 2, 3];
    const flag = makeFlag({ enabled: true, value: arr });
    expect(objectValue(flag, null)).toEqual(arr);
  });

  it('returns defaultValue when value is null', () => {
    const flag = makeFlag({ enabled: true, value: null });
    expect(objectValue(flag, { default: true })).toEqual({ default: true });
  });

  it('returns fallback_value object when flag is off', () => {
    const fallback = { mode: 'safe' };
    const flag = makeFlag({ enabled: false, fallback_value: fallback });
    expect(objectValue(flag, null)).toEqual(fallback);
  });

  it('returns a primitive value as-is', () => {
    const flag = makeFlag({ enabled: true, value: 42 });
    expect(objectValue(flag, null)).toBe(42);
  });
});

// ─── FNV-1a known-vector test ─────────────────────────────────────────────────

describe('FNV-1a bucketing – known vectors', () => {
  /**
   * Compute expected bucket manually for a given seed string.
   * We re-implement the same algorithm here to cross-check.
   */
  function expectedBucket(seed: string): number {
    const FNV_OFFSET = 0x811c9dc5;
    const FNV_PRIME = 0x01000193;
    const bytes = Buffer.from(seed, 'utf8');
    let hash = FNV_OFFSET;
    for (const b of bytes) {
      hash = ((hash ^ b) * FNV_PRIME) >>> 0;
    }
    return hash % 100;
  }

  it('buckets "my-flag:alice" consistently', () => {
    const flag = makeFlag({ key: 'my-flag', strategy: 'percentage', rollout: 100 });
    const bucket = expectedBucket('my-flag:alice');
    // With rollout = 100 everyone is in; with rollout = bucket everyone on the boundary is in.
    const flagBoundary = makeFlag({
      key: 'my-flag',
      strategy: 'percentage',
      rollout: bucket + 1,
    });
    expect(isEnabled(flagBoundary, 'alice')).toBe(true);

    const flagJustBelow = makeFlag({
      key: 'my-flag',
      strategy: 'percentage',
      rollout: bucket,
    });
    expect(isEnabled(flagJustBelow, 'alice')).toBe(false);
  });

  it('produces the empty-seed bucket for missing targetingKey', () => {
    const bucket = expectedBucket('test-flag:');
    const flag = makeFlag({ key: 'test-flag', strategy: 'percentage', rollout: bucket + 1 });
    expect(isEnabled(flag, undefined)).toBe(true);

    const flagOff = makeFlag({ key: 'test-flag', strategy: 'percentage', rollout: bucket });
    expect(isEnabled(flagOff, undefined)).toBe(false);
  });
});
