import { describe, expect, it, vi } from "vitest";
import {
  getFirestoreSyncIssueSnapshot,
  isFirestoreNetworkError,
  reportFirestoreSyncError,
  reportFirestoreSyncHealthy,
  subscribeFirestoreSyncIssue,
} from "../network-status";

describe("Firestore network sync status", () => {
  it("detects network/offline errors and ignores permission errors", () => {
    expect(isFirestoreNetworkError({ code: "unavailable" })).toBe(true);
    expect(
      isFirestoreNetworkError({
        message: "Failed to get document because the client is offline.",
      }),
    ).toBe(true);
    expect(isFirestoreNetworkError({ code: "permission-denied" })).toBe(false);
    expect(isFirestoreNetworkError(null)).toBe(false);
  });

  it("notifies subscribers when sync issue toggles and recovers", () => {
    reportFirestoreSyncHealthy();
    const listener = vi.fn();
    const unsubscribe = subscribeFirestoreSyncIssue(listener);

    reportFirestoreSyncError({ code: "permission-denied" });
    expect(getFirestoreSyncIssueSnapshot()).toBe(false);
    expect(listener).not.toHaveBeenCalled();

    reportFirestoreSyncError({ code: "unavailable" });
    expect(getFirestoreSyncIssueSnapshot()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    reportFirestoreSyncHealthy();
    expect(getFirestoreSyncIssueSnapshot()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
  });
});
