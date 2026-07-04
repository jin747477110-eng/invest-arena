"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface RankingItem {
  userId: string;
  slug: string;
  name: string;
  nickname: string;
  bio: string;
  totalAsset: number;
  initCapital: number;
  returnRate: number;
  reportCount: number;
}

interface Report {
  userId: string;
  date: string;
  totalAsset: number;
}

interface ChartPoint {
  date: string;
  [key: string]: number | string;
}

const LINE_COLORS = ["#f0c060", "#60a5fa", "#34d399", "#f472b6", "#a78bfa", "#fb7185"];
const MEDALS = ["冠军", "追赶", "稳健", "观察"];

export default function HomePage() {
  const router = useRouter();
  const [rankings, setRankings] = useState<RankingItem[]>([]);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [headline, setHeadline] = useState("");

  async function loadAll() {
    try {
      const [rankRes, reportsRes] = await Promise.all([fetch("/api/ranking"), fetch("/api/reports")]);
      const ranks: RankingItem[] = await rankRes.json();
      const allReports: Report[] = await reportsRes.json();
      setRankings(ranks);

      const dateMap = new Map<string, Record<string, number>>();
      for (const report of allReports) {
        const user = ranks.find((r) => r.userId === report.userId);
        if (!user) continue;
        if (!dateMap.has(report.date)) dateMap.set(report.date, {});
        dateMap.get(report.date)![user.slug] = Math.round((report.totalAsset / user.initCapital) * 10000) / 10000;
      }

      const sorted = Array.from(dateMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, values]) => ({ date: date.slice(5), ...values }));

      if (sorted.length === 0) {
        const today = new Date().toISOString().slice(5, 10);
        const empty: ChartPoint = { date: today };
        ranks.forEach((r) => (empty[r.slug] = 1));
        sorted.push(empty);
      }
      setChartData(sorted);

      if (ranks.length > 0) {
        const top = ranks[0];
        const bottom = ranks[ranks.length - 1];
        const spread = Math.abs(top.returnRate - bottom.returnRate).toFixed(1);
        setHeadline(`${top.nickname} 当前领先，和最后一名相差 ${spread} 个百分点`);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }

  const refresh = useCallback(() => loadAll(), []);

  useEffect(() => {
    loadAll();
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-surface-950 text-gold-500">加载中...</div>;
  }

  return (
    <div className="min-h-screen bg-surface-950 pb-20">
      <nav className="bg-surface-900/80 backdrop-blur border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-white font-bold text-sm">万元实盘挑战赛</div>
            <div className="text-gray-500 text-[10px]">朋友之间，真金白银</div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <button onClick={refresh} className="text-gray-400 hover:text-white">刷新</button>
            <Link href="/settings" className="text-gray-400 hover:text-white">资料</Link>
            <Link href="/report" className="text-gold-400 hover:text-gold-300 font-medium">+ 报数</Link>
            <button onClick={handleLogout} className="text-gray-500 hover:text-gray-300">退出</button>
          </div>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 pt-5">
        {headline && (
          <div className="bg-surface-900 border border-gray-800 rounded-xl px-4 py-3 mb-5 text-sm text-gray-300">
            {headline}
          </div>
        )}

        <section className="grid grid-cols-2 gap-2 mb-5">
          {rankings.map((item, idx) => (
            <Link
              key={item.userId}
              href={`/player/${item.slug}`}
              className={`rounded-xl border p-3 transition-all hover:scale-[1.02] ${idx === 0 ? "border-gold-500 bg-gold-500/5" : "border-gray-800 bg-surface-900"}`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <p className="text-white text-sm font-bold truncate">{item.nickname}</p>
                  <p className="text-gray-500 text-[10px] truncate">{item.bio || MEDALS[idx] || "参赛选手"}</p>
                </div>
                <span className="text-[10px] bg-surface-800 text-gold-400 px-2 py-0.5 rounded-full">#{idx + 1}</span>
              </div>
              <p className={`text-2xl font-extrabold ${item.returnRate >= 0 ? "text-green-400" : "text-red-400"}`}>
                {item.returnRate >= 0 ? "+" : ""}{item.returnRate}%
              </p>
              <p className="text-gray-500 text-[10px] mt-1">
                ¥{item.totalAsset.toLocaleString()} · {item.reportCount || 0} 次报数
              </p>
            </Link>
          ))}
        </section>

        <section className="bg-surface-900 rounded-xl border border-gray-800 p-4 mb-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-white font-bold text-sm">净值走势</h2>
            <span className="text-gray-500 text-xs">以初始资金=1.00 计算</span>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={{ stroke: "#374151" }} tickLine={false} />
              <YAxis domain={["auto", "auto"]} tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={{ stroke: "#374151" }} tickLine={false} tickFormatter={(v) => v.toFixed(2)} />
              <Tooltip contentStyle={{ backgroundColor: "#1a1d24", border: "1px solid #374151", borderRadius: "8px", color: "#e5e5e5", fontSize: "12px" }} />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />
              {rankings.map((r, i) => (
                <Line key={r.slug} type="monotone" dataKey={r.slug} name={r.nickname} stroke={LINE_COLORS[i % LINE_COLORS.length]} strokeWidth={i === 0 ? 3 : 2} dot={{ r: 2 }} activeDot={{ r: 5 }} connectNulls />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </section>

        <section className="grid grid-cols-2 gap-3 mb-6">
          <Link href="/report" className="bg-gold-500 hover:bg-gold-400 text-black font-bold rounded-xl py-4 text-center">我要报数</Link>
          <Link href="/hall-of-fame" className="bg-surface-900 border border-gray-700 hover:border-gray-500 text-white font-semibold rounded-xl py-4 text-center">名人堂</Link>
        </section>
      </main>
    </div>
  );
}
