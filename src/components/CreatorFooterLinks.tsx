import './CreatorFooterLinks.css';

const CREDIT_COPY = {
  en: { label: 'Creator links', credit: 'Built by Kevin Cusnir', portfolio: 'Portfolio' },
  es: { label: 'Enlaces del autor', credit: 'Hecho por Kevin Cusnir', portfolio: 'Portafolio' },
  he: { label: 'קישורים של היוצר', credit: 'פותח על ידי קווין קוסניר', portfolio: 'תיק עבודות' },
} as const;

export default function CreatorFooterLinks({ lang }: { lang: keyof typeof CREDIT_COPY }) {
  const copy = CREDIT_COPY[lang];
  return (
    <nav className="nova-creator-credit" lang={lang} dir={lang === 'he' ? 'rtl' : 'ltr'} aria-label={copy.label}>
      <span>{copy.credit}</span>
      <a href="https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/">{copy.portfolio}</a>
      <a href="https://github.com/LiriothTeltanion">GitHub</a>
      <a href="https://www.linkedin.com/in/kevin-cusnir-883173b4/">LinkedIn</a>
    </nav>
  );
}
