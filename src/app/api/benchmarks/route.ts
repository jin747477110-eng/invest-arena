import { NextRequest, NextResponse } from "next/server";
import { getBenchmarkSeries, getSeasonInfo } from "@/lib/data";

export async function GET(request: NextRequest) {
  const season = await getSeasonInfo();
  const start = request.nextUrl.searchParams.get("start") || season.seasonStart;
  const end = request.nextUrl.searchParams.get("end") || new Date().toISOString().slice(0, 10);
  const series = await getBenchmarkSeries(start, end);
  return NextResponse.json({ start, end, series });
}
