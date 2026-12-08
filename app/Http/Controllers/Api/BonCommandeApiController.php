<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BonCommande;
use App\Models\PurchaseOrder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BonCommandeApiController extends Controller
{
    public function meta()
    {
        return response()->json([
            'next_ref' => $this->nextReference(),
            'next_code' => $this->nextCode(),
            'date_raw' => now()->toDateString(),
        ]);
    }

    public function index(Request $request)
    {
        $rows = BonCommande::query()
            ->with(['supplier', 'chantier', 'lignes'])
            ->when($request->filled('mois'), function ($q) use ($request) {
                $q->whereRaw("DATE_FORMAT(bon_date, '%Y-%m') = ?", [$request->string('mois')->toString()]);
            })
            ->when($request->filled('fournisseur'), function ($q) use ($request) {
                $value = $request->string('fournisseur')->toString();
                if (ctype_digit($value)) {
                    $q->where('supplier_id', (int) $value);
                } else {
                    $like = '%'.$value.'%';
                    $q->whereHas('supplier', fn ($q) => $q->where('name', 'like', $like));
                }
            })
            ->orderByDesc('bon_date')
            ->orderByDesc('id')
            ->limit(500)
            ->get()
            ->map(fn (BonCommande $bon) => $this->present($bon))
            ->values();

        return response()->json(['data' => $rows]);
    }

    public function store(Request $request)
    {
        $validated = $this->validatePayload($request);

        $bon = DB::transaction(function () use ($request, $validated) {
            $bon = BonCommande::create([
                'code' => $this->nextCode(),
                'reference' => $this->nextReference((int) Carbon::parse($validated['bon_date'])->year),
                'bon_date' => $validated['bon_date'],
                'supplier_id' => $validated['supplier_id'],
                'chantier_id' => $validated['chantier_id'],
                'user_id' => $request->user()?->id,
            ]);
            $this->syncLignes($bon, $validated['lines']);

            return $bon->load(['supplier', 'chantier', 'lignes']);
        });

        return response()->json($this->present($bon), 201);
    }

    public function show(BonCommande $bonCommande)
    {
        return response()->json($this->present($bonCommande->load(['supplier', 'chantier', 'lignes'])));
    }

    public function update(Request $request, BonCommande $bonCommande)
    {
        if ($bonCommande->purchase_order_id) {
            throw ValidationException::withMessages([
                'bon' => 'Ce bon de commande est déjà transféré.',
            ]);
        }

        $validated = $this->validatePayload($request);

        $bon = DB::transaction(function () use ($bonCommande, $validated) {
            $bonCommande->update([
                'bon_date' => $validated['bon_date'],
                'supplier_id' => $validated['supplier_id'],
                'chantier_id' => $validated['chantier_id'],
            ]);
            $this->syncLignes($bonCommande, $validated['lines']);

            return $bonCommande->load(['supplier', 'chantier', 'lignes']);
        });

        return response()->json($this->present($bon));
    }

    public function convertir(BonCommande $bonCommande)
    {
        $order = DB::transaction(function () use ($bonCommande) {
            $bon = BonCommande::query()->whereKey($bonCommande->id)->lockForUpdate()->firstOrFail();
            if ($bon->purchase_order_id) {
                throw ValidationException::withMessages([
                    'bon' => 'Ce bon de commande est déjà transféré.',
                ]);
            }
            $bon->load(['lignes', 'chantier']);
            if ($bon->lignes->isEmpty()) {
                throw ValidationException::withMessages([
                    'lines' => 'Ajoutez au moins une désignation.',
                ]);
            }

            $items = $bon->lignes->map(function ($ligne) {
                $qty = (float) $ligne->quantity;
                $price = (float) $ligne->unit_price;

                return [
                    'article_ref' => $ligne->article_ref,
                    'description' => $ligne->designation,
                    'quantity' => $qty,
                    'unit_price' => $price,
                    'total' => round($qty * $price, 2),
                ];
            });
            $subtotal = round((float) $items->sum('total'), 2);
            $first = $items->first();
            $year = (int) $bon->bon_date->format('Y');

            $order = PurchaseOrder::create([
                'supplier_id' => $bon->supplier_id,
                'chantier_id' => $bon->chantier_id,
                'order_date' => $bon->bon_date->toDateString(),
                'bc_number' => $bon->reference,
                'city' => $bon->chantier?->city,
                'designation' => $first['description'] ?? null,
                'article_ref' => $first['article_ref'] ?? null,
                'unit_price' => $first['unit_price'] ?? 0,
                'quantity' => $first['quantity'] ?? 0,
                'reference' => 'BA-PENDING-'.$bon->id,
                'subtotal' => $subtotal,
                'total_ht' => $subtotal,
                'tva' => 0,
                'total_ttc' => $subtotal,
                'status' => 'valide',
                'notes' => 'Transféré depuis '.$bon->reference,
                'user_id' => request()->user()?->id,
            ]);
            $order->update(['reference' => $this->nextPurchaseReference($year)]);
            foreach ($items as $item) {
                $order->items()->create([
                    'article_ref' => $item['article_ref'],
                    'description' => $item['description'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'tva_rate' => 0,
                    'total' => $item['total'],
                ]);
            }
            $bon->update(['purchase_order_id' => $order->id]);

            return $order->fresh();
        });

        return response()->json([
            'message' => 'Bon de commande transféré.',
            'purchase_order_id' => $order->id,
            'reference' => $order->reference,
        ]);
    }

    private function validatePayload(Request $request): array
    {
        $lines = collect($request->input('lines', []))
            ->filter(function ($line) {
                if (! is_array($line)) {
                    return false;
                }

                return trim((string) ($line['designation'] ?? '')) !== ''
                    || trim((string) ($line['article_ref'] ?? '')) !== ''
                    || ($line['quantity'] ?? '') !== ''
                    || ($line['unit_price'] ?? '') !== '';
            })
            ->values()
            ->all();
        $request->merge(['lines' => $lines]);

        return $request->validate([
            'bon_date' => 'required|date',
            'supplier_id' => 'required|exists:suppliers,id',
            'chantier_id' => 'required|exists:chantiers,id',
            'lines' => 'required|array|min:1',
            'lines.*.article_ref' => 'nullable|string|max:100',
            'lines.*.designation' => 'required|string|max:255',
            'lines.*.quantity' => 'required|numeric|min:0',
            'lines.*.unit_price' => 'required|numeric|min:0',
        ], [
            'bon_date.required' => 'La date est obligatoire.',
            'supplier_id.required' => 'Le fournisseur est obligatoire.',
            'chantier_id.required' => 'Le chantier est obligatoire.',
            'lines.required' => 'Ajoutez au moins une désignation.',
            'lines.min' => 'Ajoutez au moins une désignation.',
            'lines.*.designation.required' => 'La désignation est obligatoire.',
            'lines.*.quantity.required' => 'La quantité est obligatoire.',
            'lines.*.unit_price.required' => 'Le prix unitaire est obligatoire.',
        ]);
    }

    private function syncLignes(BonCommande $bon, array $lines): void
    {
        $bon->lignes()->delete();
        foreach (array_values($lines) as $position => $line) {
            $bon->lignes()->create([
                'article_ref' => trim((string) ($line['article_ref'] ?? '')) ?: null,
                'designation' => trim((string) $line['designation']),
                'quantity' => $line['quantity'],
                'unit_price' => round((float) $line['unit_price'], 2),
                'position' => $position,
            ]);
        }
    }

    private function nextCode(): string
    {
        $last = BonCommande::query()
            ->where('code', 'like', 'BC%')
            ->orderByDesc('id')
            ->value('code');
        $n = 1;
        if (is_string($last) && preg_match('/(\d+)$/', $last, $match)) {
            $n = ((int) $match[1]) + 1;
        }

        return 'BC'.str_pad((string) $n, 4, '0', STR_PAD_LEFT);
    }

    private function nextReference(?int $year = null): string
    {
        $year ??= (int) now()->year;
        $last = BonCommande::query()
            ->where('reference', 'like', "BC-{$year}-%")
            ->orderByDesc('id')
            ->value('reference');
        $n = 1;
        if (is_string($last) && preg_match('/(\d+)$/', $last, $match)) {
            $n = ((int) $match[1]) + 1;
        }

        return sprintf('BC-%d-%03d', $year, $n);
    }

    private function nextPurchaseReference(int $year): string
    {
        $prefix = 'B-A'.substr((string) $year, -2).'/';
        $last = PurchaseOrder::query()
            ->where('reference', 'like', $prefix.'%')
            ->pluck('reference')
            ->map(fn ($reference) => (int) substr((string) $reference, strrpos((string) $reference, '/') + 1))
            ->max() ?? 0;

        return $prefix.str_pad((string) ($last + 1), 4, '0', STR_PAD_LEFT);
    }

    private function present(BonCommande $bon): array
    {
        $qty = 0.0;
        $total = 0.0;
        $lines = $bon->lignes->map(function ($ligne) use (&$qty, &$total) {
            $lineQty = (float) $ligne->quantity;
            $price = (float) $ligne->unit_price;
            $subtotal = round($lineQty * $price, 2);
            $qty += $lineQty;
            $total += $subtotal;

            return [
                'id' => $ligne->id,
                'article_ref' => $ligne->article_ref ?? '',
                'designation' => $ligne->designation,
                'quantity' => $this->trimQty($lineQty),
                'unit_price' => number_format($price, 2, '.', ''),
                'subtotal' => number_format($subtotal, 2, '.', ''),
            ];
        })->values()->all();

        return [
            'id' => $bon->id,
            'code' => $bon->code,
            'reference' => $bon->reference,
            'date' => $bon->bon_date?->format('d/m/Y') ?? '',
            'date_raw' => $bon->bon_date?->format('Y-m-d') ?? '',
            'supplier_id' => $bon->supplier_id,
            'fournisseur' => $bon->supplier?->name ?? '',
            'chantier_id' => $bon->chantier_id,
            'chantier' => $bon->chantier?->name ?? '',
            'qte' => $this->trimQty($qty),
            'total' => number_format($total, 2, '.', ''),
            'purchase_order_id' => $bon->purchase_order_id,
            'converted' => (bool) $bon->purchase_order_id,
            'lines' => $lines,
        ];
    }

    private function trimQty(float $qty): string
    {
        $formatted = rtrim(rtrim(number_format($qty, 3, '.', ''), '0'), '.');

        return $formatted === '' ? '0' : $formatted;
    }
}
