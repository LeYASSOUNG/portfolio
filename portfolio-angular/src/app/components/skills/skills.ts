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
import { NgClass, isPlatformBrowser } from '@angular/common';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TranslationService } from '../../services/translation.service';
import { ApiService } from '../../services/api.service';
import { MotionService } from '../../services/motion.service';
import { RevealDirective } from '../../directives/reveal.directive';
import { FloatDirective } from '../../directives/float.directive';
import { ScrambleDirective } from '../../directives/scramble.directive';

@Component({
  selector: 'app-skills',
  imports: [NgClass, RevealDirective, FloatDirective, ScrambleDirective],
  templateUrl: './skills.html',
  styleUrl: './skills.css',
})
export class Skills implements OnInit, OnDestroy {
  skills = signal<any[]>([]);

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
    this.apiService.getSkills().subscribe({
      next: (data) => {
        this.skills.set(data);
        if (this.isBrowser && data.length > 0) {
          requestAnimationFrame(() => {
            this.animateSkillBars();
            this.motion.refresh();
          });
        }
      },
      error: () => {},
    });
  }

  private animateSkillBars(): void {
    if (this.motion.prefersReducedMotion() || typeof window.matchMedia !== 'function') {
      return;
    }

    const host = this.el.nativeElement;
    const container = host.querySelector('.skill-cards-container');
    if (!container) return;

    this.ctx?.revert();
    gsap.registerPlugin(ScrollTrigger);

    this.ngZone.runOutsideAngular(() => {
      this.ctx = gsap.context(() => {
        const cards = container.querySelectorAll('.skill-glass-card');
        const fills = container.querySelectorAll('.progress-fill');
        const pcts = container.querySelectorAll('.skill-pct');

        if (cards.length > 0) {
          gsap.fromTo(
            cards,
            { opacity: 0, y: 20 },
            {
              opacity: 1,
              y: 0,
              duration: this.motion.DURATION,
              stagger: this.motion.STAGGER,
              ease: this.motion.EASE,
              clearProps: 'transform',
              scrollTrigger: {
                trigger: container,
                start: 'top 88%',
                once: true,
              },
            },
          );
        }

        if (fills.length > 0) {
          gsap.fromTo(
            fills,
            { scaleX: 0, transformOrigin: 'left center' },
            {
              scaleX: 1,
              duration: 0.85,
              stagger: this.motion.STAGGER,
              ease: this.motion.EASE,
              scrollTrigger: {
                trigger: container,
                start: 'top 88%',
                once: true,
              },
            },
          );
        }

        pcts.forEach((pctEl, idx) => {
          const htmlEl = pctEl as HTMLElement;
          const level = parseInt(htmlEl.dataset['level'] || '0', 10);
          const counter = { val: 0 };
          gsap.to(counter, {
            val: level,
            duration: 0.85,
            delay: idx * this.motion.STAGGER,
            ease: this.motion.EASE,
            scrollTrigger: {
              trigger: container,
              start: 'top 88%',
              once: true,
            },
            onUpdate: () => {
              htmlEl.textContent = `${Math.round(counter.val)}%`;
            },
          });
        });
      }, host);
    });
  }

  getCategoryColor(category: string): string {
    const cat = category?.toLowerCase() || '';
    if (cat.includes('front')) return 'fill-blue';
    if (cat.includes('back')) return 'fill-green';
    if (cat.includes('donn') || cat.includes('database')) return 'fill-cyan';
    if (cat.includes('outil') || cat.includes('devops')) return 'fill-purple';
    if (cat.includes('ui') || cat.includes('ux') || cat.includes('design')) return 'fill-yellow';
    return 'fill-blue';
  }

  ngOnDestroy(): void {
    this.ctx?.revert();
    this.ctx = null;
  }
}
