import { describe, expect, it } from 'vitest';
import { mergeGalleryItems } from './gallery-items';

describe('gallery pagination', () => {
  it('preserves order while appending new photos', () => {
    expect(mergeGalleryItems([{ id: 'a' }], [{ id: 'b' }, { id: 'c' }]))
      .toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  });
  it('ignores duplicates across and within pages', () => {
    expect(mergeGalleryItems([{ id: 'a' }], [{ id: 'a' }, { id: 'b' }, { id: 'b' }]))
      .toEqual([{ id: 'a' }, { id: 'b' }]);
  });
  it('leaves the input unchanged on an empty page', () => {
    const original = [{ id: 'a' }];
    expect(mergeGalleryItems(original, [])).toEqual(original);
    expect(original).toEqual([{ id: 'a' }]);
  });
});
