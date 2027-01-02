import { useApp } from '../../context/AppContext';
import { LISTENING_SOURCES, type ImportReceipt, type RowSkipReason } from '../../workers/listeningImport/types';
import { importCopy, SOURCE_NAMES } from './importCopy';
import { formatBytes, formatCount, formatDay, formatMoment, isolate } from './importFormat';
import './importRoom.css';

/** Above this many files the list starts folded, with its length in the title. */
const FILES_SHOWN = 6;

interface TallyRow {
  label: string;
  value: number;
}

function Tally({ title, rows }: { title: string; rows: readonly TallyRow[] }) {
  const { lang } = useApp();
  const most = Math.max(1, ...rows.map(({ value }) => value));
  return (
    <div className="import-tally">
      <h3>{title}</h3>
      <ul>
        {rows.map(({ label, value }) => (
          <li key={label}>
            <bdi>{label}</bdi>
            <span>{formatCount(value, lang)}</span>
            <i aria-hidden="true" style={{ inlineSize: `${(value / most) * 100}%` }} />
          </li>
        ))}
      </ul>
    </div>
  );
}

interface ImportReceiptCardProps {
  receipt: ImportReceipt;
  /** The import stopped: the receipt explains why instead of what came in. */
  failed?: boolean;
}

/** The colophon of an import: every row that was read, and where it went. */
export default function ImportReceiptCard({ receipt, failed = false }: ImportReceiptCardProps) {
  const { lang } = useApp();
  const copy = importCopy(lang).receipt;
  const count = (value: number) => formatCount(value, lang);

  const reasons = (Object.entries(receipt.skipped) as Array<[RowSkipReason, number]>)
    .filter(([, rows]) => rows > 0)
    .sort(([, a], [, b]) => b - a);
  const leftOut = receipt.rowsRead - receipt.rowsAccepted;
  const sums = [
    { label: copy.rowsRead, value: receipt.rowsRead, kind: 'total' },
    { label: copy.leftOut, value: leftOut, kind: 'minus' },
    { label: copy.cameIn, value: receipt.rowsAccepted, kind: 'total' },
    { label: copy.merged, value: receipt.mergedDuplicates, kind: 'minus' },
    { label: copy.short, value: receipt.shortPlays, kind: 'minus' },
    { label: copy.counted, value: receipt.countedPlays, kind: 'result' },
  ].filter(({ value, kind }) => kind !== 'minus' || value > 0);

  const files = [
    ...receipt.files.map(file => ({
      name: file.name,
      size: formatBytes(file.bytes, lang),
      result: file.status === 'read'
        ? copy.fileRead(count(file.rowsAccepted), count(file.rowsRead))
        : copy.statuses[file.status],
      good: file.status === 'read' || file.status === 'backup',
    })),
    ...receipt.emptyArchives.map(name => ({ name, size: null, result: copy.emptyArchive, good: false })),
    ...receipt.unreadableArchives.map(name => ({ name, size: null, result: copy.unreadableArchive, good: false })),
    ...receipt.unsupported.map(name => ({ name, size: null, result: copy.unsupported, good: false })),
  ];
  const hidden = receipt.unopenedCount - receipt.unopened.length;

  return (
    <section className="import-room import-receipt" aria-labelledby="import-receipt-title">
      <header>
        <h2 id="import-receipt-title" className="import-headline">{failed ? copy.failedTitle : copy.title}</h2>
        <div className="import-receipt__imprint">
          {!failed && (
            <p>
              {copy.madeFrom(
                receipt.files.length,
                count(receipt.files.length),
                isolate(formatBytes(receipt.bytesRead, lang)),
                formatMoment(receipt.completedAt, lang),
              )}
            </p>
          )}
          {!failed && receipt.range && (
            <p>{copy.range(formatDay(receipt.range.first, lang), formatDay(receipt.range.last, lang))}</p>
          )}
          <p>{copy.local}</p>
        </div>
      </header>

      <div className="import-receipt__columns">
        {receipt.rowsRead > 0 && (
          <div className="import-sums">
            <h3>{copy.sums}</h3>
            <dl>
              {(failed ? sums.slice(0, 2) : sums).map(({ label, value, kind }) => (
                <div key={label} data-kind={kind}>
                  <dt>{label}</dt>
                  <dd>{count(value)}</dd>
                </div>
              ))}
            </dl>
            {!failed && (
              <p className="import-note">{receipt.exact ? copy.closes : copy.approximate(count(receipt.countedPlays))}</p>
            )}
          </div>
        )}

        {receipt.rowsRead > 0 && (
          <div className="import-reasons">
            <h3>{copy.why}</h3>
            {reasons.length > 0
              ? (
                <ul>
                  {reasons.map(([reason, rows]) => (
                    <li key={reason}>
                      <strong>{count(rows)}</strong>
                      <span>{copy.reasons[reason]}</span>
                    </li>
                  ))}
                </ul>
              )
              : <p className="import-note">{copy.nothingLeftOut}</p>}
          </div>
        )}

        {receipt.rowsAccepted > 0 && !failed && (
          <Tally
            title={copy.bySource}
            rows={LISTENING_SOURCES
              .map(source => ({ label: SOURCE_NAMES[source], value: receipt.acceptedBySource[source] }))
              .filter(({ value }) => value > 0)}
          />
        )}

        {receipt.ridges.length > 0 && !failed && (
          <Tally
            title={copy.byYear}
            rows={receipt.ridges.map(({ year, weeks }) => ({
              label: String(year),
              value: weeks.reduce((sum, plays) => sum + plays, 0),
            }))}
          />
        )}
      </div>

      {files.length > 0 && (
        <details className="import-files" open={files.length <= FILES_SHOWN}>
          <summary>{copy.files} <span>({count(files.length)})</span></summary>
          <table>
            <thead className="sr-only">
              <tr>
                <th scope="col">{copy.fileColumn}</th>
                <th scope="col">{copy.resultColumn}</th>
              </tr>
            </thead>
            <tbody>
              {files.map(({ name, size, result, good }, index) => (
                <tr key={`${index}-${name}`} data-good={good}>
                  <th scope="row">
                    <bdi dir="auto">{name}</bdi>
                    {size && <span className="import-note"><span className="sr-only">{copy.sizeColumn}: </span>{size}</span>}
                  </th>
                  <td>{result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}

      {receipt.unopenedCount > 0 && (
        <details className="import-files">
          <summary>{copy.unopened(receipt.unopenedCount, count(receipt.unopenedCount))}</summary>
          <p className="import-note">{copy.unopenedWhy}</p>
          <ul className="import-files__names">
            {receipt.unopened.map((name, index) => <li key={`${index}-${name}`}><bdi dir="auto">{name}</bdi></li>)}
            {hidden > 0 && <li>{copy.andMore(count(hidden))}</li>}
          </ul>
        </details>
      )}

      {!failed && receipt.rowsAccepted > 0 && (
        <div className="import-receipt__imprint">
          <p>{receipt.sessions > 0 ? copy.sessions(receipt.sessions, count(receipt.sessions)) : copy.noSessions}</p>
          {receipt.repeatedRows > 0 && <p>{copy.repeated(receipt.repeatedRows, count(receipt.repeatedRows))}</p>}
        </div>
      )}
    </section>
  );
}
