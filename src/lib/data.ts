const SUPABASE_URL = "https://ynvqbbngmirvtmpnfepe.supabase.co";
const SUPABASE_KEY = "sb_publishable_4Ch2vILw8eFcqEmbGoVYkQ_sZf6h_7-";

export const REPORT_BACKFILL_DAYS = 7;
export const SCREENSHOT_BUCKET = "report-screenshots";

function headers(extra?: Record<string, string>) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function restGet(path: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase GET ${path} failed [${res.status}]: ${text}`);
  }
  return res.json();
}

async function restPost(path: string, body: any, prefer = "return=minimal") {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: "POST",
    headers: headers({ Prefer: prefer }),
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase POST ${path} failed [${res.status}]: ${text}`);
  }
  if (prefer.includes("representation")) return res.json();
  return null;
}

async function restPatch(path: string, body: any) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: "PATCH",
    headers: headers({ Prefer: "return=representation" }),
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase PATCH ${path} failed [${res.status}]: ${text}`);
  }
  const data = await res.json();
  return data?.[0] || null;
}

async function restDelete(path: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: "DELETE",
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase DELETE ${path} failed [${res.status}]: ${text}`);
  }
  return true;
}

function localDateString(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function isDateWithinReportWindow(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const today = new Date(`${localDateString()}T00:00:00`);
  const target = new Date(`${date}T00:00:00`);
  const diffDays = Math.floor((today.getTime() - target.getTime()) / 86400000);
  return diffDays >= 0 && diffDays <= REPORT_BACKFILL_DAYS;
}

export interface User {
  id: string;
  slug: string;
  name: string;
  nickname: string;
  password: string;
  bio: string;
  initCapital: number;
  avatarUrl: string;
  avatarPath: string;
}

export type AssetType = "stock" | "etf" | "fund" | "bond" | "call_option" | "put_option" | "future" | "other";
export type TradeSide = "buy" | "sell";

export interface ReportTrade {
  id: string;
  reportId: string;
  userId: string;
  assetType: AssetType;
  side: TradeSide;
  symbol: string;
  name: string;
  price: number | null;
  quantity: number | null;
  unit: string;
  tradedAt: string;
  note: string;
  createdAt: string;
}

export interface ReportTradeInput {
  assetType?: AssetType;
  side?: TradeSide;
  symbol?: string;
  name: string;
  price?: number | null;
  quantity?: number | null;
  unit?: string;
  tradedAt?: string;
  note?: string;
}

export interface Report {
  id: string;
  userId: string;
  date: string;
  totalAsset: number;
  note: string;
  screenshotUrl: string;
  screenshotPath: string;
  trades: ReportTrade[];
  createdAt: string;
}

interface UserRow {
  id: string;
  slug: string;
  name: string;
  nickname: string;
  password: string;
  bio: string;
  initcapital: number;
  avatarurl?: string;
  avatarpath?: string;
}

interface ReportRow {
  id: string;
  userid: string;
  date: string;
  totalasset: number;
  note: string;
  screenshoturl?: string;
  screenshotpath?: string;
  createdat: string;
}

interface TradeRow {
  id: string;
  reportid: string;
  userid: string;
  assettype: AssetType;
  side: TradeSide;
  symbol: string | null;
  name: string;
  price: number | null;
  quantity: number | null;
  unit: string;
  tradedat: string | null;
  note: string | null;
  createdat: string;
}

export interface RankingItem {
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

export interface BenchmarkIndex {
  id: string;
  name: string;
  secid: string;
  enabled: boolean;
  sortOrder: number;
}

export interface BenchmarkQuote {
  id: string;
  indexId: string;
  date: string;
  close: number;
  pctChange: number | null;
}

export interface BenchmarkSeries {
  id: string;
  name: string;
  quotes: BenchmarkQuote[];
  returnRate: number;
}

const DEFAULT_BENCHMARKS: BenchmarkIndex[] = [
  { id: "csi300", name: "沪深300", secid: "1.000300", enabled: true, sortOrder: 1 },
  { id: "csi500", name: "中证500", secid: "1.000905", enabled: true, sortOrder: 2 },
  { id: "sse", name: "上证指数", secid: "1.000001", enabled: true, sortOrder: 3 },
  { id: "chinext", name: "创业板指", secid: "0.399006", enabled: true, sortOrder: 4 },
  { id: "csi1000", name: "中证1000", secid: "1.000852", enabled: true, sortOrder: 5 },
];

function mapUser(u: UserRow): User {
  return {
    id: u.id,
    slug: u.slug,
    name: u.name,
    nickname: u.nickname,
    password: u.password,
    bio: u.bio || "",
    initCapital: u.initcapital || 10000,
    avatarUrl: u.avatarurl || "",
    avatarPath: u.avatarpath || "",
  };
}

function mapTrade(row: TradeRow): ReportTrade {
  return {
    id: row.id,
    reportId: row.reportid,
    userId: row.userid,
    assetType: row.assettype || "stock",
    side: row.side || "buy",
    symbol: row.symbol || "",
    name: row.name || "",
    price: row.price === null || row.price === undefined ? null : Number(row.price),
    quantity: row.quantity === null || row.quantity === undefined ? null : Number(row.quantity),
    unit: row.unit || "手",
    tradedAt: row.tradedat || "",
    note: row.note || "",
    createdAt: row.createdat,
  };
}

function mapReport(row: ReportRow, trades: ReportTrade[] = []): Report {
  return {
    id: row.id,
    userId: row.userid,
    date: row.date,
    totalAsset: row.totalasset,
    note: row.note || "",
    screenshotUrl: row.screenshoturl || "",
    screenshotPath: row.screenshotpath || "",
    trades,
    createdAt: row.createdat,
  };
}

function mapBenchmarkIndex(row: any): BenchmarkIndex {
  return {
    id: row.id,
    name: row.name,
    secid: row.secid,
    enabled: row.enabled !== false,
    sortOrder: row.sortorder || 0,
  };
}

function mapBenchmarkQuote(row: any): BenchmarkQuote {
  return {
    id: row.id,
    indexId: row.indexid,
    date: row.date,
    close: Number(row.close),
    pctChange: row.pctchange === null || row.pctchange === undefined ? null : Number(row.pctchange),
  };
}

function safeReportSelect() {
  return "id,userid,date,totalasset,note,screenshoturl,screenshotpath,createdat";
}

async function getTradesForReports(reportIds: string[]) {
  if (reportIds.length === 0) return new Map<string, ReportTrade[]>();
  try {
    const rows: TradeRow[] = await restGet(`report_trades?select=*&reportid=in.(${reportIds.map(encodeURIComponent).join(",")})&order=tradedat.asc`);
    const map = new Map<string, ReportTrade[]>();
    for (const row of rows) {
      const trade = mapTrade(row);
      if (!map.has(trade.reportId)) map.set(trade.reportId, []);
      map.get(trade.reportId)!.push(trade);
    }
    return map;
  } catch (error) {
    console.warn("report_trades unavailable", error);
    return new Map<string, ReportTrade[]>();
  }
}

export async function getUsers(): Promise<User[]> {
  const rows = await restGet("users?select=*");
  return rows.map(mapUser);
}

export async function getUserBySlug(slug: string): Promise<User | undefined> {
  const rows = await restGet(`users?select=*&slug=eq.${encodeURIComponent(slug)}`);
  return rows[0] ? mapUser(rows[0]) : undefined;
}

export async function getUserById(id: string): Promise<User | undefined> {
  const rows = await restGet(`users?select=*&id=eq.${encodeURIComponent(id)}`);
  return rows[0] ? mapUser(rows[0]) : undefined;
}

export async function updateUser(id: string, updates: Partial<Pick<User, "name" | "nickname" | "bio">>): Promise<User | null> {
  const body: Record<string, string> = {};
  if (updates.name !== undefined) body.name = updates.name;
  if (updates.nickname !== undefined) body.nickname = updates.nickname;
  if (updates.bio !== undefined) body.bio = updates.bio;
  if (Object.keys(body).length === 0) return getUserById(id).then((user) => user || null);
  const result = await restPatch(`users?id=eq.${encodeURIComponent(id)}`, body);
  return result ? mapUser(result) : null;
}

export async function updateUserAvatar(id: string, avatarPath: string, avatarUrl: string): Promise<User | null> {
  const result = await restPatch(`users?id=eq.${encodeURIComponent(id)}`, {
    avatarpath: avatarPath,
    avatarurl: avatarUrl,
  });
  return result ? mapUser(result) : null;
}

export async function getReports(userId?: string): Promise<Report[]> {
  let path = `reports?select=${safeReportSelect()}&order=createdat.desc`;
  if (userId) path += `&userid=eq.${encodeURIComponent(userId)}`;
  let rows: ReportRow[];
  try {
    rows = await restGet(path);
  } catch {
    let fallback = "reports?select=id,userid,date,totalasset,note,createdat&order=createdat.desc";
    if (userId) fallback += `&userid=eq.${encodeURIComponent(userId)}`;
    rows = await restGet(fallback);
  }
  const trades = await getTradesForReports(rows.map((r) => r.id));
  return rows.map((row) => mapReport(row, trades.get(row.id) || []));
}

export async function getReportById(reportId: string): Promise<Report | undefined> {
  const rows: ReportRow[] = await restGet(`reports?select=${safeReportSelect()}&id=eq.${encodeURIComponent(reportId)}`);
  if (!rows[0]) return undefined;
  const trades = await getTradesForReports([reportId]);
  return mapReport(rows[0], trades.get(reportId) || []);
}

export async function getReportByUserAndDate(userId: string, date: string): Promise<Report | undefined> {
  const rows: ReportRow[] = await restGet(`reports?select=${safeReportSelect()}&userid=eq.${encodeURIComponent(userId)}&date=eq.${encodeURIComponent(date)}`);
  if (!rows[0]) return undefined;
  const trades = await getTradesForReports([rows[0].id]);
  return mapReport(rows[0], trades.get(rows[0].id) || []);
}

function normalizeTrades(reportId: string, userId: string, trades: ReportTradeInput[]) {
  return trades
    .map((trade) => ({
      id: "t" + Date.now() + Math.random().toString(36).slice(2, 8),
      reportid: reportId,
      userid: userId,
      assettype: trade.assetType || "stock",
      side: trade.side || "buy",
      symbol: (trade.symbol || "").trim(),
      name: (trade.name || "").trim(),
      price: trade.price === undefined || trade.price === null || Number.isNaN(Number(trade.price)) ? null : Number(trade.price),
      quantity: trade.quantity === undefined || trade.quantity === null || Number.isNaN(Number(trade.quantity)) ? null : Number(trade.quantity),
      unit: trade.unit || "手",
      tradedat: trade.tradedAt || null,
      note: (trade.note || "").trim(),
      createdat: new Date().toISOString(),
    }))
    .filter((trade) => trade.name.length > 0);
}

async function replaceReportTrades(reportId: string, userId: string, trades: ReportTradeInput[]) {
  await restDelete(`report_trades?reportid=eq.${encodeURIComponent(reportId)}&userid=eq.${encodeURIComponent(userId)}`);
  const rows = normalizeTrades(reportId, userId, trades);
  if (rows.length > 0) await restPost("report_trades", rows);
}

export async function addReport(userId: string, totalAsset: number, date: string, note: string, trades: ReportTradeInput[] = []): Promise<Report> {
  if (!isDateWithinReportWindow(date)) throw new Error(`只能补报最近 ${REPORT_BACKFILL_DAYS} 天内的数据`);
  const existing = await getReportByUserAndDate(userId, date).catch(() => undefined);
  if (existing) return updateReport(existing.id, userId, { totalAsset, date, note, trades }).then((report) => report!);

  const row = {
    id: "r" + Date.now() + Math.random().toString(36).slice(2, 6),
    userid: userId,
    date,
    totalasset: totalAsset,
    note: note || "",
    createdat: new Date().toISOString(),
  };
  await restPost("reports", row);
  if (trades.length > 0) await replaceReportTrades(row.id, userId, trades);
  return getReportById(row.id).then((report) => report || mapReport(row));
}

export async function updateReport(
  reportId: string,
  userId: string,
  updates: { totalAsset?: number; note?: string; date?: string; trades?: ReportTradeInput[] },
): Promise<Report | null> {
  const rows: ReportRow[] = await restGet(`reports?select=${safeReportSelect()}&id=eq.${encodeURIComponent(reportId)}`);
  if (!rows[0] || rows[0].userid !== userId) return null;
  const nextDate = updates.date || rows[0].date;
  if (!isDateWithinReportWindow(nextDate)) return null;

  const body: any = {};
  if (updates.totalAsset !== undefined) body.totalasset = updates.totalAsset;
  if (updates.date !== undefined) body.date = updates.date;
  if (updates.note !== undefined) body.note = updates.note;
  if (Object.keys(body).length > 0) await restPatch(`reports?id=eq.${encodeURIComponent(reportId)}`, body);
  if (updates.trades !== undefined) await replaceReportTrades(reportId, userId, updates.trades);
  return getReportById(reportId).then((report) => report || null);
}

export async function updateReportScreenshot(reportId: string, userId: string, screenshotPath: string, screenshotUrl: string) {
  const report = await getReportById(reportId);
  if (!report || report.userId !== userId) return null;
  const result = await restPatch(`reports?id=eq.${encodeURIComponent(reportId)}`, {
    screenshotpath: screenshotPath,
    screenshoturl: screenshotUrl,
  });
  return result ? getReportById(reportId) : null;
}

export async function deleteReport(reportId: string, userId: string): Promise<boolean> {
  const rows: ReportRow[] = await restGet(`reports?select=${safeReportSelect()}&id=eq.${encodeURIComponent(reportId)}`);
  if (!rows[0] || rows[0].userid !== userId) return false;
  if (!isDateWithinReportWindow(rows[0].date)) return false;
  return restDelete(`reports?id=eq.${encodeURIComponent(reportId)}`);
}

export async function getRankings(): Promise<RankingItem[]> {
  const [users, reports] = await Promise.all([getUsers(), getReports()]);
  return users
    .map((user) => {
      const userReports = reports.filter((r) => r.userId === user.id);
      const latest = userReports[0];
      const latestAsset = latest ? latest.totalAsset : user.initCapital;
      const returnRate = ((latestAsset - user.initCapital) / user.initCapital) * 100;
      return {
        userId: user.id,
        slug: user.slug,
        name: user.name,
        nickname: user.nickname,
        bio: user.bio || "",
        avatarUrl: user.avatarUrl || "",
        totalAsset: latestAsset,
        initCapital: user.initCapital,
        returnRate: Math.round(returnRate * 100) / 100,
        reportCount: userReports.length,
        hasScreenshot: userReports.some((r) => Boolean(r.screenshotUrl)),
        tradeCount: userReports.reduce((sum, report) => sum + report.trades.length, 0),
      };
    })
    .sort((a, b) => b.returnRate - a.returnRate);
}

export async function getBenchmarkIndices(): Promise<BenchmarkIndex[]> {
  try {
    const rows = await restGet("benchmark_indices?select=*&enabled=eq.true&order=sortorder.asc");
    return rows.map(mapBenchmarkIndex);
  } catch {
    return DEFAULT_BENCHMARKS;
  }
}

export async function getBenchmarkQuotes(indexId?: string): Promise<BenchmarkQuote[]> {
  try {
    let path = "benchmark_quotes?select=*&order=date.asc";
    if (indexId) path += `&indexid=eq.${encodeURIComponent(indexId)}`;
    const rows = await restGet(path);
    return rows.map(mapBenchmarkQuote);
  } catch {
    return [];
  }
}

async function upsertBenchmarkQuotes(quotes: BenchmarkQuote[]) {
  if (quotes.length === 0) return;
  const rows = quotes.map((quote) => ({
    id: quote.id,
    indexid: quote.indexId,
    date: quote.date,
    close: quote.close,
    pctchange: quote.pctChange,
  }));
  await restPost("benchmark_quotes?on_conflict=indexid,date", rows, "resolution=merge-duplicates,return=minimal");
}

async function fetchEastmoneyKline(index: BenchmarkIndex, startDate: string, endDate: string): Promise<BenchmarkQuote[]> {
  const beg = startDate.replaceAll("-", "");
  const end = endDate.replaceAll("-", "");
  const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${index.secid}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61&klt=101&fqt=1&beg=${beg}&end=${end}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Eastmoney failed ${res.status}`);
  const data = await res.json();
  const klines: string[] = data?.data?.klines || [];
  return klines.map((line) => {
    const parts = line.split(",");
    return {
      id: `${index.id}-${parts[0]}`,
      indexId: index.id,
      date: parts[0],
      close: Number(parts[2]),
      pctChange: Number.isFinite(Number(parts[8])) ? Number(parts[8]) : null,
    };
  }).filter((quote) => quote.date && Number.isFinite(quote.close));
}

export async function getBenchmarkSeries(startDate: string, endDate = localDateString()): Promise<BenchmarkSeries[]> {
  const indices = await getBenchmarkIndices();
  const series: BenchmarkSeries[] = [];
  for (const index of indices) {
    let quotes: BenchmarkQuote[] = [];
    try {
      quotes = await fetchEastmoneyKline(index, startDate, endDate);
      await upsertBenchmarkQuotes(quotes).catch((error) => console.warn("benchmark cache unavailable", error));
    } catch (error) {
      console.warn(`benchmark fetch failed: ${index.id}`, error);
      quotes = (await getBenchmarkQuotes(index.id)).filter((quote) => quote.date >= startDate && quote.date <= endDate);
    }
    const first = quotes[0]?.close;
    const last = quotes[quotes.length - 1]?.close;
    series.push({
      id: index.id,
      name: index.name,
      quotes,
      returnRate: first && last ? Math.round(((last - first) / first) * 10000) / 100 : 0,
    });
  }
  return series;
}

export async function getSeasonInfo() {
  return { seasonStart: "2026-07-01", seasonEnd: "2026-09-30" };
}
