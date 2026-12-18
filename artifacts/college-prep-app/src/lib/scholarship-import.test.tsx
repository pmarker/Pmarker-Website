import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { RecheckNotice } from '../components/recheck-notice';
import { getRecheckWarning, importCsvRows, mapCsvHeaders, parseCsv, type ScholarshipAward } from './scholarship-import';

const csvUrl = new URL('../../../../research/pennsylvania-awards-import.csv', import.meta.url);
const fixedToday = '2026-12-18';

test('Pennsylvania CSV imports its mapped deadlines and source links as unverified awards', async () => {
  const csv = await readFile(csvUrl, 'utf8');
  const rows = parseCsv(csv);
  const columnMap = mapCsvHeaders(rows[0]);
  let nextId = 0;
  const { awards, result } = importCsvRows(rows, columnMap, [], {
    today: fixedToday,
    createId: () => `import-${++nextId}`,
  });

  assert.equal(result.skipped.length, 0, `Unexpected skipped rows: ${JSON.stringify(result.skipped)}`);
  assert.equal(result.imported, rows.length - 1);
  assert.ok(columnMap.deadline !== undefined, 'Deadline header should map automatically');
  assert.ok(columnMap.officialUrl !== undefined, 'Official URL header should map automatically');
  assert.ok(columnMap.sourceUrl !== undefined, 'Source URL header should map automatically');
  assert.ok(awards.every(award => award.verification === 'unverified'));
  assert.ok(awards.every(award => award.deadline && /^\d{4}-\d{2}-\d{2}$/.test(award.deadline)));
  assert.ok(awards.every(award => award.officialUrl.startsWith('https://')));
  assert.ok(awards.every(award => award.sourceUrl.startsWith('https://')));
  awards.forEach((award, index) => {
    const sourceRow = rows[index + 1];
    assert.equal(award.deadline, sourceRow[Number(columnMap.deadline)]);
    assert.equal(award.officialUrl, sourceRow[Number(columnMap.officialUrl)]);
    assert.equal(award.sourceUrl, sourceRow[Number(columnMap.sourceUrl)]);
  });

  const pheaa = awards.find(award => award.name === 'PHEAA Grow PA Scholarship Grant');
  assert.ok(pheaa);
  assert.equal(pheaa.deadline, '2027-01-07');
  assert.equal(pheaa.officialUrl, 'https://www.pheaa.org/documents/funding-opportunities/grow-pa/2026-27-grow-pa-grant-application.pdf');
  assert.equal(pheaa.sourceUrl, 'https://www.pheaa.org/funding-opportunities/grow-pa-scholarship-grant-program');
});

test('application and requirements URL headers map to their link fields', () => {
  const columnMap = mapCsvHeaders([
    'Application / Official Page URL',
    'Eligibility & Requirements Page URL',
  ]);
  assert.deepEqual(columnMap, { officialUrl: '0', sourceUrl: '1' });
});

test('snippet-only scholarship keeps a clear recheck warning in its visible card markup', async () => {
  const rows = parseCsv(await readFile(csvUrl, 'utf8'));
  const { awards } = importCsvRows(rows, mapCsvHeaders(rows[0]), [], {
    today: fixedToday,
    createId: (() => {
      let id = 0;
      return () => `import-${++id}`;
    })(),
  });
  const snippetAward = awards.find(award => award.name === 'Cumberland County Conservation District College Scholarship');
  assert.ok(snippetAward);

  const warning = getRecheckWarning(snippetAward);
  assert.match(warning, /Recheck this listing with the official page/);
  assert.match(renderToStaticMarkup(createElement(RecheckNotice, { award: snippetAward, compact: true })), /Recheck details/);
  assert.match(renderToStaticMarkup(createElement(RecheckNotice, { award: snippetAward })), /before relying on its eligibility, award amount, or deadline/);

  const verifiedAward: ScholarshipAward = { ...snippetAward, eligibility: 'Confirmed by the sponsor.', requirements: 'Apply through the official site.' };
  assert.equal(getRecheckWarning(verifiedAward), '');
  assert.equal(renderToStaticMarkup(createElement(RecheckNotice, { award: verifiedAward })), '');
});

test('scam phrase detection ignores a clear negation but still flags guaranteed-award promises', () => {
  const rows = parseCsv('Name,Sponsor,Eligibility\n"Guaranteed Scholarship","Sponsor A","Guaranteed award for every applicant"\n"Davidson tier note","Sponsor B","The top tier is not a guaranteed award"');
  const { awards } = importCsvRows(rows, mapCsvHeaders(rows[0]), [], {
    today: fixedToday,
    createId: (() => {
      let id = 0;
      return () => `scam-${++id}`;
    })(),
  });
  assert.ok(awards[0].scamFlags.includes('Promises a guaranteed award'));
  assert.ok(!awards[1].scamFlags.includes('Promises a guaranteed award'));
});
