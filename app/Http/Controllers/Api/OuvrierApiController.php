<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Ouvrier;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class OuvrierApiController extends Controller
{
    private const STATUTS = [
        'salarie' => 'Salarié',
        'journalier' => 'Journalier',
        'forfaitaire' => 'Forfaitaire',
    ];

    public function meta()
    {
        return response()->json([
            'next_ref' => $this->nextReference(),
            'date_raw' => now()->toDateString(),
            'statuts' => collect(self::STATUTS)->map(fn ($label, $value) => [
                'value' => $value,
                'label' => $label,
            ])->values(),
        ]);
    }

    public function index(Request $request)
    {
        $rows = Ouvrier::query()
            ->with('chantier')
            ->when($request->filled('mois'), function ($q) use ($request) {
                $q->whereRaw("DATE_FORMAT(entry_date, '%Y-%m') = ?", [$request->string('mois')->toString()]);
            })
            ->when($request->filled('chantier'), function ($q) use ($request) {
                $like = '%'.$request->string('chantier').'%';
                $q->whereHas('chantier', fn ($q) => $q->where('name', 'like', $like));
            })
            ->when($request->filled('nom'), function ($q) use ($request) {
                $q->where('full_name', 'like', '%'.$request->string('nom').'%');
            })
            ->orderByDesc('entry_date')
            ->orderByDesc('id')
            ->limit(500)
            ->get()
            ->map(fn (Ouvrier $ouvrier) => $this->present($ouvrier))
            ->values();

        return response()->json(['data' => $rows]);
    }

    public function store(Request $request)
    {
        $validated = $this->withTotals($this->validatePayload($request));

        $ouvrier = DB::transaction(function () use ($request, $validated) {
            return Ouvrier::create([
                ...$validated,
                'reference' => $this->nextReference(),
                'user_id' => $request->user()?->id,
            ])->load('chantier');
        });

        return response()->json($this->present($ouvrier), 201);
    }

    public function show(Ouvrier $ouvrier)
    {
        return response()->json($this->present($ouvrier->load('chantier')));
    }

    public function update(Request $request, Ouvrier $ouvrier)
    {
        $ouvrier->update($this->withTotals($this->validatePayload($request)));

        return response()->json($this->present($ouvrier->load('chantier')));
    }

    public function suspend(Ouvrier $ouvrier)
    {
        $ouvrier->update(['suspended' => ! $ouvrier->suspended]);

        return response()->json($this->present($ouvrier->load('chantier')));
    }

    public function destroy(Ouvrier $ouvrier)
    {
        $ouvrier->delete();

        return response()->json(['message' => 'Ouvrier supprimé']);
    }

    private function validatePayload(Request $request): array
    {
        return $request->validate([
            'entry_date' => 'required|date',
            'full_name' => 'required|string|max:255',
            'tache' => 'nullable|string|max:255',
            'statut' => 'required|in:'.implode(',', array_keys(self::STATUTS)),
            'remuneration' => 'required|numeric|min:0',
            'jours' => 'nullable|integer|min:0',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
            'chantier_id' => 'nullable|exists:chantiers,id',
        ], [
            'entry_date.required' => 'La date est obligatoire.',
            'full_name.required' => 'Le nom complet est obligatoire.',
            'statut.required' => 'Le statut est obligatoire.',
            'statut.in' => 'Choisissez salarié, journalier ou forfaitaire.',
            'remuneration.required' => 'La rémunération est obligatoire.',
            'remuneration.numeric' => 'La rémunération doit être un nombre.',
            'jours.integer' => 'Le nombre de jours doit être un entier.',
        ]);
    }

    private function withTotals(array $validated): array
    {
        $jours = null;
        if (! empty($validated['start_date']) && ! empty($validated['end_date'])) {
            $start = Carbon::parse($validated['start_date'])->startOfDay();
            $end = Carbon::parse($validated['end_date'])->startOfDay();
            if ($end->greaterThanOrEqualTo($start)) {
                $jours = $start->diff($end)->days + 1;
            }
        }
        $validated['jours'] = $jours;

        $rate = (float) $validated['remuneration'];
        $validated['remuneration_total'] = round($rate * (int) ($jours ?? 0), 2);

        return $validated;
    }

    private function nextReference(): string
    {
        $last = Ouvrier::query()
            ->where('reference', 'like', 'OV%')
            ->orderByDesc('id')
            ->value('reference');
        $n = 1;
        if (is_string($last) && preg_match('/(\d+)$/', $last, $match)) {
            $n = ((int) $match[1]) + 1;
        }

        return 'OV'.str_pad((string) $n, 4, '0', STR_PAD_LEFT);
    }

    private function present(Ouvrier $ouvrier): array
    {
        return [
            'id' => $ouvrier->id,
            'reference' => $ouvrier->reference,
            'date' => $ouvrier->entry_date?->format('d/m/Y') ?? '',
            'date_raw' => $ouvrier->entry_date?->format('Y-m-d') ?? '',
            'nom' => $ouvrier->full_name,
            'tache' => $ouvrier->tache ?? '',
            'statut' => $ouvrier->statut,
            'statut_label' => self::STATUTS[$ouvrier->statut] ?? $ouvrier->statut,
            'remuneration' => number_format((float) $ouvrier->remuneration, 2, '.', ''),
            'jours' => $ouvrier->jours,
            'remuneration_total' => number_format((float) $ouvrier->remuneration_total, 2, '.', ''),
            'date_debut' => $ouvrier->start_date?->format('d/m/Y') ?? '',
            'date_debut_raw' => $ouvrier->start_date?->format('Y-m-d') ?? '',
            'date_fin' => $ouvrier->end_date?->format('d/m/Y') ?? '',
            'date_fin_raw' => $ouvrier->end_date?->format('Y-m-d') ?? '',
            'chantier_id' => $ouvrier->chantier_id,
            'chantier' => $ouvrier->chantier?->name ?? '',
            'suspended' => (bool) $ouvrier->suspended,
        ];
    }
}
