type Listener = () => void;

const listeners = new Set<Listener>();
let firestoreSyncIssue = false;

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function isFirestoreNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const code =
    "code" in error && typeof (error as { code?: unknown }).code === "string"
      ? (error as { code: string }).code.toLowerCase()
      : "";
  if (
    code === "unavailable" ||
    code === "firestore/unavailable" ||
    code === "auth/network-request-failed"
  ) {
    return true;
  }

  const message =
    "message" in error &&
    typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message.toLowerCase()
      : "";

  return (
    message.includes("client is offline") ||
    message.includes("could not reach cloud firestore backend") ||
    message.includes("network-request-failed")
  );
}

export function reportFirestoreSyncError(error: unknown): void {
  if (!isFirestoreNetworkError(error)) {
    return;
  }
  if (!firestoreSyncIssue) {
    firestoreSyncIssue = true;
    emitChange();
  }
}

export function reportFirestoreSyncHealthy(): void {
  if (firestoreSyncIssue) {
    firestoreSyncIssue = false;
    emitChange();
  }
}

export function subscribeFirestoreSyncIssue(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getFirestoreSyncIssueSnapshot(): boolean {
  return firestoreSyncIssue;
}

export function getServerFirestoreSyncIssueSnapshot(): boolean {
  return false;
}
