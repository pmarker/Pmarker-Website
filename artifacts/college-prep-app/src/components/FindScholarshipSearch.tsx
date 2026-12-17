import { useState, type FormEvent } from 'react';
import {
  getGetFindScholarshipSourceQueryKey,
  getSearchFindScholarshipsQueryKey,
  useGetFindScholarshipSource,
  useSearchFindScholarships,
  type FindScholarshipItem,
  type SearchFindScholarshipsParams,
} from '@workspace/api-client-react';
import { ArrowRight, BookOpenCheck, ChevronLeft, ChevronRight, ExternalLink, Import, LoaderCircle, Search, ShieldCheck } from 'lucide-react';

export type LocalScholarshipImport = {
  id: string;
  providerId?: string;
  name: string;
  sponsor: string;
  amount: string;
  currency?: string;
  deadline: string;
  states: string;
  grades: string;
  gpa: string;
  major: string;
  traits: string;
  eligibility: string;
  requirements: string;
  officialUrl: string;
  sourceUrl: string;
  verification: 'unverified';
  scamFlags: string[];
  effort: string;
  created: string;
  sourceQuotes?: string;
  reviewedAt?: string;
  checkedAt?: string;
};

type SearchDraft = {
  q: string;
  country: string;
  level: string;
  field: string;
  status: 'all' | 'open' | 'closed';
  closingWithinDays: string;
  sort: SearchFindScholarshipsParams['sort'];
};

const initialDraft: SearchDraft = {
  q: '',
  country: '',
  level: '',
  field: '',
  status: 'open',
  closingWithinDays: '',
  sort: 'relevance',
};

const valueText = (value: unknown): string => {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (Array.isArray(value)) return value.map(valueText).filter(Boolean).join(', ');
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return valueText(object.name ?? object.title ?? object.label ?? object.value ?? object.amount ?? object.description);
  }
  return '';
};

function pick(record: FindScholarshipItem, keys: string[]): string {
  for (const key of keys) {
    const value = valueText(record[key]);
    if (value) return value;
  }
  return '';
}

function safeHttpUrl(value: string): string {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
}

function scholarshipId(item: FindScholarshipItem): string {
  return pick(item, ['id', 'slug', 'scholarshipId']);
}

function scholarshipTitle(item: FindScholarshipItem): string {
  return pick(item, ['title', 'name', 'scholarshipName', 'scholarship']) || 'Untitled scholarship';
}

function amountText(item: FindScholarshipItem): string {
  return pick(item, ['amount', 'awardAmount', 'fundingAmount', 'value']);
}

function quoteList(value: unknown): string[] {
  if (typeof value === 'string') return value ? [value] : [];
  if (Array.isArray(value)) {
    return value.map(entry => {
      if (typeof entry === 'string') return entry;
      if (!entry || typeof entry !== 'object') return '';
      const item = entry as Record<string, unknown>;
      const label = valueText(item.field ?? item.fact ?? item.label);
      const quote = valueText(item.quote ?? item.text ?? item.sentence ?? item.value);
      return label && quote ? `${label}: “${quote}”` : quote;
    }).filter(Boolean);
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([label, quote]) => {
        const text = valueText(quote);
        return text ? `${label}: “${text}”` : '';
      })
      .filter(Boolean);
  }
  return [];
}

function formatDate(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function FindScholarshipSearch({
  importedIds,
  onImport,
}: {
  importedIds: string[];
  onImport: (award: LocalScholarshipImport) => void;
}) {
  const [draft, setDraft] = useState<SearchDraft>(initialDraft);
  const [submitted, setSubmitted] = useState<SearchFindScholarshipsParams | undefined>();
  const [detailsId, setDetailsId] = useState('');
  const search = useSearchFindScholarships(submitted, {
    query: {
      enabled: Boolean(submitted),
      queryKey: getSearchFindScholarshipsQueryKey(submitted),
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  });
  const details = useGetFindScholarshipSource(detailsId, {
    query: {
      enabled: Boolean(detailsId),
      queryKey: getGetFindScholarshipSourceQueryKey(detailsId),
      staleTime: 5 * 60_000,
    },
  });

  const runSearch = (event: FormEvent) => {
    event.preventDefault();
    const params: SearchFindScholarshipsParams = {
      page: 0,
      size: 20,
      sort: draft.sort || 'updated',
      status: draft.status,
      ...(draft.q.trim() ? { q: draft.q.trim() } : {}),
      ...(draft.country.trim() ? { country: draft.country.trim().toUpperCase() } : {}),
      ...(draft.level ? { level: draft.level as SearchFindScholarshipsParams['level'] } : {}),
      ...(draft.field.trim() ? { field: draft.field.trim() } : {}),
      ...(draft.closingWithinDays ? { closingWithinDays: Number(draft.closingWithinDays) } : {}),
    };
    setSubmitted(params);
  };

  const updatePage = (page: number) => {
    if (submitted) setSubmitted({ ...submitted, page });
  };

  const importItem = (item: FindScholarshipItem, detail?: FindScholarshipItem) => {
    const record = detail ? { ...item, ...detail } : item;
    const officialUrl = safeHttpUrl(pick(record, ['sourceUrl', 'officialUrl', 'url', 'website']));
    const amount = amountText(record);
    const currency = pick(record, ['currency', 'currencyCode']);
    const name = scholarshipTitle(record);
    const eligibility = pick(record, ['eligibility', 'eligibilitySummary', 'description', 'summary', 'subject']);
    const requirements = pick(record, ['requirements', 'applicationRequirements']);
    const quotes = quoteList(record.quotes);
    onImport({
      id: '',
      providerId: scholarshipId(record),
      name,
      sponsor: pick(record, ['organizationName', 'universityName', 'organization', 'university', 'funder', 'sponsor', 'provider']),
      amount,
      currency,
      deadline: pick(record, ['deadline', 'closingDate', 'closeDate', 'applicationDeadline']),
      states: '',
      grades: '',
      gpa: '',
      major: pick(record, ['field', 'subject', 'discipline']),
      traits: '',
      eligibility,
      requirements,
      officialUrl,
      sourceUrl: officialUrl,
      verification: 'unverified',
      scamFlags: [],
      effort: '',
      created: new Date().toISOString().slice(0, 10),
      sourceQuotes: quotes.join('\n'),
      reviewedAt: pick(record, ['reviewedAt']),
      checkedAt: pick(record, ['checkedAt']),
    });
  };

  const getErrorMessage = (error: unknown): string => {
    if (!error || typeof error !== 'object') return 'Search failed. Please try again.';
    const value = error as { message?: string; data?: { error?: string; retryAfterSeconds?: number | null } };
    const message = value.data?.error || value.message || 'Search failed. Please try again.';
    if (value.data?.retryAfterSeconds) return `${message}. Try again in about ${value.data.retryAfterSeconds} seconds.`;
    return message;
  };

  const detailRecord = details.data?.item;
  const detailQuotes = detailRecord ? quoteList(detailRecord.quotes) : [];
  const detailReviewedAt = valueText(detailRecord?.reviewedAt);
  const detailCheckedAt = valueText(detailRecord?.checkedAt);
  const items = search.data?.items ?? [];

  return (
    <section className="find-api panel" aria-labelledby="find-api-heading">
      <div className="find-api-head">
        <div className="find-api-mark"><BookOpenCheck size={18}/></div>
        <div>
          <span className="eyebrow">SOURCE-CITED LISTINGS</span>
          <h2 id="find-api-heading" className="font-editorial">Search FindScholarship</h2>
          <p>Search filters go to FindScholarship through this app’s server. Keep student names and private details out of search terms; profiles and materials stay in this browser.</p>
        </div>
      </div>
      <form className="find-api-filters" onSubmit={runSearch}>
        <label className="find-query"><span>Search terms</span><input value={draft.q} onChange={e => setDraft({ ...draft, q: e.target.value })} maxLength={160} placeholder="Subject, field, or university" data-testid="input-provider-query"/></label>
        <label><span>Country</span><input value={draft.country} onChange={e => setDraft({ ...draft, country: e.target.value.replace(/[^a-z]/gi, '').slice(0, 2) })} maxLength={2} placeholder="2-letter code" data-testid="input-provider-country"/></label>
        <label><span>Degree level</span><select value={draft.level} onChange={e => setDraft({ ...draft, level: e.target.value })} data-testid="select-provider-level"><option value="">Any level</option><option value="BACHELOR">Bachelor</option><option value="MASTER">Master</option><option value="PHD">PhD</option><option value="POSTDOC">Postdoc</option><option value="EXCHANGE">Exchange</option></select></label>
        <label><span>Field</span><input value={draft.field} onChange={e => setDraft({ ...draft, field: e.target.value })} maxLength={120} placeholder="Optional subject" data-testid="input-provider-field"/></label>
        <label><span>Listing status</span><select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as SearchDraft['status'] })} data-testid="select-provider-status"><option value="open">Open</option><option value="all">All</option><option value="closed">Closed</option></select></label>
        <label><span>Closing within</span><select value={draft.closingWithinDays} onChange={e => setDraft({ ...draft, closingWithinDays: e.target.value })} data-testid="select-closing-window"><option value="">Any date</option><option value="30">30 days</option><option value="90">90 days</option><option value="180">180 days</option><option value="365">365 days</option></select></label>
        <label><span>Sort by</span><select value={draft.sort} onChange={e => setDraft({ ...draft, sort: e.target.value as SearchDraft['sort'] })} data-testid="select-provider-sort"><option value="relevance">Relevance</option><option value="deadline">Deadline</option><option value="amount">Amount</option><option value="updated">Recently updated</option><option value="newest">Newest</option><option value="name">Name</option></select></label>
        <button className="button primary find-search-button" type="submit" disabled={search.isFetching} data-testid="button-search-provider"><Search size={15}/>{search.isFetching ? 'Searching…' : 'Search listings'}</button>
      </form>
      <div className="find-api-footnote"><ShieldCheck size={14}/><span>Read-only search. Results are not applications. Open the sponsor’s page and verify details before applying.</span></div>
      {search.error && <div className="find-api-error" role="alert">{getErrorMessage(search.error)}</div>}
      {search.data && (
        <>
          <div className="find-results-summary">
            <span>{search.data.totalItems.toLocaleString()} listings · page {search.data.page + 1} of {Math.max(search.data.totalPages, 1)}</span>
            <span className="find-quota">
              {search.data.rateLimits.perMinuteRemaining !== null && `Minute requests left: ${search.data.rateLimits.perMinuteRemaining}`}
              {search.data.rateLimits.monthlyRemaining !== null && ` · Monthly requests left: ${search.data.rateLimits.monthlyRemaining}`}
            </span>
          </div>
          {items.length ? <div className="find-results">
            {items.map((item, index) => {
              const id = scholarshipId(item);
              const rawTitle = pick(item, ['title', 'name', 'scholarshipName', 'scholarship']);
              const title = rawTitle || 'Untitled scholarship';
              const officialUrl = safeHttpUrl(pick(item, ['sourceUrl', 'officialUrl', 'url', 'website']));
              const sponsor = pick(item, ['organizationName', 'universityName', 'organization', 'university', 'funder', 'sponsor', 'provider']);
              const amount = amountText(item);
              const currency = pick(item, ['currency', 'currencyCode']);
              const deadline = pick(item, ['deadline', 'closingDate', 'closeDate', 'applicationDeadline']);
              const alreadyImported = id ? importedIds.includes(id) : false;
              const active = detailsId === id;
              return (
                <article className="find-result" key={id || `${title}-${index}`} data-testid={`provider-result-${id || index}`}>
                  <div className="find-result-main">
                    <div className="find-result-copy">
                      <h3>{title}</h3>
                      <p>{[sponsor, amount && `${amount}${currency ? ` ${currency}` : ''}`, deadline && `Deadline ${formatDate(deadline)}`].filter(Boolean).join(' · ') || 'Open source details for more information'}</p>
                      <div className="find-result-tags">
                        {pick(item, ['level', 'degreeLevel']) && <span>{pick(item, ['level', 'degreeLevel'])}</span>}
                        {pick(item, ['field', 'subject', 'discipline']) && <span>{pick(item, ['field', 'subject', 'discipline'])}</span>}
                        {pick(item, ['country', 'countryCode']) && <span>{pick(item, ['country', 'countryCode'])}</span>}
                      </div>
                    </div>
                    {officialUrl && <a className="find-source-link" href={officialUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={13}/> Official source</a>}
                  </div>
                  <div className="find-result-actions">
                    <button className="button secondary small" type="button" onClick={() => setDetailsId(active ? '' : id)} disabled={!id} data-testid={`button-evidence-${id || index}`}>{active ? 'Hide source notes' : 'View source notes'}<ArrowRight size={13}/></button>
                    <button className="button primary small" type="button" onClick={() => importItem(item, active && detailRecord ? detailRecord : undefined)} disabled={!rawTitle || alreadyImported} data-testid={`button-import-provider-${id || index}`}><Import size={13}/>{alreadyImported ? 'Already saved' : 'Save locally'}</button>
                  </div>
                  {active && (
                    <div className="find-evidence">
                      {details.isLoading ? <p className="find-muted"><LoaderCircle className="spin" size={14}/> Loading source evidence…</p> : details.error ? <p className="find-api-error" role="alert">{getErrorMessage(details.error)}</p> : (
                        <>
                          <div className="find-evidence-meta">
                            {detailReviewedAt && <span>Human reviewed {formatDate(detailReviewedAt)}</span>}
                            {detailCheckedAt && <span>Checked {formatDate(detailCheckedAt)}</span>}
                          </div>
                          {detailQuotes.length ? <ul>{detailQuotes.map((quote, quoteIndex) => <li key={`${id}-quote-${quoteIndex}`}>{quote}</li>)}</ul> : <p className="find-muted">No fact quotes were returned. Review the official source yourself.</p>}
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div> : <div className="find-empty">No listings matched these filters. Try a broader search.</div>}
          <div className="find-pagination">
            <button className="button secondary small" type="button" onClick={() => updatePage(search.data!.page - 1)} disabled={search.data.page <= 0 || search.isFetching}><ChevronLeft size={14}/> Previous</button>
            <span>Showing page {search.data.page + 1} of {Math.max(search.data.totalPages, 1)}</span>
            <button className="button secondary small" type="button" onClick={() => updatePage(search.data!.page + 1)} disabled={search.data.page + 1 >= search.data.totalPages || search.isFetching}>Next <ChevronRight size={14}/></button>
          </div>
          <p className="find-attribution">Catalogue data belongs to FindScholarship. Each record links to the university or funder’s source page; confirm current details with the sponsor before applying.</p>
        </>
      )}
    </section>
  );
}
