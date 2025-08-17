/**
 * storage.chrome.js
 * Thin async wrapper around chrome.storage.local
 */
(function () {
  const L = chrome.storage.local;

  const DEFAULTS = {
    settings: { theme: "light", currency: "USD", networkId: "fake-main" },
    activity: [],
    accounts: [
      { name: "Account 1", address: "0x1111111111111111111111111111111111111111" },
      { name: "Account 2", address: "0x2222222222222222222222222222222222222222" }
    ]
  };

  async function get(key, fallback) {
    const obj = await L.get(key);
    return obj[key] ?? fallback;
  }

  async function set(obj) {
    await L.set(obj);
  }

  async function getSettings() {
    const s = await get("settings", DEFAULTS.settings);
    return { ...DEFAULTS.settings, ...s };
  }

  async function saveSettings(partial) {
    const cur = await getSettings();
    const next = { ...cur, ...partial };
    await set({ settings: next });
    return next;
  }

  async function getActivity() {
    return await get("activity", DEFAULTS.activity);
  }

  async function pushActivity(item) {
    const list = await getActivity();
    const withId = {
      id: item.id || `a_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      ts: item.ts || Date.now(),
      ...item
    };
    const next = [withId, ...list].slice(0, 100); // cap
    await set({ activity: next });
    return withId;
  }

  async function getAccounts() {
    return await get("accounts", DEFAULTS.accounts);
  }

  async function setAccounts(list) {
    await set({ accounts: list });
    return list;
  }

  window.Storage = {
    getSettings,
    saveSettings,
    getActivity,
    pushActivity,
    getAccounts,
    setAccounts
  };
})();


