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
  computed,
  inject,
  effect,
} from '@angular/core';
import { isPlatformBrowser, DOCUMENT } from '@angular/common';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { MotionService } from '../../services/motion.service';
import { CodeLanguage } from '../../data/project-media.data';

const TS_KEYWORDS = new Set([
  'import', 'from', 'export', 'class', 'interface', 'type', 'const', 'let',
  'function', 'return', 'if', 'else', 'for', 'of', 'in', 'new', 'throw',
  'void', 'readonly', 'private', 'public', 'async', 'await', 'true', 'false', 'null',
]);

const JS_KEYWORDS = new Set([
  'import', 'from', 'export', 'const', 'let', 'var', 'function', 'return',
  'if', 'else', 'for', 'of', 'in', 'new', 'throw', 'async', 'await',
  'true', 'false', 'null', 'try', 'catch', 'require', 'module', 'typeof',
]);

const JAVA_KEYWORDS = new Set([
  'package', 'import', 'public', 'private', 'protected', 'class', 'interface',
  'record', 'extends', 'implements', 'final', 'static', 'void', 'return',
  'if', 'else', 'for', 'new', 'throw', 'throws', 'try', 'catch', 'var',
  'true', 'false', 'null', 'this', 'super', 'int', 'long', 'double', 'boolean',
]);

const PHP_KEYWORDS = new Set([
  'namespace', 'use', 'final', 'class', 'extends', 'public', 'private',
  'function', 'return', 'fn', 'new', 'if', 'else', 'true', 'false', 'null',
]);

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlightLine(line: string, lang: CodeLanguage): string {
  const escaped = escapeHtml(line);
  if (!escaped) return '&nbsp;';

  const keywords =
    lang === 'php'
      ? PHP_KEYWORDS
      : lang === 'java'
        ? JAVA_KEYWORDS
        : lang === 'javascript'
          ? JS_KEYWORDS
          : lang === 'typescript'
            ? TS_KEYWORDS
            : null;
  const tokenRegex =
    /(\/\/.*$|\/\*[\s\S]*?\*\/|'(?:\\.|[^'])*'|"(?:\\.|[^"])*"|`(?:\\.|[^`])*`|@[A-Za-z_][A-Za-z0-9_]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  return escaped.replace(tokenRegex, (token) => {
    if (token.startsWith('//') || token.startsWith('/*')) {
      return `<span class="tok-cmt">${token}</span>`;
    }
    if (token.startsWith("'") || token.startsWith('"') || token.startsWith('`')) {
      return `<span class="tok-str">${token}</span>`;
    }
    if (token.startsWith('@')) {
      return `<span class="tok-kw">${token}</span>`;
    }
    if (/^\d/.test(token)) {
      return `<span class="tok-num">${token}</span>`;
    }
    if (keywords && keywords.has(token)) {
      return `<span class="tok-kw">${token}</span>`;
    }
    return token;
  });
}

@Component({
  selector: 'app-code-typing',
  standalone: true,
  templateUrl: './code-typing.html',
  styleUrl: './code-typing.css',
})
export class CodeTyping implements AfterViewInit, OnDestroy {
  code = input.required<string>();
  language = input<CodeLanguage>('typescript');
  filename = input<string>('snippet.ts');
  speed = input<number>(36);
  startDelay = input<number>(0);
  loop = input<boolean>(false);
  ariaLabel = input<string>('Code preview');

  private readonly el: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly document = inject(DOCUMENT);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly isBrowser: boolean;

  private observer: IntersectionObserver | null = null;
  private abortController: AbortController | null = null;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private isVisible = false;
  private started = false;
  private charIndex = 0;

  readonly typedLength = signal(0);

  readonly allLines = computed(() => this.code().split('\n'));

  readonly renderedLines = computed<SafeHtml[]>(() => {
    const full = this.code();
    const len = this.typedLength();
    const slice = full.slice(0, len);
    const lines = slice.split('\n');
    const lang = this.language();
    return lines.map((line) => this.sanitizer.bypassSecurityTrustHtml(highlightLine(line, lang)));
  });

  readonly isTypingDone = computed(() => this.typedLength() >= this.code().length);

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);

    effect(() => {
      const full = this.code();
      if (!this.isBrowser || this.motion.prefersReducedMotion()) {
        this.typedLength.set(full.length);
      }
    });
  }

  ngAfterViewInit(): void {
    const fullLength = this.code().length;
    if (!this.isBrowser || this.motion.prefersReducedMotion()) {
      this.typedLength.set(fullLength);
      return;
    }

    this.abortController = new AbortController();
    this.ngZone.runOutsideAngular(() => {
      this.document.addEventListener(
        'visibilitychange',
        () => {
          if (this.document.hidden) {
            this.clearTimer();
          } else if (this.isVisible && this.charIndex < this.code().length) {
            this.scheduleNextTick();
          }
        },
        { signal: this.abortController!.signal },
      );

      if (typeof IntersectionObserver !== 'undefined') {
        this.observer = new IntersectionObserver(
          (entries) => {
            const visible = entries.some((e) => e.isIntersecting);
            this.isVisible = visible;
            if (visible) {
              this.startTyping();
            } else {
              this.clearTimer();
            }
          },
          { threshold: 0.1 },
        );
        this.observer.observe(this.el.nativeElement);
      } else {
        this.isVisible = true;
        this.startTyping();
      }
    });
  }

  private startTyping(): void {
    if (this.started) {
      if (this.charIndex < this.code().length && !this.document.hidden) {
        this.scheduleNextTick();
      }
      return;
    }
    this.started = true;
    const delay = Math.max(0, this.startDelay());
    this.clearTimer();
    this.timerId = setTimeout(() => this.tick(), delay);
  }

  private scheduleNextTick(): void {
    this.clearTimer();
    const clampedSpeed = Math.max(30, Math.min(50, this.speed()));
    this.timerId = setTimeout(() => this.tick(), clampedSpeed);
  }

  private tick(): void {
    if (!this.isVisible || this.document.hidden) return;
    const fullLen = this.code().length;
    if (this.charIndex < fullLen) {
      this.charIndex += 1;
      this.ngZone.run(() => this.typedLength.set(this.charIndex));
      this.scheduleNextTick();
    } else if (this.loop()) {
      this.timerId = setTimeout(() => {
        this.charIndex = 0;
        this.ngZone.run(() => this.typedLength.set(0));
        this.scheduleNextTick();
      }, 1400);
    }
  }

  private clearTimer(): void {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  ngOnDestroy(): void {
    this.clearTimer();
    this.observer?.disconnect();
    this.observer = null;
    this.abortController?.abort();
    this.abortController = null;
  }
}
