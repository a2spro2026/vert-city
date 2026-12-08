<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BonChantier;
use App\Models\Chantier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BonChantierApiController extends Controller
{
    public function meta()
    {
        return response()->json([
            'next_ref' => $this->nextReference(),
            'date_raw' => now()->toDateString(),
        ]);
    }

    public function index(Request $request)
    {
        $rows = BonChantier::query()
            ->with(['chantier', 'lignes'])
            ->when($request->filled('mois'), function ($q) use ($request) {
                $q->whereRaw("DATE_FORMAT(bon_date, '%Y-%m') = ?", [$request->string('mois')->toString()]);
            })
            ->when($request->filled('chantier'), function ($q) use ($request) {
                $like = '%'.$request->string('chantier').'%';
                $q->whereHas('chantier', fn ($q) => $q->where('name', 'like', $like));
            })
            ->orderByDesc('bon_date')
            ->orderByDesc('id')
            ->limit(500)
            ->get()
            ->map(fn (BonChantier $bon) => $this->present($bon))
            ->values();

        return response()->json(['data' => $rows]);
    }

    public function store(Request $request)
    {
        $validated = $this->validatePayload($request);
        $chantier = Chantier::findOrFail($validated['chantier_id']);

        $bon = DB::transaction(function () use ($request, $validated, $chantier) {
            $bon = BonChantier::create([
                'reference' => $this->nextReference(),
                'bon_date' => $validated['bon_date'],
                'chantier_id' => $chantier->id,
                'ville' => $chantier->city,
                'chef_chantier' => $chantier->chef_chantier,
                'responsable' => $validated['responsable'] ?? null,
                'etat_trav' => $validated['etat_trav'] ?? null,
                'user_id' => $request->user()?->id,
            ]);
            $this->syncLignes($bon, $validated['lines']);

            return $bon->load(['chantier', 'lignes']);
        });

        return response()->json($this->present($bon), 201);
    }

    public function show(BonChantier $bonChantier)
    {
        return response()->json($this->present($bonChantier->load(['chantier', 'lignes'])));
    }

    public function update(Request $request, BonChantier $bonChantier)
    {
        $validated = $this->validatePayload($request);
        $chantier = Chantier::findOrFail($validated['chantier_id']);

        $bon = DB::transaction(function () use ($bonChantier, $validated, $chantier) {
            $bonChantier->update([
                'bon_date' => $validated['bon_date'],
                'chantier_id' => $chantier->id,
                'ville' => $chantier->city,
                'chef_chantier' => $chantier->chef_chantier,
                'responsable' => $validated['responsable'] ?? null,
                'etat_trav' => $validated['etat_trav'] ?? null,
            ]);
            $this->syncLignes($bonChantier, $validated['lines']);

            return $bonChantier->load(['chantier', 'lignes']);
        });

        return response()->json($this->present($bon));
    }

    public function destroy(BonChantier $bonChantier)
    {
        $bonChantier->delete();

        return response()->json(['message' => 'Bon chantier supprimé']);
    }

    private function validatePayload(Request $request): array
    {
        return $request->validate([
            'bon_date' => 'required|date',
            'chantier_id' => 'required|exists:chantiers,id',
            'responsable' => 'nullable|string|max:255',
            'etat_trav' => 'nullable|string|max:255',
            'lines' => 'required|array|min:1',
            'lines.*.designation' => 'required|string|max:255',
            'lines.*.quantity' => 'required|numeric|min:0',
            'lines.*.unit' => 'nullable|string|max:20',
        ], [
            'bon_date.required' => 'La date est obligatoire.',
            'chantier_id.required' => 'Choisissez un chantier.',
            'lines.required' => 'Ajoutez au moins une désignation.',
            'lines.min' => 'Ajoutez au moins une désignation.',
            'lines.*.designation.required' => 'La désignation est obligatoire.',
            'lines.*.quantity.required' => 'La quantité est obligatoire.',
            'lines.*.quantity.numeric' => 'La quantité doit être un nombre.',
        ]);
    }

    private function syncLignes(BonChantier $bon, array $lines): void
    {
        $bon->lignes()->delete();
        foreach (array_values($lines) as $index => $line) {
            $bon->lignes()->create([
                'designation' => $line['designation'],
                'quantity' => $line['quantity'],
                'unit' => $line['unit'] ?? null,
                'position' => $index,
            ]);
        }
    }

    private function nextReference(): string
    {
        $year = now()->year;
        $last = BonChantier::query()
            ->where('reference', 'like', "BN-{$year}-%")
            ->orderByDesc('id')
            ->value('reference');
        $n = 1;
        if (is_string($last) && preg_match('/(\d+)$/', $last, $match)) {
            $n = ((int) $match[1]) + 1;
        }

        return sprintf('BN-%d-%03d', $year, $n);
    }

    private function present(BonChantier $bon): array
    {
        $lignes = $bon->lignes->map(fn ($ligne) => [
            'id' => $ligne->id,
            'designation' => $ligne->designation,
            'quantity' => $this->qte($ligne->quantity),
            'unit' => $ligne->unit ?? '',
        ])->values();
        $total = $bon->lignes->sum(fn ($ligne) => (float) $ligne->quantity);
        $units = $bon->lignes->pluck('unit')->filter()->unique()->values();

        return [
            'id' => $bon->id,
            'reference' => $bon->reference,
            'date' => $bon->bon_date?->format('d/m/Y') ?? '',
            'date_raw' => $bon->bon_date?->format('Y-m-d') ?? '',
            'chantier_id' => $bon->chantier_id,
            'chantier' => $bon->chantier?->name ?? '',
            'ville' => $bon->ville ?: ($bon->chantier?->city ?? ''),
            'chef_chantier' => $bon->chef_chantier ?: ($bon->chantier?->chef_chantier ?? ''),
            'responsable' => $bon->responsable ?? '',
            'etat_trav' => $bon->etat_trav ?? '',
            'qte' => $this->qte($total),
            'unite' => $units->count() === 1 ? $units->first() : ($units->count() > 1 ? $units->implode(' / ') : ''),
            'lines' => $lignes,
        ];
    }

    private function qte(mixed $value): string
    {
        $formatted = number_format((float) $value, 3, '.', '');
        $trimmed = rtrim(rtrim($formatted, '0'), '.');

        return $trimmed === '' ? '0' : $trimmed;
    }
}
