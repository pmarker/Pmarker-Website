import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { AlertTriangle, ArrowDownUp, ArrowRight, Bookmark, CalendarDays, Check, CheckCircle2, ChevronDown, CircleHelp, ClipboardList, ExternalLink, FileText, Filter, GraduationCap, Heart, Home, Import, Link2, Plus, Search, Settings, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { RecheckNotice } from './components/recheck-notice';
import { directoryAreaStatus, normalizeChildLocation, type ServiceArea } from './lib/local-foundation-matching';
import { importCsvRows, mapCsvHeaders, parseCsv, type CsvImportResult, type ScholarshipAward } from './lib/scholarship-import';
import curatedCatalogCsv from './data/college-prep-scholarships.csv?raw';
import { CURATED_CATALOG_VERSION, importCuratedCatalog } from './lib/curated-catalog';
import { createChecklistTasks, matchesAllowedValue, missingProfileTraits, normalizeCountyEligibility, normalizeDistrictEligibility, normalizeGradeEligibility, normalizeStateEligibility, parseChecklistItems } from './lib/eligibility-matching';

type Child = { id: string; name: string; grade: string; gpa: string; state: string; major: string; activities: string; traits: string; county?: string; schoolDistrict?: string };
type Award = ScholarshipAward;
type Task = { id: string; awardId: string; childId: string; text: string; done: boolean; materialId?: string };
type Material = { id: string; childId: string; type: string; title: string; text: string };
type Store = { children: Child[]; awards: Award[]; tasks: Task[]; materials: Material[]; curatedCatalogVersion?: string };
const STORE_KEY = 'college-prep-local-v1';
const blankStore: Store = { children: [], awards: [], tasks: [], materials: [] };
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const today = () => new Date().toISOString().slice(0, 10);
const emptyAward = (): Award => ({ id: '', name: '', sponsor: '', amount: '', deadline: '', states: '', counties: '', schoolDistricts: '', grades: '', gpa: '', major: '', traits: '', eligibility: '', requirements: '', checklistItems: '', officialUrl: '', sourceUrl: '', sourceCheckedOn: '', verification: 'unverified', scamFlags: [], effort: '', created: today() });
const nav = [
  { href: '/', label: 'Overview', icon: Home }, { href: '/scholarships', label: 'Scholarships', icon: Bookmark },
  { href: '/children', label: 'Children', icon: Users }, { href: '/materials', label: 'Materials', icon: FileText },
  { href: '/digest', label: 'Weekly digest', icon: CalendarDays }, { href: '/settings', label: 'Settings', icon: Settings },
];
type DirectorySource = {
  name: string;
  url: string;
  serviceAreas?: ServiceArea[];
  serviceAreaEvidence?: { name: string; url: string }[];
  regionNote?: string;
};
const scholarshipDirectories: { title: string; description: string; sources: DirectorySource[] }[] = [
  {
    title: 'National discovery sources',
    description: 'Search for more leads, then verify each award with its sponsor.',
    sources: [
      { name: 'CareerOneStop Scholarship Finder', url: 'https://www.careeronestop.org/Toolkit/Training/find-scholarships.aspx' },
      { name: 'BigFuture Scholarship Search', url: 'https://bigfuture.collegeboard.org/scholarship-search' },
    ],
  },
  {
    title: 'Pennsylvania state aid',
    description: 'Official PHEAA program information. Review each program’s requirements and application steps.',
    sources: [
      { name: 'PHEAA', url: 'https://www.pheaa.org/' },
      { name: 'Grow PA Scholarship Grant', url: 'https://www.pheaa.org/funding-opportunities/grow-pa-scholarship-grant-program' },
      { name: 'PA State Grant', url: 'https://www.pheaa.org/grants/state-grant-program/apply-renew' },
      { name: 'PA-TIP', url: 'https://www.pheaa.org/funding-opportunities/pa-tip/pa-tip-faq' },
      { name: 'PATH', url: 'https://www.pheaa.org/funding-opportunities/other-educational-aid/path' },
      { name: 'Ready to Succeed Scholarship', url: 'https://www.pheaa.org/funding-opportunities/other-educational-aid/rtss' },
    ],
  },
  {
    title: 'Regional community foundations',
    description: 'These directories can surface donor-funded awards tied to a county, school, or service area.',
    sources: [
      { name: 'Lancaster County Community Foundation', url: 'https://www.lancfound.org/grant/general-scholarships', serviceAreas: [{ type: 'county', name: 'Lancaster' }], regionNote: 'Lancaster County' },
      {
        name: 'Community Foundation for the Alleghenies',
        url: 'https://www.cfalleghenies.org/scholarships',
        serviceAreas: [
          { type: 'school district', name: 'United School District' },
          { type: 'school district', name: 'North Star School District' },
          { type: 'school district', name: 'Richland School District' },
          { type: 'school district', name: 'Westmont School District' },
        ],
        serviceAreaEvidence: [
          { name: 'United School District', url: 'https://www.cfalleghenies.org/wp-content/uploads/2026/12/United-High-School-2027.pdf' },
          { name: 'North Star School District', url: 'https://www.cfalleghenies.org/wp-content/uploads/2026/12/North-Star-High-School-2027.pdf' },
          { name: 'Richland School District', url: 'https://www.cfalleghenies.org/wp-content/uploads/2026/12/Bishop-McCort-High-School-2027.pdf' },
          { name: 'Westmont School District', url: 'https://www.cfalleghenies.org/wp-content/uploads/2026/12/Bishop-McCort-High-School-2027.pdf' },
        ],
        regionNote: 'Award-specific district examples only; these do not describe every fund or the full service area.',
      },
      {
        name: 'Scranton Area Community Foundation',
        url: 'https://safdn.org/scholarship-application',
        serviceAreas: [{ type: 'school district', name: 'North Pocono School District' }],
        serviceAreaEvidence: [
          { name: 'North Pocono School District', url: 'https://safdn.org/charitable-funds/alan-b-cunningham-scholarship-fund' },
        ],
        regionNote: 'North Pocono is one award-specific example; residence and school requirements vary by fund.',
      },
      {
        name: 'The Foundation for Enhancing Communities',
        url: 'https://www.tfec.org/scholarships',
        serviceAreas: [
          { type: 'school district', name: 'Mechanicsburg Area School District' },
          { type: 'school district', name: 'Steelton-Highspire School District' },
          { type: 'school district', name: 'Susquehanna Township School District' },
          { type: 'school district', name: 'Central Dauphin School District' },
          { type: 'school district', name: 'West Perry School District' },
        ],
        serviceAreaEvidence: [
          { name: 'Mechanicsburg Area School District', url: 'https://www.tfec.org/scholarships-archive/operation-wildcat-scholarship-fund/' },
          { name: 'Steelton-Highspire School District', url: 'https://www.tfec.org/scholarships/leon-lowengard-scholarship/' },
          { name: 'Susquehanna Township School District', url: 'https://www.tfec.org/scholarships/leon-lowengard-scholarship/' },
          { name: 'Central Dauphin School District', url: 'https://www.tfec.org/scholarships-archive/bernice-m-brightbill-fund/' },
          { name: 'West Perry School District', url: 'https://www.tfec.org/scholarships-archive/baird-and-mary-jane-collins-scholarship-fund/' },
        ],
        regionNote: 'Award-specific district examples only; coverage varies across the foundation’s funds.',
      },
      {
        name: 'First Community Foundation Partnership of Pennsylvania',
        url: 'https://www.fcfpartnership.org/grants-scholarships/scholarships/',
        serviceAreas: [
          { type: 'county', name: 'Lycoming' },
          { type: 'county', name: 'Tioga' },
          { type: 'school district', name: 'East Lycoming School District' },
        ],
        serviceAreaEvidence: [
          { name: 'East Lycoming School District', url: 'https://www.fcfpartnership.org/scholarship/bud-haynes-scholarship-fund' },
        ],
        regionNote: 'Lycoming and Tioga Counties are named; East Lycoming is one award-specific district example.',
      },
      { name: 'Central Pennsylvania Community Foundation', url: 'https://centralpagives.org/ways-to-receive/scholarships/', regionNote: 'Regional opportunities; the reviewed listing and award profile do not name an exact school district, so district coverage remains unknown.' },
      {
        name: 'Erie Community Foundation',
        url: 'https://eriecommunityfoundation.org/scholarships/',
        serviceAreas: [{ type: 'school district', name: 'Erie School District' }],
        serviceAreaEvidence: [
          { name: 'Erie School District', url: 'https://eriecommunityfoundation.org/scholarships/' },
        ],
        regionNote: 'At least one award names Erie School District; other awards have separate criteria.',
      },
      { name: 'Philadelphia Foundation', url: 'https://www.philafound.org/students/apply-for-a-scholarship', serviceAreas: ['Bucks', 'Chester', 'Montgomery', 'Delaware', 'Philadelphia'].map(name => ({ type: 'county' as const, name })), regionNote: 'Bucks, Chester, Montgomery, Delaware, and Philadelphia Counties, subject to award-specific exceptions.' },
      {
        name: 'The Pittsburgh Foundation',
        url: 'https://pittsburghfoundation.org/scholarshipsearch',
        serviceAreas: [
          { type: 'school district', name: 'Ellwood City Area School District' },
          { type: 'school district', name: 'Riverside Beaver County School District' },
          { type: 'school district', name: 'Baldwin-Whitehall School District' },
          { type: 'school district', name: 'Keystone Oaks School District' },
          { type: 'school district', name: 'Brentwood Borough School District' },
          { type: 'school district', name: 'Ligonier Valley School District' },
          { type: 'school district', name: 'Woodland Hills School District' },
          { type: 'school district', name: 'New Kensington-Arnold School District' },
          { type: 'school district', name: 'Bethlehem Area School District' },
        ],
        serviceAreaEvidence: [
          { name: 'Ellwood City Area School District', url: 'https://pittsburghfoundation.org/scholarship/10421' },
          { name: 'Riverside Beaver County School District', url: 'https://pittsburghfoundation.org/scholarship/10421' },
          { name: 'Baldwin-Whitehall School District', url: 'https://pittsburghfoundation.org/scholarship/10953' },
          { name: 'Keystone Oaks School District', url: 'https://pittsburghfoundation.org/scholarship/10953' },
          { name: 'Brentwood Borough School District', url: 'https://pittsburghfoundation.org/scholarship/10953' },
          { name: 'Ligonier Valley School District', url: 'https://pittsburghfoundation.org/scholarship/11044' },
          { name: 'Woodland Hills School District', url: 'https://pittsburghfoundation.org/scholarship/10544' },
          { name: 'New Kensington-Arnold School District', url: 'https://pittsburghfoundation.org/scholarship/1598' },
          { name: 'Bethlehem Area School District', url: 'https://pittsburghfoundation.org/scholarship/11152' },
        ],
        regionNote: 'These are award-specific examples only; review each fund for its current requirements.',
      },
    ],
  },
];
const money = (v: string) => {
  if (!v) return 'Amount not listed';
  const amount = Number(v.replace(/[,$\s]/g, ''));
  if (!Number.isFinite(amount)) return v;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
};
const normalize = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const safeHttpUrl = (value: string) => {
  if (!value.trim()) return '';
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
};
const getScamFlags = (a: Partial<Award>) => {
  const txt = `${a.name || ''} ${a.sponsor || ''} ${a.eligibility || ''} ${a.requirements || ''}`.toLowerCase();
  const promisesGuaranteedAward = /\bguaranteed (?:award|scholarship|money)\b/.test(txt)
    && !/\b(?:not|no|never|isn't|is not)\s+(?:a\s+)?guaranteed (?:award|scholarship|money)\b/.test(txt);
  return [
    /application fee|processing fee|pay to apply|fee to apply/.test(txt) ? 'Mentions an application or processing fee' : '',
    /bank details|bank account|routing number|account number|banking information|direct deposit/.test(txt) ? 'Requests bank details' : '',
    promisesGuaranteedAward ? 'Promises a guaranteed award' : '',
  ].filter(Boolean);
};
const dedupeKey = (a: Partial<Award>) => [normalize(a.name || ''), normalize(a.sponsor || ''), normalize(a.officialUrl || '')].join('|');

const normalizeAward = (award: Partial<Award>): Award => ({
  ...emptyAward(),
  ...award,
  id: typeof award.id === 'string' ? award.id : uid(),
  counties: award.counties || '',
  schoolDistricts: award.schoolDistricts || '',
  checklistItems: award.checklistItems || '',
  sourceCheckedOn: award.sourceCheckedOn || '',
  scamFlags: Array.isArray(award.scamFlags) ? award.scamFlags : [],
  verification: award.verification === 'confirmed' ? 'confirmed' : 'unverified',
});

const normalizeChild = (value: unknown): Child | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const child = value as Partial<Child>;
  const text = (entry: unknown) => typeof entry === 'string' ? entry : '';
  return normalizeChildLocation({
    id: text(child.id).trim() || uid(),
    name: text(child.name).trim() || 'Unnamed student',
    grade: text(child.grade),
    gpa: text(child.gpa),
    state: text(child.state),
    major: text(child.major),
    activities: text(child.activities),
    traits: text(child.traits),
    county: text(child.county),
    schoolDistrict: text(child.schoolDistrict),
  });
};

const initializeStore = (): Store => {
  let saved: Partial<Store> = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') as Partial<Store>;
  } catch {
    saved = {};
  }

  const base: Store = {
    ...blankStore,
    ...saved,
    children: Array.isArray(saved.children)
      ? saved.children.map(normalizeChild).filter((child): child is Child => child !== null)
      : [],
    awards: Array.isArray(saved.awards) ? saved.awards.map(award => normalizeAward(award)) : [],
    tasks: Array.isArray(saved.tasks) ? saved.tasks : [],
    materials: Array.isArray(saved.materials) ? saved.materials : [],
  };
  if (base.curatedCatalogVersion === CURATED_CATALOG_VERSION) return base;

  const imported = importCuratedCatalog(curatedCatalogCsv, base.awards, { today: today(), createId: uid });
  return {
    ...base,
    awards: imported.awards,
    curatedCatalogVersion: CURATED_CATALOG_VERSION,
  };
};

function App() {
  const [store, setStore] = useState<Store>(initializeStore);
  const [loc, setLoc] = useLocation();
  const [toast, setToast] = useState('');
  const [childModal, setChildModal] = useState<Child | null | false>(false);
  const [awardModal, setAwardModal] = useState<Award | null | false>(false);
  const [materialModal, setMaterialModal] = useState<Material | null | false>(false);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [csvImportResult, setCsvImportResult] = useState<CsvImportResult | null>(null);
  const [columnMap, setColumnMap] = useState<Record<string, string>>({});
  const [pasteUrls, setPasteUrls] = useState('');
  const [query, setQuery] = useState('');
  const [filterChild, setFilterChild] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sort, setSort] = useState('deadline');
  const [activeAward, setActiveAward] = useState('');
  const [taskChild, setTaskChild] = useState<Record<string, string>>({});
  const [taskText, setTaskText] = useState<Record<string, string>>({});
  const [childPage, setChildPage] = useState('all');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }, [store]);
  useEffect(() => { if (!toast) return undefined; const t = window.setTimeout(() => setToast(''), 3200); return () => clearTimeout(t); }, [toast]);
  const patch = <K extends keyof Store>(key: K, value: Store[K]) => setStore(s => ({ ...s, [key]: value }));
  const children = store.children;
  const directoryProfile = children.find(c => c.id === filterChild);
  const taskCount = store.tasks.filter(t => !t.done).length;

  const matches = (award: Award, child: Child) => {
    const reasons: string[] = [], checks: string[] = [], unknown: string[] = [];
    const structured = [
      { label: 'State', allowed: award.states, actual: child.state, normalize: normalizeStateEligibility },
      { label: 'County', allowed: award.counties, actual: child.county || '', normalize: normalizeCountyEligibility },
      { label: 'School district', allowed: award.schoolDistricts, actual: child.schoolDistrict || '', normalize: normalizeDistrictEligibility },
      { label: 'Grade', allowed: award.grades, actual: child.grade, normalize: normalizeGradeEligibility },
      { label: 'Major', allowed: award.major, actual: child.major, normalize: (value: string) => normalize(value) },
    ];
    if (!structured.some(item => item.allowed.trim()) && !award.gpa.trim() && !award.traits.trim()) unknown.push('No structured eligibility criteria entered for this award');
    structured.forEach(({ label, allowed, actual, normalize: normalizeValue }) => {
      if (!allowed.trim()) return;
      if (label === 'Major' && /^(all|any)\b/i.test(allowed.trim())) return;
      if (!actual.trim()) unknown.push(`Add ${label.toLowerCase()} to ${child.name}'s profile`);
      else {
        const match = matchesAllowedValue(actual, allowed, normalizeValue);
        if (!match && label === 'Major') unknown.push(`Confirm whether ${actual} meets the listed field requirement: ${allowed}`);
        else if (!match) reasons.push(`${label}: ${actual} does not match ${allowed}`);
        else checks.push(`${label}: ${actual} matches the listed criteria`);
      }
    });
    if (award.gpa.trim()) {
      const required = Number(award.gpa), actual = Number(child.gpa);
      if (!child.gpa) unknown.push(`Add GPA to ${child.name}'s profile`);
      else if (Number.isNaN(required) || Number.isNaN(actual)) unknown.push('GPA requirement or profile value could not be compared');
      else if (actual < required) reasons.push(`GPA ${child.gpa} is below ${award.gpa}`);
      else checks.push(`GPA ${child.gpa} meets the listed minimum`);
    }
    if (award.traits.trim()) {
      if (!child.traits.trim()) unknown.push(`Confirm the eligibility traits on ${child.name}'s profile`);
      else {
        const missing = missingProfileTraits(award.traits, child.traits);
        if (missing.length) unknown.push(`Confirm these traits for ${child.name}: ${missing.join(', ')}`);
        else checks.push('Listed eligibility traits appear in the profile');
      }
    }
    if (award.eligibility.trim() || award.requirements.trim()) unknown.push('Free-text eligibility and requirements need your review');
    return { status: reasons.length ? 'not qualified' : unknown.length ? 'unknown' : 'qualified', reasons: [...checks, ...reasons, ...unknown] };
  };
  const visibleAwards = useMemo(() => store.awards.filter(a => {
    const q = query.toLowerCase();
    const textMatch = !q || `${a.name} ${a.sponsor} ${a.eligibility} ${a.requirements}`.toLowerCase().includes(q);
    const childMatch = filterChild === 'all' || (children.find(c => c.id === filterChild) && matches(a, children.find(c => c.id === filterChild)!).status !== 'not qualified');
    const statusMatch = filterStatus === 'all' || (filterStatus === 'unverified' ? a.verification === 'unverified' : a.scamFlags.length > 0);
    return textMatch && childMatch && statusMatch;
  }).sort((a, b) => {
    if (sort === 'amount') return Number(b.amount.replace(/[,$\s]/g, '') || 0) - Number(a.amount.replace(/[,$\s]/g, '') || 0);
    if (sort === 'effort') return (Number(a.effort) || 99) - (Number(b.effort) || 99);
    return (a.deadline || '9999').localeCompare(b.deadline || '9999');
  }), [store.awards, query, filterChild, filterStatus, sort, children]);

  const saveChild = (c: Child) => {
    const updated = c.id ? children.map(x => x.id === c.id ? { ...x, ...c } : x) : [...children, { ...c, id: uid() }];
    patch('children', updated); setChildModal(false); setToast(c.id ? 'Profile updated' : 'Profile added');
  };
  const removeChild = (id: string) => {
    const name = children.find(c => c.id === id)?.name || 'this child';
    if (!window.confirm(`Delete ${name}'s profile? Their checklist items and materials will also be removed.`)) return;
    patch('children', children.filter(c => c.id !== id)); patch('tasks', store.tasks.filter(t => t.childId !== id)); patch('materials', store.materials.filter(m => m.childId !== id));
    setToast('Profile and related local records removed');
  };
  const saveAward = (a: Award) => {
    if (a.deadline && a.deadline < today()) { setToast('This award deadline has passed, so it was not saved'); return; }
    if ((a.officialUrl && !safeHttpUrl(a.officialUrl)) || (a.sourceUrl && !safeHttpUrl(a.sourceUrl))) { setToast('Use a valid HTTP or HTTPS link'); return; }
    a.officialUrl = safeHttpUrl(a.officialUrl);
    a.sourceUrl = safeHttpUrl(a.sourceUrl);
    const duplicate = store.awards.find(x => x.id !== a.id && dedupeKey(x) === dedupeKey(a));
    if (duplicate) { setToast('This award appears to be a duplicate, so it was not added'); return; }
    a.scamFlags = getScamFlags(a);
    if (a.id) patch('awards', store.awards.map(x => x.id === a.id ? a : x));
    else {
      const saved = { ...a, id: uid(), created: today(), verification: 'unverified' as const };
      patch('awards', [...store.awards, saved]);
      const suggestions = parseChecklistItems(saved.checklistItems);
      if (suggestions.length && children.length) {
        const generated: Task[] = children.flatMap(child => suggestions.map(text => ({ id: uid(), awardId: saved.id, childId: child.id, text, done: false })));
        patch('tasks', [...store.tasks, ...generated]);
      }
    }
    setAwardModal(false); setToast(a.id ? 'Award updated' : 'Award saved as unverified');
  };
  const removeExpired = () => {
    const keep = store.awards.filter(a => !a.deadline || a.deadline >= today());
    const removed = store.awards.length - keep.length;
    patch('awards', keep); patch('tasks', store.tasks.filter(t => keep.some(a => a.id === t.awardId)));
    setToast(removed ? `${removed} expired ${removed === 1 ? 'award' : 'awards'} removed` : 'No expired awards to remove');
  };
  const addLinks = () => {
    const links = pasteUrls.split(/[\n,;\s]+/).map(s => s.trim()).filter(Boolean);
    if (!links.length) return;
    let count = 0, rejected = 0;
    const next = [...store.awards];
    links.forEach(raw => {
      let url = raw; if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      const safeUrl = safeHttpUrl(url);
      if (!safeUrl) { rejected++; return; }
      try { const parsed = new URL(safeUrl); const name = parsed.hostname.replace(/^www\./, '').split('.')[0].replace(/[-_]/g, ' ').replace(/\b\w/g, x => x.toUpperCase()); const a = { ...emptyAward(), id: uid(), name, sponsor: parsed.hostname.replace(/^www\./, ''), officialUrl: safeUrl, sourceUrl: safeUrl, created: today() }; if (!next.some(x => dedupeKey(x) === dedupeKey(a))) { next.push(a); count++; } } catch { rejected++; }
    });
    patch('awards', next); setPasteUrls(''); setToast(`${count} link${count === 1 ? '' : 's'} saved unverified${rejected ? `; ${rejected} invalid link${rejected === 1 ? '' : 's'} skipped` : ''}`);
  };
  const readCsvFile = async (file?: File) => {
    if (!file) return;
    const text = await file.text(); const rows = parseCsv(text);
    setCsvImportResult(null);
    setCsvRows(rows);
    setColumnMap(mapCsvHeaders(rows[0] || []));
  };
  const importCsv = () => {
    if (!csvRows.length) return;
    const { awards, result } = importCsvRows(csvRows, columnMap, store.awards, { today: today(), createId: uid });
    patch('awards', awards); setCsvImportResult(result); setCsvRows([]); if (fileRef.current) fileRef.current.value = '';
  };
  const saveMaterial = (m: Material) => {
    patch('materials', m.id ? store.materials.map(x => x.id === m.id ? m : x) : [...store.materials, { ...m, id: uid() }]);
    setMaterialModal(false); setToast(m.id ? 'Material updated' : 'Material saved');
  };
  const toggleTask = (id: string) => patch('tasks', store.tasks.map(t => t.id === id ? { ...t, done: !t.done } : t));
  const addTask = (awardId: string) => {
    const childId = taskChild[awardId] || children[0]?.id, text = taskText[awardId]?.trim();
    if (!childId || !text) return;
    patch('tasks', [...store.tasks, { id: uid(), awardId, childId, text, done: false }]); setTaskText(v => ({ ...v, [awardId]: '' }));
  };
  const generateChecklist = (awardId: string, childId: string) => {
    const award = store.awards.find(item => item.id === awardId);
    if (!award || !childId) return;
    const generated = createChecklistTasks([award], [childId], store.tasks, uid) as Task[];
    if (!generated.length) { setToast('A checklist already exists for this student'); return; }
    patch('tasks', [...store.tasks, ...generated]);
    setToast(`Added ${generated.length} suggested checklist steps`);
  };
  const attachMaterial = (taskId: string, materialId: string) => patch('tasks', store.tasks.map(t => t.id === taskId ? { ...t, materialId: materialId || undefined } : t));
  const exportData = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'college-prep-local-backup.json'; a.click(); URL.revokeObjectURL(url);
  };
  const clearData = () => { if (!window.confirm('Permanently clear every profile, award, checklist and material saved in this browser? This cannot be undone.')) return; setStore({ ...blankStore, curatedCatalogVersion: CURATED_CATALOG_VERSION }); localStorage.removeItem(STORE_KEY); setToast('All local data cleared'); };
  const confirmPageVisit = (a: Award) => {
    const officialUrl = safeHttpUrl(a.officialUrl);
    if (!officialUrl) { setToast('Add a valid HTTP or HTTPS sponsor URL before confirming'); return; }
    window.open(officialUrl, '_blank', 'noopener,noreferrer');
    if (window.confirm('Did you open the sponsor page and manually confirm this award is listed there?')) {
      patch('awards', store.awards.map(x => x.id === a.id ? { ...x, verification: 'confirmed' } : x));
      setToast('Marked as manually confirmed by you');
    }
  };
  const activeNav = nav.find(n => n.href === loc)?.label || 'Overview';
  const shell = (content: ReactNode) => <div className="app-shell">
    <aside className="sidebar">
      <Link href="/" className="brand"><span className="brand-mark"><GraduationCap size={20}/></span><span><strong>College Prep</strong><small>FAMILY WORKSPACE</small></span></Link>
      <div className="side-caption">YOUR SPACE</div>
      <nav aria-label="Main navigation">{nav.map(n => { const Icon = n.icon; return <Link key={n.href} href={n.href} className={`nav-link ${loc === n.href ? 'is-active' : ''}`} data-testid={`link-nav-${n.label.toLowerCase().replace(/\s/g, '-')}`}><Icon size={17}/><span>{n.label}</span>{n.href === '/digest' && taskCount > 0 && <i>{taskCount}</i>}</Link>; })}</nav>
      <div className="sidebar-bottom"><div className="local-note"><ShieldCheck size={16}/><p><b>Private by design</b><br/>Your family's notes stay on this browser.</p></div><span className="side-foot">A little more organized, together.</span></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="mobile-brand"><GraduationCap size={20}/> College Prep</div><div className="crumb">FAMILY WORKSPACE <span>/</span> {activeNav.toUpperCase()}</div><Link className="top-action" href="/settings"><ShieldCheck size={15}/> Local-only data</Link></header><div className="page-wrap">{content}</div></main>
    {toast && <div className="toast" role="status"><CheckCircle2 size={17}/>{toast}</div>}
    {childModal !== false && <ChildEditor initial={childModal} onClose={() => setChildModal(false)} onSave={saveChild}/>}
    {awardModal !== false && <AwardEditor initial={awardModal} onClose={() => setAwardModal(false)} onSave={saveAward}/>}
    {materialModal !== false && <MaterialEditor initial={materialModal} children={children} onClose={() => setMaterialModal(false)} onSave={saveMaterial}/>}
  </div>;

  return <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Switch>
    <Route path="/">{shell(<Overview store={store} matches={matches} setAwardModal={setAwardModal} setChildModal={setChildModal} setLoc={setLoc}/>)}</Route>
    <Route path="/scholarships">{shell(<section className="fade-up">
       <PageHeading eyebrow="THE OPPORTUNITY SHELF" title="Scholarships" desc="Bring the possibilities you find into one thoughtful place. Import a list, save links, or add an award by hand." action={<button className="button primary" onClick={() => setAwardModal(null)}><Plus size={16}/> Add award</button>}/>
       <div className="catalog-note"><ShieldCheck size={16}/><p><b>Starter scholarship list loaded.</b> {store.awards.filter(a => a.sourceCheckedOn).length} listings have sponsor pages reviewed as of Dec. 18, 2026. Awards and deadlines can change; open the sponsor page before applying. Your child profiles and saved materials remain in this browser.</p></div>
       <div className="import-grid">
        <div className="panel import-panel"><div className="panel-head"><span className="icon-square"><Import size={17}/></span><div><h3>Import a list</h3><p>CSV files stay on this device.</p></div></div>
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={e => readCsvFile(e.target.files?.[0])} className="file-input" aria-label="Choose CSV file" data-testid="input-csv"/>
          {!csvRows.length ? <button className="button secondary full" onClick={() => fileRef.current?.click()}><Import size={15}/> Choose CSV file</button> : <div className="csv-map">
            <p className="tiny-help">{csvRows.length - 1} rows found. Match your column headings below.</p>
            <div className="mapping-grid">{['name','sponsor','amount','deadline','officialUrl','sourceUrl','states','grades','gpa','major','traits','eligibility','requirements','effort'].map(f => <label key={f}>{f === 'officialUrl' ? 'Application / official page URL' : f === 'sourceUrl' ? 'Eligibility & requirements page URL' : f[0].toUpperCase() + f.slice(1)}<select value={columnMap[f] ?? ''} onChange={e => setColumnMap({ ...columnMap, [f]: e.target.value })}><option value="">Not mapped</option>{(csvRows[0] || []).map((h, i) => <option value={i} key={i}>{h || `Column ${i + 1}`}</option>)}</select></label>)}</div>
            <button className="button primary full" onClick={importCsv}>Import {csvRows.length - 1} rows</button>
          </div>}
          <p className="tiny-help">Recognizes common heading synonyms. Imported records always begin unverified.</p>
          {csvImportResult && <div className="csv-import-result" role="status" aria-live="polite">
            <h4>Import complete</h4>
            <p>{csvImportResult.imported} imported · {csvImportResult.skipped.length} skipped</p>
            {csvImportResult.skipped.length > 0
              ? <ul>{csvImportResult.skipped.map((row, index) => <li key={`${row.rowNumber}-${index}`}><b>CSV row {row.rowNumber}: {row.name}</b><span>{row.reason}</span></li>)}</ul>
              : <p className="tiny-help">Every row was imported as an unverified award.</p>}
          </div>}
        </div>
        <div className="panel import-panel"><div className="panel-head"><span className="icon-square coral"><Link2 size={17}/></span><div><h3>Save links to review</h3><p>We'll create a blank record from each URL.</p></div></div><textarea value={pasteUrls} onChange={e => setPasteUrls(e.target.value)} rows={4} placeholder="Paste official or source URLs, one per line" aria-label="Paste scholarship URLs" data-testid="input-paste-urls"/><button className="button secondary full" onClick={addLinks}><Plus size={15}/> Add pasted links</button><p className="tiny-help">No page is opened or read by this app. Add the award details yourself.</p></div>
      </div>
      <div className="toolbar"><div className="searchbox"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by name, sponsor or keywords" aria-label="Search awards" data-testid="input-search-awards"/></div>
        <label className="select-wrap"><Users size={15}/><select value={filterChild} onChange={e => setFilterChild(e.target.value)} aria-label="Filter by child"><option value="all">All children</option>{children.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select><ChevronDown size={14}/></label>
        <label className="select-wrap"><Filter size={15}/><select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} aria-label="Filter awards"><option value="all">All records</option><option value="unverified">Unverified</option><option value="flags">Safety flags</option></select><ChevronDown size={14}/></label>
        <label className="select-wrap"><ArrowDownUp size={15}/><select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort awards"><option value="deadline">Deadline soon</option><option value="amount">Largest amount</option><option value="effort">Lowest effort</option></select><ChevronDown size={14}/></label>
        <button className="button subtle" onClick={removeExpired}><Trash2 size={15}/> Remove expired</button>
      </div>
      {visibleAwards.length ? <div className="award-list">{visibleAwards.map(a => <AwardCard key={a.id} award={a} children={children} matches={matches} tasks={store.tasks.filter(t => t.awardId === a.id)} materials={store.materials} active={activeAward === a.id} onToggle={() => setActiveAward(activeAward === a.id ? '' : a.id)} onEdit={() => setAwardModal(a)} onDelete={() => { if (window.confirm(`Remove ${a.name}?`)) { patch('awards', store.awards.filter(x => x.id !== a.id)); patch('tasks', store.tasks.filter(t => t.awardId !== a.id)); } }} onVerify={() => confirmPageVisit(a)} generateChecklist={generateChecklist} taskChild={taskChild[a.id] || children[0]?.id || ''} setTaskChild={id => setTaskChild({ ...taskChild, [a.id]: id })} taskText={taskText[a.id] || ''} setTaskText={v => setTaskText({ ...taskText, [a.id]: v })} addTask={() => addTask(a.id)} toggleTask={toggleTask} removeTask={id => patch('tasks', store.tasks.filter(t => t.id !== id))} attachMaterial={attachMaterial}/>)}</div> : <Empty title={store.awards.length ? 'No awards match those filters' : 'Your shelf is ready'} text={store.awards.length ? 'Try another search or loosen a filter.' : 'Import a CSV, paste a link you found, or add an award by hand. There are no active starter listings yet.'} action={!store.awards.length ? <button className="button primary" onClick={() => setAwardModal(null)}><Plus size={15}/> Add your first award</button> : undefined}/>}
      <section className="directory-section" aria-labelledby="directory-heading">
        <div className="section-title directory-heading"><div><span className="eyebrow">KEEP SEARCHING</span><h2 id="directory-heading" className="font-editorial">Scholarship directories</h2></div></div>
        <p className="directory-intro">Use these links as discovery sources to find possible leads. Confirm current eligibility and deadlines, then apply through the scholarship provider’s official page. Some providers use an outside application portal.</p>
         <div className="directory-location-check">
           <label>Check regional listings for <select value={filterChild} onChange={e => setFilterChild(e.target.value)} aria-label="Choose a student for regional foundation matching"><option value="all">Choose a student</option>{children.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
           <p>{directoryProfile?.county || directoryProfile?.schoolDistrict
             ? `Comparing ${directoryProfile.name}'s profile location with the service areas named by each directory.`
             : 'Add a county or school district to a student profile to highlight named service areas.'}</p>
         </div>
         <div className="directory-grid">{scholarshipDirectories.map(group => <article className="panel directory-card" key={group.title}>
          <h3>{group.title}</h3><p>{group.description}</p>
           <ul>{[...group.sources].sort((a, b) => Number(directoryAreaStatus(b, directoryProfile) === 'matched') - Number(directoryAreaStatus(a, directoryProfile) === 'matched')).map(source => {
             const areaStatus = group.title === 'Regional community foundations' ? directoryAreaStatus(source, directoryProfile) : '';
             return <li key={source.name}>
               <a href={source.url} target="_blank" rel="noopener noreferrer" data-testid={`link-directory-${source.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{source.name}<ExternalLink size={13} aria-hidden="true"/></a>
               {areaStatus && <span className={`directory-area-status ${areaStatus}`}>{areaStatus === 'matched' ? 'Area listed' : areaStatus === 'unknown' ? 'No exact area listed' : areaStatus === 'no-location' ? 'Add profile location' : 'Choose a student'}</span>}
               {source.regionNote && <small className="directory-region-note">{source.regionNote}</small>}
               {source.serviceAreaEvidence?.length ? <small className="directory-region-note">Named district awards: {source.serviceAreaEvidence.map((evidence, index) => <span key={evidence.name}>{index > 0 ? ', ' : ''}<a className="directory-evidence-link" href={evidence.url} target="_blank" rel="noopener noreferrer">{evidence.name}</a></span>)}</small> : null}
             </li>;
           })}</ul>
        </article>)}</div>
         <p className="directory-eligibility-note"><ShieldCheck size={15}/> A listed area is only a discovery hint. Always confirm current service-area rules and award eligibility directly with the foundation.</p>
      </section>
      <p className="stop-note"><ShieldCheck size={16}/> Stop before submitting: this workspace helps organize, not apply. Review every requirement and complete any application yourself on the sponsor's site.</p>
    </section>)}</Route>
    <Route path="/children">{shell(<section className="fade-up"><PageHeading eyebrow="THE PEOPLE BEHIND THE PLAN" title="Children" desc="Keep each student's details together to make eligibility checks more useful." action={<button className="button primary" onClick={() => setChildModal(null)}><Plus size={16}/> Add child</button>}/>
      {!children.length ? <Empty title="Start with a student profile" text="Add a nickname and the details you want to use for matching. Only enter information you're comfortable keeping in this browser." action={<button className="button primary" onClick={() => setChildModal(null)}><Plus size={15}/> Add a child</button>}/> :
       <div className="children-grid">{children.map((c, i) => <article className="child-card panel" key={c.id}><div className="child-top"><div className={`avatar avatar-${i % 3}`}>{c.name.slice(0, 1).toUpperCase()}</div><div><span className="eyebrow">STUDENT PROFILE</span><h2>{c.name}</h2></div><button className="icon-button" aria-label={`Edit ${c.name}`} onClick={() => setChildModal(c)}><Settings size={16}/></button></div><div className="profile-facts"><Fact label="Grade" value={c.grade}/><Fact label="GPA" value={c.gpa}/><Fact label="State" value={c.state}/><Fact label="Intended major" value={c.major}/><Fact label="County" value={c.county || ''}/><Fact label="School district" value={c.schoolDistrict || ''}/></div><div className="profile-copy"><span>Activities</span><p>{c.activities || 'Not added yet'}</p></div><div className="profile-copy"><span>Eligibility traits</span><p>{c.traits || 'Not added yet'}</p></div><div className="child-footer"><button className="button secondary" onClick={() => { setChildPage(c.id); setLoc('/scholarships'); setFilterChild(c.id); }}><Search size={14}/> Find matches</button><button className="text-danger" onClick={() => removeChild(c.id)}><Trash2 size={14}/> Delete profile</button></div></article>)}</div>}</section>)}</Route>
    <Route path="/materials">{shell(<section className="fade-up"><PageHeading eyebrow="REUSE WITH CARE" title="Materials" desc="Save text you already have so you can reference it while planning. Nothing is submitted for you." action={<button className="button primary" onClick={() => setMaterialModal(null)}><Plus size={16}/> Save material</button>}/>
      {!store.materials.length ? <Empty title="A home for useful drafts" text="Save a transcript note, activities list, or a past essay in your own words. These stay in this browser and are never sent to scholarship sites." action={<button className="button primary" onClick={() => setMaterialModal(null)}><Plus size={15}/> Save a material</button>}/> : <div className="materials-layout"><aside className="materials-filter"><span className="eyebrow">BY STUDENT</span><button className={childPage === 'all' ? 'filter-item chosen' : 'filter-item'} onClick={() => setChildPage('all')}>Everyone <b>{store.materials.length}</b></button>{children.map(c => <button key={c.id} className={childPage === c.id ? 'filter-item chosen' : 'filter-item'} onClick={() => setChildPage(c.id)}>{c.name}<b>{store.materials.filter(m => m.childId === c.id).length}</b></button>)}</aside><div className="material-list">{store.materials.filter(m => childPage === 'all' || m.childId === childPage).map(m => <article className="material-card panel" key={m.id}><div className="material-symbol"><FileText size={19}/></div><div className="material-main"><span className="eyebrow">{m.type} · {children.find(c => c.id === m.childId)?.name || 'Profile removed'}</span><h3>{m.title}</h3><p>{m.text.slice(0, 220)}{m.text.length > 220 ? '…' : ''}</p></div><div className="material-actions"><button className="icon-button" aria-label="Edit material" onClick={() => setMaterialModal(m)}><Settings size={16}/></button><button className="icon-button danger-icon" aria-label="Delete material" onClick={() => { if (window.confirm(`Delete ${m.title}?`)) { patch('materials', store.materials.filter(x => x.id !== m.id)); patch('tasks', store.tasks.map(t => t.materialId === m.id ? { ...t, materialId: undefined } : t)); } }}><Trash2 size={16}/></button></div></article>)}</div></div>}
      <div className="quiet-callout"><AlertTriangle size={16}/><p>Use saved materials only as references. Review and write any application responses yourself; this tool will not write essays or fill forms.</p></div>
    </section>)}</Route>
    <Route path="/digest">{shell(<Digest store={store} matches={matches}/>)}</Route>
    <Route path="/settings">{shell(<section className="fade-up"><PageHeading eyebrow="YOUR DATA, YOUR DEVICE" title="Settings" desc="Know what lives here, and take it with you or clear it when you want."/>
       <div className="settings-layout"><article className="panel privacy-card"><div className="privacy-icon"><ShieldCheck size={22}/></div><span className="eyebrow">LOCAL STORAGE</span><h2>This browser is the whole filing cabinet.</h2><p>Child profiles, saved awards, checklists and materials stay in this browser and are not sent to our server. Local data is <strong>not encrypted</strong>; anyone with access to this browser profile may be able to see it.</p><div className="privacy-metrics"><div><b>{children.length}</b><span>child profiles</span></div><div><b>{store.awards.length}</b><span>awards</span></div><div><b>{store.materials.length}</b><span>saved materials</span></div></div></article>
        <div className="settings-actions"><div className="panel setting-row"><div><h3>Export a backup</h3><p>Download your current records as a JSON file to keep somewhere private.</p></div><button className="button secondary" onClick={exportData}><ArrowRight size={15}/> Export data</button></div><div className="panel setting-row"><div><h3>Remove expired awards</h3><p>Delete awards whose deadline is before today, plus their checklist items.</p></div><button className="button secondary" onClick={removeExpired}><Trash2 size={15}/> Clean up</button></div><div className="panel setting-row destructive-row"><div><h3>Clear all local data</h3><p>This removes all profiles, awards, materials and checklists from this browser.</p></div><button className="button danger" onClick={clearData}><Trash2 size={15}/> Clear data</button></div></div>
      </div><div className="privacy-foot"><CircleHelp size={17}/><p>There is no account sync, encryption, email digest or background notification. The weekly digest is only visible here in the app.</p></div>
    </section>)}</Route>
    <Route component={NotFoundPage}/>
  </Switch></WouterRouter>;
}

function PageHeading({ eyebrow, title, desc, action }: { eyebrow: string; title: string; desc: string; action?: ReactNode }) {
  return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1 className="font-editorial">{title}</h1><p>{desc}</p></div>{action}</div>;
}
function Fact({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><b>{value || '—'}</b></div>; }
function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) { return <div className="empty-state"><div className="empty-art"><ClipboardList size={23}/><span/></div><h2 className="font-editorial">{title}</h2><p>{text}</p>{action}</div>; }

function Overview({ store, matches, setAwardModal, setChildModal, setLoc }: { store: Store; matches: (a: Award,c: Child)=>{status:string;reasons:string[]}; setAwardModal: (v: Award | null)=>void; setChildModal: (v: Child | null)=>void; setLoc: (v: string)=>void }) {
  const upcoming = store.awards.filter(a => a.deadline && a.deadline >= today()).sort((a,b) => a.deadline.localeCompare(b.deadline)).slice(0, 4);
  const topMatches = store.awards.flatMap(a => store.children.map(c => ({ a,c,m:matches(a,c) })).filter(x => x.m.status !== 'not qualified')).slice(0, 5);
  const daysTo = (d: string) => Math.ceil((new Date(`${d}T00:00:00`).getTime() - new Date(`${today()}T00:00:00`).getTime()) / 86400000);
  return <section className="fade-up"><div className="hero-panel"><div className="hero-copy"><span className="eyebrow light">A CALMER WAY THROUGH FINANCIAL AID</span><h1 className="font-editorial">The important dates,<br/><em>all in one place.</em></h1><p>Make room for the conversations that matter. Keep scholarship leads, student details and next steps close at hand.</p><div className="hero-actions"><button className="button cream" onClick={() => setLoc('/scholarships')}>Review scholarships <ArrowRight size={15}/></button><button className="button hero-quiet" onClick={() => setChildModal(null)}><Plus size={15}/> Add a student</button></div></div><div className="hero-stamp"><div className="stamp-ring"><span>FAMILY<br/>FINANCIAL<br/>AID NOTES</span><Heart size={16}/></div><span className="stamp-line">organized at your pace</span></div><div className="hero-grain"/></div>
    {!store.children.length && <div className="welcome-callout"><span className="callout-number">01</span><div><b>Begin with a student's profile</b><p>Add a grade, state and intended major to make eligibility checks useful. No sensitive identifiers needed.</p></div><button className="button secondary" onClick={() => setChildModal(null)}>Create profile <ArrowRight size={14}/></button></div>}
    <div className="overview-kpis"><div><span>On your shelf</span><b>{store.awards.length}</b><small>award leads</small></div><div><span>Students</span><b>{store.children.length}</b><small>profiles in this browser</small></div><div><span>Next steps</span><b>{store.tasks.filter(t => !t.done).length}</b><small>open checklist items</small></div><div><span>Needs a look</span><b>{store.awards.filter(a => a.verification === 'unverified').length}</b><small>unverified records</small></div></div>
    <div className="overview-columns"><div className="section-block"><div className="section-title"><div><span className="eyebrow">KEEP AN EYE ON</span><h2 className="font-editorial">Coming up</h2></div><button className="text-link" onClick={() => setLoc('/scholarships')}>All scholarships <ArrowRight size={14}/></button></div>{upcoming.length ? <div className="deadline-list">{upcoming.map(a => <div className="deadline-row" key={a.id}><div className="date-chip"><b>{new Date(`${a.deadline}T00:00:00`).getDate()}</b><span>{new Date(`${a.deadline}T00:00:00`).toLocaleString('en-US',{month:'short'}).toUpperCase()}</span></div><div className="deadline-text"><b>{a.name}</b><span>{a.sponsor || 'Sponsor not listed'} · {money(a.amount)}</span></div><span className={`deadline-count ${daysTo(a.deadline) <= 14 ? 'urgent' : ''}`}>{daysTo(a.deadline) === 0 ? 'Today' : `${daysTo(a.deadline)} days`}</span></div>)}</div> : <div className="mini-empty"><CalendarDays size={20}/><p>No upcoming deadlines on your shelf yet.</p><button className="text-link" onClick={() => setLoc('/scholarships')}>Add an award <ArrowRight size={13}/></button></div>}</div>
      <div className="section-block match-block"><div className="section-title"><div><span className="eyebrow">PROFILE CHECK</span><h2 className="font-editorial">Worth a closer look</h2></div><button className="text-link" onClick={() => setLoc('/scholarships')}>See all <ArrowRight size={14}/></button></div>{topMatches.length ? topMatches.slice(0, 4).map(({a,c,m}) => <div className="match-row" key={`${a.id}-${c.id}`}><span className="match-dot"><GraduationCap size={15}/></span><div><b>{a.name}</b><span>{c.name} · {m.status}</span></div><span className={`match-status ${m.status.replace(' ','-')}`}>{m.status}</span></div>) : <div className="mini-empty"><Users size={20}/><p>Add award and profile details to see possible matches.</p><button className="text-link" onClick={() => setLoc('/children')}>View profiles <ArrowRight size={13}/></button></div>}</div></div>
     <div className="overview-bottom"><div className="local-banner"><ShieldCheck size={19}/><div><b>Everything here stays on this browser.</b><span>It's local, not encrypted, and never synced to a server.</span></div><button className="text-link" onClick={() => setLoc('/settings')}>Privacy details <ArrowRight size={14}/></button></div><div className="note-quote"><span className="quote-mark">“</span><p>One small next step is still progress.</p><span>YOUR FAMILY WORKSPACE</span></div></div>
  </section>;
}

function AwardCard({ award:a, children, matches, tasks, materials, active, onToggle, onEdit, onDelete, onVerify, generateChecklist, taskChild, setTaskChild, taskText, setTaskText, addTask, toggleTask, removeTask, attachMaterial }: { award: Award; children: Child[]; matches: (a:Award,c:Child)=>{status:string;reasons:string[]}; tasks: Task[]; materials: Material[]; active: boolean; onToggle:()=>void; onEdit:()=>void; onDelete:()=>void; onVerify:()=>void; generateChecklist:(awardId:string,childId:string)=>void; taskChild:string; setTaskChild:(id:string)=>void; taskText:string; setTaskText:(s:string)=>void; addTask:()=>void; toggleTask:(id:string)=>void; removeTask:(id:string)=>void; attachMaterial:(taskId:string,materialId:string)=>void }) {
  const due = a.deadline ? new Date(`${a.deadline}T00:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : 'No deadline';
  const childMatches = children.map(c => ({ c, ...matches(a,c) }));
  const applicationUrl = safeHttpUrl(a.officialUrl);
  const requirementsUrl = safeHttpUrl(a.sourceUrl) || applicationUrl;
  const requirementsOnSamePage = Boolean(applicationUrl && requirementsUrl === applicationUrl);
  return <article className={`award-card panel ${active ? 'expanded' : ''}`} data-testid={`card-award-${a.id}`}><div className="award-main" onClick={onToggle} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onToggle(); }}>
      <div className="award-date"><CalendarDays size={15}/><span>{due}</span></div><div className="award-info"><div className="award-title-line"><h3>{a.name || 'Untitled award'}</h3>{a.scamFlags.length > 0 && <span className="scam-pill"><AlertTriangle size={12}/> Safety flag</span>}</div><p>{a.sponsor || 'Sponsor not listed'} <span>·</span> {money(a.amount)}</p><div className="award-tags">{a.effort && <span>{a.effort}h effort</span>}{a.major && <span>{a.major}</span>}{a.sourceCheckedOn && <span className="source-checked-pill">Source checked {new Date(`${a.sourceCheckedOn}T00:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</span>}<RecheckNotice award={a} compact/><span className={`verify-pill ${a.verification}`}>{a.verification === 'confirmed' ? <CheckCircle2 size={12}/> : <CircleHelp size={12}/>} {a.verification === 'confirmed' ? 'Manually confirmed' : a.sourceCheckedOn ? 'Recheck sponsor' : 'Unverified'}</span></div></div><ChevronDown className={`award-chevron ${active ? 'rotated' : ''}`} size={18}/></div>
    {active && <div className="award-detail"><div className="detail-tools"><button className="button secondary small" onClick={onEdit}>Edit details</button><button className="button secondary small" onClick={onDelete}><Trash2 size={13}/> Remove</button><button className="button primary small" onClick={onVerify}><ShieldCheck size={13}/> Open sponsor & confirm</button></div>
          <div className="detail-grid"><div><span className="eyebrow">MATCHING NOTES</span>{childMatches.length ? childMatches.map(({c,status,reasons}) => <div className="match-detail" key={c.id}><div><b>{c.name}</b><span className={`match-status ${status.replace(' ','-')}`}>{status}</span></div><p>{reasons.length ? reasons.join(' · ') : 'No structured conflicts found. Check the full requirements yourself.'}</p></div>) : <p className="detail-muted">Add a child profile to compare eligibility details.</p>}</div><div><span className="eyebrow">ELIGIBILITY & REQUIREMENTS</span><RecheckNotice award={a}/>{a.sourceCheckedOn && <p className="source-review-note">Official source reviewed {new Date(`${a.sourceCheckedOn}T00:00:00`).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}. Details may change; confirm on the sponsor page before applying.</p>}<p className="detail-copy">{a.eligibility || 'No free-text eligibility notes added.'}</p><p className="detail-copy">{a.requirements || 'No application requirements added.'}</p><div className="award-resource-links">{applicationUrl ? <a href={applicationUrl} target="_blank" rel="noopener noreferrer" className="official-link"><Link2 size={13}/> Open application / program page <ArrowRight size={12}/></a> : <span className="detail-muted">Application link not added yet.</span>}{requirementsUrl && <a href={requirementsUrl} target="_blank" rel="noopener noreferrer" className="official-link"><Link2 size={13}/> {requirementsOnSamePage ? 'Eligibility & requirements (same page)' : 'Eligibility & requirements'} <ArrowRight size={12}/></a>}</div></div></div>
      {a.scamFlags.length > 0 && <div className="scam-warning"><AlertTriangle size={16}/><div><b>Safety language to review</b><p>{a.scamFlags.join(' · ')}. This is a caution flag, not a determination that the award is fraudulent. Verify independently before sharing information or paying anything.</p></div></div>}
       <div className="checklist"><div className="checklist-head"><div><span className="eyebrow">YOUR NEXT STEPS</span><h4>Checklist <span>{tasks.filter(t=>t.done).length}/{tasks.length}</span></h4></div>{children.length > 0 && a.checklistItems && !tasks.some(t => t.childId === taskChild) && <button className="button secondary small" onClick={() => generateChecklist(a.id, taskChild)}>Create checklist for {children.find(c => c.id === taskChild)?.name || 'student'}</button>}</div><div className="generated-hint"><ClipboardList size={14}/> Suggested from the application steps; review and edit these before using them.</div>
        {tasks.map(t => <div className={`task-row ${t.done ? 'task-done' : ''}`} key={t.id}><button className={`checkbox ${t.done ? 'checked' : ''}`} aria-label={t.done ? 'Mark incomplete' : 'Mark complete'} onClick={() => toggleTask(t.id)}>{t.done && <Check size={12}/>}</button><span>{t.text}</span><select value={t.materialId || ''} aria-label="Attach reusable material" onChange={e => attachMaterial(t.id,e.target.value)}><option value="">No material</option>{materials.filter(m => m.childId === t.childId).map(m => <option key={m.id} value={m.id}>{m.title}</option>)}</select>{t.materialId && <span className="material-ref"><FileText size={12}/>{materials.find(m=>m.id===t.materialId)?.title}</span>}<button className="icon-button compact" aria-label="Remove checklist item" onClick={() => removeTask(t.id)}><X size={14}/></button></div>)}
        <div className="task-add">{children.length > 0 && <select aria-label="Checklist student" value={taskChild} onChange={e => setTaskChild(e.target.value)}>{children.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}<input value={taskText} onChange={e=>setTaskText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')addTask();}} placeholder="Add a checklist step" aria-label="New checklist step"/><button className="button secondary small" onClick={addTask} disabled={!children.length || !taskText.trim()}><Plus size={13}/> Add</button></div>
      </div><div className="stop-note compact-note"><ShieldCheck size={15}/> Stop before submitting. This app does not fill forms, write essays, or interact with scholarship sites for you.</div>
    </div>}
  </article>;
}

function Digest({ store, matches }: { store: Store; matches:(a:Award,c:Child)=>{status:string;reasons:string[]} }) {
  const recent = store.awards.filter(a => { const d = new Date(`${a.created || today()}T00:00:00`); const age = (Date.now() - d.getTime()) / 86400000; return age <= 7; }).flatMap(a => store.children.map(c => ({a,c,m:matches(a,c)})).filter(x=>x.m.status !== 'not qualified'));
  const upcoming = store.awards.filter(a=>a.deadline && a.deadline>=today()).sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,8);
  return <section className="fade-up"><PageHeading eyebrow="A WEEKLY PAUSE" title="Your digest" desc="A quiet look at what changed and what is getting closer. This summary lives here in the app only."/>
    <div className="digest-date"><CalendarDays size={16}/><span>THIS WEEK</span><b>{new Date().toLocaleDateString('en-US',{month:'long',day:'numeric'})}</b><small>In-app summary · not email or a notification</small></div>
    <div className="digest-grid"><div className="panel digest-panel"><div className="digest-panel-head"><div className="digest-icon"><Heart size={17}/></div><div><span className="eyebrow">NEW IN YOUR WORKSPACE</span><h2 className="font-editorial">Possible matches</h2></div><b className="digest-count">{recent.length}</b></div>{recent.length ? recent.map(({a,c,m})=><div className="digest-line" key={`${a.id}-${c.id}`}><div><b>{a.name}</b><span>{c.name} · {m.status}</span></div><span className={`match-status ${m.status.replace(' ','-')}`}>{m.status}</span></div>) : <div className="digest-empty"><CircleHelp size={19}/><p>No new local matches in the last seven days. Add a profile or award lead to start comparing.</p></div>}</div>
      <div className="panel digest-panel"><div className="digest-panel-head"><div className="digest-icon amber"><CalendarDays size={17}/></div><div><span className="eyebrow">ON THE HORIZON</span><h2 className="font-editorial">Upcoming deadlines</h2></div><b className="digest-count">{upcoming.length}</b></div>{upcoming.length ? upcoming.map(a=><div className="digest-line deadline-digest" key={a.id}><div><b>{a.name}</b><span>{a.sponsor || 'Sponsor not listed'} · {money(a.amount)}</span></div><time>{new Date(`${a.deadline}T00:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</time></div>) : <div className="digest-empty"><CalendarDays size={19}/><p>No future deadlines saved. When you find an opportunity, add its date to your shelf.</p></div>}</div></div>
    <div className="digest-disclaimer"><ShieldCheck size={16}/><span>Matches are based only on details you entered. Unknown information stays unknown; nothing is checked in the background.</span></div>
  </section>;
}

function ChildEditor({ initial, onClose, onSave }: { initial: Child | null; onClose:()=>void; onSave:(c:Child)=>void }) {
  const [form,setForm]=useState<Child>({...{id:'',name:'',grade:'',gpa:'',state:'',major:'',activities:'',traits:''}, ...initial, county:initial?.county || '', schoolDistrict:initial?.schoolDistrict || ''});
  const update=(key:keyof Child,value:string)=>setForm({...form,[key]:value});
  return <Modal title={initial?'Edit student profile':'Add a student'} onClose={onClose} className="student-modal"><form onSubmit={e=>{e.preventDefault();if(form.name.trim())onSave(form);}} className="form-grid student-editor">
    <label className="span-two">Name or nickname<input autoFocus required value={form.name} onChange={e=>update('name',e.target.value)} placeholder="What should we call them?"/></label>
    <label>Current grade<input value={form.grade} onChange={e=>update('grade',e.target.value)} placeholder="e.g. 11th grade"/></label><label>GPA<input value={form.gpa} onChange={e=>update('gpa',e.target.value)} placeholder="Optional, e.g. 3.6"/></label>
    <label>State<input value={form.state} onChange={e=>update('state',e.target.value)} placeholder="e.g. Oregon"/></label><label>Intended major<input value={form.major} onChange={e=>update('major',e.target.value)} placeholder="e.g. Environmental science"/></label>
    <label>County (optional)<input value={form.county || ''} onChange={e=>update('county',e.target.value)} placeholder="e.g. Lancaster"/></label><label>School district (optional)<input value={form.schoolDistrict || ''} onChange={e=>update('schoolDistrict',e.target.value)} placeholder="e.g. Example Area School District"/></label>
    <label className="span-two">Activities<textarea value={form.activities} onChange={e=>update('activities',e.target.value)} placeholder="Clubs, work, volunteering, interests"/></label><label className="span-two">Eligibility traits<textarea value={form.traits} onChange={e=>update('traits',e.target.value)} placeholder="Traits that may matter for eligibility (optional)"/></label>
    <p className="form-note span-two"><ShieldCheck size={14}/> No Social Security number fields. Only add details you choose to keep on this device.</p>
    <div className="modal-actions span-two"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" type="submit">{initial?'Save profile':'Create profile'}</button></div>
  </form></Modal>;
}
function AwardEditor({ initial, onClose, onSave }: { initial: Award | null; onClose:()=>void; onSave:(a:Award)=>void }) {
  const [form,setForm]=useState<Award>(initial || emptyAward());
  const update=(key:keyof Award,value:string)=>setForm({...form,[key]:value});
  return <Modal title={initial?'Edit award record':'Add an award'} onClose={onClose}><form className="form-grid" onSubmit={e=>{e.preventDefault();if(form.name.trim())onSave({...form,scamFlags:getScamFlags(form)});}}>
    <label className="span-two">Award name<input autoFocus required value={form.name} onChange={e=>update('name',e.target.value)} placeholder="Name as shown by the sponsor"/></label>
    <label>Sponsor<input value={form.sponsor} onChange={e=>update('sponsor',e.target.value)} placeholder="Organization or fund"/></label><label>Amount<input value={form.amount} onChange={e=>update('amount',e.target.value)} placeholder="e.g. 1,500"/></label>
    <label>Deadline<input type="date" value={form.deadline} onChange={e=>update('deadline',e.target.value)}/></label><label>Effort estimate (hours)<input type="number" min="0" step="0.5" value={form.effort} onChange={e=>update('effort',e.target.value)} placeholder="Optional"/></label>
    <label>Eligible states<input value={form.states} onChange={e=>update('states',e.target.value)} placeholder="Comma-separated"/></label><label>Eligible grades<input value={form.grades} onChange={e=>update('grades',e.target.value)} placeholder="Comma-separated"/></label>
    <label>Eligible counties<input value={form.counties} onChange={e=>update('counties',e.target.value)} placeholder="Exact county names, if restricted"/></label><label>Eligible school districts<input value={form.schoolDistricts} onChange={e=>update('schoolDistricts',e.target.value)} placeholder="Exact district names, if restricted"/></label>
    <label>Minimum GPA<input type="number" min="0" max="5" step="0.01" value={form.gpa} onChange={e=>update('gpa',e.target.value)} placeholder="Optional"/></label><label>Eligible majors<input value={form.major} onChange={e=>update('major',e.target.value)} placeholder="Comma-separated"/></label>
    <label className="span-two">Eligibility traits<input value={form.traits} onChange={e=>update('traits',e.target.value)} placeholder="Comma-separated traits or criteria"/></label>
    <label className="span-two">Free-text eligibility<textarea value={form.eligibility} onChange={e=>update('eligibility',e.target.value)} placeholder="Paste or summarize eligibility details for your own reference"/></label>
    <label className="span-two">Requirements<textarea value={form.requirements} onChange={e=>update('requirements',e.target.value)} placeholder="Summarize documents, essays, interviews, and submission instructions."/></label>
    <label className="span-two">Application checklist template<textarea value={form.checklistItems} onChange={e=>update('checklistItems',e.target.value)} placeholder="One action per line, such as request transcript or prepare essay"/></label>
    <label className="span-two">Application or official program page URL<input type="url" value={form.officialUrl} onChange={e=>update('officialUrl',e.target.value)} placeholder="https://"/></label><label className="span-two">Eligibility and requirements page URL<input type="url" value={form.sourceUrl} onChange={e=>update('sourceUrl',e.target.value)} placeholder="https://"/></label>
    {getScamFlags(form).length>0&&<div className="scam-warning span-two"><AlertTriangle size={15}/><span>Safety flag: {getScamFlags(form).join(' · ')}. This is a caution, not a fraud determination.</span></div>}
    <p className="form-note span-two"><CircleHelp size={14}/> Open the sponsor page and confirm current details yourself. Checklist templates are only reminders; review the official instructions before using them.</p>
    <div className="modal-actions span-two"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" type="submit">Save as unverified</button></div>
  </form></Modal>;
}
function MaterialEditor({ initial, children, onClose, onSave }: { initial: Material | null; children: Child[]; onClose:()=>void; onSave:(m:Material)=>void }) {
  const [form,setForm]=useState<Material>(initial || {id:'',childId:children[0]?.id||'',type:'Transcript',title:'',text:''});
  return <Modal title={initial?'Edit saved material':'Save a material'} onClose={onClose}><form className="form-grid" onSubmit={e=>{e.preventDefault();if(form.title.trim()&&form.childId)onSave(form);}}>
    {!children.length ? <div className="empty-inline span-two"><Users size={18}/><p>Add a student profile before saving a material.</p></div> : <>
      <label className="span-two">Student<select required value={form.childId} onChange={e=>setForm({...form,childId:e.target.value})}>{children.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
      <label>Type<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}>{['Transcript','Activity list','Past essay','Other'].map(t=><option key={t}>{t}</option>)}</select></label><label>Title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="A clear name for this material"/></label>
      <label className="span-two">Text<textarea required rows={8} value={form.text} onChange={e=>setForm({...form,text:e.target.value})} placeholder="Paste or write your own notes here. Nothing is sent anywhere."/></label>
      <p className="form-note span-two"><ShieldCheck size={14}/> Stored locally in this browser, not encrypted, and never sent to a scholarship site.</p>
      <div className="modal-actions span-two"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" type="submit">Save material</button></div>
    </>}
  </form></Modal>;
}
function Modal({title,children,onClose,className}:{title:string;children:ReactNode;onClose:()=>void;className?:string}) {
  useEffect(()=>{const fn=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);},[onClose]);
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><div className={`modal ${className || ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-head"><div><span className="eyebrow">COLLEGE PREP</span><h2 id="modal-title" className="font-editorial">{title}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18}/></button></div>{children}</div></div>;
}
function NotFoundPage() { return <div className="not-found"><div className="empty-art"><GraduationCap size={23}/></div><span className="eyebrow">PAGE NOT FOUND</span><h1 className="font-editorial">That page wandered off.</h1><p>Let's get back to the family workspace.</p><Link href="/" className="button primary">Back to overview <ArrowRight size={14}/></Link></div>; }

export default App;
