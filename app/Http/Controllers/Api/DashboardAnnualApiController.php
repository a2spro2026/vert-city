<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Charge;
use App\Models\Chantier;
use App\Models\PurchaseOrder;
use App\Models\SaleOrder;
use App\Models\SupplierPayment;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Tableau de bord GR-HASSOUNI : KPI chantiers / achats / soldes / dépenses / marge,
 * diagrammes achats-dépenses par chantier et évolution des ventes appartements.
 */
class DashboardAnnualApiController extends Controller
{
    private const MONTH_LABELS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];

    private const SALE_AMOUNT_SQL = 'IF(total_ttc <> 0, total_ttc, COALESCE(subtotal, 0))';

    public function index(Request $request)
    {
        $year = (int) $request->input('exercice', now()->year);
        if ($year < 2000 || $year > 2100) {
            $year = (int) now()->year;
        }
        $mois = (string) $request->input('mois', '');
        $mois = (preg_match('/^\d{4}-\d{2}$/', $mois) && str_starts_with($mois, $year.'-')) ? $mois : null;
        $vue = $request->input('vue') === 'annee' ? 'annee' : 'mois';

        [$from, $to] = $this->range($year, $mois);
        $prevYear = $year - 1;
        $prevMois = $mois ? $prevYear.substr($mois, 4) : null;
        [$prevFrom, $prevTo] = $this->range($prevYear, $prevMois);

        $achats = $this->purchasesTotal($from, $to);
        $prevAchats = $this->purchasesTotal($prevFrom, $prevTo);
        $ventes = $this->salesTotal($from, $to);
        $prevVentes = $this->salesTotal($prevFrom, $prevTo);
        $depenses = $this->chargesTotal($from, $to);
        $prevDepenses = $this->chargesTotal($prevFrom, $prevTo);
        $margeNette = round($ventes - $achats - $depenses, 2);
        $prevMargeNette = round($prevVentes - $prevAchats - $prevDepenses, 2);
        $soldeFournisseurs = $this->soldeFournisseursTotal();
        $nombreChantiers = Chantier::query()->where('archived', false)->count();

        $delta = fn (float $now, float $before): ?float => abs($before) > 0.009
            ? round(($now - $before) / abs($before) * 100, 1)
            : null;

        $card = fn (float $now, float $before): array => [
            'value' => round($now, 2),
            'prev' => round($before, 2),
            'delta_pct' => $delta($now, $before),
        ];

        return response()->json([
            'data' => [
                'kpis' => [
                    'nombre_chantiers' => $nombreChantiers,
                    'valeurs_achats' => $card($achats, $prevAchats),
                    'solde_fournisseurs' => [
                        'value' => $soldeFournisseurs,
                        'prev' => null,
                        'delta_pct' => null,
                    ],
                    'couts_depenses' => $card($depenses, $prevDepenses),
                    'marge_nette' => $card($margeNette, $prevMargeNette),
                ],
                'charts' => [
                    'par_chantier' => $this->achatsDepensesParChantier($from, $to),
                    'ventes_appartements' => $vue === 'annee'
                        ? $this->ventesParAnnee()
                        : $this->ventesParMois($year),
                ],
            ],
            'meta' => [
                'exercice' => $year,
                'mois' => $mois,
                'vue' => $vue,
                'exercice_precedent' => $prevYear,
            ],
        ]);
    }

    /** @return array{0: string, 1: string} */
    private function range(int $year, ?string $mois): array
    {
        if ($mois) {
            $d = Carbon::createFromFormat('Y-m-d', $mois.'-01');

            return [$d->toDateString(), $d->copy()->endOfMonth()->toDateString()];
        }

        return [$year.'-01-01', $year.'-12-31'];
    }

    private function notCancelled(): \Closure
    {
        return fn ($q) => $q->whereNull('status')->orWhere('status', '!=', 'annule');
    }

    private function purchasesTotal(string $from, string $to): float
    {
        return (float) PurchaseOrder::query()
            ->where($this->notCancelled())
            ->whereBetween('order_date', [$from, $to])
            ->sum('total_ttc');
    }

    private function salesTotal(string $from, string $to): float
    {
        return (float) SaleOrder::query()
            ->where($this->notCancelled())
            ->whereBetween('order_date', [$from, $to])
            ->selectRaw('SUM('.self::SALE_AMOUNT_SQL.') as total')
            ->value('total');
    }

    private function chargesTotal(string $from, string $to): float
    {
        return (float) Charge::query()->whereBetween('charge_date', [$from, $to])->sum('montant');
    }

    private function soldeFournisseursTotal(): float
    {
        $achats = PurchaseOrder::query()
            ->where($this->notCancelled())
            ->selectRaw('supplier_id, SUM(total_ttc) as total')
            ->groupBy('supplier_id')
            ->pluck('total', 'supplier_id');

        $paiements = SupplierPayment::query()
            ->selectRaw('supplier_id, SUM(montant) as total')
            ->groupBy('supplier_id')
            ->pluck('total', 'supplier_id');

        $ids = $achats->keys()->merge($paiements->keys())->unique()->filter();

        return round($ids->sum(function ($id) use ($achats, $paiements) {
            return max((float) ($achats[$id] ?? 0) - (float) ($paiements[$id] ?? 0), 0);
        }), 2);
    }

    /**
     * @return list<array{label: string, achats: float, depenses: float}>
     */
    private function achatsDepensesParChantier(string $from, string $to): array
    {
        $achats = PurchaseOrder::query()
            ->where($this->notCancelled())
            ->whereBetween('order_date', [$from, $to])
            ->whereNotNull('chantier_id')
            ->selectRaw('chantier_id, SUM(total_ttc) as total')
            ->groupBy('chantier_id')
            ->pluck('total', 'chantier_id');

        $depenses = Charge::query()
            ->whereBetween('charge_date', [$from, $to])
            ->whereNotNull('chantier_id')
            ->selectRaw('chantier_id, SUM(montant) as total')
            ->groupBy('chantier_id')
            ->pluck('total', 'chantier_id');

        $ids = $achats->keys()->merge($depenses->keys())->unique()->filter()->values();
        if ($ids->isEmpty()) {
            return [];
        }

        $names = Chantier::query()->whereIn('id', $ids)->pluck('name', 'id');

        return $ids
            ->map(function ($id) use ($achats, $depenses, $names) {
                $a = round((float) ($achats[$id] ?? 0), 2);
                $d = round((float) ($depenses[$id] ?? 0), 2);

                return [
                    'label' => $names[$id] ?? 'Chantier #'.$id,
                    'achats' => $a,
                    'depenses' => $d,
                    'total' => $a + $d,
                ];
            })
            ->sortByDesc('total')
            ->take(12)
            ->values()
            ->map(fn (array $row) => [
                'label' => $row['label'],
                'achats' => $row['achats'],
                'depenses' => $row['depenses'],
            ])
            ->all();
    }

    /**
     * @return list<array{label: string, value: float}>
     */
    private function ventesParMois(int $year): array
    {
        $byMonth = SaleOrder::query()
            ->where($this->notCancelled())
            ->whereBetween('order_date', [$year.'-01-01', $year.'-12-31'])
            ->selectRaw('MONTH(order_date) as m, SUM('.self::SALE_AMOUNT_SQL.') as total')
            ->groupBy('m')
            ->pluck('total', 'm');

        $rows = [];
        for ($m = 1; $m <= 12; $m++) {
            $rows[] = [
                'label' => self::MONTH_LABELS[$m - 1],
                'value' => round((float) ($byMonth[$m] ?? 0), 2),
            ];
        }

        return $rows;
    }

    /**
     * @return list<array{label: string, value: float}>
     */
    private function ventesParAnnee(): array
    {
        $byYear = SaleOrder::query()
            ->where($this->notCancelled())
            ->whereNotNull('order_date')
            ->selectRaw('YEAR(order_date) as y, SUM('.self::SALE_AMOUNT_SQL.') as total')
            ->groupBy('y')
            ->orderBy('y')
            ->pluck('total', 'y');

        $years = $byYear->keys()->map(fn ($y) => (int) $y)->filter()->values();
        $current = (int) now()->year;
        $first = min($years->first() ?? $current - 4, $current - 4);
        $last = max($years->last() ?? $current, $current);

        $rows = [];
        for ($y = $first; $y <= $last; $y++) {
            $rows[] = [
                'label' => (string) $y,
                'value' => round((float) ($byYear[$y] ?? 0), 2),
            ];
        }

        return $rows;
    }
}
