/* Service worker dasar untuk Firebase Cloud Messaging (Web Push) */
/* Aktif penuh setelah kredensial Firebase Web App & VAPID key diisi (Tahap 4). */

self.addEventListener("push", (event) => {
  if (!event.data) return;

  try {
    const payload = event.data.json();
    const title = payload?.notification?.title || "Notifikasi Toko Telur";
    const options = {
      body: payload?.notification?.body || "Ada pembaruan pesanan atau stok.",
      data: payload?.data || {},
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    // Abaikan payload non-JSON agar service worker tidak crash
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || "/dashboard";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});
