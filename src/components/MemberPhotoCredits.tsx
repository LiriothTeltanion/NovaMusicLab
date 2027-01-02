import { useEffect, useState } from 'react';

import { useApp } from '../context/AppContext';
import { pickLanguage } from '../utils/i18n';
import { memberPhotoUrl } from '../utils/memberPhoto';
import {
  commonsFileName,
  commonsFilePage,
  loadMemberPhotoCredits,
  type MemberPhotoCredit,
} from '../utils/memberPhotoCredits';
import './memberPhotoCredits.css';

type Credits = Record<string, MemberPhotoCredit>;

function useCopy() {
  const { lang } = useApp();
  return pickLanguage(lang, {
    en: {
      title: (count: number) => `Photo credits (${count})`,
      photo: 'Photo:',
      page: 'Author and licence on Wikimedia Commons',
      publicDomain: 'Public domain',
      newTab: '(opens in a new tab)',
    },
    es: {
      title: (count: number) => `Créditos de las fotos (${count})`,
      photo: 'Foto:',
      page: 'Autor y licencia en Wikimedia Commons',
      publicDomain: 'Dominio público',
      newTab: '(se abre en una pestaña nueva)',
    },
    he: {
      title: (count: number) => `קרדיטים לתמונות (${count})`,
      photo: 'צילום:',
      page: 'היוצר והרישיון בוויקישיתוף',
      publicDomain: 'נחלת הכלל',
      newTab: '(נפתח בכרטיסייה חדשה)',
    },
  });
}

/** Loads the credits once they are wanted. Null while they load or if they fail. */
function useCredits(wanted: boolean): Credits | null {
  const [credits, setCredits] = useState<Credits | null>(null);

  useEffect(() => {
    if (!wanted) return;
    let mounted = true;
    loadMemberPhotoCredits()
      .then(loaded => { if (mounted) setCredits(loaded); })
      .catch(() => { /* each line already links to the page that names the author */ });
    return () => { mounted = false; };
  }, [wanted]);

  return credits;
}

interface CreditLineProps {
  url: string;
  credits: Credits | null;
}

/** "Photo: author · licence". Until that is known, a link to the page that says it. */
function CreditLine({ url, credits }: CreditLineProps) {
  const copy = useCopy();
  const credit = credits?.[commonsFileName(url) ?? ''];
  const page = credit?.source ?? commonsFilePage(url);
  if (!page) return null;

  const link = (href: string, text: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      <bdi>{text}</bdi> <span className="sr-only">{copy.newTab}</span>
    </a>
  );
  if (!credit) return <span className="member-photo-credit">{link(page, copy.page)}</span>;

  const license = credit.license === 'Public domain' ? copy.publicDomain : credit.license;
  return (
    <span className="member-photo-credit">
      {copy.photo} {link(page, credit.author)}
      {' · '}
      {credit.licenseUrl ? link(credit.licenseUrl, license) : <bdi>{license}</bdi>}
    </span>
  );
}

/** The credit of one member photo, for the card that shows it large. */
export function MemberPhotoCreditLine({ name }: { name: string }) {
  const credits = useCredits(true);
  const url = memberPhotoUrl(name);
  return url ? <CreditLine url={url} credits={credits} /> : null;
}

/**
 * Who took each photo of a line-up. It sits under the photos instead of over
 * them, and opens with a tap, because most of these licences ask for a credit
 * and a hover would leave phones without it.
 */
export default function MemberPhotoCredits({ names }: { names: readonly string[] }) {
  const copy = useCopy();
  const [open, setOpen] = useState(false);
  const credits = useCredits(open);
  const photos = names.flatMap(name => {
    const url = memberPhotoUrl(name);
    return url ? [{ name, url }] : [];
  });
  if (!photos.length) return null;

  return (
    <details className="member-photo-credits" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>{copy.title(photos.length)}</summary>
      {open && (
        <ul>
          {photos.map(photo => (
            <li key={photo.name}>
              <bdi>{photo.name}</bdi>
              <CreditLine url={photo.url} credits={credits} />
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
