import type { CSSProperties } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import type { Lang } from '../utils/i18n';

type CreatorCvLinkVariant = 'hero' | 'header' | 'menu';

interface CreatorCvLinkProps {
  lang: Lang;
  variant: CreatorCvLinkVariant;
  accent?: string;
  className?: string;
  style?: CSSProperties;
  /**
   * Optional public HTTPS destination. An omitted value uses the reviewed,
   * localized online portfolio; null or an invalid explicit URL hides the CTA.
   */
  href?: string | null;
}

const COPY = {
  en: {
    aria: 'View my CV — Kevin Cusnir (opens in a new tab)',
    headerAria: 'Kevin Cusnir CV (opens in a new tab)',
    hero: 'View my CV',
    menu: 'View my CV',
  },
  es: {
    aria: 'Ver mi CV — Kevin Cusnir (se abre en una pestaña nueva)',
    headerAria: 'Kevin Cusnir CV (se abre en una pestaña nueva)',
    hero: 'Ver mi CV',
    menu: 'Ver mi CV',
  },
  he: {
    aria: 'לצפייה בקורות החיים — Kevin Cusnir (פתיחה בכרטיסייה חדשה)',
    headerAria: 'Kevin Cusnir CV (פתיחה בכרטיסייה חדשה)',
    hero: 'לצפייה בקורות החיים',
    menu: 'לצפייה בקורות החיים',
  },
} as const satisfies Record<Lang, { aria: string; headerAria: string; hero: string; menu: string }>;

const VARIANT_CLASSES: Record<CreatorCvLinkVariant, string> = {
  hero: 'nova-hero__cv-link',
  header: 'hidden min-h-11 items-center gap-2 rounded-full border px-3 font-mono text-xs font-bold transition-all md:flex',
  menu: 'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start font-mono text-xs font-bold transition-colors hover:bg-white/5',
};

function normalizePublicUrl(value: string | null | undefined): string | null {
  if (!value) return null;

  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

const CONFIGURED_CV_URLS: Partial<Record<Lang, string>> = {
  en: import.meta.env.VITE_CREATOR_CV_EN_URL,
  es: import.meta.env.VITE_CREATOR_CV_ES_URL,
  he: import.meta.env.VITE_CREATOR_CV_HE_URL,
};

// The public author site has stable localized routes. Build-time URLs still
// take precedence, including reviewed standalone CV documents.
const PUBLIC_PORTFOLIO_URLS: Record<Lang, string> = {
  en: 'https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/en/',
  es: 'https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/',
  he: 'https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/he/',
};

export function creatorCvUrlFor(lang: Lang): string | null {
  const localizedUrl = normalizePublicUrl(CONFIGURED_CV_URLS[lang]);
  if (localizedUrl) return localizedUrl;

  // Preserve the existing intentional English-CV fallback for Hebrew builds.
  // With no override, each locale reaches its matching public portfolio page.
  return (lang === 'he' ? normalizePublicUrl(CONFIGURED_CV_URLS.en) : null)
    ?? PUBLIC_PORTFOLIO_URLS[lang];
}

export default function CreatorCvLink({
  lang,
  variant,
  accent = '#00f2fe',
  className = '',
  style,
  href,
}: CreatorCvLinkProps) {
  const publicUrl = normalizePublicUrl(href) ?? (href === undefined ? creatorCvUrlFor(lang) : null);
  if (!publicUrl) return null;

  const copy = COPY[lang];
  const themedStyle = variant === 'hero'
    ? style
    : {
        borderColor: variant === 'header' ? `${accent}38` : undefined,
        backgroundColor: variant === 'header' ? `${accent}0c` : undefined,
        color: accent,
        ...style,
      };

  return (
    <a
      href={publicUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={variant === 'header' ? copy.headerAria : copy.aria}
      data-testid={`${variant}-cv-link`}
      className={`${VARIANT_CLASSES[variant]} ${className}`.trim()}
      style={themedStyle}
    >
      <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
      {variant === 'header' ? (
        <>
          <span className="hidden xl:inline">Kevin Cusnir</span>{' '}
          <strong>CV</strong>
        </>
      ) : (
        <span>{variant === 'hero' ? copy.hero : copy.menu}</span>
      )}
      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </a>
  );
}
