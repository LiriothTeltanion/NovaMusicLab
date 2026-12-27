import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

import { useApp } from '../context/AppContext';
import { pickLanguage } from '../utils/i18n';
import './BackToTop.css';

/**
 * Fixed "back to the top of the room" control.
 *
 * The rooms are long - the museum reaches roughly 13,000 px in the deeper ones -
 * so reaching the navigation again meant a long scroll back. This appears once
 * the visitor is far enough down that the header is out of reach, and is mounted
 * once in the shell so every room gets the same control in the same place.
 *
 * Positioned with logical properties, so it sits bottom-right in English and
 * Spanish and bottom-left in Hebrew without a second rule. Under 768 px it
 * clears the room dock.
 */

/**
 * Low on purpose: a 1,373 px room on an 844 px phone scrolls only 529 px in
 * total, so a threshold tied to the viewport height might never fire.
 */
const REVEAL_AFTER_PX = 280;

export default function BackToTop() {
  const { lang } = useApp();
  const [visible, setVisible] = useState(false);

  const copy = pickLanguage(lang, {
    en: { label: 'Back to the top of this room' },
    es: { label: 'Volver al principio de esta sala' },
    he: { label: 'חזרה לראש החדר' },
  });

  useEffect(() => {
    const update = () => setVisible(window.scrollY > REVEAL_AFTER_PX);
    update();
    window.addEventListener('scroll', update, { passive: true });
    // Rotating a phone can change the scroll position without a scroll event.
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const scrollToTop = () => {
    // Respect the OS setting directly rather than the app's motion mode: someone
    // who asked for reduced motion should not be flung up the page.
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      className={`nova-back-to-top ${visible ? 'is-visible' : ''}`}
      aria-label={copy.label}
      title={copy.label}
      // Hidden from the tab order while off-screen, so keyboard users do not
      // land on a control they cannot see.
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
