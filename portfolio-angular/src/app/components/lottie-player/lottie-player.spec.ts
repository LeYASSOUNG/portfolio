import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LottiePlayer } from './lottie-player';
import { MotionService } from '../../services/motion.service';

@Component({
  standalone: true,
  imports: [LottiePlayer],
  template: `
    <app-lottie-player
      src="Assets/lottie/message-sent.lottie"
      [enabled]="enabled"
      fallbackIcon="fas fa-check"
    ></app-lottie-player>
  `,
})
class TestLottieHost {
  enabled = true;
}

describe('LottiePlayer', () => {
  let reduced = false;
  const motionMock = {
    prefersReducedMotion: () => reduced,
  };

  beforeEach(() => {
    reduced = false;
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('bascule sur l’icône statique en prefers-reduced-motion et nettoie dans ngOnDestroy()', () => {
    reduced = true;

    TestBed.configureTestingModule({
      imports: [TestLottieHost],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestLottieHost);
    fixture.detectChanges();

    const icon = (fixture.nativeElement as HTMLElement).querySelector('i.fas.fa-check');
    expect(icon).not.toBeNull();
    expect(() => fixture.destroy()).not.toThrow();
  });

  it('bascule sur le repli statique si le fichier est désactivé', () => {
    TestBed.configureTestingModule({
      imports: [TestLottieHost],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestLottieHost);
    fixture.componentInstance.enabled = false;
    fixture.detectChanges();

    const icon = (fixture.nativeElement as HTMLElement).querySelector('i.fas.fa-check');
    expect(icon).not.toBeNull();
    fixture.destroy();
  });

  it('ne fait rien côté serveur (SSR) et affiche le repli statique sans erreur', () => {
    TestBed.configureTestingModule({
      imports: [TestLottieHost],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestLottieHost);
    fixture.detectChanges();

    const icon = (fixture.nativeElement as HTMLElement).querySelector('i.fas.fa-check');
    expect(icon).not.toBeNull();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
