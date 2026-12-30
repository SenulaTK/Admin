"use client";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported() {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function getExistingPushSubscription() {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    if (!reg || !reg.pushManager) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeAdminDeviceToPush({ passcode = "", deviceId = "" } = {}) {
  if (!isWebPushSupported()) {
    throw new Error(
      "Push notifications are not supported in this browser. On iPhone/iPad, tap Share → Add to Home Screen first, then open the installed Resort Admin app."
    );
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      "Notification permission was blocked. Please allow notifications for this site in your phone/browser settings."
    );
  }

  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;

  const keyRes = await fetch("/api/notifications/push", {
    method: "GET",
    cache: "no-store",
    headers: passcode ? { "x-admin-passcode": passcode } : {},
  });
  const keyData = await keyRes.json().catch(() => ({}));
  if (!keyRes.ok || !keyData?.publicKey) {
    throw new Error(keyData?.error || "Failed to retrieve server push key.");
  }

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
    });
  }

  const saveRes = await fetch("/api/notifications/push", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(passcode ? { "x-admin-passcode": passcode } : {}),
    },
    body: JSON.stringify({
      subscription: sub.toJSON ? sub.toJSON() : sub,
      deviceId,
      passcode,
    }),
  });
  const saveData = await saveRes.json().catch(() => ({}));
  if (!saveRes.ok || !saveData?.success) {
    throw new Error(saveData?.error || "Failed to register phone for push alerts.");
  }

  return sub;
}

export async function unsubscribeAdminDeviceFromPush({ passcode = "", deviceId = "" } = {}) {
  const sub = await getExistingPushSubscription();
  const endpoint = sub?.endpoint || "";
  if (sub) {
    await sub.unsubscribe().catch(() => {});
  }
  if (endpoint || deviceId) {
    await fetch("/api/notifications/push", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        ...(passcode ? { "x-admin-passcode": passcode } : {}),
      },
      body: JSON.stringify({ endpoint, deviceId, passcode }),
    }).catch(() => {});
  }
}

export function playAdminAlertChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66, 1318.51];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.25);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1200);
  } catch {}
}

export async function showForegroundAdminNotification(title, body, tag = "prr-fg-alert") {
  if (typeof window === "undefined") return;
  playAdminAlertChime();
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    try { navigator.vibrate([220, 100, 220]); } catch {}
  }
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration("/");
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, {
          body,
          icon: "",
          badge: "",
          tag,
          renotify: true,
        });
        return;
      }
    }
    new Notification(title, { body, icon: "", tag });
  } catch {}
}
