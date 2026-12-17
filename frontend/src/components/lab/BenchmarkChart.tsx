import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { EvaluationResultArtifact } from '@/types/api';
export default function BenchmarkChart({
  artifact,
}: {
  artifact: EvaluationResultArtifact;
}) {
  const chartData = artifact.methods.map((m) => ({
    name: m.label,
    Precision: m.precision ?? null,
    Recall: m.recall ?? null,
    F1: m.f1 ?? null,
  }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart
        data={chartData}
        margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#D7DDD4" />
        <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#131A22' }} />
        <YAxis domain={[0, 1]} tick={{ fontSize: 12, fill: '#4B5563' }} />
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar
          dataKey="Precision"
          fill="#304FC7"
          radius={[3, 3, 0, 0]}
          isAnimationActive={false}
        />
        <Bar
          dataKey="Recall"
          fill="#B15C13"
          radius={[3, 3, 0, 0]}
          isAnimationActive={false}
        />
        <Bar
          dataKey="F1"
          fill="#137969"
          radius={[3, 3, 0, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
