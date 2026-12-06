import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import gsap from 'gsap';
import { RevealDirective } from './reveal.directive';
import { MotionService } from '../services/motion.service';

@Component({
  standalone: true,
  imports: [RevealDirective],
  template: `
    <div appReveal [appRevealDelay]="0.12">Bloc seul</div>
    <ul appReveal="children" [appRevealStagger]="0.05">
      <li>Un</li>
      <li>Deux</li>
    </ul>
  `,
})
class TestHostComponent {}

describe('RevealDirective', () => {
  let reduced = false;
  const motionMock = {
    EASE: 'power3.out',
    DURATION: 0.75,
    STAGGER: 0.08,
    prefersReducedMotion: () => reduced,
  };

  beforeEach(() => {
    reduced = false;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('crée une animation GSAP ScrollTrigger côté navigateur et nettoie dans ngOnDestroy()', () => {
    const revertSpy = vi.fn();
    const fromToSpy = vi.spyOn(gsap, 'fromTo').mockImplementation(() => ({}) as gsap.core.Tween);
    const contextSpy = vi.spyOn(gsap, 'context').mockImplementation((fn) => {
      fn?.({} as gsap.Context);
      return { revert: revertSpy } as unknown as gsap.Context;
    });

    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    expect(contextSpy).toHaveBeenCalledTimes(2);
    expect(fromToSpy).toHaveBeenCalledTimes(2);

    const firstCallArgs = fromToSpy.mock.calls[0];
    expect(firstCallArgs[1]).toEqual({ opacity: 0, y: 24 });
    expect(firstCallArgs[2]).toMatchObject({
      opacity: 1,
      y: 0,
      duration: 0.75,
      delay: 0.12,
      ease: 'power3.out',
      scrollTrigger: expect.objectContaining({ once: true }),
    });

    const secondCallArgs = fromToSpy.mock.calls[1];
    expect(secondCallArgs[2]).toMatchObject({ stagger: 0.05 });

    fixture.destroy();
    expect(revertSpy).toHaveBeenCalledTimes(2);
  });

  it('rend les éléments visibles immédiatement sans animation si prefers-reduced-motion est actif', () => {
    reduced = true;
    const setSpy = vi.spyOn(gsap, 'set').mockImplementation(() => ({}) as gsap.core.Tween);
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const revealed = hostEl.querySelectorAll('[data-revealed="true"]');
    expect(revealed.length).toBe(2);
    expect(setSpy).toHaveBeenCalledTimes(2);
    expect(fromToSpy).not.toHaveBeenCalled();

    fixture.destroy();
  });

  it('ne fait rien côté serveur (SSR)', () => {
    const contextSpy = vi.spyOn(gsap, 'context');
    const setSpy = vi.spyOn(gsap, 'set');

    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    expect(contextSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
