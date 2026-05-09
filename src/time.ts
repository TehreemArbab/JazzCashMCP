export function formatJazzCashDateTime(date: Date): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return (
    date.getFullYear().toString() +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

export function defaultTxnRefNo(now: Date = new Date()): string {
  return "T" + formatJazzCashDateTime(now);
}

export function defaultExpiry(now: Date = new Date(), daysAhead = 1): string {
  const expiry = new Date(now);
  expiry.setDate(expiry.getDate() + daysAhead);
  return formatJazzCashDateTime(expiry);
}
