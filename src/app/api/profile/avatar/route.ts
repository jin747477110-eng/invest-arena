import { createBackendClient } from "@/lib/supabase-server";
import { NextRequest, NextResponse } from "next/server";
import { updateUserAvatar } from "@/lib/data";
import { getSessionUserId, notSignedIn } from "@/lib/session";

const AVATAR_BUCKET = "avatars";
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId(request);
  if (!userId) return notSignedIn();

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "请选择头像图片" }, { status: 400 });
  if (!ALLOWED.has(file.type)) return NextResponse.json({ error: "仅支持 JPG、PNG、WebP 图片" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "头像图片不能超过 2MB" }, { status: 400 });

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}.${ext}`;
  const supabase = createBackendClient();
  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: true,
  });
  if (error) return NextResponse.json({ error: `头像上传失败：${error.message}` }, { status: 400 });

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  const updated = await updateUserAvatar(userId, path, data.publicUrl);
  if (!updated) return NextResponse.json({ error: "头像已上传，但用户记录更新失败" }, { status: 400 });

  return NextResponse.json({ avatarUrl: updated.avatarUrl, avatarPath: updated.avatarPath });
}
