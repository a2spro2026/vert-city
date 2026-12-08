import { VertMark } from './Logo';

const PRESENTATION = 'GR-HASSOUNI est une société de bâtiment reconnue sur le marché marocain. De la conception à la livraison, chaque ouvrage est mené avec exigence, maîtrise technique et respect des délais.';

export function LoginBrandLogo({ large = false }) {
    return <VertMark className={large ? 'w-[72px] h-[72px]' : 'w-14 h-14'} />;
}

export function LoginBranding({ compact = false }) {
    return (
        <div className={compact ? 'text-center mb-8' : ''}>
            <div className={`flex items-center gap-4 ${compact ? 'justify-center' : ''}`}>
                <LoginBrandLogo large={!compact} />
                <div className={compact ? '' : 'pt-1'}>
                    <h1 className={`font-black tracking-wide leading-none text-white ${compact ? 'text-2xl' : 'text-4xl xl:text-5xl'}`}>
                        GR-<span className="text-brand-orange">HASSOUNI</span>
                    </h1>
                    <p className="text-[10px] sm:text-xs text-emerald-100/80 uppercase tracking-[0.2em] mt-1.5 font-medium">
                        Société de bâtiment
                    </p>
                </div>
            </div>

            <p className={`text-white/80 leading-relaxed ${compact ? 'text-xs mt-4 max-w-xs mx-auto' : 'text-sm xl:text-base mt-8 max-w-md'}`}>
                {PRESENTATION}
            </p>
        </div>
    );
}
