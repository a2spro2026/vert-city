import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Package, Printer, RefreshCw } from 'lucide-react';
import api from '../lib/api';
import { downloadPdf, openPrintPreview } from '../lib/printDocument';
import TableChrome, { tableFilterClass, toolbarBtnGhost } from '../components/TableChrome';

function formatCell(value) {
    const n = Number(String(value ?? '').replace(',', '.'));
    if (!Number.isFinite(n) || Math.abs(n) < 0.0005) return '—';
    return String(value);
}

function buildPrintHtml(chantier, year, months, rows) {
    const monthHeads = (months || []).map((m) => `<th>${m.short}</th>`).join('');
    const body = (rows || []).map((row) => {
        const monthCells = (months || []).map((m) => {
            const qty = row.months?.[m.num] ?? row.months?.[String(m.num)] ?? '0';
            return `<td style="text-align:center">${formatCell(qty)}</td>`;
        }).join('');
        return `<tr>
            <td>${row.reference || '—'}</td>
            <td>${row.designation || '—'}</td>
            ${monthCells}
            <td style="text-align:center;font-weight:700">${formatCell(row.stock_actuel)}</td>
        </tr>`;
    }).join('') || `<tr><td colspan="${2 + (months?.length || 0) + 1}" style="text-align:center">Aucun mouvement</td></tr>`;

    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Mouvement stock ${chantier?.titre || ''}</title>
<style>
body{font-family:"Segoe UI",Arial,sans-serif;color:#0f172a;margin:0;background:#fff;}
.sheet{padding:24px 28px;}
h1{margin:0;font-size:20px;}
.brand{color:#0c3d2e;font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;}
.gold{color:#c9a24a;}
.meta,.lines{width:100%;border-collapse:collapse;margin-top:14px;}
.meta th,.meta td,.lines th,.lines td{border:1px solid #e2e8f0;padding:6px 7px;font-size:11px;}
.meta th{width:28%;background:#f8fafc;color:#475569;font-size:10px;letter-spacing:.06em;text-transform:uppercase;text-align:left;}
.lines th{background:#0c3d2e;color:#fff;text-transform:uppercase;font-size:10px;letter-spacing:.04em;}
</style></head><body><div class="sheet">
<p class="brand">Vert <span class="gold">City</span></p>
<h1>Mouvement stock</h1>
<table class="meta">
<tr><th>Date début</th><td>${chantier?.date_debut || '—'}</td></tr>
<tr><th>Titre chantier</th><td>${chantier?.titre || '—'}</td></tr>
<tr><th>Année</th><td>${year || '—'}</td></tr>
</table>
<table class="lines">
<thead><tr><th>Réf</th><th>Désignation</th>${monthHeads}<th>Stock actuel</th></tr></thead>
<tbody>${body}</tbody>
</table>
</div></body></html>`;
}

function ActionBtn({ title, icon: Icon, color = 'slate', onClick }) {
    const colors = {
        slate: 'hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200',
        orange: 'hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-orange-900/30 dark:hover:text-orange-400',
    };
    return (
        <button type="button" title={title} onClick={onClick} className={`p-1.5 rounded-lg text-slate-400 transition-colors ${colors[color]}`}>
            <Icon className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
    );
}

export default function ChantierStockMouvementsPage() {
    const currentYear = new Date().getFullYear();
    const [chantiers, setChantiers] = useState([]);
    const [selectedId, setSelectedId] = useState('');
    const [year, setYear] = useState(currentYear);
    const [chantier, setChantier] = useState(null);
    const [rows, setRows] = useState([]);
    const [months, setMonths] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [loadingRows, setLoadingRows] = useState(false);

    const yearOptions = useMemo(() => {
        const list = [];
        for (let y = currentYear; y >= currentYear - 5; y -= 1) list.push(y);
        return list;
    }, [currentYear]);

    const colCount = 2 + months.length + 2;

    useEffect(() => {
        setLoadingList(true);
        api.get('/chantiers')
            .then((response) => {
                const list = response.data.data ?? [];
                setChantiers(list);
                if (!selectedId && list.length) {
                    setSelectedId(String(list[0].id));
                }
            })
            .catch(() => setChantiers([]))
            .finally(() => setLoadingList(false));
    }, []);

    const loadRows = useCallback(() => {
        if (!selectedId) {
            setChantier(null);
            setRows([]);
            setMonths([]);
            return;
        }
        setLoadingRows(true);
        api.get('/stock-mouvements/chantier', { params: { chantier_id: selectedId, year } })
            .then((response) => {
                setChantier(response.data.chantier ?? null);
                setRows(response.data.data ?? []);
                setMonths(response.data.meta?.months ?? []);
            })
            .catch(() => {
                setChantier(null);
                setRows([]);
                setMonths([]);
            })
            .finally(() => setLoadingRows(false));
    }, [selectedId, year]);

    useEffect(() => {
        loadRows();
    }, [loadRows]);

    const openPrintable = () => {
        openPrintPreview(buildPrintHtml(chantier, year, months, rows), {
            title: `Mouvement stock ${chantier?.titre || ''}`,
            filename: `mouvement-stock-${chantier?.titre || selectedId || 'chantier'}-${year}`,
            orientation: 'landscape',
            width: 1200,
        });
    };

    const openPdf = () => {
        downloadPdf(buildPrintHtml(chantier, year, months, rows), {
            title: `Mouvement stock ${chantier?.titre || ''}`,
            filename: `mouvement-stock-${chantier?.titre || selectedId || 'chantier'}-${year}`,
            orientation: 'landscape',
            width: 1200,
        });
    };

    return (
        <div className="flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-3">
            <div className="shrink-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400 mb-2.5">
                    Chantiers
                </p>
                {loadingList ? (
                    <div className="flex flex-wrap gap-2">
                        {[...Array(4)].map((_, i) => (
                            <div key={i} className="h-8 w-28 rounded-full bg-slate-200 dark:bg-slate-700 animate-pulse" />
                        ))}
                    </div>
                ) : chantiers.length ? (
                    <div className="flex flex-wrap gap-2">
                        {chantiers.map((item) => {
                            const active = String(item.id) === String(selectedId);
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setSelectedId(String(item.id))}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                                        active
                                            ? 'bg-brand-navy text-white border-brand-navy shadow-md shadow-brand-navy/20'
                                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600 hover:border-brand-navy/40 hover:text-brand-navy'
                                    }`}
                                    title={item.titre}
                                >
                                    {item.titre || `Chantier ${item.id}`}
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <p className="text-sm text-slate-400">Aucun chantier</p>
                )}
            </div>

            <TableChrome
                title="Mouvement stock"
                count={rows.length}
                tone="emerald"
                visibility={{ showActions: true, showFilters: true, showKpi: false }}
                actions={(
                    <>
                        <button type="button" onClick={openPrintable} disabled={!selectedId} className={toolbarBtnGhost} title="Imprimer">
                            <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={openPdf} disabled={!selectedId} className={toolbarBtnGhost} title="PDF">
                            <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={loadRows} disabled={loadingRows || !selectedId} className={toolbarBtnGhost} title="Actualiser">
                            <RefreshCw className={`w-3.5 h-3.5 ${loadingRows ? 'animate-spin' : ''}`} />
                        </button>
                    </>
                )}
                filters={(
                    <select
                        value={year}
                        onChange={(e) => setYear(Number(e.target.value))}
                        className={`${tableFilterClass} w-28`}
                        title="Année"
                    >
                        {yearOptions.map((y) => (
                            <option key={y} value={y}>{y}</option>
                        ))}
                    </select>
                )}
            >
                <div className="px-4 pt-3 pb-2 flex flex-wrap gap-4 text-sm border-b border-slate-100 dark:border-slate-800">
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Date début</p>
                        <p className="font-semibold text-slate-800 dark:text-white">{chantier?.date_debut || '—'}</p>
                    </div>
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Titre chantier</p>
                        <p className="font-semibold text-slate-800 dark:text-white">{chantier?.titre || '—'}</p>
                    </div>
                </div>

                <div className="min-w-0 flex-1 overflow-auto">
                    <table className="w-full text-sm min-w-[1100px]">
                        <thead>
                            <tr className="bg-gradient-to-r from-slate-100 via-slate-200/90 to-slate-100 dark:from-slate-800 dark:via-slate-700/80 dark:to-slate-800 border-b-2 border-slate-300 dark:border-slate-600">
                                <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-600 dark:text-slate-300 whitespace-nowrap text-center">Réf</th>
                                <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-600 dark:text-slate-300 whitespace-nowrap text-center">Désignation</th>
                                {months.map((month) => (
                                    <th
                                        key={month.num}
                                        className="px-1.5 py-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 whitespace-nowrap text-center"
                                        title={month.full}
                                    >
                                        {month.short}
                                    </th>
                                ))}
                                <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-600 dark:text-slate-300 whitespace-nowrap text-center">Stock actuel</th>
                                <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-600 dark:text-slate-300 whitespace-nowrap text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loadingRows ? (
                                [...Array(4)].map((_, i) => (
                                    <tr key={i}>
                                        {[...Array(Math.max(colCount, 5))].map((__, j) => (
                                            <td key={j} className="px-3 py-3 text-center">
                                                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded animate-pulse mx-auto max-w-[48px]" />
                                            </td>
                                        ))}
                                    </tr>
                                ))
                            ) : rows.length ? (
                                rows.map((row, index) => (
                                    <tr key={`${row.reference}-${row.designation}-${index}`} className="hover:bg-emerald-50/40 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="px-3 py-2.5 text-center font-semibold text-slate-800 dark:text-white">{row.reference || '—'}</td>
                                        <td className="px-3 py-2.5 text-center text-slate-700 dark:text-slate-200">{row.designation || '—'}</td>
                                        {months.map((month) => {
                                            const qty = row.months?.[month.num] ?? row.months?.[String(month.num)] ?? '0';
                                            return (
                                                <td key={month.num} className="px-1.5 py-2.5 text-center tabular-nums text-xs font-medium text-slate-700 dark:text-slate-200">
                                                    {formatCell(qty)}
                                                </td>
                                            );
                                        })}
                                        <td className="px-3 py-2.5 text-center tabular-nums font-semibold text-brand-navy dark:text-emerald-300">{formatCell(row.stock_actuel)}</td>
                                        <td className="px-3 py-2.5">
                                            <div className="flex items-center justify-center gap-0.5">
                                                <ActionBtn
                                                    title="Imprimer"
                                                    icon={Printer}
                                                    onClick={() => openPrintPreview(buildPrintHtml(chantier, year, months, [row]), {
                                                        title: `Mouvement stock ${row.reference || ''}`,
                                                        filename: `mouvement-stock-${row.reference || index}-${year}`,
                                                        orientation: 'landscape',
                                                        width: 1200,
                                                    })}
                                                />
                                                <ActionBtn
                                                    title="PDF"
                                                    icon={FileText}
                                                    color="orange"
                                                    onClick={() => downloadPdf(buildPrintHtml(chantier, year, months, [row]), {
                                                        title: `Mouvement stock ${row.reference || ''}`,
                                                        filename: `mouvement-stock-${row.reference || index}-${year}`,
                                                        orientation: 'landscape',
                                                        width: 1200,
                                                    })}
                                                />
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={Math.max(colCount, 4)} className="px-4 py-14 text-center text-slate-400">
                                        <Package className="w-6 h-6 mx-auto mb-2 opacity-50" />
                                        {selectedId ? 'Aucun mouvement pour ce chantier' : 'Sélectionnez un chantier'}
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
