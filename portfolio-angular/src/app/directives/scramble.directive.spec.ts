import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrambleDirective } from './scramble.directive';
import { MotionService } from '../services/motion.service';

@Component({
  standalone: true,
  imports: [ScrambleDirective],
  template: `<span appScramble [appScramble]="'Projets'">Projets</span>`,
})
class TestScrambleHostComponent {}

describe('ScrambleDirective', () => {
  let reduced = false;
  const motionMock = {
    EASE: 'power3.out',
    prefersReducedMotion: () => reduced,
  };

  beforeEach(() => {
    reduced = false;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('pose aria-label, crée un ScrollTrigger et nettoie dans ngOnDestroy()', () => {
    const revertSpy = vi.fn();
    const stCreateSpy = vi.spyOn(ScrollTrigger, 'create').mockImplementation(() => ({}) as ScrollTrigger);
    const contextSpy = vi.spyOn(gsap, 'context').mockImplementation((fn) => {
      fn?.({} as gsap.Context);
      return { revert: revertSpy } as unknown as gsap.Context;
    });

    TestBed.configureTestingModule({
      imports: [TestScrambleHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestScrambleHostComponent);
    fixture.detectChanges();

    const span = (fixture.nativeElement as HTMLElement).querySelector('span') as HTMLElement;
    expect(span.getAttribute('aria-label')).toBe('Projets');
    expect(contextSpy).toHaveBeenCalledTimes(1);
    expect(stCreateSpy).toHaveBeenCalledTimes(1);

    fixture.destroy();
    expect(revertSpy).toHaveBeenCalledTimes(1);
  });

  it('garde le texte final sans animation en prefers-reduced-motion', () => {
    reduced = true;
    const contextSpy = vi.spyOn(gsap, 'context');

    TestBed.configureTestingModule({
      imports: [TestScrambleHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestScrambleHostComponent);
    fixture.detectChanges();

    const span = (fixture.nativeElement as HTMLElement).querySelector('span') as HTMLElement;
    expect(span.textContent?.trim()).toBe('Projets');
    expect(span.getAttribute('aria-label')).toBe('Projets');
    expect(contextSpy).not.toHaveBeenCalled();

    fixture.destroy();
  });

  it('ne fait rien côté serveur (SSR)', () => {
    const contextSpy = vi.spyOn(gsap, 'context');

    TestBed.configureTestingModule({
      imports: [TestScrambleHostComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestScrambleHostComponent);
    fixture.detectChanges();

    expect(contextSpy).not.toHaveBeenCalled();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
