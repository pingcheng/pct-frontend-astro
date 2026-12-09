export type Theme = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "theme";

export function isTheme(value: unknown): value is Theme {
    return value === "light" || value === "dark" || value === "system";
}

/** The stored choice, or "system" when nothing (or nothing valid) is stored or storage is blocked. */
export function readTheme(): Theme {
    try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        return stored === "light" || stored === "dark" ? stored : "system";
    } catch {
        return "system";
    }
}

export function writeTheme(theme: Theme): void {
    try {
        if (theme === "system") localStorage.removeItem(THEME_STORAGE_KEY);
        else localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
    }
}

/**
 * The theme the page is showing. The data-theme attribute is the source of
 * truth while the page is open; storage only carries the choice to later visits.
 */
export function currentTheme(root: HTMLElement): Theme {
    const theme = root.dataset.theme;
    return theme === "light" || theme === "dark" ? theme : "system";
}

/** "system" removes the override so CSS falls back to prefers-color-scheme. */
export function applyTheme(root: HTMLElement, theme: Theme): void {
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
}

export function buildPrePaintThemeScript(): string {
    return `
(function () {
  function apply(root, theme) {
    if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
    else delete root.dataset.theme;
  }
  var stored = null;
  try { stored = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}); } catch (e) {}
  apply(document.documentElement, stored);
  if (window.__themeSwapWired) return;
  window.__themeSwapWired = true;
  document.addEventListener('astro:before-swap', function (event) {
    apply(event.newDocument.documentElement, document.documentElement.dataset.theme);
  });
})();
`;
}
