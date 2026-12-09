/** The storefront's two looks. The admin panel and vendor portal always use the classic palette. */
export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "curio.theme";

/**
 * Runs before the first paint: the saved choice, otherwise the device setting.
 * Inline and tiny so there is never a flash of the wrong theme.
 */
export const THEME_INIT_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${THEME_STORAGE_KEY}")}catch(e){}if(t!=="light"&&t!=="dark"){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)})();`;
