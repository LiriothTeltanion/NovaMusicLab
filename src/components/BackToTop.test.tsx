import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import BackToTop from './BackToTop';
import { AppProvider } from '../context/AppContext';

const LABEL = 'Back to the top of this room';

function scrollPageTo(y: number) {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
  fireEvent.scroll(window);
}

describe('BackToTop', () => {
  beforeEach(() => {
    window.localStorage.clear();
    scrollPageTo(0);
    render(<AppProvider><BackToTop /></AppProvider>);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    scrollPageTo(0);
  });

  it('stays out of the tab order until the visitor scrolls down', () => {
    const control = screen.getByTitle(LABEL);
    expect(control).toHaveAttribute('tabindex', '-1');
    expect(control).toHaveAttribute('aria-hidden', 'true');

    scrollPageTo(400);
    expect(control).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', { name: LABEL })).toBe(control);
  });

  it('returns to the top of the page', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    scrollPageTo(400);
    fireEvent.click(screen.getByRole('button', { name: LABEL }));
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
  });
});
