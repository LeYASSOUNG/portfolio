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

const FALLBACK_SKILLS = [
  { id: 1, name: 'Angular / TypeScript', level: 90, category: 'Frontend' },
  { id: 2, name: 'Laravel / PHP', level: 85, category: 'Backend' },
  { id: 3, name: 'HTML5 / CSS3', level: 92, category: 'Frontend' },
  { id: 4, name: 'PostgreSQL / MySQL', level: 82, category: 'Database' },
  { id: 5, name: 'Node.js / Express', level: 78, category: 'Backend' },
  { id: 6, name: 'Git / CI-CD', level: 84, category: 'DevOps' },
];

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
        const list = Array.isArray(data) && data.length > 0 ? data : FALLBACK_SKILLS;
        this.skills.set(list);
        if (this.isBrowser) {
          requestAnimationFrame(() => {
            this.animateSkillBars();
            this.motion.refresh();
          });
        }
      },
      error: () => {
        this.skills.set(FALLBACK_SKILLS);
        if (this.isBrowser) {
          requestAnimationFrame(() => {
            this.animateSkillBars();
            this.motion.refresh();
          });
        }
      },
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
      const inViewNow = container.getBoundingClientRect().top <= window.innerHeight * 0.92;
      const scrollTrigger = inViewNow
        ? undefined
        : {
            trigger: container,
            start: 'top 92%',
            once: true,
          };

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
              ...(scrollTrigger ? { scrollTrigger } : {}),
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
              ...(scrollTrigger ? { scrollTrigger } : {}),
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
            ...(scrollTrigger ? { scrollTrigger } : {}),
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

  getSkillTone(category: string): string {
    const cat = category?.toLowerCase() || '';
    if (cat.includes('front')) return 'tone-blue';
    if (cat.includes('back')) return 'tone-green';
    if (cat.includes('donn') || cat.includes('database')) return 'tone-cyan';
    if (cat.includes('outil') || cat.includes('devops')) return 'tone-purple';
    if (cat.includes('ui') || cat.includes('ux') || cat.includes('design')) return 'tone-yellow';
    return 'tone-blue';
  }

  getSkillIcon(name: string, category: string): string {
    const n = (name || '').toLowerCase();
    if (n.includes('angular')) return 'fab fa-angular';
    if (n.includes('react')) return 'fab fa-react';
    if (n.includes('vue') || n.includes('nuxt')) return 'fab fa-vuejs';
    if (n.includes('laravel')) return 'fab fa-laravel';
    if (n.includes('php')) return 'fab fa-php';
    if (n.includes('java') && !n.includes('javascript')) return 'fab fa-java';
    if (n.includes('node') || n.includes('express')) return 'fab fa-node-js';
    if (n.includes('typescript')) return 'fas fa-code';
    if (n.includes('javascript')) return 'fab fa-js-square';
    if (n.includes('html')) return 'fab fa-html5';
    if (n.includes('css') || n.includes('tailwind')) return 'fab fa-css3-alt';
    if (n.includes('docker')) return 'fab fa-docker';
    if (n.includes('git')) return 'fab fa-git-alt';
    if (n.includes('sql') || n.includes('mongo') || n.includes('base')) return 'fas fa-database';
    const cat = (category || '').toLowerCase();
    if (cat.includes('front')) return 'fas fa-code';
    if (cat.includes('back')) return 'fas fa-server';
    if (cat.includes('donn') || cat.includes('database')) return 'fas fa-database';
    if (cat.includes('outil') || cat.includes('devops')) return 'fas fa-cogs';
    return 'fas fa-layer-group';
  }

  ngOnDestroy(): void {
    this.ctx?.revert();
    this.ctx = null;
  }
}
