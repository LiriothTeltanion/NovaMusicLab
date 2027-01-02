import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import ArtistAvatar from './ArtistAvatar';

it('quarantines the rejected file, not the name, and shows the credited replacement', () => {
  const card = (name: string, overrideSrc?: string) => (
    <AppProvider><ArtistAvatar bandMember name={name} overrideSrc={overrideSrc} tooltip={false} /></AppProvider>
  );
  // The bundled Jordan Fish portrait is the identity-checked, credited
  // replacement, so it renders; the rejected Jordan Fisher file stays out.
  const { container, rerender } = render(card('Jordan Fish'));
  expect(container.querySelector('img')?.src).toContain('Jordan%20Fish');
  expect(container.querySelector('img')?.src).not.toContain('Jordan%20Fisher');
  rerender(card(
    'Jordan Fish',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Jordan%20Fisher%202016.jpg?width=500',
  ));
  expect(container.querySelector('img')).toBeNull();
  rerender(card('Jordan Fish', 'https://example.org/new.jpg'));
  expect(container.querySelector('img')?.src).toBe('https://example.org/new.jpg');
});
