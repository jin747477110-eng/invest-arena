"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

interface RankingItem {
  userId: string;
  slug: string;
  nickname: string;
  bio: string;
  totalAsset: number;
  initCapital: number;
  returnRate: number;
  reportCount: number;
}

interface Report {
  id: string;
  userId: string;
  totalAsset: number;
  date: string;
  note: string;
  createdAt: string;
}

interface RecordItem {
  label: string;
  nickname: string;
  value: string;
  desc: string;
  tone?: "gold" | "green" | "red" | "blue";
}

export default function HallOfFamePage() {
  const [rankings, setRankings] = useState<RankingItem[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [rankRes, reportsRes] = await Promise.all([fetch("/api/ranking"), fetch("/api/reports")]);
        setRankings(await rankRes.json());
        setReports(await reportsRes.json());
      } catch (e) {
        console.error(e);
      }
      setLoading(false);
    }
    load();
  }, []);

  const records = useMemo<RecordItem[]>(() => {
    if (rankings.length === 0) return [];
    const byUser = new Map(rankings.map((r) => [r.userId, r]));
    const grouped = new Map<string, Report[]>();
    for (const report of reports) {
      if (!grouped.has(report.userId)) grouped.set(report.userId, []);
      grouped.get(report.userId)!.push(report);
    }

    let biggestGain: RecordItem | null = null;
    let biggestDrop: RecordItem | null = null;
    let bestComeback: RecordItem | null = null;

    for (const [userId, list] of grouped) {
      const user = byUser.get(userId);
      if (!user) continue;
      const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
      let lowRate = Infinity;
      for (let i = 0; i < sorted.length; i++) {
        const currentRate = ((sorted[i].totalAsset - user.initCapital) / user.initCapital) * 100;
        lowRate = Math.min(lowRate, currentRate);
        const comeback = currentRate - lowRate;
        if (Number.isFinite(comeback) && (!bestComeback || comeback > parseFloat(bestComeback.value))) {
          bestComeback = {
            label: "最强修复力",
            nickname: user.nickname,
            value: comeback.toFixed(2),
            desc: "从阶段低点反弹幅度",
            tone: "blue",
          };
        }
        if (i === 0) continue;
        const change = ((sorted[i].totalAsset - sorted[i - 1].totalAsset) / user.initCapital) * 100;
        if (!biggestGain || change > parseFloat(biggestGain.value)) {
          biggestGain = { label: "单日最大涨幅", nickname: user.nickname, value: change.toFixed(2), desc: sorted[i].note || sorted[i].date, tone: "green" };
        }
        if (!biggestDrop || change < parseFloat(biggestDrop.value)) {
          biggestDrop = { label: "单日最大回撤", nickname: user.nickname, value: change.toFixed(2), desc: sorted[i].note || sorted[i].date, tone: "red" };
        }
      }
    }

    const sorted = [...rankings].sort((a, b) => b.returnRate - a.returnRate);
    const mostReports = rankings.reduce((best, item) => (item.reportCount > best.reportCount ? item : best), rankings[0]);
    const richest = rankings.reduce((best, item) => (item.totalAsset > best.totalAsset ? item : best), rankings[0]);

    return [
      { label: "当前冠军", nickname: sorted[0].nickname, value: `${sorted[0].returnRate >= 0 ? "+" : ""}${sorted[0].returnRate}%`, desc: sorted[0].bio || "收益率第一", tone: "gold" },
      { label: "暂时垫底", nickname: sorted[sorted.length - 1].nickname, value: `${sorted[sorted.length - 1].returnRate >= 0 ? "+" : ""}${sorted[sorted.length - 1].returnRate}%`, desc: "反向参考价值", tone: "red" },
      { label: "报数劳模", nickname: mostReports.nickname, value: `${mostReports.reportCount} 次`, desc: "记录最勤快", tone: "blue" },
      { label: "资产最高", nickname: richest.nickname, value: `¥${richest.totalAsset.toLocaleString()}`, desc: "当前账户总资产最高", tone: "gold" },
      ...(biggestGain ? [biggestGain] : []),
      ...(biggestDrop ? [biggestDrop] : []),
      ...(bestComeback ? [bestComeback] : []),
    ];
  }, [rankings, reports]);

  const toneClass = {
    gold: "text-gold-400 border-gold-500/40 bg-gold-500/5",
    green: "text-green-400 border-green-500/30 bg-green-500/5",
    red: "text-red-400 border-red-500/30 bg-red-500/5",
    blue: "text-blue-400 border-blue-500/30 bg-blue-500/5",
  };

  if (loading) {
    return <div className="min-h-screen bg-surface-950 flex items-center justify-center text-gold-400">加载中...</div>;
  }

  return (
    <div className="min-h-screen bg-surface-950 pb-20">
      <nav className="bg-surface-900/80 backdrop-blur border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="text-gray-400 hover:text-white text-sm">← 返回排行榜</Link>
          <span className="text-white font-bold text-sm">名人堂</span>
          <div className="w-20" />
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 pt-5">
        <section className="text-center mb-6">
          <p className="text-gold-400 text-xs font-bold tracking-[0.2em] mb-2">HALL OF FAME</p>
          <h1 className="text-white text-2xl font-black">赛季荣誉墙</h1>
          <p className="text-gray-500 text-sm mt-2">记录领先、波动、勤奋和高光时刻。</p>
        </section>

        <section className="bg-surface-900 rounded-xl p-4 border border-gray-800 mb-5">
          <h2 className="text-white font-bold text-sm mb-3">当前排名</h2>
          <div className="space-y-2">
            {rankings.map((r, i) => (
              <Link key={r.userId} href={`/player/${r.slug}`} className="flex items-center justify-between bg-surface-800 rounded-lg p-3 hover:bg-surface-800/70">
                <div className="min-w-0">
                  <p className="text-white text-sm font-bold truncate">#{i + 1} {r.nickname}</p>
                  <p className="text-gray-500 text-[10px] truncate">{r.bio || `${r.reportCount || 0} 次报数`}</p>
                </div>
                <span className={`text-lg font-extrabold ${r.returnRate >= 0 ? "text-green-400" : "text-red-400"}`}>
                  {r.returnRate >= 0 ? "+" : ""}{r.returnRate}%
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {records.map((record) => (
            <div key={`${record.label}-${record.nickname}`} className={`rounded-xl border p-4 ${toneClass[record.tone || "gold"]}`}>
              <p className="text-xs text-gray-400 mb-2">{record.label}</p>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-white font-bold truncate">{record.nickname}</h3>
                <span className="text-lg font-black whitespace-nowrap">{record.value}</span>
              </div>
              <p className="text-gray-500 text-xs mt-2 truncate">{record.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
