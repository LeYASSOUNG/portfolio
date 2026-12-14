import { Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RevealDirective } from '../../directives/reveal.directive';
import { TranslationService } from '../../services/translation.service';
import { ApiService } from '../../services/api.service';
import { environment } from '../../../environments/environment';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-cv',
  standalone: true,
  imports: [RouterLink, DatePipe, RevealDirective],
  templateUrl: './cv.html',
  styleUrl: './cv.css',
})
/**
 * Composant Curriculum Vitae — Midnight Aurora Edition
 * Design premium avec sidebar glassmorphism, timeline interactive
 * et animations reveal au scroll.
 */
export class Cv implements OnInit {
  skills = signal<any[]>([]);
  experiences = signal<any[]>([]);
  certificates = signal<any[]>([]);
  settings = signal<any>({});
  apiUrl = environment.apiUrl;

  constructor(
    public translation: TranslationService,
    private apiService: ApiService
  ) {}

  /**
   * À l'initialisation, on remonte en haut de page.
   * Important car Angular conserve la position de scroll entre les routes.
   */
  ngOnInit() {
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }

    this.apiService.getSkills().subscribe({
      next: data => {
        this.skills.set(data);
        setTimeout(() => this.initSkillObserver(), 100);
      },
      error: () => this.skills.set([])
    });

    this.apiService.getExperiences().subscribe({
      next: data => this.experiences.set(data),
      error: () => this.experiences.set([])
    });

    this.apiService.getCertificates().subscribe({
      next: data => this.certificates.set(data),
      error: () => this.certificates.set([])
    });

    this.apiService.getSettings().subscribe({
      next: data => this.settings.set(data),
      error: () => this.settings.set({})
    });
  }

  isPdf(url?: string | null): boolean {
    return /\.pdf(\?.*)?$/i.test((url || '').trim());
  }

  trackCvDownload() {
    this.apiService.trackView('/event/cv-download').subscribe();
  }

  printCv() {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  private initSkillObserver() {
    if (typeof window === 'undefined') return;
    const skillObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const fills = entry.target.querySelectorAll('.cv-skill-fill');
            fills.forEach((fill: Element) => {
              const el = fill as HTMLElement;
              const targetWidth = el.dataset['width'] || '0%';
              el.style.width = '0';
              requestAnimationFrame(() => {
                setTimeout(() => {
                  el.style.width = targetWidth;
                }, 100);
              });
            });
            skillObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.3 },
    );

    const skillsBlock = document.querySelector('.cv-skills-list');
    if (skillsBlock) skillObserver.observe(skillsBlock);
  }
}
