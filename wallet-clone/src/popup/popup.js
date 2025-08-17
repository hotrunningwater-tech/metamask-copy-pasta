/**
 * popup.js
 * Boot -> load settings, accounts, templates -> render -> attach handlers
 */

(async function () {
  const qs = (s, el = document) => el.querySelector(s);
  const qsa = (s, el = document) => Array.from(el.querySelectorAll(s));

  const el = {
    app: qs("#app"),
    sectionHome: qs("#section-home"),
    sectionActivity: qs("#section-activity"),
    sectionSettings: qs("#section-settings"),
    tabHome: qs("#tab-home"),
    tabActivity: qs("#tab-activity"),
    tabSettings: qs("#tab-settings"),
    accountChip: qs("#account-chip"),
    accountChipLabel: qs("#account-chip-label"),
    networkChip: qs("#network-chip"),
    networkChipLabel: qs("#network-chip-label"),
    accountMenu: qs("#account-menu"),
    networkMenu: qs("#network-menu"),
    copyAddress: qs("#copy-address"),
    toastRoot: qs("#toast"),
    modalBackdrop: qs("#modal-backdrop"),
    modalRoot: qs("#modal-root")
  };

  // ---- Boot sequence
  const settings = await Storage.getSettings();
  if (settings.theme === "light") {
    document.documentElement.classList.remove("theme-dark");
    document.documentElement.classList.add("theme-light");
  } else {
    document.documentElement.classList.remove("theme-light");
    document.documentElement.classList.add("theme-dark");
  }
  Arch.setTheme(settings.theme);
  Arch.setCurrency(settings.currency);

  const accounts = await Storage.getAccounts();
  Arch.setAccounts(accounts);
  Arch.selectAccount(0);

  await Arch.loadTemplates();
  // Render initial sections
  el.sectionHome.innerHTML = Arch.state.templates.home;
  el.sectionActivity.innerHTML = Arch.state.templates.activity;
  el.sectionSettings.innerHTML = Arch.state.templates.settings;

  // Populate header
  refreshHeader();
  buildAccountMenu();
  buildNetworkMenu();

  // Wire header interactions
  el.accountChip.addEventListener("click", () => toggleMenu(el.accountMenu, el.accountChip));
  el.accountChip.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleMenu(el.accountMenu, el.accountChip);
    }
  });

  el.networkChip.addEventListener("click", () => toggleMenu(el.networkMenu, el.networkChip));
  el.networkChip.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleMenu(el.networkMenu, el.networkChip);
    }
  });

  el.copyAddress.addEventListener("click", async () => {
    const addr = Arch.getCurrentAccount().address;
    try {
      await navigator.clipboard.writeText(addr);
      toast("Address copied");
      await Storage.pushActivity({ type: "receive", title: "Address copied", status: "ok", meta: { address: addr } });
      refreshActivity();
    } catch {
      toast("Clipboard not available");
    }
  });

  // Tabs
  [
    [el.tabHome, "home", el.sectionHome],
    [el.tabActivity, "activity", el.sectionActivity],
    [el.tabSettings, "settings", el.sectionSettings]
  ].forEach(([tab, route, panel]) => {
    tab.addEventListener("click", () => {
      switchTab(route);
      tab.focus();
    });
  });

  // Home events (after innerHTML)
  wireHome();

  // Settings events
  wireSettings();

  // Activity initial render
  refreshActivity();

  // Load balances for home
  await refreshHomeBalance();

  // Esc closes modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && el.modalBackdrop.getAttribute("aria-hidden") === "false") {
      closeModal();
    }
  });

  // Click-away closes open menus
  document.addEventListener("click", (e) => {
    const t = e.target;
    const clickedAccountTrigger = t === el.accountChip || el.accountChip.contains(t);
    const clickedNetworkTrigger = t === el.networkChip || el.networkChip.contains(t);
    const clickedAccountMenu = t === el.accountMenu || el.accountMenu.contains(t);
    const clickedNetworkMenu = t === el.networkMenu || el.networkMenu.contains(t);
    if (!clickedAccountTrigger && !clickedAccountMenu) {
      el.accountMenu.dataset.open = "false";
      el.accountChip.setAttribute("aria-expanded", "false");
    }
    if (!clickedNetworkTrigger && !clickedNetworkMenu) {
      el.networkMenu.dataset.open = "false";
      el.networkChip.setAttribute("aria-expanded", "false");
    }
  });

  // ---- Functions
  function refreshHeader() {
    const acc = Arch.getCurrentAccount();
    const label = acc ? `${acc.name} • ${shorten(acc.address)}` : "—";
    el.accountChipLabel.textContent = label;
    el.networkChipLabel.textContent = Arch.state.network.name;
    el.accountChip.setAttribute("aria-expanded", "false");
    el.networkChip.setAttribute("aria-expanded", "false");
    el.accountMenu.dataset.open = "false";
    el.networkMenu.dataset.open = "false";
  }

  function buildAccountMenu() {
    const frag = document.createDocumentFragment();
    Arch.state.accounts.forEach((a, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = `${a.name} (${shorten(a.address)})`;
      b.setAttribute("role", "menuitem");
      b.addEventListener("click", () => {
        Arch.selectAccount(i);
        // Directly refresh to ensure header updates immediately
        refreshHeader();
        refreshHomeBalance();
        el.accountMenu.dataset.open = "false";
        el.accountChip.setAttribute("aria-expanded", "false");
        el.accountChip.focus();
      });
      frag.appendChild(b);
    });
    el.accountMenu.innerHTML = "";
    el.accountMenu.appendChild(frag);
  }

  function buildNetworkMenu() {
    const frag = document.createDocumentFragment();
    Arch.getNetworks().forEach((n) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = n.name;
      b.setAttribute("role", "menuitem");
      b.addEventListener("click", async () => {
        const next = await Chain.switchNetwork(n.id);
        Arch.setNetwork(next);
        // Directly refresh to ensure header updates immediately
        refreshHeader();
        await refreshHomeBalance();
        toast(`Switched to ${next.name}`);
        await Storage.pushActivity({ type: "network", title: "Network switched", status: "ok", meta: { networkId: next.id, name: next.name } });
        refreshActivity();
        el.networkMenu.dataset.open = "false";
        el.networkChip.setAttribute("aria-expanded", "false");
        el.networkChip.focus();
      });
      frag.appendChild(b);
    });
    el.networkMenu.innerHTML = "";
    el.networkMenu.appendChild(frag);
  }

  function toggleMenu(menuEl, trigger) {
    const willOpen = menuEl.dataset.open !== "true";
    if (willOpen) {
      // Open then position within bounds
      menuEl.dataset.open = "true";
      trigger.setAttribute("aria-expanded", "true");
      // temporarily hide for measurement
      const prevVis = menuEl.style.visibility;
      menuEl.style.visibility = "hidden";
      // Compute desired position relative to viewport (position: fixed)
      const trigRect = trigger.getBoundingClientRect();
      const menuWidth = menuEl.offsetWidth || 200;
      const menuHeight = menuEl.offsetHeight || 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // Place below trigger initially
      let left = trigRect.left;
      let top = trigRect.bottom + 4;
      // Clamp horizontally
      if (left + menuWidth > vw - 8) left = Math.max(8, trigRect.right - menuWidth);
      if (left < 8) left = 8;
      // Clamp vertically
      if (top + menuHeight > vh - 8) top = Math.max(8, vh - menuHeight - 8);
      if (top < 8) top = 8;
      menuEl.style.left = `${left}px`;
      menuEl.style.top = `${top}px`;
      menuEl.style.visibility = prevVis || "";
      // Focus first item
      const first = menuEl.querySelector("button");
      first && first.focus();
    } else {
      menuEl.dataset.open = "false";
      trigger.setAttribute("aria-expanded", "false");
      trigger.focus();
    }
  }

  function switchTab(route) {
    Arch.setRoute(route);
    const map = {
      home: [el.tabHome, el.sectionHome],
      activity: [el.tabActivity, el.sectionActivity],
      settings: [el.tabSettings, el.sectionSettings]
    };
    Object.entries(map).forEach(([r, [tab, panel]]) => {
      const active = r === route;
      tab.setAttribute("aria-selected", String(active));
      panel.setAttribute("aria-hidden", String(!active));
    });
  }

  async function refreshHomeBalance() {
    const acc = Arch.getCurrentAccount();
    if (!acc) return;
    const bal = await Chain.getBalance(acc.address);
    const total = qsa("#total-balance", el.sectionHome)[0];
    const tkn = qsa("#asset-tkn", el.sectionHome)[0];
    const gas = qsa("#asset-gas", el.sectionHome)[0];
    total.textContent = `${bal.total} ${Arch.state.currency}`;
    tkn.textContent = `${bal.assets[0].amount} FAKE`;
    gas.textContent = `${bal.assets[1].amount} GAS`;
  }

  function wireHome() {
    const btnSend = qs("#btn-send", el.sectionHome);
    const btnReceive = qs("#btn-receive", el.sectionHome);

    btnSend.addEventListener("click", () => openSendModal(btnSend));
    btnReceive.addEventListener("click", () => openReceiveModal(btnReceive));

    // DoubleWallet buttons
    qs("#dw-link", el.sectionHome).addEventListener("click", async () => {
      await Chain.linkSmallVault(Arch.getCurrentAccount().address, "0xFAKEVAULT000000000000000000000000000000");
      toast("Linked Small↔Vault (fake)");
      refreshActivity();
    });
    qs("#dw-sweep", el.sectionHome).addEventListener("click", async () => {
      await Chain.sweepToVault("1.00");
      toast("Sweep to Vault triggered (fake)");
      refreshActivity();
    });
    qs("#dw-topup", el.sectionHome).addEventListener("click", async () => {
      await Chain.topUpToSmall("2.50");
      toast("Top up Small triggered (fake)");
      refreshActivity();
    });
    qs("#dw-ping", el.sectionHome).addEventListener("click", async () => {
      await Chain.pingTransfer("0xF00F00F00F00F00F00F00F00F00F00F00F00F00F", "0.42");
      toast("Ping transfer sent (fake)");
      refreshActivity();
    });
  }

  function wireSettings() {
    const themeSel = qs("#set-theme", el.sectionSettings);
    const currSel = qs("#set-currency", el.sectionSettings);

    // hydrate
    themeSel.value = Arch.state.theme;
    currSel.value = Arch.state.currency;

    themeSel.addEventListener("change", async () => {
      const next = themeSel.value;
      await Storage.saveSettings({ theme: next });
      Arch.setTheme(next);
      if (next === "light") {
        document.documentElement.classList.remove("theme-dark");
        document.documentElement.classList.add("theme-light");
      } else {
        document.documentElement.classList.remove("theme-light");
        document.documentElement.classList.add("theme-dark");
      }
      toast("Theme saved");
    });

    currSel.addEventListener("change", async () => {
      const next = currSel.value;
      await Storage.saveSettings({ currency: next });
      Arch.setCurrency(next);
      toast("Currency saved");
      await refreshHomeBalance();
    });
  }

  async function refreshActivity() {
    const list = await Storage.getActivity();
    const root = qs("#activity-list", el.sectionActivity);
    root.innerHTML = "";
    list.forEach((item) => {
      const div = document.createElement("div");
      div.className = "activity-item";
      const right = document.createElement("div");
      const tag = document.createElement("span");
      tag.className = `tag ${item.status === "ok" ? "ok" : item.status === "fail" ? "fail" : ""}`;
      tag.textContent = item.status || "";
      right.appendChild(tag);

      const left = document.createElement("div");
      left.innerHTML = `<div style="font-weight:600;">${item.title}</div><div style=\"opacity:.7; font-size:12px;\">${new Date(item.ts).toLocaleString()}</div>`;
      div.appendChild(left);
      div.appendChild(right);
      root.appendChild(div);
    });
  }

  // ----- Modals
  let lastFocused = null;

  function openBackdrop() {
    el.modalBackdrop.setAttribute("aria-hidden", "false");
  }
  function closeBackdrop() {
    el.modalBackdrop.setAttribute("aria-hidden", "true");
    el.modalRoot.innerHTML = "";
  }

  function closeModal() {
    closeBackdrop();
    lastFocused && lastFocused.focus();
    lastFocused = null;
  }

  async function openSendModal(triggerEl) {
    lastFocused = triggerEl;
    openBackdrop();
    el.modalRoot.innerHTML = Arch.state.templates.sendModal;
    const modal = el.modalRoot.querySelector(".modal");

    const step1 = modal.querySelector("#send-step1");
    const step2 = modal.querySelector("#send-step2");
    const step3 = modal.querySelector("#send-step3");
    const revFrom = modal.querySelector("#rev-from");
    const revTo = modal.querySelector("#rev-to");
    const revAmt = modal.querySelector("#rev-amt");
    const resRow = modal.querySelector("#send-result");
    const resHash = modal.querySelector("#send-hash");
    const inputTo = modal.querySelector("#send-to");
    inputTo.focus();

    modal.addEventListener("click", (e) => {
      if (e.target.dataset.action === "close") closeModal();
      if (e.target.dataset.action === "back") {
        step2.style.display = "none";
        step1.style.display = "";
        inputTo.focus();
      }
      if (e.target.dataset.action === "reject") {
        step2.style.display = "none";
        step3.style.display = "";
        resRow.children[1].textContent = "Rejected";
      }
      if (e.target.dataset.action === "done") {
        closeModal();
      }
      if (e.target.dataset.action === "confirm") {
        (async () => {
          const acc = Arch.getCurrentAccount();
          const to = revTo.textContent;
          const amount = revAmt.textContent.replace(/[^\d.]/g, "");
          const result = await Chain.sendTx({ from: acc.address, to, amount, network: Arch.state.network });
          resRow.children[1].textContent = result.status === "ok" ? "Success" : "Failed";
          resHash.textContent = result.txHash;
          step2.style.display = "none";
          step3.style.display = "";
          refreshActivity();
          toast(result.status === "ok" ? "Transaction confirmed" : "Transaction failed");
        })();
      }
    });

    step1.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(step1);
      const to = String(data.get("to") || "").trim();
      const amount = String(data.get("amount") || "").trim();
      if (!to || !amount) return;
      const acc = Arch.getCurrentAccount();
      revFrom.textContent = shorten(acc.address);
      revTo.textContent = to;
      revAmt.textContent = `${amount} FAKE`;
      step1.style.display = "none";
      step2.style.display = "";
      modal.querySelector('[data-action="confirm"]').focus();
    });
  }

  async function openReceiveModal(triggerEl) {
    lastFocused = triggerEl;
    openBackdrop();
    el.modalRoot.innerHTML = Arch.state.templates.receiveModal;
    const modal = el.modalRoot.querySelector(".modal");
    const addr = Arch.getCurrentAccount().address;
    modal.querySelector("#recv-address").textContent = addr;

    // fake QR: draw simple canvas blocks derived from address
    const qrDiv = modal.querySelector("#recv-qr");
    drawFakeQR(qrDiv, addr);

    modal.addEventListener("click", async (e) => {
      if (e.target.dataset.action === "close") {
        closeModal();
      }
      if (e.target.dataset.action === "copy") {
        try {
          await navigator.clipboard.writeText(addr);
          toast("Address copied");
          await Storage.pushActivity({ type: "receive", title: "Address copied", status: "ok", meta: { address: addr } });
          refreshActivity();
        } catch {
          toast("Clipboard not available");
        }
        closeModal();
      }
    });

    // focus the Copy button first
    modal.querySelector('[data-action="copy"]').focus();
  }

  function drawFakeQR(container, seedStr) {
    const size = 140, cells = 14, cell = size / cells;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--bg-soft");
    ctx.fillRect(0, 0, size, size);
    let rnd = 0;
    for (let i = 0; i < seedStr.length; i++) rnd = (rnd * 1103515245 + seedStr.charCodeAt(i) + 12345) & 0x7fffffff;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        rnd = (rnd * 1103515245 + 12345) & 0x7fffffff;
        if ((rnd >>> 28) % 2 === 0) {
          ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--border");
          ctx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell - 1), Math.ceil(cell - 1));
        }
      }
    }
    container.innerHTML = "";
    container.appendChild(canvas);
  }

  // ---- Utilities
  function shorten(addr) {
    return addr ? addr.slice(0, 6) + "…" + addr.slice(-4) : "";
  }

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    el.toastRoot.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }
})();


