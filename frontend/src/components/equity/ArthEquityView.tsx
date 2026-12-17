import { Info, Layers } from 'lucide-react';

import {
  Badge,
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui/primitives';
import { formatPct } from '@/lib/utils';
import type { AuditResponse } from '@/types/api';

interface ArthEquityViewProps {
  result: AuditResponse;
}

export function ArthEquityView({ result }: ArthEquityViewProps) {
  const { coverage } = result;
  const isWikipedia = result.document_type === 'wikipedia';

  const extraClauses = result.alignments.filter(
    (a) => a.status === 'extra_target',
  );

  return (
    <div className="space-y-5">
      <div className="directions">
        {(['source', 'target'] as const).map((side) => {
          const source = side === 'source';
          const clauses = source
            ? result.source_clauses
            : result.target_clauses;
          const lang = source ? result.source_language : result.target_language;
          const pct = source ? coverage.reference_pct : coverage.target_pct;
          return (
            <section key={side}>
              <h3>{source ? 'Language Equity Index' : 'Reverse coverage'}</h3>
              <div className="reading">
                <strong>{formatPct(pct)}</strong>
                <span>
                  {lang.toUpperCase()} · {coverage.matched_count} of{' '}
                  {clauses.length} clauses matched
                </span>
              </div>
              <div className="strip">
                {clauses.map((c) => {
                  const row = result.alignments.find(
                    (a) => (source ? a.source_id : a.target_id) === c.id,
                  );
                  const description =
                    c.id +
                    ' · ' +
                    row?.status.replaceAll('_', ' ') +
                    ' · ' +
                    c.text;
                  return (
                    <span
                      tabIndex={0}
                      key={c.id}
                      className={row?.status}
                      aria-label={description}
                    >
                      <span role="tooltip">{description}</span>
                    </span>
                  );
                })}
              </div>
              <div className="key">
                <span>Matched {coverage.matched_count}</span>
                <span>Uncertain {coverage.uncertain_count}</span>
                <span>
                  {source
                    ? isWikipedia
                      ? 'Knowledge gaps'
                      : 'Missing'
                    : isWikipedia
                      ? 'Additional knowledge'
                      : 'Extra'}{' '}
                  {source
                    ? coverage.missing_source_counterpart_count
                    : coverage.extra_target_count}
                </span>
              </div>
            </section>
          );
        })}
      </div>
      <div
        role="note"
        className="flex items-start gap-3 rounded-lg border border-accent/30 bg-accent-soft/60 p-4 text-sm text-ink"
      >
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="font-semibold">
            Alignment-based coverage estimate — not translation accuracy
          </p>
          <p className="text-xs leading-relaxed text-muted">
            Language Equity Index equals{' '}
            <code className="font-mono text-ink">100 × M / S</code> (matched
            one-to-one clauses divided by total reference clauses). Uncertain
            alignments are excluded from <code className="font-mono">M</code>{' '}
            but included in denominators <code className="font-mono">S</code>{' '}
            and <code className="font-mono">T</code>. Matched clauses containing
            conflicting amounts or dates remain counted in{' '}
            <code className="font-mono">M</code> and are flagged separately in
            ArthAudit.
          </p>
        </div>
      </div>

      {/* Section-level coverage (ONLY when present in response) */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
            <div>
              <h3 className="font-serif text-base font-semibold text-ink">
                Reference Section Coverage
              </h3>
              <p className="text-xs text-muted">
                Derived strictly from explicit{' '}
                <code className="font-mono">## Heading</code> markers in the
                reference document—never AI-generated topics.
              </p>
            </div>
          </div>
          <Badge variant="neutral">
            {coverage.sections.length} marked sections
          </Badge>
        </CardHeader>

        <CardContent>
          {coverage.sections.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-canvas p-5 text-sm text-muted">
              No reference section headings were marked in this document. Per
              ArthGuard specification, section coverage is omitted when headings
              are absent rather than inventing topic categories.
            </div>
          ) : (
            <div className="space-y-3">
              {coverage.sections.map((sec) => {
                const pct = sec.reference_pct ?? 0;
                return (
                  <div key={sec.section} className="section-bar">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-ink">
                        {sec.section}
                      </span>
                      <span className="font-mono text-xs text-ink tabular-nums">
                        {sec.matched_count} / {sec.source_total} matched (
                        {formatPct(sec.reference_pct)})
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full bg-subtle"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${sec.section} coverage`}
                    >
                      <div
                        className="h-full rounded-full bg-accent transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Target-only content separated */}
      {extraClauses.length > 0 && (
        <Card>
          <CardHeader>
            <h3 className="font-serif text-base font-semibold text-ink">
              {isWikipedia
                ? 'Additional Knowledge in Target Article'
                : 'Additional Target-Only Content'}
            </h3>
            <p className="text-xs text-muted">
              Clauses present only in the target document ({extraClauses.length}
              ). Shown separately from reference coverage.
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {extraClauses.map((row, idx) => (
              <div
                key={`extra-${row.target_id ?? idx}`}
                className="rounded-md border border-border bg-canvas p-3 text-sm"
              >
                <div className="mb-1 font-mono text-xs font-semibold text-muted">
                  Target Clause {row.target_id}
                </div>
                <p
                  className={
                    result.target_language === 'ta'
                      ? 'font-tamil text-ink'
                      : 'text-ink'
                  }
                >
                  {row.target_text}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
