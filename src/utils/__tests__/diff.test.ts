import { describe, expect, it } from 'vitest';
import { computeLineDiff } from '../diff';

describe('computeLineDiff', () => {
  it('detects added, removed, and unchanged lines accurately', () => {
    const diff = computeLineDiff('line1\nline2\nline3', 'line1\nline2-edited\nline3\nline4');
    expect(diff).toEqual([
      { type: 'same', text: 'line1' },
      { type: 'remove', text: 'line2' },
      { type: 'add', text: 'line2-edited' },
      { type: 'same', text: 'line3' },
      { type: 'add', text: 'line4' },
    ]);
  });
});
