import { Suspense, lazy, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { PageFallback } from '../../routes/lazyPages';
import Sidebar from './Sidebar';
import Header from './Header';
import WorkspaceGrid from './WorkspaceGrid';
import WindowPagePicker from './WindowPagePicker';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useAuth } from '../../contexts/AuthContext';
import { PageAccessContext, buildPageAccess } from '../../hooks/usePageAccess';
import api from '../../lib/api';

const DashboardSection = lazy(() => import('../dashboard/DashboardSection'));

export default function Layout() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const { pathname } = useLocation();
    const { pickerOpen, closePicker } = useWorkspace();
    const { can, canAccess } = useAuth();
    const isDashboard = pathname === '/';
    const showDashboard = isDashboard && can('nav.dashboard');
    const dashboardAccess = buildPageAccess(canAccess, 'nav.dashboard');
    const isDevisForm = /^\/clients\/devis\/(nouveau|\d+)/.test(pathname);

    // Préchauffe les listes de référence (fournisseurs, clients, produits, chauffeurs)
    // une seule fois en arrière-plan pour que l'ouverture de chaque page soit instantanée.
    useEffect(() => {
        const id = setTimeout(() => {
            api.get('/suppliers', { params: { all: 1 } }).catch(() => {});
            api.get('/clients', { params: { all: 1 } }).catch(() => {});
            api.get('/products', { params: { all: 1 } }).catch(() => {});
            api.get('/chauffeurs').catch(() => {});
        }, 300);
        return () => clearTimeout(id);
    }, []);

    useEffect(() => {
        if (!sidebarOpen) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') setSidebarOpen(false); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [sidebarOpen]);

    // Zoom navigateur (Ctrl + / Ctrl -) : la largeur CSS change et peut basculer
    // sous le breakpoint lg → overlay noir mobile. On ferme le tiroir dans ce cas.
    useEffect(() => {
        const MQ = '(min-width: 1024px)';
        const mql = window.matchMedia(MQ);
        let wasDesktop = mql.matches;

        const onViewportChange = () => {
            const isDesktop = mql.matches;
            if (wasDesktop && !isDesktop) {
                setSidebarOpen(false);
            }
            wasDesktop = isDesktop;
        };

        mql.addEventListener?.('change', onViewportChange);
        window.addEventListener('resize', onViewportChange);
        window.visualViewport?.addEventListener('resize', onViewportChange);

        return () => {
            mql.removeEventListener?.('change', onViewportChange);
            window.removeEventListener('resize', onViewportChange);
            window.visualViewport?.removeEventListener('resize', onViewportChange);
        };
    }, []);

    useEffect(() => {
        const html = document.documentElement;
        const body = document.body;
        const root = document.getElementById('root');
        const prev = {
            htmlOverflow: html.style.overflow,
            bodyOverflow: body.style.overflow,
            htmlHeight: html.style.height,
            bodyHeight: body.style.height,
            htmlOverscroll: html.style.overscrollBehavior,
            bodyOverscroll: body.style.overscrollBehavior,
            rootHeight: root?.style.height || '',
            rootOverflow: root?.style.overflow || '',
            rootMinHeight: root?.style.minHeight || '',
        };

        html.style.overflow = 'hidden';
        body.style.overflow = 'hidden';
        html.style.height = '100%';
        body.style.height = '100%';
        html.style.overscrollBehavior = 'none';
        body.style.overscrollBehavior = 'none';
        if (root) {
            root.style.height = '100%';
            root.style.minHeight = '100%';
            root.style.overflow = 'hidden';
        }

        return () => {
            html.style.overflow = prev.htmlOverflow;
            body.style.overflow = prev.bodyOverflow;
            html.style.height = prev.htmlHeight;
            body.style.height = prev.bodyHeight;
            html.style.overscrollBehavior = prev.htmlOverscroll;
            body.style.overscrollBehavior = prev.bodyOverscroll;
            if (root) {
                root.style.height = prev.rootHeight;
                root.style.minHeight = prev.rootMinHeight;
                root.style.overflow = prev.rootOverflow;
            }
        };
    }, []);

    return (
        <div className="h-[100dvh] max-h-[100dvh] overflow-hidden overscroll-none bg-slate-50 dark:bg-slate-950 flex">
            {/* Sidebar desktop : indépendante de l’overlay mobile */}
            {sidebarOpen && <Sidebar />}
            {/* Tiroir mobile uniquement sous lg — évite le fond noir au zoom Ctrl+/- */}
            {sidebarOpen && (
                <>
                    <div className="fixed inset-0 bg-black/50 z-[55] lg:hidden" onClick={() => setSidebarOpen(false)} />
                    <Sidebar mobile onClose={() => setSidebarOpen(false)} />
                </>
            )}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <Header
                    sidebarOpen={sidebarOpen}
                    onToggleSidebar={() => setSidebarOpen((v) => !v)}
                />

                <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                    <WorkspaceGrid>
                        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                            {showDashboard && (
                                <PageAccessContext.Provider value={dashboardAccess}>
                                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 dark:[background-image:var(--bx-surface-dark)]">
                                        <Suspense fallback={<PageFallback />}><DashboardSection /></Suspense>
                                    </div>
                                </PageAccessContext.Provider>
                            )}

                            {showDashboard ? (
                                <main className="hidden" aria-hidden="true">
                                    <Suspense fallback={<PageFallback />}><Outlet /></Suspense>
                                </main>
                            ) : (
                                <main className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${isDevisForm ? 'p-0' : 'p-2 sm:p-3 lg:p-4'}`}>
                                    <Suspense fallback={<PageFallback />}><Outlet /></Suspense>
                                </main>
                            )}
                        </div>
                    </WorkspaceGrid>

                    <WindowPagePicker open={pickerOpen} onClose={closePicker} />
                </div>
            </div>
        </div>
    );
}
