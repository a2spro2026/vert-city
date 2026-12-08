import { useCallback, useEffect, useState } from 'react';
import { Plus, Eye, Pencil, Printer, FileText, Pause, Play, X, RefreshCw, HardHat } from 'lucide-react';
import api from '../lib/api';
import { downloadPdf, openPrintPreview } from '../lib/printDocument';
import TableChrome, { tableFilterClass, toolbarBtnPrimary, toolbarBtnGhost } from '../components/TableChrome';
import DateField, { toIsoDate } from '../components/DateField';

const STATUT_OPTIONS = [
    { value: 'salarie', label: 'Salarié' },
    { value: 'journalier', label: 'Journalier' },
    { value: 'forfaitaire', label: 'Forfaitaire' },
];

const emptyForm = {
    entry_date: '',
    reference: '',
    chantier_id: '',
    full_name: '',
    tache: '',
    statut: '',
    remuneration: '',
    jours: '',
    start_date: '',
    end_date: '',
};

function Field({ label, children }) {
    return (
        <div className="min-w-0">
            <label className="field-label field-label-compact">{label}</label>
            {children}
        </div>
    );
}

function inclusiveDays(start, end) {
    const fromIso = toIsoDate(start);
    const toIso = toIsoDate(end);
    if (!fromIso || !toIso) return '';
    const from = new Date(`${fromIso}T00:00:00`);
    const to = new Date(`${toIso}T00:00:00`);
    const diff = Math.round((to.getTime() - from.getTime()) / 86400000);
    if (Number.isNaN(diff) || diff < 0) return '';
    return String(diff + 1);
}

function money(value) {
    const amount = Number(String(value ?? '').replace(',', '.'));
    return Number.isFinite(amount) ? amount.toFixed(2) : '0.00';
}

function totalRemuneration(remuneration, jours) {
    const rate = Number(String(remuneration ?? '').replace(',', '.')) || 0;
    if (jours === '' || jours === null || jours === undefined) return '0.00';
    const days = Number(jours);
    return money(rate * (Number.isFinite(days) ? days : 0));
}

function rowFigures(row) {
    const jours = inclusiveDays(row.date_debut_raw || row.date_debut, row.date_fin_raw || row.date_fin);
    return {
        jours,
        total: totalRemuneration(row.remuneration, jours),
    };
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
    const figures = rowFigures(row);
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ouvrier ${row.reference || ''}</title>
<style>
body{font-family:"Segoe UI",Arial,sans-serif;color:#0f172a;margin:0;background:#fff;}
.sheet{padding:28px 32px;}
h1{margin:0;font-size:22px;}
.brand{color:#0c3d2e;font-size:13px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;}
.gold{color:#c9a24a;}
table{width:100%;border-collapse:collapse;margin-top:18px;}
th,td{border:1px solid #e2e8f0;padding:8px 10px;text-align:left;font-size:13px;}
th{width:32%;background:#f8fafc;color:#475569;font-size:11px;letter-spacing:.06em;text-transform:uppercase;}
</style></head><body><div class="sheet">
<p class="brand">Vert <span class="gold">City</span></p>
<h1>Etat Ouvriers ${row.reference || ''}</h1>
<table>
<tr><th>Date</th><td>${row.date || '—'}</td></tr>
<tr><th>Id</th><td>${row.reference || '—'}</td></tr>
<tr><th>Chantier</th><td>${row.chantier || '—'}</td></tr>
<tr><th>Nom complet</th><td>${row.nom || '—'}</td></tr>
<tr><th>Tâche</th><td>${row.tache || '—'}</td></tr>
<tr><th>Statut</th><td>${row.suspended ? 'Suspendu' : (row.statut_label || '—')}</td></tr>
<tr><th>Rémunération</th><td>${row.remuneration || '0.00'}</td></tr>
<tr><th>Date début</th><td>${row.date_debut || '—'}</td></tr>
<tr><th>Date fin</th><td>${row.date_fin || '—'}</td></tr>
<tr><th>Nbrs Jours</th><td>${figures.jours || '—'}</td></tr>
<tr><th>Rémunération total</th><td>${figures.total}</td></tr>
</table>
</div></body></html>`;
}

function openPrintable(row) {
    openPrintPreview(buildPrintHtml(row), {
        title: `Ouvrier ${row.reference || ''}`,
        filename: `ouvrier-${row.reference || row.id}`,
    });
}

function ActionBtn({ title, icon: Icon, color = 'slate', onClick }) {
    const colors = {
        blue: 'hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/30 dark:hover:text-blue-400',
        amber: 'hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-900/30 dark:hover:text-amber-400',
        orange: 'hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-orange-900/30 dark:hover:text-orange-400',
        red: 'hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400',
        slate: 'hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200',
    };
    return (
        <button type="button" title={title} onClick={onClick} className={`p-1.5 rounded-lg text-slate-400 transition-colors ${colors[color]}`}>
            <Icon className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
    );
}

function ViewModal({ row, onClose }) {
    if (!row) return null;
    const figures = rowFigures(row);
    const fields = [
        ['Date', row.date],
        ['Id', row.reference],
        ['Chantier', row.chantier],
        ['Nom complet', row.nom],
        ['Tâche', row.tache],
        ['Statut', row.suspended ? 'Suspendu' : row.statut_label],
        ['Rémunération', row.remuneration],
        ['Date début', row.date_debut],
        ['Date fin', row.date_fin],
        ['Nbrs Jours', figures.jours],
        ['Rémunération total', figures.total],
    ];
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-700 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-emerald-600 to-brand-navy">
                    <div>
                        <p className="text-[10px] text-emerald-100 uppercase tracking-wider">Etat Ouvriers</p>
                        <h3 className="text-white font-bold">{row.nom}</h3>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="p-5 grid grid-cols-2 gap-3 text-sm">
                    {fields.map(([label, value]) => (
                        <div key={label} className={label === 'Nom complet' ? 'col-span-2' : ''}>
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{label}</p>
                            <p className="font-medium text-slate-800 dark:text-slate-100">{value || '—'}</p>
                        </div>
                    ))}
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

function FormModal({ open, form, chantiers, editing, saving, error, onChange, onClose, onSubmit }) {
    if (!open) return null;
    const jours = inclusiveDays(form.start_date, form.end_date);
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl border border-slate-200 dark:border-slate-700 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-emerald-600 via-teal-700 to-brand-navy">
                    <h3 className="text-white font-bold text-sm uppercase tracking-wide">
                        {editing ? `Modifier ${form.reference || ''}` : 'Ajouter ouvrier'}
                    </h3>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <form onSubmit={onSubmit} className="p-5 space-y-4">
                    {error && (
                        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm border border-red-100 dark:border-red-800">
                            {error}
                        </div>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <Field label="Date">
                            <DateField required value={form.entry_date} onChange={(value) => onChange('entry_date', value)} className={inputClass} />
                        </Field>
                        <Field label="Id">
                            <input type="text" readOnly value={form.reference || ''} className={readOnlyClass} />
                        </Field>
                        <Field label="Chantier">
                            <select value={form.chantier_id} onChange={(e) => onChange('chantier_id', e.target.value)} className={inputClass}>
                                <option value="">Choisir</option>
                                {chantiers.map((chantier) => (
                                    <option key={chantier.id} value={chantier.id}>{chantier.titre}</option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Nom complet">
                            <input type="text" required value={form.full_name} onChange={(e) => onChange('full_name', e.target.value)} placeholder="Nom complet" className={inputClass} />
                        </Field>
                        <Field label="Tâche">
                            <input type="text" value={form.tache} onChange={(e) => onChange('tache', e.target.value)} placeholder="Tâche" className={inputClass} />
                        </Field>
                        <Field label="Statut">
                            <select required value={form.statut} onChange={(e) => onChange('statut', e.target.value)} className={inputClass}>
                                <option value="">Choisir</option>
                                {STATUT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                            </select>
                        </Field>
                        <Field label="Rémunération">
                            <input
                                type="text"
                                inputMode="decimal"
                                required
                                value={form.remuneration}
                                onChange={(e) => onChange('remuneration', e.target.value)}
                                onBlur={(e) => onChange('remuneration', e.target.value === '' ? '' : (Number(String(e.target.value).replace(',', '.')) || 0).toFixed(2))}
                                placeholder="0.00"
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Date début">
                            <DateField value={form.start_date} onChange={(value) => onChange('start_date', value)} className={inputClass} />
                        </Field>
                        <Field label="Date fin">
                            <DateField value={form.end_date} onChange={(value) => onChange('end_date', value)} className={inputClass} />
                        </Field>
                        <Field label="Nbrs Jours">
                            <input type="text" readOnly value={jours} className={readOnlyClass} />
                        </Field>
                        <Field label="Rémunération total">
                            <input type="text" readOnly value={totalRemuneration(form.remuneration, jours)} className={readOnlyClass} />
                        </Field>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button type="button" onClick={onClose} className="btn-secondary text-xs px-4">Fermer</button>
                        <button type="submit" disabled={saving} className="btn-primary text-xs px-4">{saving ? '...' : 'Valider'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

const HEADERS = ['Date', 'Id', 'Nom complet', 'Tâche', 'Statut', 'Rémunération', 'Date début', 'Date fin', 'Nbrs Jours', 'Rémunération total', 'Action'];

export default function EtatOuvriersPage() {
    const [rows, setRows] = useState([]);
    const [chantiers, setChantiers] = useState([]);
    const [filters, setFilters] = useState({ mois: '', chantier: '', nom: '' });
    const [form, setForm] = useState(emptyForm);
    const [nextRef, setNextRef] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [viewRow, setViewRow] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const load = useCallback(() => {
        setLoading(true);
        api.get('/ouvriers', { params: filters })
            .then((r) => setRows(r.data.data ?? []))
            .catch(() => setRows([]))
            .finally(() => setLoading(false));
    }, [filters]);

    useEffect(() => { load(); }, [load]);

    useEffect(() => {
        api.get('/chantiers').then((r) => setChantiers(r.data.data ?? [])).catch(() => setChantiers([]));
        api.get('/ouvriers/meta').then((r) => setNextRef(r.data.next_ref || '')).catch(() => {});
    }, []);

    const refreshMeta = () => {
        api.get('/ouvriers/meta').then((r) => setNextRef(r.data.next_ref || '')).catch(() => {});
    };

    const onChange = (key, value) => setForm((current) => {
        const next = { ...current, [key]: value };
        next.jours = inclusiveDays(next.start_date, next.end_date);
        return next;
    });

    const openAjouter = () => {
        setForm({ ...emptyForm, entry_date: new Date().toISOString().slice(0, 10), reference: nextRef });
        setEditingId(null);
        setError('');
        setModalOpen(true);
        refreshMeta();
    };

    const openEdit = (row) => {
        setForm({
            entry_date: row.date_raw || '',
            reference: row.reference || '',
            chantier_id: row.chantier_id ? String(row.chantier_id) : '',
            full_name: row.nom || '',
            tache: row.tache || '',
            statut: row.statut || '',
            remuneration: row.remuneration || '',
            jours: inclusiveDays(row.date_debut_raw || row.date_debut, row.date_fin_raw || row.date_fin),
            start_date: row.date_debut_raw || '',
            end_date: row.date_fin_raw || '',
        });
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
        setSaving(true);
        setError('');
        const jours = inclusiveDays(form.start_date, form.end_date);
        const payload = {
            entry_date: form.entry_date,
            full_name: form.full_name,
            tache: form.tache || null,
            statut: form.statut,
            remuneration: Number(String(form.remuneration).replace(',', '.')) || 0,
            jours: jours === '' ? null : Number(jours),
            start_date: form.start_date || null,
            end_date: form.end_date || null,
            chantier_id: form.chantier_id || null,
        };
        try {
            if (editingId) await api.put(`/ouvriers/${editingId}`, payload);
            else await api.post('/ouvriers', payload);
            closeModal();
            refreshMeta();
            load();
        } catch (err) {
            setError(errorMessage(err, 'Enregistrement impossible'));
        } finally {
            setSaving(false);
        }
    };

    const handleSuspend = async (row) => {
        const verb = row.suspended ? 'Reprendre' : 'Suspendre';
        if (!window.confirm(`${verb} ${row.nom} ?`)) return;
        try {
            await api.patch(`/ouvriers/${row.id}/suspend`);
            load();
        } catch (err) {
            window.alert(errorMessage(err, 'Action impossible'));
        }
    };

    return (
        <div className="flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-3">
            <ViewModal row={viewRow} onClose={() => setViewRow(null)} />
            <FormModal
                open={modalOpen}
                form={editingId ? form : { ...form, reference: form.reference || nextRef }}
                chantiers={chantiers}
                editing={Boolean(editingId)}
                saving={saving}
                error={error}
                onChange={onChange}
                onClose={closeModal}
                onSubmit={handleSubmit}
            />

            <TableChrome
                title="Etat Ouvriers"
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
                        <input
                            value={filters.chantier}
                            onChange={(e) => setFilters((current) => ({ ...current, chantier: e.target.value }))}
                            placeholder="Chantier"
                            className={`${tableFilterClass} w-40`}
                            title="Chantier"
                        />
                        <input
                            value={filters.nom}
                            onChange={(e) => setFilters((current) => ({ ...current, nom: e.target.value }))}
                            placeholder="Nom ouvrier"
                            className={`${tableFilterClass} w-44`}
                            title="Nom ouvrier"
                        />
                    </>
                )}
            >
                <div className="min-w-0 flex-1 overflow-auto">
                    <table className="w-full text-sm min-w-[1180px]">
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
                                    const figures = rowFigures(row);
                                    return (
                                    <tr key={row.id} className={`transition-colors ${row.suspended ? 'opacity-60 bg-slate-50 dark:bg-slate-900/40' : 'hover:bg-emerald-50/40 dark:hover:bg-slate-800/40'}`}>
                                        <td className="px-3 py-2.5 text-center text-slate-600 dark:text-slate-300">{row.date || '—'}</td>
                                        <td className="px-3 py-2.5 text-center font-semibold text-slate-800 dark:text-white">{row.reference || '—'}</td>
                                        <td className="px-3 py-2.5 text-center font-medium text-slate-800 dark:text-white">{row.nom || '—'}</td>
                                        <td className="px-3 py-2.5 text-center">{row.tache || '—'}</td>
                                        <td className="px-3 py-2.5 text-center">{row.suspended ? 'Suspendu' : (row.statut_label || '—')}</td>
                                        <td className="px-3 py-2.5 text-center tabular-nums font-semibold">{row.remuneration || '0.00'}</td>
                                        <td className="px-3 py-2.5 text-center">{row.date_debut || '—'}</td>
                                        <td className="px-3 py-2.5 text-center">{row.date_fin || '—'}</td>
                                        <td className="px-3 py-2.5 text-center tabular-nums">{figures.jours || '—'}</td>
                                        <td className="px-3 py-2.5 text-center tabular-nums font-semibold">{figures.total}</td>
                                        <td className="px-3 py-2.5">
                                            <div className="flex items-center justify-center gap-0.5">
                                                <ActionBtn title="Voir" icon={Eye} color="blue" onClick={() => setViewRow(row)} />
                                                <ActionBtn title="Modifier" icon={Pencil} color="amber" onClick={() => openEdit(row)} />
                                                <ActionBtn title="Imprimer" icon={Printer} color="slate" onClick={() => openPrintable(row)} />
                                                <ActionBtn title="PDF" icon={FileText} color="orange" onClick={() => downloadPdf(buildPrintHtml(row), { title: `Ouvrier ${row.reference || ''}`, filename: `ouvrier-${row.reference || row.id}` })} />
                                                <ActionBtn title={row.suspended ? 'Reprendre' : 'Suspendre'} icon={row.suspended ? Play : Pause} color="red" onClick={() => handleSuspend(row)} />
                                            </div>
                                        </td>
                                    </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={HEADERS.length} className="px-4 py-14 text-center text-slate-400">
                                        <HardHat className="w-6 h-6 mx-auto mb-2 opacity-50" />
                                        Aucun ouvrier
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
