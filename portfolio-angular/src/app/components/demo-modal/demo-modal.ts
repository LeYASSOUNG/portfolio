import {
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  PLATFORM_ID,
  Inject,
  input,
  output,
  signal,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser, DOCUMENT } from '@angular/common';
import gsap from 'gsap';
import { MotionService } from '../../services/motion.service';
import { TranslationService } from '../../services/translation.service';
import { LazyVideoDirective } from '../../directives/lazy-video.directive';
import { CodeTyping } from '../code-typing/code-typing';
import { ProjectMediaConfig } from '../../data/project-media.data';
import { ProjectCodeSnippet } from '../../data/project-snippets.data';

export interface DemoModalProject {
  id: string;
  title: string;
  description: string;
  media: ProjectMediaConfig;
  snippet: ProjectCodeSnippet;
}

@Component({
  selector: 'app-demo-modal',
  standalone: true,
  imports: [LazyVideoDirective, CodeTyping],
  templateUrl: './demo-modal.html',
  styleUrl: './demo-modal.css',
})
export class DemoModal implements OnDestroy {
  project = input<DemoModalProject | null>(null);
  triggerEl = input<HTMLElement | null>(null);
  closed = output<void>();

  private readonly dialogRef = viewChild<ElementRef<HTMLElement>>('dialogEl');
  private readonly backdropRef = viewChild<ElementRef<HTMLElement>>('backdropEl');

  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly document = inject(DOCUMENT);
  public readonly translation = inject(TranslationService);
  private readonly isBrowser: boolean;

  private abortController: AbortController | null = null;
  private isLocked = false;
  private isClosing = false;
  private lastOpenedId: string | null = null;

  readonly videoFailed = signal(false);

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);

    effect(() => {
      const current = this.project();
      if (!this.isBrowser) return;

      if (current) {
        if (this.lastOpenedId !== current.id) {
          this.lastOpenedId = current.id;
          this.videoFailed.set(false);
          this.onOpen();
        }
      } else if (this.lastOpenedId !== null) {
        this.lastOpenedId = null;
        this.cleanupModalListeners();
      }
    });
  }

  private onOpen(): void {
    if (!this.isLocked) {
      this.motion.lock();
      this.isLocked = true;
    }

    this.cleanupModalListeners();
    this.abortController = new AbortController();
    const { signal } = this.abortController;

    this.ngZone.runOutsideAngular(() => {
      this.document.addEventListener(
        'keydown',
        (event: KeyboardEvent) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            this.ngZone.run(() => this.close());
            return;
          }
          if (event.key === 'Tab') {
            this.trapFocus(event);
          }
        },
        { signal },
      );
    });

    requestAnimationFrame(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const backdrop = this.backdropRef()?.nativeElement;
      if (dialog && !this.motion.prefersReducedMotion()) {
        this.ngZone.runOutsideAngular(() => {
          if (backdrop) {
            gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: this.motion.EASE });
          }
          gsap.fromTo(
            dialog,
            { opacity: 0, y: 20, scale: 0.97 },
            { opacity: 1, y: 0, scale: 1, duration: this.motion.DURATION * 0.65, ease: this.motion.EASE, clearProps: 'transform' },
          );
        });
      }
      const closeBtn = dialog?.querySelector<HTMLElement>('.demo-modal-close');
      closeBtn?.focus();
    });
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  close(): void {
    if (this.isClosing || !this.project()) return;

    const finishClose = () => {
      this.isClosing = false;
      this.cleanupModalListeners();
      const origin = this.triggerEl();
      this.closed.emit();
      if (origin && typeof origin.focus === 'function') {
        requestAnimationFrame(() => origin.focus());
      }
    };

    const dialog = this.dialogRef()?.nativeElement;
    const backdrop = this.backdropRef()?.nativeElement;

    if (!this.isBrowser || !dialog || this.motion.prefersReducedMotion()) {
      finishClose();
      return;
    }

    this.isClosing = true;
    this.ngZone.runOutsideAngular(() => {
      if (backdrop) {
        gsap.to(backdrop, { opacity: 0, duration: 0.22, ease: this.motion.EASE });
      }
      gsap.to(dialog, {
        opacity: 0,
        y: 12,
        scale: 0.98,
        duration: 0.24,
        ease: this.motion.EASE,
        onComplete: () => this.ngZone.run(finishClose),
      });
    });
  }

  private trapFocus(event: KeyboardEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (!dialog) return;

    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = this.document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private cleanupModalListeners(): void {
    this.abortController?.abort();
    this.abortController = null;
    if (this.isLocked) {
      this.motion.unlock();
      this.isLocked = false;
    }
  }

  ngOnDestroy(): void {
    this.cleanupModalListeners();
    if (this.isBrowser) {
      const dialog = this.dialogRef()?.nativeElement;
      const backdrop = this.backdropRef()?.nativeElement;
      if (dialog) gsap.killTweensOf(dialog);
      if (backdrop) gsap.killTweensOf(backdrop);
    }
  }
}
