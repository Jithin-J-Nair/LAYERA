function normalize(value) {
  return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase('ja-JP');
}

/** Counts evidence-backed coverage without treating synthetic or unverified records as complete. */
function summarizeFacilityCompleteness({ spaces, levels, tenants, sources }) {
  const spaceById = new Map(spaces.map((space) => [space.id, space]));
  const knownLevels = new Set(levels.flatMap((level) =>
    [level.id, level.code, level.label].filter(Boolean).map(normalize),
  ));
  const sourcesById = new Map(sources.map((source) => [source.id, source]));
  const tenantNameGroups = new Map();
  for (const tenant of tenants) {
    const name = normalize(tenant.nameEn || tenant.nameJa);
    if (name) tenantNameGroups.set(name, (tenantNameGroups.get(name) ?? 0) + 1);
  }

  const tenantWithValidSpace = tenants.filter((tenant) => tenant.spaceId && spaceById.has(tenant.spaceId));
  const duplicateGroups = [...tenantNameGroups.values()].filter((count) => count > 1);
  return {
    tenants: {
      total: tenants.length,
      verifiedRecords: tenants.filter((tenant) => tenant.verificationStatus === 'VERIFIED').length,
      unverifiedRecords: tenants.filter((tenant) => tenant.verificationStatus !== 'VERIFIED').length,
      verifiedSpatialPositions: tenantWithValidSpace.filter((tenant) =>
        tenant.verificationStatus === 'VERIFIED' && spaceById.get(tenant.spaceId).confidence === 'VERIFIED',
      ).length,
      missingOrInvalidLocations: tenants.length - tenantWithValidSpace.length,
      missingOrUnmatchedFloors: tenants.filter((tenant) => !tenant.level || !knownLevels.has(normalize(tenant.level))).length,
      duplicateNameGroups: duplicateGroups.length,
      duplicateNameRecords: duplicateGroups.reduce((sum, count) => sum + count - 1, 0),
      missingSourceReferences: tenants.filter((tenant) => !tenant.sourceReference || !sourcesById.has(tenant.sourceReference)).length,
      restrictedOrUnknownSourceLicenses: tenants.filter((tenant) => {
        const source = tenant.sourceReference ? sourcesById.get(tenant.sourceReference) : undefined;
        return !source || !['OPENLY_LICENSED', 'PERMISSION_GRANTED', 'ATTRIBUTION_REQUIRED'].includes(source.license ?? 'UNKNOWN');
      }).length,
    },
    geometry: {
      totalFeatures: spaces.length,
      verifiedFeatures: spaces.filter((space) => space.confidence === 'VERIFIED').length,
      unverifiedFeatures: spaces.filter((space) => space.confidence === 'UNVERIFIED').length,
      demonstrationFeatures: spaces.filter((space) => space.confidence === 'DEMONSTRATION').length,
    },
    levels: { total: levels.length },
  };
}

module.exports = { summarizeFacilityCompleteness };
