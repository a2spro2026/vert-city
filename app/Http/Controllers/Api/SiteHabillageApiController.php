<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SiteHabillagePhoto;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class SiteHabillageApiController extends Controller
{
    public function index(Request $request)
    {
        $kind = $request->string('kind')->toString();

        $rows = SiteHabillagePhoto::query()
            ->when(in_array($kind, SiteHabillagePhoto::KINDS, true), fn ($q) => $q->where('kind', $kind))
            ->orderBy('kind')
            ->orderBy('position')
            ->orderByDesc('id')
            ->get()
            ->map(fn (SiteHabillagePhoto $photo) => $this->present($photo))
            ->values();

        return response()->json(['data' => $rows]);
    }

    public function store(Request $request)
    {
        $validated = $this->validatePayload($request, true);

        $path = $request->file('image')->store('habillage', 'public');
        $position = (int) (SiteHabillagePhoto::query()->where('kind', $validated['kind'])->max('position') ?? 0) + 1;

        $photo = SiteHabillagePhoto::query()->create([
            'kind' => $validated['kind'],
            'title' => $validated['title'],
            'subtitle' => $validated['subtitle'] ?? null,
            'image_path' => $path,
            'position' => $position,
            'is_active' => array_key_exists('is_active', $validated)
                ? filter_var($validated['is_active'], FILTER_VALIDATE_BOOLEAN)
                : true,
        ]);

        return response()->json($this->present($photo), 201);
    }

    public function update(Request $request, SiteHabillagePhoto $site_habillage)
    {
        $validated = $this->validatePayload($request, false);

        $data = [
            'kind' => $validated['kind'] ?? $site_habillage->kind,
            'title' => $validated['title'] ?? $site_habillage->title,
            'subtitle' => array_key_exists('subtitle', $validated) ? $validated['subtitle'] : $site_habillage->subtitle,
            'is_active' => array_key_exists('is_active', $validated)
                ? filter_var($validated['is_active'], FILTER_VALIDATE_BOOLEAN)
                : $site_habillage->is_active,
        ];

        if ($request->hasFile('image')) {
            $this->deleteImage($site_habillage);
            $data['image_path'] = $request->file('image')->store('habillage', 'public');
        }

        $site_habillage->update($data);

        return response()->json($this->present($site_habillage->fresh()));
    }

    public function destroy(SiteHabillagePhoto $site_habillage)
    {
        $this->deleteImage($site_habillage);
        $site_habillage->delete();

        return response()->json(['message' => 'Photo supprimée']);
    }

    private function validatePayload(Request $request, bool $creating): array
    {
        return $request->validate([
            'kind' => [$creating ? 'required' : 'sometimes', Rule::in(SiteHabillagePhoto::KINDS)],
            'title' => [$creating ? 'required' : 'sometimes', 'string', 'max:255'],
            'subtitle' => 'nullable|string|max:255',
            'image' => [$creating ? 'required' : 'nullable', 'image', 'max:5120'],
            'is_active' => 'nullable|boolean',
        ], [
            'kind.required' => 'Le type est obligatoire.',
            'kind.in' => 'Type invalide.',
            'title.required' => 'Le titre est obligatoire.',
            'image.required' => 'Choisissez une photo.',
            'image.image' => 'Le fichier doit être une image.',
            'image.max' => 'La photo ne doit pas dépasser 5 Mo.',
        ]);
    }

    private function present(SiteHabillagePhoto $photo): array
    {
        return [
            'id' => $photo->id,
            'kind' => $photo->kind,
            'title' => $photo->title,
            'subtitle' => $photo->subtitle,
            'image_url' => $photo->imageUrl(),
            'position' => $photo->position,
            'is_active' => (bool) $photo->is_active,
        ];
    }

    private function deleteImage(SiteHabillagePhoto $photo): void
    {
        if ($photo->image_path && Storage::disk('public')->exists($photo->image_path)) {
            Storage::disk('public')->delete($photo->image_path);
        }
    }
}
