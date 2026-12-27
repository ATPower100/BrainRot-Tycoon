const NAMED = ['', 'K', 'M', 'B', 'T'];

/** 0 -> '', 1 -> K ... 4 -> T, 5 -> aa, 6 -> ab ... 31 -> ba */
function suffix(tier: number): string {
  if (tier < NAMED.length) return NAMED[tier];
  const n = tier - NAMED.length;
  return String.fromCharCode(97 + Math.floor(n / 26), 97 + (n % 26));
}

/**
 * Formats 1500 as 1.5K. Rounds down by default so a balance never looks bigger
 * than it is; pass 'up' for prices so they never look cheaper than they are.
 */
export function formatNumber(value: number, round: 'down' | 'up' = 'down'): string {
  if (!Number.isFinite(value)) return '∞';
  if (value < 0) return '-' + formatNumber(-value, round === 'up' ? 'down' : 'up');
  const snap = (n: number) => (round === 'up' ? Math.ceil(n - 1e-9) : Math.floor(n + 1e-9));

  if (value < 1000) {
    const small = value < 10 ? snap(value * 10) / 10 : snap(value);
    if (small < 1000) return String(small);
  }
  let tier = Math.max(1, Math.floor(Math.log10(value) / 3));
  let scaled = value / 10 ** (tier * 3);
  if (scaled < 1 && tier > 1) scaled = value / 10 ** (--tier * 3);
  let tenths = snap(scaled * 10);
  if (tenths >= 10000) {
    tier++;
    tenths = 10;
  }
  return (tenths / 10).toFixed(1) + suffix(tier);
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m}m ${s % 60}s` : `${m}m`;
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 60)}h`;
}
