import { createSessionSource, decodeDiscoveryArchive } from '../../engines/discovery';
import type { DiscoverySource } from '../../engines/discovery/model';
import { answerCall, type DiscoveryCalls, type DiscoveryRequest, type DiscoveryResponse } from './protocol';

/** Keeps one archive open and answers about it. */
export function createDiscoveryHandler(
  post: (response: DiscoveryResponse) => void,
): (request: DiscoveryRequest) => void {
  let source: DiscoverySource | null = null;
  return request => {
    try {
      if (request.type === 'open') {
        source = createSessionSource(decodeDiscoveryArchive(request.archive));
        post({ type: 'opened' });
        return;
      }
      if (!source) throw new Error('No listening archive is open.');
      const value = answerCall(source, request.call, request.value as DiscoveryCalls[typeof request.call]['ask']);
      post({ type: 'reply', id: request.id, value });
    } catch (error) {
      post({
        type: 'failed',
        id: request.type === 'call' ? request.id : null,
        message: error instanceof Error ? error.message : 'Discovery failed.',
      });
    }
  };
}
