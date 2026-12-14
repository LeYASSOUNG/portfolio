import { Component, OnInit, HostListener, signal } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Navbar } from '../navbar/navbar';
import { Footer } from '../footer/footer';
import { SeoService } from '../../services/seo.service';
import { TranslationService } from '../../services/translation.service';
import { marked } from 'marked';

@Component({
  selector: 'app-blog-post',
  standalone: true,
  imports: [DatePipe, RouterModule, FormsModule, Navbar, Footer],
  templateUrl: './blog-post.html',
  styleUrl: './blog-post.css'
})
export class BlogPost implements OnInit {
  article = signal<any>(null);
  comments = signal<any[]>([]);
  loading = signal(true);
  notFound = signal(false);
  readingMinutes = signal(1);
  scrollProgress = signal(0);
  
  newComment = { author: '', content: '' };
  commentStatus = '';

  constructor(
    private apiService: ApiService,
    private route: ActivatedRoute,
    private seo: SeoService,
    public translation: TranslationService
  ) {}

  ngOnInit() {
    const slug = this.route.snapshot.paramMap.get('slug');
    if (slug) {
      this.apiService.getArticle(slug).subscribe({
        next: (data) => {
          // Setup SEO
          const contentStr = data.content || '';
          const snippet = contentStr.length > 150 ? contentStr.substring(0, 150) + '...' : contentStr;
          this.seo.setStandardMetaAndOpenGraph(
            data.title + ' - Yassoungo Diarrassouba',
            snippet,
            data.image
          );

          const words = contentStr.trim().split(/\s+/).filter(Boolean).length;
          this.readingMinutes.set(Math.max(1, Math.ceil(words / 200)));

          data.content = marked.parse(contentStr) as string;
          this.article.set(data);
          this.loading.set(false);

          this.loadComments(data.id);
        },
        error: () => {
          this.loading.set(false);
          this.notFound.set(true);
        }
      });
    } else {
      this.loading.set(false);
      this.notFound.set(true);
    }
  }

  @HostListener('window:scroll')
  onWindowScroll() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100)) : 0;
    this.scrollProgress.set(pct);
  }

  loadComments(articleId: number) {
    this.apiService.getComments(articleId).subscribe({
      next: (data) => this.comments.set(data),
      error: () => this.comments.set([])
    });
  }

  submitComment(event: Event) {
    event.preventDefault();
    if (!this.newComment.author || !this.newComment.content) return;

    this.apiService.postComment(this.article().id, this.newComment.author, this.newComment.content).subscribe({
      next: () => {
        this.commentStatus = this.translation.translate('blog.comment_sent');
        this.newComment = { author: '', content: '' };
        setTimeout(() => this.commentStatus = '', 5000);
      },
      error: () => {
        this.commentStatus = this.translation.translate('blog.comment_error');
      }
    });
  }
}
