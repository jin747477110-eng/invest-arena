"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

const ASSET_TYPES = [
  ["stock", "股票"],
  ["etf", "ETF"],
  ["fund", "基金"],
  ["bond", "可转债/债券"],
  ["call_option", "看涨期权"],
  ["put_option", "看跌期权"],
  ["future", "期货"],
  ["other", "其他"],
] as const;

const UNITS = ["手", "股", "份", "张", "其他"];

type TradeSide = "buy" | "sell";

interface ReportTrade {
  id?: string;
  assetType: string;
  side: TradeSide;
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
  userId: string;
  date: string;
  totalAsset: number;
  note: string;
  screenshotUrl: string;
  trades: ReportTrade[];
  createdAt: string;
}

function todayString() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function emptyTrade(): ReportTrade {
  return {
    assetType: "stock",
    side: "buy",
    symbol: "",
    name: "",
    price: null,
    quantity: null,
    unit: "手",
    tradedAt: "",
    note: "",
  };
}

function tradeSummary(trades: ReportTrade[]) {
  if (!trades?.length) return "无交易明细";
  return trades.slice(0, 2).map((t) => `${t.side === "buy" ? "买" : "卖"}${t.name || t.symbol}`).join("、") + (trades.length > 2 ? ` 等 ${trades.length} 笔` : "");
}

export default function ReportPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [userMap, setUserMap] = useState<Record<string, string>>({});
  const [totalAsset, setTotalAsset] = useState("");
  const [date, setDate] = useState(todayString());
  const [note, setNote] = useState("");
  const [trades, setTrades] = useState<ReportTrade[]>([]);
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const minDate = useMemo(() => daysAgoString(7), []);
  const maxDate = useMemo(() => todayString(), []);

  async function loadReports() {
    try {
      const [reportsRes, rankRes] = await Promise.all([fetch("/api/reports"), fetch("/api/ranking")]);
      const reportsData = await reportsRes.json();
      const rankData = await rankRes.json();
      setReports(reportsData);
      const map: Record<string, string> = {};
      rankData.forEach((r: any) => (map[r.userId] = r.nickname));
      setUserMap(map);
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    loadReports();
  }, []);

  function updateTrade(index: number, patch: Partial<ReportTrade>) {
    setTrades((prev) => prev.map((trade, i) => (i === index ? { ...trade, ...patch } : trade)));
  }

  function removeTrade(index: number) {
    setTrades((prev) => prev.filter((_, i) => i !== index));
  }

  function startEdit(report: Report) {
    setEditingId(report.id);
    setTotalAsset(String(report.totalAsset));
    setDate(report.date);
    setNote(report.note || "");
    setTrades((report.trades || []).map((t) => ({ ...emptyTrade(), ...t })));
    setScreenshot(null);
    setError("");
    setMessage("正在修改已有报数");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setTotalAsset("");
    setDate(todayString());
    setNote("");
    setTrades([]);
    setScreenshot(null);
    setError("");
    setMessage("");
  }

  async function uploadScreenshot(reportId: string) {
    if (!screenshot) return null;
    if (!screenshot.type.startsWith("image/")) throw new Error("只能上传图片文件");
    if (screenshot.size > 5 * 1024 * 1024) throw new Error("图片不能超过 5MB");
    const form = new FormData();
    form.append("file", screenshot);
    const res = await fetch(`/api/reports/${reportId}/screenshot`, { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "截图上传失败");
    return data;
  }

  async function submit(method: "POST" | "PUT", reportId?: string) {
    setError("");
    setMessage("");
    const asset = parseFloat(totalAsset);
    if (!asset || asset <= 0) {
      setError("请输入有效的总资产金额");
      return;
    }
    if (date < minDate || date > maxDate) {
      setError("只能选择今天到过去 7 天内的日期");
      return;
    }

    setSubmitting(true);
    try {
      const cleanTrades = trades.filter((trade) => trade.name.trim() || trade.symbol.trim());
      const res = await fetch("/api/reports", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, totalAsset: asset, date, note, trades: cleanTrades }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "提交失败");
      const uploaded = await uploadScreenshot(data.id);
      cancelEdit();
      await loadReports();
      setMessage(uploaded ? "报数和截图已保存" : "报数已保存");
    } catch (e: any) {
      setError(e.message || "网络错误");
    }
    setSubmitting(false);
  }

  async function handleDelete(reportId: string) {
    if (!confirm("确定删除这条记录吗？只能删除最近 7 天内的本人记录。")) return;
    const res = await fetch("/api/reports", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId }),
    });
    if (!res.ok) {
      const data = await res.json();
      alert(data.error || "删除失败");
      return;
    }
    await loadReports();
  }

  function canEditDelete(report: Report) {
    return report.date >= minDate && report.date <= maxDate;
  }

  return (
    <div className="min-h-screen bg-surface-950 pb-20">
      <nav className="bg-surface-900 border-b border-gray-800 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <Link href="/" className="text-gray-400 hover:text-white text-sm">返回排行榜</Link>
          <span className="text-white font-bold text-sm">每日报数</span>
          <Link href="/settings" className="text-gray-400 hover:text-white text-sm">资料</Link>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 pt-6">
        <section className="bg-surface-900 rounded-xl p-5 border border-gray-800 mb-6">
          <h1 className="text-white font-bold mb-1">{editingId ? "修改报数" : "提交报数"}</h1>
          <p className="text-gray-500 text-xs mb-4">可补报最近 7 天，交易明细和截图均为选填。</p>
          <form onSubmit={(e) => { e.preventDefault(); submit(editingId ? "PUT" : "POST", editingId || undefined); }}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-gray-400 text-sm mb-1.5">日期</label>
                <input type="date" min={minDate} max={maxDate} value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2.5 bg-surface-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-gold-500" />
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-1.5">当日总资产</label>
                <input type="number" step="0.01" value={totalAsset} onChange={(e) => setTotalAsset(e.target.value)} placeholder="例如 11234.56" className="w-full px-3 py-2.5 bg-surface-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-gold-500" />
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-gray-400 text-sm mb-1.5">备注</label>
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如：今天加仓、止盈、没操作" className="w-full px-3 py-2.5 bg-surface-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-gold-500" />
            </div>

            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <label className="text-gray-400 text-sm">交易明细</label>
                <button type="button" onClick={() => setTrades((prev) => [...prev, emptyTrade()])} className="text-gold-400 text-sm hover:text-gold-300">+ 添加交易</button>
              </div>
              <div className="space-y-3">
                {trades.length === 0 && <div className="text-gray-600 text-sm bg-surface-800 rounded-lg px-3 py-3">未填写交易明细</div>}
                {trades.map((trade, index) => (
                  <div key={index} className="bg-surface-800 rounded-lg border border-gray-700 p-3 space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <select value={trade.assetType} onChange={(e) => updateTrade(index, { assetType: e.target.value })} className="px-2 py-2 bg-surface-900 border border-gray-700 rounded text-white text-sm">
                        {ASSET_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                      <select value={trade.side} onChange={(e) => updateTrade(index, { side: e.target.value as TradeSide })} className="px-2 py-2 bg-surface-900 border border-gray-700 rounded text-white text-sm">
                        <option value="buy">买入</option>
                        <option value="sell">卖出</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input value={trade.symbol} onChange={(e) => updateTrade(index, { symbol: e.target.value })} placeholder="代码（选填）" className="px-2 py-2 bg-surface-900 border border-gray-700 rounded text-white text-sm" />
                      <input value={trade.name} onChange={(e) => updateTrade(index, { name: e.target.value })} placeholder="标的名称" className="px-2 py-2 bg-surface-900 border border-gray-700 rounded text-white text-sm" />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input type="number" step="0.0001" value={trade.price ?? ""} onChange={(e) => updateTrade(index, { price: e.target.value ? Number(e.target.value) : null })} placeholder="成本/价格" className="px-2 py-2 bg-surface-900 border border-gray-700 rounded text-white text-sm" />
                      <input type="number" step="0.0001" value={trade.quantity ?? ""} onChange={(e) => updateTrade(index, { quantity: e.target.value ? Number(e.target.value) : null })} placeholder="数量" className="px-2 py-2 bg-surface-900 border border-gray-700 rounded text-white text-sm" />
                      <select value={trade.unit} onChange={(e) => updateTrade(index, { unit: e.target.value })} className="px-2 py-2 bg-surface-900 border border-gray-700 rounded text-white text-sm">
                        {UNITS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                      </select>
                    </div>
                    <input type="datetime-local" value={trade.tradedAt ? trade.tradedAt.slice(0, 16) : ""} onChange={(e) => updateTrade(index, { tradedAt: e.target.value })} className="w-full px-2 py-2 bg-surface-900 border border-gray-700 rounded text-white text-sm" />
                    <div className="flex gap-2">
                      <input value={trade.note} onChange={(e) => updateTrade(index, { note: e.target.value })} placeholder="交易备注" className="flex-1 px-2 py-2 bg-surface-900 border border-gray-700 rounded text-white text-sm" />
                      <button type="button" onClick={() => removeTrade(index)} className="px-3 py-2 text-red-400 text-sm">删除</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-gray-400 text-sm mb-1.5">收益/账户截图（选填，5MB以内）</label>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setScreenshot(e.target.files?.[0] || null)} className="w-full text-sm text-gray-400 file:mr-3 file:rounded file:border-0 file:bg-gold-500 file:px-3 file:py-2 file:text-black" />
            </div>

            {error && <div className="text-red-400 text-sm mb-4 bg-red-400/10 py-2 px-3 rounded-lg">{error}</div>}
            {message && <div className="text-green-400 text-sm mb-4 bg-green-400/10 py-2 px-3 rounded-lg">{message}</div>}

            <div className="flex gap-3">
              <button type="submit" disabled={submitting} className="flex-1 py-2.5 bg-gold-500 hover:bg-gold-400 text-black font-semibold rounded-lg disabled:opacity-50">{submitting ? "提交中..." : editingId ? "保存修改" : "提交报数"}</button>
              {editingId && <button type="button" onClick={cancelEdit} className="px-4 py-2.5 bg-gray-700 hover:bg-gray-600 text-white rounded-lg">取消</button>}
            </div>
          </form>
        </section>

        <section>
          <h2 className="text-white font-bold mb-3">全部报数记录</h2>
          <div className="space-y-2">
            {reports.map((report) => (
              <div key={report.id} className="bg-surface-900 rounded-lg border border-gray-800 overflow-hidden">
                <button type="button" onClick={() => setExpandedId(expandedId === report.id ? null : report.id)} className="w-full p-3.5 flex items-center justify-between gap-3 text-left">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-semibold">¥{report.totalAsset.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}</span>
                      <span className="text-xs bg-surface-800 text-gold-400 px-2 py-0.5 rounded-full">{userMap[report.userId] || report.userId}</span>
                    </div>
                    <p className="text-gray-500 text-xs mt-1 truncate">{report.date} · {tradeSummary(report.trades)}{report.note && ` · ${report.note}`}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {report.screenshotUrl && <img src={report.screenshotUrl} alt="报数截图" className="w-12 h-12 object-cover rounded border border-gray-700" />}
                    <span className="text-gray-500 text-xs">{expandedId === report.id ? "收起" : "展开"}</span>
                  </div>
                </button>
                {expandedId === report.id && (
                  <div className="border-t border-gray-800 p-3.5 space-y-3">
                    {report.screenshotUrl && <img src={report.screenshotUrl} alt="报数截图" className="w-full max-h-80 object-contain rounded-lg bg-black" />}
                    <div className="space-y-2">
                      {(report.trades || []).map((trade, index) => (
                        <div key={index} className="bg-surface-800 rounded-lg p-3 text-sm">
                          <p className="text-white font-semibold">{trade.side === "buy" ? "买入" : "卖出"} {trade.name} {trade.symbol && `(${trade.symbol})`}</p>
                          <p className="text-gray-500 text-xs mt-1">{trade.price ?? "-"} · {trade.quantity ?? "-"}{trade.unit} · {trade.tradedAt ? trade.tradedAt.slice(0, 16).replace("T", " ") : "未填时间"}</p>
                          {trade.note && <p className="text-gray-400 text-xs mt-1">{trade.note}</p>}
                        </div>
                      ))}
                      {(!report.trades || report.trades.length === 0) && <p className="text-gray-600 text-sm">没有交易明细</p>}
                    </div>
                    {canEditDelete(report) && (
                      <div className="flex gap-3 text-sm">
                        <button onClick={() => startEdit(report)} className="text-blue-400">修改</button>
                        <button onClick={() => handleDelete(report.id)} className="text-red-400">删除</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {reports.length === 0 && <div className="text-center py-12 bg-surface-900 rounded-xl border border-gray-800 text-gray-500">还没有报数记录</div>}
          </div>
        </section>
      </main>
    </div>
  );
}
