<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Article;
use Illuminate\Http\Response;

class FeedController extends Controller
{
    public function sitemap(): Response
    {
        $baseUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'https://leyassoung-portfolio.vercel.app')), '/');
        $articles = Article::where('is_published', true)->orderBy('updated_at', 'desc')->get();

        $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
        $xml .= '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";

        $staticPaths = [
            ['/', 'weekly', '1.0'],
            ['/cv', 'monthly', '0.8'],
            ['/blog', 'weekly', '0.8'],
            ['/guestbook', 'weekly', '0.6'],
        ];

        foreach ($staticPaths as [$path, $freq, $priority]) {
            $xml .= "  <url>\n";
            $xml .= '    <loc>' . e($baseUrl . $path) . "</loc>\n";
            $xml .= "    <changefreq>{$freq}</changefreq>\n";
            $xml .= "    <priority>{$priority}</priority>\n";
            $xml .= "  </url>\n";
        }

        foreach ($articles as $article) {
            $lastmod = ($article->updated_at ?? $article->created_at)?->toAtomString();
            $xml .= "  <url>\n";
            $xml .= '    <loc>' . e($baseUrl . '/blog/' . $article->slug) . "</loc>\n";
            if ($lastmod) {
                $xml .= "    <lastmod>{$lastmod}</lastmod>\n";
            }
            $xml .= "    <changefreq>monthly</changefreq>\n";
            $xml .= "    <priority>0.7</priority>\n";
            $xml .= "  </url>\n";
        }

        $xml .= '</urlset>';

        return response($xml, 200, ['Content-Type' => 'application/xml; charset=UTF-8']);
    }

    public function rss(): Response
    {
        $baseUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'https://leyassoung-portfolio.vercel.app')), '/');
        $articles = Article::where('is_published', true)->orderBy('created_at', 'desc')->limit(20)->get();

        $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
        $xml .= '<rss version="2.0">' . "\n<channel>\n";
        $xml .= '  <title>Blog — Diarrassouba Yassoungo</title>' . "\n";
        $xml .= '  <link>' . e($baseUrl . '/blog') . "</link>\n";
        $xml .= '  <description>Articles techniques, retours d\'expérience et projets Full Stack.</description>' . "\n";
        $xml .= "  <language>fr</language>\n";

        foreach ($articles as $article) {
            $link = $baseUrl . '/blog/' . $article->slug;
            $excerpt = mb_substr(strip_tags((string) $article->content), 0, 220);
            $pubDate = $article->created_at?->toRssString() ?? now()->toRssString();

            $xml .= "  <item>\n";
            $xml .= '    <title>' . e($article->title) . "</title>\n";
            $xml .= '    <link>' . e($link) . "</link>\n";
            $xml .= '    <guid>' . e($link) . "</guid>\n";
            $xml .= "    <pubDate>{$pubDate}</pubDate>\n";
            $xml .= '    <description>' . e($excerpt) . "</description>\n";
            $xml .= "  </item>\n";
        }

        $xml .= "</channel>\n</rss>";

        return response($xml, 200, ['Content-Type' => 'application/rss+xml; charset=UTF-8']);
    }
}
