import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    BarChart3, Building2, RefreshCw, Scale, ShoppingCart, TrendingDown, TrendingUp, Wallet,
} from 'lucide-react';
import api from '../../lib/api';
import ExercicePills, { currentExercice, monthOptionsForExercice } from '../ExercicePills';
import { BarsChart, FilterField, Panel, inputClass } from '../analysis/AnalysisParts';

const COLORS = { achats: '#2563eb', depenses: '#f97316', ventes: '#16a34a' };

const emptyData = {
    kpis: {
        nombre_chantiers: 0,
        valeurs_achats: { value: 0, delta_pct: null },
        solde_fournisseurs: { value: 0, delta_pct: null },
        couts_depenses: { value: 0, delta_pct: null },
        marge_nette: { value: 0, delta_pct: null },
    },
    charts: {
        par_chantier: [],
        ventes_appartements: [],
    },
};

const money0 = (v) => (Number(v) || 0).toLocaleString('fr-FR', { maximumFractionDigits: 0 });
const signedPct = (v) => `${v > 0 ? '+' : ''}${(Number(v) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

const CARD_TONES = {
    blue: 'bg-gradient-to-br from-blue-100 via-blue-50 to-white border-blue-200 text-blue-700 dark:from-blue-900/50 dark:via-blue-950/50 dark:to-slate-900 dark:border-blue-800/60 dark:text-blue-300',
    green: 'bg-gradient-to-br from-emerald-100 via-emerald-50 to-white border-emerald-200 text-emerald-700 dark:from-emerald-900/50 dark:via-emerald-950/50 dark:to-slate-900 dark:border-emerald-800/60 dark:text-emerald-300',
    violet: 'bg-gradient-to-br from-violet-100 via-violet-50 to-white border-violet-200 text-violet-700 dark:from-violet-900/50 dark:via-violet-950/50 dark:to-slate-900 dark:border-violet-800/60 dark:text-violet-300',
    orange: 'bg-gradient-to-br from-orange-100 via-orange-50 to-white border-orange-200 text-orange-700 dark:from-orange-900/50 dark:via-orange-950/50 dark:to-slate-900 dark:border-orange-800/60 dark:text-orange-300',
    red: 'bg-gradient-to-br from-red-100 via-red-50 to-white border-red-200 text-red-700 dark:from-red-900/50 dark:via-red-950/50 dark:to-slate-900 dark:border-red-800/60 dark:text-red-300',
    slate: 'bg-gradient-to-br from-slate-100 via-white to-slate-200 border-slate-300 text-slate-700 dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-700/60 dark:border-slate-600 dark:text-slate-200',
};

function KpiCard({ label, value, suffix = 'DH', deltaPct, prevLabel, tone, icon: Icon, goodWhenUp = true, help }) {
    const hasDelta = deltaPct !== null && deltaPct !== undefined;
    const good = hasDelta ? (deltaPct >= 0) === goodWhenUp : true;
    const Arrow = deltaPct >= 0 ? TrendingUp : TrendingDown;

    return (
        <div className={`min-w-0 rounded-2xl border px-4 py-3 shadow-sm ${CARD_TONES[tone]}`}>
            <div className="flex items-start gap-3">
                <span className="shrink-0 rounded-xl bg-white/70 dark:bg-slate-900/50 p-2.5 shadow-sm">
                    <Icon className="w-6 h-6" strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold leading-tight text-slate-800 dark:text-slate-100" title={help}>
                        {label}
                    </p>
                    <p className="mt-1 text-xl sm:text-2xl font-extrabold tabular-nums leading-tight text-slate-900 dark:text-white truncate">
                        {typeof value === 'number' ? money0(value) : value}
                        {suffix ? <span className="text-sm font-bold"> {suffix}</span> : null}
                    </p>
                    {hasDelta ? (
                        <p className={`mt-0.5 text-[11px] font-bold tabular-nums inline-flex items-center gap-1 ${
                            good ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                        }`}
                        >
                            <Arrow className="w-3.5 h-3.5" />
                            {signedPct(deltaPct)}
                            <span className="font-semibold text-slate-500 dark:text-slate-400">vs {prevLabel}</span>
                        </p>
                    ) : (
                        <p className="mt-0.5 text-[11px] font-semibold text-slate-400">—</p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function AnnualDashboard({ children }) {
    const [filters, setFilters] = useState({ exercice: currentExercice(), mois: '', vue: 'mois' });
    const [data, setData] = useState(emptyData);
    const [meta, setMeta] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const requestRef = useRef(0);
    const months = useMemo(() => monthOptionsForExercice(filters.exercice), [filters.exercice]);

    const load = useCallback(() => {
        const token = ++requestRef.current;
        setLoading(true);
        setError('');
        const params = { exercice: filters.exercice, vue: filters.vue };
        if (filters.mois) params.mois = filters.mois;
        api.get('/dashboard/annual', { params })
            .then((r) => {
                if (token !== requestRef.current) return;
                setData({ ...emptyData, ...(r.data.data ?? {}) });
                setMeta(r.data.meta ?? {});
            })
            .catch(() => {
                if (token !== requestRef.current) return;
                setData(emptyData);
                setError('Impossible de charger le tableau de bord.');
            })
            .finally(() => {
                if (token === requestRef.current) setLoading(false);
            });
    }, [filters]);

    useEffect(() => { load(); }, [load]);

    const periodLabel = filters.mois
        ? (months.find((m) => m.value === filters.mois)?.label || filters.mois)
        : `Exercice ${filters.exercice}`;
    const prevLabel = String(meta.exercice_precedent || Number(filters.exercice) - 1);
    const kpis = data.kpis || emptyData.kpis;
    const parChantier = data.charts?.par_chantier || [];
    const ventesApp = data.charts?.ventes_appartements || [];

    return (
        <div className={`space-y-4 transition-opacity ${loading ? 'opacity-70' : ''}`}>
            <div className="space-y-3 xl:sticky xl:-top-4 xl:z-20 xl:-mx-6 xl:px-6 xl:-mt-4 xl:pt-4 xl:pb-2 xl:bg-slate-50 xl:dark:bg-slate-950 xl:shadow-[0_6px_8px_-6px_rgba(15,23,42,0.18)]">
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-sm px-4 py-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h1 className="flex items-center gap-2 text-lg sm:text-xl font-extrabold text-brand-navy dark:text-white">
                                <BarChart3 className="w-6 h-6 shrink-0" strokeWidth={2.4} />
                                <span className="min-w-0 sm:truncate">Tableau de bord – {periodLabel}</span>
                            </h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Chantiers, achats, soldes fournisseurs, dépenses et marge nette
                            </p>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-[auto_1fr_auto_auto] gap-2 items-end min-w-0 lg:w-[40rem]">
                            <FilterField label="Exercice">
                                <ExercicePills
                                    value={filters.exercice}
                                    onChange={(exercice) => setFilters((f) => ({ ...f, exercice, mois: '' }))}
                                    tone="dark"
                                />
                            </FilterField>
                            <FilterField label="Mois">
                                <select value={filters.mois} onChange={(e) => setFilters((f) => ({ ...f, mois: e.target.value }))} className={inputClass}>
                                    {months.map((m) => <option key={m.value || 'all'} value={m.value}>{m.label}</option>)}
                                </select>
                            </FilterField>
                            <FilterField label="Ventes">
                                <select value={filters.vue} onChange={(e) => setFilters((f) => ({ ...f, vue: e.target.value }))} className={inputClass}>
                                    <option value="mois">Par mois</option>
                                    <option value="annee">Par année</option>
                                </select>
                            </FilterField>
                            <button type="button" onClick={load} disabled={loading} className="btn-secondary text-xs h-[34px] px-4 inline-flex items-center justify-center gap-1.5 col-span-2 sm:col-span-1">
                                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Actualiser
                            </button>
                        </div>
                    </div>
                </div>

                {error ? <p className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 px-4 py-3 text-sm text-red-600 dark:text-red-300">{error}</p> : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
                    <KpiCard
                        label="Nbrs chantiers"
                        value={kpis.nombre_chantiers || 0}
                        suffix=""
                        tone="slate"
                        icon={Building2}
                    />
                    <KpiCard
                        label="Valeurs achats"
                        value={kpis.valeurs_achats?.value}
                        deltaPct={kpis.valeurs_achats?.delta_pct}
                        prevLabel={prevLabel}
                        tone="blue"
                        icon={ShoppingCart}
                        goodWhenUp={false}
                    />
                    <KpiCard
                        label="Solde fournisseurs"
                        value={kpis.solde_fournisseurs?.value}
                        tone="orange"
                        icon={Wallet}
                        help="Reste à payer fournisseurs (achats − règlements)"
                    />
                    <KpiCard
                        label="Coûts dépenses"
                        value={kpis.couts_depenses?.value}
                        deltaPct={kpis.couts_depenses?.delta_pct}
                        prevLabel={prevLabel}
                        tone="red"
                        icon={TrendingDown}
                        goodWhenUp={false}
                    />
                    <KpiCard
                        label="Marge nette"
                        value={kpis.marge_nette?.value}
                        deltaPct={kpis.marge_nette?.delta_pct}
                        prevLabel={prevLabel}
                        tone={(kpis.marge_nette?.value || 0) < 0 ? 'red' : 'green'}
                        icon={Scale}
                        help="Marge nette = ventes − achats − dépenses"
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <Panel title="Achats / Dépenses par chantiers" icon={BarChart3}>
                    <BarsChart
                        labels={parChantier.map((r) => r.label)}
                        datasets={[
                            { label: 'Achats TTC', color: COLORS.achats, data: parChantier.map((r) => r.achats) },
                            { label: 'Dépenses', color: COLORS.depenses, data: parChantier.map((r) => r.depenses) },
                        ]}
                        height={260}
                        empty={!parChantier.length && !loading}
                    />
                </Panel>
                <Panel
                    title={filters.vue === 'annee'
                        ? 'Évolution ventes appartements par année'
                        : `Évolution ventes appartements par mois (${filters.exercice})`}
                    icon={TrendingUp}
                >
                    <BarsChart
                        labels={ventesApp.map((r) => r.label)}
                        datasets={[
                            {
                                type: 'line',
                                label: 'Ventes TTC',
                                color: COLORS.ventes,
                                data: ventesApp.map((r) => r.value),
                            },
                        ]}
                        height={260}
                        empty={!ventesApp.some((r) => r.value) && !loading}
                    />
                </Panel>
            </div>

            {children}
        </div>
    );
}
