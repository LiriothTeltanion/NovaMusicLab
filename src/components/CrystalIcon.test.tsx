import { render, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach } from 'vitest';
import { crystalIcon } from './CrystalIcon';
import { MUSEUM_VISUAL_IDENTITY } from './museumVisualIdentity';
const original = () => <svg data-testid="original" />;
afterEach(cleanup);
describe('Museum navigation crystal set', () => {
  it('maps each room to a distinct local crystal with a recoverable asset', () => {
    const urls = new Set<string>();
    for (const id of Object.keys(MUSEUM_VISUAL_IDENTITY).filter(x => x !== 'hero')) {
      const Icon = crystalIcon(id, original);
      const view = render(<Icon />);
      const studio = view.container.querySelector('source[type="image/svg+xml"]')!;
      expect(studio.getAttribute('srcset')).toContain('/studio/' + id + '.svg');
      const first = view.container.querySelector('img')!;
      Object.defineProperty(first, 'currentSrc', { value: studio.getAttribute('srcset') });
      fireEvent.error(first);
      expect(view.container.querySelector('source[type="image/svg+xml"]')).toBeNull();
      expect(view.container.querySelector('source[type="image/avif"]')).toBeTruthy();
      const img = view.container.querySelector('img')!;
      expect(img.alt).toBe('');
      expect(img.src).toContain('/emblems/' + id + '.webp');
      urls.add(img.src);
      Object.defineProperty(img,'currentSrc',{ value: img.src.replace('.webp','.avif') });
      fireEvent.error(img);
      expect(view.container.querySelector('source')).toBeNull();
      fireEvent.error(view.container.querySelector('img')!);
      expect(view.getByTestId('original')).toBeTruthy();
      view.unmount();
    }
    expect(urls.size).toBe(25);
  });
  it('keeps original symbols for routes without a crystal', () => {
    expect(crystalIcon('hero', original)).toBe(original);
    expect(crystalIcon('__proto__', original)).toBe(original);
  });
});
