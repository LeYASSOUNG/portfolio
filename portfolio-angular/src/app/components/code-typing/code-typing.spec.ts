import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CodeTyping } from './code-typing';
import { MotionService } from '../../services/motion.service';

@Component({
  standalone: true,
  imports: [CodeTyping],
  template: `
    <app-code-typing
      [code]="sample"
      language="typescript"
      filename="demo.ts"
      [speed]="35"
      ariaLabel="Extrait TypeScript"
    ></app-code-typing>
  `,
})
class TestCodeTypingHost {
  sample = 'const a = 1;\nconst b = 2;';
}

describe('CodeTyping', () => {
  let reduced = false;
  let ioCallback: IntersectionObserverCallback | null = null;
  const disconnectSpy = vi.fn();
  const observeSpy = vi.fn();
  const originalIO = globalThis.IntersectionObserver;

  const motionMock = {
    prefersReducedMotion: () => reduced,
  };

  beforeEach(() => {
    reduced = false;
    ioCallback = null;
    vi.clearAllMocks();
    vi.useFakeTimers();

    globalThis.IntersectionObserver = vi.fn(function (cb: IntersectionObserverCallback) {
      ioCallback = cb;
      return { observe: observeSpy, unobserve: vi.fn(), disconnect: disconnectSpy };
    }) as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.IntersectionObserver = originalIO;
    vi.restoreAllMocks();
  });

  it('garde le code complet accessible dans le DOM, frappe à l’entrée et nettoie dans ngOnDestroy()', () => {
    TestBed.configureTestingModule({
      imports: [TestCodeTypingHost],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestCodeTypingHost);
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const srPre = hostEl.querySelector('pre.sr-only');
    expect(srPre?.textContent).toBe('const a = 1;\nconst b = 2;');

    expect(observeSpy).toHaveBeenCalledTimes(1);
    ioCallback!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    vi.advanceTimersByTime(150);
    fixture.detectChanges();

    const codeCmp = fixture.debugElement.children[0].componentInstance as CodeTyping;
    expect(codeCmp.typedLength()).toBeGreaterThan(0);

    fixture.destroy();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });

  it('affiche tout le code sans animation en prefers-reduced-motion', () => {
    reduced = true;

    TestBed.configureTestingModule({
      imports: [TestCodeTypingHost],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestCodeTypingHost);
    fixture.detectChanges();

    const codeCmp = fixture.debugElement.children[0].componentInstance as CodeTyping;
    expect(codeCmp.typedLength()).toBe('const a = 1;\nconst b = 2;'.length);
    expect(observeSpy).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('ne touche pas au DOM navigateur côté serveur (SSR)', () => {
    TestBed.configureTestingModule({
      imports: [TestCodeTypingHost],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestCodeTypingHost);
    fixture.detectChanges();

    expect(observeSpy).not.toHaveBeenCalled();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
