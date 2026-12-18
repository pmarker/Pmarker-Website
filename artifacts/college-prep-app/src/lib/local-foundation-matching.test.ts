import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directoryAreaStatus, normalizeChildLocation } from './local-foundation-matching';
import { localFoundationDirectories } from './local-foundation-directories';

const lancasterCounty = [{ type: 'county' as const, name: 'Lancaster' }];

test('county matching accepts the name with or without the word County', () => {
  assert.equal(directoryAreaStatus({ serviceAreas: lancasterCounty }, { county: 'Lancaster' }), 'matched');
  assert.equal(directoryAreaStatus({ serviceAreas: lancasterCounty }, { county: 'Lancaster County' }), 'matched');
  assert.equal(
    directoryAreaStatus({ serviceAreas: [{ type: 'county', name: 'Lancaster County' }] }, { county: 'Lancaster' }),
    'matched',
  );
});

test('county and school-district names never match across area types', () => {
  const studentInDistrict = { schoolDistrict: 'Lancaster' };
  const districtNamedLancasterCounty = { type: 'school district' as const, name: 'Lancaster County' };

  assert.equal(directoryAreaStatus({ serviceAreas: lancasterCounty }, studentInDistrict), 'unknown');
  assert.equal(directoryAreaStatus({ serviceAreas: [districtNamedLancasterCounty] }, { county: 'Lancaster County' }), 'unknown');
});

test('district matching requires the exact named district, not a city or high school', () => {
  const northPocono = localFoundationDirectories.find(source => source.name === 'Scranton Area Community Foundation');
  assert.ok(northPocono);

  assert.equal(directoryAreaStatus(northPocono, { schoolDistrict: 'North Pocono School District' }), 'matched');
  assert.equal(directoryAreaStatus(northPocono, { schoolDistrict: 'North Pocono' }), 'unknown');
  assert.equal(directoryAreaStatus(northPocono, { schoolDistrict: 'North Pocono High School' }), 'unknown');
});

test('Pittsburgh Foundation matches only its explicitly named districts', () => {
  const pittsburgh = localFoundationDirectories.find(source => source.name === 'The Pittsburgh Foundation');
  assert.ok(pittsburgh);

  assert.deepEqual(pittsburgh.serviceAreas?.map(area => area.name), [
    'Ellwood City Area School District',
    'Riverside Beaver County School District',
    'Baldwin-Whitehall School District',
    'Keystone Oaks School District',
    'Brentwood Borough School District',
    'Ligonier Valley School District',
    'Woodland Hills School District',
    'New Kensington-Arnold School District',
    'Bethlehem Area School District',
  ]);
  for (const area of pittsburgh.serviceAreas ?? []) {
    assert.equal(directoryAreaStatus(pittsburgh, { schoolDistrict: area.name }), 'matched', area.name);
  }
  assert.equal(directoryAreaStatus(pittsburgh, { schoolDistrict: 'Pittsburgh' }), 'unknown');
  assert.equal(directoryAreaStatus(pittsburgh, { schoolDistrict: 'Pittsburgh City School' }), 'unknown');
});

test('Central Pennsylvania stays unknown until a district is named', () => {
  const centralPennsylvania = localFoundationDirectories.find(
    source => source.name === 'Central Pennsylvania Community Foundation',
  );
  assert.ok(centralPennsylvania);
  assert.equal(centralPennsylvania.serviceAreas, undefined);
  assert.equal(
    directoryAreaStatus(centralPennsylvania, { schoolDistrict: 'Central Pennsylvania' }),
    'unknown',
  );
  assert.equal(
    directoryAreaStatus(centralPennsylvania, { schoolDistrict: 'Central Dauphin School District' }),
    'unknown',
  );
});

test('an unlisted area stays unknown rather than indicating ineligibility', () => {
  assert.equal(directoryAreaStatus({ serviceAreas: lancasterCounty }, { county: 'York County' }), 'unknown');
  assert.equal(directoryAreaStatus({}, { county: 'Lancaster' }), 'unknown');
});

test('older saved profiles without location fields normalize and load without a match', () => {
  const olderProfile = { id: 'child-1', name: 'Student' };
  const loadedProfile = normalizeChildLocation(olderProfile);

  assert.deepEqual(loadedProfile, { id: 'child-1', name: 'Student', county: '', schoolDistrict: '' });
  assert.equal(directoryAreaStatus({ serviceAreas: lancasterCounty }, loadedProfile), 'no-location');
});

test('missing profiles and profiles with no location retain distinct unknown states', () => {
  assert.equal(directoryAreaStatus({ serviceAreas: lancasterCounty }), 'no-profile');
  assert.equal(directoryAreaStatus({ serviceAreas: lancasterCounty }, {}), 'no-location');
});
