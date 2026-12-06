import {
  Component,
  AfterViewInit,
  OnDestroy,
  ElementRef,
  NgZone,
  PLATFORM_ID,
  Inject,
  inject,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TranslationService } from '../../services/translation.service';
import { MotionService } from '../../services/motion.service';
import { FloatDirective } from '../../directives/float.directive';
import { ScrambleDirective } from '../../directives/scramble.directive';
import { MagneticDirective } from '../../directives/magnetic.directive';
import { LazyVideoDirective } from '../../directives/lazy-video.directive';
import { HERO_VIDEO_CONFIG } from '../../data/project-media.data';

@Component({
  selector: 'app-hero',
  imports: [FloatDirective, ScrambleDirective, MagneticDirective, LazyVideoDirective],
  templateUrl: './hero.html',
})
/**
 * Composant Hero Section
 * La première section visible : titre révélé mot par mot, photo en parallaxe,
 * badge « Disponible » pulsant et compteurs animés.
 */
export class Hero implements AfterViewInit, OnDestroy {
  private readonly el: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly isBrowser: boolean;
  private ctx: gsap.Context | null = null;
  private auroraObserver: IntersectionObserver | null = null;
  readonly heroVideo = HERO_VIDEO_CONFIG;
  heroVideoFailed = false;

  constructor(
    public translation: TranslationService,
    @Inject(PLATFORM_ID) platformId: Object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;

    const host = this.el.nativeElement;
    const stats = host.querySelectorAll<HTMLElement>('.stat-number');

    // Mode réduit ou environnement de test sans matchMedia : valeurs finales immédiates
    if (this.motion.prefersReducedMotion() || typeof window.matchMedia !== 'function') {
      stats.forEach((stat) => {
        const target = parseInt(stat.dataset['target'] || '0', 10);
        stat.textContent = `${target}+`;
      });
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    this.ngZone.runOutsideAngular(() => {
      this.ctx = gsap.context(() => {
        // 1. Titre révélé mot par mot avec masque
        const words = host.querySelectorAll('.hero-word');
        if (words.length > 0) {
          gsap.fromTo(
            words,
            { yPercent: 110, opacity: 0 },
            {
              yPercent: 0,
              opacity: 1,
              duration: this.motion.DURATION,
              stagger: this.motion.STAGGER,
              ease: this.motion.EASE,
              clearProps: 'transform',
              onStart: () => words.forEach((w) => w.setAttribute('data-revealed', 'true')),
            },
          );
        }

        // 2. Badge « Disponible » qui pulse (transform + opacity)
        const dot = host.querySelector('.badge-dot');
        if (dot) {
          gsap.to(dot, {
            scale: 1.35,
            opacity: 0.45,
            duration: 0.9,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        }

        // 2b. Aurore de fond (3 halos radial-gradient sans blur, en pause hors écran)
        const auroraTweens: gsap.core.Tween[] = [];
        const halos = host.querySelectorAll<HTMLElement>('.aurora-halo');
        halos.forEach((halo, idx) => {
          const dir = idx % 2 === 0 ? 1 : -1;
          auroraTweens.push(
            gsap.to(halo, {
              x: 36 * dir,
              y: -28 * dir,
              scale: 1.08,
              opacity: 0.34,
              duration: 8 + idx * 1.5,
              repeat: -1,
              yoyo: true,
              ease: 'sine.inOut',
            }),
          );
        });

        const section = host.querySelector('.hero-section');
        if (section && auroraTweens.length > 0 && typeof IntersectionObserver !== 'undefined') {
          this.auroraObserver = new IntersectionObserver(
            (entries) => {
              const visible = entries.some((e) => e.isIntersecting);
              auroraTweens.forEach((t) => (visible ? t.resume() : t.pause()));
            },
            { threshold: 0.05 },
          );
          this.auroraObserver.observe(section);
        }

        // 3. Parallaxe légère sur la photo de profil
        const imgBox = host.querySelector('.hero-img-container');
        if (imgBox && section) {
          gsap.to(imgBox, {
            y: -28,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top top',
              end: 'bottom top',
              scrub: 0.6,
            },
          });
        }

        // 4. Compteurs de 0 à la valeur finale à l'entrée dans l'écran
        const statsWrap = host.querySelector('.hero-stats');
        if (statsWrap && stats.length > 0) {
          stats.forEach((stat) => {
            const target = parseInt(stat.dataset['target'] || '0', 10);
            if (target <= 0) {
              stat.textContent = `${target}+`;
              return;
            }
            const counter = { val: 0 };
            gsap.to(counter, {
              val: target,
              duration: 0.85,
              ease: this.motion.EASE,
              scrollTrigger: {
                trigger: statsWrap,
                start: 'top 90%',
                once: true,
              },
              onUpdate: () => {
                stat.textContent = `${Math.round(counter.val)}+`;
              },
              onComplete: () => {
                stat.textContent = `${target}+`;
              },
            });
          });
        }
      }, host);
    });
  }

  ngOnDestroy(): void {
    this.auroraObserver?.disconnect();
    this.auroraObserver = null;
    this.ctx?.revert();
    this.ctx = null;
  }
}
