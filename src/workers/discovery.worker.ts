import { createDiscoveryHandler } from './discovery/handler';
import type { DiscoveryRequest, DiscoveryResponse } from './discovery/protocol';

interface DiscoveryScope {
  onmessage: ((event: MessageEvent<DiscoveryRequest>) => void) | null;
  postMessage: (response: DiscoveryResponse) => void;
}

const workerScope = self as unknown as DiscoveryScope;
const handle = createDiscoveryHandler(response => workerScope.postMessage(response));

workerScope.onmessage = event => handle(event.data);
