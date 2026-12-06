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
  effect,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MotionService } from '../services/motion.service';

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

@Directive({
  selector: '[appScramble]',
  standalone: true,
})
export class ScrambleDirective implements AfterViewInit, OnDestroy {
  /** Texte final à décoder (recommandé pour suivre le switch FR/EN). */
  appScramble = input<string>('');
  /** Durée de décodage en secondes. */
  appScrambleDuration = input<number>(0.75);

  private readonly el: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly isBrowser: boolean;
  private ctx: gsap.Context | null = null;
  private initialized = false;
  private hasPlayedOnce = false;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);

    effect(() => {
      const explicitText = this.appScramble();
      if (!this.isBrowser || !this.initialized) return;
      const target = explicitText || (this.el.nativeElement.textContent ?? '').trim();
      if (!target) return;

      this.el.nativeElement.setAttribute('aria-label', target);
      if (this.hasPlayedOnce) {
        this.runScramble(target);
      }
    });
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;

    const host = this.el.nativeElement;
    const targetText = (this.appScramble() || host.textContent || '').trim();
    if (!targetText) return;

    host.setAttribute('aria-label', targetText);
    this.initialized = true;

    if (this.motion.prefersReducedMotion()) {
      host.textContent = targetText;
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    this.ngZone.runOutsideAngular(() => {
      this.ctx = gsap.context(() => {
        ScrollTrigger.create({
          trigger: host,
          start: 'top 90%',
          once: true,
          onEnter: () => {
            this.hasPlayedOnce = true;
            this.runScramble(this.appScramble() || targetText);
          },
        });
      }, host);
    });
  }

  private runScramble(finalText: string): void {
    const host = this.el.nativeElement;
    if (this.motion.prefersReducedMotion()) {
      host.textContent = finalText;
      return;
    }

    const state = { progress: 0 };
    const len = finalText.length;

    this.ngZone.runOutsideAngular(() => {
      gsap.killTweensOf(state);
      gsap.to(state, {
        progress: 1,
        duration: this.appScrambleDuration(),
        ease: this.motion.EASE,
        onUpdate: () => {
          const revealed = Math.floor(state.progress * len);
          let out = '';
          for (let i = 0; i < len; i++) {
            const ch = finalText[i];
            if (ch === ' ' || i < revealed) {
              out += ch;
            } else {
              out += SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0];
            }
          }
          host.textContent = out;
        },
        onComplete: () => {
          host.textContent = finalText;
        },
      });
    });
  }

  ngOnDestroy(): void {
    this.ctx?.revert();
    this.ctx = null;
  }
}
