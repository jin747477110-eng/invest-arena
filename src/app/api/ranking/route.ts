import { NextRequest, NextResponse } from "next/server";
import { getRankings } from "@/lib/data";
import { getSessionUserId, notSignedIn } from "@/lib/session";

export async function GET(request: NextRequest) {
  if (!(await getSessionUserId(request))) return notSignedIn();
  const rankings = await getRankings();
  return NextResponse.json(rankings);
}
