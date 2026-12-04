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
  selector: '[appMagnetic]',
  standalone: true,
})
export class MagneticDirective implements AfterViewInit, OnDestroy {
  /** Intensité du magnétisme (0.28 par défaut, plafonné à ±10 px). */
  appMagneticStrength = input<number>(0.28);

  private readonly el: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly isBrowser: boolean;
  private abortController: AbortController | null = null;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser || this.motion.prefersReducedMotion() || this.motion.isTouchDevice()) {
      return;
    }

    const host = this.el.nativeElement;
    this.abortController = new AbortController();
    const { signal } = this.abortController;

    this.ngZone.runOutsideAngular(() => {
      const xTo = gsap.quickTo(host, 'x', { duration: 0.35, ease: this.motion.EASE });
      const yTo = gsap.quickTo(host, 'y', { duration: 0.35, ease: this.motion.EASE });

      host.addEventListener(
        'mousemove',
        (e: MouseEvent) => {
          const rect = host.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return;

          const strength = this.appMagneticStrength();
          const dx = Math.max(-10, Math.min(10, (e.clientX - (rect.left + rect.width / 2)) * strength));
          const dy = Math.max(-10, Math.min(10, (e.clientY - (rect.top + rect.height / 2)) * strength));
          xTo(dx);
          yTo(dy);
        },
        { passive: true, signal },
      );

      host.addEventListener(
        'mouseleave',
        () => {
          xTo(0);
          yTo(0);
        },
        { passive: true, signal },
      );
    });
  }

  ngOnDestroy(): void {
    this.abortController?.abort();
    this.abortController = null;
    if (this.isBrowser) {
      gsap.killTweensOf(this.el.nativeElement);
    }
  }
}
