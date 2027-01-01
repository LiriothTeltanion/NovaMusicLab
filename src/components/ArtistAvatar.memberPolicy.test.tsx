import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import ArtistAvatar from './ArtistAvatar';

it('uses initials for mismatched or missing band members and accepts a new portrait', () => {
  const card = (name: string, overrideSrc?: string) => (
    <AppProvider><ArtistAvatar bandMember name={name} overrideSrc={overrideSrc} tooltip={false} /></AppProvider>
  );
  const { container, rerender } = render(card('Jordan Fish'));
  expect(container.querySelector('img')).toBeNull();
  rerender(card('Daniel Tracy'));
  expect(container.querySelector('img')).toBeNull();
  rerender(card('Jordan Fish', 'https://example.org/new.jpg'));
  expect(container.querySelector('img')?.src).toBe('https://example.org/new.jpg');
});
