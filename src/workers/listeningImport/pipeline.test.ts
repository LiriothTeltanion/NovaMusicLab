import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import musicDnaMock from '../../data/music_dna_mock.json';
import { archiveFingerprint, decodeDiscoveryArchive } from '../../engines/discovery';
import type { MusicDnaData } from '../../types';
import { buildExport } from '../../utils/datasetStorage';
import { parseMusicSources } from '../../utils/parser';
import {
  appleCsv,
  lastfmCsv,
  listenBrainzItem,
  spotifyItem,
  syntheticListens,
  textFile,
  youtubeHtml,
} from './listeningImportFixtures';
import { runListeningImport } from './pipeline';
import { readTextsInChunks } from './readTexts';
import { ListeningImportFailure, type ImportProgress, type ImportReceipt } from './types';

const museumFixture = musicDnaMock as unknown as MusicDnaData;

function sum(values: Partial<Record<string, number>>): number {
  return Object.values(values).reduce<number>((total, value) => total + (value ?? 0), 0);
}

function expectBalanced(receipt: ImportReceipt): void {
  expect(receipt.exact).toBe(true);
  expect(receipt.rowsRead).toBe(receipt.rowsAccepted + sum(receipt.skipped));
  expect(receipt.rowsAccepted).toBe(receipt.countedPlays + receipt.shortPlays + receipt.mergedDuplicates);
  expect(receipt.rowsAccepted).toBe(sum(receipt.acceptedBySource));
  expect(receipt.rowsRead).toBe(receipt.files.reduce((total, file) => total + file.rowsRead, 0));
  const drawn = receipt.ridges.reduce((total, ridge) => total + ridge.weeks.reduce((a, b) => a + b, 0), 0);
  expect(drawn).toBe(receipt.countedPlays);
}

describe('listening import', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 1, 12) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('builds the same museum as the parser and accounts for every row', async () => {
    const lastfm = lastfmCsv(syntheticListens(900, 1), ['broken row', ',a,b,03 Feb 2020 18:04']);
    const apple = appleCsv(syntheticListens(400, 2));
    const spotify = JSON.stringify(syntheticListens(1_200, 3).map(spotifyItem));
    const brainz = JSON.stringify(syntheticListens(200, 4).map(listenBrainzItem));
    const html = youtubeHtml([
      { title: 'Velvet Static - Afterglow (Official Audio)', channel: 'Velvet Static', date: 'May 5, 2023, 8:14:00 PM' },
      { title: 'Ten hours of rain', channel: 'Calm Sounds', date: 'May 6, 2023, 8:14:00 PM' },
    ]);
    const steps: ImportProgress[] = [];
    const outcome = await runListeningImport({
      files: [
        textFile('scrobbles.csv', lastfm),
        textFile('Streaming_History_Audio_2024.json', spotify),
        textFile('Apple Music Play Activity.csv', apple),
        textFile('listens.json', brainz),
        textFile('watch-history.html', html),
        textFile('notes.txt', 'nothing'),
      ],
      readTexts: readTextsInChunks,
      onProgress: progress => steps.push(progress),
    });

    expect(outcome.data).toEqual(parseMusicSources({
      csvTexts: [lastfm, apple],
      spotifyJsonTexts: [spotify, brainz],
      youtubeHtmlTexts: [html],
    }));
    const { receipt } = outcome;
    expectBalanced(receipt);
    expect(receipt.acceptedBySource).toEqual({
      lastfm: 900, apple_music: 400, spotify: 1_200, listenbrainz: 200, youtube: 1,
    });
    expect(receipt.skipped).toEqual({ 'too-few-columns': 1, 'missing-name': 1, 'not-music': 1 });
    expect(receipt.unsupported).toEqual(['notes.txt']);
    expect(receipt.files.map(file => [file.name, file.sources, file.rowsAccepted])).toEqual([
      ['scrobbles.csv', ['lastfm'], 900],
      ['Apple Music Play Activity.csv', ['apple_music'], 400],
      ['Streaming_History_Audio_2024.json', ['spotify'], 1_200],
      ['listens.json', ['listenbrainz'], 200],
      ['watch-history.html', ['youtube'], 1],
    ]);
    expect(receipt.range?.first.slice(0, 4)).toBe('2015');
    expect(receipt.ridges[0].year).toBe(2015);

    expect(new Set(steps.map(step => step.stage))).toEqual(new Set(['reading', 'checking', 'building', 'connecting']));
    const last = steps[steps.length - 1];
    expect(last.bytesRead).toBe(last.bytesTotal);
    expect(last.rowsRead).toBe(receipt.rowsRead);
    expect(last.rowsTotal).toBe(receipt.rowsRead);
  });

  it('keeps the session graph next to the museum it came from', async () => {
    const csv = lastfmCsv(syntheticListens(1_500, 8));
    const outcome = await runListeningImport({
      files: [textFile('scrobbles.csv', csv), textFile('scrobbles-again.csv', csv)],
      readTexts: readTextsInChunks,
      timeZone: 'Europe/Lisbon',
    });
    const archive = decodeDiscoveryArchive(outcome.discovery!);
    expect(archive.fingerprint).toBe(archiveFingerprint(outcome.data!));
    expect(archive.graph.coListen.length).toBeGreaterThan(0);
    // The museum counts a file added twice, as it always has; the map does not.
    expect(outcome.receipt.countedPlays).toBe(3_000);
    expect(outcome.receipt.repeatedRows).toBe(1_500);
    expect(archive.graph.totals.events).toBe(1_500);
    expect(outcome.receipt.sessions).toBe(archive.graph.totals.sessions);
  });

  it('skips a damaged JSON file, says so, and keeps the rest', async () => {
    const outcome = await runListeningImport({
      files: [
        textFile('endsong_0.json', JSON.stringify(syntheticListens(50, 5).map(spotifyItem))),
        textFile('endsong_1.json', '[{"ts": "2024-'),
        textFile('Userdata.json', '{"username":"invented"}'),
      ],
      readTexts: readTextsInChunks,
    });
    expect(outcome.receipt.files.map(file => file.status)).toEqual(['read', 'invalid-json', 'no-history']);
    expect(outcome.receipt.rowsAccepted).toBe(50);
    expectBalanced(outcome.receipt);
  });

  it.each([
    ['INVALID_JSON', [textFile('endsong_0.json', '[{')]],
    ['NO_VALID_ROWS', [textFile('a.csv', 'x,y\n1,2')]],
    ['INVALID_JSON', [textFile('endsong_0.json', '[{'), textFile('a.csv', 'x,y\n1,2')]],
    ['INVALID_BACKUP', [textFile('b.json', '{"nova_music_export":1,"data":{}}')]],
    ['NO_FILES', [textFile('notes.txt', 'x')]],
    ['MULTIPLE_XML', [textFile('a.xml', '<x/>'), textFile('b.xml', '<x/>')]],
  ] as const)('fails with %s and the account so far', async (code, files) => {
    const failure = await runListeningImport({ files, readTexts: readTextsInChunks }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ListeningImportFailure);
    expect((failure as ListeningImportFailure).code).toBe(code);
  });

  it('restores a Nova backup whole and sets the other files aside', async () => {
    const backup = JSON.stringify(buildExport(museumFixture, 'My backup', []));
    const outcome = await runListeningImport({
      files: [textFile('scrobbles.csv', lastfmCsv(syntheticListens(20, 1))), textFile('nova.json', backup)],
      readTexts: readTextsInChunks,
    });
    expect(outcome.backup?.source_label).toBe('My backup');
    expect(outcome.data).toBeNull();
    expect(outcome.receipt.files.map(file => file.status)).toEqual(['set-aside', 'backup']);
  });

  it('names the files of a ZIP it never opened', async () => {
    const archive = zipSync({
      'Spotify Extended Streaming History/Streaming_History_Audio_2024.json':
        strToU8(JSON.stringify(syntheticListens(30, 6).map(spotifyItem))),
      'Spotify Extended Streaming History/ReadMeFirst.pdf': strToU8('pdf'),
      'Spotify Account Data/Payments.json': strToU8('{"card":"never read"}'),
      '__MACOSX/._Streaming_History_Audio_2024.json': strToU8('noise'),
    });
    const outcome = await runListeningImport({
      files: [new File([archive as BlobPart], 'my_spotify_data.zip')],
      readTexts: readTextsInChunks,
    });
    expect(outcome.archives).toEqual({ opened: 1, recovered: 1, empty: [], unreadable: [] });
    expect(outcome.receipt.unopened.toSorted()).toEqual(['Payments.json', 'ReadMeFirst.pdf']);
    expect(JSON.stringify(outcome)).not.toContain('never read');
    expectBalanced(outcome.receipt);
  });

  it('joins the monthly files of a ListenBrainz export', async () => {
    const listens = syntheticListens(360, 11);
    const lines = (from: number, to: number) => (
      listens.slice(from, to).map(listen => JSON.stringify(listenBrainzItem(listen))).join('\n')
    );
    const archive = zipSync({
      'listens/2024/1.jsonl': strToU8(lines(0, 120)),
      // Same month number in another year: flattening the folders would lose one.
      'listens/2025/1.jsonl': strToU8(`${lines(120, 240)}\n{"listened_at": 17`),
      'listens/2025/11.jsonl': strToU8(lines(240, 360)),
      'user.json': strToU8('{"username":"someone"}'),
      'feedback.jsonl': strToU8('{"score":1}'),
    });
    const outcome = await runListeningImport({
      files: [new File([archive as BlobPart], 'listenbrainz_export.zip')],
      readTexts: readTextsInChunks,
      timeZone: 'UTC',
    });
    expect(outcome.data).toEqual(parseMusicSources({
      spotifyJsonTexts: [JSON.stringify(listens.map(listenBrainzItem))],
    }));
    expect(outcome.receipt.acceptedBySource.listenbrainz).toBe(360);
    expect(outcome.receipt.rowsRead).toBe(361);
    expect(outcome.receipt.skipped).toEqual({ 'not-a-listen': 1 });
    expect(outcome.receipt.unopened.sort()).toEqual(['feedback.jsonl', 'user.json']);
    expect(outcome.archives).toMatchObject({ opened: 1, recovered: 3 });
    expectBalanced(outcome.receipt);
  });

  it('reads a loose JSON Lines file', async () => {
    const listens = syntheticListens(40, 12);
    const { receipt } = await runListeningImport({
      files: [textFile('3.jsonl', listens.map(listen => JSON.stringify(listenBrainzItem(listen))).join('\r\n'))],
      readTexts: readTextsInChunks,
      timeZone: 'UTC',
    });
    expect(receipt.acceptedBySource.listenbrainz).toBe(40);
    expectBalanced(receipt);
  });

  it('stops with an AbortError as soon as it is cancelled', async () => {
    const controller = new AbortController();
    const stages: string[] = [];
    const attempt = runListeningImport({
      files: [textFile('scrobbles.csv', lastfmCsv(syntheticListens(200, 1)))],
      readTexts: readTextsInChunks,
      signal: controller.signal,
      onProgress: progress => {
        stages.push(progress.stage);
        if (progress.stage === 'checking') controller.abort();
      },
    });
    await expect(attempt).rejects.toMatchObject({ name: 'AbortError' });
    expect(stages).not.toContain('building');
  });

  it('leaves a library without a timeline to the MusicBee reader', async () => {
    const library = textFile('library.xml', '<plist/>');
    const outcome = await runListeningImport({ files: [library], readTexts: readTextsInChunks });
    expect(outcome.data).toBeNull();
    expect(outcome.xmlFiles).toEqual([library]);
  });

  it('handles 200,000 rows with the same result as the parser', async () => {
    const rows = syntheticListens(200_000, 21);
    const csv = lastfmCsv(rows.slice(0, 80_000));
    const spotify = [rows.slice(80_000, 140_000), rows.slice(140_000)]
      .map(part => JSON.stringify(part.map(spotifyItem)));
    const outcome = await runListeningImport({
      files: [
        textFile('scrobbles.csv', csv),
        textFile('Streaming_History_Audio_1.json', spotify[0]),
        textFile('Streaming_History_Audio_2.json', spotify[1]),
      ],
      readTexts: readTextsInChunks,
    });
    expect(outcome.data).toEqual(parseMusicSources({ csvTexts: [csv], spotifyJsonTexts: spotify }));
    expect(outcome.receipt.rowsRead).toBe(200_000);
    expectBalanced(outcome.receipt);
  }, 120_000);
});
