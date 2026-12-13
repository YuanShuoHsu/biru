import type { components } from "@/types/api";

import { fetcher } from "@/utils/fetcher";

type CreatePushSubscriptionDto =
  components["schemas"]["CreatePushSubscriptionDto"];

let alertAudio: AudioContext | null = null;
let alertPermission: Promise<void> | null = null;

export const enableAlertSound = () => {
  alertAudio ??= new AudioContext();

  return alertAudio.resume();
};

const permissionListeners = new Set<() => void>();
let permissionRequest: Promise<void> | null = null;
let permissionStatus: Promise<PermissionStatus | undefined> | null = null;

const notifyPermissionListeners = () =>
  permissionListeners.forEach((listener) => listener());

// https://developer.mozilla.org/en-US/docs/Web/API/PermissionStatus/change_event
const watchPermissionStatus = () =>
  "permissions" in navigator
    ? navigator.permissions
        .query({ name: "notifications" })
        .then((status) => {
          status.addEventListener("change", notifyPermissionListeners);

          return status;
        })
        .catch(() => undefined)
    : Promise.resolve(undefined);

export const subscribeNotificationPermission = (listener: () => void) => {
  permissionStatus ??= watchPermissionStatus();
  permissionListeners.add(listener);

  return () => {
    permissionListeners.delete(listener);
  };
};

const canPush = () =>
  !!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

export const getNotificationPermission = () =>
  !canPush()
    ? "unsupported"
    : permissionRequest
      ? "requesting"
      : Notification.permission;

export const getServerNotificationPermission = () => "unsupported";

const requestAlertPermission = () => {
  if (!("Notification" in window) || Notification.permission !== "default")
    return Promise.resolve();

  permissionRequest ??= Promise.resolve(Notification.requestPermission())
    .then(() => undefined)
    .finally(() => {
      permissionRequest = null;
      notifyPermissionListeners();
    });
  notifyPermissionListeners();

  return permissionRequest;
};

// https://nextjs.org/docs/app/guides/progressive-web-apps#2-implementing-web-push-notifications
const registerAlertWorker = async () => {
  if ("serviceWorker" in navigator)
    await navigator.serviceWorker
      .register(new URL("../lib/service-worker.js", import.meta.url), {
        scope: "/",
        updateViaCache: "none",
      })
      .catch(() => undefined);
};

// Safari 只在點擊的同一輪事件內才會跳出通知詢問，必須在 onClick 裡同步呼叫
export const enableAlerts = () => {
  alertPermission = requestAlertPermission();

  return Promise.all([
    enableAlertSound(),
    alertPermission,
    registerAlertWorker(),
  ]);
};

// https://nextjs.org/docs/app/guides/progressive-web-apps#2-implementing-web-push-notifications
const urlBase64ToUint8Array = (base64String: string) => {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const subscribePush = async (
  target: Pick<
    CreatePushSubscriptionDto,
    "accessToken" | "orderId" | "organizationSlug" | "waitlistTicketId"
  >,
) => {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  if (!vapidPublicKey || !canPush()) return;

  try {
    await alertPermission;

    if (Notification.permission !== "granted") return;

    await registerAlertWorker();

    const registration = await navigator.serviceWorker.ready;
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    const existing = await registration.pushManager.getSubscription();
    const existingKey = existing?.options.applicationServerKey;

    // https://www.w3.org/TR/push-api/#subscribe-method
    // 換了 VAPID 公鑰後，舊訂閱還在時 subscribe() 會丟 InvalidStateError
    if (
      existing &&
      existingKey &&
      new Uint8Array(existingKey).toString() !== applicationServerKey.toString()
    )
      await existing.unsubscribe();

    const sub = await registration.pushManager.subscribe({
      applicationServerKey,
      userVisibleOnly: true,
    });
    const serializedSub = JSON.parse(JSON.stringify(sub));

    await fetcher("/api/push/subscriptions", {
      body: JSON.stringify({
        ...target,
        app: "storefront",
        endpoint: serializedSub.endpoint,
        keys: serializedSub.keys,
      } satisfies CreatePushSubscriptionDto),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  } catch {}
};

const playChime = () => {
  if (alertAudio?.state !== "running") return;

  const audio = alertAudio;

  [0, 0.35, 0.7].forEach((offset) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const startAt = audio.currentTime + offset;

    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.3, startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.3);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + 0.3);
  });
};

const showNotification = async (
  title: string,
  options: NotificationOptions,
) => {
  const registration =
    "serviceWorker" in navigator
      ? await navigator.serviceWorker.getRegistration()
      : undefined;

  if (registration?.active)
    return registration.showNotification(title, options);

  new Notification(title, options);
};

export const alertUser = ({
  body,
  tag,
  title,
}: {
  body: string;
  tag: string;
  title: string;
}) => {
  navigator.vibrate?.([400, 200, 400, 200, 400]);

  playChime();

  if (
    !document.hidden ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  )
    return;

  showNotification(title, {
    body,
    data: { path: location.pathname + location.search },
    tag,
  }).catch(() => {});
};
