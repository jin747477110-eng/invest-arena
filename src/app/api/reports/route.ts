import { NextRequest, NextResponse } from "next/server";
import { addReport, deleteReport, getReports, isDateWithinReportWindow, updateReport } from "@/lib/data";
import { getSessionUserId, notSignedIn } from "@/lib/session";

export async function GET(request: NextRequest) {
  if (!(await getSessionUserId(request))) return notSignedIn();
  const userId = request.nextUrl.searchParams.get("userId") || undefined;
  const reports = await getReports(userId);
  reports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return NextResponse.json(reports);
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getSessionUserId(request);
    if (!userId) return notSignedIn();

    const { totalAsset, date, note, trades = [] } = await request.json();
    if (!totalAsset || !date) return NextResponse.json({ error: "总资产和日期不能为空" }, { status: 400 });
    if (totalAsset < 0) return NextResponse.json({ error: "总资产不能为负数" }, { status: 400 });
    if (!isDateWithinReportWindow(date)) return NextResponse.json({ error: "只能补报最近 7 天内的数据，不能选择未来日期" }, { status: 400 });

    const report = await addReport(userId, totalAsset, date, note || "", trades);
    return NextResponse.json(report);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "提交失败" }, { status: 400 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await getSessionUserId(request);
    if (!userId) return notSignedIn();

    const { reportId, totalAsset, date, note, trades = [] } = await request.json();
    if (!isDateWithinReportWindow(date)) return NextResponse.json({ error: "只能修改最近 7 天内的数据" }, { status: 400 });
    const result = await updateReport(reportId, userId, { totalAsset, date, note, trades });
    if (!result) return NextResponse.json({ error: "修改失败：记录不存在、非本人记录或超出补报窗口" }, { status: 400 });
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "修改失败" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const userId = await getSessionUserId(request);
  if (!userId) return notSignedIn();

  const { reportId } = await request.json();
  const ok = await deleteReport(reportId, userId);
  if (!ok) return NextResponse.json({ error: "删除失败：记录不存在、非本人记录或超出补报窗口" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
