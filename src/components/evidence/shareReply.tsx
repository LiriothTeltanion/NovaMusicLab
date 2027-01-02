import { useId, useState } from 'react';
import { AlertCircle, CheckCircle2, Send, ShieldCheck } from 'lucide-react';
import type { Lang } from '../../utils/i18n';
import { CopyMark } from './marks';
import { noteText, shareWords, type SharePerspective, type ShareStatus } from './shareCopy';
import { buildWhatsAppUrl } from './shareLinks';
import './evidence.css';
import './share.css';

const NOTE_LIMIT = 2_000;
const PERSPECTIVES: readonly SharePerspective[] = ['listener', 'musician', 'creator'];

/**
 * What just happened, printed beside the button that did it. The room has one
 * live region that reads the same words out, so this copy is only for the eye.
 */
export function ShareState({ status, lang }: { status: ShareStatus | null; lang: Lang }) {
  const done = status !== 'error' && status !== 'cancelled';
  const Icon = done ? CheckCircle2 : AlertCircle;
  return (
    <p className="share-state" data-done={done} aria-hidden="true">
      {status ? <><Icon /><span>{shareWords(lang).statuses[status]}</span></> : null}
    </p>
  );
}

interface ShareReplyProps {
  lang: Lang;
  /** Name of the museum the note is about. */
  title: string;
  /** Null when there is no valid address, which leaves nothing to send. */
  shareUrl: string | null;
  status: ShareStatus | null;
  onCopy: (text: string) => void;
}

/**
 * The way back: whoever visits the museum writes a note here and takes it away
 * on the clipboard or through WhatsApp. The note stands beside the form the way
 * it will be read, before anything leaves the tab.
 */
export default function ShareReply({ lang, title, shareUrl, status, onCopy }: ShareReplyProps) {
  const words = shareWords(lang);
  const id = useId();
  const [perspective, setPerspective] = useState<SharePerspective>('listener');
  const [feedback, setFeedback] = useState('');
  const note = shareUrl ? words.note(title, words.perspectives[perspective], feedback, shareUrl) : null;
  const text = note ? noteText(note) : '';

  return (
    <div className="share-reply ev-quiet">
      <div className="share-reply__words">
        <h2 className="studio-headline">{words.replyHeadline}</h2>
        <p className="studio-body">{words.feedbackIntro}</p>
      </div>

      <div className="share-panel studio-panel">
        <h3 className="share-sub">{words.feedbackTitle}</h3>

        <div className="share-field">
          <label htmlFor={`${id}-perspective`}>{words.perspectiveLabel}</label>
          <select
            id={`${id}-perspective`}
            className="share-control"
            value={perspective}
            onChange={event => setPerspective(event.target.value as SharePerspective)}
          >
            {PERSPECTIVES.map(key => <option key={key} value={key}>{words.perspectives[key]}</option>)}
          </select>
        </div>

        <div className="share-field">
          <label htmlFor={`${id}-notes`}>{words.feedbackLabel}</label>
          <textarea
            id={`${id}-notes`}
            className="share-control"
            // An empty field follows the room, and a written one follows its text.
            dir={feedback ? 'auto' : undefined}
            value={feedback}
            onChange={event => setFeedback(event.target.value.slice(0, NOTE_LIMIT))}
            maxLength={NOTE_LIMIT}
            rows={6}
            placeholder={words.feedbackPlaceholder}
            aria-describedby={`${id}-count`}
          />
          <p id={`${id}-count`} className="share-count">
            <span className="nova-number-ltr">{feedback.length}/{NOTE_LIMIT}</span>
          </p>
        </div>

        <div className="share-actions">
          <button
            type="button"
            className="ev-button ev-button--lead"
            disabled={!note}
            aria-describedby={note ? undefined : `${id}-locked`}
            onClick={() => onCopy(text)}
          >
            <CopyMark aria-hidden="true" />
            {words.copyFeedback}
          </button>
          {note ? (
            <a className="ev-button" href={buildWhatsAppUrl(text)} target="_blank" rel="noopener noreferrer">
              <Send aria-hidden="true" />
              {words.sendFeedbackWhatsapp}
            </a>
          ) : (
            <button type="button" className="ev-button" disabled aria-describedby={`${id}-locked`}>
              <Send aria-hidden="true" />
              {words.sendFeedbackWhatsapp}
            </button>
          )}
        </div>
        {note ? null : <p id={`${id}-locked`} className="ev-note">{words.locked}</p>}
        <ShareState status={status} lang={lang} />

        <div className="share-privacy">
          <ShieldCheck aria-hidden="true" />
          <div>
            <p className="share-privacy__title">{words.privacyTitle}</p>
            <p className="ev-note">{words.privacyBody}</p>
          </div>
        </div>
      </div>

      {note ? (
        <figure className="share-message share-reply__note">
          <blockquote className="share-bubble" data-side="reply">
            <p>{note.subject}</p>
            <p>{note.perspective}</p>
            <p className="share-bubble__body" dir="auto">{note.body}</p>
            <p>{note.museum} <bdi dir="ltr">{note.address}</bdi></p>
          </blockquote>
          <figcaption className="ev-note">{words.noteHint}</figcaption>
        </figure>
      ) : null}
    </div>
  );
}
