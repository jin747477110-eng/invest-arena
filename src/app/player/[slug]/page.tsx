"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface UserInfo {
  id: string;
  slug: string;
  name: string;
  nickname: string;
  bio: string;
  avatarUrl: string;
  initCapital: number;
}

interface ReportTrade {
  id?: string;
  assetType: string;
  side: "buy" | "sell";
  symbol: string;
  name: string;
  price: number | null;
  quantity: number | null;
  unit: string;
  tradedAt: string;
  note: string;
}

interface Report {
  id: string;
  date: string;
  totalAsset: number;
  note: string;
  screenshotUrl: string;
  trades: ReportTrade[];
  createdAt: string;
}

interface BenchmarkSeries {
  id: string;
  name: string;
  returnRate: number;
  quotes: { date: string; close: number }[];
}

const BADGES = [
  { name: "高频战士", desc: "报数超过 20 次", check: (reports: Report[]) => reports.length >= 20 },
  { name: "佛系投资者", desc: "报数不超过 5 次", check: (reports: Report[]) => reports.length > 0 && reports.length <= 5 },
  { name: "月球人", desc: "收益率突破 50%", check: (reports: Report[], init: number) => reports.length > 0 && (reports[0].totalAsset - init) / init >= 0.5 },
  { name: "有图有真相", desc: "上传过账户截图", check: (reports: Report[]) => reports.some((r) => r.screenshotUrl) },
  { name: "交易记录员", desc: "填写过交易明细", check: (reports: Report[]) => reports.some((r) => r.trades?.length) },
];

const SEASON_START = "2026-07-01";
const BENCHMARK_COLORS: Record<string, string> = { csi300: "#3b82f6", csi500: "#f97316", sse: "#22d3ee", chinext: "#c084fc", csi1000: "#f59e0b" };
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

function getRangeReturn(reports: Report[], initCapital: number, range: RangeKey) {
  const sorted = [...reports].sort((a, b) => a.date.localeCompare(b.date));
  if (range === "all") {
    const latest = sorted[sorted.length - 1];
    const asset = latest ? latest.totalAsset : initCapital;
    return Math.round(((asset - initCapital) / initCapital) * 10000) / 100;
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

export default function PlayerPage() {
  const { slug } = useParams<{ slug: string }>();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [rank, setRank] = useState<number | null>(null);
  const [benchmarks, setBenchmarks] = useState<BenchmarkSeries[]>([]);
  const [selectedBenchmarkId, setSelectedBenchmarkId] = useState("sse");
  const [range, setRange] = useState<RangeKey>("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const start = getRangeStart(range);
      const [rankRes, benchmarkRes] = await Promise.all([fetch("/api/ranking"), fetch(`/api/benchmarks?start=${start}`)]);
      const rankings = await rankRes.json();
      const found = rankings.find((r: any) => r.slug === slug);
      setBenchmarks((await benchmarkRes.json()).series || []);
      if (found) {
        setUser({ id: found.userId, slug: found.slug, name: found.name, nickname: found.nickname, bio: found.bio || "", avatarUrl: found.avatarUrl || "", initCapital: found.initCapital });
        setRank(rankings.findIndex((r: any) => r.slug === slug) + 1);
        const reportsRes = await fetch(`/api/reports?userId=${found.userId}`);
        setReports(await reportsRes.json());
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [range, slug]);

  useEffect(() => {
    load();
  }, [load]);

  const latestAsset = user ? (reports.length > 0 ? reports[0].totalAsset : user.initCapital) : 0;
  const returnRate = user ? ((latestAsset - user.initCapital) / user.initCapital) * 100 : 0;
  const rangeReturn = user ? getRangeReturn(reports, user.initCapital, range) : null;
  const displayRangeReturn = rangeReturn ?? returnRate;
  const selectedBenchmark = benchmarks.find((b) => b.id === selectedBenchmarkId);
  const alpha = selectedBenchmark ? displayRangeReturn - selectedBenchmark.returnRate : null;

  const chartData = useMemo(() => {
    if (!user) return [];
    const start = getRangeStart(range);
    const map = new Map<string, any>();
    const sortedReports = [...reports].sort((a, b) => a.date.localeCompare(b.date));
    const visibleReports = range === "all" ? sortedReports : sortedReports.filter((report) => report.date >= start);
    const base = range === "all" ? user.initCapital : visibleReports[0]?.totalAsset;
    if (base) {
      for (const report of visibleReports) {
        map.set(report.date, { date: report.date.slice(5), value: Math.round(((report.totalAsset - base) / base) * 10000) / 100 });
      }
    }
    for (const b of benchmarks.filter((item) => item.id === selectedBenchmarkId)) {
      const values = normalizeBenchmark(b.quotes);
      for (const [date, value] of values) {
        if (!map.has(date)) map.set(date, { date: date.slice(5) });
        map.get(date)[`benchmark_${b.id}`] = value;
      }
    }
    const rows = Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([, value]) => value);
    return rows.length ? rows : [{ date: new Date().toISOString().slice(5, 10), value: 0 }];
  }, [reports, benchmarks, user, range, selectedBenchmarkId]);

  const badges = user ? BADGES.filter((b) => b.check(reports, user.initCapital)) : [];
  const allTrades = reports.flatMap((report) => (report.trades || []).map((trade) => ({ ...trade, reportDate: report.date })));

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-surface-950 text-gold-500">加载中...</div>;
  if (!user) return <div className="min-h-screen flex items-center justify-center bg-surface-950 text-gray-400">选手未找到</div>;

  return (
    <div className="min-h-screen bg-surface-950 pb-20">
      <nav className="bg-surface-900/80 backdrop-blur border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="text-gray-400 hover:text-white text-sm">返回排行榜</Link>
          <span className="text-white font-bold text-sm">{user.nickname}</span>
          <Link href="/settings" className="text-gray-400 hover:text-white text-sm">资料</Link>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 pt-5">
        <section className="bg-surface-900 rounded-xl p-5 border border-gray-800 mb-5 text-center">
          <p className="text-gold-400 text-xs font-bold mb-2">PLAYER CARD</p>
          <div className="w-20 h-20 mx-auto mb-3 rounded-full bg-surface-800 border-2 border-gray-700 overflow-hidden flex items-center justify-center">
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" /> : <span className="text-2xl text-gray-600">👤</span>}
          </div>
          <h1 className="text-2xl font-black text-white mb-2">{user.nickname}</h1>
          <p className="text-gray-500 text-sm mb-5">{user.bio || "这个选手还没有写个性签名。"}</p>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="排名" value={`#${rank}`} />
            <Stat label="总资产" value={`¥${latestAsset.toLocaleString()}`} />
            <Stat label="累计收益" value={formatPercent(Math.round(returnRate * 100) / 100)} tone={returnRate >= 0 ? "green" : "red"} />
          </div>
          <div className="grid grid-cols-3 gap-3 mt-3">
            <Stat label="区间收益" value={formatPercent(displayRangeReturn)} tone={displayRangeReturn >= 0 ? "green" : "red"} />
            <Stat label={`Alpha ${selectedBenchmark?.name || "基准"}`} value={formatPercent(alpha)} tone={alpha === null || alpha >= 0 ? "green" : "red"} />
            <Stat label="总报数" value={`${reports.length} 次`} />
          </div>
        </section>

        {badges.length > 0 && <section className="bg-surface-900 rounded-xl p-4 border border-gray-800 mb-5"><h2 className="text-white font-bold text-sm mb-3">成就徽章</h2><div className="flex flex-wrap gap-2">{badges.map((badge) => <div key={badge.name} className="bg-surface-800 rounded-lg px-3 py-2"><p className="text-white text-xs font-bold">{badge.name}</p><p className="text-gray-500 text-[10px]">{badge.desc}</p></div>)}</div></section>}

        <section className="bg-surface-900 rounded-xl p-4 border border-gray-800 mb-5">
          <div className="flex items-center justify-between mb-3 gap-3">
            <div>
              <h2 className="text-white font-bold text-sm">收益曲线</h2>
              <p className="text-gray-500 text-xs mt-1">个人与基准按所选区间重新归一到 0%</p>
            </div>
            <select value={selectedBenchmarkId} onChange={(e) => setSelectedBenchmarkId(e.target.value)} className="text-xs bg-surface-800 border border-gray-700 rounded-lg px-2 py-1.5 text-gray-300 focus:outline-none focus:border-gold-500">
              {benchmarks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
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
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis domain={["auto", "auto"]} tick={{ fill: "#6b7280", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Number(v).toFixed(0)}%`} />
              <Tooltip formatter={(value) => [`${Number(value).toFixed(2)}%`, ""]} contentStyle={{ backgroundColor: "#1a1d24", border: "1px solid #374151", borderRadius: "8px", color: "#e5e5e5", fontSize: "12px" }} />
              <ReferenceLine y={0} stroke="#4b5563" strokeDasharray="5 5" />
              <Line type="monotone" dataKey="value" name={user.nickname} stroke={displayRangeReturn >= 0 ? "#34d399" : "#f472b6"} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              {selectedBenchmark && <Line type="monotone" dataKey={`benchmark_${selectedBenchmark.id}`} name={`${selectedBenchmark.name} ${formatPercent(selectedBenchmark.returnRate)}`} stroke={BENCHMARK_COLORS[selectedBenchmark.id] || "#94a3b8"} strokeDasharray="5 5" dot={false} connectNulls />}
            </LineChart>
          </ResponsiveContainer>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
            {selectedBenchmark && <span>{selectedBenchmark.name} {formatPercent(selectedBenchmark.returnRate)}</span>}
          </div>
        </section>

        <section className="bg-surface-900 rounded-xl p-4 border border-gray-800 mb-5">
          <h2 className="text-white font-bold text-sm mb-3">交易时间线</h2>
          <div className="space-y-2">
            {allTrades.map((trade, index) => <div key={`${trade.reportDate}-${index}`} className="bg-surface-800 rounded-lg p-3"><p className="text-white text-sm font-semibold">{trade.reportDate} · {trade.side === "buy" ? "买入" : "卖出"} {trade.name} {trade.symbol && `(${trade.symbol})`}</p><p className="text-gray-500 text-xs mt-1">{trade.price ?? "-"} · {trade.quantity ?? "-"}{trade.unit} · {trade.tradedAt ? trade.tradedAt.slice(0, 16).replace("T", " ") : "未填时间"}</p></div>)}
            {allTrades.length === 0 && <p className="text-gray-600 text-sm">暂无交易明细</p>}
          </div>
        </section>

        <section>
          <h2 className="text-white font-bold text-sm mb-3">报数历史（{reports.length} 次）</h2>
          <div className="space-y-2">
            {reports.map((report) => <div key={report.id} className="bg-surface-900 rounded-lg p-3.5 border border-gray-800"><div className="flex justify-between gap-3"><div><p className="text-white font-semibold text-sm">¥{report.totalAsset.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}</p><p className="text-gray-500 text-[10px] mt-0.5">{report.date}{report.note && ` · ${report.note}`}</p></div>{report.screenshotUrl && <img src={report.screenshotUrl} alt="报数截图" className="w-16 h-16 object-cover rounded border border-gray-700" />}</div></div>)}
          </div>
        </section>
      </main>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "green" | "red" }) {
  return <div className="bg-surface-800 rounded-lg p-3"><p className="text-gray-500 text-[10px] mb-0.5">{label}</p><p className={`text-lg font-bold ${tone === "green" ? "text-green-400" : tone === "red" ? "text-red-400" : "text-white"}`}>{value}</p></div>;
}
