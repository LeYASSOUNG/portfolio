import { Injectable, Inject, InjectionToken, PLATFORM_ID, NgZone, OnDestroy, effect, inject } from '@angular/core';
import { isPlatformBrowser, DOCUMENT } from '@angular/common';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ThemeService } from './theme.service';
import { TranslationService } from './translation.service';

type LenisOptions = ConstructorParameters<typeof Lenis>[0];

/** Fabrique de Lenis (remplaçable dans les tests, sans dépendre d'un mock de module). */
export const LENIS_FACTORY = new InjectionToken<(options: LenisOptions) => Lenis>('LENIS_FACTORY', {
  providedIn: 'root',
  factory: () => (options: LenisOptions) => new Lenis(options),
});

@Injectable({
  providedIn: 'root',
})
export class MotionService implements OnDestroy {
  readonly EASE = 'power3.out';
  readonly DURATION = 0.75;
  readonly STAGGER = 0.08;

  private readonly createLenis = inject(LENIS_FACTORY);
  private readonly isBrowser: boolean;
  private lenis: Lenis | null = null;
  private tickerCallback: ((time: number) => void) | null = null;
  private scrollProgressTrigger: ScrollTrigger | null = null;
  private anchorAbortController: AbortController | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private resizeDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private visibilityAbortController: AbortController | null = null;
  private velocityListeners = new Set<(velocity: number) => void>();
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

      // Mettre en pause les boucles GSAP quand l'onglet est masqué
      this.visibilityAbortController = new AbortController();
      this.document.addEventListener(
        'visibilitychange',
        () => {
          if (this.document.hidden) {
            gsap.globalTimeline.pause();
          } else {
            gsap.globalTimeline.resume();
          }
        },
        { signal: this.visibilityAbortController.signal },
      );
    }
  }

  prefersReducedMotion(): boolean {
    if (!this.isBrowser || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  isTouchDevice(): boolean {
    if (!this.isBrowser || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(hover: none), (pointer: coarse)').matches;
  }

  onScrollVelocity(listener: (velocity: number) => void): () => void {
    this.velocityListeners.add(listener);
    return () => {
      this.velocityListeners.delete(listener);
    };
  }

  initSmoothScroll(): void {
    if (!this.isBrowser || this.initialized || this.prefersReducedMotion() || this.isTouchDevice() || typeof ResizeObserver === 'undefined') {
      return;
    }
    this.initialized = true;

    this.ngZone.runOutsideAngular(() => {
      this.lenis = this.createLenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      this.lenis.on('scroll', (e: { velocity?: number }) => {
        ScrollTrigger.update();
        if (typeof e?.velocity === 'number') {
          this.velocityListeners.forEach((cb) => cb(e.velocity as number));
        }
      });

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
          this.scrollTo(target);
        },
        { signal: this.anchorAbortController.signal },
      );
    });
  }

  /**
   * Observe la hauteur de la page (debounce 200 ms) et recalcule les déclencheurs
   * ScrollTrigger. Actif même avec prefers-reduced-motion. Idempotent.
   */
  observePageHeight(): void {
    if (!this.isBrowser || this.resizeObserver || typeof ResizeObserver === 'undefined' || !this.document.body) {
      return;
    }

    this.ngZone.runOutsideAngular(() => {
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
    });
  }

  /** Bloque le scroll (Lenis + classe no-scroll sur <html>, valable aussi en reduced-motion). */
  lock(): void {
    this.lenis?.stop();
    if (this.isBrowser) {
      this.document.documentElement.classList.add('no-scroll');
    }
  }

  unlock(): void {
    this.lenis?.start();
    if (this.isBrowser) {
      this.document.documentElement.classList.remove('no-scroll');
    }
  }

  /** Défile vers une cible (Lenis si actif, sinon scroll natif). */
  scrollTo(target: HTMLElement | string | number, offset?: number): void {
    if (!this.isBrowser) return;

    const resolvedOffset = offset ?? (typeof target === 'number' ? 0 : -70);

    if (this.lenis) {
      this.lenis.scrollTo(target, { offset: resolvedOffset });
      return;
    }

    let top: number | null = null;
    if (typeof target === 'number') {
      top = target + resolvedOffset;
    } else {
      let el: HTMLElement | null = null;
      if (typeof target === 'string') {
        try {
          el = this.document.querySelector(target) as HTMLElement | null;
        } catch {
          el = null;
        }
      } else {
        el = target;
      }
      if (el) {
        top = el.getBoundingClientRect().top + window.scrollY + resolvedOffset;
      }
    }

    if (top !== null) {
      window.scrollTo({ top: Math.max(0, top), behavior: this.prefersReducedMotion() ? 'auto' : 'smooth' });
    }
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

    this.visibilityAbortController?.abort();
    this.visibilityAbortController = null;

    this.velocityListeners.clear();

    this.scrollProgressTrigger?.kill();
    this.scrollProgressTrigger = null;

    if (this.tickerCallback) {
      gsap.ticker.remove(this.tickerCallback);
      this.tickerCallback = null;
    }
    this.lenis?.destroy();
    this.lenis = null;
    this.initialized = false;

    if (this.isBrowser) {
      this.document.documentElement.classList.remove('no-scroll');
      if (gsap.globalTimeline.paused()) {
        gsap.globalTimeline.resume();
      }
    }
  }
}
