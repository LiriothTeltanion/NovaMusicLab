import './LiriothSignal.css';

type Props = { light: boolean; animated: boolean };

export function LiriothSignature({ light, animated }: Props) {
  const path = import.meta.env.BASE_URL + 'visuals/lirioth/kc-lt-signature-v3b-on-' + (light ? 'light' : 'dark');
  return (
    <picture className="lt-signature" dir="ltr" aria-hidden="true">
      {animated && <source media="(prefers-reduced-motion: no-preference)" srcSet={path + '-animated.svg'} />}
      <img alt="" width="720" height="260" src={path + '.svg'} />
    </picture>
  );
}

export function SignalRail() {
  return (
    <svg className="lt-signal" aria-hidden="true" viewBox="0 0 240 32" fill="none" stroke="currentColor" strokeWidth="1.25">
      <path opacity=".65" d="M1 8h38l8 8h39l10-10h28l10 10h29m-155 9h63l5-5h12l9-9h22l10 10h33"/>
      <path className="lt-feed" d="M1 8h38l8 8h39l10-10h28l10 10h29"/>
      <g fill="currentColor">{[3,37,65,86,135,160].map(x=><circle key={x} cx={x} cy={x<38?8:16} r="1.6"/>)}</g>
      <rect x="160" y="10" width="14" height="14" rx="2" fill="var(--lt-chip)" />
      <path d="M164 6v4m6-4v4m-6 14v4m6-4v4m-6-11h6m-3-3v6M174 16h8l3-6 4 14 4-22 4 28 4-24 4 16 4-9 3 3h24" strokeLinejoin="round"/>
      <circle cx="236" cy="16" r="2.4"/>
    </svg>
  );
}
