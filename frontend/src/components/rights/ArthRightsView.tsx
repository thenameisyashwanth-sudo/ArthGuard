import { Scale, ShieldAlert } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui/primitives';
import {
  getFindingTypeLabel,
  RIGHTS_IMPACT_META,
  SEVERITY_META,
} from '@/lib/labels';
import { cn } from '@/lib/utils';
import type {
  AlignmentRow,
  AuditResponse,
  Finding,
  RightsImpact,
} from '@/types/api';

interface ArthRightsViewProps {
  result: AuditResponse;
}

interface ImpactEntry {
  row: AlignmentRow;
  finding: Finding;
}

const IMPACT_ORDER: RightsImpact[] = [
  'BENEFIT',
  'ELIGIBILITY',
  'OPPORTUNITY',
  'OBLIGATION_SAFETY',
];

export function ArthRightsView({ result }: ArthRightsViewProps) {
  if (result.document_type !== 'government') {
    return (
      <Card>
        <CardHeader className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-muted" aria-hidden="true" />
          <h3 className="font-serif text-base font-semibold text-ink">
            ArthRights — Disabled in{' '}
            {result.document_type === 'wikipedia' ? 'Wikipedia' : 'General'}{' '}
            Mode
          </h3>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted">
          <p>
            Per ArthGuard V2 specification, potential rights-impact labels (
            <code className="font-mono text-ink">BENEFIT</code>,{' '}
            <code className="font-mono text-ink">OPPORTUNITY</code>,{' '}
            <code className="font-mono text-ink">ELIGIBILITY</code>,{' '}
            <code className="font-mono text-ink">OBLIGATION_SAFETY</code>) are
            computed and displayed exclusively for{' '}
            <strong className="text-ink">Government Notice</strong> audits.
          </p>
          <p className="text-xs">
            In Wikipedia and General modes,{' '}
            <code className="font-mono">rights_impact</code> is strictly{' '}
            <code className="font-mono">null</code> so coverage gaps and
            encyclopedic differences are never framed as legal or welfare
            entitlement harms.
          </p>
        </CardContent>
      </Card>
    );
  }

  const grouped = new Map<RightsImpact, ImpactEntry[]>();
  for (const impact of IMPACT_ORDER) {
    grouped.set(impact, []);
  }

  const uncertainRows: AlignmentRow[] = [];

  for (const row of result.alignments) {
    if (row.status === 'uncertain') {
      uncertainRows.push(row);
    }
    for (const finding of row.findings) {
      if (finding.rights_impact) {
        grouped.get(finding.rights_impact)?.push({ row, finding });
      }
    }
  }

  const populatedCategories = IMPACT_ORDER.filter(
    (cat) => (grouped.get(cat)?.length ?? 0) > 0,
  );

  return (
    <div className="space-y-5">
      {/* Legal boundary disclaimer */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-lg border border-saffron/35 bg-saffron-soft/60 p-4 text-sm text-ink"
      >
        <ShieldAlert
          className="mt-0.5 h-4 w-4 shrink-0 text-saffron"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="font-semibold">
            Potential impact indicators — not legal determinations
          </p>
          <p className="text-xs leading-relaxed text-muted">
            Tags below highlight where discrepancies or missing clauses involve
            benefits, deadlines, eligibility rules, or compliance steps based on
            reviewed bilingual phrase rules applied to original evidence. They
            do not certify legal eligibility, predict actual monetary loss, or
            replace official legal review.
          </p>
        </div>
      </div>

      {populatedCategories.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted">
            No supported government rights-impact categories were flagged in
            this audit response.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {populatedCategories.map((category) => {
            const entries = grouped.get(category) ?? [];
            const meta = RIGHTS_IMPACT_META[category];

            return (
              <Card className={`impact ${category}`} key={category}>
                <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3>{meta.label}</h3>
                      <span className="font-mono text-xs text-muted">
                        ({category})
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">{meta.summary}</p>
                  </div>

                  <Badge variant="neutral" className="font-mono">
                    {entries.length} {entries.length === 1 ? 'item' : 'items'}
                  </Badge>
                </CardHeader>

                <CardContent className="evidence space-y-3">
                  {entries.map(({ row, finding }, idx) => (
                    <div
                      key={`${category}-${row.source_id ?? 'x'}-${row.target_id ?? 'y'}-${idx}`}
                      className="rounded-md border border-border bg-canvas p-3.5 text-xs"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'rounded border px-2 py-0.5 font-semibold',
                              SEVERITY_META[finding.severity].badgeClass,
                            )}
                          >
                            {finding.severity} ·{' '}
                            {getFindingTypeLabel(
                              finding.type,
                              result.document_type,
                            )}
                          </span>
                          <span className="font-mono text-muted">
                            {row.source_id ?? '—'} ↔ {row.target_id ?? '—'}
                          </span>
                        </div>
                        {(finding.source_value || finding.target_value) && (
                          <span className="font-mono text-ink">
                            {finding.source_value ?? '—'} →{' '}
                            {finding.target_value ?? '—'}
                          </span>
                        )}
                      </div>

                      <p className="mb-2.5 text-sm text-ink">
                        {finding.explanation}
                      </p>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded border border-border bg-surface p-2.5">
                          <div className="mb-0.5 font-mono text-[10px] font-semibold uppercase text-muted">
                            Original Reference Evidence
                          </div>
                          <p
                            className={cn(
                              'text-xs leading-relaxed text-ink',
                              result.source_language === 'ta' && 'font-tamil',
                            )}
                          >
                            {row.source_text ??
                              'Not present in reference text.'}
                          </p>
                        </div>
                        <div className="rounded border border-border bg-surface p-2.5">
                          <div className="mb-0.5 font-mono text-[10px] font-semibold uppercase text-muted">
                            Original Target Evidence
                          </div>
                          <p
                            className={cn(
                              'text-xs leading-relaxed text-ink',
                              result.target_language === 'ta' && 'font-tamil',
                            )}
                          >
                            {row.target_text ??
                              'No confident counterpart found in target text.'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {uncertainRows.length > 0 && (
        <Card>
          <CardHeader>
            <h3 className="font-serif text-base font-semibold text-ink">
              Uncertain Alignments Withheld from Impact Classification (
              {uncertainRows.length})
            </h3>
            <p className="text-xs text-muted">
              Rows below the confident alignment threshold are not assigned a
              rights impact unless explicitly supported; confirm alignment in
              ArthAudit first.
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {uncertainRows.map((row, idx) => (
              <div
                key={`uncertain-rights-${idx}`}
                className="rounded border border-border bg-canvas p-3 text-xs"
              >
                <span className="font-mono font-semibold text-saffron">
                  {row.source_id} ↔ {row.target_id}
                </span>
                <p className="mt-1 text-ink">{row.source_text}</p>
                <p className="mt-0.5 font-tamil text-muted">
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
