export type ScholarshipAward = {
  id: string;
  name: string;
  sponsor: string;
  amount: string;
  deadline: string;
  countries: string;
  states: string;
  counties: string;
  schoolDistricts: string;
  grades: string;
  gpa: string;
  major: string;
  interests: string;
  traits: string;
  eligibility: string;
  requirements: string;
  checklistItems: string;
  officialUrl: string;
  sourceUrl: string;
  sourceCheckedOn: string;
  verification: 'unverified' | 'confirmed';
  scamFlags: string[];
  effort: string;
  created: string;
};

export type CsvImportResult = {
  imported: number;
  skipped: { rowNumber: number; name: string; reason: string }[];
};

const synonyms: Record<string, string[]> = {
  name: ['name', 'scholarship', 'award', 'title'],
  sponsor: ['sponsor', 'provider', 'organization', 'organization name'],
  amount: ['amount', 'award amount', 'value'],
  deadline: ['deadline', 'due date', 'closing date'],
  countries: ['country', 'countries', 'eligible country', 'eligible countries', 'eligible countries of residence', 'country of residence'],
  officialUrl: [
    'official url', 'url', 'website', 'link',
    'application url', 'application link', 'application page',
    'application / official page url', 'application or official page url',
  ],
  sourceUrl: [
    'source url', 'source',
    'requirements url', 'requirements link', 'requirements page',
    'eligibility & requirements page url', 'eligibility and requirements page url',
  ],
  states: ['state', 'states', 'location'],
  counties: ['county', 'counties', 'eligible county', 'eligible counties'],
  schoolDistricts: ['school district', 'school districts', 'eligible school district', 'eligible school districts'],
  grades: ['grade', 'grades', 'year'],
  gpa: ['gpa', 'minimum gpa'],
  major: ['major', 'field of study'],
  interests: ['interest', 'interests', 'interest area', 'interest areas', 'field of interest', 'fields of interest', 'subject area', 'subject areas'],
  traits: ['traits', 'eligibility traits'],
  eligibility: ['eligibility', 'description'],
  requirements: ['requirements', 'application requirements'],
  checklistItems: ['checklist items', 'application checklist', 'checklist'],
  effort: ['effort', 'effort hours', 'hours'],
  sourceCheckedOn: ['source checked on', 'source reviewed', 'research checked on'],
};

const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const dedupeKey = (award: Partial<ScholarshipAward>) =>
  [normalize(award.name || ''), normalize(award.sponsor || ''), normalize(award.officialUrl || '')].join('|');

const safeHttpUrl = (value: string) => {
  if (!value.trim()) return '';
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
};

const getScamFlags = (award: Partial<ScholarshipAward>) => {
  const text = `${award.name || ''} ${award.sponsor || ''} ${award.eligibility || ''} ${award.requirements || ''}`.toLowerCase();
  const promisesGuaranteedAward = /\bguaranteed (?:award|scholarship|money)\b/.test(text)
    && !/\b(?:not|no|never|isn't|is not)\s+(?:a\s+)?guaranteed (?:award|scholarship|money)\b/.test(text);
  return [
    /application fee|processing fee|pay to apply|fee to apply/.test(text) ? 'Mentions an application or processing fee' : '',
    /bank details|bank account|routing number|account number|banking information|direct deposit/.test(text) ? 'Requests bank details' : '',
    promisesGuaranteedAward ? 'Promises a guaranteed award' : '',
  ].filter(Boolean);
};

export const parseCsv = (text: string) => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if (character === '"' && text[i + 1] === '"' && quoted) {
      cell += '"';
      i++;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === ',' && !quoted) {
      row.push(cell.trim());
      cell = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
};

export const mapCsvHeaders = (headers: string[]) => {
  const mapped: Record<string, string> = {};
  Object.entries(synonyms).forEach(([field, terms]) => {
    const index = headers.findIndex(header => terms.includes(header.toLowerCase().trim()));
    if (index >= 0) mapped[field] = String(index);
  });
  return mapped;
};

export const importCsvRows = (
  rows: string[][],
  columnMap: Record<string, string>,
  existingAwards: ScholarshipAward[],
  options: { today: string; createId: () => string },
) => {
  const awards = [...existingAwards];
  let imported = 0;
  const skipped: CsvImportResult['skipped'] = [];

  rows.slice(1).forEach((row, index) => {
    const award: ScholarshipAward = {
      id: options.createId(),
      name: '',
      sponsor: '',
      amount: '',
      deadline: '',
      countries: '',
      states: '',
      counties: '',
      schoolDistricts: '',
      grades: '',
      gpa: '',
      major: '',
      interests: '',
      traits: '',
      eligibility: '',
      requirements: '',
      checklistItems: '',
      officialUrl: '',
      sourceUrl: '',
      sourceCheckedOn: '',
      verification: 'unverified',
      scamFlags: [],
      effort: '',
      created: options.today,
    };

    Object.entries(columnMap).forEach(([key, columnIndex]) => {
      const value = row[Number(columnIndex)];
      if (columnIndex !== '' && value !== undefined) {
        (award as unknown as Record<string, string>)[key] = value;
      }
    });
    if (award.officialUrl) award.officialUrl = safeHttpUrl(award.officialUrl);
    if (award.sourceUrl) award.sourceUrl = safeHttpUrl(award.sourceUrl);

    let reason = '';
    if (!award.name.trim()) reason = 'Missing scholarship name';
    else if (award.deadline && award.deadline < options.today) reason = 'Deadline has passed';
    else if (awards.some(existing => dedupeKey(existing) === dedupeKey(award))) {
      reason = 'Duplicate of an existing or earlier imported award';
    }

    if (reason) {
      skipped.push({ rowNumber: index + 2, name: award.name.trim() || '(no name)', reason });
      return;
    }

    award.scamFlags = getScamFlags(award);
    awards.push(award);
    imported++;
  });

  return { awards, result: { imported, skipped } };
};

export const getRecheckWarning = (award: Pick<ScholarshipAward, 'eligibility' | 'requirements'>) => {
  const notes = `${award.eligibility}\n${award.requirements}`;
  if (!/\bRECHECK REQUIRED\b|snippet[- ]only/i.test(notes)) return '';
  return 'Recheck this listing with the official page before relying on its eligibility, award amount, or deadline. Some details came from a search-result snippet or remain unconfirmed.';
};
