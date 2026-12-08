import { createContext, useContext, useEffect, useState } from 'react';

export const ThemeContext = createContext();

function applyThemeToDocument(dark) {
    const root = document.documentElement;
    const body = document.body;
    root.classList.toggle('dark', dark);
    // Fond html/body aligné : évite le flash blanc/noir au zoom ou plein écran.
    const bg = dark ? '#020617' : '#f8fafc';
    root.style.backgroundColor = bg;
    body.style.backgroundColor = bg;
    localStorage.setItem('batixpert_theme', dark ? 'dark' : 'light');
}

export function ThemeProvider({ children }) {
    const [dark, setDark] = useState(() => {
        const saved = localStorage.getItem('batixpert_theme');
        return saved ? saved === 'dark' : false;
    });

    useEffect(() => {
        applyThemeToDocument(dark);
    }, [dark]);

    return (
        <ThemeContext.Provider value={{ dark, toggle: () => setDark((d) => !d) }}>
            {children}
        </ThemeContext.Provider>
    );
}

export const useTheme = () => useContext(ThemeContext);
