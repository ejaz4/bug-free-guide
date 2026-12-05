import "react-native-get-random-values";
import { STATIONS, calcFare, calcFareLamports, findStation, newChargeId, tripStore } from "../transit";

describe("calcFareLamports", () => {
  it("charges only the base fare within one zone", () => {
    expect(calcFareLamports(1, 1)).toBe(1_000_000);
  });

  it("adds a step per zone crossed, symmetrically", () => {
    expect(calcFareLamports(1, 3)).toBe(calcFareLamports(3, 1));
    expect(calcFareLamports(1, 3)).toBe(1_000_000 + 2 * 500_000);
  });
});

describe("calcFare", () => {
  it("matches calcFareLamports for real stations", () => {
    const kgx = findStation("kgx")!;
    const hth = findStation("hth")!;
    expect(calcFare(kgx, hth)).toBe(calcFareLamports(kgx.zone, hth.zone));
  });
});

describe("STATIONS", () => {
  it("has unique ids", () => {
    const ids = STATIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("tripStore", () => {
  it("tracks exactly one open trip per rider", () => {
    const rider = "rider-" + newChargeId();
    expect(tripStore.findOpenByRider(rider)).toBeUndefined();

    const chargeId = newChargeId();
    tripStore.openTrip({ chargeId, rider, entryStationId: "kgx", status: "open", openedAt: Date.now() });
    expect(tripStore.findOpenByRider(rider)?.chargeId).toBe(chargeId);

    tripStore.update(chargeId, { status: "confirmed" });
    expect(tripStore.findOpenByRider(rider)).toBeUndefined();
    expect(tripStore.get(chargeId)?.status).toBe("confirmed");
  });
});
