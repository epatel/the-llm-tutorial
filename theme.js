/*
 * theme.js — the single source of truth for tutorial colors.
 *
 * Loaded as a synchronous <script src> in each page's <head> (after the inline
 * <style>), so it sets all CSS custom properties on :root BEFORE first paint —
 * no flash of unstyled / wrong-theme content.
 *
 * Each tutorial page declares its palette key with <html data-theme-name="wcag">.
 * The landing page declares <html data-theme-default="system"> and no theme-name,
 * so it only receives the per-tutorial accent globals (--accent-<key>) and keeps
 * its own distinct base palette inline.
 *
 * To add or recolor a tutorial: edit ONE entry in `accents` below. That single
 * value drives both the tutorial page and its landing-page card.
 */
window.Tutorials = (function () {
  const root = document.documentElement;

  const themes = {
    // Shared base UI palette — used by the six tutorial pages (not the landing).
    base: {
      dark: {
        '--bg': '#0f1115',
        '--bg-elev': '#161922',
        '--bg-elev-2': '#1d2130',
        '--border': '#2a2f3e',
        '--text': '#e6e9ef',
        '--text-dim': '#9aa0b0',
        '--text-muted': '#6b7080',
        '--code-bg': '#1a1d27',
        '--shadow': '0 10px 40px rgba(0, 0, 0, 0.4)',
      },
      light: {
        '--bg': '#fafbfc',
        '--bg-elev': '#ffffff',
        '--bg-elev-2': '#f4f5f8',
        '--border': '#e2e5ec',
        '--text': '#1a1d24',
        '--text-dim': '#4a5160',
        '--text-muted': '#8a92a3',
        '--code-bg': '#1e2230',
        '--shadow': '0 10px 30px rgba(0, 0, 0, 0.08)',
      },
    },

    // Per-tutorial accent. base = dark-mode accent, deep = light-mode accent,
    // bright = the lighter stop used in logo/progress gradients.
    accents: {
      docker:      { base: '#2496ed', deep: '#1565a8', bright: '#7cc4f7' }, // blue
      runtime:     { base: '#a855f7', deep: '#7e22ce', bright: '#d8b4fe' }, // violet
      swiftui:     { base: '#fa7343', deep: '#c2410c', bright: '#ffa07a' }, // orange
      concurrency: { base: '#84cc16', deep: '#3f6212', bright: '#bef264' }, // lime
      rest:        { base: '#10b981', deep: '#047857', bright: '#6ee7b7' }, // emerald
      wcag:        { base: '#f472b6', deep: '#be185d', bright: '#fbcfe8' }, // pink
      lore:        { base: '#f59e0b', deep: '#b45309', bright: '#fcd34d' }, // amber
      zig:         { base: '#f43f5e', deep: '#be123c', bright: '#fda4af' }, // rose-red
      protocols:   { base: '#06b6d4', deep: '#0e7490', bright: '#67e8f9' }, // cyan
      langchain:   { base: '#6366f1', deep: '#4338ca', bright: '#a5b4fc' }, // indigo
      pytorch:     { base: '#d946ef', deep: '#a21caf', bright: '#f0abfc' }, // fuchsia
      mlx:         { base: '#22c55e', deep: '#15803d', bright: '#86efac' }, // green
      webmcp:      { base: '#eab308', deep: '#a16207', bright: '#fde047' }, // yellow
      a2a:         { base: '#2dd4bf', deep: '#0f766e', bright: '#99f6e4' }, // teal
      prompting:   { base: '#d4a27f', deep: '#8f5a34', bright: '#ead2bf' }, // sand
      forth:       { base: '#ef4444', deep: '#b91c1c', bright: '#fca5a5' }, // red
      finetune:    { base: '#38bdf8', deep: '#0369a1', bright: '#bae6fd' }, // sky
      llm:         { base: '#ff8a65', deep: '#b4532a', bright: '#ffccbc' }, // coral
      webpush:     { base: '#7c9cbf', deep: '#3b5a7a', bright: '#bcd0e6' }, // steel blue
    },
  };

  // Apply every CSS variable for the given mode ('dark' | 'light').
  function setMode(mode) {
    mode = mode || root.dataset.theme || 'dark';
    root.dataset.theme = mode;

    // 1) Per-tutorial accent globals (mode-aware) — consumed by the landing cards.
    for (const key in themes.accents) {
      const a = themes.accents[key];
      root.style.setProperty('--accent-' + key, mode === 'light' ? a.deep : a.base);
    }

    // 2) The active page's own theme: shared base palette + canonical accent set.
    const name = root.dataset.themeName;
    if (name && themes.accents[name]) {
      const b = themes.base[mode];
      for (const k in b) root.style.setProperty(k, b[k]);

      const a = themes.accents[name];
      root.style.setProperty('--accent', mode === 'light' ? a.deep : a.base);
      root.style.setProperty('--accent-deep', a.deep);
      root.style.setProperty('--accent-bright', a.bright);
      root.style.setProperty(
        '--accent-soft',
        'color-mix(in srgb, var(--accent) ' + (mode === 'light' ? '10%' : '15%') + ', transparent)'
      );
      // Text placed ON the accent (active nav badge, logo glyph). Dark mode
      // uses bright accents where white text fails WCAG AA (as low as 2.0:1),
      // so flip to near-black there; light mode uses the dark `deep` shades,
      // where white passes.
      root.style.setProperty('--on-accent', mode === 'light' ? '#ffffff' : '#0f1115');
    }
  }

  function initialMode() {
    try {
      const stored = localStorage.getItem('theme');
      if (stored) return stored;
    } catch (e) {}
    if (root.dataset.themeDefault === 'system') {
      return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    return 'dark';
  }

  // Runs synchronously at <head> parse time → variables are set before paint.
  setMode(initialMode());

  return { themes, setMode };
})();
