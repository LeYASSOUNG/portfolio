<?php

namespace App\Http\Controllers;

use App\Models\Seo;
use Illuminate\Http\Request;

class SeoController extends Controller
{
    public function index()
    {
        return response()->json(Seo::all());
    }

    public function updateAll(Request $request)
    {
        $validated = $request->validate([
            'seos' => 'required|array',
            'seos.*.page' => 'required|string|max:100',
            'seos.*.title' => 'nullable|string|max:255',
            'seos.*.meta_description' => 'nullable|string|max:500',
            'seos.*.og_image' => 'nullable|string|max:500',
        ]);

        foreach ($validated['seos'] as $seoData) {
            Seo::updateOrCreate(
                ['page' => $seoData['page']],
                [
                    'title' => $seoData['title'] ?? '',
                    'meta_description' => $seoData['meta_description'] ?? '',
                    'og_image' => $seoData['og_image'] ?? null,
                ]
            );
        }
        return response()->json(['status' => 'success']);
    }
}
