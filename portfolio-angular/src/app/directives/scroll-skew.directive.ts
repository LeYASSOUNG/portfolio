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
  selector: '[appScrollSkew]',
  standalone: true,
})
export class ScrollSkewDirective implements AfterViewInit, OnDestroy {
  /** Inclinaison maximale en degrés (2° par défaut). */
  appScrollSkewMax = input<number>(2);

  private readonly el: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly isBrowser: boolean;
  private unsubscribe: (() => void) | null = null;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser || this.motion.prefersReducedMotion() || this.motion.isTouchDevice()) {
      return;
    }

    const host = this.el.nativeElement;

    this.ngZone.runOutsideAngular(() => {
      const skewTo = gsap.quickTo(host, 'skewY', { duration: 0.25, ease: this.motion.EASE });

      this.unsubscribe = this.motion.onScrollVelocity((velocity: number) => {
        const max = this.appScrollSkewMax();
        const clamped = Math.max(-max, Math.min(max, velocity * 0.12));
        skewTo(clamped);
        gsap.to(host, {
          skewY: 0,
          duration: 0.35,
          delay: 0.15,
          ease: this.motion.EASE,
          overwrite: true,
        });
      });
    });
  }

  ngOnDestroy(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    if (this.isBrowser) {
      gsap.killTweensOf(this.el.nativeElement);
    }
  }
}
