/**
 * arch.js
 * Central event bus, route, and in-memory state.
 * Persists only settings/activity/accounts via storage adapter.
 */
(function () {
  const bus = {};
  const on = (evt, fn) => {
    (bus[evt] = bus[evt] || new Set()).add(fn);
    return () => off(evt, fn);
  };
  const off = (evt, fn) => {
    bus[evt] && bus[evt].delete(fn);
  };
  const emit = (evt, payload) => {
    (bus[evt] || []).forEach((fn) => {
      try {
        fn(payload);
      } catch (e) {
        console.error("[arch] listener error", evt, e);
      }
    });
  };

  const DEFAULT_NETWORKS = [
    { id: "fake-main", name: "Mainnet (Fake)" },
    { id: "fake-goerli", name: "Testnet A (Fake)" },
    { id: "fake-sepolia", name: "Testnet B (Fake)" }
  ];

  const state = {
    route: "home", // 'home' | 'activity' | 'settings'
    theme: "light",
    currency: "USD",
    network: DEFAULT_NETWORKS[0],
    accounts: [],
    selectedAccountIndex: 0,
    templates: {} // loaded html partials
  };

  const setRoute = (route) => {
    if (!["home", "activity", "settings"].includes(route)) return;
    state.route = route;
    emit("route:changed", route);
  };

  const setTheme = (theme) => {
    state.theme = theme;
    emit("theme:changed", theme);
  };

  const setCurrency = (currency) => {
    state.currency = currency;
    emit("currency:changed", currency);
  };

  const setAccounts = (accounts) => {
    state.accounts = accounts;
    emit("accounts:changed", accounts);
  };

  const selectAccount = (index) => {
    if (index < 0 || index >= state.accounts.length) return;
    state.selectedAccountIndex = index;
    emit("account:selected", getCurrentAccount());
  };

  const setNetwork = (network) => {
    state.network = network;
    emit("network:changed", network);
  };

  const getCurrentAccount = () => state.accounts[state.selectedAccountIndex] || null;

  const getNetworks = () => DEFAULT_NETWORKS.slice();

  const loadTemplates = async () => {
    const paths = {
      home: "src/ui/home.html",
      activity: "src/ui/activity.html",
      settings: "src/ui/settings.html",
      sendModal: "src/ui/send.modal.html",
      receiveModal: "src/ui/receive.modal.html"
    };
    const entries = await Promise.all(
      Object.entries(paths).map(async ([k, p]) => {
        const res = await fetch(chrome.runtime.getURL(p));
        const html = await res.text();
        return [k, html];
      })
    );
    state.templates = Object.fromEntries(entries);
    emit("templates:loaded", null);
  };

  window.Arch = {
    on,
    off,
    emit,
    state,
    setRoute,
    setTheme,
    setCurrency,
    setAccounts,
    selectAccount,
    setNetwork,
    getCurrentAccount,
    getNetworks,
    loadTemplates
  };
})();


