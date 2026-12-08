import { useId } from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';

export function VertMark({ className = 'w-11 h-11' }) {
    const raw = useId().replace(/:/g, '');
    const face = `vc-face-${raw}`;
    const rim = `vc-rim-${raw}`;

    return (
        <span className={`vc-mark relative inline-flex shrink-0 ${className}`}>
            <span className="vc-mark-glow" aria-hidden="true" />
            <svg viewBox="0 0 64 64" className="relative z-10 h-full w-full" aria-hidden="true">
                <defs>
                    <linearGradient id={face} x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#1f8a5b" />
                        <stop offset="55%" stopColor="#0c3d2e" />
                        <stop offset="100%" stopColor="#e8c36a" />
                    </linearGradient>
                    <linearGradient id={rim} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#fff7d1" />
                        <stop offset="100%" stopColor="#e8c36a" />
                    </linearGradient>
                </defs>
                <rect x="1.5" y="1.5" width="61" height="61" rx="16" fill={`url(#${face})`} stroke={`url(#${rim})`} strokeWidth="1.25" />
                <text x="32" y="40" textAnchor="middle" fill="#fff7d1" fontFamily="Inter, Arial, sans-serif" fontSize="22" fontWeight="800">VC</text>
            </svg>
        </span>
    );
}

export default function Logo({ size = 'md', showText = true }) {
    const sizes = { sm: 'w-8 h-8', md: 'w-11 h-11', lg: 'w-16 h-16' };

    return (
        <div className="flex items-center gap-3">
            <VertMark className={sizes[size] || sizes.md} />
            {showText && (
                <div>
                    <div className="font-bold text-lg leading-tight tracking-wide text-brand-navy dark:text-white">
                        VERT <span className="text-brand-orange">CITY</span>
                    </div>
                    <div className="text-[10px] leading-tight text-slate-500 dark:text-slate-400 max-w-[200px]">
                        Société de bâtiment, référence au Maroc
                    </div>
                </div>
            )}
        </div>
    );
}

export function SidebarBrand({ pageTitle }) {
    return (
        <NavLink to="/" className="flex items-center gap-3 group">
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                <VertMark className="w-11 h-11" />
            </motion.div>
            <div className="min-w-0">
                <div className="font-bold text-lg leading-tight tracking-wide truncate">
                    VERT <span className="text-brand-orange">CITY</span>
                </div>
                {pageTitle && (
                    <div className="text-[11px] text-emerald-100 font-medium truncate mt-0.5">
                        {pageTitle}
                    </div>
                )}
            </div>
        </NavLink>
    );
}

export function NavbarBrand({ pageTitle }) {
    return (
        <div className="navbar-brand group flex items-center gap-2.5 sm:gap-3 min-w-0">
            <NavLink to="/">
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                    <VertMark className="w-10 h-10 sm:w-11 sm:h-11" />
                </motion.div>
            </NavLink>

            <div className="min-w-0 hidden sm:block border-l border-slate-200 dark:border-slate-700 pl-3">
                <div className="font-bold text-base sm:text-lg leading-tight tracking-wide truncate">
                    <span className="text-brand-navy dark:text-white">VERT </span>
                    <span className="text-brand-orange">CITY</span>
                </div>
                {pageTitle && (
                    <div className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 truncate">
                        {pageTitle}
                    </div>
                )}
            </div>

            {pageTitle && (
                <div className="sm:hidden min-w-0 text-sm font-semibold leading-tight text-slate-700 dark:text-slate-200 line-clamp-2">
                    {pageTitle}
                </div>
            )}
        </div>
    );
}
