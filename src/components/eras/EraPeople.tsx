import { localMediaOnly, mediaImage } from '../mediaPolicy';
import { useState, type CSSProperties } from 'react';
import type { CastMember } from './cast';
import type { ErasCopy, Speller } from './copy';
import { portraitOf, portraitPage, portraitSources, type Portrait } from './portraits';

interface EraPeopleProps {
  people: readonly CastMember[];
  year: number;
  /** How many earlier years each person already appeared in, so a returning artist brings another photo. */
  turnOf: (name: string) => number;
  copy: ErasCopy;
  spell: Speller;
}

/** Narrower than this a photo is shown at its own size instead of across the page. */
const WIDE_PHOTO = 900;

function PersonPhoto({ portrait, name, lead, copy, onBroken }: { portrait: Portrait; name: string; lead: boolean; copy: ErasCopy; onBroken: () => void }) {
  const style = { '--focus': portrait.focus ? `${portrait.focus[0]}% ${portrait.focus[1]}%` : undefined } as CSSProperties;
  return (
    <figure className="era-person__photo" style={style}>
      <img
        {...portraitSources(portrait)}
        sizes={lead ? '(min-width: 60rem) 64vw, 100vw' : '(min-width: 60rem) 30vw, 92vw'}
        width={portrait.width}
        height={portrait.height}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={onBroken}
      />
      <figcaption>
        <a href={portraitPage(portrait)} target="_blank" rel="noopener noreferrer">
          {copy.photo}: <bdi>{portrait.credit}</bdi>, <bdi>{portrait.license}</bdi>
        </a>
      </figcaption>
    </figure>
  );
}

function Person({ person, lead, year, turn, copy, spell }: { person: CastMember; lead: boolean; year: number; turn: number; copy: ErasCopy; spell: Speller }) {
  const [broken, setBroken] = useState<string | null>(null);
  const found = portraitOf(person.name, turn);
  const portrait = found && found.path !== broken && (!localMediaOnly() || mediaImage(portraitSources(found).src)) ? found : null;
  const shape = !portrait ? 'none' : portrait.width < WIDE_PHOTO ? 'print' : portrait.height > portrait.width ? 'tall' : 'wide';
  return (
    <article className={`era-person ${lead ? 'era-person--lead' : ''}`} data-photo={shape}>
      {portrait
        ? <PersonPhoto portrait={portrait} name={person.name} lead={lead} copy={copy} onBroken={() => setBroken(portrait.path)} />
        : <p className="era-person__unseen">{copy.noPhoto}</p>}
      <div className="era-person__words">
        <h4 dir="auto">{person.name}</h4>
        {person.proofs.map(proof => <p key={proof.kind}>{copy.proof(proof, year, spell)}</p>)}
        {person.archivePlays !== null && <p className="era-person__total">{copy.archivePlays(spell.number(person.archivePlays))}</p>}
      </div>
    </article>
  );
}

/** The people of a year: whoever led it across the page, the others beside each other underneath. */
export default function EraPeople({ people, year, turnOf, copy, spell }: EraPeopleProps) {
  const [lead, ...others] = people;
  if (!lead) return null;
  return (
    <div className="era-people">
      <Person key={`${year} ${lead.name}`} person={lead} lead year={year} turn={turnOf(lead.name)} copy={copy} spell={spell} />
      {others.length > 0 && (
        <div className="era-people__others" data-count={others.length}>
          {others.map(person => <Person key={`${year} ${person.name}`} person={person} lead={false} year={year} turn={turnOf(person.name)} copy={copy} spell={spell} />)}
        </div>
      )}
      <p className="era-note">{copy.castNote}</p>
    </div>
  );
}
