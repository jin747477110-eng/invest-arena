"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface RankingItem {
  userId: string;
  slug: string;
  name: string;
  nickname: string;
  bio: string;
  avatarUrl: string;
  totalAsset: number;
  initCapital: number;
  returnRate: number;
  reportCount: number;
  hasScreenshot: boolean;
  tradeCount: number;
}

interface Report {
  userId: string;
  date: string;
  totalAsset: number;
  screenshotUrl: string;
  trades: unknown[];
}

interface BenchmarkSeries {
  id: string;
  name: string;
  returnRate: number;
  quotes: { date: string; close: number }[];
}

interface ChartPoint {
  date: string;
  [key: string]: number | string;
}

const LINE_COLORS = ["#f0c060", "#60a5fa", "#34d399", "#f472b6", "#a78bfa", "#fb7185"];
const BENCHMARK_COLORS: Record<string, string> = { csi300: "#3b82f6", csi500: "#f97316", sse: "#22d3ee", chinext: "#c084fc", csi1000: "#f59e0b" };
const SEASON_START = "2026-07-01";
const RANGE_OPTIONS = [
  { key: "1m", label: "近一个月", days: 30 },
  { key: "3m", label: "近三个月", days: 90 },
  { key: "1y", label: "最近一年", days: 365 },
  { key: "all", label: "成立至今", days: null },
] as const;

type RangeKey = (typeof RANGE_OPTIONS)[number]["key"];

function localDateString(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function getRangeStart(range: RangeKey) {
  const option = RANGE_OPTIONS.find((item) => item.key === range);
  if (!option || option.days === null) return SEASON_START;
  const date = new Date();
  date.setDate(date.getDate() - option.days);
  return localDateString(date);
}

function normalizeBenchmark(quotes: { date: string; close: number }[]) {
  if (!quotes.length) return new Map<string, number>();
  const first = quotes[0].close;
  const map = new Map<string, number>();
  for (const quote of quotes) map.set(quote.date, Math.round(((quote.close - first) / first) * 10000) / 100);
  return map;
}

function getUserRangeReturn(user: RankingItem, reports: Report[], range: RangeKey) {
  const sorted = reports.filter((report) => report.userId === user.userId).sort((a, b) => a.date.localeCompare(b.date));
  if (range === "all") {
    const latest = sorted[sorted.length - 1];
    const asset = latest ? latest.totalAsset : user.totalAsset;
    return Math.round(((asset - user.initCapital) / user.initCapital) * 10000) / 100;
  }
  const visible = sorted.filter((report) => report.date >= getRangeStart(range));
  if (visible.length === 0) return null;
  const first = visible[0].totalAsset;
  const last = visible[visible.length - 1].totalAsset;
  return first ? Math.round(((last - first) / first) * 10000) / 100 : null;
}

function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) return "暂无";
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export default function HomePage() {
  const router = useRouter();
  const [rankings, setRankings] = useState<RankingItem[]>([]);
  const [allReports, setAllReports] = useState<Report[]>([]);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [benchmarks, setBenchmarks] = useState<BenchmarkSeries[]>([]);
  const [showBenchmarks, setShowBenchmarks] = useState(true);
  const [selectedBenchmarkId, setSelectedBenchmarkId] = useState("sse");
  const [range, setRange] = useState<RangeKey>("all");
  const [loading, setLoading] = useState(true);
  const [headline, setHeadline] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const start = getRangeStart(range);
      const [rankRes, reportsRes, benchmarkRes] = await Promise.all([fetch("/api/ranking"), fetch("/api/reports"), fetch(`/api/benchmarks?start=${start}`)]);
      const ranks: RankingItem[] = await rankRes.json();
      const reports: Report[] = await reportsRes.json();
      const benchmarkData = await benchmarkRes.json();
      const benchmarkSeries: BenchmarkSeries[] = benchmarkData.series || [];
      setRankings(ranks);
      setAllReports(reports);
      setBenchmarks(benchmarkSeries);

      const dateMap = new Map<string, Record<string, number>>();
      for (const user of ranks) {
        const sortedReports = reports.filter((report) => report.userId === user.userId).sort((a, b) => a.date.localeCompare(b.date));
        const visibleReports = range === "all" ? sortedReports : sortedReports.filter((report) => report.date >= start);
        const base = range === "all" ? user.initCapital : visibleReports[0]?.totalAsset;
        if (!base) continue;
        for (const report of visibleReports) {
          if (!dateMap.has(report.date)) dateMap.set(report.date, {});
          dateMap.get(report.date)![user.slug] = Math.round(((report.totalAsset - base) / base) * 10000) / 100;
        }
      }

      for (const series of benchmarkSeries) {
        const values = normalizeBenchmark(series.quotes);
        for (const [date, value] of values) {
          if (!dateMap.has(date)) dateMap.set(date, {});
          dateMap.get(date)![`benchmark_${series.id}`] = value;
        }
      }

      const sorted = Array.from(dateMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, values]) => ({ date: date.slice(5), ...values }));
      if (sorted.length === 0) {
        const today = new Date().toISOString().slice(5, 10);
        const empty: ChartPoint = { date: today };
        ranks.forEach((r) => (empty[r.slug] = 0));
        sorted.push(empty);
      }
      setChartData(sorted);

      if (ranks.length > 0) {
        const top = ranks[0];
        const base = benchmarkSeries.find((b) => b.id === selectedBenchmarkId);
        const topReturn = getUserRangeReturn(top, reports, range) ?? top.returnRate;
        const alpha = base ? topReturn - base.returnRate : null;
        const rangeLabel = RANGE_OPTIONS.find((item) => item.key === range)?.label || "当前区间";
        setHeadline(alpha === null ? `${top.nickname} 当前领先` : `${top.nickname} ${rangeLabel}领先，相对${base?.name || "基准"} Alpha ${formatPercent(alpha)}`);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [range, selectedBenchmarkId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedBenchmark = useMemo(() => benchmarks.find((b) => b.id === selectedBenchmarkId), [benchmarks, selectedBenchmarkId]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-surface-950 text-gold-500">加载中...</div>;

  return (
    <div className="min-h-screen bg-surface-950 pb-20">
      <nav className="bg-surface-900/80 backdrop-blur border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-white font-bold text-sm">万元实盘挑战赛</div>
            <div className="text-gray-500 text-[10px]">朋友之间，真金白银</div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <button onClick={loadAll} className="text-gray-400 hover:text-white">刷新</button>
            <Link href="/settings" className="text-gray-400 hover:text-white">资料</Link>
            <Link href="/report" className="text-gold-400 hover:text-gold-300 font-medium">+ 报数</Link>
            <button onClick={handleLogout} className="text-gray-500 hover:text-gray-300">退出</button>
          </div>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 pt-5">
        {headline && <div className="bg-surface-900 border border-gray-800 rounded-xl px-4 py-3 mb-5 text-sm text-gray-300">{headline}</div>}

        <section className="grid grid-cols-2 gap-2 mb-5">
          {rankings.map((item, idx) => {
            const rangeReturn = getUserRangeReturn(item, allReports, range) ?? item.returnRate;
            const alpha = selectedBenchmark ? rangeReturn - selectedBenchmark.returnRate : null;
            return (
              <Link key={item.userId} href={`/player/${item.slug}`} className={`rounded-xl border p-3 transition-all hover:scale-[1.02] ${idx === 0 ? "border-gold-500 bg-gold-500/5" : "border-gray-800 bg-surface-900"}`}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-surface-800 border border-gray-700 overflow-hidden flex-shrink-0 flex items-center justify-center">
                      {item.avatarUrl ? <img src={item.avatarUrl} alt="" className="w-full h-full object-cover" /> : <span className="text-xs text-gray-600">👤</span>}
                    </div>
                    <div className="min-w-0">
                      <p className="text-white text-sm font-bold truncate">{item.nickname}</p>
                      <p className="text-gray-500 text-[10px] truncate">{item.bio || "参赛选手"}</p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-surface-800 text-gold-400 px-2 py-0.5 rounded-full">#{idx + 1}</span>
                </div>
                <p className={`text-2xl font-extrabold ${item.returnRate >= 0 ? "text-green-400" : "text-red-400"}`}>{formatPercent(item.returnRate)}</p>
                <p className="text-gray-500 text-[10px] mt-1">¥{item.totalAsset.toLocaleString()} · {item.reportCount || 0} 次报数</p>
                <p className="text-gray-500 text-[10px] mt-1">交易 {item.tradeCount || 0} 笔 · 截图 {item.hasScreenshot ? "有" : "无"}</p>
                {alpha !== null && <p className={`text-[10px] mt-1 ${alpha >= 0 ? "text-green-400" : "text-red-400"}`}>Alpha({selectedBenchmark?.name || "基准"}) {formatPercent(alpha)}</p>}
              </Link>
            );
          })}
        </section>

        <section className="bg-surface-900 rounded-xl border border-gray-800 p-4 mb-5">
          <div className="flex items-center justify-between mb-3 gap-3">
            <div>
              <h2 className="text-white font-bold text-sm">收益曲线</h2>
              <p className="text-gray-500 text-xs mt-1">个人与基准按所选区间重新归一到 0%</p>
            </div>
            <div className="flex items-center gap-2">
              <select value={selectedBenchmarkId} onChange={(e) => setSelectedBenchmarkId(e.target.value)} className="text-xs bg-surface-800 border border-gray-700 rounded-lg px-2 py-1.5 text-gray-300 focus:outline-none focus:border-gold-500">
                {benchmarks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <button onClick={() => setShowBenchmarks((v) => !v)} className="text-xs text-gold-400 whitespace-nowrap">{showBenchmarks ? "隐藏基准" : "显示基准"}</button>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1 mb-4 border-b border-gray-800">
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option.key}
                onClick={() => setRange(option.key)}
                className={`pb-2 text-xs font-semibold transition-colors ${range === option.key ? "text-gold-400 border-b-2 border-gold-400" : "text-gray-500 hover:text-gray-300"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={270}>
            <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={{ stroke: "#374151" }} tickLine={false} />
              <YAxis domain={["auto", "auto"]} tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={{ stroke: "#374151" }} tickLine={false} tickFormatter={(v) => `${Number(v).toFixed(0)}%`} />
              <Tooltip formatter={(value) => [`${Number(value).toFixed(2)}%`, ""]} contentStyle={{ backgroundColor: "#1a1d24", border: "1px solid #374151", borderRadius: "8px", color: "#e5e5e5", fontSize: "12px" }} />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />
              {rankings.map((r, i) => <Line key={r.slug} type="monotone" dataKey={r.slug} name={r.nickname} stroke={LINE_COLORS[i % LINE_COLORS.length]} strokeWidth={i === 0 ? 3 : 2} dot={{ r: 2 }} activeDot={{ r: 5 }} connectNulls />)}
              {showBenchmarks && selectedBenchmark && <Line key={selectedBenchmark.id} type="monotone" dataKey={`benchmark_${selectedBenchmark.id}`} name={`${selectedBenchmark.name} ${formatPercent(selectedBenchmark.returnRate)}`} stroke={BENCHMARK_COLORS[selectedBenchmark.id] || "#94a3b8"} strokeWidth={2} strokeDasharray="5 5" dot={false} connectNulls />}
            </LineChart>
          </ResponsiveContainer>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
            {selectedBenchmark && <span>{selectedBenchmark.name} {formatPercent(selectedBenchmark.returnRate)}</span>}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3 mb-6">
          <Link href="/report" className="bg-gold-500 hover:bg-gold-400 text-black font-bold rounded-xl py-4 text-center">我要报数</Link>
          <Link href="/hall-of-fame" className="bg-surface-900 border border-gray-700 hover:border-gray-500 text-white font-semibold rounded-xl py-4 text-center">名人堂</Link>
        </section>
      </main>
    </div>
  );
}
