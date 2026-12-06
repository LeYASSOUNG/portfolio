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
  selector: '[appTilt]',
  standalone: true,
})
export class TiltDirective implements AfterViewInit, OnDestroy {
  /** Inclinaison maximale en degrés (6° par défaut). */
  appTiltMax = input<number>(6);
  /** Active l'effet spotlight suivant le curseur via --tilt-x / --tilt-y. */
  appTiltSpotlight = input<boolean>(true);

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
      gsap.set(host, { transformPerspective: 900, rotationX: 0, rotationY: 0 });
      const rotX = gsap.quickTo(host, 'rotationX', { duration: 0.35, ease: this.motion.EASE });
      const rotY = gsap.quickTo(host, 'rotationY', { duration: 0.35, ease: this.motion.EASE });

      if (this.appTiltSpotlight()) {
        host.classList.add('tilt-spotlight');
      }

      host.addEventListener(
        'mousemove',
        (e: MouseEvent) => {
          const rect = host.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return;

          const px = (e.clientX - rect.left) / rect.width;
          const py = (e.clientY - rect.top) / rect.height;
          const max = this.appTiltMax();

          rotX((0.5 - py) * 2 * max);
          rotY((px - 0.5) * 2 * max);

          if (this.appTiltSpotlight()) {
            host.style.setProperty('--tilt-x', `${(px * 100).toFixed(1)}%`);
            host.style.setProperty('--tilt-y', `${(py * 100).toFixed(1)}%`);
            host.style.setProperty('--tilt-opacity', '1');
          }
        },
        { passive: true, signal },
      );

      host.addEventListener(
        'mouseleave',
        () => {
          rotX(0);
          rotY(0);
          if (this.appTiltSpotlight()) {
            host.style.setProperty('--tilt-opacity', '0');
          }
        },
        { passive: true, signal },
      );
    });
  }

  ngOnDestroy(): void {
    this.abortController?.abort();
    this.abortController = null;
    if (this.isBrowser) {
      const host = this.el.nativeElement;
      gsap.killTweensOf(host);
      host.classList.remove('tilt-spotlight');
      host.style.removeProperty('--tilt-x');
      host.style.removeProperty('--tilt-y');
      host.style.removeProperty('--tilt-opacity');
    }
  }
}
