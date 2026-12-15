// https://nextjs.org/docs/app/guides/progressive-web-apps#5-creating-a-service-worker
self.addEventListener("push", function (event) {
  if (event.data) {
    const data = event.data.json();
    const options = {
      actions: data.actions?.map(({ action, title }) => ({ action, title })),
      body: data.body,
      data: { actions: data.actions, path: data.path },
      icon: "/icon-192x192.png",
      tag: data.tag,
    };
    event.waitUntil(self.registration.showNotification(data.title, options));
  }
});

// https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope/notificationclick_event
self.addEventListener("notificationclick", function (event) {
  event.notification.close();

  const { actions, path: notificationPath } = event.notification.data ?? {};
  const actionPath = actions?.find(
    ({ action }) => action === event.action,
  )?.path;
  const path = actionPath ?? notificationPath;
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

        // https://developer.mozilla.org/en-US/docs/Web/API/WindowClient/navigate
        // navigate 要先於 focus：focus 會用掉這次點擊的使用者互動，沒被這個 service worker 控制的分頁 navigate 失敗後就開不了新分頁
        if (target && actionPath)
          return target.navigate(actionPath).then(
            (client) =>
              client
                ? client.focus().catch(() => undefined)
                : clients.openWindow(actionPath),
            () => clients.openWindow(actionPath),
          );
        if (target) return target.focus();
        if (path) return clients.openWindow(path);
      }),
  );
});
