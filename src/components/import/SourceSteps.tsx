import { ArrowDown, ArrowUpRight, ChevronDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import BrandIcon from '../BrandIcon';
import { sourceStepsCopy } from './sourceSteps';
import './importRoom.css';

interface SourceStepsProps {
  /** Takes the visitor to the file picker. */
  onReady: () => void;
}

/** What to ask each service for, and how long it takes, before the file picker. */
export default function SourceSteps({ onReady }: SourceStepsProps) {
  const { lang } = useApp();
  const copy = sourceStepsCopy(lang);

  return (
    <section className="import-room import-sources" aria-labelledby="import-sources-title">
      <div className="import-sources__intro">
        <h2 id="import-sources-title" className="import-headline">{copy.title}</h2>
        <p className="import-body">{copy.body}</p>
        <button type="button" className="import-action" onClick={onReady}>
          {copy.ready}
          <ArrowDown aria-hidden="true" />
        </button>
      </div>
      <div className="import-sources__list">
        {copy.sources.map(({ brand, name, wait, waitNote, steps, link }) => (
          <details key={name} name="import-source" className="import-source">
            <summary>
              <BrandIcon name={brand} size={26} className="import-source__icon" />
              <span className="import-source__name"><bdi>{name}</bdi></span>
              <span className="import-source__wait">
                <strong>{wait}</strong>
                <span>{waitNote}</span>
              </span>
              <ChevronDown aria-hidden="true" className="import-source__chevron" />
            </summary>
            <div className="import-source__steps">
              <ol>
                {steps.map(step => <li key={step}>{step}</li>)}
              </ol>
              {link && (
                <a className="import-action" href={link.href} target="_blank" rel="noopener noreferrer">
                  <bdi>{link.label}</bdi>
                  <ArrowUpRight aria-hidden="true" />
                  <span className="sr-only">({copy.newTab})</span>
                </a>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
