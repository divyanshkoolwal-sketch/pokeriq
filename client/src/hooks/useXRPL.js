import { useEffect, useState, useRef } from 'react';

const TESTNET_WSS = 'wss://s.altnet.rippletest.net:51233';
const FAUCET_URL = 'https://faucet.altnet.rippletest.net/accounts';
const LS_SEED_KEY = 'pokeriq_xrpl_seed';
const LS_ADDR_KEY = 'pokeriq_xrpl_address';

export default function useXRPL() {
  const [wallet, setWallet] = useState(null);
  const [balance, setBalance] = useState(null);
  const [address, setAddress] = useState(() => localStorage.getItem(LS_ADDR_KEY) || null);
  const [loading, setLoading] = useState(true);
  const clientRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    let xrplLib = null;

    async function init() {
      try {
        xrplLib = await import('xrpl');
        const { Client, Wallet } = xrplLib;

        const existingSeed = localStorage.getItem(LS_SEED_KEY);
        let w;

        if (existingSeed) {
          w = Wallet.fromSeed(existingSeed);
        } else {
          // Generate new wallet and fund via faucet
          w = Wallet.generate();
          localStorage.setItem(LS_SEED_KEY, w.seed);
          localStorage.setItem(LS_ADDR_KEY, w.address);

          // Fund from faucet (fire and forget, may fail)
          try {
            const res = await fetch(FAUCET_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ destination: w.address }),
            });
            if (!res.ok) console.warn('[XRPL] Faucet funding failed:', res.status);
          } catch (e) {
            console.warn('[XRPL] Faucet request failed:', e.message);
          }
        }

        if (!mountedRef.current) return;
        setWallet(w);
        setAddress(w.address);
        localStorage.setItem(LS_ADDR_KEY, w.address);

        // Connect client and fetch balance
        const client = new Client(TESTNET_WSS);
        clientRef.current = client;

        try {
          await client.connect();
          if (!mountedRef.current) return;

          const accountInfo = await client.request({
            command: 'account_info',
            account: w.address,
            ledger_index: 'validated',
          });

          const drops = accountInfo.result.account_data.Balance;
          const xrp = parseInt(drops, 10) / 1_000_000;
          if (mountedRef.current) setBalance(xrp.toFixed(2));
        } catch (e) {
          // Account may not be funded yet
          if (mountedRef.current) setBalance('0.00');
        }
      } catch (e) {
        console.error('[XRPL] Init error:', e.message);
        // Fallback: create a mock wallet object
        if (mountedRef.current) {
          const mockAddress = localStorage.getItem(LS_ADDR_KEY) || 'rNotConnected';
          setAddress(mockAddress);
          setBalance('0.00');
        }
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    }

    init();

    return () => {
      mountedRef.current = false;
      if (clientRef.current) {
        clientRef.current.disconnect().catch(() => {});
        clientRef.current = null;
      }
    };
  }, []);

  const refreshBalance = async () => {
    if (!wallet || !clientRef.current) return;
    try {
      if (!clientRef.current.isConnected()) await clientRef.current.connect();
      const accountInfo = await clientRef.current.request({
        command: 'account_info',
        account: wallet.address,
        ledger_index: 'validated',
      });
      const drops = accountInfo.result.account_data.Balance;
      const xrp = parseInt(drops, 10) / 1_000_000;
      setBalance(xrp.toFixed(2));
    } catch (e) {
      console.warn('[XRPL] Balance refresh failed:', e.message);
    }
  };

  const fundFromFaucet = async () => {
    if (!address) return;
    setLoading(true);
    try {
      const res = await fetch(FAUCET_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination: address }),
      });
      if (res.ok) {
        // Wait a few seconds then refresh balance
        setTimeout(refreshBalance, 5000);
      }
    } catch (e) {
      console.warn('[XRPL] Faucet failed:', e.message);
    } finally {
      setLoading(false);
    }
  };

  return { wallet, balance, address, loading, refreshBalance, fundFromFaucet };
}
