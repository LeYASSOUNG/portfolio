<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Certificate;
use Illuminate\Http\Request;

class CertificateController extends Controller
{
    private function rules(): array
    {
        return [
            'title' => 'required|string|max:255',
            'issuer' => 'required|string|max:255',
            'issued_at' => 'nullable|date',
            'image' => 'nullable|string|max:500',
            'credential_url' => 'nullable|url|max:500',
            'description' => 'nullable|string|max:2000',
        ];
    }

    public function index()
    {
        return response()->json(
            Certificate::orderByRaw('issued_at IS NULL')->orderBy('issued_at', 'desc')->orderBy('id', 'desc')->get()
        );
    }

    public function store(Request $request)
    {
        $certificate = Certificate::create($request->validate($this->rules()));
        return response()->json($certificate, 201);
    }

    public function update(Request $request, string $id)
    {
        $certificate = Certificate::findOrFail($id);
        $certificate->update($request->validate($this->rules()));
        return response()->json($certificate);
    }

    public function destroy(string $id)
    {
        Certificate::findOrFail($id)->delete();
        return response()->json(null, 204);
    }
}
