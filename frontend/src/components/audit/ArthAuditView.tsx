import { useMemo, useState } from 'react';
import { Search, Files, Link2, Flag, ArrowUpRight, CheckCheck, CircleAlert, Info, ListChecks, Grid2X2, Check, X, Undo2 } from 'lucide-react';
import { EvidencePair, FindingValues } from '@/components/ui/EvidencePair';
import {
  Button,
  Card,
  Disclosure,
  InfoHelp,
  CardContent,
  CardHeader,
} from '@/components/ui/primitives';
import { SimilarityHeatmap } from '@/components/audit/SimilarityHeatmap';
import {
  getFindingTypeLabel,
  getStatusLabel,
  RIGHTS_IMPACT_META,
  SEVERITY_META,
} from '@/lib/labels';
import { formatSimilarity } from '@/lib/utils';
import type {
  AlignmentRow,
  AlignmentStatus,
  AuditResponse,
  FindingSeverity,
  FindingType,
} from '@/types/api';

export type ReviewDisposition = 'pending' | 'confirmed' | 'dismissed';

interface ArthAuditViewProps {
  result: AuditResponse;
  dispositions: Record<string, ReviewDisposition>;
  onSetDisposition: (rowKey: string, value: ReviewDisposition) => void;
}

export function getRowKey(row: AlignmentRow, index: number): string {
  return `${row.source_id ?? 'none'}-${row.target_id ?? 'none'}-${index}`;
}

export function ArthAuditView({
  result,
  dispositions,
  onSetDisposition,
}: ArthAuditViewProps) {
  const [statusFilter, setStatusFilter] = useState<AlignmentStatus | 'all'>(
    'all',
  );
  const [severityFilter, setSeverityFilter] = useState<FindingSeverity | 'all'>(
    'all',
  );
  const [typeFilter, setTypeFilter] = useState<FindingType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const findingSummary = useMemo(() => {
    const counts: Record<FindingType, number> = {
      AMOUNT_MISMATCH: 0,
      DATE_MISMATCH: 0,
      NUMBER_MISMATCH: 0,
      ELIGIBILITY_MISMATCH: 0,
      MISSING_CLAUSE: 0,
      EXTRA_CLAUSE: 0,
      REVIEW_REQUIRED: 0,
    };
    for (const row of result.alignments) {
      for (const finding of row.findings) {
        counts[finding.type] += 1;
      }
    }
    return counts;
  }, [result.alignments]);

  const filteredAlignments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return result.alignments
      .map((row, index) => ({ row, key: getRowKey(row, index) }))
      .filter(({ row }) => {
        if (statusFilter !== 'all' && row.status !== statusFilter) return false;
        if (
          severityFilter !== 'all' &&
          !row.findings.some((f) => f.severity === severityFilter)
        ) {
          return false;
        }
        if (
          typeFilter !== 'all' &&
          !row.findings.some((f) => f.type === typeFilter)
        ) {
          return false;
        }
        if (query) {
          const haystack = [
            row.source_id,
            row.target_id,
            row.source_text,
            row.target_text,
            ...row.findings.map(
              (f) =>
                `${f.explanation} ${f.source_value ?? ''} ${f.target_value ?? ''}`,
            ),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      });
  }, [
    result.alignments,
    statusFilter,
    severityFilter,
    typeFilter,
    searchQuery,
  ]);

  const findingOptions: Array<{
    type: FindingType;
    label: string;
    count: number;
  }> = [
    {
      type: 'AMOUNT_MISMATCH',
      label:
        result.document_type === 'government'
          ? 'Amount discrepancy'
          : 'Amount difference',
      count: findingSummary.AMOUNT_MISMATCH,
    },
    {
      type: 'DATE_MISMATCH',
      label:
        result.document_type === 'government'
          ? 'Deadline / date discrepancy'
          : 'Date difference',
      count: findingSummary.DATE_MISMATCH,
    },
    {
      type: 'ELIGIBILITY_MISMATCH',
      label:
        result.document_type === 'government'
          ? 'Eligibility discrepancy'
          : 'Scope / condition difference',
      count: findingSummary.ELIGIBILITY_MISMATCH,
    },
    {
      type: 'NUMBER_MISMATCH',
      label:
        result.document_type === 'government'
          ? 'Numerical discrepancy'
          : 'Numerical difference',
      count: findingSummary.NUMBER_MISMATCH,
    },
    {
      type: 'MISSING_CLAUSE',
      label: getFindingTypeLabel('MISSING_CLAUSE', result.document_type),
      count: findingSummary.MISSING_CLAUSE,
    },
    {
      type: 'EXTRA_CLAUSE',
      label: getFindingTypeLabel('EXTRA_CLAUSE', result.document_type),
      count: findingSummary.EXTRA_CLAUSE,
    },
    {
      type: 'REVIEW_REQUIRED',
      label: getFindingTypeLabel('REVIEW_REQUIRED', result.document_type),
      count: findingSummary.REVIEW_REQUIRED,
    },
  ];

  const [showFilters, setShowFilters] = useState(false);
  const filterCount = [statusFilter, typeFilter, severityFilter].filter(value => value !== 'all').length
    + Number(Boolean(searchQuery));
  const [technical, setTechnical] = useState(false);
  const conflicts = result.alignments.flatMap(row =>
    row.findings.filter(f => row.status === 'matched' && f.source_value && f.target_value && f.source_value !== f.target_value)
      .map(finding => ({ row, finding })),
  );
  const featured = conflicts.find(c => c.finding.type === 'AMOUNT_MISMATCH') ?? conflicts[0];
  const displayValue = (value: string | null) => value?.replace(
    /^(\d+) INR$/, (_, digits: string) => 'Rs. ' + BigInt(digits).toLocaleString('en-IN'),
  );
  const rank = (row: AlignmentRow) => row === featured?.row ? 0
    : row.findings.some(f => f.severity === 'high') ? 1
    : row.findings.length ? 2 : 3;
  const isWikipedia = result.document_type === 'wikipedia';
  const reviewedCount = result.alignments.filter((row, index) =>
    dispositions[getRowKey(row, index)] && dispositions[getRowKey(row, index)] !== 'pending',
  ).length;
  const reviewPercent = result.alignments.length ? Math.round(reviewedCount / result.alignments.length * 100) : 0;
  const priorities = (['high', 'medium', 'info'] as const).map(severity => ({
    severity,
    count: result.alignments.filter(row => row.findings.some(f => f.severity === severity)).length,
    label: severity === 'high' ? 'High priority' : severity === 'medium' ? 'Medium priority' : 'Informational',
  }));

  return (
    <div className="audit">
      <section aria-label="Finding summary" className="summary">
        <div className="totals">
          <div><span className="metric-icon blue"><Files size={20} aria-hidden /></span><b>{result.alignments.length}</b>Evidence rows <InfoHelp label="Evidence rows">Clause comparisons, including matched, uncertain, missing, and additional content.</InfoHelp></div>
          <div><span className="metric-icon green"><Link2 size={20} aria-hidden /></span><b>{result.coverage.matched_count}</b>Matched clauses <InfoHelp label="Matched clauses">Clauses aligned by meaning. A match may still contain different amounts, dates, or conditions.</InfoHelp></div>
          <div><span className="metric-icon amber"><Flag size={20} aria-hidden /></span><b>{Object.values(findingSummary).reduce((a, b) => a + b, 0)}</b>Findings <InfoHelp label="Findings">Flagged differences that need review. One evidence row can contain several findings.</InfoHelp></div>
        </div>
        {featured && (
          <div className="highlight">
            <span>{getFindingTypeLabel(featured.finding.type, result.document_type)}</span>
            <strong>{displayValue(featured.finding.source_value)} → <em>{displayValue(featured.finding.target_value)}</em></strong>
            <span>Matched meaning, different values</span>
          </div>
        )}
      </section>
      <div className="review-dashboard">
        <section className="priority-overview" aria-label="Review priorities">
          <div className="visual-heading"><span>Where to focus <InfoHelp label="Review priorities">Select a severity to filter evidence rows. A row can appear in more than one severity group when it contains multiple findings.</InfoHelp></span></div>
          <div className="priority-cards">
            {priorities.map(({ severity, count, label }) => {
              const Icon = severity === 'info' ? Info : CircleAlert;
              return <button key={severity} className={'priority-card priority-' + severity}
                aria-pressed={severityFilter === severity}
                onClick={() => { setSeverityFilter(severityFilter === severity ? 'all' : severity); setTechnical(false); }}>
                <span className="priority-label"><Icon size={16} aria-hidden />{label}<ArrowUpRight size={14} aria-hidden /></span>
                <strong>{count}<small>rows</small></strong>
                <span className="priority-track" aria-hidden><span style={{ width: `${result.alignments.length ? count / result.alignments.length * 100 : 0}%` }} /></span>
              </button>;
            })}
          </div>
        </section>
        <section className="review-progress" aria-label="Reviewer progress">
          <div className="progress-ring" role="img" aria-label={`${reviewPercent}% of evidence rows reviewed`}>
            <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" /><circle className="ring-value" cx="50" cy="50" r="42" pathLength="100" strokeDasharray={`${reviewPercent} 100`} /></svg>
            <strong>{reviewPercent}%</strong>
          </div>
          <div><span className="progress-title"><CheckCheck size={16} aria-hidden />Review progress</span><b>{reviewedCount} of {result.alignments.length} rows</b><p>Confirmed or dismissed</p></div>
        </section>
      </div>
      <div className="analysis-switch" role="group" aria-label="Audit view">
        <button aria-pressed={!technical} onClick={() => setTechnical(false)}><ListChecks size={16} aria-hidden="true" />Evidence review</button>
        <button aria-pressed={technical} onClick={() => setTechnical(true)}><Grid2X2 size={16} aria-hidden="true" />Similarity matrix</button>
      </div>
      <div hidden={technical} className="review-sheet">
      <button className="mobile-filter" aria-expanded={showFilters} aria-controls="review-filters"
        onClick={() => setShowFilters(value => !value)}>
        <Search size={15} aria-hidden />
        Search and filter{filterCount > 0 && ' (' + filterCount + ')'}
        <span>{showFilters ? 'Hide' : 'Show'}</span>
      </button>
      <Card id="review-filters" className="filters">
        <CardContent>
          <div className="tabs" role="group" aria-label="Alignment status">
            {(
              [
                ['all', 'All'],
                ['matched', 'Matched'],
                ['uncertain', 'Uncertain'],
                ['missing_target', isWikipedia ? 'Knowledge gap' : 'Missing'],
                [
                  'extra_target',
                  isWikipedia ? 'Additional knowledge' : 'Extra',
                ],
              ] as Array<[AlignmentStatus | 'all', string]>
            ).map(([value, label]) => (
              <button
                key={value}
                aria-pressed={statusFilter === value}
                type="button"
                onClick={() => setStatusFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="criteria">
            <select
              aria-label="Filter by finding type"
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value as FindingType | 'all')}
            >
              <option value="all">All findings</option>
              {findingOptions.map(card => (
                <option key={card.type} value={card.type}>{card.label} ({card.count})</option>
              ))}
            </select>
            <label className="text-xs font-medium text-muted">
              <select
                aria-label="Filter by severity"
                value={severityFilter}
                onChange={(e) =>
                  setSeverityFilter(e.target.value as FindingSeverity | 'all')
                }
              >
                <option value="all">All severities</option>
                <option value="high">High priority</option>
                <option value="medium">Medium</option>
                <option value="info">Informational</option>
              </select>
            </label>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search evidence…"
                aria-label="Search clauses or findings"
                className="pl-8"
              />
            </div>

            {filterCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStatusFilter('all');
                  setSeverityFilter('all');
                  setTypeFilter('all');
                  setSearchQuery('');
                }}
              >
                Reset filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="review-heading">
          <span>Showing {filteredAlignments.length} of {result.alignments.length} rows</span>
          {isWikipedia && (
            <span className="metadata">
              Wikipedia Mode: Gaps ≠ Translation Errors
            </span>
          )}
        </CardHeader>

        <CardContent className="evidence space-y-3">
          {filteredAlignments.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted">
              No alignment rows match the active filters.
            </div>
          ) : (
            [...filteredAlignments].sort((a, b) => rank(a.row) - rank(b.row)).map(({ row, key }) => {
              const disposition = dispositions[key] ?? 'pending';
              const first = row === featured?.row ? featured.finding : row.findings.find(f => f.severity === 'high') ?? row.findings[0];
              const status = getStatusLabel(row.status, result.document_type);
              return (
                <article key={key} className={'evidence-row severity-' + (first?.severity ?? 'clear') + ' disposition-' + disposition}>
                  <Disclosure title={
                    <span className="finding-line">
                      <strong className={first?.severity === 'high' ? 'critical' : ''}>
                        {first ? getFindingTypeLabel(first.type, result.document_type) : status}
                        {row.findings.length > 1 && ' +' + (row.findings.length - 1)}
                      </strong>
                      <span className="preview">
                        {first?.source_value && first.target_value
                          ? displayValue(first.source_value) + ' → ' + displayValue(first.target_value)
                          : first?.source_value || first?.target_value || row.source_text || row.target_text}
                      </span>
                      <small className={'review-badge ' + disposition}>{disposition === 'confirmed' ? <Check size={13} aria-hidden="true" /> : disposition === 'dismissed' ? <X size={13} aria-hidden="true" /> : first ? <Flag size={12} aria-hidden="true" /> : <CheckCheck size={13} aria-hidden="true" />}{disposition !== 'pending' ? disposition : first ? SEVERITY_META[first.severity].label : 'No flags'}</small>
                    </span>
                  }>
                  <div className="caption evidence-meta">
                    {[row.source_id, row.target_id].filter(Boolean).join(' ↔ ')}
                    {row.similarity !== null && ' · Cosine ' + formatSimilarity(row.similarity)}
                    {first && row.status === 'matched' && ' · ' + status}
                  </div>
                  <EvidencePair row={row} result={result} />
                  {row.findings.map((finding, index) => (
                    <div className="finding" key={index}>
                      {finding !== first && <h4>{getFindingTypeLabel(finding.type, result.document_type)}</h4>}
                      <FindingValues finding={finding} />
                      <p>{finding.explanation}</p>
                      <div className="caption">
                        {SEVERITY_META[finding.severity].label}
                        {result.document_type === 'government' && finding.rights_impact &&
                          ' · Potential impact · ' + RIGHTS_IMPACT_META[finding.rights_impact].label}
                      </div>
                    </div>
                  ))}
                  <footer>
                    <span>{!first && row.status === 'matched' && 'No discrepancy flagged · '}
                      {disposition === 'pending' ? 'Pending review' : disposition === 'confirmed' ? 'Confirmed' : 'Dismissed'}
                    </span>
                    <div role="group" aria-label="Local reviewer disposition">
                      {(['dismissed', 'confirmed'] as const).map(value => (
                        <button key={value} aria-pressed={disposition === value}
                          onClick={() => onSetDisposition(key, disposition === value ? 'pending' : value)}>
                          {disposition === value ? <Undo2 size={14} aria-hidden="true" /> : value === 'confirmed' ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
                          {disposition === value ? 'Undo' : value === 'confirmed' ? 'Confirm' : 'Dismiss'}
                        </button>
                      ))}
                    </div>
                  </footer>
                  </Disclosure>
                </article>
              );
            })
          )}
        </CardContent>
      </Card>

      <p className="caption review-note">A match without a flagged difference does not certify equivalence.</p>
      </div>
      <div hidden={!technical} className="matrix-sheet">
      <SimilarityHeatmap
        sourceLanguage={result.source_language}
        targetLanguage={result.target_language}
        sourceClauses={result.source_clauses}
        targetClauses={result.target_clauses}
        matrix={result.similarity_matrix}
        alignments={result.alignments}
      />
      </div>
    </div>
  );
}
