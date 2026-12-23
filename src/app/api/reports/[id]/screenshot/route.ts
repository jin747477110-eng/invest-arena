import { createBackendClient } from "@/lib/supabase-server";
import { NextRequest, NextResponse } from "next/server";
import { getReportById, SCREENSHOT_BUCKET, updateReportScreenshot } from "@/lib/data";
import { getSessionUserId, notSignedIn } from "@/lib/session";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await getSessionUserId(request))) return notSignedIn();

  const report = await getReportById(params.id);
  if (!report?.screenshotPath) return new NextResponse(null, { status: 404 });

  const { data, error } = await createBackendClient().storage
    .from(SCREENSHOT_BUCKET)
    .download(report.screenshotPath);
  if (error || !data) return new NextResponse(null, { status: 404 });

  return new NextResponse(data, {
    headers: {
      "Content-Type": ALLOWED.has(data.type) ? data.type : "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const userId = await getSessionUserId(request);
  if (!userId) return notSignedIn();

  const report = await getReportById(params.id);
  if (!report || report.userId !== userId) return NextResponse.json({ error: "无权上传这条记录的截图" }, { status: 403 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "请选择截图文件" }, { status: 400 });
  if (!ALLOWED.has(file.type)) return NextResponse.json({ error: "仅支持 JPG、PNG、WebP 图片" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "图片不能超过 5MB" }, { status: 400 });

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `reports/${userId}/${report.date}/${report.id}.${ext}`;
  const supabase = createBackendClient();
  const { error } = await supabase.storage.from(SCREENSHOT_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: true,
  });
  if (error) return NextResponse.json({ error: `截图上传失败：${error.message}` }, { status: 400 });

  const updated = await updateReportScreenshot(report.id, userId, path);
  if (!updated) return NextResponse.json({ error: "截图已上传，但记录更新失败" }, { status: 400 });

  return NextResponse.json(updated);
}
