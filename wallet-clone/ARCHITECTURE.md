# Architecture (1 page)

## Overview

This MV3 extension is a wallet UI shell with fake blockchain logic. It mimics common wallet flows (Home, Activity, Settings, Send/Receive, Network switch) and includes DoubleWallet placeholders (link, sweep, top up, ping). There is no real seed, no real RPC, no injection in this phase.

```
/wallet-clone
  manifest.json
  /src
    /popup        # popup UI shell (HTML/CSS/JS)
    /ui           # HTML partials + shared CSS tokens
    /adapters     # storage + fake chain adapters
    background.js # MV3 service worker (minimal)
    arch.js       # event bus + app state + template loader
  /assets/icons   # local icons required by MV3
```

## MV3 plumbing

* manifest.json: MV3, "permissions": ["storage"], popup at `src/popup/index.html`, background service worker at `src/background.js`, local icons only.
* background.js: no dApp provider. Logs lifecycle and replies to a simple PING.

## UI vs Logic

* Popup: `index.html` builds the shell (header chips, tabs, sections). `popup.css` + `ui/common.css` ensure a stable 380×560 viewport without overflow. `popup.js` wires events, keyboard flows, modals, network/account menus, and toasts.
* Templates: `ui/*.html` are HTML partials fetched at boot by `arch.js` (`Arch.loadTemplates()`).
* Tokens: `ui/common.css` exposes CSS variables for theming (colors, radii, borders). Light/dark themes via root class.

## State & Events

* arch.js provides:
  * `Arch.on/emit` simple pub/sub bus.
  * `Arch.state` with `route/theme/currency/network/accounts/selectedAccountIndex/templates`.
  * `Arch.getNetworks()` returns the fake networks list.
  * `Arch.loadTemplates()` fetches partials once.
* Header chips: account & network menus are keyboard-accessible; switching emits events; focus returns to trigger; Esc closes modals.

## Adapters

* storage.chrome.js wraps `chrome.storage.local` with:
  * `getSettings()/saveSettings(partial)` – theme & currency (and network id reserved).
  * `getActivity()/pushActivity(item)` – append-most-recent first.
  * `getAccounts()/setAccounts(list)` – initialized with two fake accounts.
* chain.fake.js is the only chain surface the UI touches:
  * `getBalance(address)` – deterministic fake totals/assets.
  * `sendTx({from,to,amount,network})` – returns `{txHash,status}` and logs Activity.
  * `switchNetwork(id)` – returns selected `{id,name}` (UI pushes Activity).
  * `getAddress()` – current fake address from `Arch`.
  * DoubleWallet stubs: `linkSmallVault`, `sweepToVault`, `topUpToSmall`, `pingTransfer` – all log Activity.

## Later swap

When moving to a testnet:
* Add `adapters/chain.real.ts` (or `.js`) implementing the same function names.
* Flip imports in `index.html` (or use a build flag) without touching UI.
* Replace DoubleWallet stubs with contract calls; UX remains.

## Accessibility & Acceptance

* Popup size: 380×560 target; content scrolls, no overflow.
* Tabs as ARIA tabs; sections have `role="tabpanel"`.
* Modals have `role="dialog"`, Esc closes, and focus returns to the trigger.
* Settings persist via `chrome.storage`.
* Send/Receive/Network flows update Activity.
* DoubleWallet buttons call stubs and report fake toasts.


