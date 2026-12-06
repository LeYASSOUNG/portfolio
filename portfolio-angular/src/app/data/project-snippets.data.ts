import { CodeLanguage } from './project-media.data';

export interface ProjectCodeSnippet {
  filename: string;
  language: CodeLanguage;
  shortCode: string;
  longCode: string;
}

export const PROJECT_SNIPPETS: Record<string, ProjectCodeSnippet> = {
  portfolio: {
    filename: 'motion.service.ts',
    language: 'typescript',
    shortCode: `export class MotionService {
  readonly EASE = 'power3.out';
  readonly DURATION = 0.75;

  initSmoothScroll(): void {
    if (!this.isBrowser || this.prefersReducedMotion()) return;
    this.lenis = this.createLenis({ duration: 1.05, smoothWheel: true });
    this.lenis.on('scroll', () => ScrollTrigger.update());
  }
}`,
    longCode: `@Injectable({ providedIn: 'root' })
export class MotionService implements OnDestroy {
  readonly EASE = 'power3.out';
  readonly DURATION = 0.75;
  readonly STAGGER = 0.08;

  initSmoothScroll(): void {
    if (!this.isBrowser || this.prefersReducedMotion()) return;
    this.ngZone.runOutsideAngular(() => {
      this.lenis = this.createLenis({ duration: 1.05, smoothWheel: true });
      this.lenis.on('scroll', (e) => {
        ScrollTrigger.update();
        this.emitVelocity(e.velocity);
      });
      gsap.ticker.add((time) => this.lenis?.raf(time * 1000));
    });
  }

  lock(): void {
    this.lenis?.stop();
    this.document.documentElement.classList.add('no-scroll');
  }

  unlock(): void {
    this.lenis?.start();
    this.document.documentElement.classList.remove('no-scroll');
  }
}`,
  },
  'yass-digital-lab': {
    filename: 'storefront.config.ts',
    language: 'typescript',
    shortCode: `export interface StoreCatalogItem {
  id: string;
  title: string;
  priceXof: number;
  inStock: boolean;
}

export const filterAvailable = (items: StoreCatalogItem[]): StoreCatalogItem[] =>
  items.filter((item) => item.inStock && item.priceXof > 0);`,
    longCode: `export interface StoreCatalogItem {
  id: string;
  title: string;
  category: 'web' | 'mobile' | 'uiux';
  priceXof: number;
  inStock: boolean;
}

export function buildCatalogSummary(items: StoreCatalogItem[]) {
  const available = items.filter((item) => item.inStock);
  const totalValue = available.reduce((sum, item) => sum + item.priceXof, 0);

  return {
    count: available.length,
    totalValue,
    categories: [...new Set(available.map((item) => item.category))],
  };
}`,
  },
  'gestion-stock': {
    filename: 'inventory.service.ts',
    language: 'typescript',
    shortCode: `export interface StockAlert {
  sku: string;
  remaining: number;
  threshold: number;
}

export function getLowStockItems(items: StockAlert[]): StockAlert[] {
  return items.filter((item) => item.remaining <= item.threshold);
}`,
    longCode: `export interface StockMovement {
  sku: string;
  delta: number;
  reason: 'sale' | 'restock' | 'adjustment';
}

export function applyMovement(
  currentQty: number,
  movement: StockMovement,
): number {
  const next = currentQty + movement.delta;
  if (next < 0) {
    throw new Error(\`Stock insuffisant pour \${movement.sku}\`);
  }
  return next;
}

export function computeReorderQty(current: number, target: number): number {
  return Math.max(0, target - current);
}`,
  },
  promanager: {
    filename: 'ProjectController.php',
    language: 'php',
    shortCode: `<?php
final class ProjectController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tasks = Task::query()
            ->where('workspace_id', $request->user()->workspace_id)
            ->latest('updated_at')
            ->paginate(15);

        return response()->json($tasks);
    }
}`,
    longCode: `<?php
namespace App\\Http\\Controllers;

use App\\Models\\Task;
use Illuminate\\Http\\JsonResponse;
use Illuminate\\Http\\Request;

final class ProjectController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tasks = Task::query()
            ->with(['assignee:id,name', 'labels:id,name,color'])
            ->where('workspace_id', $request->user()->workspace_id)
            ->when($request->string('status'), fn ($q, $s) => $q->where('status', $s))
            ->latest('updated_at')
            ->paginate(15);

        return response()->json([
            'data' => $tasks->items(),
            'meta' => ['total' => $tasks->total()],
        ]);
    }
}`,
  },
  'jobs-platform': {
    filename: 'JobSearchController.php',
    language: 'php',
    shortCode: `<?php
final class JobSearchController extends Controller
{
    public function search(Request $request): JsonResponse
    {
        $offers = JobOffer::published()
            ->where('contract_type', $request->input('type', 'CDI'))
            ->orderByDesc('published_at')
            ->limit(20)
            ->get();

        return response()->json($offers);
    }
}`,
    longCode: `<?php
namespace App\\Http\\Controllers;

use App\\Models\\JobOffer;
use Illuminate\\Http\\JsonResponse;
use Illuminate\\Http\\Request;

final class JobSearchController extends Controller
{
    public function search(Request $request): JsonResponse
    {
        $query = JobOffer::query()
            ->where('is_published', true)
            ->when($request->filled('q'), function ($q) use ($request) {
                $term = '%' . $request->string('q') . '%';
                $q->where('title', 'like', $term);
            })
            ->orderByDesc('published_at');

        return response()->json($query->paginate(12));
    }
}`,
  },
  quicklodge: {
    filename: 'booking.service.ts',
    language: 'typescript',
    shortCode: `export interface BookingRequest {
  roomId: string;
  nights: number;
  nightlyRate: number;
}

export function calculateStayTotal(req: BookingRequest): number {
  const subtotal = Math.max(1, req.nights) * req.nightlyRate;
  return req.nights >= 7 ? Math.round(subtotal * 0.9) : subtotal;
}`,
    longCode: `export interface BookingRequest {
  roomId: string;
  checkIn: string;
  nights: number;
  nightlyRate: number;
}

export interface BookingQuote {
  roomId: string;
  nights: number;
  discountApplied: boolean;
  totalAmount: number;
}

export function createBookingQuote(req: BookingRequest): BookingQuote {
  const nights = Math.max(1, req.nights);
  const subtotal = nights * req.nightlyRate;
  const discountApplied = nights >= 7;

  return {
    roomId: req.roomId,
    nights,
    discountApplied,
    totalAmount: discountApplied ? Math.round(subtotal * 0.9) : subtotal,
  };
}`,
  },
  shopafrica: {
    filename: 'manifest.json',
    language: 'json',
    shortCode: `{
  "name": "ShopAfrica Marketplace",
  "short_name": "ShopAfrica",
  "display": "standalone",
  "theme_color": "#090d16",
  "background_color": "#090d16",
  "lang": "fr",
  "categories": ["shopping", "business"]
}`,
    longCode: `{
  "name": "ShopAfrica Marketplace",
  "short_name": "ShopAfrica",
  "description": "Plateforme e-commerce multi-vendeurs responsive et PWA.",
  "start_url": "/",
  "display": "standalone",
  "orientation": "portrait-primary",
  "theme_color": "#090d16",
  "background_color": "#090d16",
  "lang": "fr",
  "categories": ["shopping", "business"],
  "features": [
    "Panier temps réel",
    "Paiement mobile",
    "Mode hors-ligne"
  ]
}`,
  },
};

export function resolveProjectSnippet(slug: string, language: CodeLanguage): ProjectCodeSnippet {
  if (PROJECT_SNIPPETS[slug]) {
    return PROJECT_SNIPPETS[slug];
  }
  return {
    filename: language === 'php' ? 'Service.php' : language === 'json' ? 'config.json' : 'module.ts',
    language,
    shortCode: PROJECT_SNIPPETS['portfolio'].shortCode,
    longCode: PROJECT_SNIPPETS['portfolio'].longCode,
  };
}
