import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Eye, Pencil, Printer, Upload, X, RefreshCw, HardHat } from 'lucide-react';
import api from '../lib/api';
import { openPrintPreview } from '../lib/printDocument';
import TableChrome, { tableFilterClass, toolbarBtnPrimary, toolbarBtnGhost } from '../components/TableChrome';
import DateField from '../components/DateField';

const emptyForm = {
    entry_date: '',
    city: '',
    name: '',
    description: '',
    budget: '',
    delai_travaux: '',
    start_date: '',
    end_date: '',
    statut_ouvrage: '',
    bureau_architecte: '',
    bureau_etude: '',
    chef_chantier: '',
    maitre_ouvrage: '',
};

function Field({ label, children, wide = false }) {
    return (
        <div className={wide ? 'col-span-2 sm:col-span-3 lg:col-span-4' : 'min-w-0'}>
            <label className="field-label field-label-compact">{label}</label>
            {children}
        </div>
    );
}

const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-2.5 py-2 text-xs outline-none focus:ring-2 focus:ring-brand-navy/30 focus:border-brand-navy transition-all';

function formatMontant(value) {
    const n = Number(String(value ?? '').replace(',', '.'));
    if (!Number.isFinite(n)) return '0.00';
    return n.toFixed(2);
}

function isoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/** Date fin = date début + délai (6 mois, 180 jours, ou un nombre = mois). */
function computeEndDate(startIso, delayText) {
    if (!startIso || !String(delayText || '').trim()) return '';
    const text = String(delayText).trim().toLowerCase();
    const match = text.match(/(\d+(?:[.,]\d+)?)/);
    if (!match) return '';
    const n = Number(match[1].replace(',', '.'));
    if (!Number.isFinite(n) || n <= 0) return '';
    const date = new Date(`${startIso}T00:00:00`);
    if (Number.isNaN(date.getTime())) return '';

    if (/jour/.test(text) || /\d\s*j\b/.test(text)) {
        date.setDate(date.getDate() + Math.round(n));
    } else if (/semaine/.test(text)) {
        date.setDate(date.getDate() + Math.round(n * 7));
    } else if (/\ban/.test(text)) {
        date.setMonth(date.getMonth() + Math.round(n * 12));
    } else {
        const whole = Math.trunc(n);
        const day = date.getDate();
        date.setMonth(date.getMonth() + whole);
        if (date.getDate() !== day) date.setDate(0);
        const fraction = n - whole;
        if (fraction) date.setDate(date.getDate() + Math.round(fraction * 30));
    }
    return isoDate(date);
}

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

const STATUT_OPTIONS = [
    { value: 'etat', label: 'État' },
    { value: 'public', label: 'Public' },
];

function statutLabel(value) {
    return STATUT_OPTIONS.find((option) => option.value === value)?.label || '';
}

const MONTHS = monthOptions();

function errorMessage(err, fallback) {
    const data = err.response?.data;
    const first = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
    return first || data?.message || fallback;
}

function buildPrintHtml(row) {
    const line = (label, value) => `<tr><th>${label}</th><td>${value || '—'}</td></tr>`;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${row.titre || 'Chantier'}</title>
<style>
body{font-family:"Segoe UI",Arial,sans-serif;color:#0f172a;margin:0;background:#fff;}
.sheet{padding:28px 32px;}
h1{margin:0;font-size:22px;letter-spacing:.04em;}
.brand{color:#0c3d2e;font-size:13px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;}
.gold{color:#c9a24a;}
table{width:100%;border-collapse:collapse;margin-top:22px;}
th,td{border:1px solid #e2e8f0;padding:10px 12px;text-align:left;font-size:13px;}
th{width:34%;background:#f8fafc;color:#475569;font-weight:700;text-transform:uppercase;font-size:11px;letter-spacing:.06em;}
</style></head><body><div class="sheet">
<p class="brand">Vert <span class="gold">City</span></p>
<h1>Etat chantier</h1>
<table>
${line('Date', row.date)}
${line('Ville', row.ville)}
${line('Statut', statutLabel(row.statut))}
${line('Titre chantier', row.titre)}
${line('Description', row.description)}
${line('Budget', formatMontant(row.budget))}
${line('Délai travaux', row.delai_travaux)}
${line('Date début', row.date_debut)}
${line('Date fin', row.date_fin)}
${line('Bureau architecte', row.bureau_architecte)}
${line('Bureau étude', row.bureau_etude)}
${line('Chef chantier', row.chef_chantier)}
${line("Maître d'ouvrage", row.maitre_ouvrage)}
${line('Document', row.document_name)}
</table>
</div></body></html>`;
}

function openPrintable(row) {
    openPrintPreview(buildPrintHtml(row), {
        title: row.titre || 'Etat chantier',
        filename: `chantier-${row.reference || row.id}`,
    });
}

function ActionBtn({ title, icon: Icon, color = 'slate', onClick }) {
    const colors = {
        blue: 'hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/30 dark:hover:text-blue-400',
        amber: 'hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-900/30 dark:hover:text-amber-400',
        orange: 'hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-orange-900/30 dark:hover:text-orange-400',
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
    const fields = [
        ['Date', row.date],
        ['Ville', row.ville],
        ['Statut', statutLabel(row.statut)],
        ['Titre chantier', row.titre],
        ['Budget', formatMontant(row.budget)],
        ['Délai travaux', row.delai_travaux],
        ['Date début', row.date_debut],
        ['Date fin', row.date_fin],
        ['Bureau architecte', row.bureau_architecte],
        ['Bureau étude', row.bureau_etude],
        ['Chef chantier', row.chef_chantier],
        ["Maître d'ouvrage", row.maitre_ouvrage],
        ['Description', row.description],
    ];
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-700 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-emerald-600 to-brand-navy">
                    <div>
                        <p className="text-[10px] text-emerald-100 uppercase tracking-wider">Etat chantier</p>
                        <h3 className="text-white font-bold">{row.titre}</h3>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="p-5 grid grid-cols-2 gap-3 text-sm max-h-[65vh] overflow-y-auto">
                    {fields.map(([label, value]) => (
                        <div key={label} className={label === 'Description' || label === 'Titre chantier' ? 'col-span-2' : ''}>
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{label}</p>
                            <p className="font-medium text-slate-800 dark:text-slate-100 whitespace-pre-wrap">{value || '—'}</p>
                        </div>
                    ))}
                    {row.document_url && (
                        <div className="col-span-2">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Document importé</p>
                            <a href={row.document_url} target="_blank" rel="noreferrer" className="font-medium text-brand-navy dark:text-orange-300 underline">
                                {row.document_name || 'Ouvrir le fichier'}
                            </a>
                        </div>
                    )}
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

function FormModal({ open, form, editing, saving, error, onChange, onClose, onSubmit }) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
            <div
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] border border-slate-200 dark:border-slate-700 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-emerald-600 via-teal-700 to-brand-navy">
                    <h3 className="text-white font-bold text-sm uppercase tracking-wide">
                        {editing ? 'Modifier chantier' : 'Nouveau chantier'}
                    </h3>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <form onSubmit={onSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                    {error && (
                        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm border border-red-100 dark:border-red-800">
                            {error}
                        </div>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        <Field label="Date">
                            <DateField required value={form.entry_date} onChange={(value) => onChange('entry_date', value)} className={inputClass} />
                        </Field>
                        <Field label="Statut">
                            <select value={form.statut_ouvrage} onChange={(e) => onChange('statut_ouvrage', e.target.value)} className={inputClass}>
                                <option value="">—</option>
                                {STATUT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                            </select>
                        </Field>
                        <Field label="Ville">
                            <input type="text" value={form.city} onChange={(e) => onChange('city', e.target.value)} placeholder="Ville" className={inputClass} />
                        </Field>
                        <Field label="Titre chantier" wide>
                            <input type="text" required value={form.name} onChange={(e) => onChange('name', e.target.value)} placeholder="Titre du chantier" className={inputClass} />
                        </Field>
                        <Field label="Description" wide>
                            <input type="text" value={form.description} onChange={(e) => onChange('description', e.target.value)} placeholder="Description" className={inputClass} />
                        </Field>
                        <Field label="Budget">
                            <input
                                type="text"
                                inputMode="decimal"
                                value={form.budget}
                                onChange={(e) => onChange('budget', e.target.value.replace(/[^\d.,]/g, ''))}
                                onBlur={() => onChange('budget', form.budget === '' ? '' : formatMontant(form.budget))}
                                placeholder="0.00"
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Délai travaux">
                            <input type="text" value={form.delai_travaux} onChange={(e) => onChange('delai_travaux', e.target.value)} placeholder="6 mois" className={inputClass} />
                        </Field>
                        <Field label="Date début">
                            <DateField value={form.start_date} onChange={(value) => onChange('start_date', value)} className={inputClass} />
                        </Field>
                        <Field label="Date fin">
                            <DateField readOnly value={form.end_date} className={`${inputClass} bg-slate-100 dark:bg-slate-800/80 cursor-default`} title="Calculée depuis la date de début et le délai" />
                        </Field>
                        <Field label="Bureau architecte">
                            <input type="text" value={form.bureau_architecte} onChange={(e) => onChange('bureau_architecte', e.target.value)} placeholder="Bureau architecte" className={inputClass} />
                        </Field>
                        <Field label="Bureau étude">
                            <input type="text" value={form.bureau_etude} onChange={(e) => onChange('bureau_etude', e.target.value)} placeholder="Bureau d'étude" className={inputClass} />
                        </Field>
                        <Field label="Chef chantier">
                            <input type="text" value={form.chef_chantier} onChange={(e) => onChange('chef_chantier', e.target.value)} placeholder="Chef de chantier" className={inputClass} />
                        </Field>
                        <Field label="Maître d'ouvrage">
                            <input type="text" value={form.maitre_ouvrage} onChange={(e) => onChange('maitre_ouvrage', e.target.value)} placeholder="Maître d'ouvrage" className={inputClass} />
                        </Field>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button type="button" onClick={onClose} className="btn-secondary text-xs px-4">Fermer</button>
                        <button type="submit" disabled={saving} className="btn-primary text-xs px-4">
                            {saving ? '...' : 'Valider'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

const HEADERS = ['Date', 'Ville', 'Statut', 'Titre chantier', 'Description', 'Budget', 'Délai travaux', 'Date début', 'Date fin', 'Bureau architecte', 'Bureau étude', 'Chef chantier', "Maître d'ouvrage", 'Action'];

export default function ChantiersPage() {
    const [rows, setRows] = useState([]);
    const [filters, setFilters] = useState({ mois: '', chantier: '', ville: '' });
    const [form, setForm] = useState(emptyForm);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [viewRow, setViewRow] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const fileRef = useRef(null);
    const importId = useRef(null);

    const load = useCallback(() => {
        setLoading(true);
        api.get('/chantiers', { params: filters })
            .then((r) => setRows(r.data.data ?? []))
            .catch(() => setRows([]))
            .finally(() => setLoading(false));
    }, [filters]);

    useEffect(() => { load(); }, [load]);

    const onChange = (key, value) => setForm((current) => {
        const next = { ...current, [key]: value };
        if (key === 'start_date' || key === 'delai_travaux') {
            next.end_date = computeEndDate(next.start_date, next.delai_travaux);
        }
        return next;
    });
    const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));

    const openNouveau = () => {
        setForm({ ...emptyForm, entry_date: new Date().toISOString().slice(0, 10) });
        setEditingId(null);
        setError('');
        setModalOpen(true);
    };

    const openEdit = (row) => {
        setForm({
            entry_date: row.date_raw || '',
            city: row.ville || '',
            name: row.titre || '',
            description: row.description || '',
            budget: row.budget === '' || row.budget == null ? '' : formatMontant(row.budget),
            delai_travaux: row.delai_travaux || '',
            start_date: row.date_debut_raw || '',
            end_date: computeEndDate(row.date_debut_raw, row.delai_travaux) || row.date_fin_raw || '',
            statut_ouvrage: row.statut || '',
            bureau_architecte: row.bureau_architecte || '',
            bureau_etude: row.bureau_etude || '',
            chef_chantier: row.chef_chantier || '',
            maitre_ouvrage: row.maitre_ouvrage || '',
        });
        setEditingId(row.id);
        setError('');
        setModalOpen(true);
    };

    const closeModal = () => {
        setModalOpen(false);
        setEditingId(null);
        setError('');
        setForm(emptyForm);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        const payload = {
            name: form.name,
            city: form.city || null,
            description: form.description || null,
            budget: form.budget === '' ? 0 : Number(form.budget),
            delai_travaux: form.delai_travaux || null,
            entry_date: form.entry_date || null,
            start_date: form.start_date || null,
            end_date: form.end_date || null,
            statut_ouvrage: form.statut_ouvrage || null,
            bureau_architecte: form.bureau_architecte || null,
            bureau_etude: form.bureau_etude || null,
            chef_chantier: form.chef_chantier || null,
            maitre_ouvrage: form.maitre_ouvrage || null,
        };
        try {
            if (editingId) await api.put(`/chantiers/${editingId}`, payload);
            else await api.post('/chantiers', payload);
            closeModal();
            load();
        } catch (err) {
            setError(errorMessage(err, 'Enregistrement impossible'));
        } finally {
            setSaving(false);
        }
    };

    const startImport = (id) => {
        importId.current = id;
        if (fileRef.current) {
            fileRef.current.value = '';
            fileRef.current.click();
        }
    };

    const onImport = async (event) => {
        const file = event.target.files?.[0];
        const id = importId.current;
        if (!file || !id) return;
        const body = new FormData();
        body.append('file', file);
        try {
            await api.post(`/chantiers/${id}/import`, body);
            load();
        } catch (err) {
            window.alert(errorMessage(err, 'Import impossible'));
        }
    };

    return (
        <div className="flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-3">
            <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx" className="hidden" onChange={onImport} />
            <ViewModal row={viewRow} onClose={() => setViewRow(null)} />
            <FormModal
                open={modalOpen}
                form={form}
                editing={Boolean(editingId)}
                saving={saving}
                error={error}
                onChange={onChange}
                onClose={closeModal}
                onSubmit={handleSubmit}
            />

            <TableChrome
                title="Etat chantier"
                count={rows.length}
                tone="emerald"
                visibility={{ showActions: true, showFilters: true, showKpi: false }}
                actions={(
                    <>
                        <button type="button" onClick={openNouveau} className={toolbarBtnPrimary}>
                            <Plus className="w-4 h-4" /> Nouveau chantier
                        </button>
                        <button type="button" onClick={load} disabled={loading} className={toolbarBtnGhost} title="Actualiser">
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </>
                )}
                filters={(
                    <>
                        <select value={filters.mois} onChange={(e) => setFilter('mois', e.target.value)} className={`${tableFilterClass} w-40`} title="Mois">
                            {MONTHS.map((option) => <option key={option.value || 'all'} value={option.value}>{option.label}</option>)}
                        </select>
                        <input
                            value={filters.chantier}
                            onChange={(e) => setFilter('chantier', e.target.value)}
                            placeholder="Chantier"
                            className={`${tableFilterClass} w-40`}
                            title="Chantier"
                        />
                        <input
                            value={filters.ville}
                            onChange={(e) => setFilter('ville', e.target.value)}
                            placeholder="Ville"
                            className={`${tableFilterClass} w-32`}
                            title="Ville"
                        />
                    </>
                )}
            >
                <div className="min-w-0 flex-1 overflow-auto">
                    <table className="w-full text-sm min-w-[1600px]">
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
                                rows.map((row) => (
                                    <tr key={row.id} className="hover:bg-emerald-50/40 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="px-3 py-2.5 text-center text-slate-600 dark:text-slate-300">{row.date || '—'}</td>
                                        <td className="px-3 py-2.5 text-center">{row.ville || '—'}</td>
                                        <td className="px-3 py-2.5 text-center">{statutLabel(row.statut) || '—'}</td>
                                        <td className="px-3 py-2.5 text-center font-medium text-slate-800 dark:text-white">{row.titre}</td>
                                        <td className="px-3 py-2.5 text-center text-slate-600 dark:text-slate-300 max-w-[220px] truncate" title={row.description}>{row.description || '—'}</td>
                                        <td className="px-3 py-2.5 text-center tabular-nums font-semibold text-brand-navy dark:text-orange-300">{formatMontant(row.budget)}</td>
                                        <td className="px-3 py-2.5 text-center">{row.delai_travaux || '—'}</td>
                                        <td className="px-3 py-2.5 text-center">{row.date_debut || '—'}</td>
                                        <td className="px-3 py-2.5 text-center">{row.date_fin || '—'}</td>
                                        <td className="px-3 py-2.5 text-center max-w-[160px] truncate" title={row.bureau_architecte}>{row.bureau_architecte || '—'}</td>
                                        <td className="px-3 py-2.5 text-center max-w-[160px] truncate" title={row.bureau_etude}>{row.bureau_etude || '—'}</td>
                                        <td className="px-3 py-2.5 text-center max-w-[160px] truncate" title={row.chef_chantier}>{row.chef_chantier || '—'}</td>
                                        <td className="px-3 py-2.5 text-center max-w-[160px] truncate" title={row.maitre_ouvrage}>{row.maitre_ouvrage || '—'}</td>
                                        <td className="px-3 py-2.5">
                                            <div className="flex items-center justify-center gap-0.5">
                                                <ActionBtn title="Voir" icon={Eye} color="blue" onClick={() => setViewRow(row)} />
                                                <ActionBtn title={row.document_name ? `Importer — ${row.document_name}` : 'Importer'} icon={Upload} color={row.document_url ? 'orange' : 'slate'} onClick={() => startImport(row.id)} />
                                                <ActionBtn title="Imprimer" icon={Printer} color="slate" onClick={() => openPrintable(row)} />
                                                <ActionBtn title="Modifier" icon={Pencil} color="amber" onClick={() => openEdit(row)} />
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={HEADERS.length} className="px-4 py-14 text-center text-slate-400">
                                        <HardHat className="w-6 h-6 mx-auto mb-2 opacity-50" />
                                        Aucun chantier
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
