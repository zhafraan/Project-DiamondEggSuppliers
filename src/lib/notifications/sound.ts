const SOUND_PREF_KEY = "des_notif_sound_enabled";
const soundListeners = new Set<() => void>();

export function subscribeNotificationSoundPreference(
  listener: () => void,
): () => void {
  soundListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      soundListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SOUND_PREF_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    soundListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function getNotificationSoundPreference(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  try {
    const saved = window.localStorage.getItem(SOUND_PREF_KEY);
    if (saved === "false") {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export function setNotificationSoundPreference(enabled: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage quota / private mode failures
  }
  for (const listener of soundListeners) {
    listener();
  }
}

/**
 * Plays a light 2-tone Web Audio API chime without external media files.
 * Silently no-ops if blocked by browser autoplay policy or unsupported.
 */
export function playNotificationChime(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) {
    return false;
  }

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.12, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + startOffset + duration,
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(659.25, 0, 0.14); // E5
    playTone(880, 0.12, 0.18); // A5

    window.setTimeout(() => {
      void ctx.close().catch(() => {
        // Ignore close errors
      });
    }, 450);

    return true;
  } catch {
    return false;
  }
}
