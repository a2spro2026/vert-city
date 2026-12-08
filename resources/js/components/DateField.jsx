import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

function isRealDate(year, month, day) {
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function isoFromParts(year, month, day) {
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    if (!isRealDate(y, m, d)) return '';
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function toIsoDate(value) {
    if (!value) return '';
    const raw = String(value).trim().replace(/\s+/g, '');
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return isoFromParts(iso[1], iso[2], iso[3]);
    const fr = raw.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
    if (fr) return isoFromParts(fr[3], fr[2], fr[1]);
    const digits = raw.match(/^(\d{2})(\d{2})(\d{4})$/);
    if (digits) return isoFromParts(digits[3], digits[2], digits[1]);
    return '';
}

export function formatDateFr(value) {
    const iso = toIsoDate(value);
    if (!iso) return '';
    const [year, month, day] = iso.split('-');
    return `${day}/${month}/${year}`;
}

function maskDigits(raw, previous = '') {
    let digits = String(raw).replace(/\D/g, '').slice(0, 8);
    const prevDigits = String(previous).replace(/\D/g, '');
    if (previous && raw.length < previous.length && digits === prevDigits && previous.endsWith('/')) {
        digits = digits.slice(0, -1);
    }
    let out = digits.slice(0, 2);
    if (digits.length >= 2) out += '/';
    if (digits.length > 2) out += digits.slice(2, 4);
    if (digits.length >= 4) out += '/';
    if (digits.length > 4) out += digits.slice(4, 8);
    return out;
}

function caretAfterDigits(masked, digitCount) {
    if (digitCount <= 0) return 0;
    let seen = 0;
    for (let index = 0; index < masked.length; index += 1) {
        if (/\d/.test(masked[index])) seen += 1;
        if (seen >= digitCount) return index + 1;
    }
    return masked.length;
}

const WEEKDAYS = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'];

function DayPicker({ value, onPick }) {
    const selected = toIsoDate(value);
    const initial = selected ? new Date(`${selected}T00:00:00`) : new Date();
    const [view, setView] = useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1));
    const year = view.getFullYear();
    const month = view.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const label = view.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const today = new Date();
    const todayIso = isoFromParts(today.getFullYear(), today.getMonth() + 1, today.getDate());
    const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];

    return (
        <div className="w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-600 dark:bg-slate-900">
            <div className="mb-2 flex items-center justify-between">
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setView(new Date(year, month - 1, 1))} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Mois précédent">
                    <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-semibold capitalize text-slate-700 dark:text-slate-100">{label}</span>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setView(new Date(year, month + 1, 1))} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Mois suivant">
                    <ChevronRight className="h-4 w-4" />
                </button>
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold text-slate-400">
                {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-0.5">
                {cells.map((day, index) => {
                    if (!day) return <span key={`empty-${index}`} />;
                    const iso = isoFromParts(year, month + 1, day);
                    const active = iso === selected;
                    const isToday = iso === todayIso;
                    return (
                        <button
                            key={iso}
                            type="button"
                            onMouseDown={(event) => {
                                event.preventDefault();
                                onPick(iso);
                            }}
                            className={`h-8 rounded text-xs ${active ? 'bg-brand-navy font-bold text-white' : isToday ? 'font-bold text-brand-navy ring-1 ring-brand-navy/40' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800'}`}
                        >
                            {day}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export default function DateField({
    value,
    onChange,
    required = false,
    readOnly = false,
    disabled = false,
    className = '',
    title = 'jj/mm/aaaa',
}) {
    const anchorRef = useRef(null);
    const inputRef = useRef(null);
    const popupRef = useRef(null);
    const focused = useRef(false);
    const emitted = useRef(toIsoDate(value));
    const [text, setText] = useState(() => formatDateFr(value));
    const [open, setOpen] = useState(false);
    const [box, setBox] = useState(null);
    const locked = readOnly || disabled;

    useEffect(() => {
        if (focused.current || open) return;
        const incoming = toIsoDate(value);
        if (incoming === emitted.current) return;
        emitted.current = incoming;
        setText(incoming ? formatDateFr(incoming) : '');
    }, [value, open]);

    useEffect(() => {
        if (!open) return undefined;
        const node = popupRef.current;
        const keepFocus = (event) => event.preventDefault();
        const close = (event) => {
            if (anchorRef.current?.contains(event.target) || node?.contains(event.target)) return;
            setOpen(false);
        };
        node?.addEventListener('mousedown', keepFocus);
        document.addEventListener('mousedown', close);
        return () => {
            node?.removeEventListener('mousedown', keepFocus);
            document.removeEventListener('mousedown', close);
        };
    }, [open]);

    const emit = (iso) => {
        const shown = iso ? formatDateFr(iso) : '';
        emitted.current = iso;
        if (inputRef.current) inputRef.current.value = shown;
        setText(shown);
        if (toIsoDate(value) !== iso) onChange?.(iso);
    };

    const commit = (raw) => {
        if (!String(raw).trim()) {
            emit('');
            return;
        }
        const iso = toIsoDate(raw);
        if (!iso) return;
        emit(iso);
    };

    const onType = (raw, caret) => {
        const next = maskDigits(raw, text);
        const digitsBefore = String(raw).slice(0, caret).replace(/\D/g, '').length;
        setText(next);
        requestAnimationFrame(() => {
            const pos = caretAfterDigits(next, digitsBefore);
            inputRef.current?.setSelectionRange(pos, pos);
        });
        if (!next.replace(/\D/g, '')) {
            emitted.current = '';
            if (toIsoDate(value)) onChange?.('');
            return;
        }
        const iso = toIsoDate(next);
        if (!iso || iso === toIsoDate(value)) return;
        emitted.current = iso;
        onChange?.(iso);
    };

    const pick = (iso) => {
        emit(iso);
        setOpen(false);
    };

    const openCalendar = () => {
        const rect = anchorRef.current?.getBoundingClientRect();
        if (!rect) return;
        const width = 256;
        const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
        setBox({ top: rect.bottom + 4, left });
        setOpen(true);
    };

    return (
        <div ref={anchorRef} className="relative">
            <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                required={required}
                readOnly={locked}
                disabled={disabled}
                value={text}
                placeholder="jj/mm/aaaa"
                title={title}
                onFocus={() => { focused.current = true; }}
                onChange={(event) => {
                    if (!locked) onType(event.target.value, event.target.selectionStart ?? event.target.value.length);
                }}
                onBlur={(event) => {
                    focused.current = false;
                    if (!locked && !open) commit(event.target.value);
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && !locked) {
                        event.preventDefault();
                        commit(event.currentTarget.value);
                    }
                    if (event.key === 'Escape') setOpen(false);
                }}
                className={locked ? className : `${className} pr-8`}
            />
            {!locked && (
                <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={openCalendar}
                    title="Choisir une date"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-brand-navy"
                >
                    <Calendar className="h-3.5 w-3.5" />
                </button>
            )}
            {open && box && createPortal(
                <div ref={popupRef} className="fixed z-[80]" style={{ top: box.top, left: box.left }}>
                    <DayPicker value={emitted.current || text || value} onPick={pick} />
                </div>,
                document.body,
            )}
        </div>
    );
}
