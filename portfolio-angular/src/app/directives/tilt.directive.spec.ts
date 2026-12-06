import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import gsap from 'gsap';
import { TiltDirective } from './tilt.directive';
import { MotionService } from '../services/motion.service';

@Component({
  standalone: true,
  imports: [TiltDirective],
  template: `<div appTilt [appTiltMax]="6">Carte</div>`,
})
class TestTiltHostComponent {}

describe('TiltDirective', () => {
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

  it('active quickTo et spotlight sur desktop, puis nettoie dans ngOnDestroy()', () => {
    const rotXSpy = vi.fn();
    const rotYSpy = vi.fn();
    vi.spyOn(gsap, 'set').mockImplementation(() => ({}) as gsap.core.Tween);
    const quickToSpy = vi
      .spyOn(gsap, 'quickTo')
      .mockReturnValueOnce(rotXSpy as unknown as gsap.QuickToFunc)
      .mockReturnValueOnce(rotYSpy as unknown as gsap.QuickToFunc);
    const killSpy = vi.spyOn(gsap, 'killTweensOf');

    TestBed.configureTestingModule({
      imports: [TestTiltHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestTiltHostComponent);
    fixture.detectChanges();

    const card = (fixture.nativeElement as HTMLElement).querySelector('[appTilt]') as HTMLElement;
    expect(quickToSpy).toHaveBeenCalledTimes(2);
    expect(card.classList.contains('tilt-spotlight')).toBe(true);

    vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 200,
      height: 100,
      right: 200,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    card.dispatchEvent(new MouseEvent('mousemove', { clientX: 200, clientY: 0 }));
    expect(rotXSpy).toHaveBeenCalledWith(6);
    expect(rotYSpy).toHaveBeenCalledWith(6);
    expect(card.style.getPropertyValue('--tilt-opacity')).toBe('1');

    card.dispatchEvent(new MouseEvent('mouseleave'));
    expect(rotXSpy).toHaveBeenLastCalledWith(0);
    expect(rotYSpy).toHaveBeenLastCalledWith(0);

    fixture.destroy();
    expect(killSpy).toHaveBeenCalledWith(card);
    expect(card.classList.contains('tilt-spotlight')).toBe(false);
  });

  it('ne fait rien en prefers-reduced-motion ou sur tactile', () => {
    reduced = true;
    const quickToSpy = vi.spyOn(gsap, 'quickTo');

    TestBed.configureTestingModule({
      imports: [TestTiltHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestTiltHostComponent);
    fixture.detectChanges();
    expect(quickToSpy).not.toHaveBeenCalled();
    fixture.destroy();

    TestBed.resetTestingModule();
    reduced = false;
    touch = true;

    TestBed.configureTestingModule({
      imports: [TestTiltHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const touchFixture = TestBed.createComponent(TestTiltHostComponent);
    touchFixture.detectChanges();
    expect(quickToSpy).not.toHaveBeenCalled();
    touchFixture.destroy();
  });

  it('ne fait rien côté serveur (SSR)', () => {
    const quickToSpy = vi.spyOn(gsap, 'quickTo');

    TestBed.configureTestingModule({
      imports: [TestTiltHostComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestTiltHostComponent);
    fixture.detectChanges();

    expect(quickToSpy).not.toHaveBeenCalled();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
