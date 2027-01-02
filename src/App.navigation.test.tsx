import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import App, { nextMotionMode, resetRoomViewport, writeClipboardText } from './App';
import { parseDeepLink } from './utils/deepLinks';

vi.mock('framer-motion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('framer-motion')>();
  return { ...actual, useReducedMotion: () => true };
});

describe('room navigation focus', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
    Reflect.deleteProperty(window.navigator, 'clipboard');
    document.body.replaceChildren();
  });

  it('cycles through the three museum motion atmospheres', () => {
    expect(nextMotionMode('expressive')).toBe('calm');
    expect(nextMotionMode('calm')).toBe('static');
    expect(nextMotionMode('static')).toBe('expressive');
  });

  it('resets the page and focuses the resolved room heading without scrolling it away', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const main = document.createElement('main');
    const heading = document.createElement('h1');
    heading.textContent = 'The Listening Oracle';
    main.append(heading);
    document.body.append(main);

    resetRoomViewport(main);

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' });
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(heading).toHaveFocus();
  });

  it('does not steal focus or scroll when lazy room content resolves behind a modal', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const main = document.createElement('main');
    main.append(document.createElement('h1'));
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const input = document.createElement('input');
    dialog.append(input);
    document.body.append(main, dialog);
    input.focus();

    resetRoomViewport(main);

    expect(scrollTo).not.toHaveBeenCalled();
    expect(input).toHaveFocus();
  });

  it('keeps a restored trigger and its scroll position when a room arrives after Escape', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const main = document.createElement('main');
    const heading = document.createElement('h1');
    const trigger = document.createElement('button');
    main.append(heading);
    document.body.append(trigger, main);
    const origin = document.activeElement;
    trigger.focus();

    resetRoomViewport(main, origin);

    expect(trigger).toHaveFocus();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(heading).not.toHaveAttribute('tabindex');
  });

  it('transfers focus from the initiating navigation control on an uninterrupted room change', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const main = document.createElement('main');
    const heading = document.createElement('h2');
    const link = document.createElement('button');
    main.append(heading);
    document.body.append(link, main);
    link.focus();

    resetRoomViewport(main, link);

    expect(heading).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledOnce();
  });

  it('falls back when an embedded browser rejects the modern clipboard API', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('permission denied'));
    const execCommand = vi.fn(() => true);
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: execCommand,
    });

    await writeClipboardText('https://nova.example/#/stats-pro');

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(document.querySelector('textarea')).not.toBeInTheDocument();
    Reflect.deleteProperty(document, 'execCommand');
  });

  it('keeps the responsive shell shrinkable and removes collapsed sidebar groups from keyboard navigation', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null);
    window.localStorage.setItem('nml_lang', 'en');
    window.localStorage.setItem('nml_tour_seen', 'true');
    render(<App />);

    await screen.findByTestId('museum-app-header', {}, { timeout: 8000 });
    expect(screen.getByTestId('header-cv-link')).toHaveAttribute('href', 'https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/en/');

    const languageSelect = screen.getByRole('combobox', { name: /select interface language/i });
    languageSelect.focus();
    expect(languageSelect).toHaveFocus();
    expect(languageSelect).toHaveClass('nova-language-select');
    expect(languageSelect).not.toHaveClass('outline-none');

    await user.click(screen.getByRole('button', { name: /open theme selector/i }));
    const themeMenu = screen.getByRole('menu');
    expect(themeMenu).toHaveClass('nova-anchor-end');
    expect(themeMenu).not.toHaveClass('right-0');

    await user.click(screen.getByRole('button', { name: /open quick controls/i }));
    const quickControls = screen.getByRole('dialog', { name: /quick controls/i });
    expect(quickControls).toHaveClass('nova-anchor-end');
    expect(quickControls).not.toHaveClass('right-0');

    await user.click(await screen.findByRole('button', { name: /explore Kevin’s museum/i }, { timeout: 8000 }));
    await waitFor(
      () => expect(document.getElementById('sidebar-group-trigger-home')).toBeInTheDocument(),
      { timeout: 5000 },
    );
    const groupTrigger = document.getElementById('sidebar-group-trigger-home') as HTMLButtonElement;
    const group = document.getElementById(groupTrigger.getAttribute('aria-controls')!);
    const shell = screen.getByTestId('museum-app-shell');
    const sidebar = screen.getByTestId('museum-sidebar');
    const main = screen.getByTestId('museum-room-main');

    const appHeader = screen.getByTestId('museum-app-header');
    const mapDock = screen.getByTestId('museum-map-dock');
    const expeditionConsole = await screen.findByTestId('expedition-console', {}, { timeout: 5000 });
    const roomNavigator = screen.getByTestId('room-progress');
    expect(appHeader).toHaveClass('nova-app-header');
    expect(appHeader).toContainElement(mapDock);
    expect(appHeader.nextElementSibling).toBe(expeditionConsole);
    expect(mapDock).toHaveAccessibleName('Museum map');
    expect(expeditionConsole).toContainElement(roomNavigator);
    expect(main).not.toContainElement(roomNavigator);
    expect(screen.getAllByTestId('room-progress')).toHaveLength(1);
    expect(shell).toHaveClass('w-full', 'min-w-0');
    expect(sidebar).toHaveClass('nova-app-sidebar');
    expect(main).toHaveClass('min-w-0', 'flex-1');
    expect(main).not.toHaveClass('w-full');
    expect(main).toHaveAttribute('data-room-width', 'analytics');

    expect(groupTrigger).toHaveAttribute('aria-expanded', 'true');
    expect(group).not.toHaveAttribute('inert');
    expect(group).toHaveAttribute('aria-hidden', 'false');

    fireEvent.click(groupTrigger);
    await waitFor(() => expect(groupTrigger).toHaveAttribute('aria-expanded', 'false'));
    expect(group).toHaveAttribute('inert');
    expect(group).toHaveAttribute('aria-hidden', 'true');
  }, 15_000);

  it('hydrates, navigates and copies canonical hash deep links', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null);
    window.localStorage.setItem('nml_lang', 'en');
    window.localStorage.setItem('nml_tour_seen', 'true');
    window.history.replaceState(null, '', '/#/dashboard');

    render(<App />);

    const dashboardButtons = await screen.findAllByRole(
      'button',
      { name: /dashboard - overview/i },
      { timeout: 8000 },
    );
    await waitFor(() => expect(
      dashboardButtons.some(button => button.getAttribute('aria-current') === 'page'),
    ).toBe(true));

    await user.click(screen.getByRole('button', { name: 'Stories' }));
    await waitFor(() => expect(window.location.hash).toBe('#/eras'));

    window.history.replaceState(
      null,
      '',
      '/#/top?view=tracks&artist=Sigur+R%C3%B3s&track=sigur+r%C3%B3s%7C%7C%7CStar%C3%A1lfur',
    );
    window.dispatchEvent(new HashChangeEvent('hashchange'));

    const topRooms = await screen.findAllByRole('button', { name: /top.*artists/i });
    await waitFor(() => expect(
      topRooms.some(button => button.getAttribute('aria-current') === 'page'),
    ).toBe(true));
    expect(screen.getByTestId('museum-room-main')).toHaveAttribute('data-room-width', 'explorer');
    expect(parseDeepLink(window.location.hash)).toMatchObject({
      tab: 'top',
      topSubTab: 'tracks',
      selectedArtistName: 'Sigur Rós',
      selectedTrackKey: 'sigur rós|||Starálfur',
      valid: true,
    });

    await user.click(screen.getByTestId('copy-deep-link-header'));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}${window.location.pathname}${window.location.hash}`,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Link copied to the clipboard');
  }, 20_000);

  it('changes experience depth without changing the room, route or hub', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null);
    window.localStorage.setItem('nml_lang', 'en');
    window.localStorage.setItem('nml_tour_seen', 'true');
    window.history.replaceState(null, '', '/#/artist');

    render(<App />);

    const switcher = await screen.findByTestId('experience-switcher', {}, { timeout: 8000 });
    const deepDive = screen.getByRole('button', { name: /^Deep Dive/ });
    expect(switcher).toContainElement(deepDive);

    await user.click(deepDive);

    await waitFor(() => expect(window.location.hash).toBe('#/artist-identity'));
    expect(deepDive).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('nml_experience_depth')).toBe('deep-dive');
    expect(screen.getAllByRole('button', { name: /living artist atlas - artists/i }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /ai assistant - create/i })).not.toBeInTheDocument();
  }, 15_000);
});
