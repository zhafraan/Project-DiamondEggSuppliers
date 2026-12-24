import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { getFirebaseApp, isFirebaseClientConfigured } from "./client";

export async function requestFcmToken(): Promise<string | null> {
  if (typeof window === "undefined" || !isFirebaseClientConfigured()) {
    return null;
  }

  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim();
  if (!vapidKey) {
    return null;
  }

  const supported = await isSupported();
  if (!supported || !("Notification" in window)) {
    return null;
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return null;
  }

  const registration = await navigator.serviceWorker.register(
    "/firebase-messaging-sw.js",
  );
  const messaging = getMessaging(getFirebaseApp());

  return getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  });
}
