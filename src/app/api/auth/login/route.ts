import { NextResponse } from "next/server";
import { createSession } from "@/lib/session";
import { SESSION_COOKIE, SESSION_COOKIE_OPTIONS, SESSION_MAX_AGE } from "@/lib/session-cookie";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const username = body?.username;
  const password = body?.password;
  if (typeof username !== "string" || !username || username.length > 128 ||
      typeof password !== "string" || !password || new TextEncoder().encode(password).length > 72) {
    return NextResponse.json({ error: "用户名或密码错误" }, { status: 401 });
  }

  const session = await createSession(username, password);
  if (!session) {
    return NextResponse.json({ error: "用户名或密码错误" }, { status: 401 });
  }

  const { token, id, slug, name, nickname } = session;
  const response = NextResponse.json({ ok: true, user: { id, slug, name, nickname } });
  response.cookies.set(SESSION_COOKIE, token, { ...SESSION_COOKIE_OPTIONS, maxAge: SESSION_MAX_AGE });
  return response;
}
