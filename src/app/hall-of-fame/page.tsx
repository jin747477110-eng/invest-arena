"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

interface RankingItem {
  userId: string;
  slug: string;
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
  id: string;
  userId: string;
  totalAsset: number;
  date: string;
  note: string;
  screenshotUrl: string;
  trades: unknown[];
}

interface BenchmarkSeries { id: string; name: string; returnRate: number }
interface RecordItem { label: string; nickname: string; value: string; desc: string; tone?: "gold" | "green" | "red" | "blue" }

export default function HallOfFamePage() {
  const [rankings, setRankings] = useState<RankingItem[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [benchmarks, setBenchmarks] = useState<BenchmarkSeries[]>([]);
  const [selectedBenchmarkId, setSelectedBenchmarkId] = useState("sse");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [rankRes, reportsRes, benchmarkRes] = await Promise.all([fetch("/api/ranking"), fetch("/api/reports"), fetch("/api/benchmarks")]);
        setRankings(await rankRes.json());
        setReports(await reportsRes.json());
        setBenchmarks((await benchmarkRes.json()).series || []);
      } catch (e) { console.error(e); }
      setLoading(false);
    }
    load();
  }, []);

  const records = useMemo<RecordItem[]>(() => {
    if (rankings.length === 0) return [];
    const base = benchmarks.find((b) => b.id === selectedBenchmarkId);
    const sorted = [...rankings].sort((a, b) => b.returnRate - a.returnRate);
    const mostReports = rankings.reduce((best, item) => (item.reportCount > best.reportCount ? item : best), rankings[0]);
    const richest = rankings.reduce((best, item) => (item.totalAsset > best.totalAsset ? item : best), rankings[0]);
    const mostTrades = rankings.reduce((best, item) => (item.tradeCount > best.tradeCount ? item : best), rankings[0]);
    const mostScreenshots = rankings.reduce((best, item) => {
      const bestCount = reports.filter((r) => r.userId === best.userId && r.screenshotUrl).length;
      const itemCount = reports.filter((r) => r.userId === item.userId && r.screenshotUrl).length;
      return itemCount > bestCount ? item : best;
    }, rankings[0]);

    const result: RecordItem[] = [
      { label: "当前冠军", nickname: sorted[0].nickname, value: `${sorted[0].returnRate >= 0 ? "+" : ""}${sorted[0].returnRate}%`, desc: sorted[0].bio || "收益率第一", tone: "gold" },
      { label: "暂时垫底", nickname: sorted[sorted.length - 1].nickname, value: `${sorted[sorted.length - 1].returnRate >= 0 ? "+" : ""}${sorted[sorted.length - 1].returnRate}%`, desc: "反向参考价值", tone: "red" },
      { label: "报数劳模", nickname: mostReports.nickname, value: `${mostReports.reportCount} 次`, desc: "记录最勤快", tone: "blue" },
      { label: "资产最高", nickname: richest.nickname, value: `¥${richest.totalAsset.toLocaleString()}`, desc: "当前账户总资产最高", tone: "gold" },
      { label: "交易记录王", nickname: mostTrades.nickname, value: `${mostTrades.tradeCount} 笔`, desc: "填写交易明细最多", tone: "blue" },
      { label: "晒图达人", nickname: mostScreenshots.nickname, value: `${reports.filter((r) => r.userId === mostScreenshots.userId && r.screenshotUrl).length} 张`, desc: "上传截图最多", tone: "blue" },
    ];

    if (base) {
      const best = [...rankings].sort((a, b) => (b.returnRate - base.returnRate) - (a.returnRate - base.returnRate))[0];
      result.push({ label: "Alpha 第一", nickname: best.nickname, value: `${best.returnRate - base.returnRate >= 0 ? "+" : ""}${(best.returnRate - base.returnRate).toFixed(2)}%`, desc: `相对${base.name}`, tone: "green" });
      result.push({ label: `最会跑赢${base.name}`, nickname: best.nickname, value: `${best.returnRate >= 0 ? "+" : ""}${best.returnRate}%`, desc: `${base.name} ${base.returnRate >= 0 ? "+" : ""}${base.returnRate}%`, tone: "green" });
    }
    return result;
  }, [rankings, reports, benchmarks, selectedBenchmarkId]);

  const toneClass = {
    gold: "text-gold-400 border-gold-500/40 bg-gold-500/5",
    green: "text-green-400 border-green-500/30 bg-green-500/5",
    red: "text-red-400 border-red-500/30 bg-red-500/5",
    blue: "text-blue-400 border-blue-500/30 bg-blue-500/5",
  };

  if (loading) return <div className="min-h-screen bg-surface-950 flex items-center justify-center text-gold-400">加载中...</div>;

  return (
    <div className="min-h-screen bg-surface-950 pb-20">
      <nav className="bg-surface-900/80 backdrop-blur border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="text-gray-400 hover:text-white text-sm">返回排行榜</Link>
          <span className="text-white font-bold text-sm">名人堂</span>
          <div className="w-20" />
        </div>
      </nav>
      <main className="max-w-2xl mx-auto px-4 pt-5">
        <section className="text-center mb-6"><p className="text-gold-400 text-xs font-bold tracking-[0.2em] mb-2">HALL OF FAME</p><h1 className="text-white text-2xl font-black">赛季荣誉墙</h1><p className="text-gray-500 text-sm mt-2 mb-3">记录领先、波动、勤奋、交易和 Alpha。</p><div className="flex justify-center"><select value={selectedBenchmarkId} onChange={(e) => setSelectedBenchmarkId(e.target.value)} className="text-xs bg-surface-800 border border-gray-700 rounded-lg px-2 py-1.5 text-gray-300 focus:outline-none focus:border-gold-500">{benchmarks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div></section>
        <section className="bg-surface-900 rounded-xl p-4 border border-gray-800 mb-5"><h2 className="text-white font-bold text-sm mb-3">当前排名</h2><div className="space-y-2">{rankings.map((r, i) => <Link key={r.userId} href={`/player/${r.slug}`} className="flex items-center justify-between bg-surface-800 rounded-lg p-3 hover:bg-surface-800/70"><div className="flex items-center gap-2.5 min-w-0"><div className="w-8 h-8 rounded-full bg-surface-700 border border-gray-600 overflow-hidden flex-shrink-0 flex items-center justify-center">{r.avatarUrl ? <img src={r.avatarUrl} alt="" className="w-full h-full object-cover" /> : <span className="text-[10px] text-gray-500">👤</span>}</div><div className="min-w-0"><p className="text-white text-sm font-bold truncate">#{i + 1} {r.nickname}</p><p className="text-gray-500 text-[10px] truncate">{r.bio || `${r.reportCount || 0} 次报数`} · 交易 {r.tradeCount || 0} 笔</p></div></div><span className={`text-lg font-extrabold ${r.returnRate >= 0 ? "text-green-400" : "text-red-400"}`}>{r.returnRate >= 0 ? "+" : ""}{r.returnRate}%</span></Link>)}</div></section>
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">{records.map((record) => <div key={`${record.label}-${record.nickname}`} className={`rounded-xl border p-4 ${toneClass[record.tone || "gold"]}`}><p className="text-xs text-gray-400 mb-2">{record.label}</p><div className="flex items-baseline justify-between gap-3"><h3 className="text-white font-bold truncate">{record.nickname}</h3><span className="text-lg font-black whitespace-nowrap">{record.value}</span></div><p className="text-gray-500 text-xs mt-2 truncate">{record.desc}</p></div>)}</section>
      </main>
    </div>
  );
}
