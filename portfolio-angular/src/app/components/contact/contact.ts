import {
  Component,
  AfterViewInit,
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
import { RevealDirective } from '../../directives/reveal.directive';
import { ScrambleDirective } from '../../directives/scramble.directive';
import { LottiePlayer } from '../lottie-player/lottie-player';
import { LOTTIE_FILES_CONFIG } from '../../data/project-media.data';
import { TranslationService } from '../../services/translation.service';
import { ApiService } from '../../services/api.service';
import { MotionService } from '../../services/motion.service';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [NgClass, RevealDirective, ScrambleDirective, LottiePlayer],
  templateUrl: './contact.html',
  styleUrl: './contact.css',
})
/**
 * Composant dédié à la section Contact.
 * Encapsule la gestion du formulaire de contact, le bouton magnétique GSAP
 * et l'animation de l'état « envoyé ».
 */
export class Contact implements AfterViewInit, OnDestroy {
  isSubmitting = false;
  isSent = signal(false);
  readonly lottieConfig = LOTTIE_FILES_CONFIG;
  formMessageClass = '';
  formMessageText = '';
  emailCopied = false;
  phoneCopied = false;
  selectedPreset = signal<string | null>(null);

  private readonly el: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly motion = inject(MotionService);
  private readonly isBrowser: boolean;
  private abortController: AbortController | null = null;
  private sentTimer?: ReturnType<typeof setTimeout>;
  private ctx: gsap.Context | null = null;

  constructor(
    public translation: TranslationService,
    private apiService: ApiService,
    @Inject(PLATFORM_ID) platformId: Object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser || this.motion.prefersReducedMotion() || typeof window.matchMedia !== 'function') {
      return;
    }
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return;
    }

    const btn = this.el.nativeElement.querySelector('#submitBtn') as HTMLElement | null;
    if (!btn) return;

    this.abortController = new AbortController();
    const { signal } = this.abortController;

    this.ngZone.runOutsideAngular(() => {
      const xTo = gsap.quickTo(btn, 'x', { duration: 0.45, ease: this.motion.EASE });
      const yTo = gsap.quickTo(btn, 'y', { duration: 0.45, ease: this.motion.EASE });

      btn.addEventListener(
        'mousemove',
        (e: MouseEvent) => {
          const rect = btn.getBoundingClientRect();
          const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
          const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.25;
          xTo(Math.max(-10, Math.min(10, dx)));
          yTo(Math.max(-8, Math.min(8, dy)));
        },
        { passive: true, signal },
      );

      btn.addEventListener(
        'mouseleave',
        () => {
          xTo(0);
          yTo(0);
        },
        { signal },
      );
    });
  }

  onSubmitContact(event: Event): void {
    event.preventDefault();
    this.isSubmitting = true;

    const form = event.target as HTMLFormElement;
    const formData = Object.fromEntries(new FormData(form));

    this.apiService.sendMessage(formData).subscribe({
      next: () => {
        this.formMessageClass = 'success';
        this.formMessageText = '✅ ' + this.translation.translate('contact.success');
        form.reset();
        this.isSubmitting = false;
        this.isSent.set(true);
        this.animateFeedback(true);

        clearTimeout(this.sentTimer);
        this.sentTimer = setTimeout(() => this.isSent.set(false), 3000);
      },
      error: (err) => {
        console.error('Erreur API Contact', err);
        this.formMessageClass = 'error';
        this.formMessageText = '❌ ' + this.translation.translate('contact.error');
        this.isSubmitting = false;
        this.animateFeedback(false);
      },
    });
  }

  private animateFeedback(success: boolean): void {
    if (!this.isBrowser || this.motion.prefersReducedMotion()) return;

    const host = this.el.nativeElement;
    const msgEl = host.querySelector('#formMessage');
    const btn = host.querySelector('#submitBtn');

    this.ngZone.runOutsideAngular(() => {
      this.ctx?.revert();
      this.ctx = gsap.context(() => {
        if (msgEl) {
          gsap.fromTo(
            msgEl,
            { opacity: 0, y: 12, scale: 0.98 },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.6,
              ease: this.motion.EASE,
              clearProps: 'transform',
            },
          );
        }
        if (success && btn) {
          gsap.fromTo(
            btn,
            { scale: 0.96 },
            { scale: 1, duration: 0.6, ease: this.motion.EASE, clearProps: 'transform' },
          );
        }
      }, host);
    });
  }

  applyProjectPreset(preset: 'vitrine' | 'ecommerce' | 'saas' | 'api'): void {
    this.selectedPreset.set(preset);
    if (!this.isBrowser) return;

    const presets: Record<string, { subject: string; message: string }> = {
      vitrine: {
        subject: 'Devis — Site Vitrine Moderne',
        message: 'Bonjour Yassoungo,\n\nJe souhaite créer un site vitrine professionnel (design sur mesure, responsive, SEO). Délai souhaité : ',
      },
      ecommerce: {
        subject: 'Devis — Boutique E-commerce',
        message: 'Bonjour Yassoungo,\n\nJe souhaite lancer une boutique en ligne avec gestion de catalogue, panier et paiement (Wave / Orange Money / Carte). Détails : ',
      },
      saas: {
        subject: 'Devis — Application Web / SaaS',
        message: 'Bonjour Yassoungo,\n\nNous avons besoin d\'une application web complète (tableau de bord, authentification, API). Voici notre besoin : ',
      },
      api: {
        subject: 'Devis — Architecture API & Backend',
        message: 'Bonjour Yassoungo,\n\nNous recherchons un développeur pour concevoir / optimiser une API Laravel & base de données. Contexte : ',
      },
    };

    const chosen = presets[preset];
    const subjectEl = this.el.nativeElement.querySelector('#subject') as HTMLInputElement | null;
    const messageEl = this.el.nativeElement.querySelector('#message') as HTMLTextAreaElement | null;
    if (subjectEl) {
      subjectEl.value = chosen.subject;
      subjectEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (messageEl) {
      messageEl.value = chosen.message;
      messageEl.dispatchEvent(new Event('input', { bubbles: true }));
      messageEl.focus();
    }
  }

  async copyText(text: string, type: 'email' | 'phone'): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'email') this.emailCopied = true;
      if (type === 'phone') this.phoneCopied = true;

      setTimeout(() => {
        if (type === 'email') this.emailCopied = false;
        if (type === 'phone') this.phoneCopied = false;
      }, 1600);
    } catch (err) {
      console.warn('Erreur lors de la copie dans le presse-papier', err);
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.sentTimer);
    this.abortController?.abort();
    this.abortController = null;
    this.ctx?.revert();
    this.ctx = null;
  }
}
