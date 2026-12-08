import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    FileText, Printer, X, RefreshCw, Search, AlertTriangle, Ban, Clock,
    ArrowDownCircle, ArrowUpCircle, BadgeCheck, Vault, Scale, Package,
} from 'lucide-react';
import api from '../lib/api';
import { downloadPdf, openPrintPreview } from '../lib/printDocument';
import MobileRecordCard, { MobileCardList } from '../components/MobileRecordCard';
import { usePageVisibility, PageVisibilityToggles } from '../components/PageVisibility';
import TableChrome, { TableKpiChip, tableFilterClass, toolbarBtnPrimary, toolbarBtnSecondary, toolbarBtnGhost } from '../components/TableChrome';
import ExercicePills, { currentExercice, monthOptionsForExercice } from '../components/ExercicePills';
import PaginationBar from '../components/PaginationBar';
import DateField from '../components/DateField';

const PER_PAGE = 50;

const emptyFilters = {
    exercice: currentExercice(),
    mois: '',
    date_from: '',
    date_to: '',
    supplier_id: '',
    chantier_ids: [],
};

function scopedToExercice(filters, exercice) {
    const year = String(exercice);
    const inYear = (value) => !value || String(value).startsWith(`${year}-`);
    return {
        ...filters,
        exercice: year,
        mois: inYear(filters.mois) ? filters.mois : '',
        date_from: inYear(filters.date_from) ? filters.date_from : '',
        date_to: inYear(filters.date_to) ? filters.date_to : '',
    };
}

const RELEVE_BOOTSTRAP_KEY = 'batixpert_supplier_releve_bootstrap';

function readReleveBootstrap() {
    try {
        const raw = sessionStorage.getItem(RELEVE_BOOTSTRAP_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object') return null;
        return {
            exercice: data.exercice || currentExercice(),
            mois: data.mois || '',
            date_from: data.date_from || '',
            date_to: data.date_to || '',
            supplier_id: data.supplier_id ? String(data.supplier_id) : '',
            chantier_ids: Array.isArray(data.chantier_ids)
                ? data.chantier_ids.map((n) => String(n).trim()).filter(Boolean)
                : (data.chantier_id ? [String(data.chantier_id).trim()] : []),
        };
    } catch {
        return null;
    }
}

function clearReleveBootstrap() {
    try {
        sessionStorage.removeItem(RELEVE_BOOTSTRAP_KEY);
    } catch {
        /* ignore */
    }
}

function filtersFromSearchParams(params) {
    const chantiersParam = params.getAll('chantier_ids[]').concat(params.getAll('chantier_ids'));
    const single = params.get('chantier_id');
    const chantier_ids = chantiersParam.length
        ? chantiersParam.filter(Boolean)
        : (single ? [single] : []);
    return {
        exercice: params.get('exercice') || currentExercice(),
        mois: params.get('mois') || '',
        date_from: params.get('date_from') || '',
        date_to: params.get('date_to') || '',
        supplier_id: params.get('supplier_id') || '',
        chantier_ids,
    };
}

const columns = [
    'Opération', 'Date', 'N° Bn', 'Chantier Livré', 'Ville Liv', 'Qte',
    'Débit', 'Crédit', 'Solde', 'Type Rég', 'N° Rég', 'Nom Tiré',
    'Date Encaiss', 'Payé', 'Dévalidé', 'Impayé', 'Reporté',
];

function formatMontant(value) {
    const n = Number(value) || 0;
    if (Math.abs(n) < 0.005) return '—';
    return n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatQty(value) {
    if (value === null || value === undefined || value === '') return '—';
    const n = Number(value) || 0;
    if (Math.abs(n) < 0.0005) return '—';
    return n.toLocaleString('fr-FR', { maximumFractionDigits: 3 });
}

function clientOptionName(option) {
    return typeof option === 'string' ? option : option?.name;
}

function clientOptionId(option) {
    if (typeof option === 'string') return null;
    return option?.id ?? null;
}

/** Chronologique par date d'opération — ordre API, sans bandes de mois ni regroupement client. */
function rowsByOperationDate(rows) {
    return (rows || []).map((row) => ({ kind: 'row', row }));
}

function StatusMark({ active, tone }) {
    if (!active) return <span className="text-slate-300 dark:text-slate-600">—</span>;
    const colors = {
        green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
        violet: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
        red: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
        yellow: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    };
    return (
        <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${colors[tone]}`}>
            ✓
        </span>
    );
}

function escapePrint(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function buildPrintHtml(rows, summary, filtersLabel) {
    const grouped = rowsByOperationDate(rows);
    const dataCount = grouped.filter((e) => e.kind === 'row').length;
    const body = grouped.map((entry) => {
        if (entry.kind === 'month') {
            return `<tr class="month"><td colspan="${columns.length}">${escapePrint(entry.label)}</td></tr>`;
        }
        const row = entry.row;
        const isAchat = row.operation === 'Achat';
        return `<tr class="${isAchat ? 'achat' : 'reg'}">
        <td>${escapePrint(row.operation || '—')}</td>
        <td>${escapePrint(row.date || '—')}</td>
        <td>${escapePrint(row.numero_bn || '—')}</td>
        <td>${escapePrint(row.chantier || '—')}</td>
        <td>${escapePrint(row.ville_liv || '—')}</td>
        <td>${escapePrint(formatQty(row.qte))}</td>
        <td class="debit">${escapePrint(formatMontant(row.debit))}</td>
        <td class="credit">${escapePrint(formatMontant(row.credit))}</td>
        <td class="solde">${(Number(row.solde) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        <td>${escapePrint(row.type_reg || '—')}</td>
        <td>${escapePrint(row.numero_reg || '—')}</td>
        <td>${escapePrint(row.nom_tire || '—')}</td>
        <td>${escapePrint(row.date_encaiss || '—')}</td>
        <td>${row.paye ? 'Oui' : '—'}</td>
        <td>${row.devalide ? 'Oui' : '—'}</td>
        <td>${row.impaye ? 'Oui' : '—'}</td>
        <td>${row.reporte ? 'Oui' : '—'}</td>
    </tr>`;
    }).join('');

    const money = (v) => (Number(v) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Relevé Compte Fournisseur</title>
<style>
@page{size:A4 landscape;margin:8mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:"Segoe UI",Arial,sans-serif;padding:16px;color:#1e293b;font-size:10px}
h1{color:#1e3a5f;font-size:18px;margin:0 0 4px}
.sub{color:#64748b;margin:0 0 12px;font-size:11px}
.cards{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin:0 0 14px}
.card{padding:8px 10px;border-radius:8px;color:#fff}
.card label{display:block;font-size:8px;text-transform:uppercase;letter-spacing:.06em;opacity:.85;font-weight:700}
.card div{font-size:12px;font-weight:800;margin-top:2px;font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{border:1px solid #e2e8f0;padding:4px 3px;text-align:center}
th{background:#1e3a5f;color:#fff;font-size:8px;text-transform:uppercase;letter-spacing:.04em}
tr.achat td{background:#eff6ff}
tr.reg td{background:#f0fdf4}
tr.month td{background:#1e3a5f;color:#fff;font-weight:800;text-align:left;letter-spacing:.04em;text-transform:uppercase;font-size:9px}
td.debit{color:#dc2626;font-weight:700}
td.credit{color:#059669;font-weight:700}
td.solde{color:#ea580c;font-weight:800}
.note{margin-top:8px;font-size:9px;color:#64748b}
</style></head><body>
<h1>GR-HASSOUNI — Relevé de compte fournisseur</h1>
<p class="sub">${escapePrint(filtersLabel)}</p>
<div class="cards">
<div class="card" style="background:#1e3a5f"><label>Débit</label><div>${money(summary.total_debit)}</div></div>
<div class="card" style="background:#059669"><label>Crédit</label><div>${money(summary.total_credit)}</div></div>
<div class="card" style="background:#0284c7"><label>Encaissé</label><div>${money(summary.total_encaisse)}</div></div>
<div class="card" style="background:#0f766e"><label>Coffre</label><div>${money(summary.total_coffre)}</div></div>
<div class="card" style="background:#ea580c"><label>Solde</label><div>${money(summary.solde)}</div></div>
<div class="card" style="background:#475569"><label>Qté</label><div>${(Number(summary.total_qte) || 0).toLocaleString('fr-FR', { maximumFractionDigits: 3 })}</div></div>
<div class="card" style="background:#dc2626"><label>Impayé</label><div>${money(summary.total_imp)}</div></div>
<div class="card" style="background:#7c3aed"><label>Dévalidé</label><div>${money(summary.total_deva)}</div></div>
<div class="card" style="background:#eab308"><label>Reporté</label><div>${money(summary.total_repo)}</div></div>
</div>
<table>
<thead><tr>${columns.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
<tbody>${body || `<tr><td colspan="${columns.length}">Aucune opération</td></tr>`}</tbody>
</table>
<p class="note">${dataCount} ligne(s) — opérations classées par date, hors regroupement chantier.</p>
</body></html>`;
}

const RELEVE_PRINT_OPTIONS = { title: 'Relevé de compte fournisseur', filename: 'releve-compte-fournisseur', orientation: 'landscape', width: 1400 };

function summaryFromMeta(meta = {}) {
    return {
        total_imp: Number(meta.total_imp) || 0,
        total_deva: Number(meta.total_deva) || 0,
        total_repo: Number(meta.total_repo) || 0,
        total_debit: Number(meta.total_debit) || 0,
        total_credit: Number(meta.total_credit) || 0,
        total_encaisse: Number(meta.total_encaisse) || 0,
        total_coffre: Number(meta.total_coffre) || 0,
        solde: Number(meta.solde) || 0,
        total_qte: Number(meta.total_qte) || 0,
    };
}

/** Pour impression : tout l'historique du client (sans filtre de dates). */
async function fetchFullChantierReleve(applied) {
    const params = {};
    if (applied.supplier_id) params.supplier_id = applied.supplier_id;
    if (applied.chantier_ids?.length) params.chantier_ids = applied.chantier_ids.join(',');

    const hasChantier = Boolean(applied.chantier_ids?.length);
    // Sans chantier ciblé, on conserve la période affichée à l'écran
    if (applied.exercice) params.exercice = applied.exercice;
    if (!hasChantier) {
        if (applied.mois) params.mois = applied.mois;
        if (!applied.mois && applied.date_from) params.date_from = applied.date_from;
        if (!applied.mois && applied.date_to) params.date_to = applied.date_to;
    }

    const r = await api.get('/supplier-releve', { params });
    return {
        rows: r.data.data ?? [],
        summary: summaryFromMeta(r.data.meta),
        fullHistory: hasChantier,
    };
}

export default function SupplierRelevePage() {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const bootstrapped = useRef(false);
    const initialRef = useRef(null);
    if (initialRef.current === null) {
        const fromStorage = readReleveBootstrap();
        if (fromStorage && (fromStorage.supplier_id || fromStorage.chantier_ids.length)) {
            initialRef.current = { ...emptyFilters, ...fromStorage };
        } else {
            const fromUrl = filtersFromSearchParams(params);
            if (fromUrl.supplier_id || fromUrl.chantier_ids.length || fromUrl.mois || fromUrl.date_from || fromUrl.date_to) {
                initialRef.current = { ...emptyFilters, ...fromUrl };
            } else {
                initialRef.current = emptyFilters;
            }
        }
        if (
            initialRef.current.supplier_id
            || initialRef.current.chantier_ids.length
            || initialRef.current.mois
            || initialRef.current.date_from
            || initialRef.current.date_to
        ) {
            bootstrapped.current = params.toString() || 'storage';
        }
    }
    const [filters, setFilters] = useState(initialRef.current);
    const [applied, setApplied] = useState(initialRef.current);
    useEffect(() => {
        clearReleveBootstrap();
    }, []);
    const [suppliers, setSuppliers] = useState([]);
    const [chantierOptions, setChantierOptions] = useState([]);
    const [chantiersOpen, setChantiersOpen] = useState(false);
    const [chantiersMenuPos, setChantiersMenuPos] = useState(null);
    const chantiersRef = useRef(null);
    const chantiersBtnRef = useRef(null);
    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState({
        total_imp: 0, total_deva: 0, total_repo: 0,
        total_debit: 0, total_credit: 0, total_encaisse: 0,
        total_coffre: 0, solde: 0, total_qte: 0,
    });
    const [loading, setLoading] = useState(true);
    const [pdfBusy, setPdfBusy] = useState(false);
    const visibility = usePageVisibility();

    const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

    const toggleChantier = (id) => {
        const value = String(id);
        setFilters((f) => {
            const selected = new Set((f.chantier_ids || []).map(String));
            if (selected.has(value)) selected.delete(value);
            else selected.add(value);
            return { ...f, chantier_ids: [...selected] };
        });
    };

    const load = useCallback(() => {
        setLoading(true);
        const params = {};
        if (applied.exercice) params.exercice = applied.exercice;
        if (applied.mois) params.mois = applied.mois;
        if (!applied.mois && applied.date_from) params.date_from = applied.date_from;
        if (!applied.mois && applied.date_to) params.date_to = applied.date_to;
        if (applied.supplier_id) params.supplier_id = applied.supplier_id;
        if (applied.chantier_ids?.length) params.chantier_ids = applied.chantier_ids.join(',');

        api.get('/supplier-releve', { params })
            .then((r) => {
                setRows(r.data.data ?? []);
                setSummary({
                    total_imp: Number(r.data.meta?.total_imp) || 0,
                    total_deva: Number(r.data.meta?.total_deva) || 0,
                    total_repo: Number(r.data.meta?.total_repo) || 0,
                    total_debit: Number(r.data.meta?.total_debit) || 0,
                    total_credit: Number(r.data.meta?.total_credit) || 0,
                    total_encaisse: Number(r.data.meta?.total_encaisse) || 0,
                    total_coffre: Number(r.data.meta?.total_coffre) || 0,
                    solde: Number(r.data.meta?.solde) || 0,
                    total_qte: Number(r.data.meta?.total_qte) || 0,
                });
            })
            .catch(() => {
                setRows([]);
                setSummary({
                    total_imp: 0, total_deva: 0, total_repo: 0,
                    total_debit: 0, total_credit: 0, total_encaisse: 0,
                    total_coffre: 0, solde: 0, total_qte: 0,
                });
            })
            .finally(() => setLoading(false));
    }, [applied]);

    useEffect(() => {
        api.get('/suppliers', { params: { all: 1 } })
            .then((r) => setSuppliers(r.data.data ?? []))
            .catch(() => setSuppliers([]));
    }, []);

    useEffect(() => {
        if (!filters.supplier_id) {
            setChantierOptions([]);
            return undefined;
        }
        let cancelled = false;
        api.get('/supplier-releve/chantiers', { params: { supplier_id: filters.supplier_id } })
            .then((r) => {
                if (!cancelled) setChantierOptions(r.data.data ?? []);
            })
            .catch(() => {
                if (!cancelled) setChantierOptions([]);
            });
        return () => { cancelled = true; };
    }, [filters.supplier_id]);

    useLayoutEffect(() => {
        if (!chantiersOpen || !chantiersBtnRef.current) {
            setChantiersMenuPos(null);
            return undefined;
        }
        const update = () => {
            const rect = chantiersBtnRef.current.getBoundingClientRect();
            setChantiersMenuPos({
                top: rect.bottom + 4,
                left: rect.left,
                width: Math.max(rect.width, 220),
            });
        };
        update();
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update, true);
        return () => {
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
        };
    }, [chantiersOpen]);

    useEffect(() => {
        if (!chantiersOpen) return undefined;
        const onDoc = (e) => {
            if (!chantiersRef.current?.contains(e.target) && !chantiersBtnRef.current?.contains(e.target)) {
                setChantiersOpen(false);
            }
        };
        document.addEventListener('mousedown', onDoc);
        return () => document.removeEventListener('mousedown', onDoc);
    }, [chantiersOpen]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        const key = params.toString();
        if (!key || bootstrapped.current === key) return;
        const chantiersParam = params.getAll('chantier_ids[]').concat(params.getAll('chantier_ids'));
        const single = params.get('chantier_id');
        const chantier_ids = chantiersParam.length
            ? chantiersParam.filter(Boolean)
            : (single ? [single] : []);
        const next = {
            exercice: params.get('exercice') || currentExercice(),
            mois: params.get('mois') || '',
            date_from: params.get('date_from') || '',
            date_to: params.get('date_to') || '',
            supplier_id: params.get('supplier_id') || '',
            chantier_ids,
        };
        if (!next.mois && !next.date_from && !next.date_to && !next.supplier_id && !next.chantier_ids.length) return;
        bootstrapped.current = key;
        setFilters(next);
        setApplied(next);
    }, [params]);

    const handleSearch = () => setApplied({ ...filters });
    const handleReset = () => {
        setFilters(emptyFilters);
        setApplied(emptyFilters);
        setChantiersOpen(false);
    };

    const selectedChantierOptions = (filters.chantier_ids || [])
        .map((id) => chantierOptions.find((o) => String(clientOptionId(o)) === String(id)))
        .filter(Boolean);

    const chantiersLabel = !filters.supplier_id
        ? 'Choisir fournisseur'
        : (!filters.chantier_ids?.length
            ? 'Tous les chantiers'
            : (filters.chantier_ids.length === 1
                ? (selectedChantierOptions[0] ? clientOptionName(selectedChantierOptions[0]) : `Chantier ${filters.chantier_ids[0]}`)
                : `${filters.chantier_ids.length} chantiers`));

    const groupedRows = rowsByOperationDate(rows);
    const dataRows = groupedRows.filter((e) => e.kind === 'row');

    // Pagination (50 opérations par page) — soldes et totaux restent ceux du relevé complet
    const [page, setPage] = useState(1);
    const lastPage = Math.max(Math.ceil(groupedRows.length / PER_PAGE), 1);
    const safePage = Math.min(page, lastPage);
    const pagedGroupedRows = useMemo(
        () => groupedRows.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE),
        [groupedRows, safePage],
    );
    useEffect(() => { setPage(1); }, [applied]);

    const supplierName = suppliers.find((s) => String(s.id) === String(applied.supplier_id))?.name || 'Tous les fournisseurs';
    const monthOptions = monthOptionsForExercice(applied.exercice);
    const monthLabel = monthOptions.find((m) => m.value === applied.mois)?.label || null;
    const filtersLabel = [
        monthLabel && monthLabel !== 'Tous les mois' ? monthLabel : null,
        !applied.mois && applied.date_from ? `Du ${applied.date_from}` : null,
        !applied.mois && applied.date_to ? `au ${applied.date_to}` : null,
        supplierName,
        applied.chantier_ids?.length ? `Chantiers : ${applied.chantier_ids.map((id) => clientOptionName(chantierOptions.find((o) => String(clientOptionId(o)) === String(id))) || id).join(', ')}` : null,
    ].filter(Boolean).join(' · ');

    const buildPrintLabel = (fullHistory) => [
        fullHistory ? 'Historique complet' : (monthLabel && monthLabel !== 'Tous les mois' ? monthLabel : null),
        fullHistory || applied.mois ? null : (applied.date_from ? `Du ${applied.date_from}` : null),
        fullHistory || applied.mois ? null : (applied.date_to ? `au ${applied.date_to}` : null),
        supplierName,
        applied.chantier_ids?.length ? `Chantier : ${applied.chantier_ids.map((id) => clientOptionName(chantierOptions.find((o) => String(clientOptionId(o)) === String(id))) || id).join(', ')}` : null,
    ].filter(Boolean).join(' · ');

    const runPrintOrPdf = async (asPdf) => {
        setPdfBusy(true);
        try {
            const { rows: printRows, summary: printSummary, fullHistory } = await fetchFullChantierReleve(applied);
            const label = buildPrintLabel(fullHistory);
            const html = buildPrintHtml(printRows, printSummary, label);
            if (asPdf) {
                await downloadPdf(html, { ...RELEVE_PRINT_OPTIONS, share: true });
            } else {
                openPrintPreview(html, RELEVE_PRINT_OPTIONS);
            }
        } catch {
            window.alert(asPdf ? 'Impossible de générer le PDF.' : 'Impossible de préparer l\'impression.');
        } finally {
            setPdfBusy(false);
        }
    };

    return (
        <div className="flex flex-col flex-1 min-h-0 min-w-0 h-full overflow-hidden gap-2.5 sm:gap-3">
            <div className="flex items-center justify-end shrink-0">
                <PageVisibilityToggles
                    hasActions={visibility.hasActions}
                    hasKpi={visibility.hasKpi}
                    hasFilters={visibility.hasFilters}
                    showActions={visibility.showActions}
                    showKpi={visibility.showKpi}
                    showFilters={visibility.showFilters}
                    onToggleActions={visibility.toggleActions}
                    onToggleKpi={visibility.toggleKpi}
                    onToggleFilters={visibility.toggleFilters}
                />
            </div>

            <TableChrome
                title="Relevé cmpt Frns"
                count={dataRows.length}
                footer={(
                    <PaginationBar
                        page={safePage}
                        lastPage={lastPage}
                        total={groupedRows.length}
                        perPage={PER_PAGE}
                        onPage={setPage}
                        label="opérations"
                    />
                )}
                tone="navy"
                visibility={visibility}
                className="flex min-h-0 min-w-0 flex-1 flex-col"
                actions={(
                    <>
                        {visibility.canImprimer && (
                            <>
                                <button type="button" disabled={pdfBusy || loading} onClick={() => runPrintOrPdf(true)} className={toolbarBtnPrimary}>
                                    <FileText className="w-3.5 h-3.5" /> {pdfBusy ? 'PDF…' : 'Envoyer PDF'}
                                </button>
                                <button type="button" disabled={pdfBusy || loading} onClick={() => runPrintOrPdf(false)} className={toolbarBtnSecondary}>
                                    <Printer className="w-3.5 h-3.5" /> {pdfBusy ? '…' : 'Imprimer'}
                                </button>
                            </>
                        )}
                        <button type="button" onClick={() => navigate('/')} className={toolbarBtnGhost}>
                            <X className="w-3.5 h-3.5" /> Fermer
                        </button>
                    </>
                )}
                filters={(
                    <>
                        <ExercicePills
                            value={applied.exercice}
                            onChange={(exercice) => {
                                const next = scopedToExercice(filters, exercice);
                                setFilters(next);
                                setApplied(next);
                            }}
                        />
                        <select
                            value={filters.mois}
                            onChange={(e) => {
                                const mois = e.target.value;
                                setFilters((f) => ({
                                    ...f,
                                    mois,
                                    ...(mois ? { date_from: '', date_to: '' } : {}),
                                }));
                            }}
                            className={`${tableFilterClass} w-28`}
                            title="Mois"
                        >
                            {monthOptionsForExercice(filters.exercice || applied.exercice).map((m) => (
                                <option key={m.value || 'all'} value={m.value} className="text-slate-900">{m.label}</option>
                            ))}
                        </select>
                        <DateField
                            value={filters.date_from}
                            onChange={(value) => setFilters((f) => ({
                                ...f,
                                date_from: value,
                                ...(value ? { mois: '' } : {}),
                            }))}
                            className={`${tableFilterClass} w-36`}
                            title="De"
                        />
                        <DateField
                            value={filters.date_to}
                            onChange={(value) => setFilters((f) => ({
                                ...f,
                                date_to: value,
                                ...(value ? { mois: '' } : {}),
                            }))}
                            className={`${tableFilterClass} w-36`}
                            title="A"
                        />
                        <select
                            value={filters.supplier_id}
                            onChange={(e) => {
                                setFilter('supplier_id', e.target.value);
                                setFilter('chantier_ids', []);
                                setChantiersOpen(false);
                            }}
                            className={`${tableFilterClass} w-40`}
                            title="Fournisseur"
                        >
                            <option value="" className="text-slate-900">Tous les fournisseurs</option>
                            {suppliers.map((s) => (
                                <option key={s.id} value={s.id} className="text-slate-900">{s.name}</option>
                            ))}
                        </select>
                        <div className="relative shrink-0">
                            <button
                                ref={chantiersBtnRef}
                                type="button"
                                onClick={() => setChantiersOpen((v) => !v)}
                                className={`${tableFilterClass} w-40 text-left flex items-center justify-between gap-2`}
                            >
                                <span className="truncate">{chantiersLabel}</span>
                                <span className="text-[10px] text-white/70 shrink-0">{chantiersOpen ? '▲' : '▼'}</span>
                            </button>
                            {chantiersOpen && chantiersMenuPos && createPortal(
                                <div
                                    ref={chantiersRef}
                                    style={{
                                        position: 'fixed',
                                        top: chantiersMenuPos.top,
                                        left: chantiersMenuPos.left,
                                        width: chantiersMenuPos.width,
                                        zIndex: 80,
                                    }}
                                    className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-600 dark:bg-slate-900"
                                >
                                    <div className="sticky top-0 flex items-center justify-between gap-2 border-b border-slate-100 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900">
                                        <button
                                            type="button"
                                            disabled={!chantierOptions.length}
                                            className="text-[10px] font-semibold uppercase tracking-wide text-brand-navy dark:text-orange-400 disabled:opacity-40"
                                            onClick={() => setFilter('chantier_ids', chantierOptions.map((o) => String(clientOptionId(o))).filter(Boolean))}
                                        >
                                            Tout cocher
                                        </button>
                                        <button
                                            type="button"
                                            disabled={!filters.chantier_ids?.length}
                                            className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 hover:text-red-500 disabled:opacity-40"
                                            onClick={() => setFilter('chantier_ids', [])}
                                        >
                                            Tout décocher
                                        </button>
                                    </div>
                                    {!filters.supplier_id ? (
                                        <p className="px-3 py-3 text-[11px] text-slate-400">Sélectionnez un fournisseur</p>
                                    ) : chantierOptions.length ? (
                                        <ul className="py-1">
                                            {chantierOptions.map((option) => {
                                                const name = clientOptionName(option);
                                                const id = clientOptionId(option);
                                                const checked = filters.chantier_ids?.map(String).includes(String(id));
                                                return (
                                                    <li key={id ?? name}>
                                                        <label className="flex cursor-pointer items-center gap-2.5 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800">
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                onChange={() => toggleChantier(id)}
                                                                className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-brand-navy focus:ring-brand-navy/30"
                                                            />
                                                            <span className="min-w-0 flex-1 truncate">{name}</span>
                                                            {id != null && (
                                                                <span className="shrink-0 text-[10px] font-mono text-slate-400">#{id}</span>
                                                            )}
                                                        </label>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    ) : (
                                        <p className="px-3 py-3 text-[11px] text-slate-400">Aucun chantier livré</p>
                                    )}
                                </div>,
                                document.body,
                            )}
                        </div>
                        <button type="button" onClick={handleSearch} className={toolbarBtnGhost} title="Rechercher">
                            <Search className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={load} disabled={loading} className={toolbarBtnGhost} title="Actualiser">
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                        <button type="button" onClick={handleReset} className={toolbarBtnGhost} title="Réinitialiser">
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </>
                )}
                kpis={(
                    <>
                        <TableKpiChip label="Débit" value={formatMontant(summary.total_debit)} icon={ArrowDownCircle} tone="rose" />
                        <TableKpiChip label="Crédit" value={formatMontant(summary.total_credit)} icon={ArrowUpCircle} tone="emerald" />
                        <TableKpiChip label="Encaissé" value={formatMontant(summary.total_encaisse)} icon={BadgeCheck} tone="sky" />
                        <TableKpiChip label="Coffre" value={formatMontant(summary.total_coffre)} icon={Vault} tone="sky" />
                        <TableKpiChip label="Solde" value={formatMontant(summary.solde)} icon={Scale} tone="amber" />
                        <TableKpiChip label="Qté" value={formatQty(summary.total_qte)} icon={Package} tone="white" />
                        <TableKpiChip label="Imp" value={formatMontant(summary.total_imp)} icon={AlertTriangle} tone="rose" accent="red" />
                        <TableKpiChip label="Déva" value={formatMontant(summary.total_deva)} icon={Ban} tone="violet" accent="violet" />
                        <TableKpiChip label="Repo" value={formatMontant(summary.total_repo)} icon={Clock} tone="yellow" accent="yellow" />
                    </>
                )}
            >
                <div className="lg:hidden flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain">
                    <MobileCardList loading={loading} empty="Aucune opération pour ces critères">
                        {pagedGroupedRows.map((entry, idx) => {
                            if (entry.kind === 'month') {
                                return (
                                    <div
                                        key={`month-${entry.key}-${idx}`}
                                        className="px-3 py-2 rounded-lg bg-brand-navy text-white text-[11px] font-bold uppercase tracking-wide"
                                    >
                                        {entry.label}
                                    </div>
                                );
                            }
                            const row = entry.row;
                            const flags = [
                                row.paye ? 'Payé' : null,
                                row.devalide ? 'Dévalidé' : null,
                                row.impaye ? 'Impayé' : null,
                                row.reporte ? 'Reporté' : null,
                            ].filter(Boolean).join(' · ');
                            return (
                                <MobileRecordCard
                                    key={`${row.operation}-${row.numero_bn}-${idx}`}
                                    title={row.numero_bn || row.operation || '—'}
                                    subtitle={row.chantier || '—'}
                                    badge={(
                                        <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                            row.operation === 'Achat'
                                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                        }`}>
                                            {row.operation || '—'}
                                        </span>
                                    )}
                                    fields={[
                                        { label: 'Date', value: row.date || '—' },
                                        { label: 'Ville liv.', value: row.ville_liv || '—' },
                                        { label: 'Qté', value: formatQty(row.qte) },
                                        { label: 'Débit', value: formatMontant(row.debit), className: 'font-semibold text-rose-700 dark:text-rose-400', wrap: true },
                                        { label: 'Crédit', value: formatMontant(row.credit), className: 'font-semibold text-emerald-700 dark:text-emerald-400', wrap: true },
                                        { label: 'Solde', value: (Number(row.solde) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), className: 'font-bold text-brand-navy dark:text-orange-400', wrap: true },
                                        { label: 'Type rég.', value: row.type_reg || '—' },
                                        { label: 'N° rég.', value: row.numero_reg || '—' },
                                        { label: 'Nom tiré', value: row.nom_tire || '—', wrap: true },
                                        { label: 'Date encaiss.', value: row.date_encaiss || '—' },
                                        ...(flags ? [{ label: 'Statut', value: flags, wrap: true }] : []),
                                    ]}
                                />
                            );
                        })}
                    </MobileCardList>
                </div>

                <div className="hidden min-h-0 min-w-0 flex-1 overflow-x-auto overflow-y-auto overscroll-contain lg:block">
                    <table className="w-full text-sm">
                        <thead className="sticky top-0 z-20">
                            <tr className="bg-gradient-to-r from-slate-100 via-slate-200/90 to-slate-100 dark:from-slate-800 dark:via-slate-700/80 dark:to-slate-800 border-b-2 border-slate-300 dark:border-slate-600 shadow-sm">
                                {columns.map((h) => (
                                    <th key={h} className="px-2.5 py-3 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-600 dark:text-slate-300 whitespace-nowrap text-center bg-slate-100 dark:bg-slate-800">
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                [...Array(6)].map((_, i) => (
                                    <tr key={i}>
                                        {columns.map((__, j) => (
                                            <td key={j} className="px-2.5 py-3 text-center">
                                                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded animate-pulse mx-auto max-w-[60px]" />
                                            </td>
                                        ))}
                                    </tr>
                                ))
                            ) : dataRows.length ? (
                                pagedGroupedRows.map((entry, idx) => {
                                    if (entry.kind === 'month') {
                                        return (
                                            <tr key={`month-${entry.key}-${idx}`} className="bg-brand-navy">
                                                <td colSpan={columns.length} className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-white">
                                                    {entry.label}
                                                </td>
                                            </tr>
                                        );
                                    }
                                    const row = entry.row;
                                    return (
                                        <tr key={`${row.operation}-${row.numero_bn}-${idx}`} className={`hover:bg-blue-50/40 dark:hover:bg-slate-800/40 ${row.operation === 'Rég' ? 'bg-emerald-50/30 dark:bg-emerald-950/10' : ''}`}>
                                            <td className="px-2.5 py-2 text-center">
                                                <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                                    row.operation === 'Achat'
                                                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                                                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                                }`}>
                                                    {row.operation}
                                                </span>
                                            </td>
                                            <td className="px-2.5 py-2 text-center text-slate-600 dark:text-slate-300 whitespace-nowrap">{row.date || '—'}</td>
                                            <td className="px-2.5 py-2 text-center font-mono text-[11px] font-semibold text-brand-navy dark:text-blue-300">{row.numero_bn || '—'}</td>
                                            <td className="px-2.5 py-2 text-center text-slate-700 dark:text-slate-200 max-w-[140px] truncate" title={row.chantier || ''}>{row.chantier || '—'}</td>
                                            <td className="px-2.5 py-2 text-center text-slate-600 dark:text-slate-300">{row.ville_liv || '—'}</td>
                                            <td className="px-2.5 py-2 text-center tabular-nums text-slate-700 dark:text-slate-200">{formatQty(row.qte)}</td>
                                            <td className="px-2.5 py-2 text-center tabular-nums font-semibold text-rose-700 dark:text-rose-400">{formatMontant(row.debit)}</td>
                                            <td className="px-2.5 py-2 text-center tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">{formatMontant(row.credit)}</td>
                                            <td className="px-2.5 py-2 text-center tabular-nums font-bold text-brand-navy dark:text-orange-400">
                                                {(Number(row.solde) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-2.5 py-2 text-center text-slate-600 dark:text-slate-300">{row.type_reg || '—'}</td>
                                            <td className="px-2.5 py-2 text-center font-mono text-[11px] text-slate-600 dark:text-slate-300">{row.numero_reg || '—'}</td>
                                            <td className="px-2.5 py-2 text-center text-slate-700 dark:text-slate-200 max-w-[120px] truncate" title={row.nom_tire || '—'}>{row.nom_tire || '—'}</td>
                                            <td className="px-2.5 py-2 text-center text-slate-600 dark:text-slate-300 whitespace-nowrap">{row.date_encaiss || '—'}</td>
                                            <td className="px-2.5 py-2 text-center"><StatusMark active={row.paye} tone="green" /></td>
                                            <td className="px-2.5 py-2 text-center"><StatusMark active={row.devalide} tone="violet" /></td>
                                            <td className="px-2.5 py-2 text-center"><StatusMark active={row.impaye} tone="red" /></td>
                                            <td className="px-2.5 py-2 text-center"><StatusMark active={row.reporte} tone="yellow" /></td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={columns.length} className="px-4 py-12 text-center text-slate-400">
                                        Aucune opération pour ces critères
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </TableChrome>
        </div>
    );
}
