import {
  Component,
  OnInit,
  OnDestroy,
  ElementRef,
  NgZone,
  PLATFORM_ID,
  Inject,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RevealDirective } from '../../directives/reveal.directive';
import { TiltDirective } from '../../directives/tilt.directive';
import { ScrambleDirective } from '../../directives/scramble.directive';
import { TranslationService } from '../../services/translation.service';
import { ApiService } from '../../services/api.service';
import { MotionService } from '../../services/motion.service';

@Component({
  selector: 'app-company',
  standalone: true,
  imports: [CommonModule, RevealDirective, TiltDirective, ScrambleDirective],
  templateUrl: './company.html',
  styleUrl: './company.css',
})
export class Company implements OnInit, OnDestroy {
  experiences = signal<any[]>([]);
  settings = signal<any>({});
  services = signal<any[]>([]);
  testimonials = signal<any[]>([]);

  private readonly el: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly isBrowser: boolean;
  private ctx: gsap.Context | null = null;

  constructor(
    public translation: TranslationService,
    private apiService: ApiService,
    @Inject(PLATFORM_ID) platformId: Object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.apiService.getSettings().subscribe({
      next: (data) => this.settings.set(data),
      error: () => { },
    });
    this.apiService.getCompanyServices().subscribe({
      next: (data) => {
        const seen = new Set<string>();
        const cleaned = (Array.isArray(data) ? data : [])
          .filter((svc) => {
            const key = (svc?.title || '').trim().toLowerCase();
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .map((svc) => {
            const rawTags = (svc as { tags?: unknown }).tags;
            return {
              ...svc,
              tags: (Array.isArray(rawTags) ? rawTags : []).filter(
                (tag): tag is string =>
                  typeof tag === 'string' &&
                  tag.trim().length > 0 &&
                  tag.trim().length <= 28 &&
                  !/poste\s*:|entreprise\s*:/i.test(tag),
              ),
            };
          });
        this.services.set(cleaned);
        if (this.isBrowser && cleaned.length > 0) {
          requestAnimationFrame(() => {
            this.animateServices();
            this.motion.refresh();
          });
        }
      },
      error: () => { },
    });
    this.apiService.getTestimonials().subscribe({
      next: (data) => {
        this.testimonials.set(data);
        if (this.isBrowser) {
          requestAnimationFrame(() => this.motion.refresh());
        }
      },
      error: () => { },
    });
  }

  private animateServices(): void {
    if (this.motion.prefersReducedMotion() || typeof window.matchMedia !== 'function') {
      return;
    }

    const host = this.el.nativeElement;
    const grid = host.querySelector('.company-services-grid');
    const cards = grid ? (Array.from(grid.children) as HTMLElement[]) : [];
    if (!grid || cards.length === 0) return;

    this.ctx?.revert();
    gsap.registerPlugin(ScrollTrigger);

    this.ngZone.runOutsideAngular(() => {
      this.ctx = gsap.context(() => {
        gsap.fromTo(
          cards,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: this.motion.DURATION,
            stagger: this.motion.STAGGER,
            ease: this.motion.EASE,
            clearProps: 'transform',
            scrollTrigger: {
              trigger: grid,
              start: 'top 88%',
              once: true,
            },
          },
        );
      }, host);
    });
  }

  ngOnDestroy(): void {
    this.ctx?.revert();
    this.ctx = null;
  }
}
