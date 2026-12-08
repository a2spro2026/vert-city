import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Minus, Eye, Pencil, Printer, FileText, ArrowRightLeft, X, RefreshCw, ClipboardList } from 'lucide-react';
import api from '../lib/api';
import { downloadPdf, openPrintPreview } from '../lib/printDocument';
import TableChrome, { tableFilterClass, toolbarBtnPrimary, toolbarBtnGhost } from '../components/TableChrome';
import DateField from '../components/DateField';

const emptyLine = () => ({
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    article_ref: '',
    designation: '',
    quantity: '',
    unit_price: '',
});

const emptyForm = {
    bon_date: '',
    reference: '',
    chantier_id: '',
    supplier_id: '',
};

function todayIso() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function money(value) {
    const amount = Number(String(value ?? '').replace(',', '.'));
    return Number.isFinite(amount) ? amount.toFixed(2) : '0.00';
}

function lineSubtotal(line) {
    const qty = Number(String(line.quantity ?? '').replace(',', '.')) || 0;
    const price = Number(String(line.unit_price ?? '').replace(',', '.')) || 0;
    return money(qty * price);
}

function Field({ label, children }) {
    return (
        <div className="min-w-0">
            <label className="field-label field-label-compact">{label}</label>
            {children}
        </div>
    );
}

const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-2.5 py-2 text-xs outline-none focus:ring-2 focus:ring-brand-navy/30 focus:border-brand-navy transition-all';
const readOnlyClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 px-2.5 py-2 text-xs cursor-default';

function monthOptions() {
    const now = new Date();
    const options = [{ value: '', label: 'Tous les mois' }];
    for (let i = 0; i < 24; i += 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
        options.push({ value, label: label.charAt(0).toUpperCase() + label.slice(1) });
    }
    return options;
}

const MONTHS = monthOptions();

function errorMessage(err, fallback) {
    const data = err.response?.data;
    const first = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
    return first || data?.message || fallback;
}

function buildPrintHtml(row) {
    const lines = (row.lines || []).map((line) => `
        <tr>
            <td>${line.article_ref || '—'}</td>
            <td>${line.designation || '—'}</td>
            <td style="text-align:right">${line.quantity || '0'}</td>
            <td style="text-align:right">${line.unit_price || '0.00'}</td>
            <td style="text-align:right">${line.subtotal || '0.00'}</td>
        </tr>
    `).join('');
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${row.reference || 'Bon de commande'}</title>
<style>
body{font-family:"Segoe UI",Arial,sans-serif;color:#0f172a;margin:0;background:#fff;}
.sheet{padding:28px 32px;}
h1{margin:0;font-size:22px;}
.brand{color:#0c3d2e;font-size:13px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;}
.gold{color:#c9a24a;}
.meta,.lines{width:100%;border-collapse:collapse;margin-top:18px;}
.meta th,.meta td,.lines th,.lines td{border:1px solid #e2e8f0;padding:8px 10px;font-size:13px;}
.meta th{width:28%;background:#f8fafc;color:#475569;font-size:11px;letter-spacing:.06em;text-transform:uppercase;text-align:left;}
.lines th{background:#0c3d2e;color:#fff;text-transform:uppercase;font-size:11px;letter-spacing:.06em;}
</style></head><body><div class="sheet">
<p class="brand">Vert <span class="gold">City</span></p>
<h1>Bon de commande ${row.reference || ''}</h1>
<table class="meta">
<tr><th>Date</th><td>${row.date || '—'}</td></tr>
<tr><th>N° BC</th><td>${row.reference || '—'}</td></tr>
<tr><th>Id</th><td>${row.code || '—'}</td></tr>
<tr><th>Fournisseur</th><td>${row.fournisseur || '—'}</td></tr>
<tr><th>Chantier</th><td>${row.chantier || '—'}</td></tr>
<tr><th>Qte</th><td>${row.qte || '0'}</td></tr>
<tr><th>Total</th><td>${row.total || '0.00'}</td></tr>
</table>
<table class="lines">
<thead><tr><th>Réf</th><th>Désignation</th><th style="text-align:right">Qte</th><th style="text-align:right">Prix/U</th><th style="text-align:right">Sous-total</th></tr></thead>
<tbody>${lines || '<tr><td colspan="5">—</td></tr>'}</tbody>
</table>
</div></body></html>`;
}

function openPrintable(row) {
    openPrintPreview(buildPrintHtml(row), {
        title: `Bon de commande ${row.reference || ''}`,
        filename: `bon-commande-${row.reference || row.id}`,
    });
}

function ActionBtn({ title, icon: Icon, color = 'slate', onClick, disabled = false }) {
    const colors = {
        blue: 'hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/30 dark:hover:text-blue-400',
        amber: 'hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-900/30 dark:hover:text-amber-400',
        orange: 'hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-orange-900/30 dark:hover:text-orange-400',
        emerald: 'hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-900/30 dark:hover:text-emerald-400',
        slate: 'hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200',
    };
    return (
        <button
            type="button"
            title={title}
            onClick={onClick}
            disabled={disabled}
            className={`p-1.5 rounded-lg text-slate-400 transition-colors ${disabled ? 'opacity-30 cursor-not-allowed' : colors[color]}`}
        >
            <Icon className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
    );
}

function ViewModal({ row, onClose }) {
    if (!row) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl border border-slate-200 dark:border-slate-700 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-emerald-600 to-brand-navy">
                    <div>
                        <p className="text-[10px] text-emerald-100 uppercase tracking-wider">Bon de cmd</p>
                        <h3 className="text-white font-bold">{row.reference}</h3>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                    {[
                        ['Date', row.date],
                        ['N° BC', row.reference],
                        ['Id', row.code],
                        ['Fournisseur', row.fournisseur],
                        ['Chantier', row.chantier],
                        ['Qte', row.qte],
                        ['Total', row.total],
                    ].map(([label, value]) => (
                        <div key={label}>
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{label}</p>
                            <p className="font-medium text-slate-800 dark:text-slate-100">{value || '—'}</p>
                        </div>
                    ))}
                </div>
                <div className="px-5 pb-5 overflow-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400">
                                <th className="py-2">Réf</th>
                                <th>Désignation</th>
                                <th className="text-right">Qte</th>
                                <th className="text-right">Prix/U</th>
                                <th className="text-right">Sous-total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(row.lines || []).map((line) => (
                                <tr key={line.id} className="border-t border-slate-100 dark:border-slate-800">
                                    <td className="py-2">{line.article_ref || '—'}</td>
                                    <td>{line.designation}</td>
                                    <td className="text-right tabular-nums">{line.quantity}</td>
                                    <td className="text-right tabular-nums">{line.unit_price}</td>
                                    <td className="text-right tabular-nums font-semibold">{line.subtotal}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="flex gap-2 px-5 py-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                    <button type="button" onClick={() => openPrintable(row)} className="btn-secondary text-xs flex-1">
                        <Printer className="w-3.5 h-3.5" /> Imprimer
                    </button>
                    <button type="button" onClick={onClose} className="btn-primary text-xs flex-1">Fermer</button>
                </div>
            </div>
        </div>
    );
}

const lineGrid = 'grid grid-cols-[6.5rem_minmax(0,1.4fr)_5rem_6rem_6.5rem_4.75rem] gap-2 items-center';
const lineInput = `${inputClass} h-9`;

function FormModal({ open, form, lines, chantiers, suppliers, editing, saving, error, onChange, onLine, onAddLine, onRemoveLine, onClose, onSubmit }) {
    const listRef = useRef(null);
    const stickToEnd = useRef(false);

    useEffect(() => {
        if (!stickToEnd.current || !listRef.current) return;
        stickToEnd.current = false;
        listRef.current.scrollTop = listRef.current.scrollHeight;
    }, [lines.length]);

    if (!open) return null;

    const addLine = () => {
        stickToEnd.current = true;
        onAddLine();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-slate-200 dark:border-slate-700 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-emerald-600 via-teal-700 to-brand-navy shrink-0">
                    <h3 className="text-white font-bold text-sm uppercase tracking-wide">
                        {editing ? `Modifier ${form.reference || ''}` : 'Ajouter bon de commande'}
                    </h3>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <form onSubmit={onSubmit} className="flex flex-col min-h-0">
                    <div className="p-5 pb-3 space-y-4 shrink-0">
                        {error && (
                            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm border border-red-100 dark:border-red-800">
                                {error}
                            </div>
                        )}
                        <div className="grid grid-cols-2 sm:grid-cols-[8.25rem_9rem_minmax(0,1fr)_minmax(0,1fr)] gap-3">
                            <Field label="Date">
                                <DateField required value={form.bon_date} onChange={(value) => onChange('bon_date', value)} className={`${inputClass} min-w-0`} />
                            </Field>
                            <Field label="N° BC">
                                <input type="text" readOnly value={form.reference || ''} className={`${readOnlyClass} min-w-0`} />
                            </Field>
                            <Field label="Chantier">
                                <select required value={form.chantier_id} onChange={(e) => onChange('chantier_id', e.target.value)} className={inputClass}>
                                    <option value="">Choisir</option>
                                    {chantiers.map((chantier) => (
                                        <option key={chantier.id} value={chantier.id}>{chantier.titre}</option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Fournisseur">
                                <select required value={form.supplier_id} onChange={(e) => onChange('supplier_id', e.target.value)} className={inputClass}>
                                    <option value="">Choisir</option>
                                    {suppliers.map((supplier) => (
                                        <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                                    ))}
                                </select>
                            </Field>
                        </div>
                        <div className={`${lineGrid} hidden sm:grid`}>
                            <span className="field-label field-label-compact">Réf</span>
                            <span className="field-label field-label-compact">Désignation</span>
                            <span className="field-label field-label-compact">Qte</span>
                            <span className="field-label field-label-compact">Prix/U</span>
                            <span className="field-label field-label-compact">Sous-total</span>
                            <span />
                        </div>
                    </div>
                    <div ref={listRef} className="px-5 max-h-52 overflow-y-auto overscroll-contain space-y-2">
                        {lines.map((line, index) => (
                            <div key={line.key} className={lineGrid}>
                                <input type="text" value={line.article_ref} onChange={(e) => onLine(line.key, 'article_ref', e.target.value)} placeholder="Réf" className={lineInput} />
                                <input type="text" value={line.designation} onChange={(e) => onLine(line.key, 'designation', e.target.value)} placeholder="Désignation" className={lineInput} />
                                <input type="text" inputMode="decimal" value={line.quantity} onChange={(e) => onLine(line.key, 'quantity', e.target.value)} placeholder="0" className={lineInput} />
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    value={line.unit_price}
                                    onChange={(e) => onLine(line.key, 'unit_price', e.target.value)}
                                    onBlur={(e) => onLine(line.key, 'unit_price', e.target.value === '' ? '' : money(e.target.value))}
                                    placeholder="0.00"
                                    className={lineInput}
                                />
                                <input type="text" readOnly value={lineSubtotal(line)} className={`${readOnlyClass} h-9`} />
                                <div className="flex justify-end gap-1">
                                    {index === lines.length - 1 ? (
                                        <button type="button" onClick={addLine} title="Ajouter une ligne" className="h-9 w-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700">
                                            <Plus className="w-4 h-4" />
                                        </button>
                                    ) : (
                                        <span className="h-9 w-9 shrink-0" />
                                    )}
                                    <button type="button" onClick={() => onRemoveLine(line.key)} title="Supprimer l'article" className="h-9 w-9 rounded-lg bg-red-500 text-white flex items-center justify-center hover:bg-red-600">
                                        <Minus className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="flex justify-end gap-2 p-5 shrink-0 border-t border-slate-100 dark:border-slate-800">
                        <button type="button" onClick={onClose} className="btn-secondary text-xs px-4">Fermer</button>
                        <button type="submit" disabled={saving} className="btn-primary text-xs px-4">{saving ? '...' : 'Valider'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

const HEADERS = ['Date', 'N° BC', 'Id', 'Fournisseur', 'Chantier', 'Qte', 'Total', 'Action'];

export default function BonCommandePage() {
    const [rows, setRows] = useState([]);
    const [chantiers, setChantiers] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [filters, setFilters] = useState({ mois: '', fournisseur: '' });
    const [form, setForm] = useState(emptyForm);
    const [lines, setLines] = useState([emptyLine()]);
    const [nextRef, setNextRef] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [viewRow, setViewRow] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const load = useCallback(() => {
        setLoading(true);
        api.get('/bon-commandes', { params: filters })
            .then((r) => setRows(r.data.data ?? []))
            .catch(() => setRows([]))
            .finally(() => setLoading(false));
    }, [filters]);

    useEffect(() => { load(); }, [load]);

    useEffect(() => {
        api.get('/chantiers').then((r) => setChantiers(r.data.data ?? [])).catch(() => setChantiers([]));
        api.get('/suppliers', { params: { all: 1 } }).then((r) => setSuppliers(r.data.data ?? [])).catch(() => setSuppliers([]));
        api.get('/bon-commandes/meta').then((r) => setNextRef(r.data.next_ref || '')).catch(() => {});
    }, []);

    const refreshMeta = () => {
        api.get('/bon-commandes/meta').then((r) => setNextRef(r.data.next_ref || '')).catch(() => {});
    };

    const onChange = (key, value) => setForm((current) => ({ ...current, [key]: value }));
    const onLine = (key, field, value) => {
        setLines((current) => current.map((line) => (line.key === key ? { ...line, [field]: value } : line)));
    };

    const openAjouter = () => {
        setForm({ ...emptyForm, bon_date: todayIso(), reference: nextRef });
        setLines([emptyLine()]);
        setEditingId(null);
        setError('');
        setModalOpen(true);
        refreshMeta();
    };

    const openEdit = (row) => {
        if (row.converted) return;
        setForm({
            bon_date: row.date_raw || '',
            reference: row.reference || '',
            chantier_id: row.chantier_id ? String(row.chantier_id) : '',
            supplier_id: row.supplier_id ? String(row.supplier_id) : '',
        });
        setLines((row.lines || []).length
            ? row.lines.map((line) => ({
                key: `l-${line.id}`,
                article_ref: line.article_ref || '',
                designation: line.designation || '',
                quantity: line.quantity ?? '',
                unit_price: line.unit_price || '',
            }))
            : [emptyLine()]);
        setEditingId(row.id);
        setError('');
        setModalOpen(true);
    };

    const closeModal = () => {
        setModalOpen(false);
        setEditingId(null);
        setError('');
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const payloadLines = lines
            .map((line) => ({
                article_ref: line.article_ref.trim(),
                designation: line.designation.trim(),
                quantity: line.quantity,
                unit_price: line.unit_price,
            }))
            .filter((line) => line.designation || line.article_ref || line.quantity !== '' || line.unit_price !== '');
        if (!payloadLines.length) {
            setError('Ajoutez au moins une désignation.');
            return;
        }
        setSaving(true);
        setError('');
        const payload = {
            bon_date: form.bon_date,
            chantier_id: form.chantier_id,
            supplier_id: form.supplier_id,
            lines: payloadLines.map((line) => ({
                article_ref: line.article_ref || null,
                designation: line.designation,
                quantity: line.quantity === '' ? 0 : Number(String(line.quantity).replace(',', '.')),
                unit_price: line.unit_price === '' ? 0 : Number(String(line.unit_price).replace(',', '.')),
            })),
        };
        try {
            if (editingId) await api.put(`/bon-commandes/${editingId}`, payload);
            else await api.post('/bon-commandes', payload);
            closeModal();
            refreshMeta();
            load();
        } catch (err) {
            setError(errorMessage(err, 'Enregistrement impossible'));
        } finally {
            setSaving(false);
        }
    };

    const handleConvert = async (row) => {
        if (row.converted) return;
        if (!window.confirm(`Transférer le bon ${row.reference} vers Bon fournisseur ?`)) return;
        try {
            await api.post(`/bon-commandes/${row.id}/convertir`);
            load();
        } catch (err) {
            window.alert(errorMessage(err, 'Transfert impossible'));
        }
    };

    return (
        <div className="flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-3">
            <ViewModal row={viewRow} onClose={() => setViewRow(null)} />
            <FormModal
                open={modalOpen}
                form={editingId ? form : { ...form, reference: form.reference || nextRef }}
                lines={lines}
                chantiers={chantiers}
                suppliers={suppliers}
                editing={Boolean(editingId)}
                saving={saving}
                error={error}
                onChange={onChange}
                onLine={onLine}
                onAddLine={() => setLines((current) => [...current, emptyLine()])}
                onRemoveLine={(key) => setLines((current) => (current.length <= 1 ? [emptyLine()] : current.filter((line) => line.key !== key)))}
                onClose={closeModal}
                onSubmit={handleSubmit}
            />

            <TableChrome
                title="Bon de cmd"
                count={rows.length}
                tone="emerald"
                visibility={{ showActions: true, showFilters: true, showKpi: false }}
                actions={(
                    <>
                        <button type="button" onClick={openAjouter} className={toolbarBtnPrimary}>
                            <Plus className="w-4 h-4" /> Ajouter
                        </button>
                        <button type="button" onClick={load} disabled={loading} className={toolbarBtnGhost} title="Actualiser">
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </>
                )}
                filters={(
                    <>
                        <select value={filters.mois} onChange={(e) => setFilters((current) => ({ ...current, mois: e.target.value }))} className={`${tableFilterClass} w-40`} title="Mois">
                            {MONTHS.map((option) => <option key={option.value || 'all'} value={option.value}>{option.label}</option>)}
                        </select>
                        <select value={filters.fournisseur} onChange={(e) => setFilters((current) => ({ ...current, fournisseur: e.target.value }))} className={`${tableFilterClass} w-48`} title="Fournisseur">
                            <option value="">Tous les fournisseurs</option>
                            {suppliers.map((supplier) => (
                                <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                            ))}
                        </select>
                    </>
                )}
            >
                <div className="min-w-0 flex-1 overflow-auto">
                    <table className="w-full text-sm min-w-[980px]">
                        <thead>
                            <tr className="bg-gradient-to-r from-slate-100 via-slate-200/90 to-slate-100 dark:from-slate-800 dark:via-slate-700/80 dark:to-slate-800 border-b-2 border-slate-300 dark:border-slate-600">
                                {HEADERS.map((header) => (
                                    <th key={header} className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-600 dark:text-slate-300 whitespace-nowrap text-center">{header}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                [...Array(4)].map((_, i) => (
                                    <tr key={i}>{HEADERS.map((header) => (
                                        <td key={header} className="px-3 py-3 text-center"><div className="h-4 bg-slate-200 dark:bg-slate-700 rounded animate-pulse mx-auto max-w-[80px]" /></td>
                                    ))}</tr>
                                ))
                            ) : rows.length ? (
                                rows.map((row) => {
                                    const converted = Boolean(row.converted);
                                    return (
                                    <tr
                                        key={row.id}
                                        className={`transition-colors ${converted
                                            ? 'bg-slate-100/80 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 opacity-60'
                                            : 'hover:bg-emerald-50/40 dark:hover:bg-slate-800/40'}`}
                                        title={converted ? 'Bon déjà converti en bon fournisseur' : undefined}
                                    >
                                        <td className="px-3 py-2.5 text-center">{row.date || '—'}</td>
                                        <td className={`px-3 py-2.5 text-center font-semibold ${converted ? '' : 'text-slate-800 dark:text-white'}`}>{row.reference || '—'}</td>
                                        <td className={`px-3 py-2.5 text-center font-semibold ${converted ? '' : 'text-slate-800 dark:text-white'}`}>{row.code || '—'}</td>
                                        <td className={`px-3 py-2.5 text-center font-medium ${converted ? '' : 'text-slate-800 dark:text-white'}`}>{row.fournisseur || '—'}</td>
                                        <td className="px-3 py-2.5 text-center">{row.chantier || '—'}</td>
                                        <td className="px-3 py-2.5 text-center tabular-nums">{row.qte || '0'}</td>
                                        <td className="px-3 py-2.5 text-center tabular-nums font-semibold">{row.total || '0.00'}</td>
                                        <td className="px-3 py-2.5">
                                            <div className="flex items-center justify-center gap-0.5">
                                                <ActionBtn title="Voir" icon={Eye} color="blue" onClick={() => setViewRow(row)} />
                                                <ActionBtn title={converted ? 'Déjà converti' : 'Modifier'} icon={Pencil} color="amber" disabled={converted} onClick={() => !converted && openEdit(row)} />
                                                <ActionBtn title="Imprimer" icon={Printer} color="slate" onClick={() => openPrintable(row)} />
                                                <ActionBtn title="PDF" icon={FileText} color="orange" onClick={() => downloadPdf(buildPrintHtml(row), { title: `Bon de commande ${row.reference || ''}`, filename: `bon-commande-${row.reference || row.id}` })} />
                                                <ActionBtn title={converted ? 'Déjà converti' : 'Convertir'} icon={ArrowRightLeft} color="emerald" disabled={converted} onClick={() => handleConvert(row)} />
                                            </div>
                                        </td>
                                    </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={HEADERS.length} className="px-4 py-14 text-center text-slate-400">
                                        <ClipboardList className="w-6 h-6 mx-auto mb-2 opacity-50" />
                                        Aucun bon de commande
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
