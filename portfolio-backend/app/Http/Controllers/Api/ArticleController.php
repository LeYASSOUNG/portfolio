<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Article;
use App\Events\ArticlePublished;
use Illuminate\Support\Str;

class ArticleController extends Controller
{
    public function index(Request $request)
    {
        $query = Article::orderBy('created_at', 'desc');
        if (!$request->user('sanctum')?->tokenCan('admin')) {
            $query->where('is_published', true);
        }
        return response()->json($query->get());
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'image' => 'nullable|string|max:500',
            'is_published' => 'sometimes|boolean',
        ]);

        $article = new Article($validated);
        $article->slug = Str::slug($request->title) . '-' . uniqid();
        $article->save();

        if ($article->is_published) {
            event(new ArticlePublished($article));
        }

        return response()->json($article, 201);
    }

    public function show(Request $request, string|int $idOrSlug)
    {
        $query = Article::where(function ($q) use ($idOrSlug) {
            $q->where('id', $idOrSlug)->orWhere('slug', $idOrSlug);
        });
        if (!$request->user('sanctum')?->tokenCan('admin')) {
            $query->where('is_published', true);
        }
        $article = $query->firstOrFail();
        return response()->json($article);
    }

    public function update(Request $request, Article $article)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'image' => 'nullable|string|max:500',
            'is_published' => 'sometimes|boolean',
        ]);

        $article->fill($validated);
        if ($article->isDirty('title')) {
            $article->slug = Str::slug($request->title) . '-' . uniqid();
        }
        $article->save();

        return response()->json($article);
    }

    public function destroy(Article $article)
    {
        $article->delete();
        return response()->json(null, 204);
    }
}
