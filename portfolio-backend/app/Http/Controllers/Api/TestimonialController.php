<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Testimonial;
use Illuminate\Http\Request;

class TestimonialController extends Controller
{
    public function index()
    {
        return response()->json(Testimonial::orderBy('created_at', 'desc')->get());
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'author' => 'required|string',
            'role' => 'nullable|string',
            'content' => 'required|string',
            'avatar' => 'nullable|string',
            'rating' => 'nullable|integer|min:1|max:5',
        ]);

        $testimonial = Testimonial::create($validated);
        return response()->json($testimonial, 201);
    }

    public function update(Request $request, $id)
    {
        $testimonial = Testimonial::findOrFail($id);
        $validated = $request->validate([
            'author' => 'sometimes|required|string|max:255',
            'role' => 'nullable|string|max:255',
            'content' => 'sometimes|required|string|max:5000',
            'avatar' => 'nullable|string|max:500',
            'rating' => 'nullable|integer|min:1|max:5',
        ]);
        $testimonial->update($validated);
        return response()->json($testimonial);
    }

    public function destroy($id)
    {
        Testimonial::findOrFail($id)->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
