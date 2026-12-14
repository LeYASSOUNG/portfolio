import { Component, HostListener, signal, computed, inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslationService } from '../../services/translation.service';

interface PaletteAction {
  id: string;
  labelFr: string;
  labelEn: string;
  icon: string;
  category: string;
  run: () => void;
}

@Component({
  selector: 'app-command-palette',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (isOpen()) {
      <div class="cmd-backdrop" (click)="close()" role="dialog" aria-modal="true" aria-label="Palette de commandes">
        <div class="cmd-modal glass-card" (click)="$event.stopPropagation()">
          <div class="cmd-input-row">
            <i class="fas fa-terminal" aria-hidden="true"></i>
            <input
              type="text"
              [ngModel]="query()"
              (ngModelChange)="onQueryChange($event)"
              [placeholder]="translation.currentLang() === 'en' ? 'Type a command or section...' : 'Tapez une commande ou section...'"
              class="cmd-input"
              autofocus
            />
            <kbd class="cmd-kbd">ESC</kbd>
          </div>
          <div class="cmd-list" role="listbox">
            @for (item of filteredActions(); track item.id; let i = $index) {
              <button
                type="button"
                class="cmd-item"
                [class.selected]="i === selectedIndex()"
                (mouseenter)="selectedIndex.set(i)"
                (click)="execute(item)"
              >
                <i [class]="item.icon" aria-hidden="true"></i>
                <span class="cmd-label">{{ translation.currentLang() === 'en' ? item.labelEn : item.labelFr }}</span>
                <span class="cmd-cat">{{ item.category }}</span>
              </button>
            } @empty {
              <div class="cmd-empty">
                {{ translation.currentLang() === 'en' ? 'No matching command.' : 'Aucune commande trouvée.' }}
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .cmd-backdrop {
      position: fixed;
      inset: 0;
      z-index: 10000;
      background: rgba(2, 6, 23, 0.72);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding: 12vh 1rem 1rem;
    }
    .cmd-modal {
      width: 100%;
      max-width: 540px;
      border-radius: 16px;
      border: 1px solid rgba(148, 163, 184, 0.25);
      background: rgba(15, 23, 42, 0.94);
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
      overflow: hidden;
    }
    .cmd-input-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 18px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.16);
      color: #94a3b8;
    }
    .cmd-input {
      flex: 1;
      background: transparent;
      border: none;
      outline: none;
      color: #f8fafc;
      font-size: 0.98rem;
    }
    .cmd-kbd {
      font-size: 0.72rem;
      padding: 2px 7px;
      border-radius: 6px;
      border: 1px solid rgba(148, 163, 184, 0.3);
      color: #94a3b8;
    }
    .cmd-list {
      max-height: 340px;
      overflow-y: auto;
      padding: 8px;
    }
    .cmd-item {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: #e2e8f0;
      font-size: 0.92rem;
      text-align: left;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .cmd-item.selected,
    .cmd-item:hover {
      background: rgba(99, 102, 241, 0.22);
      color: #ffffff;
    }
    .cmd-item i {
      width: 18px;
      text-align: center;
      color: #818cf8;
    }
    .cmd-label { flex: 1; }
    .cmd-cat {
      font-size: 0.75rem;
      color: #64748b;
    }
    .cmd-empty {
      padding: 20px;
      text-align: center;
      color: #64748b;
      font-size: 0.9rem;
    }
  `]
})
export class CommandPalette {
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  public readonly translation = inject(TranslationService);

  isOpen = signal(false);
  query = signal('');
  selectedIndex = signal(0);

  private readonly actions: PaletteAction[] = [
    { id: 'home', labelFr: 'Aller à l\'Accueil', labelEn: 'Go to Home', icon: 'fas fa-home', category: 'Navigation', run: () => this.goSection('home') },
    { id: 'about', labelFr: 'À propos & Certifications', labelEn: 'About & Certifications', icon: 'fas fa-user', category: 'Navigation', run: () => this.goSection('about') },
    { id: 'company', labelFr: 'Mon Entreprise', labelEn: 'My Company', icon: 'fas fa-building', category: 'Navigation', run: () => this.goSection('company') },
    { id: 'skills', labelFr: 'Compétences', labelEn: 'Skills', icon: 'fas fa-code', category: 'Navigation', run: () => this.goSection('skills') },
    { id: 'projects', labelFr: 'Projets', labelEn: 'Projects', icon: 'fas fa-project-diagram', category: 'Navigation', run: () => this.goSection('projects') },
    { id: 'contact', labelFr: 'Contacter / Devis', labelEn: 'Contact / Quote', icon: 'fas fa-envelope', category: 'Navigation', run: () => this.goSection('contact') },
    { id: 'cv', labelFr: 'Voir mon CV', labelEn: 'View Resume (CV)', icon: 'fas fa-file-alt', category: 'Page', run: () => this.router.navigate(['/cv']) },
    { id: 'blog', labelFr: 'Lire le Blog', labelEn: 'Read Tech Blog', icon: 'fas fa-newspaper', category: 'Page', run: () => this.router.navigate(['/blog']) },
    { id: 'guestbook', labelFr: 'Livre d\'or', labelEn: 'Guestbook', icon: 'fas fa-book-open', category: 'Page', run: () => this.router.navigate(['/guestbook']) },
    {
      id: 'lang',
      labelFr: 'Changer de langue (FR / EN)',
      labelEn: 'Switch language (FR / EN)',
      icon: 'fas fa-language',
      category: 'Action',
      run: () => this.translation.setLanguage(this.translation.currentLang() === 'fr' ? 'en' : 'fr'),
    },
  ];

  filteredActions = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.actions;
    return this.actions.filter(a =>
      a.labelFr.toLowerCase().includes(q) ||
      a.labelEn.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q)
    );
  });

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.isOpen.update(v => !v);
      this.query.set('');
      this.selectedIndex.set(0);
      return;
    }

    if (!this.isOpen()) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      const len = this.filteredActions().length;
      if (len > 0) this.selectedIndex.update(i => (i + 1) % len);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const len = this.filteredActions().length;
      if (len > 0) this.selectedIndex.update(i => (i - 1 + len) % len);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const list = this.filteredActions();
      const item = list[this.selectedIndex()];
      if (item) this.execute(item);
    }
  }

  onQueryChange(value: string) {
    this.query.set(value);
    this.selectedIndex.set(0);
  }

  execute(item: PaletteAction) {
    this.close();
    item.run();
  }

  close() {
    this.isOpen.set(false);
  }

  private goSection(id: string) {
    if (!this.isBrowser) return;
    if (this.router.url !== '/' && !this.router.url.startsWith('/#')) {
      this.router.navigate(['/']).then(() => {
        setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 150);
      });
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  }
}
