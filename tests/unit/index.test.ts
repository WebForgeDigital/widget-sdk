import { describe, expect, it } from 'vitest';
import { VERSION } from '../../src/index';

describe('Widget SDK', () => {
  it('exports a semantic version', () => {
    expect(VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('can be imported without a browser DOM', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof VERSION).toBe('string');
  });
});
