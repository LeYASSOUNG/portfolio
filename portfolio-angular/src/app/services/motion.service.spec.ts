import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MotionService } from './motion.service';

describe('MotionService', () => {
  beforeEach(() => {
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
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('expose la signature de mouvement cohérente', () => {
    const motion = TestBed.inject(MotionService);
    expect(motion.EASE).toBe('power3.out');
    expect(motion.DURATION).toBeGreaterThanOrEqual(0.6);
    expect(motion.DURATION).toBeLessThanOrEqual(0.9);
    expect(motion.STAGGER).toBe(0.08);
  });

  it('détecte prefers-reduced-motion et ne lance pas Lenis', () => {
    const motion = TestBed.inject(MotionService);
    expect(motion.prefersReducedMotion()).toBe(true);
    expect(() => motion.initSmoothScroll()).not.toThrow();
    expect(() => motion.ngOnDestroy()).not.toThrow();
  });
});
