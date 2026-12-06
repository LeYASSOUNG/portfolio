export type CodeLanguage = 'typescript' | 'javascript' | 'java' | 'php' | 'json';

export interface ProjectMediaConfig {
  slug: string;
  language: CodeLanguage;
  hasPreviewVideo: boolean;
  hasDemoVideo: boolean;
  previewWebm?: string;
  previewPoster?: string;
  demoWebm?: string;
  demoPoster?: string;
}

/**
 * Configuration de la vidéo de fond du Hero.
 * Déposez hero.webm, hero.mp4 et hero-poster.webp dans public/Assets/video/
 * puis passez `enabled` à `true` pour l'activer sans erreur 404.
 */
export const HERO_VIDEO_CONFIG = {
  enabled: true,
  webm: '',
  mp4: 'Assets/video/hero.mp4',
  poster: '',
} as const;

/**
 * Configuration des fichiers Lottie (.lottie dans public/Assets/lottie/).
 * Passez à `true` après avoir déposé message-sent.lottie / loader.lottie.
 */
export const LOTTIE_FILES_CONFIG = {
  messageSentEnabled: false,
  messageSentSrc: 'Assets/lottie/message-sent.lottie',
  loaderEnabled: false,
  loaderSrc: 'Assets/lottie/loader.lottie',
} as const;

/**
 * Table locale des projets → slug, langage principal et disponibilité vidéo.
 * Pour activer un aperçu ou une démo vidéo, déposez :
 * - public/Assets/video/preview-<slug>.{webm,mp4} + preview-<slug>-poster.webp
 * - public/Assets/video/demo-<slug>.{webm,mp4} + demo-<slug>-poster.webp
 * puis passez `hasPreviewVideo` / `hasDemoVideo` à `true`.
 */
export const PROJECT_MEDIA_MAP: Record<string, ProjectMediaConfig> = {
  portfolio: {
    slug: 'portfolio',
    language: 'typescript',
    hasPreviewVideo: true,
    hasDemoVideo: true,
    previewWebm: '',
    previewPoster: 'Assets/images/portfo-image-1.webp',
    demoWebm: '',
    demoPoster: 'Assets/images/portfo-image-1.webp',
  },
  'yass-digital-lab': {
    slug: 'yass-digital-lab',
    language: 'typescript',
    hasPreviewVideo: false,
    hasDemoVideo: false,
  },
  'gestion-stock': {
    slug: 'gestion-stock',
    language: 'javascript',
    hasPreviewVideo: false,
    hasDemoVideo: false,
  },
  promanager: {
    slug: 'promanager',
    language: 'php',
    hasPreviewVideo: false,
    hasDemoVideo: false,
  },
  'jobs-platform': {
    slug: 'jobs-platform',
    language: 'php',
    hasPreviewVideo: false,
    hasDemoVideo: false,
  },
  quicklodge: {
    slug: 'quicklodge',
    language: 'java',
    hasPreviewVideo: false,
    hasDemoVideo: false,
  },
  shopafrica: {
    slug: 'shopafrica',
    language: 'typescript',
    hasPreviewVideo: false,
    hasDemoVideo: false,
  },
};

export function slugifyProjectName(name: string): string {
  return (name || 'project')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function resolveProjectMedia(title: string, repo = ''): ProjectMediaConfig {
  const haystack = `${repo} ${title}`.toLowerCase();
  const slug = slugifyProjectName(title);
  if (haystack.includes('gestion de stock') || slug.includes('gestion-de-stock')) {
    return PROJECT_MEDIA_MAP['gestion-stock'];
  }
  for (const key of Object.keys(PROJECT_MEDIA_MAP)) {
    if (haystack.includes(key)) {
      return PROJECT_MEDIA_MAP[key];
    }
  }
  const language: CodeLanguage = haystack.includes('php') || haystack.includes('laravel')
    ? 'php'
    : haystack.includes('java') || haystack.includes('spring')
      ? 'java'
      : 'typescript';
  return {
    slug,
    language,
    hasPreviewVideo: false,
    hasDemoVideo: false,
  };
}
