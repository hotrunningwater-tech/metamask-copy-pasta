/**
 * Minimal MV3 service worker.
 * No dApp injection in this phase.
 */
console.log("[bg] service worker loaded");

chrome.runtime.onInstalled.addListener(() => {
  console.log("[bg] onInstalled");
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === "PING") {
    sendResponse({ ok: true, ts: Date.now(), note: "PONG from bg" });
    return true;
  }
});

self.addEventListener("activate", () => {
  console.log("[bg] activate");
});

self.addEventListener("idle", () => {
  console.log("[bg] idle");
});

