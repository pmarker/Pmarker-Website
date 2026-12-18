import {
  importCsvRows,
  mapCsvHeaders,
  parseCsv,
  type ScholarshipAward,
} from './scholarship-import';

export const CURATED_CATALOG_VERSION = 'pa-2026-12-18-v1';

export const importCuratedCatalog = (
  csvText: string,
  existingAwards: ScholarshipAward[],
  options: { today: string; createId: () => string },
) => {
  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    return { awards: [...existingAwards], addedAwards: [], result: { imported: 0, skipped: [] } };
  }

  const columnMap = mapCsvHeaders(rows[0]);
  const curated = importCsvRows(rows, columnMap, [], options).awards;
  const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const key = (award: Partial<ScholarshipAward>) =>
    [normalize(award.name || ''), normalize(award.sponsor || ''), normalize(award.officialUrl || '')].join('|');
  const curatedByKey = new Map(curated.map(award => [key(award), award]));
  const enrichableFields: (keyof ScholarshipAward)[] = [
    'amount', 'deadline', 'states', 'counties', 'schoolDistricts', 'grades',
    'gpa', 'major', 'traits', 'eligibility', 'requirements', 'checklistItems',
    'sourceUrl', 'sourceCheckedOn', 'effort',
  ];
  const enrichedExisting = existingAwards.map(existing => {
    const source = curatedByKey.get(key(existing));
    if (!source) return existing;
    const enriched = { ...existing };
    enrichableFields.forEach(field => {
      if (!enriched[field] && source[field]) (enriched as Record<string, unknown>)[field] = source[field];
    });
    return enriched;
  });
  const imported = importCsvRows(rows, columnMap, enrichedExisting, options);
  const existingIds = new Set(enrichedExisting.map(award => award.id));
  return {
    ...imported,
    addedAwards: imported.awards.filter(award => !existingIds.has(award.id)),
  };
};
