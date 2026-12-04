import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import gsap from 'gsap';
import { MagneticDirective } from './magnetic.directive';
import { MotionService } from '../services/motion.service';

@Component({
  standalone: true,
  imports: [MagneticDirective],
  template: `<button appMagnetic>Action</button>`,
})
class TestMagneticHostComponent {}

describe('MagneticDirective', () => {
  let reduced = false;
  let touch = false;
  const motionMock = {
    EASE: 'power3.out',
    prefersReducedMotion: () => reduced,
    isTouchDevice: () => touch,
  };

  beforeEach(() => {
    reduced = false;
    touch = false;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('attire le bouton au survol desktop et nettoie dans ngOnDestroy()', () => {
    const xToSpy = vi.fn();
    const yToSpy = vi.fn();
    const quickToSpy = vi
      .spyOn(gsap, 'quickTo')
      .mockReturnValueOnce(xToSpy as unknown as gsap.QuickToFunc)
      .mockReturnValueOnce(yToSpy as unknown as gsap.QuickToFunc);
    const killSpy = vi.spyOn(gsap, 'killTweensOf');

    TestBed.configureTestingModule({
      imports: [TestMagneticHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestMagneticHostComponent);
    fixture.detectChanges();

    const btn = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLElement;
    expect(quickToSpy).toHaveBeenCalledTimes(2);

    vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 100,
      height: 40,
      right: 100,
      bottom: 40,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    btn.dispatchEvent(new MouseEvent('mousemove', { clientX: 70, clientY: 30 }));
    expect(xToSpy).toHaveBeenCalled();
    expect(yToSpy).toHaveBeenCalled();

    btn.dispatchEvent(new MouseEvent('mouseleave'));
    expect(xToSpy).toHaveBeenLastCalledWith(0);
    expect(yToSpy).toHaveBeenLastCalledWith(0);

    fixture.destroy();
    expect(killSpy).toHaveBeenCalledWith(btn);
  });

  it('désactive l’effet en prefers-reduced-motion et sur tactile', () => {
    reduced = true;
    const quickToSpy = vi.spyOn(gsap, 'quickTo');

    TestBed.configureTestingModule({
      imports: [TestMagneticHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestMagneticHostComponent);
    fixture.detectChanges();
    expect(quickToSpy).not.toHaveBeenCalled();
    fixture.destroy();

    TestBed.resetTestingModule();
    reduced = false;
    touch = true;

    TestBed.configureTestingModule({
      imports: [TestMagneticHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const touchFixture = TestBed.createComponent(TestMagneticHostComponent);
    touchFixture.detectChanges();
    expect(quickToSpy).not.toHaveBeenCalled();
    touchFixture.destroy();
  });

  it('ne fait rien côté serveur (SSR)', () => {
    const quickToSpy = vi.spyOn(gsap, 'quickTo');

    TestBed.configureTestingModule({
      imports: [TestMagneticHostComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestMagneticHostComponent);
    fixture.detectChanges();

    expect(quickToSpy).not.toHaveBeenCalled();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
