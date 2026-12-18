import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directoryAreaStatus, normalizeChildLocation } from './local-foundation-matching';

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
