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
import { MotionService } from '../services/motion.service';

@Directive({
  selector: '[appFloat]',
  standalone: true,
})
export class FloatDirective implements AfterViewInit, OnDestroy {
  /** Amplitude verticale en pixels (±8 px par défaut). */
  appFloatY = input<number>(8);
  /** Amplitude de rotation en degrés (±1° par défaut). */
  appFloatRotate = input<number>(1);
  /** Durée d'un aller en secondes (aléatoire entre 4 et 6 s par défaut). */
  appFloatDuration = input<number | null>(null);

  private readonly el: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly isBrowser: boolean;
  private ctx: gsap.Context | null = null;
  private tween: gsap.core.Tween | null = null;
  private observer: IntersectionObserver | null = null;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser || this.motion.prefersReducedMotion()) return;

    const host = this.el.nativeElement;
    const duration = this.appFloatDuration() ?? 4 + Math.random() * 2;
    const yAmp = this.appFloatY();
    const rotAmp = this.appFloatRotate();
    const dir = Math.random() > 0.5 ? 1 : -1;

    this.ngZone.runOutsideAngular(() => {
      this.ctx = gsap.context(() => {
        this.tween = gsap.fromTo(
          host,
          { y: -yAmp * dir, rotation: -rotAmp * dir },
          {
            y: yAmp * dir,
            rotation: rotAmp * dir,
            duration,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            delay: Math.random() * 0.8,
          },
        );
      }, host);

      if (typeof IntersectionObserver !== 'undefined') {
        this.observer = new IntersectionObserver(
          (entries) => {
            const visible = entries.some((e) => e.isIntersecting);
            if (visible) {
              this.tween?.resume();
            } else {
              this.tween?.pause();
            }
          },
          { threshold: 0.05 },
        );
        this.observer.observe(host);
      }
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.tween = null;
    this.ctx?.revert();
    this.ctx = null;
  }
}
