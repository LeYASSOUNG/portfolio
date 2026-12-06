import {
  Directive,
  ElementRef,
  AfterViewInit,
  OnDestroy,
  NgZone,
  PLATFORM_ID,
  Inject,
  input,
  inject,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MotionService } from '../services/motion.service';

@Directive({
  selector: '[appReveal]',
  standalone: true,
})
export class RevealDirective implements AfterViewInit, OnDestroy {
  /** 'self' (défaut) anime l'élément hôte ; 'children' anime ses enfants directs en cascade. */
  appReveal = input<'' | 'self' | 'children'>('self');
  appRevealDelay = input<number>(0);
  appRevealStagger = input<number | null>(null);
  appRevealY = input<number>(24);

  private readonly el: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly isBrowser: boolean;
  private ctx: gsap.Context | null = null;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;

    const host = this.el.nativeElement;
    const mode = this.appReveal() === 'children' ? 'children' : 'self';
    const targets: HTMLElement[] =
      mode === 'children'
        ? (Array.from(host.children) as HTMLElement[])
        : [host];

    if (targets.length === 0) {
      host.setAttribute('data-revealed', 'true');
      return;
    }

    if (this.motion.prefersReducedMotion()) {
      host.setAttribute('data-revealed', 'true');
      gsap.set(targets, { opacity: 1, y: 0 });
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    const staggerVal = this.appRevealStagger() ?? this.motion.STAGGER;

    this.ngZone.runOutsideAngular(() => {
      this.ctx = gsap.context(() => {
        gsap.fromTo(
          targets,
          { opacity: 0, y: this.appRevealY() },
          {
            opacity: 1,
            y: 0,
            duration: this.motion.DURATION,
            delay: this.appRevealDelay(),
            stagger: mode === 'children' ? staggerVal : 0,
            ease: this.motion.EASE,
            clearProps: 'transform',
            onStart: () => host.setAttribute('data-revealed', 'true'),
            scrollTrigger: {
              trigger: host,
              start: 'top 88%',
              once: true,
              onEnter: () => host.setAttribute('data-revealed', 'true'),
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
