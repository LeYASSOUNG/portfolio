import { Component, HostListener, Inject, PLATFORM_ID, AfterViewInit, OnInit, OnDestroy, NgZone, DestroyRef, inject, signal } from '@angular/core';
import { Router, NavigationEnd, RouterOutlet } from '@angular/router';
import { isPlatformBrowser, DOCUMENT } from '@angular/common';
import { Title, Meta } from '@angular/platform-browser';
import gsap from 'gsap';
import { Navbar } from './components/navbar/navbar';
import { Footer } from './components/footer/footer';
import { Chatbot } from './components/chatbot/chatbot';
import { CommandPalette } from './components/command-palette/command-palette';
import { ApiService } from './services/api.service';
import { MotionService } from './services/motion.service';
import { HERO_VIDEO_CONFIG } from './data/project-media.data';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar, Footer, Chatbot, CommandPalette],
  templateUrl: './app.html',
})
/**
 * Composant racine de l'application.
 * Gère la structure principale et les effets globaux (Curseur dynamique, Scroll Indicator, Animations d'apparition).
 */
export class App implements AfterViewInit, OnInit, OnDestroy {
  /**
   * Vérifie si la page actuelle nécessite de masquer la navbar globale et le footer.
   * Utilisé pour les pages standalone (CV, Login, Admin).
   */
  get hideLayout(): boolean {
    const url = this.router.url;
    return url.includes('/cv') || url.includes('/login') || url.includes('/admin');
  }

  get isAdminRoute(): boolean {
    const url = this.router.url;
    return url.includes('/login') || url.includes('/admin');
  }

  // --- GESTION DU CURSEUR ET DU SCROLL ---
  private mx = 0; // Position X cible de la souris
  private my = 0; // Position Y cible de la souris

  private cx = 0; // Position X actuelle du curseur fluide (interpolation)
  private cy = 0; // Position Y actuelle du curseur fluide (interpolation)
  private isMagnetic = false;
  private magneticTarget: HTMLElement | null = null;

  private cursorTicker: (() => void) | null = null;
  private isBrowser: boolean; // Flag pour éviter les erreurs de DOM sur le serveur (SSR)

  /** Stocke les AbortControllers pour nettoyer les event listeners entre navigations */
  private interactionAbortController: AbortController | null = null;
  private windowAbortController: AbortController | null = null;
  
  // PWA Install Prompt
  deferredPrompt: any = null;
  showInstallBanner = false;
  showPreloader = signal(false);
  readonly heroVideo = HERO_VIDEO_CONFIG;
  heroVideoFailed = false;

  private destroyRef = inject(DestroyRef);
  private motion = inject(MotionService);
  private hasNavigatedOnce = false;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    @Inject(DOCUMENT) private document: Document,
    private router: Router,
    private titleService: Title,
    private metaService: Meta,
    private apiService: ApiService,
    private ngZone: NgZone
  ) {
    // Vérifie si l'application s'exécute dans un navigateur web (évite les erreurs en cas de Server-Side Rendering)
    this.isBrowser = isPlatformBrowser(this.platformId);

    // Réinitialise les observateurs d'animations à chaque changement de page
    // (Angular étant une SPA, les nouveaux éléments DOM du router-outlet doivent être scannés)
    if (this.isBrowser) {
      this.router.events.pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      ).subscribe((event) => {
        // Tracking Analytics
        this.apiService.trackView(event.urlAfterRedirects).subscribe({ error: () => {} });
        
        // Transition de route GSAP (transform + opacity uniquement)
        const mainEl = this.document.getElementById('main-content');
        if (this.hasNavigatedOnce) {
          if (!event.urlAfterRedirects.includes('#')) {
            this.motion.scrollToTop();
          }
          if (mainEl && !this.motion.prefersReducedMotion()) {
            this.ngZone.runOutsideAngular(() => {
              gsap.fromTo(
                mainEl,
                { opacity: 0, y: 12 },
                { opacity: 1, y: 0, duration: 0.6, ease: this.motion.EASE, clearProps: 'transform' },
              );
            });
          }
        }
        this.hasNavigatedOnce = true;

        // Petit délai pour laisser le temps au DOM de s'injecter
        setTimeout(() => {
          this.setupInteractions(); // Réattache le curseur magnétique aux nouveaux éléments
          this.motion.refresh();
        }, 150);
      });
    }
  }

  ngOnInit() {
    if (this.isBrowser) {
      this.apiService.getSettings().subscribe({
        next: (settings) => {
          if (settings.seo_title) {
            this.titleService.setTitle(settings.seo_title);
          }
          if (settings.seo_description) {
            this.metaService.updateTag({ name: 'description', content: settings.seo_description });
          }
          if (settings.seo_keywords) {
            this.metaService.updateTag({ name: 'keywords', content: settings.seo_keywords });
          }

          // --- INJECTION DU THÈME DYNAMIQUE ---
          if (settings.theme_primary) {
            document.body.style.setProperty('--primary', settings.theme_primary);
          }
          if (settings.theme_secondary) {
            document.body.style.setProperty('--secondary', settings.theme_secondary);
          }
        },
        error: () => {},
      });
    }
  }

  /**
   * Méthode appelée après l'initialisation complète de la vue du composant.
   * On y place toute la logique interagissant avec le DOM natif.
   */
  ngAfterViewInit() {
    if (!this.isBrowser) return;

    const body = this.document.body;
    body.classList.add('js-ready');

    this.motion.observePageHeight();
    this.motion.initSmoothScroll();
    this.motion.initScrollProgress(this.document.getElementById('scrollIndicator'));
    this.runPreloader();

    const skipCustomCursor =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: none), (pointer: coarse), (prefers-reduced-motion: reduce)').matches;
    if (!skipCustomCursor) {
      this.initCursor();
      this.setupInteractions();
    }
    this.setupWindowListeners(!skipCustomCursor);
  }

  private runPreloader() {
    if (!this.isBrowser || this.hideLayout || this.motion.prefersReducedMotion() || this.motion.isTouchDevice()) return;

    try {
      if (sessionStorage.getItem('yd_preloader_seen') === '1') return;
      sessionStorage.setItem('yd_preloader_seen', '1');
    } catch {
      // sessionStorage indisponible (navigation privée stricte) : on joue une fois
    }

    this.showPreloader.set(true);
    this.motion.lock();

    requestAnimationFrame(() => {
      const el = this.document.getElementById('sitePreloader');
      if (!el) {
        this.showPreloader.set(false);
        this.motion.unlock();
        return;
      }
      const monogram = el.querySelector('.preloader-monogram');
      const bar = el.querySelector('.preloader-bar');

      this.ngZone.runOutsideAngular(() => {
        const tl = gsap.timeline({
          defaults: { ease: this.motion.EASE },
          onComplete: () =>
            this.ngZone.run(() => {
              this.showPreloader.set(false);
              this.motion.unlock();
            }),
        });
        if (monogram) {
          tl.fromTo(monogram, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45 });
        }
        if (bar) {
          tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 0.45 }, '-=0.25');
        }
        tl.to(el, { opacity: 0, duration: 0.45, delay: 0.1 });
      });
    });
  }

  private magneticX = 0;
  private magneticY = 0;

  private initCursor() {
    const cur = this.document.getElementById('cursor');
    const dot = this.document.getElementById('cursorDot');

    const steps = () => {
      const targetX = this.isMagnetic ? this.magneticX : this.mx;
      const targetY = this.isMagnetic ? this.magneticY : this.my;
      const ease = this.isMagnetic ? 0.2 : 0.15;

      const dx = targetX - this.cx;
      const dy = targetY - this.cy;

      // Évite les écritures DOM inutiles quand le curseur est immobile
      if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
        this.cx += dx * ease;
        this.cy += dy * ease;
        if (cur) {
          cur.style.left = this.cx + 'px';
          cur.style.top = this.cy + 'px';
        }
      }
      if (dot) {
        dot.style.left = this.mx + 'px';
        dot.style.top = this.my + 'px';
      }
    };

    if (cur || dot) {
      this.cursorTicker = steps;
      this.ngZone.runOutsideAngular(() => {
        gsap.ticker.add(steps);
      });
    }
  }

  /**
   * Configure les interactions du curseur magnétique.
   * Utilise un AbortController pour nettoyer les anciens listeners avant d'en ajouter de nouveaux,
   * évitant ainsi l'accumulation de listeners à chaque navigation.
   */
  private setupInteractions() {
    // Nettoyer les anciens listeners avant d'en ajouter de nouveaux
    if (this.interactionAbortController) {
      this.interactionAbortController.abort();
    }
    this.interactionAbortController = new AbortController();
    const { signal } = this.interactionAbortController;

    const cur = this.document.getElementById('cursor');
    const hoverElements = this.document.querySelectorAll('a, button, .interactive, .magnetic');
    hoverElements.forEach((el) => {
      const htmlEl = el as HTMLElement;

      htmlEl.addEventListener('mouseenter', () => {
        cur?.classList.add('hovered');
        if (htmlEl.classList.contains('magnetic') || htmlEl.tagName === 'A' || htmlEl.tagName === 'BUTTON') {
          const rect = htmlEl.getBoundingClientRect();
          this.magneticX = rect.left + rect.width / 2;
          this.magneticY = rect.top + rect.height / 2;
          this.isMagnetic = true;
          this.magneticTarget = htmlEl;
          cur?.classList.add('magnetic-active');
        }
      }, { signal });

      htmlEl.addEventListener('mouseleave', () => {
        cur?.classList.remove('hovered');
        this.isMagnetic = false;
        this.magneticTarget = null;
        cur?.classList.remove('magnetic-active');
      }, { signal });
    });
  }

  /**
   * Enregistre les listeners haute fréquence (mousemove) en dehors de NgZone
   * pour éviter de déclencher le change detection à chaque événement.
   */
  private setupWindowListeners(trackMouse = true) {
    if (!this.isBrowser || !trackMouse) return;

    if (this.windowAbortController) {
      this.windowAbortController.abort();
    }
    this.windowAbortController = new AbortController();
    const { signal } = this.windowAbortController;

    this.ngZone.runOutsideAngular(() => {
      window.addEventListener('mousemove', (e: MouseEvent) => {
        this.mx = e.clientX;
        this.my = e.clientY;
      }, { passive: true, signal });
    });
  }

  // --- GESTION DE LA PWA ---
  @HostListener('window:beforeinstallprompt', ['$event'])
  onBeforeInstallPrompt(e: Event) {
    // Empêcher l'affichage automatique du prompt
    e.preventDefault();
    // Sauvegarder l'événement pour le déclencher plus tard
    this.deferredPrompt = e;
    // Afficher la bannière
    this.showInstallBanner = true;
  }

  installPwa() {
    this.showInstallBanner = false;
    if (this.deferredPrompt) {
      this.deferredPrompt.prompt();
      this.deferredPrompt.userChoice.then((choiceResult: any) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('L\'utilisateur a accepté l\'installation de la PWA');
        }
        this.deferredPrompt = null;
      });
    }
  }

  dismissInstall() {
    this.showInstallBanner = false;
  }

  /**
   * Annule la boucle d'animation du curseur et les listeners pour éviter les fuites mémoire.
   */
  ngOnDestroy() {
    if (this.cursorTicker) {
      gsap.ticker.remove(this.cursorTicker);
      this.cursorTicker = null;
    }
    // Nettoyage des event listeners du curseur magnétique
    if (this.interactionAbortController) {
      this.interactionAbortController.abort();
      this.interactionAbortController = null;
    }
    if (this.windowAbortController) {
      this.windowAbortController.abort();
      this.windowAbortController = null;
    }
  }
}
