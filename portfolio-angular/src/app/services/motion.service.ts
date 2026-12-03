import { Injectable, Inject, PLATFORM_ID, NgZone, OnDestroy, effect } from '@angular/core';
import { isPlatformBrowser, DOCUMENT } from '@angular/common';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ThemeService } from './theme.service';
import { TranslationService } from './translation.service';

@Injectable({
  providedIn: 'root',
})
export class MotionService implements OnDestroy {
  readonly EASE = 'power3.out';
  readonly DURATION = 0.75;
  readonly STAGGER = 0.08;

  private readonly isBrowser: boolean;
  private lenis: Lenis | null = null;
  private tickerCallback: ((time: number) => void) | null = null;
  private scrollProgressTrigger: ScrollTrigger | null = null;
  private anchorAbortController: AbortController | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private resizeDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private initialized = false;

  constructor(
    @Inject(PLATFORM_ID) platformId: Object,
    @Inject(DOCUMENT) private document: Document,
    private ngZone: NgZone,
    private theme: ThemeService,
    private translation: TranslationService,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);

    if (this.isBrowser) {
      gsap.registerPlugin(ScrollTrigger);

      // Rafraîchir ScrollTrigger après chaque changement de thème ou de langue
      effect(() => {
        this.theme.isDarkTheme();
        const loaded = this.translation.isLoaded();
        if (loaded) {
          this.refresh();
        }
      });
    }
  }

  prefersReducedMotion(): boolean {
    if (!this.isBrowser || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  initSmoothScroll(): void {
    if (!this.isBrowser || this.initialized || this.prefersReducedMotion() || typeof ResizeObserver === 'undefined') {
      return;
    }
    this.initialized = true;

    this.ngZone.runOutsideAngular(() => {
      this.lenis = new Lenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      this.lenis.on('scroll', ScrollTrigger.update);

      this.tickerCallback = (time: number) => {
        this.lenis?.raf(time * 1000);
      };
      gsap.ticker.add(this.tickerCallback);
      gsap.ticker.lagSmoothing(0);

      // Navigation douce sur les ancres internes (clic gauche simple uniquement)
      this.anchorAbortController?.abort();
      this.anchorAbortController = new AbortController();
      this.document.addEventListener(
        'click',
        (event: MouseEvent) => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
          }
          const anchor = (event.target as HTMLElement | null)?.closest('a[href^="#"]') as HTMLAnchorElement | null;
          if (!anchor) return;
          const hash = anchor.getAttribute('href');
          if (!hash || hash === '#') return;

          let target: HTMLElement | null = null;
          try {
            target = this.document.querySelector(hash) as HTMLElement | null;
          } catch {
            return;
          }
          if (!target) return;

          event.preventDefault();
          this.lenis?.scrollTo(target, { offset: -70 });
        },
        { signal: this.anchorAbortController.signal },
      );

      // Recalcule les déclencheurs quand la hauteur de la page change (API, images)
      if (this.document.body) {
        this.resizeObserver = new ResizeObserver(() => {
          if (this.resizeDebounceTimer !== null) {
            clearTimeout(this.resizeDebounceTimer);
          }
          this.resizeDebounceTimer = setTimeout(() => {
            this.resizeDebounceTimer = null;
            this.refresh();
          }, 200);
        });
        this.resizeObserver.observe(this.document.body);
      }
    });
  }

  lock(): void {
    this.lenis?.stop();
  }

  unlock(): void {
    this.lenis?.start();
  }

  initScrollProgress(el: HTMLElement | null): void {
    if (!this.isBrowser || !el || typeof window.matchMedia !== 'function') return;
    this.scrollProgressTrigger?.kill();

    if (this.prefersReducedMotion()) {
      gsap.set(el, { scaleX: 1 });
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      gsap.set(el, { scaleX: 0, transformOrigin: 'left center' });
      const tween = gsap.to(el, {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: this.document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.15,
        },
      });
      this.scrollProgressTrigger = tween.scrollTrigger ?? null;
    });
  }

  scrollToTop(): void {
    if (!this.isBrowser) return;
    if (this.lenis) {
      this.lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  }

  refresh(): void {
    if (!this.isBrowser) return;
    this.ngZone.runOutsideAngular(() => {
      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    });
  }

  ngOnDestroy(): void {
    if (this.resizeDebounceTimer !== null) {
      clearTimeout(this.resizeDebounceTimer);
      this.resizeDebounceTimer = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    this.anchorAbortController?.abort();
    this.anchorAbortController = null;

    this.scrollProgressTrigger?.kill();
    this.scrollProgressTrigger = null;

    if (this.tickerCallback) {
      gsap.ticker.remove(this.tickerCallback);
      this.tickerCallback = null;
    }
    this.lenis?.destroy();
    this.lenis = null;
    this.initialized = false;
  }
}
