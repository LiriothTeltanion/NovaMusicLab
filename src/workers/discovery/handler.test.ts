import { describe, expect, it } from 'vitest';
import {
  buildListeningGraph,
  DISCOVERY_ARCHIVE_SCHEMA,
  encodeDiscoveryArchive,
} from '../../engines/discovery';
import { syntheticArchive } from '../../engines/discovery/discoveryFixtures';
import { createDiscoveryHandler } from './handler';
import type { DiscoveryCall, DiscoveryRequest, DiscoveryResponse } from './protocol';

const { graph } = buildListeningGraph(syntheticArchive(600, 3), { analysisTimeZone: 'UTC' });
const archive = encodeDiscoveryArchive({ schema: DISCOVERY_ARCHIVE_SCHEMA, fingerprint: 'test', graph, tags: [] });

function openHandler() {
  const replies: DiscoveryResponse[] = [];
  const handle = createDiscoveryHandler(response => replies.push(response));
  handle({ type: 'open', archive });
  expect(replies.splice(0)).toEqual([{ type: 'opened' }]);
  const send = (request: DiscoveryRequest) => {
    handle(request);
    return replies.splice(0);
  };
  return send;
}

const known: Array<[DiscoveryCall, unknown]> = [
  ['overview', undefined],
  ['map', { width: 900, height: 600 }],
  ['focus', 'nobody'],
  ['setList', { kind: 'wake' }],
  ['ask', 'What should I play next?'],
];

describe('discovery worker calls', () => {
  it.each(known)('answers %s', (call, value) => {
    expect(openHandler()({ type: 'call', id: 1, call, value })).toEqual([
      expect.objectContaining({ type: 'reply', id: 1 }),
    ]);
  });

  it.each([
    'constructor',
    'toString',
    'hasOwnProperty',
    '__proto__',
    'Overview',
    '',
    undefined,
    7,
  ])('refuses the name %j and keeps working', name => {
    const send = openHandler();
    expect(send({ type: 'call', id: 4, call: name as DiscoveryCall, value: null })).toEqual([
      { type: 'failed', id: 4, message: 'Unknown discovery call.' },
    ]);
    expect(send({ type: 'call', id: 5, call: 'overview', value: undefined })).toEqual([
      expect.objectContaining({ type: 'reply', id: 5 }),
    ]);
  });
});
