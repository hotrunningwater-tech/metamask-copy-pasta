/**
 * chain.fake.js
 * Fake chain adapter. Deterministic data, no real RPC.
 * Also logs activity for DoubleWallet stubs and txs.
 */
(function () {
  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function fmt(n) {
    return (Math.round(n * 100) / 100).toFixed(2);
  }

  async function getBalance(address) {
    const h = hashStr(address);
    const tkn = (h % 5000) / 100 + 0.01; // 0.01 - 50.00
    const gas = ((h >> 3) % 2000) / 100; // 0.00 - 20.00
    return {
      total: fmt(tkn + gas),
      assets: [
        { symbol: "FAKE", amount: fmt(tkn) },
        { symbol: "GAS", amount: fmt(gas) }
      ]
    };
  }

  function randomTxHash(seed = Date.now()) {
    const n = (seed ^ (Math.random() * 1e9)) >>> 0;
    return "0x" + n.toString(16).padStart(8, "0") + Math.random().toString(16).slice(2, 10);
    // short-ish for demo
  }

  async function sendTx({ from, to, amount, network }) {
    const bal = await getBalance(from);
    const available = parseFloat(bal.assets[0].amount);
    const amt = parseFloat(amount || "0");
    const likelyOk = amt > 0 && amt <= available;
    const success = likelyOk ? Math.random() > 0.05 : false; // fail if insufficient, else 95% ok
    const status = success ? "ok" : "fail";
    const txHash = randomTxHash();

    await Storage.pushActivity({
      type: "tx",
      title: success ? "Send success" : "Send failed",
      status,
      meta: { from, to, amount: fmt(amt), networkId: network.id, txHash }
    });

    return { txHash, status };
  }

  async function switchNetwork(id) {
    const n = Arch.getNetworks().find((n) => n.id === id) || Arch.getNetworks()[0];
    return { id: n.id, name: n.name };
  }

  function getAddress() {
    const acc = Arch.getCurrentAccount();
    return acc ? acc.address : null;
  }

  // --- DoubleWallet stubs (all log activity) ---
  async function linkSmallVault(small, vault) {
    const txHash = randomTxHash();
    await Storage.pushActivity({
      type: "doublewallet",
      title: "Linked Small↔Vault (fake)",
      status: "ok",
      meta: { small, vault, txHash }
    });
    return { ok: true, txHash };
  }

  async function sweepToVault(threshold) {
    const txHash = randomTxHash();
    await Storage.pushActivity({
      type: "doublewallet",
      title: "Sweep to Vault (fake)",
      status: "ok",
      meta: { threshold, txHash }
    });
    return { ok: true, txHash };
  }

  async function topUpToSmall(amount) {
    const txHash = randomTxHash();
    await Storage.pushActivity({
      type: "doublewallet",
      title: "Top up Small (fake)",
      status: "ok",
      meta: { amount, txHash }
    });
    return { ok: true, txHash };
  }

  async function pingTransfer(to, amount) {
    const txHash = randomTxHash();
    await Storage.pushActivity({
      type: "doublewallet",
      title: "Ping Transfer (fake)",
      status: "ok",
      meta: { to, amount, txHash }
    });
    return { ok: true, txHash };
  }

  window.Chain = {
    getBalance,
    sendTx,
    switchNetwork,
    getAddress,
    linkSmallVault,
    sweepToVault,
    topUpToSmall,
    pingTransfer
  };
})();


