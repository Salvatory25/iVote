import { useState } from 'react';
import { Award, BarChart2, PieChart as PieChartIcon } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Badge } from '@/components/ui/badge';

export interface ResultVisualItem {
  id: string;
  name: string;
  runningMateName?: string | null;
  photoUrl?: string | null;
  votes: number;
  percentage: number;
  isWinner: boolean;
  isTie: boolean;
}

const CHART_COLORS = ['#133D36', '#1D4ED8', '#0D9488', '#D97706', '#475569', '#059669'];

export function ElectionResultsVisual({
  positionTitle,
  items,
}: {
  positionTitle: string;
  items: ResultVisualItem[];
}) {
  const [view, setView] = useState<'leaderboard' | 'donut'>('leaderboard');
  const sorted = [...items].sort((a, b) => b.votes - a.votes);
  const totalVotes = sorted.reduce((sum, item) => sum + item.votes, 0);

  return (
    <div className="rounded-xl border border-[#DCE5E1] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#0E1715]">{positionTitle}</h3>
          <p className="text-xs text-[#5B6B67]">
            {totalVotes.toLocaleString()} total vote{totalVotes === 1 ? '' : 's'} counted
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#DCE5E1] bg-[#F7FAF8] p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setView('leaderboard')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 transition-colors ${
              view === 'leaderboard'
                ? 'bg-[#133D36] text-white'
                : 'text-[#5B6B67] hover:text-[#0E1715]'
            }`}
          >
            <BarChart2 className="h-3.5 w-3.5" />
            Leaderboard
          </button>
          <button
            type="button"
            onClick={() => setView('donut')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 transition-colors ${
              view === 'donut'
                ? 'bg-[#133D36] text-white'
                : 'text-[#5B6B67] hover:text-[#0E1715]'
            }`}
          >
            <PieChartIcon className="h-3.5 w-3.5" />
            Share Chart
          </button>
        </div>
      </div>

      {view === 'leaderboard' ? (
        <div className="space-y-3.5">
          {sorted.map((item, idx) => {
            const barWidth = Math.max(2, Math.min(100, item.percentage));
            const color = CHART_COLORS[idx % CHART_COLORS.length];
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  item.isWinner
                    ? 'border-[#133D36] bg-[#F7FAF8]'
                    : 'border-[#E5ECE9] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    {item.photoUrl ? (
                      <img
                        src={item.photoUrl}
                        alt={item.name}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                    ) : (
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-xs font-bold text-white"
                        style={{ backgroundColor: color }}
                      >
                        #{idx + 1}
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#0E1715]">{item.name}</span>
                        {item.isWinner ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#D9F95B] px-2.5 py-0.5 text-[11px] font-bold text-[#133D36]">
                            <Award className="h-3 w-3" /> Winner
                          </span>
                        ) : null}
                        {item.isTie ? <Badge variant="warning">Tie</Badge> : null}
                      </div>
                      {item.runningMateName ? (
                        <p className="text-xs text-[#5B6B67]">
                          Running Mate: <span className="font-medium">{item.runningMateName}</span>
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-[#0E1715]">
                      {item.percentage.toFixed(1)}%
                    </p>
                    <p className="text-xs text-[#5B6B67]">
                      {item.votes.toLocaleString()} vote{item.votes === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF3F1]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${item.votes > 0 ? barWidth : 0}%`,
                      backgroundColor: item.isWinner ? '#133D36' : color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid items-center gap-6 sm:grid-cols-12">
          <div className="relative h-60 sm:col-span-6">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sorted}
                  dataKey="votes"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {sorted.map((entry, idx) => (
                    <Cell key={entry.id} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0E1715',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                  formatter={(value: number) => [`${value} votes`, 'Votes']}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-[#0E1715]">{totalVotes}</span>
              <span className="text-[11px] font-medium text-[#5B6B67]">Total Votes</span>
            </div>
          </div>

          <div className="space-y-2.5 sm:col-span-6">
            {sorted.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-[#E5ECE9] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  <div>
                    <p className="font-semibold text-[#0E1715]">{item.name}</p>
                    {item.runningMateName ? (
                      <p className="text-[11px] text-[#5B6B67]">&amp; {item.runningMateName}</p>
                    ) : null}
                  </div>
                </div>
                <span className="font-mono font-bold text-[#133D36]">
                  {item.percentage.toFixed(1)}% ({item.votes})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
