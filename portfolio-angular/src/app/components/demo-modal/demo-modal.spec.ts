import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DemoModal, DemoModalProject } from './demo-modal';
import { MotionService } from '../../services/motion.service';

const SAMPLE_PROJECT: DemoModalProject = {
  id: '1',
  title: 'Midnight Aurora Portfolio',
  description: 'Description',
  media: { slug: 'portfolio', language: 'typescript', hasPreviewVideo: false, hasDemoVideo: false },
  snippet: {
    filename: 'motion.service.ts',
    language: 'typescript',
    shortCode: 'const x = 1;',
    longCode: 'export const x = 1;\nexport const y = 2;',
  },
};

@Component({
  standalone: true,
  imports: [DemoModal],
  template: `
    <button type="button" #trigger>Voir</button>
    <app-demo-modal [project]="proj()" [triggerEl]="trigger" (closed)="onClosed()"></app-demo-modal>
  `,
})
class TestDemoModalHost {
  proj = signal<DemoModalProject | null>(null);
  closedCount = 0;
  onClosed(): void {
    this.closedCount += 1;
    this.proj.set(null);
  }
}

describe('DemoModal', () => {
  let reduced = true;
  const lockSpy = vi.fn();
  const unlockSpy = vi.fn();
  const motionMock = {
    EASE: 'power3.out',
    DURATION: 0.75,
    prefersReducedMotion: () => reduced,
    lock: lockSpy,
    unlock: unlockSpy,
  };

  beforeEach(() => {
    reduced = true;
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('verrouille le scroll à l’ouverture, affiche le code si pas de vidéo, ferme sur Échap et déverrouille à la destruction', () => {
    TestBed.configureTestingModule({
      imports: [TestDemoModalHost],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestDemoModalHost);
    fixture.detectChanges();

    expect(lockSpy).not.toHaveBeenCalled();

    fixture.componentInstance.proj.set(SAMPLE_PROJECT);
    fixture.detectChanges();

    expect(lockSpy).toHaveBeenCalledTimes(1);
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-code-typing')).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(fixture.componentInstance.closedCount).toBe(1);
    expect(unlockSpy).toHaveBeenCalledTimes(1);

    // Réouverture puis destruction (ex. changement de route) : doit déverrouiller
    fixture.componentInstance.proj.set(SAMPLE_PROJECT);
    fixture.detectChanges();
    expect(lockSpy).toHaveBeenCalledTimes(2);

    fixture.destroy();
    expect(unlockSpy).toHaveBeenCalledTimes(2);
  });

  it('ne touche pas au DOM ni au verrouillage côté serveur (SSR)', () => {
    TestBed.configureTestingModule({
      imports: [TestDemoModalHost],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestDemoModalHost);
    fixture.componentInstance.proj.set(SAMPLE_PROJECT);
    fixture.detectChanges();

    expect(lockSpy).not.toHaveBeenCalled();
    expect(() => fixture.destroy()).not.toThrow();
    expect(unlockSpy).not.toHaveBeenCalled();
  });
});
