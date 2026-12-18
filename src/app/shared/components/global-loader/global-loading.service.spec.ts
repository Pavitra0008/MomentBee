import { afterEach, describe, expect, it, vi } from 'vitest';
import { GlobalLoadingService } from './global-loading.service';

describe('GlobalLoadingService', () => {
  afterEach(() => vi.useRealTimers());

  it('does not flash for quick requests', () => {
    vi.useFakeTimers();
    const loading = new GlobalLoadingService();
    const end = loading.begin();
    end();
    vi.advanceTimersByTime(300);
    expect(loading.kind()).toBeNull();
  });

  it('keeps concurrent activities visible and releases each once', () => {
    vi.useFakeTimers();
    const loading = new GlobalLoadingService();
    const general = loading.begin();
    const upload = loading.begin('upload');
    const download = loading.begin('download');
    vi.advanceTimersByTime(250);
    expect(loading.kind()).toBe('upload');
    upload();
    upload();
    expect(loading.kind()).toBe('download');
    download();
    expect(loading.kind()).toBe('general');
    general();
    expect(loading.kind()).toBeNull();
  });
});
