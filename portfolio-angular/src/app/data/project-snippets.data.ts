import { CodeLanguage } from './project-media.data';

export interface ProjectCodeSnippet {
  filename: string;
  language: CodeLanguage;
  shortCode: string;
  longCode: string;
}

export const PROJECT_SNIPPETS: Record<string, ProjectCodeSnippet> = {
  portfolio: {
    filename: 'dashboard.component.ts',
    language: 'typescript',
    shortCode: `@Component({
  selector: 'app-dashboard-stats',
  standalone: true,
})
export class DashboardStatsComponent {
  readonly projects = signal<ProjectItem[]>([]);
  readonly total = computed(() => this.projects().length);

  filterBy(category: string): ProjectItem[] {
    return this.projects().filter((p) => p.category === category);
  }
}`,
    longCode: `@Component({
  selector: 'app-dashboard-stats',
  standalone: true,
  templateUrl: './dashboard-stats.html',
})
export class DashboardStatsComponent {
  readonly activeCategory = signal<'all' | 'angular' | 'fullstack'>('all');
  readonly projects = signal<ProjectItem[]>([]);

  readonly filteredProjects = computed(() => {
    const cat = this.activeCategory();
    return cat === 'all'
      ? this.projects()
      : this.projects().filter((item) => item.category === cat);
  });

  readonly stats = computed(() => ({
    total: this.projects().length,
    visible: this.filteredProjects().length,
  }));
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
    filename: 'inventory.routes.js',
    language: 'javascript',
    shortCode: `const express = require('express');
const router = express.Router();

router.get('/alerts', async (req, res) => {
  const lowStock = items.filter((item) => item.qty <= item.threshold);
  return res.status(200).json({ count: lowStock.length, items: lowStock });
});

module.exports = router;`,
    longCode: `const express = require('express');
const router = express.Router();

// Exemple de route Node.js / Express pour la gestion des mouvements de stock
router.post('/movements', async (req, res) => {
  const { sku, delta, reason } = req.body;
  if (!sku || typeof delta !== 'number') {
    return res.status(400).json({ error: 'Parametres invalides' });
  }

  const nextQty = Math.max(0, (stockMap.get(sku) || 0) + delta);
  stockMap.set(sku, nextQty);

  return res.status(201).json({ sku, remaining: nextQty, reason });
});

module.exports = router;`,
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
    filename: 'BookingController.java',
    language: 'java',
    shortCode: `@RestController
@RequestMapping("/api/bookings")
public class BookingController {

  @PostMapping("/quote")
  public ResponseEntity<BookingQuote> quote(@RequestBody BookingRequest req) {
    int nights = Math.max(1, req.nights());
    double total = nights * req.nightlyRate();
    return ResponseEntity.ok(new BookingQuote(req.roomId(), nights, total));
  }
}`,
    longCode: `package com.quicklodge.booking;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

  @PostMapping("/quote")
  public ResponseEntity<BookingQuote> createQuote(@RequestBody BookingRequest req) {
    int nights = Math.max(1, req.nights());
    double subtotal = nights * req.nightlyRate();
    boolean discount = nights >= 7;
    double total = discount ? Math.round(subtotal * 0.9) : subtotal;

    return ResponseEntity.ok(new BookingQuote(req.roomId(), nights, discount, total));
  }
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
  const defaultFilename =
    language === 'php'
      ? 'Service.php'
      : language === 'java'
        ? 'Controller.java'
        : language === 'javascript'
          ? 'routes.js'
          : language === 'json'
            ? 'config.json'
            : 'module.ts';
  return {
    filename: defaultFilename,
    language,
    shortCode: PROJECT_SNIPPETS['portfolio'].shortCode,
    longCode: PROJECT_SNIPPETS['portfolio'].longCode,
  };
}
