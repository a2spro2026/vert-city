<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Chantier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ChantierApiController extends Controller
{
    public function index(Request $request)
    {
        $query = Chantier::query()
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = $request->string('search')->toString();
                $q->where(function ($q) use ($s) {
                    $q->where('name', 'like', "%{$s}%")
                        ->orWhere('reference', 'like', "%{$s}%")
                        ->orWhere('city', 'like', "%{$s}%");
                });
            })
            ->when($request->filled('chantier'), fn ($q) => $q->where('name', 'like', '%'.$request->string('chantier').'%'))
            ->when($request->filled('ville'), fn ($q) => $q->where('city', 'like', '%'.$request->string('ville').'%'))
            ->when($request->filled('mois'), function ($q) use ($request) {
                $mois = $request->string('mois')->toString();
                $q->whereRaw("DATE_FORMAT(COALESCE(entry_date, start_date, created_at), '%Y-%m') = ?", [$mois]);
            })
            ->when($request->status, fn ($q, $s) => $q->where('status', $s))
            ->when($request->boolean('archived'), fn ($q) => $q->where('archived', true), fn ($q) => $q->where('archived', false))
            ->orderByDesc('entry_date')
            ->orderByDesc('id');

        $rows = $query->limit(500)->get()->map(fn (Chantier $chantier) => $this->present($chantier))->values();

        return response()->json(['data' => $rows]);
    }

    public function store(Request $request)
    {
        $validated = $this->validatePayload($request);
        $validated['reference'] = $this->nextReference();
        $validated['status'] = 'planifie';
        $validated['budget'] = $validated['budget'] ?? 0;
        $validated['entry_date'] = $validated['entry_date'] ?? now()->toDateString();

        $chantier = Chantier::create($validated);

        return response()->json($this->present($chantier), 201);
    }

    public function show(Chantier $chantier)
    {
        return response()->json($this->present($chantier));
    }

    public function update(Request $request, Chantier $chantier)
    {
        $chantier->update($this->validatePayload($request, $chantier));

        return response()->json($this->present($chantier->fresh()));
    }

    public function destroy(Chantier $chantier)
    {
        $this->deleteDocument($chantier);
        $chantier->delete();

        return response()->json(['message' => 'Chantier supprimé']);
    }

    public function archive(Chantier $chantier)
    {
        $chantier->update(['archived' => true, 'status' => 'termine']);

        return response()->json($this->present($chantier->fresh()));
    }

    public function import(Request $request, Chantier $chantier)
    {
        $request->validate([
            'file' => 'required|file|max:10240|mimes:pdf,jpg,jpeg,png,webp,doc,docx,xls,xlsx',
        ], [
            'file.required' => 'Choisissez un fichier à importer.',
            'file.mimes' => 'Formats acceptés : PDF, image, Word ou Excel.',
            'file.max' => 'Le fichier ne doit pas dépasser 10 Mo.',
        ]);

        $file = $request->file('file');
        $this->deleteDocument($chantier);
        $path = $file->store('chantiers', 'public');
        $chantier->update([
            'document_path' => $path,
            'document_name' => $file->getClientOriginalName(),
        ]);

        return response()->json($this->present($chantier->fresh()));
    }

    private function validatePayload(Request $request, ?Chantier $chantier = null): array
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'city' => 'nullable|string|max:255',
            'statut_ouvrage' => 'nullable|in:etat,public',
            'description' => 'nullable|string',
            'bureau_architecte' => 'nullable|string|max:255',
            'bureau_etude' => 'nullable|string|max:255',
            'chef_chantier' => 'nullable|string|max:255',
            'maitre_ouvrage' => 'nullable|string|max:255',
            'budget' => 'nullable|numeric|min:0',
            'delai_travaux' => 'nullable|string|max:120',
            'entry_date' => 'nullable|date',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
            'client_id' => ['nullable', Rule::exists('clients', 'id')],
        ], [
            'name.required' => 'Le titre du chantier est obligatoire.',
            'statut_ouvrage.in' => 'Le statut doit être État ou Public.',
            'end_date.date' => 'La date de fin est invalide.',
            'start_date.date' => 'La date de début est invalide.',
            'entry_date.date' => 'La date est invalide.',
            'budget.numeric' => 'Le budget doit être un montant.',
        ]);

        $computedEnd = $this->computedEndDate($validated['start_date'] ?? null, $validated['delai_travaux'] ?? null);
        if ($computedEnd) {
            $validated['end_date'] = $computedEnd;
        }

        $validated['budget'] = number_format((float) ($validated['budget'] ?? ($chantier->budget ?? 0)), 2, '.', '');

        return $validated;
    }

    private function computedEndDate(?string $start, ?string $delay): ?string
    {
        $start = trim((string) $start);
        $delay = trim((string) $delay);
        if ($start === '' || $delay === '' || ! preg_match('/(\d+(?:[.,]\d+)?)/', $delay, $match)) {
            return null;
        }

        $n = (float) str_replace(',', '.', $match[1]);
        if ($n <= 0) {
            return null;
        }

        $date = \Carbon\Carbon::parse($start)->startOfDay();
        $text = mb_strtolower($delay);

        if (preg_match('/jour|\d\s*j\b/u', $text)) {
            $date->addDays((int) round($n));
        } elseif (str_contains($text, 'semaine')) {
            $date->addDays((int) round($n * 7));
        } elseif (preg_match('/\ban/u', $text)) {
            $date->addMonths((int) round($n * 12));
        } else {
            $whole = (int) $n;
            $date->addMonths($whole);
            $fraction = $n - $whole;
            if ($fraction > 0) {
                $date->addDays((int) round($fraction * 30));
            }
        }

        return $date->toDateString();
    }

    private function nextReference(): string
    {
        $year = now()->year;
        $last = Chantier::query()
            ->where('reference', 'like', "CH-{$year}-%")
            ->orderByDesc('id')
            ->value('reference');
        $n = 1;
        if (is_string($last) && preg_match('/(\d+)$/', $last, $match)) {
            $n = ((int) $match[1]) + 1;
        }

        return sprintf('CH-%d-%03d', $year, $n);
    }

    private function present(Chantier $chantier): array
    {
        $date = $chantier->entry_date ?? $chantier->start_date;

        return [
            'id' => $chantier->id,
            'reference' => $chantier->reference,
            'date' => $date?->format('d/m/Y') ?? '',
            'date_raw' => $date?->format('Y-m-d') ?? '',
            'ville' => $chantier->city ?? '',
            'statut' => $chantier->statut_ouvrage ?? '',
            'titre' => $chantier->name,
            'description' => $chantier->description ?? '',
            'bureau_architecte' => $chantier->bureau_architecte ?? '',
            'bureau_etude' => $chantier->bureau_etude ?? '',
            'chef_chantier' => $chantier->chef_chantier ?? '',
            'maitre_ouvrage' => $chantier->maitre_ouvrage ?? '',
            'budget' => number_format((float) $chantier->budget, 2, '.', ''),
            'delai_travaux' => $chantier->delai_travaux ?? '',
            'date_debut' => $chantier->start_date?->format('d/m/Y') ?? '',
            'date_debut_raw' => $chantier->start_date?->format('Y-m-d') ?? '',
            'date_fin' => $chantier->end_date?->format('d/m/Y') ?? '',
            'date_fin_raw' => $chantier->end_date?->format('Y-m-d') ?? '',
            'document_url' => $chantier->document_path ? Storage::disk('public')->url($chantier->document_path) : null,
            'document_name' => $chantier->document_name,
        ];
    }

    private function deleteDocument(Chantier $chantier): void
    {
        if ($chantier->document_path) {
            Storage::disk('public')->delete($chantier->document_path);
        }
    }
}
