import { Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

const SITE_BASE_URL = 'https://leyassoung-portfolio.vercel.app';
const DEFAULT_OG_IMAGE = `${SITE_BASE_URL}/Assets/images/og-preview.png`;

@Injectable({
  providedIn: 'root'
})
export class SeoService {

  constructor(private title: Title, private meta: Meta) { }

  updateTitle(title: string) {
    this.title.setTitle(title);
  }

  updateMetaTags(metaTags: { name: string; content: string }[]) {
    metaTags.forEach(tag => {
      this.meta.updateTag(tag);
    });
  }

  updateOpenGraph(ogTags: { property: string; content: string }[]) {
    ogTags.forEach(tag => {
      this.meta.updateTag(tag);
    });
  }

  private resolveAbsoluteImageUrl(image?: string): string {
    const raw = (image || '').trim();
    if (!raw || raw.includes('default-og.png')) {
      return DEFAULT_OG_IMAGE;
    }
    if (/^https?:\/\//i.test(raw)) {
      return raw;
    }
    return `${SITE_BASE_URL}/${raw.replace(/^\/+/, '')}`;
  }

  setStandardMetaAndOpenGraph(title: string, description: string, image: string = DEFAULT_OG_IMAGE) {
    const absoluteImage = this.resolveAbsoluteImageUrl(image);
    this.updateTitle(title);
    this.updateMetaTags([
      { name: 'description', content: description },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: absoluteImage }
    ]);
    this.updateOpenGraph([
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:image', content: absoluteImage },
      { property: 'og:type', content: 'website' },
      { property: 'og:locale', content: 'fr_FR' }
    ]);
  }
}
