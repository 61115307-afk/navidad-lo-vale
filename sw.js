self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(clients.claim()));
self.addEventListener("fetch", () => {});
self.addEventListener("push", e => {
  const d = e.data?.json()?.data || {};
  e.waitUntil(registration.showNotification(d.titulo || "Nuevo pedido", { body: d.texto || "Abre la app para verlo.", icon: "icono-192.png" }));
});
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(clients.openWindow("./panel.html")); });
