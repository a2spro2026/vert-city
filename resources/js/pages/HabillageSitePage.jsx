import { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Pencil, RefreshCw, Trash2, X } from 'lucide-react';
import api from '../lib/api';
import TableChrome, { toolbarBtnGhost, toolbarBtnPrimary } from '../components/TableChrome';

const KINDS = [
    { value: 'chantier', label: 'Chantiers' },
    { value: 'appartement', label: 'Appartements' },
    { value: 'lot', label: 'Lots' },
    { value: 'terrain', label: 'Terrains' },
];

const emptyForm = {
    title: '',
    subtitle: '',
    image: null,
    is_active: true,
};

function errorMessage(err, fallback) {
    const data = err.response?.data;
    const first = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
    return first || data?.message || fallback;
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

export default function HabillageSitePage() {
    const [kind, setKind] = useState('chantier');
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [preview, setPreview] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const load = useCallback(() => {
        setLoading(true);
        api.get('/site-habillage', { params: { kind } })
            .then((response) => setRows(response.data.data ?? []))
            .catch(() => setRows([]))
            .finally(() => setLoading(false));
    }, [kind]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => () => {
        if (preview) URL.revokeObjectURL(preview);
    }, [preview]);

    const openCreate = () => {
        setEditingId(null);
        setForm(emptyForm);
        setPreview('');
        setError('');
        setModalOpen(true);
    };

    const openEdit = (row) => {
        setEditingId(row.id);
        setForm({
            title: row.title || '',
            subtitle: row.subtitle || '',
            image: null,
            is_active: row.is_active !== false,
        });
        setPreview(row.image_url || '');
        setError('');
        setModalOpen(true);
    };

    const closeModal = () => {
        setModalOpen(false);
        setEditingId(null);
        setForm(emptyForm);
        setPreview('');
        setError('');
    };

    const onPickImage = (file) => {
        if (!file) return;
        setForm((current) => ({ ...current, image: file }));
        setPreview((current) => {
            if (current && current.startsWith('blob:')) URL.revokeObjectURL(current);
            return URL.createObjectURL(file);
        });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!form.title.trim()) {
            setError('Le titre est obligatoire.');
            return;
        }
        if (!editingId && !form.image) {
            setError('Choisissez une photo.');
            return;
        }

        const body = new FormData();
        body.append('kind', kind);
        body.append('title', form.title.trim());
        body.append('subtitle', form.subtitle.trim());
        body.append('is_active', form.is_active ? '1' : '0');
        if (form.image) body.append('image', form.image);
        if (editingId) body.append('_method', 'PUT');

        setSaving(true);
        setError('');
        try {
            if (editingId) await api.post(`/site-habillage/${editingId}`, body);
            else await api.post('/site-habillage', body);
            closeModal();
            load();
        } catch (err) {
            setError(errorMessage(err, 'Enregistrement impossible'));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (row) => {
        if (!window.confirm(`Supprimer la photo « ${row.title} » ?`)) return;
        try {
            await api.delete(`/site-habillage/${row.id}`);
            load();
        } catch (err) {
            window.alert(errorMessage(err, 'Suppression impossible'));
        }
    };

    const kindLabel = KINDS.find((item) => item.value === kind)?.label || kind;

    return (
        <div className="flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-3">
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={closeModal}>
                    <div
                        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-700 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-brand-navy to-emerald-800">
                            <div>
                                <p className="text-[10px] text-emerald-100 uppercase tracking-wider">Habillage site</p>
                                <h3 className="text-white font-bold">{editingId ? 'Modifier la photo' : `Ajouter — ${kindLabel}`}</h3>
                            </div>
                            <button type="button" onClick={closeModal} className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5 space-y-3">
                            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
                            <Field label="Titre">
                                <input type="text" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={inputClass} placeholder="Ex. Immeuble Hay Riad" />
                            </Field>
                            <Field label="Sous-titre">
                                <input type="text" value={form.subtitle} onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))} className={inputClass} placeholder="Court texte affiché sur le site" />
                            </Field>
                            <Field label="Photo">
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => onPickImage(e.target.files?.[0] || null)}
                                    className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-navy file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"
                                />
                            </Field>
                            {preview && (
                                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-[4/3] bg-slate-100 dark:bg-slate-800">
                                    <img src={preview} alt="" className="w-full h-full object-cover" />
                                </div>
                            )}
                            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                                <input
                                    type="checkbox"
                                    checked={form.is_active}
                                    onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                                    className="rounded border-slate-300 text-brand-navy focus:ring-brand-navy"
                                />
                                Visible sur le site externe
                            </label>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={closeModal} className="btn-ghost text-xs px-4">Fermer</button>
                                <button type="submit" disabled={saving} className="btn-primary text-xs px-4">{saving ? '...' : 'Valider'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <TableChrome
                title="Habillage site"
                count={rows.length}
                tone="navy"
                visibility={{ showActions: true, showFilters: true, showKpi: false }}
                actions={(
                    <>
                        <button type="button" onClick={openCreate} className={toolbarBtnPrimary}>
                            <ImagePlus className="w-4 h-4" /> Ajouter
                        </button>
                        <button type="button" onClick={load} disabled={loading} className={toolbarBtnGhost} title="Actualiser">
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </>
                )}
                filters={(
                    <div className="flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 p-1">
                        {KINDS.map((item) => (
                            <button
                                key={item.value}
                                type="button"
                                onClick={() => setKind(item.value)}
                                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                                    kind === item.value
                                        ? 'bg-brand-navy text-white shadow'
                                        : 'text-slate-600 dark:text-slate-300 hover:text-brand-navy'
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                )}
            >
                <div className="min-h-0 flex-1 overflow-auto p-4">
                    {loading ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                            {[...Array(3)].map((_, i) => (
                                <div key={i} className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                                    <div className="aspect-[4/3] bg-slate-200 dark:bg-slate-700 animate-pulse" />
                                    <div className="p-3 space-y-2">
                                        <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded animate-pulse w-2/3" />
                                        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded animate-pulse w-1/2" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : rows.length ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                            {rows.map((row) => (
                                <article
                                    key={row.id}
                                    className={`rounded-2xl border overflow-hidden bg-white dark:bg-slate-900 ${
                                        row.is_active
                                            ? 'border-slate-200 dark:border-slate-700'
                                            : 'border-dashed border-slate-300 dark:border-slate-600 opacity-70'
                                    }`}
                                >
                                    <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800">
                                        {row.image_url ? (
                                            <img src={row.image_url} alt={row.title} className="w-full h-full object-cover" />
                                        ) : null}
                                    </div>
                                    <div className="p-3 flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h3 className="font-semibold text-sm text-slate-800 dark:text-white truncate">{row.title}</h3>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{row.subtitle || '—'}</p>
                                            {!row.is_active && (
                                                <p className="text-[10px] uppercase tracking-wide text-amber-600 mt-1">Masquée</p>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-0.5 shrink-0">
                                            <button type="button" title="Modifier" onClick={() => openEdit(row)} className="p-1.5 rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-600">
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button type="button" title="Supprimer" onClick={() => handleDelete(row)} className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600">
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="py-16 text-center text-slate-400">
                            <ImagePlus className="w-8 h-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">Aucune photo {kindLabel.toLowerCase()} pour le site externe</p>
                            <button type="button" onClick={openCreate} className="mt-3 text-xs font-semibold text-brand-navy hover:underline">
                                Ajouter une photo
                            </button>
                        </div>
                    )}
                </div>
            </TableChrome>
        </div>
    );
}
