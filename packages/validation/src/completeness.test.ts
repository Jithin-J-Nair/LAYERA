import { describe, expect, it } from "vitest";
const { summarizeFacilityCompleteness } = require("../../../scripts/validation/completeness.cjs");

describe("facility data completeness", () => {
  it("does not count demonstration geometry or merely linked tenants as verified", () => {
    const result = summarizeFacilityCompleteness({
      levels: [{ id: "floor-1", code: "1F" }],
      spaces: [
        { id: "demo-space", levelId: "floor-1", confidence: "DEMONSTRATION", tenantId: "demo-tenant" },
        { id: "verified-space", levelId: "floor-1", confidence: "VERIFIED", tenantId: "verified-tenant" },
      ],
      tenants: [
        { id: "demo-tenant", nameEn: "Demo Shop", level: "1F", spaceId: "demo-space", sourceReference: "src-open", verificationStatus: "DEMONSTRATION" },
        { id: "verified-tenant", nameEn: "Verified Shop", level: "floor-1", spaceId: "verified-space", sourceReference: "src-open", verificationStatus: "VERIFIED" },
        { id: "missing-tenant", nameEn: "Missing Shop", level: null, spaceId: "missing", sourceReference: null, verificationStatus: "UNVERIFIED" },
      ],
      sources: [{ id: "src-open", license: "OPENLY_LICENSED" }],
    });

    expect(result.tenants).toMatchObject({
      total: 3,
      verifiedRecords: 1,
      unverifiedRecords: 2,
      verifiedSpatialPositions: 1,
      missingOrInvalidLocations: 1,
      missingOrUnmatchedFloors: 1,
      missingSourceReferences: 1,
      restrictedOrUnknownSourceLicenses: 1,
    });
    expect(result.geometry).toMatchObject({ totalFeatures: 2, verifiedFeatures: 1, demonstrationFeatures: 1 });
  });

  it("reports normalized duplicate tenant names without merging the records", () => {
    const result = summarizeFacilityCompleteness({
      levels: [], spaces: [], sources: [],
      tenants: [
        { id: "one", nameEn: " Café ", verificationStatus: "UNVERIFIED" },
        { id: "two", nameEn: "café", verificationStatus: "UNVERIFIED" },
        { id: "three", nameEn: "Other", verificationStatus: "UNVERIFIED" },
      ],
    });
    expect(result.tenants.duplicateNameGroups).toBe(1);
    expect(result.tenants.duplicateNameRecords).toBe(1);
    expect(result.tenants.total).toBe(3);
  });
});
