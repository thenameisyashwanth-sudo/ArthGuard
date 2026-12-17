import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Filter,
  HelpCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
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
import { cn, formatSimilarity } from '@/lib/utils';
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

  const discrepancyCards: Array<{
    type: FindingType;
    label: string;
    count: number;
    tone: 'crimson' | 'saffron' | 'accent';
  }> = [
    {
      type: 'AMOUNT_MISMATCH',
      label:
        result.document_type === 'government'
          ? 'Amount discrepancy'
          : 'Amount difference',
      count: findingSummary.AMOUNT_MISMATCH,
      tone: 'crimson',
    },
    {
      type: 'DATE_MISMATCH',
      label:
        result.document_type === 'government'
          ? 'Deadline / date discrepancy'
          : 'Date difference',
      count: findingSummary.DATE_MISMATCH,
      tone: 'crimson',
    },
    {
      type: 'ELIGIBILITY_MISMATCH',
      label:
        result.document_type === 'government'
          ? 'Eligibility discrepancy'
          : 'Scope / condition difference',
      count: findingSummary.ELIGIBILITY_MISMATCH,
      tone: 'crimson',
    },
    {
      type: 'NUMBER_MISMATCH',
      label:
        result.document_type === 'government'
          ? 'Numerical discrepancy'
          : 'Numerical difference',
      count: findingSummary.NUMBER_MISMATCH,
      tone: 'saffron',
    },
    {
      type: 'MISSING_CLAUSE',
      label: getFindingTypeLabel('MISSING_CLAUSE', result.document_type),
      count: findingSummary.MISSING_CLAUSE,
      tone: 'saffron',
    },
    {
      type: 'EXTRA_CLAUSE',
      label: getFindingTypeLabel('EXTRA_CLAUSE', result.document_type),
      count: findingSummary.EXTRA_CLAUSE,
      tone: 'accent',
    },
    {
      type: 'REVIEW_REQUIRED',
      label: getFindingTypeLabel('REVIEW_REQUIRED', result.document_type),
      count: findingSummary.REVIEW_REQUIRED,
      tone: 'saffron',
    },
  ];

  const conflicts = result.alignments.flatMap(row =>
    row.findings.filter(f => f.source_value && f.target_value && f.source_value !== f.target_value)
      .map(finding => ({ row, finding })),
  );
  const featured = conflicts.find(c => c.finding.type === 'AMOUNT_MISMATCH') ?? conflicts[0];
  const displayValue = (value: string | null) => value?.replace(
    /^(\d+) INR$/, (_, digits: string) => 'Rs. ' + BigInt(digits).toLocaleString('en-IN'),
  );
  const isWikipedia = result.document_type === 'wikipedia';

  return (
    <div className="space-y-5">
      {featured && (
        <section className="conflict" aria-label="Featured discrepancy">
          <div>
            <strong>{getFindingTypeLabel(featured.finding.type, result.document_type)}</strong>
            <p>{featured.row.source_id} ↔ {featured.row.target_id}
              {featured.row.similarity !== null && ' · Cosine ' + formatSimilarity(featured.row.similarity)}
            </p>
          </div>
          <div>Reference<b>{displayValue(featured.finding.source_value)}</b></div>
          <div>Target<b>{displayValue(featured.finding.target_value)}</b></div>
          <p>Param 2 aligns meaning. A separate rule flags the difference in values.</p>
        </section>
      )}
      {/* Summary finding filter tiles */}
      <div className="findings flex flex-wrap">
        {discrepancyCards.map((card) => {
          const active = typeFilter === card.type;
          return (
            <button
              key={card.type}
              aria-pressed={active}
              type="button"
              onClick={() =>
                setTypeFilter((prev) =>
                  prev === card.type ? 'all' : card.type,
                )
              }
              className={cn(
                'border-b-2 p-3 text-left transition-colors',
                active
                  ? 'border-accent bg-accent-soft/70 ring-1 ring-accent'
                  : 'border-border bg-surface hover:bg-subtle/60',
              )}
            >
              <div className="text-[11px] font-medium text-muted">
                {card.label}
              </div>
              <div
                className={cn(
                  'mt-1 font-mono text-xl font-semibold tabular-nums',
                  card.count > 0 && card.tone === 'crimson' && 'text-crimson',
                  card.count > 0 && card.tone === 'saffron' && 'text-saffron',
                  card.count > 0 && card.tone === 'accent' && 'text-accent',
                  card.count === 0 && 'text-muted',
                )}
              >
                {card.count}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-3 py-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Status:
            </span>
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
                className={cn(
                  'rounded border px-2 py-1 text-xs font-medium',
                  statusFilter === value
                    ? 'border-accent bg-accent text-accent-foreground'
                    : 'border-border bg-canvas text-ink hover:bg-subtle',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-medium text-muted">
              Severity:
              <select
                aria-label="Filter by severity"
                value={severityFilter}
                onChange={(e) =>
                  setSeverityFilter(e.target.value as FindingSeverity | 'all')
                }
                className="ml-1.5 rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
              >
                <option value="all">All</option>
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
                placeholder="Search clauses or values…"
                aria-label="Search clauses or findings"
                className="w-52 rounded border border-border bg-surface py-1 pl-8 pr-2.5 text-xs text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none"
              />
            </div>

            {(statusFilter !== 'all' ||
              severityFilter !== 'all' ||
              typeFilter !== 'all' ||
              searchQuery) && (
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

      {/* Side-by-side Alignment & Evidence Cards */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-base font-semibold text-ink">
              Original evidence ({filteredAlignments.length} of{' '}
              {result.alignments.length} rows)
            </h3>
            <p className="text-xs text-muted">
              Displays original un-translated text in both languages. Rows with
              no findings mean no discrepancy rule triggered—not certified
              equivalence.
            </p>
          </div>
          {isWikipedia && (
            <Badge variant="accent">
              Wikipedia Mode: Gaps ≠ Translation Errors
            </Badge>
          )}
        </CardHeader>

        <CardContent className="evidence space-y-3">
          {filteredAlignments.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted">
              No alignment rows match the active filters.
            </div>
          ) : (
            filteredAlignments.map(({ row, key }) => {
              const disposition = dispositions[key] ?? 'pending';
              const topSeverity = row.findings[0]?.severity ?? null;
              const statusBadgeVariant =
                row.status === 'matched'
                  ? 'emerald'
                  : row.status === 'uncertain'
                    ? 'saffron'
                    : row.status === 'missing_target'
                      ? 'crimson'
                      : 'accent';

              const sourceClause = row.source_id
                ? result.source_clauses.find((c) => c.id === row.source_id)
                : null;
              const targetClause = row.target_id
                ? result.target_clauses.find((c) => c.id === row.target_id)
                : null;

              return (
                <article
                  key={key}
                  className={cn(
                    'rounded-lg border border-border bg-surface p-4 transition-opacity',
                    topSeverity && SEVERITY_META[topSeverity].borderClass,
                    disposition === 'dismissed' && 'bg-subtle',
                  )}
                >
                  {/* Row metadata header */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusBadgeVariant}>
                        {getStatusLabel(row.status, result.document_type)}
                      </Badge>
                      <span className="font-mono text-xs font-semibold text-ink">
                        {row.source_id ?? '—'} ↔ {row.target_id ?? '—'}
                      </span>
                      {row.similarity !== null && (
                        <Badge variant="neutral" className="font-mono">
                          Cosine {formatSimilarity(row.similarity)}
                        </Badge>
                      )}
                      {row.findings.length === 0 &&
                        row.status === 'matched' && (
                          <Badge variant="neutral">
                            No discrepancy flagged
                          </Badge>
                        )}
                    </div>

                    {/* Local reviewer disposition */}
                    <div
                      role="group"
                      aria-label="Local reviewer disposition"
                      className="flex items-center gap-1"
                    >
                      <button
                        aria-pressed={disposition === 'confirmed'}
                        type="button"
                        onClick={() =>
                          onSetDisposition(
                            key,
                            disposition === 'confirmed'
                              ? 'pending'
                              : 'confirmed',
                          )
                        }
                        className={cn(
                          'inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium',
                          disposition === 'confirmed'
                            ? 'border-emerald bg-emerald-soft text-emerald'
                            : 'border-border bg-canvas text-muted hover:text-ink',
                        )}
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        {disposition === 'confirmed' ? 'Confirmed' : 'Confirm'}
                      </button>
                      <button
                        aria-pressed={disposition === 'dismissed'}
                        type="button"
                        onClick={() =>
                          onSetDisposition(
                            key,
                            disposition === 'dismissed'
                              ? 'pending'
                              : 'dismissed',
                          )
                        }
                        className={cn(
                          'inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium',
                          disposition === 'dismissed'
                            ? 'border-border bg-subtle text-ink'
                            : 'border-border bg-canvas text-muted hover:text-ink',
                        )}
                      >
                        <EyeOff className="h-3 w-3" aria-hidden="true" />
                        {disposition === 'dismissed' ? 'Dismissed' : 'Dismiss'}
                      </button>
                    </div>
                  </div>

                  {/* Side-by-side Source and Target Evidence */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div
                      className={cn(
                        'rounded-md border p-3',
                        row.source_text
                          ? 'border-border bg-canvas/70'
                          : 'border-dashed border-border bg-subtle/40',
                      )}
                    >
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                        <span className="font-mono text-[11px] font-semibold uppercase text-muted">
                          Reference ({result.source_language.toUpperCase()})
                          {row.source_id ? ` · ${row.source_id}` : ''}
                        </span>
                        {sourceClause?.section && (
                          <Badge variant="neutral" className="text-[10px]">
                            § {sourceClause.section}
                          </Badge>
                        )}
                      </div>
                      {row.source_text ? (
                        <p
                          className={cn(
                            'text-sm leading-relaxed text-ink',
                            result.source_language === 'ta' && 'font-tamil',
                          )}
                        >
                          {row.source_text}
                        </p>
                      ) : (
                        <p className="text-xs italic text-muted">
                          {isWikipedia
                            ? 'Not present in reference article extract (additional target knowledge).'
                            : 'No reference clause matched (target-only additional information).'}
                        </p>
                      )}
                    </div>

                    <div
                      className={cn(
                        'rounded-md border p-3',
                        row.target_text
                          ? 'border-border bg-canvas/70'
                          : 'border-dashed border-crimson/30 bg-crimson-soft/20',
                      )}
                    >
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                        <span className="font-mono text-[11px] font-semibold uppercase text-muted">
                          Target ({result.target_language.toUpperCase()})
                          {row.target_id ? ` · ${row.target_id}` : ''}
                        </span>
                        {targetClause?.section && (
                          <Badge variant="neutral" className="text-[10px]">
                            § {targetClause.section}
                          </Badge>
                        )}
                      </div>
                      {row.target_text ? (
                        <p
                          className={cn(
                            'text-sm leading-relaxed text-ink',
                            result.target_language === 'ta' && 'font-tamil',
                          )}
                        >
                          {row.target_text}
                        </p>
                      ) : (
                        <p className="text-xs italic text-crimson">
                          {isWikipedia
                            ? 'No counterpart found in target edition extract (knowledge coverage gap).'
                            : 'No confident counterpart found in target document.'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Findings */}
                  {row.findings.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-border pt-3">
                      {row.findings.map((finding, fIdx) => {
                        const sev = SEVERITY_META[finding.severity];
                        const showRights =
                          result.document_type === 'government' &&
                          finding.rights_impact !== null;
                        return (
                          <div
                            key={`${key}-finding-${fIdx}`}
                            className="rounded-md border border-border bg-subtle/40 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded border px-2 py-0.5 font-semibold',
                                  sev.badgeClass,
                                )}
                              >
                                {finding.severity === 'high' ? (
                                  <AlertTriangle
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                ) : finding.type === 'REVIEW_REQUIRED' ? (
                                  <HelpCircle
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Sparkles
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                )}
                                {getFindingTypeLabel(
                                  finding.type,
                                  result.document_type,
                                )}
                              </span>
                              <Badge variant="neutral">{sev.label}</Badge>

                              {showRights && finding.rights_impact && (
                                <span
                                  className={cn(
                                    'inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium',
                                    RIGHTS_IMPACT_META[finding.rights_impact]
                                      .badgeClass,
                                  )}
                                >
                                  Potential impact:{' '}
                                  {
                                    RIGHTS_IMPACT_META[finding.rights_impact]
                                      .label
                                  }
                                </span>
                              )}
                            </div>

                            {(finding.source_value || finding.target_value) && (
                              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <div className="rounded border border-border bg-surface px-2.5 py-1.5">
                                  <span className="text-[10px] font-semibold uppercase text-muted">
                                    Reference Value:{' '}
                                  </span>
                                  <span className="font-mono font-medium text-ink">
                                    {finding.source_value ?? '—'}
                                  </span>
                                </div>
                                <div className="rounded border border-border bg-surface px-2.5 py-1.5">
                                  <span className="text-[10px] font-semibold uppercase text-muted">
                                    Target Value:{' '}
                                  </span>
                                  <span className="font-mono font-medium text-ink">
                                    {finding.target_value ?? '—'}
                                  </span>
                                </div>
                              </div>
                            )}

                            <p className="mt-2 leading-relaxed text-ink">
                              {finding.explanation}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Similarity Matrix Heatmap */}
      <SimilarityHeatmap
        sourceClauses={result.source_clauses}
        targetClauses={result.target_clauses}
        matrix={result.similarity_matrix}
        alignments={result.alignments}
      />
    </div>
  );
}
