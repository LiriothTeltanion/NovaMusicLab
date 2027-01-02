import { handleListeningImport } from './listeningImport/handler';
import type { ListeningImportMessage, ListeningImportRequest } from './listeningImport/protocol';

interface ListeningImportScope {
  onmessage: ((event: MessageEvent<ListeningImportRequest>) => void) | null;
  postMessage: (message: ListeningImportMessage, transfer: Transferable[]) => void;
}

const workerScope = self as unknown as ListeningImportScope;

workerScope.onmessage = event => {
  void handleListeningImport(
    event.data,
    (message, transfer = []) => workerScope.postMessage(message, transfer),
  );
};
