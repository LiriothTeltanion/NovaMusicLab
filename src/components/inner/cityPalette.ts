import type { ScenePalette } from '../../scene/glStage';
import { linearColor } from '../../scene/math';

/** The colours of the active theme, in linear light, for the live city. */
export function readCityPalette(): ScenePalette {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  const color = (name: string, fallback: readonly [number, number, number]) => linearColor(style.getPropertyValue(name), fallback);
  return {
    cyan: color('--c1', [0, 0.89, 0.99]),
    pink: color('--c2', [0.93, 0.02, 0.24]),
    violet: color('--c3', [0.4, 0.09, 0.93]),
    blue: color('--c4', [0.07, 0.59, 0.87]),
    background: color('--bg', [0, 0, 0.01]),
    light: root.getAttribute('data-mode') === 'light',
  };
}

/** Calls back whenever the visitor changes theme. Returns the function that stops watching. */
export function watchCityTheme(onChange: (palette: ScenePalette) => void): () => void {
  const observer = new MutationObserver(() => onChange(readCityPalette()));
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-mode', 'data-theme', 'class'] });
  return () => observer.disconnect();
}
