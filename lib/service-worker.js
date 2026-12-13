// https://nextjs.org/docs/app/guides/progressive-web-apps#5-creating-a-service-worker
self.addEventListener("push", function (event) {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      data: { path: data.path },
      icon: "/icon-192x192.png",
      tag: data.tag,
    };
    event.waitUntil(self.registration.showNotification(data.title, options));
  }
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();

  const path = event.notification.data?.path;
  const url = path && new URL(path, self.location.origin);

  event.waitUntil(
    clients
      .matchAll({ includeUncontrolled: true, type: "window" })
      .then((windows) => {
        const target = windows.find((window) => {
          if (!url) return true;

          const windowUrl = new URL(window.url);

          // 訂單完成頁的 pathname 都一樣，靠 orderId 分辨是哪一張單
          return (
            windowUrl.pathname === url.pathname &&
            windowUrl.searchParams.get("orderId") ===
              url.searchParams.get("orderId")
          );
        });

        if (target) return target.focus();
        if (path) return clients.openWindow(path);
      }),
  );
});
