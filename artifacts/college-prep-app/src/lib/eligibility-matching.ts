const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

export const normalizeStateEligibility = (value: string) => {
  const normalized = normalize(value);
  return normalized === 'pennsylvania' ? 'pa' : normalized;
};

export const normalizeCountyEligibility = (value: string) =>
  normalize(value).replace(/county$/, '');

export const normalizeDistrictEligibility = (value: string) =>
  normalize(value).replace(/schooldistrict$|district$|sd$/, '');

export const normalizeGradeEligibility = (value: string) => {
  const normalized = normalize(value);
  const collegeYear = normalized.includes('college') || normalized.includes('undergraduate');

  if (collegeYear && (normalized.includes('senior') || normalized.includes('4thyear'))) return 'college-senior';
  if (collegeYear && (normalized.includes('junior') || normalized.includes('3rdyear'))) return 'college-junior';
  if (collegeYear && (normalized.includes('sophomore') || normalized.includes('2ndyear'))) return 'college-sophomore';
  if (collegeYear && (normalized.includes('freshman') || normalized.includes('1styear'))) return 'college-freshman';
  if (normalized.includes('highschool') && normalized.includes('graduate')) return 'highschool-graduate';
  if (normalized.includes('postsecondary') || normalized.includes('technical') || normalized.includes('tradeschool')) return 'postsecondary-student';
  if (normalized.includes('college') || normalized.includes('undergraduate')) return 'college-student';
  if (normalized.includes('highschool') && normalized.includes('student')) return 'highschool-student';
  if (normalized.includes('senior') || /(^|[^0-9])12(th)?([^0-9]|$)/.test(value.toLowerCase())) return 'highschool-senior';
  if (normalized.includes('junior') || /(^|[^0-9])11(th)?([^0-9]|$)/.test(value.toLowerCase())) return 'highschool-junior';
  if (normalized.includes('sophomore') || /(^|[^0-9])10(th)?([^0-9]|$)/.test(value.toLowerCase())) return 'highschool-sophomore';
  if (normalized.includes('freshman') || /(^|[^0-9])9(th)?([^0-9]|$)/.test(value.toLowerCase())) return 'highschool-freshman';
  return normalized;
};

export const splitCriteria = (value: string) =>
  value.split(/[;,|]/).map(item => item.trim()).filter(Boolean);

export const matchesAllowedValue = (
  actual: string,
  allowed: string,
  normalizeValue: (value: string) => string = normalize,
) => {
  if (!actual.trim() || !allowed.trim()) return false;
  const actualValue = normalizeValue(actual);
  return splitCriteria(allowed).some(option => {
    const allowedValue = normalizeValue(option);
    if (allowedValue === 'college-student' && actualValue.startsWith('college-')) return true;
    if (allowedValue === 'postsecondary-student' && (actualValue.startsWith('college-') || actualValue.startsWith('postsecondary-'))) return true;
    if (allowedValue === 'highschool-student' && actualValue.startsWith('highschool-')) return true;
    if (allowedValue === 'highschool-graduate' && (actualValue.startsWith('college-') || actualValue === 'highschool-graduate')) return true;
    return allowedValue && (actualValue === allowedValue || actualValue.includes(allowedValue) || allowedValue.includes(actualValue));
  });
};

export const missingProfileTraits = (required: string, profileTraits: string) => {
  const profile = normalize(profileTraits);
  return splitCriteria(required).filter(trait => !profile.includes(normalize(trait)));
};

export const shouldShowUpcomingAward = (matchStatuses: string[]) =>
  matchStatuses.length === 0 || matchStatuses.some(status => status !== 'not qualified');

export const parseChecklistItems = (value: string) =>
  value.split(/\n|;|•/).map(item => item.replace(/^\s*[-*]\s*/, '').trim()).filter(Boolean);

export type ChecklistTaskRecord = { id: string; awardId: string; childId: string; text: string; done: boolean; materialId?: string };

export const createChecklistTasks = (
  awards: Array<{ id: string; checklistItems: string }>,
  childIds: string[],
  existingTasks: ChecklistTaskRecord[],
  createId: () => string,
) => {
  const existing = new Set(existingTasks.map(task => `${task.awardId}|${task.childId}|${normalize(task.text)}`));
  const added: ChecklistTaskRecord[] = [];
  awards.forEach(award => childIds.forEach(childId => parseChecklistItems(award.checklistItems).forEach(text => {
    const key = `${award.id}|${childId}|${normalize(text)}`;
    if (existing.has(key)) return;
    existing.add(key);
    added.push({ id: createId(), awardId: award.id, childId, text, done: false });
  })));
  return added;
};
