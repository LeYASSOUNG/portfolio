import { Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RevealDirective } from '../../directives/reveal.directive';
import { ScrambleDirective } from '../../directives/scramble.directive';
import { TranslationService } from '../../services/translation.service';
import { ApiService } from '../../services/api.service';
import { environment } from '../../../environments/environment';

import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink, CommonModule, RevealDirective, ScrambleDirective],
  templateUrl: './about.html',
  styleUrl: './about.css',
})
export class About implements OnInit {
  githubStats = signal<any>(null);
  experiences = signal<any[]>([]);
  certificates = signal<any[]>([]);
  apiUrl = environment.apiUrl;

  constructor(
    public translation: TranslationService,
    private apiService: ApiService
  ) {}

  ngOnInit() {
    this.apiService.getGithubStats().subscribe({
      next: (data) => {
        this.githubStats.set(data);
      },
      error: () => {},
    });

    this.apiService.getExperiences().subscribe({
      next: (data) => {
        this.experiences.set(data);
      },
      error: () => {},
    });

    this.apiService.getCertificates().subscribe({
      next: (data) => {
        this.certificates.set(data);
      },
      error: () => {},
    });
  }

  isPdf(url?: string | null): boolean {
    return /\.pdf(\?.*)?$/i.test((url || '').trim());
  }
}
