import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LazyVideoDirective } from './lazy-video.directive';
import { MotionService } from '../services/motion.service';

@Component({
  standalone: true,
  imports: [LazyVideoDirective],
  template: `
    <video
      appLazyVideo
      appLazyVideoWebm="Assets/video/hero.webm"
      appLazyVideoMp4="Assets/video/hero.mp4"
      appLazyVideoPoster="Assets/video/hero-poster.webp"
      appLazyVideoPreload="metadata"
    ></video>
  `,
})
class TestLazyVideoHostComponent {}

describe('LazyVideoDirective', () => {
  let reduced = false;
  let touch = false;
  let ioCallback: IntersectionObserverCallback | null = null;
  const disconnectSpy = vi.fn();
  const observeSpy = vi.fn();
  const originalIO = globalThis.IntersectionObserver;
  const originalConnection = Object.getOwnPropertyDescriptor(Navigator.prototype, 'connection');

  const motionMock = {
    prefersReducedMotion: () => reduced,
    isTouchDevice: () => touch,
  };

  beforeEach(() => {
    reduced = false;
    touch = false;
    ioCallback = null;
    vi.clearAllMocks();

    globalThis.IntersectionObserver = vi.fn(function (cb: IntersectionObserverCallback) {
      ioCallback = cb;
      return { observe: observeSpy, unobserve: vi.fn(), disconnect: disconnectSpy };
    }) as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    globalThis.IntersectionObserver = originalIO;
    if (originalConnection) {
      Object.defineProperty(Navigator.prototype, 'connection', originalConnection);
    } else {
      delete (navigator as unknown as { connection?: unknown }).connection;
    }
    vi.restoreAllMocks();
  });

  it('charge WebM puis MP4 à l’approche, joue/pause selon visibilité et nettoie dans ngOnDestroy()', () => {
    TestBed.configureTestingModule({
      imports: [TestLazyVideoHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestLazyVideoHostComponent);
    const video = (fixture.nativeElement as HTMLElement).querySelector('video') as HTMLVideoElement;
    const loadSpy = vi.spyOn(video, 'load').mockImplementation(() => {});
    const playSpy = vi.spyOn(video, 'play').mockImplementation(() => Promise.reject(new Error('Autoplay blocked')));
    const pauseSpy = vi.spyOn(video, 'pause').mockImplementation(() => {});

    fixture.detectChanges();

    expect(observeSpy).toHaveBeenCalledWith(video);
    expect(video.querySelectorAll('source').length).toBe(0);

    ioCallback!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);

    const sources = Array.from(video.querySelectorAll('source'));
    expect(sources.map((s) => s.type)).toEqual(['video/webm', 'video/mp4']);
    expect(loadSpy).toHaveBeenCalledTimes(1);
    expect(playSpy).toHaveBeenCalledTimes(1);

    ioCallback!([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(pauseSpy).toHaveBeenCalled();

    fixture.destroy();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
    expect(video.querySelectorAll('source').length).toBe(0);
  });

  it('reste sur le poster seul en prefers-reduced-motion', () => {
    reduced = true;

    TestBed.configureTestingModule({
      imports: [TestLazyVideoHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestLazyVideoHostComponent);
    fixture.detectChanges();

    const video = (fixture.nativeElement as HTMLElement).querySelector('video') as HTMLVideoElement;
    expect(observeSpy).not.toHaveBeenCalled();
    expect(video.poster).toContain('hero-poster.webp');
    expect(video.querySelectorAll('source').length).toBe(0);
    fixture.destroy();
  });

  it('reste sur le poster seul si saveData est actif ou effectiveType est 2g/3g', () => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      get: () => ({ saveData: true, effectiveType: '4g' }),
    });

    TestBed.configureTestingModule({
      imports: [TestLazyVideoHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const fixture = TestBed.createComponent(TestLazyVideoHostComponent);
    fixture.detectChanges();
    expect(observeSpy).not.toHaveBeenCalled();
    fixture.destroy();

    TestBed.resetTestingModule();
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      get: () => ({ saveData: false, effectiveType: '3g' }),
    });

    TestBed.configureTestingModule({
      imports: [TestLazyVideoHostComponent],
      providers: [{ provide: MotionService, useValue: motionMock }],
    });

    const slowFixture = TestBed.createComponent(TestLazyVideoHostComponent);
    slowFixture.detectChanges();
    expect(observeSpy).not.toHaveBeenCalled();
    slowFixture.destroy();
  });

  it('ne fait rien côté serveur (SSR)', () => {
    TestBed.configureTestingModule({
      imports: [TestLazyVideoHostComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: MotionService, useValue: motionMock },
      ],
    });

    const fixture = TestBed.createComponent(TestLazyVideoHostComponent);
    fixture.detectChanges();

    expect(observeSpy).not.toHaveBeenCalled();
    expect(() => fixture.destroy()).not.toThrow();
  });
});
