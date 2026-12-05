// Hand a scanned/simulated Solana Pay URL to the Pay screen without going
// through the router (expo-router decodes the whole deep link before splitting
// the query, which mangles a nested solana: URL).
let pending: string | null = null;

export function setPendingPayUrl(url: string) {
  pending = url;
}

export function takePendingPayUrl(): string | null {
  const url = pending;
  pending = null;
  return url;
}
