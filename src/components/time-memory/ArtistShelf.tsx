import { useApp } from '../../context/AppContext';
import { pickLanguage } from '../../utils/i18n';
import RecordCover from './RecordCover';
import { nameKey, type ArtistFacts } from './roomFacts';
import { formatCount, isolate } from './roomText';
import './time-memory.css';

/** Albums of an artist side by side, with their year and what the archive played of them. */
export default function ArtistShelf({ facts }: { facts: ArtistFacts }) {
  const { lang } = useApp();
  const shelf = facts.card?.records ?? [];
  if (shelf.length < 2) return null;

  const t = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const playsOf = (title: string) => facts.records.find(
    record => nameKey(record.title) === nameKey(title),
  )?.plays;

  return (
    <section className="tm-shelf">
      <h3 className="studio-name">
        {t(
          `Albums by ${isolate(facts.name)}`,
          `Álbumes de ${isolate(facts.name)}`,
          `אלבומים של ${isolate(facts.name)}`,
        )}
      </h3>
      <ol>
        {shelf.map(([title, year]) => {
          const plays = playsOf(title);
          return (
            <li key={title}>
              <RecordCover artist={facts.name} title={title} kind="album" size={280} decorative />
              <p className="tm-shelf__title"><bdi>{title}</bdi></p>
              <p>{year}</p>
              {plays !== undefined ? (
                <p>{t(
                  `${formatCount(plays, lang)} plays here`,
                  `${formatCount(plays, lang)} reproducciones aquí`,
                  `${formatCount(plays, lang)} השמעות כאן`,
                )}</p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
