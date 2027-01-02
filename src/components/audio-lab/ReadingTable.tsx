import type { AudioLabCopy } from './audioLabCopy';
import { certaintyWords, type ReadingRow } from './audioLabWords';
import type { Lang } from '../../utils/i18n';

interface ReadingTableProps {
  caption: string;
  rows: ReadingRow[];
  copy: AudioLabCopy;
  lang: Lang;
}

/** Readings with their certainty, as a table that can be read aloud or copied. */
export default function ReadingTable({ caption, rows, copy, lang }: ReadingTableProps) {
  return (
    <table className="audio-lab__table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{copy.tableReading}</th>
          <th scope="col">{copy.tableValue}</th>
          <th scope="col">{copy.tableCertainty}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row">{row.label}</th>
            <td>{row.value ?? copy.noValue}</td>
            <td>{row.reason ?? certaintyWords(row.certainty, lang)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
