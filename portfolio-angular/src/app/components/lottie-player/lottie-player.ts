import {
  Component,
  AfterViewInit,
  OnDestroy,
  ElementRef,
  NgZone,
  PLATFORM_ID,
  Inject,
  input,
  signal,
  inject,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MotionService } from '../../services/motion.service';

interface DotLottieInstance {
  destroy?: () => void;
  addEventListener?: (event: string, cb: () => void) => void;
}

@Component({
  selector: 'app-lottie-player',
  standalone: true,
  template: `
    <span class="lottie-wrap" [style.width.px]="size()" [style.height.px]="size()" [attr.aria-label]="ariaLabel()">
      @if (useFallback()) {
        <i [class]="fallbackIcon()" aria-hidden="true"></i>
      } @else {
        <canvas #canvasEl [attr.width]="size()" [attr.height]="size()" aria-hidden="true"></canvas>
      }
    </span>
  `,
  styles: [
    `
      .lottie-wrap {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      canvas {
        width: 100%;
        height: 100%;
        display: block;
      }
    `,
  ],
})
export class LottiePlayer implements AfterViewInit, OnDestroy {
  src = input.required<string>();
  enabled = input<boolean>(true);
  loop = input<boolean>(false);
  autoplay = input<boolean>(true);
  size = input<number>(28);
  fallbackIcon = input<string>('fas fa-check');
  ariaLabel = input<string>('');

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvasEl');
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly isBrowser: boolean;

  private instance: DotLottieInstance | null = null;
  private destroyed = false;

  readonly useFallback = signal(false);

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
    if (!this.isBrowser) {
      this.useFallback.set(true);
    }
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser || !this.enabled() || this.motion.prefersReducedMotion()) {
      this.useFallback.set(true);
      return;
    }

    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) {
      this.useFallback.set(true);
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      void import('@lottiefiles/dotlottie-web')
        .then(({ DotLottie }) => {
          if (this.destroyed) return;
          const player = new DotLottie({
            canvas,
            src: this.src(),
            loop: this.loop(),
            autoplay: this.autoplay(),
          }) as unknown as DotLottieInstance;

          player.addEventListener?.('loadError', () => {
            this.ngZone.run(() => this.useFallback.set(true));
          });

          this.instance = player;
        })
        .catch(() => {
          if (!this.destroyed) {
            this.ngZone.run(() => this.useFallback.set(true));
          }
        });
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.instance?.destroy?.();
    this.instance = null;
  }
}
