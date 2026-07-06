import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getReportById, SCREENSHOT_BUCKET, updateReportScreenshot } from "@/lib/data";

const SUPABASE_URL = "https://ynvqbbngmirvtmpnfepe.supabase.co";
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const userId = request.cookies.get("invest_user")?.value;
  if (!userId) return NextResponse.json({ error: "未登录" }, { status: 401 });
  if (!SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "截图上传未配置：请在本地和 EdgeOne 设置 SUPABASE_SERVICE_ROLE_KEY" }, { status: 500 });
  }

  const report = await getReportById(params.id);
  if (!report || report.userId !== userId) return NextResponse.json({ error: "无权上传这条记录的截图" }, { status: 403 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "请选择截图文件" }, { status: 400 });
  if (!ALLOWED.has(file.type)) return NextResponse.json({ error: "仅支持 JPG、PNG、WebP 图片" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "图片不能超过 5MB" }, { status: 400 });

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `reports/${userId}/${report.date}/${report.id}.${ext}`;
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { error } = await supabase.storage.from(SCREENSHOT_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: true,
  });
  if (error) return NextResponse.json({ error: `截图上传失败：${error.message}` }, { status: 400 });

  const { data } = supabase.storage.from(SCREENSHOT_BUCKET).getPublicUrl(path);
  const updated = await updateReportScreenshot(report.id, userId, path, data.publicUrl);
  if (!updated) return NextResponse.json({ error: "截图已上传，但记录更新失败" }, { status: 400 });

  return NextResponse.json(updated);
}
