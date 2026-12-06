import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import gsap from 'gsap';
import { ScrollSkewDirective } from './scroll-skew.directive';
import { MotionService } from '../services/motion.service';

@Component({
  standalone: true,
  imports: [ScrollSkewDirective],
  template: `<img appScrollSkew alt="Projet" />`,
})
class TestScrollSkewHostComponent {}

describe('ScrollSkewDirective', () => {
  let reduced = false;
  let touch = false;
  let velocityCb: ((v: number) => void) | null = null;
  const unsubscribeSpy = vi.fn();
  const motionMock = {
    EASE: 'power3.out',
    prefersReducedMotion: () => reduced,
    isTouchDevice: () => touch,
    onScrollVelocity: vi.fn((cb: (v: number) => void) => {
      velocityCb = cb;
      return unsubscribeSpy;
    }),
  };

  beforeEach(() => {
    reduced = false;
    touch = false;
    velocityCb = null;
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('applique skewY plafonné à ±2° via quickTo, programme le retour à 0 et se désabonne dans ngOnDestroy()', () => {
    const skewToSpy = vi.fn();
    const quickToSpy = vi.spyOn(gsap, 'quickTo').mockReturnValue(skewToSpy as unknown as gsap.QuickToFunc);
    const toSpy = vi.spyOn(gsap, 'to').mockImplementation(() => ({}) as gsap.core.Tween);
    const killSpy = vi.spyOn(gsap, 'killTweensOf');

    TestBed.configureTestingModule({
      imports: [TestScrollSkewHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestScrollSkewHostComponent);
    fixture.detectChanges();

    const img = (fixture.nativeElement as HTMLElement).querySelector('img') as HTMLElement;
    expect(quickToSpy).toHaveBeenCalledWith(img, 'skewY', expect.any(Object));
    expect(motionMock.onScrollVelocity).toHaveBeenCalledTimes(1);
    expect(velocityCb).not.toBeNull();

    velocityCb!(100);
    expect(skewToSpy).toHaveBeenCalledWith(2);
    expect(toSpy).toHaveBeenCalledWith(
      img,
      expect.objectContaining({ skewY: 0, delay: 0.15, overwrite: true }),
    );

    velocityCb!(-100);
    expect(skewToSpy).toHaveBeenCalledWith(-2);

    fixture.destroy();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);
    expect(killSpy).toHaveBeenCalledWith(img);
  });

  it('ne s’abonne pas en prefers-reduced-motion ou sur tactile', () => {
    reduced = true;

    TestBed.configureTestingModule({
      imports: [TestScrollSkewHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestScrollSkewHostComponent);
    fixture.detectChanges();
    expect(motionMock.onScrollVelocity).not.toHaveBeenCalled();
    fixture.destroy();

    TestBed.resetTestingModule();
    reduced = false;
    touch = true;

    TestBed.configureTestingModule({
      imports: [TestScrollSkewHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const touchFixture = TestBed.createComponent(TestScrollSkewHostComponent);
    touchFixture.detectChanges();
    expect(motionMock.onScrollVelocity).not.toHaveBeenCalled();
    touchFixture.destroy();
  });

  it('ne fait rien côté serveur (SSR)', () => {
    TestBed.configureTestingModule({
      imports: [TestScrollSkewHostComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestScrollSkewHostComponent);
    fixture.detectChanges();

    expect(motionMock.onScrollVelocity).not.toHaveBeenCalled();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
