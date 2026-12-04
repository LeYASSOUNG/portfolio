import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach, vi, type MockInstance } from 'vitest';
import type Lenis from 'lenis';
import gsap from 'gsap';
import { MotionService, LENIS_FACTORY } from './motion.service';

const lenisMockInstance = {
  on: vi.fn(),
  raf: vi.fn(),
  scrollTo: vi.fn(),
  stop: vi.fn(),
  start: vi.fn(),
  destroy: vi.fn(),
};

const lenisFactory = vi.fn(() => lenisMockInstance as unknown as Lenis);

function mockMatchMedia(reduced: boolean): MockInstance {
  return vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
    matches: reduced && query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));
}

describe('MotionService', () => {
  let matchMediaSpy: MockInstance | null = null;
  const originalResizeObserver = globalThis.ResizeObserver;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: LENIS_FACTORY, useValue: lenisFactory }],
    });
  });

  afterEach(() => {
    matchMediaSpy?.mockRestore();
    matchMediaSpy = null;
    globalThis.ResizeObserver = originalResizeObserver;
    document.documentElement.classList.remove('no-scroll');
  });

  it('expose la signature de mouvement cohérente', () => {
    matchMediaSpy = mockMatchMedia(true);

    const motion = TestBed.inject(MotionService);
    expect(motion.EASE).toBe('power3.out');
    expect(motion.DURATION).toBeGreaterThanOrEqual(0.6);
    expect(motion.DURATION).toBeLessThanOrEqual(0.9);
    expect(motion.STAGGER).toBe(0.08);
    expect(motion.prefersReducedMotion()).toBe(true);
  });

  it('crée Lenis avec initSmoothScroll() et le détruit proprement dans ngOnDestroy()', () => {
    matchMediaSpy = mockMatchMedia(false);
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;

    const motion = TestBed.inject(MotionService);

    motion.initSmoothScroll();
    expect(lenisFactory).toHaveBeenCalledTimes(1);

    motion.lock();
    expect(lenisMockInstance.stop).toHaveBeenCalledTimes(1);
    expect(document.documentElement.classList.contains('no-scroll')).toBe(true);
    motion.unlock();
    expect(lenisMockInstance.start).toHaveBeenCalledTimes(1);
    expect(document.documentElement.classList.contains('no-scroll')).toBe(false);

    motion.scrollTo(120);
    expect(lenisMockInstance.scrollTo).toHaveBeenCalledWith(120, { offset: 0 });
    motion.scrollTo('#about');
    expect(lenisMockInstance.scrollTo).toHaveBeenCalledWith('#about', { offset: -70 });

    // Idempotence de ngOnDestroy()
    motion.ngOnDestroy();
    expect(lenisMockInstance.destroy).toHaveBeenCalledTimes(1);
    expect(() => motion.ngOnDestroy()).not.toThrow();
  });

  it('lock()/unlock() posent la classe no-scroll même en reduced-motion (sans Lenis)', () => {
    matchMediaSpy = mockMatchMedia(true);

    const motion = TestBed.inject(MotionService);
    motion.initSmoothScroll();
    expect(lenisFactory).not.toHaveBeenCalled();

    motion.lock();
    expect(document.documentElement.classList.contains('no-scroll')).toBe(true);
    motion.unlock();
    expect(document.documentElement.classList.contains('no-scroll')).toBe(false);
  });

  it('observePageHeight() fonctionne en reduced-motion, est idempotent et se déconnecte', () => {
    matchMediaSpy = mockMatchMedia(true);

    const disconnect = vi.fn();
    const observe = vi.fn();
    const Observer = vi.fn(function () {
      return { observe, unobserve: vi.fn(), disconnect };
    });
    globalThis.ResizeObserver = Observer as unknown as typeof ResizeObserver;

    const motion = TestBed.inject(MotionService);
    motion.observePageHeight();
    motion.observePageHeight();

    expect(Observer).toHaveBeenCalledTimes(1);
    expect(observe).toHaveBeenCalledWith(document.body);

    motion.ngOnDestroy();
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(() => motion.ngOnDestroy()).not.toThrow();
  });

  it('notifie onScrollVelocity via lenis.on, gère le désabonnement et vide à la destruction', () => {
    matchMediaSpy = mockMatchMedia(false);
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;

    const motion = TestBed.inject(MotionService);
    motion.initSmoothScroll();

    const scrollCall = lenisMockInstance.on.mock.calls.find((c) => c[0] === 'scroll');
    expect(scrollCall).toBeDefined();
    const scrollCb = scrollCall![1] as (e: { velocity?: number }) => void;

    const listener = vi.fn();
    const unsubscribe = motion.onScrollVelocity(listener);

    scrollCb({ velocity: 12 });
    expect(listener).toHaveBeenCalledWith(12);

    unsubscribe();
    scrollCb({ velocity: 20 });
    expect(listener).toHaveBeenCalledTimes(1);

    const listener2 = vi.fn();
    motion.onScrollVelocity(listener2);
    motion.ngOnDestroy();
    scrollCb({ velocity: 30 });
    expect(listener2).not.toHaveBeenCalled();
  });

  it('détecte les écrans tactiles via isTouchDevice() quand hover: none correspond', () => {
    matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('hover: none'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    const motion = TestBed.inject(MotionService);
    expect(motion.isTouchDevice()).toBe(true);
  });

  it('met globalTimeline en pause quand document.hidden passe à true et relance à false', () => {
    matchMediaSpy = mockMatchMedia(false);
    const pauseSpy = vi.spyOn(gsap.globalTimeline, 'pause');
    const resumeSpy = vi.spyOn(gsap.globalTimeline, 'resume');
    const originalHidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');

    const motion = TestBed.inject(MotionService);

    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(pauseSpy).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(resumeSpy).toHaveBeenCalledTimes(1);

    if (originalHidden) {
      Object.defineProperty(Document.prototype, 'hidden', originalHidden);
    } else {
      delete (document as unknown as { hidden?: boolean }).hidden;
    }
    motion.ngOnDestroy();
  });

  it('ne touche pas à window/document côté serveur (SSR)', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: LENIS_FACTORY, useValue: lenisFactory },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    const motion = TestBed.inject(MotionService);

    expect(motion.prefersReducedMotion()).toBe(false);
    expect(() => motion.initSmoothScroll()).not.toThrow();
    expect(() => motion.observePageHeight()).not.toThrow();
    expect(() => motion.initScrollProgress(null)).not.toThrow();
    expect(() => motion.lock()).not.toThrow();
    expect(() => motion.unlock()).not.toThrow();
    expect(() => motion.scrollTo(100)).not.toThrow();
    expect(() => motion.scrollToTop()).not.toThrow();
    expect(() => motion.refresh()).not.toThrow();
    expect(() => motion.ngOnDestroy()).not.toThrow();
    expect(lenisFactory).not.toHaveBeenCalled();
  });
});
