import { useState } from 'react';
import { AlertCircle, ChevronDown, Share2 } from 'lucide-react';
import shareTotals from '../../data/share_metrics.json';
import { directionFor } from '../../utils/i18n';
import { localizeCountryName, localizeGenreName } from '../../utils/localizedDatasetText';
import ArtistAvatar from '../ArtistAvatar';
import { useArtistFacts } from '../evidence/artistFacts';
import type { ShareCard } from '../evidence/shareCard';
import { artistLine, shareWords, sleeveNote, type ShareStatus } from '../evidence/shareCopy';
import { CopyMark, MessageMark } from '../evidence/marks';
import { buildWhatsAppUrl, copyText, normalizeShareUrl } from '../evidence/shareLinks';
import ShareReply, { ShareState } from '../evidence/shareReply';
import ShareSleeve from '../evidence/shareSleeve';
import { useShareCard } from '../evidence/shareSource';
import { formatCount } from '../evidence/stories';
import { StudioRoom } from '../studio';

export { buildWhatsAppUrl, normalizeShareUrl };

export type ShareFeedbackLanguage = 'en' | 'es' | 'he';

export interface ShareFeedbackHubProps {
  lang: ShareFeedbackLanguage;
  /** Address of the public museum, whatever archive the visitor has open. */
  shareUrl: string;
  title?: string;
  inviterName?: string;
}

/** The last thing a button did, and which half of the room it stands in. */
interface Outcome {
  spot: 'invitation' | 'reply';
  status: ShareStatus;
}

/** What is on the sleeve, in words: the record on the label, its artist and every cover. */
function SleeveNotes({ card, lang }: { card: ShareCard; lang: ShareFeedbackLanguage }) {
  const words = shareWords(lang);
  const { story, records } = card;
  const [lead] = records;
  const active = useArtistFacts(lead.artist);
  const about = artistLine({
    name: lead.artist,
    genre: story ? localizeGenreName(story.genre, lang) : '',
    country: story ? localizeCountryName(story.country, lang) : '',
    active,
    yearsLed: story?.yearsLed ?? [],
  }, lang);

  return (
    <div className="share-notes">
      <div className="share-lead">
        <ArtistAvatar name={lead.artist} size={64} tooltip={false} decorative />
        <div>
          <h3 className="studio-name">{lead.title}</h3>
          <p>{about}</p>
        </div>
      </div>
      <p className="ev-note">{sleeveNote(card, lang)}</p>
      <details className="share-records">
        <summary>
          <span>{words.records(formatCount(records.length, lang))}</span>
          <ChevronDown aria-hidden="true" />
        </summary>
        <ol>
          {records.map(record => (
            <li key={`${record.artist}|${record.title}`}>
              <bdi className="share-records__title">{record.title}</bdi>
              <span><bdi>{record.artist}</bdi>, {words.plays(formatCount(record.plays, lang))}</span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}

/**
 * The room that sends somebody else to the museum. It opens with the invitation
 * as a record, next to the message itself and the ways to send it, and closes
 * with the note a friend can send back. It always speaks of the public museum,
 * because that is the only thing the link can open.
 *
 * The App draws no header above this room, so the opening sentence is the
 * heading of the page.
 */
export default function ShareFeedbackHub({
  lang,
  shareUrl,
  title = 'Nova Music Lab',
  inviterName,
}: ShareFeedbackHubProps) {
  const words = shareWords(lang);
  const { card, failed } = useShareCard();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const validShareUrl = normalizeShareUrl(shareUrl);
  const inviteText = words.inviteText(title, inviterName);
  const canShare = typeof navigator.share === 'function';
  const statusAt = (spot: Outcome['spot']) => (outcome?.spot === spot ? outcome.status : null);

  const share = async (url: string) => {
    setOutcome(null);
    try {
      await navigator.share({ title, text: inviteText, url });
      setOutcome({ spot: 'invitation', status: 'shared' });
    } catch (error) {
      const cancelled = error instanceof DOMException && error.name === 'AbortError';
      setOutcome({ spot: 'invitation', status: cancelled ? 'cancelled' : 'error' });
    }
  };

  const copy = async (value: string, next: Outcome) => {
    setOutcome(null);
    try {
      await copyText(value);
      setOutcome(next);
    } catch {
      setOutcome({ spot: next.spot, status: 'error' });
    }
  };

  return (
    <StudioRoom
      role="region"
      dir={directionFor(lang)}
      aria-labelledby="share-feedback-title"
      className="ev-room share-room"
    >
      <div className="share-open">
        <h1 className="studio-headline">{words.headline(formatCount(shareTotals.tracks, lang))}</h1>

        <figure className="share-figure">
          <ShareSleeve title={title} sentence={inviteText} card={card} totals={shareTotals} lang={lang} />
          {validShareUrl ? (
            <figcaption className="ev-note"><strong>{words.localOnly}.</strong> {words.opens}</figcaption>
          ) : null}
        </figure>

        <div className="share-send">
          <h2 id="share-feedback-title" className="share-sub">{words.title}</h2>
          {validShareUrl ? (
            <>
              <figure className="share-message">
                <blockquote className="share-bubble">
                  <p>{inviteText}</p>
                  <p className="share-bubble__link"><bdi dir="ltr">{validShareUrl}</bdi></p>
                </blockquote>
                <figcaption className="ev-note">{words.messageHint}</figcaption>
              </figure>
              <div className="share-actions">
                {canShare ? (
                  <button
                    type="button"
                    className="ev-button ev-button--lead"
                    onClick={() => { void share(validShareUrl); }}
                  >
                    <Share2 aria-hidden="true" />
                    {words.nativeShare}
                  </button>
                ) : null}
                <a
                  href={buildWhatsAppUrl(`${inviteText}\n\n${validShareUrl}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={canShare ? 'ev-button' : 'ev-button ev-button--lead'}
                >
                  <MessageMark aria-hidden="true" />
                  {words.whatsapp}
                </a>
                <button
                  type="button"
                  className="ev-button"
                  onClick={() => { void copy(validShareUrl, { spot: 'invitation', status: 'copied-link' }); }}
                >
                  <CopyMark aria-hidden="true" />
                  {words.copyLink}
                </button>
              </div>
              <ShareState status={statusAt('invitation')} lang={lang} />
            </>
          ) : (
            <p role="alert" className="share-alert">
              <AlertCircle aria-hidden="true" />
              <span>{words.invalidUrl}</span>
            </p>
          )}
          <p className="studio-body">{words.intro}</p>
          {/* Always in the page and always one, so every result is read out once. */}
          <p role="status" aria-live="polite" className="sr-only">
            {outcome ? words.statuses[outcome.status] : null}
          </p>
        </div>

        {card ? <SleeveNotes card={card} lang={lang} /> : null}
        {failed ? <p className="share-notes ev-note">{words.coversFailed}</p> : null}
      </div>

      <ShareReply
        lang={lang}
        title={title}
        shareUrl={validShareUrl}
        status={statusAt('reply')}
        onCopy={text => { void copy(text, { spot: 'reply', status: 'copied-feedback' }); }}
      />
    </StudioRoom>
  );
}
