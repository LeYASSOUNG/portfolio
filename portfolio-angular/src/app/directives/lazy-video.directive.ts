import {
  Directive,
  ElementRef,
  AfterViewInit,
  OnDestroy,
  NgZone,
  PLATFORM_ID,
  Inject,
  input,
  output,
  inject,
} from '@angular/core';
import { isPlatformBrowser, DOCUMENT } from '@angular/common';
import { MotionService } from '../services/motion.service';

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

@Directive({
  selector: 'video[appLazyVideo]',
  exportAs: 'appLazyVideo',
  standalone: true,
})
export class LazyVideoDirective implements AfterViewInit, OnDestroy {
  appLazyVideoWebm = input<string>('');
  appLazyVideoMp4 = input<string>('');
  appLazyVideoPoster = input<string>('');
  appLazyVideoAutoplay = input<boolean>(true);
  appLazyVideoDisableOnMobile = input<boolean>(false);
  appLazyVideoPreload = input<'none' | 'metadata' | 'auto'>('none');
  appLazyVideoEager = input<boolean>(false);

  videoUnavailable = output<void>();

  private readonly el: ElementRef<HTMLVideoElement> = inject(ElementRef);
  get nativeElement(): HTMLVideoElement {
    return this.el.nativeElement;
  }
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser: boolean;

  private observer: IntersectionObserver | null = null;
  private abortController: AbortController | null = null;
  private sourcesLoaded = false;
  private isVisible = false;
  private disabled = false;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;

    const video = this.el.nativeElement;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = this.appLazyVideoPreload();

    const poster = this.appLazyVideoPoster();
    if (poster) {
      video.poster = poster;
    }

    if (this.shouldDisableVideo()) {
      this.disabled = true;
      if (poster && this.appLazyVideoAutoplay()) {
        video.classList.add('is-ready');
      }
      return;
    }

    this.abortController = new AbortController();
    const { signal } = this.abortController;

    this.ngZone.runOutsideAngular(() => {
      const markReady = () => video.classList.add('is-ready');
      video.addEventListener('loadeddata', markReady, { passive: true, signal });
      video.addEventListener('canplay', markReady, { passive: true, signal });
      video.addEventListener('playing', markReady, { passive: true, signal });

      video.addEventListener(
        'error',
        () => {
          this.videoUnavailable.emit();
        },
        { passive: true, signal },
      );

      this.document.addEventListener(
        'visibilitychange',
        () => {
          if (this.document.hidden) {
            video.pause();
          } else if (this.appLazyVideoAutoplay() && this.isVisible && this.sourcesLoaded) {
            this.safePlay(video);
          }
        },
        { signal },
      );

      if (this.appLazyVideoEager()) {
        this.isVisible = true;
        this.loadSources();
        if (video.readyState >= 2) {
          markReady();
        }
        if (this.appLazyVideoAutoplay() && !this.document.hidden) {
          this.safePlay(video);
        }
        return;
      }

      if (typeof IntersectionObserver !== 'undefined') {
        this.observer = new IntersectionObserver(
          (entries) => {
            const visible = entries.some((e) => e.isIntersecting);
            this.isVisible = visible;
            if (visible) {
              this.loadSources();
              if (this.appLazyVideoAutoplay() && !this.document.hidden) {
                this.safePlay(video);
              }
            } else {
              video.pause();
            }
          },
          { rootMargin: '200px' },
        );
        this.observer.observe(video);
      }
    });
  }

  playPreview(): void {
    if (!this.isBrowser || this.disabled) return;
    this.loadSources();
    const video = this.el.nativeElement;
    if (video.readyState >= 2) {
      video.classList.add('is-ready');
    }
    this.safePlay(video);
  }

  pausePreview(): void {
    if (!this.isBrowser) return;
    const video = this.el.nativeElement;
    video.pause();
    video.classList.remove('is-ready');
    try {
      video.currentTime = 0;
    } catch {
      // Ignoré si les métadonnées ne sont pas encore prêtes
    }
  }

  private loadSources(): void {
    if (this.sourcesLoaded) return;
    this.sourcesLoaded = true;

    const video = this.el.nativeElement;
    const webm = this.appLazyVideoWebm();
    const mp4 = this.appLazyVideoMp4();

    if (webm) {
      const srcWebm = this.document.createElement('source');
      srcWebm.src = webm;
      srcWebm.type = 'video/webm';
      video.appendChild(srcWebm);
    }

    if (mp4) {
      const srcMp4 = this.document.createElement('source');
      srcMp4.src = mp4;
      srcMp4.type = 'video/mp4';
      if (this.abortController) {
        srcMp4.addEventListener('error', () => this.videoUnavailable.emit(), {
          passive: true,
          signal: this.abortController.signal,
        });
      }
      video.appendChild(srcMp4);
    }

    if (webm || mp4) {
      video.load();
    }
  }

  private shouldDisableVideo(): boolean {
    if (this.motion.prefersReducedMotion()) return true;
    if (this.appLazyVideoDisableOnMobile() && (this.motion.isTouchDevice() || window.innerWidth < 768)) {
      return true;
    }
    const nav = navigator as Navigator & { connection?: NetworkInformationLike };
    const conn = nav.connection;
    if (conn?.saveData) return true;
    if (conn?.effectiveType && ['slow-2g', '2g', '3g'].includes(conn.effectiveType)) {
      return true;
    }
    return false;
  }

  private safePlay(video: HTMLVideoElement): void {
    try {
      const promise = video.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {});
      }
    } catch {
      // Aucun bruit console si l'autoplay est bloqué par le navigateur
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.abortController?.abort();
    this.abortController = null;

    if (this.isBrowser) {
      const video = this.el.nativeElement;
      video.pause();
      video.querySelectorAll('source').forEach((s) => s.remove());
      video.removeAttribute('src');
    }
  }
}
