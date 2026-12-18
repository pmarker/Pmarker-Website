export type ServiceAreaType = 'county' | 'school district';
export type ServiceArea = { type: ServiceAreaType; name: string };
export type ChildLocation = { county?: string; schoolDistrict?: string };
export type DirectoryAreaStatus = 'matched' | 'unknown' | 'no-location' | 'no-profile';

const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const normalizeServiceArea = (area: ServiceArea) =>
  area.type === 'county' ? normalize(area.name).replace(/county$/, '') : normalize(area.name);

export const normalizeChildLocation = <T extends ChildLocation>(child: T): T & Required<ChildLocation> => ({
  ...child,
  county: typeof child.county === 'string' ? child.county : '',
  schoolDistrict: typeof child.schoolDistrict === 'string' ? child.schoolDistrict : '',
});

export const directoryAreaStatus = (
  source: { serviceAreas?: ServiceArea[] },
  child?: ChildLocation,
): DirectoryAreaStatus => {
  if (!child) return 'no-profile';
  const areas: ServiceArea[] = [];
  if (child.county?.trim()) areas.push({ type: 'county', name: child.county });
  if (child.schoolDistrict?.trim()) areas.push({ type: 'school district', name: child.schoolDistrict });
  if (!areas.length) return 'no-location';
  return source.serviceAreas?.some(serviceArea => areas.some(area =>
    area.type === serviceArea.type && normalizeServiceArea(area) === normalizeServiceArea(serviceArea),
  )) ? 'matched' : 'unknown';
};
