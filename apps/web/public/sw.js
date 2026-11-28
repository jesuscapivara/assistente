// Service worker do KoreOS Teo: só a notificação dos avisos. Não guarda páginas em cache
// (o Teo é sempre online, e cache velho de painel confunde mais do que ajuda).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = { titulo: "Teo", texto: "", url: "/inicio" };
  try {
    d = { ...d, ...e.data.json() };
  } catch {
    if (e.data) d.texto = e.data.text();
  }
  e.waitUntil(
    self.registration.showNotification(d.titulo, {
      body: d.texto,
      icon: "/icone-192.png",
      badge: "/icone-192.png",
      data: { url: d.url },
      lang: "pt-BR",
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/inicio";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) if ("focus" in j) return j.navigate(url).then((x) => x && x.focus());
      return self.clients.openWindow(url);
    }),
  );
});
