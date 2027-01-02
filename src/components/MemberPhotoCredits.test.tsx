import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AppProvider } from '../context/AppContext';
import * as credits from '../utils/memberPhotoCredits';
import MemberPhotoCredits from './MemberPhotoCredits';

const SILVERSTEIN = ['Billy Hamilton', 'Shane Told', 'Zzz Unphotographed Person'];

function renderCredits(names = SILVERSTEIN) {
  return render(
    <AppProvider>
      <MemberPhotoCredits names={names} />
    </AppProvider>,
  );
}

describe('MemberPhotoCredits', () => {
  beforeEach(() => localStorage.setItem('nml_lang', 'en'));
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('names the author and licence of each photo and links to both pages', async () => {
    renderCredits();
    await userEvent.setup().click(screen.getByText('Photo credits (2)'));

    const row = (await screen.findByText('Billy Hamilton')).closest('li')!;
    const author = await within(row).findByRole('link', { name: /^Biha/ });
    expect(author).toHaveAttribute('href', expect.stringMatching(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:Silverstein_-_Bill_Hamilton/));
    expect(within(row).getByRole('link', { name: /^CC BY-SA 4\.0/ }))
      .toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/4.0/');
  });

  it('lists only members whose photo is shown, and disappears when there is none', () => {
    const { container, rerender } = renderCredits();
    expect(screen.queryByText('Zzz Unphotographed Person')).not.toBeInTheDocument();

    rerender(
      <AppProvider>
        <MemberPhotoCredits names={['Zzz Unphotographed Person']} />
      </AppProvider>,
    );
    expect(container.querySelector('details')).toBeNull();
  });

  it('downloads the credits only when a visitor asks for them', async () => {
    const load = vi.spyOn(credits, 'loadMemberPhotoCredits');
    renderCredits();
    expect(load).not.toHaveBeenCalled();

    await userEvent.setup().click(screen.getByText('Photo credits (2)'));
    expect(load).toHaveBeenCalled();
  });

  it('still leads to the source page when the credits cannot be loaded', async () => {
    vi.spyOn(credits, 'loadMemberPhotoCredits').mockRejectedValue(new Error('offline'));
    renderCredits(['Billy Hamilton']);
    await userEvent.setup().click(screen.getByText('Photo credits (1)'));

    expect(await screen.findByRole('link', { name: /^Author and licence on Wikimedia Commons/ }))
      .toHaveAttribute('href', expect.stringContaining('/wiki/File:Silverstein_-_Bill_Hamilton'));
  });

  it.each([
    ['es', 'Créditos de las fotos (2)'],
    ['he', 'קרדיטים לתמונות (2)'],
  ])('speaks %s', async (lang, title) => {
    localStorage.setItem('nml_lang', lang);
    renderCredits();
    expect(await screen.findByText(title)).toBeInTheDocument();
  });
});
