import { Component, OnInit, signal, computed } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { TranslationService } from '../../services/translation.service';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-blog',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterModule],
  templateUrl: './blog.html',
  styleUrl: './blog.css'
})
export class Blog implements OnInit {
  articles = signal<any[]>([]);
  searchQuery = signal('');
  currentPage = signal(1);
  itemsPerPage = 6;

  filteredArticles = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.articles();
    return this.articles().filter((a: any) =>
      (a.title || '').toLowerCase().includes(q) || (a.content || '').toLowerCase().includes(q)
    );
  });

  paginatedArticles = computed(() => {
    const start = (this.currentPage() - 1) * this.itemsPerPage;
    return this.filteredArticles().slice(start, start + this.itemsPerPage);
  });

  totalPages = computed(() => {
    return Math.ceil(this.filteredArticles().length / this.itemsPerPage);
  });

  constructor(
    private apiService: ApiService,
    public translation: TranslationService
  ) {}

  ngOnInit() {
    this.apiService.getArticles().subscribe({
      next: (data) => {
        // Afficher uniquement les articles publiés sur le site public
        const published = data.filter((a: any) => a.is_published);
        this.articles.set(published);
      },
      error: () => this.articles.set([])
    });
  }

  onSearchChange(value: string) {
    this.searchQuery.set(value);
    this.currentPage.set(1);
  }

  readingTime(content?: string): number {
    const words = (content || '').trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200));
  }

  nextPage() {
    if (this.currentPage() < this.totalPages()) {
      this.currentPage.update(p => p + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  prevPage() {
    if (this.currentPage() > 1) {
      this.currentPage.update(p => p - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
