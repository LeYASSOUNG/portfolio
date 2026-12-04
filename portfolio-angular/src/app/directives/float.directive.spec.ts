import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import gsap from 'gsap';
import { FloatDirective } from './float.directive';
import { MotionService } from '../services/motion.service';

@Component({
  standalone: true,
  imports: [FloatDirective],
  template: `<div appFloat [appFloatY]="8" [appFloatRotate]="1">Flotte</div>`,
})
class TestFloatHostComponent {}

describe('FloatDirective', () => {
  let reduced = false;
  const motionMock = {
    EASE: 'power3.out',
    DURATION: 0.75,
    prefersReducedMotion: () => reduced,
  };

  beforeEach(() => {
    reduced = false;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lance un flottement GSAP et nettoie dans ngOnDestroy()', () => {
    const revertSpy = vi.fn();
    const fromToSpy = vi.spyOn(gsap, 'fromTo').mockImplementation(() => ({ pause: vi.fn(), resume: vi.fn() }) as unknown as gsap.core.Tween);
    const contextSpy = vi.spyOn(gsap, 'context').mockImplementation((fn) => {
      fn?.({} as gsap.Context);
      return { revert: revertSpy } as unknown as gsap.Context;
    });

    TestBed.configureTestingModule({
      imports: [TestFloatHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestFloatHostComponent);
    fixture.detectChanges();

    expect(contextSpy).toHaveBeenCalledTimes(1);
    expect(fromToSpy).toHaveBeenCalledTimes(1);
    expect(fromToSpy.mock.calls[0][2]).toMatchObject({ repeat: -1, yoyo: true, ease: 'sine.inOut' });

    fixture.destroy();
    expect(revertSpy).toHaveBeenCalledTimes(1);
  });

  it('ne crée aucune animation si prefers-reduced-motion est actif', () => {
    reduced = true;
    const contextSpy = vi.spyOn(gsap, 'context');

    TestBed.configureTestingModule({
      imports: [TestFloatHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestFloatHostComponent);
    fixture.detectChanges();

    expect(contextSpy).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('ne fait rien côté serveur (SSR)', () => {
    const contextSpy = vi.spyOn(gsap, 'context');

    TestBed.configureTestingModule({
      imports: [TestFloatHostComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestFloatHostComponent);
    fixture.detectChanges();

    expect(contextSpy).not.toHaveBeenCalled();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
