/**
 * Stations, zone-based fares and local trip bookkeeping for the transit demo.
 *
 * Pure TS (no RN/Kit imports) except the trip store, which only touches
 * in-memory state — same pattern as lib/store.ts. Keeps fare math testable
 * under jest without touching NFC or the chain.
 *
 * NAMING: this is a "TfL-style transit proof of concept." It is not
 * affiliated with Transport for London, does not use the real TfL fare
 * model, and cannot operate real TfL or EMV readers. Station names and
 * zones below are illustrative only.
 */

export type Station = { id: string; name: string; zone: 1 | 2 | 3 };

export const STATIONS: readonly Station[] = [
  { id: "kgx", name: "King's Cross St. Pancras (demo)", zone: 1 },
  { id: "ldb", name: "London Bridge (demo)", zone: 1 },
  { id: "cwf", name: "Canary Wharf (demo)", zone: 2 },
  { id: "wim", name: "Wimbledon (demo)", zone: 3 },
  { id: "hth", name: "Heathrow (demo)", zone: 3 },
] as const;

export function findStation(id: string): Station | undefined {
  return STATIONS.find((s) => s.id === id);
}

/**
 * Lamports per SOL, so fares and transfers stay in integer lamports end to
 * end (no floating-point SOL arithmetic — see TRANSIT_INTEGRATION.md).
 */
export const LAMPORTS_PER_SOL = 1_000_000_000;

/**
 * Illustrative flat-per-zone-crossed fare table, in lamports. Devnet-scale
 * (hundredths of a cent of real SOL) so a demo trip doesn't drain a test
 * wallet. Not a real TfL fare.
 */
const BASE_FARE_LAMPORTS = 1_000_000; // 0.001 SOL
const PER_ZONE_LAMPORTS = 500_000; // 0.0005 SOL

/** Pure fare calculation: flat base + a step per zone boundary crossed. */
export function calcFareLamports(entryZone: Station["zone"], exitZone: Station["zone"]): number {
  const zonesCrossed = Math.abs(exitZone - entryZone);
  return BASE_FARE_LAMPORTS + zonesCrossed * PER_ZONE_LAMPORTS;
}

export function calcFare(entry: Station, exit: Station): number {
  return calcFareLamports(entry.zone, exit.zone);
}

export type TripStatus = "open" | "charged" | "paid" | "confirmed" | "failed";

export type Trip = {
  chargeId: string;
  rider: string;
  entryStationId: string;
  exitStationId?: string;
  lamports?: number;
  signature?: string;
  status: TripStatus;
  openedAt: number;
  closedAt?: number;
  error?: string;
};

/**
 * In-memory open-journey store, scoped to this validator device.
 *
 * LIMITATION (tracked in TRANSIT_INTEGRATION.md as a blocker): there is no
 * shared backend, so a rider can only tap out on the same physical validator
 * phone that recorded their tap-in, and a validator app restart loses every
 * open trip. Fine for a single-gate demo; not fine for a real deployment.
 *
 * Deliberately NOT SecureStore: trips hold no secret material (no keys, no
 * seeds), only public addresses and amounts, so there's nothing here that
 * benefits from Keystore-backed encryption — see lib/solana/wallet.ts for
 * what actually belongs there.
 */
function createTripStore() {
  const byRider = new Map<string, Trip>();
  const byChargeId = new Map<string, Trip>();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());

  return {
    openTrip(trip: Trip) {
      byRider.set(trip.rider, trip);
      byChargeId.set(trip.chargeId, trip);
      notify();
    },
    update(chargeId: string, patch: Partial<Trip>) {
      const trip = byChargeId.get(chargeId);
      if (!trip) return;
      Object.assign(trip, patch);
      notify();
    },
    findOpenByRider(rider: string): Trip | undefined {
      const trip = byRider.get(rider);
      return trip && trip.status === "open" ? trip : undefined;
    },
    get(chargeId: string): Trip | undefined {
      return byChargeId.get(chargeId);
    },
    all(): Trip[] {
      return Array.from(byChargeId.values()).sort((a, b) => b.openedAt - a.openedAt);
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export const tripStore = createTripStore();

export function newChargeId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
