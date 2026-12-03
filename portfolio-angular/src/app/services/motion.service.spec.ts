import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MotionService } from './motion.service';

const lenisMockInstance = {
  on: vi.fn(),
  raf: vi.fn(),
  scrollTo: vi.fn(),
  stop: vi.fn(),
  start: vi.fn(),
  destroy: vi.fn(),
};

vi.mock('lenis', () => ({
  default: vi.fn(function () {
    return lenisMockInstance;
  }),
}));

describe('MotionService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('expose la signature de mouvement cohérente', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    const motion = TestBed.inject(MotionService);
    expect(motion.EASE).toBe('power3.out');
    expect(motion.DURATION).toBeGreaterThanOrEqual(0.6);
    expect(motion.DURATION).toBeLessThanOrEqual(0.9);
    expect(motion.STAGGER).toBe(0.08);
    expect(motion.prefersReducedMotion()).toBe(true);
  });

  it('crée Lenis avec initSmoothScroll() et le détruit proprement dans ngOnDestroy()', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    const LenisCtor = (await import('lenis')).default;
    const motion = TestBed.inject(MotionService);

    motion.initSmoothScroll();
    expect(LenisCtor).toHaveBeenCalledTimes(1);

    motion.lock();
    expect(lenisMockInstance.stop).toHaveBeenCalledTimes(1);
    motion.unlock();
    expect(lenisMockInstance.start).toHaveBeenCalledTimes(1);

    // Idempotence de ngOnDestroy()
    motion.ngOnDestroy();
    expect(lenisMockInstance.destroy).toHaveBeenCalledTimes(1);
    expect(() => motion.ngOnDestroy()).not.toThrow();
  });

  it('ne touche pas à window/document côté serveur (SSR)', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    const LenisCtor = (await import('lenis')).default;
    const motion = TestBed.inject(MotionService);

    expect(motion.prefersReducedMotion()).toBe(false);
    expect(() => motion.initSmoothScroll()).not.toThrow();
    expect(() => motion.initScrollProgress(null)).not.toThrow();
    expect(() => motion.scrollToTop()).not.toThrow();
    expect(() => motion.refresh()).not.toThrow();
    expect(() => motion.ngOnDestroy()).not.toThrow();
    expect(LenisCtor).not.toHaveBeenCalled();
  });
});
