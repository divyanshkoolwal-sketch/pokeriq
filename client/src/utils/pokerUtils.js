export function formatPosition(pos) {
  if (!pos && pos !== 0) return '';
  const positions = {
    0: 'BTN',
    1: 'SB',
    2: 'BB',
    3: 'UTG',
    4: 'UTG+1',
    5: 'MP',
    6: 'MP+1',
    7: 'HJ',
    8: 'CO',
    btn: 'BTN',
    sb: 'SB',
    bb: 'BB',
    utg: 'UTG',
    'utg+1': 'UTG+1',
    mp: 'MP',
    hj: 'HJ',
    co: 'CO',
    lj: 'LJ',
  };
  const key = typeof pos === 'string' ? pos.toLowerCase() : pos;
  return positions[key] || String(pos).toUpperCase();
}

export function calculatePotOdds(callAmount, pot) {
  if (!callAmount || callAmount <= 0) return 'N/A';
  const totalPot = pot + callAmount;
  const ratio = totalPot / callAmount;
  return `${ratio.toFixed(2)}:1`;
}

export function formatXRP(drops) {
  if (drops === null || drops === undefined) return '0 XRP';
  const xrp = parseInt(drops, 10) / 1_000_000;
  return `${xrp.toFixed(1)} XRP`;
}

export function truncateAddress(addr) {
  if (!addr) return '';
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 5)}...${addr.slice(-4)}`;
}

export function getCardSymbol(suit) {
  const symbols = {
    spades: '♠',
    hearts: '♥',
    diamonds: '♦',
    clubs: '♣',
    s: '♠',
    h: '♥',
    d: '♦',
    c: '♣',
  };
  return symbols[suit?.toLowerCase()] || '?';
}

export function getSuitColor(suit) {
  const red = ['hearts', 'diamonds', 'h', 'd'];
  return red.includes(suit?.toLowerCase()) ? '#DC2626' : '#1F2937';
}

export function formatStack(chips) {
  if (chips === null || chips === undefined) return '0';
  if (chips >= 1000000) return `${(chips / 1000000).toFixed(1)}M`;
  if (chips >= 1000) return `${(chips / 1000).toFixed(1)}K`;
  return String(chips);
}

export function formatEV(ev) {
  if (ev === null || ev === undefined) return '0.0 BB';
  const sign = ev >= 0 ? '+' : '';
  return `${sign}${ev.toFixed(1)} BB`;
}

export function getPositionLabel(index, totalSeats, dealerIndex) {
  const seatCount = totalSeats || 9;
  const relPos = ((index - dealerIndex) % seatCount + seatCount) % seatCount;
  const labels = ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'MP', 'MP+1', 'HJ', 'CO'];
  return labels[relPos] || `S${index}`;
}

export function parseCard(cardStr) {
  if (!cardStr) return { rank: '?', suit: 'spades' };

  // Handle object format: {rank: "J", suit: "spades"}
  if (typeof cardStr === 'object' && cardStr !== null) {
    return {
      rank: cardStr.rank || '?',
      suit: (cardStr.suit || 'spades').toLowerCase(),
    };
  }

  const str = String(cardStr).trim();

  const suitMap = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };

  // Format: "As", "Kh", "Td", "2c" etc
  if (str.length === 2) {
    const rank = str[0].toUpperCase();
    const suit = suitMap[str[1].toLowerCase()] || 'spades';
    return { rank: rank === 'T' ? '10' : rank, suit };
  }

  // Format: "10s", "10h" etc (3 char with numeric 10)
  if (str.length === 3 && str.startsWith('10')) {
    const suit = suitMap[str[2].toLowerCase()] || 'spades';
    return { rank: '10', suit };
  }

  // Format: "Ace of Spades" or "A spades"
  if (str.includes(' ')) {
    const parts = str.split(' ');
    return { rank: parts[0], suit: parts[parts.length - 1].toLowerCase() };
  }

  return { rank: str, suit: 'spades' };
}
