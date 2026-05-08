import { Client, Wallet, xrpToDrops, dropsToXrp } from 'xrpl';

const XRPL_WSS = 'wss://s.altnet.rippletest.net:51233';

/**
 * Helper: create a connected XRPL client, run callback, disconnect.
 */
async function withClient(fn) {
  const client = new Client(XRPL_WSS);
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.disconnect();
  }
}

/**
 * Generate a new XRPL testnet wallet and fund it via the faucet.
 * @returns {{ address: string, seed: string, balance: string }}
 */
export async function generateWallet() {
  return withClient(async (client) => {
    const { wallet, balance } = await client.fundWallet();
    return {
      address: wallet.address,
      seed: wallet.seed,
      classicAddress: wallet.classicAddress,
      balance: String(balance),
    };
  });
}

/**
 * Create a session escrow wallet and return its details.
 * In testnet we simply generate a funded wallet that acts as escrow.
 * The buyInAmount is in XRP.
 * @returns {{ address: string, seed: string, expectedPool: number }}
 */
export async function createEscrow(sessionWallet, buyInAmount, numPlayers) {
  return withClient(async (client) => {
    // Generate a fresh escrow wallet
    const { wallet } = await client.fundWallet();

    const expectedPool = buyInAmount * numPlayers;
    console.log(
      `[xrplService] Escrow wallet created: ${wallet.address} | Expected pool: ${expectedPool} XRP`
    );

    return {
      address: wallet.address,
      seed: wallet.seed,
      expectedPool,
      numPlayers,
      buyInAmount,
    };
  });
}

/**
 * Distribute prizes from escrow wallet to winners.
 * winners: [{ address: string, amount: number }]  (amounts in XRP drops)
 *
 * Default prize split if not specified: 50/30/20
 * @returns {string[]} Array of transaction hashes
 */
export async function distributePrizes(escrowWallet, winners) {
  return withClient(async (client) => {
    const wallet = Wallet.fromSeed(escrowWallet.seed);
    const txHashes = [];

    for (const winner of winners) {
      if (!winner.address || !winner.amount) continue;

      // amount expected in XRP; convert to drops
      const amountDrops = xrpToDrops(String(winner.amount));

      const tx = {
        TransactionType: 'Payment',
        Account: wallet.address,
        Destination: winner.address,
        Amount: amountDrops,
      };

      try {
        const result = await client.submitAndWait(tx, { wallet });
        const hash = result.result?.hash || result.result?.transaction?.hash;
        console.log(
          `[xrplService] Sent ${winner.amount} XRP to ${winner.address} | tx: ${hash}`
        );
        txHashes.push({
          address: winner.address,
          amount: winner.amount,
          txHash: hash,
          status: result.result?.meta?.TransactionResult || 'submitted',
        });
      } catch (err) {
        console.error(
          `[xrplService] Payment failed to ${winner.address}:`,
          err.message
        );
        txHashes.push({
          address: winner.address,
          amount: winner.amount,
          txHash: null,
          status: 'failed',
          error: err.message,
        });
      }
    }

    return txHashes;
  });
}

/**
 * Get XRP balance for an address on testnet.
 * @returns {string} Balance in XRP
 */
export async function getBalance(address) {
  return withClient(async (client) => {
    try {
      const accountInfo = await client.request({
        command: 'account_info',
        account: address,
        ledger_index: 'validated',
      });
      const drops = accountInfo.result.account_data.Balance;
      return dropsToXrp(drops);
    } catch (err) {
      if (err.message?.includes('actNotFound') || err.data?.error === 'actNotFound') {
        return '0';
      }
      throw err;
    }
  });
}

/**
 * Calculate prize distribution using 50/30/20 split.
 * @param {number} totalPool - Total prize pool in XRP
 * @param {Array<{address: string, alias: string}>} rankedPlayers - Players sorted by rank (1st = index 0)
 * @returns {Array<{address: string, amount: number, alias: string, place: number}>}
 */
export function calculatePrizeDistribution(totalPool, rankedPlayers) {
  const splits = [0.5, 0.3, 0.2];
  const prizes = [];

  for (let i = 0; i < Math.min(rankedPlayers.length, splits.length); i++) {
    const player = rankedPlayers[i];
    if (!player.address && !player.walletAddress) continue;

    prizes.push({
      address: player.address || player.walletAddress,
      alias: player.alias,
      amount: parseFloat((totalPool * splits[i]).toFixed(6)),
      place: i + 1,
    });
  }

  return prizes;
}
