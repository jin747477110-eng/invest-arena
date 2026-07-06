import { NextRequest, NextResponse } from "next/server";
import { getUserById, updateUser } from "@/lib/data";

function cleanString(value: unknown, maxLength: number) {
  if (typeof value !== "string") return undefined;
  return value.trim().slice(0, maxLength);
}

export async function GET(request: NextRequest) {
  const userId = request.cookies.get("invest_user")?.value;
  if (!userId) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const user = await getUserById(userId);
  if (!user) return NextResponse.json({ error: "用户不存在" }, { status: 404 });

  return NextResponse.json({
    id: user.id,
    slug: user.slug,
    name: user.name,
    nickname: user.nickname,
    bio: user.bio,
    initCapital: user.initCapital,
    avatarUrl: user.avatarUrl,
  });
}

export async function PUT(request: NextRequest) {
  const userId = request.cookies.get("invest_user")?.value;
  if (!userId) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body = await request.json();
  const nickname = cleanString(body.nickname, 16);
  const bio = cleanString(body.bio, 80);

  if (!nickname) {
    return NextResponse.json({ error: "昵称不能为空" }, { status: 400 });
  }

  const updated = await updateUser(userId, { nickname, bio: bio || "" });
  if (!updated) return NextResponse.json({ error: "保存失败" }, { status: 400 });

  return NextResponse.json({
    id: updated.id,
    slug: updated.slug,
    name: updated.name,
    nickname: updated.nickname,
    bio: updated.bio,
    initCapital: updated.initCapital,
    avatarUrl: updated.avatarUrl,
  });
}
