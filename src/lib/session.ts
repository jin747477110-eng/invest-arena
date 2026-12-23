import "server-only";
import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isSessionToken, SESSION_COOKIE } from "./session-cookie";
import { createBackendClient } from "./supabase-server";

interface LoginSession {
  token: string;
  id: string;
  slug: string;
  name: string;
  nickname: string | null;
}

export async function createSession(username: string, password: string) {
  const { data, error } = await createBackendClient()
    .rpc("invest_arena_login", { login_name: username, login_password: password })
    .maybeSingle<LoginSession>();
  if (error) throw new Error("Could not create session");
  return data;
}

function getSessionHash(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  return isSessionToken(token) ? createHash("sha256").update(token).digest("hex") : null;
}

export async function getSessionUserId(request: NextRequest) {
  const tokenHash = getSessionHash(request);
  if (!tokenHash) return null;

  const { data, error } = await createBackendClient()
    .from("invest_arena_sessions")
    .select("user_id")
    .eq("token_hash", tokenHash)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error("Could not verify session");
  return data?.user_id ?? null;
}

export async function revokeSession(request: NextRequest) {
  const tokenHash = getSessionHash(request);
  if (!tokenHash) return;

  const { error } = await createBackendClient()
    .from("invest_arena_sessions")
    .delete()
    .eq("token_hash", tokenHash);
  if (error) throw new Error("Could not revoke session");
}

export function notSignedIn() {
  return NextResponse.json({ error: "未登录" }, { status: 401 });
}
