import { useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Badge,
} from '@/components/ui/primitives';
import { cn, formatSimilarity } from '@/lib/utils';
import type { AlignmentRow, Clause } from '@/types/api';

interface SimilarityHeatmapProps {
  sourceClauses: Clause[];
  targetClauses: Clause[];
  matrix: number[][];
  alignments: AlignmentRow[];
}

function cellTone(score: number): string {
  if (score >= 0.85) return 'bg-[#06433E] text-white';
  if (score >= 0.8) return 'bg-[#00756B] text-white';
  if (score >= 0.65) return 'bg-[#A8DFCF] text-[#113936]';
  if (score >= 0.45) return 'bg-[#E2E8F0] text-[#1E293B]';
  return 'bg-[#F8FAFC] text-[#475569]';
}

export function SimilarityHeatmap({
  sourceClauses,
  targetClauses,
  matrix,
  alignments,
}: SimilarityHeatmapProps) {
  const [selectedCell, setSelectedCell] = useState<{
    sIdx: number;
    tIdx: number;
  } | null>(() => {
    // Default to first matched or highest scoring pair if available
    const firstPaired = alignments.find((a) => a.source_id && a.target_id);
    if (firstPaired) {
      const sIdx = sourceClauses.findIndex(
        (c) => c.id === firstPaired.source_id,
      );
      const tIdx = targetClauses.findIndex(
        (c) => c.id === firstPaired.target_id,
      );
      if (sIdx >= 0 && tIdx >= 0) return { sIdx, tIdx };
    }
    return sourceClauses.length > 0 && targetClauses.length > 0
      ? { sIdx: 0, tIdx: 0 }
      : null;
  });

  if (sourceClauses.length === 0 || targetClauses.length === 0) {
    return null;
  }

  const pairMap = new Map<string, AlignmentRow>();
  for (const row of alignments) {
    if (row.source_id && row.target_id) {
      pairMap.set(`${row.source_id}:${row.target_id}`, row);
    }
  }

  const activeScore =
    selectedCell &&
    matrix[selectedCell.sIdx] &&
    typeof matrix[selectedCell.sIdx][selectedCell.tIdx] === 'number'
      ? matrix[selectedCell.sIdx][selectedCell.tIdx]
      : null;
  const activeSource = selectedCell ? sourceClauses[selectedCell.sIdx] : null;
  const activeTarget = selectedCell ? targetClauses[selectedCell.tIdx] : null;
  const activeAlignment =
    activeSource && activeTarget
      ? (pairMap.get(`${activeSource.id}:${activeTarget.id}`) ?? null)
      : null;

  return (
    <Card className="print-break-inside-avoid">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-base font-semibold text-ink">
            Semantic Similarity Matrix ({sourceClauses.length} ×{' '}
            {targetClauses.length})
          </h3>
          <p className="text-xs text-muted">
            Cosine similarity in [-1, 1] from Param 2 embeddings. High
            similarity does not certify factual or numerical equivalence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-[#00756B]" /> ≥ 0.80
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-[#A8DFCF]" /> 0.65–0.79
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-slate-200" /> &lt; 0.65
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm border-2 border-ink bg-white" />{' '}
            Matched pair
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="overflow-x-auto">
          <table className="matrix w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border border-border bg-subtle px-2.5 py-1.5 text-left font-mono font-semibold text-muted">
                  Ref \ Tgt
                </th>
                {targetClauses.map((tc) => (
                  <th
                    key={tc.id}
                    scope="col"
                    title={tc.text}
                    className="min-w-[64px] border border-border bg-subtle px-2 py-1.5 text-center font-mono font-semibold text-ink"
                  >
                    {tc.id}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sourceClauses.map((sc, sIdx) => (
                <tr key={sc.id}>
                  <th
                    scope="row"
                    title={sc.text}
                    className="border border-border bg-subtle px-2.5 py-1.5 text-left font-mono font-semibold text-ink"
                  >
                    {sc.id}
                  </th>
                  {targetClauses.map((tc, tIdx) => {
                    const score = matrix[sIdx]?.[tIdx];
                    const paired = pairMap.get(`${sc.id}:${tc.id}`);
                    const isSelected =
                      selectedCell?.sIdx === sIdx &&
                      selectedCell?.tIdx === tIdx;

                    return (
                      <td
                        key={`${sc.id}-${tc.id}`}
                        className="border border-border p-0.5"
                      >
                        <button
                          type="button"
                          onFocus={() => setSelectedCell({ sIdx, tIdx })}
                          onClick={() => setSelectedCell({ sIdx, tIdx })}
                          aria-pressed={isSelected}
                          aria-label={`Inspect similarity between ${sc.id} and ${tc.id}: ${formatSimilarity(score)}`}
                          className={cn(
                            'flex h-9 w-full min-w-[60px] items-center justify-center rounded-sm font-mono text-xs tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                            typeof score === 'number'
                              ? cellTone(score)
                              : 'bg-subtle text-muted',
                            paired?.status === 'matched' &&
                              'ring-2 ring-inset ring-ink',
                            paired?.status === 'uncertain' &&
                              'ring-2 ring-inset ring-saffron',
                            isSelected && 'outline outline-2 outline-accent',
                          )}
                        >
                          {formatSimilarity(score)}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {activeSource && activeTarget && (
          <div className="rounded-md border border-border bg-canvas p-3 text-xs">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold text-ink">
                  {activeSource.id} ↔ {activeTarget.id}
                </span>
                <Badge variant="neutral" className="font-mono">
                  Cosine: {formatSimilarity(activeScore)}
                </Badge>
                {activeAlignment ? (
                  <Badge
                    variant={
                      activeAlignment.status === 'matched'
                        ? 'emerald'
                        : 'saffron'
                    }
                  >
                    {activeAlignment.status === 'matched'
                      ? 'Selected 1-to-1 Match'
                      : 'Paired (Uncertain)'}
                  </Badge>
                ) : (
                  <Badge variant="neutral">
                    Not paired in optimal assignment
                  </Badge>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded border border-border bg-surface p-2">
                <div className="mb-0.5 font-mono text-[11px] font-semibold text-muted">
                  Reference ({activeSource.id})
                </div>
                <p className="text-ink">{activeSource.text}</p>
              </div>
              <div className="rounded border border-border bg-surface p-2">
                <div className="mb-0.5 font-mono text-[11px] font-semibold text-muted">
                  Target ({activeTarget.id})
                </div>
                <p className="font-tamil text-ink">{activeTarget.text}</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
