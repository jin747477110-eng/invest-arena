"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Profile {
  nickname: string;
  bio: string;
  avatarUrl: string;
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile>({ nickname: "", bio: "", avatarUrl: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/profile");
        if (!res.ok) throw new Error("load failed");
        const data = await res.json();
        setProfile({ nickname: data.nickname || "", bio: data.bio || "", avatarUrl: data.avatarUrl || "" });
      } catch {
        setError("资料加载失败，请确认已经登录");
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("只能上传图片文件");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("头像图片不能超过 2MB");
      return;
    }
    setAvatarUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/profile/avatar", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "上传失败");
      setProfile((prev) => ({ ...prev, avatarUrl: data.avatarUrl }));
      setMessage("头像已更新");
    } catch (e: any) {
      setError(e.message || "头像上传失败");
    }
    setAvatarUploading(false);
    e.target.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "保存失败");
      } else {
        setProfile({ nickname: data.nickname || "", bio: data.bio || "", avatarUrl: data.avatarUrl || profile.avatarUrl });
        setMessage("已保存，排行榜和个人页会同步显示");
      }
    } catch {
      setError("网络错误，保存失败");
    }

    setSaving(false);
  }

  if (loading) {
    return <div className="min-h-screen bg-surface-950 flex items-center justify-center text-gold-400">加载中...</div>;
  }

  return (
    <div className="min-h-screen bg-surface-950 pb-20">
      <nav className="bg-surface-900/80 backdrop-blur border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="text-gray-400 hover:text-white text-sm">← 返回排行榜</Link>
          <span className="text-white font-bold text-sm">个人资料</span>
          <div className="w-20" />
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 pt-6">
        <section className="bg-surface-900 rounded-xl border border-gray-800 p-5">
          <h1 className="text-white text-xl font-bold mb-1">调整你的参赛身份</h1>
          <p className="text-gray-500 text-sm mb-5">昵称会显示在排行榜、个人页和名人堂；个性签名展示在个人主页。</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col items-center gap-3 pb-3">
              <label className="text-gray-400 text-sm">头像</label>
              <div className="w-24 h-24 rounded-full bg-surface-800 border-2 border-gray-700 overflow-hidden flex items-center justify-center">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="头像" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-3xl text-gray-600">👤</span>
                )}
              </div>
              <label className={`px-4 py-1.5 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${avatarUploading ? "bg-gray-600 text-gray-300" : "bg-gold-500 hover:bg-gold-400 text-black"}`}>
                {avatarUploading ? "上传中..." : "更换头像"}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarUpload} className="hidden" disabled={avatarUploading} />
              </label>
              <p className="text-gray-600 text-xs">JPG/PNG/WebP，不超过 2MB</p>
            </div>

            <div>
              <label className="block text-gray-400 text-sm mb-1.5">显示昵称</label>
              <input
                value={profile.nickname}
                maxLength={16}
                onChange={(e) => setProfile((prev) => ({ ...prev, nickname: e.target.value }))}
                className="w-full px-3 py-2.5 bg-surface-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-gold-500"
                placeholder="例如：价值猎手"
              />
              <p className="text-gray-600 text-xs mt-1">最多 16 个字符</p>
            </div>

            <div>
              <label className="block text-gray-400 text-sm mb-1.5">个性签名</label>
              <textarea
                value={profile.bio}
                maxLength={80}
                rows={3}
                onChange={(e) => setProfile((prev) => ({ ...prev, bio: e.target.value }))}
                className="w-full px-3 py-2.5 bg-surface-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-gold-500 resize-none"
                placeholder="例如：少亏就是赢，活着才有复利。"
              />
              <p className="text-gray-600 text-xs mt-1">最多 80 个字符</p>
            </div>

            {error && <div className="text-red-400 text-sm bg-red-400/10 rounded-lg px-3 py-2">{error}</div>}
            {message && <div className="text-green-400 text-sm bg-green-400/10 rounded-lg px-3 py-2">{message}</div>}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 bg-gold-500 hover:bg-gold-400 text-black rounded-lg font-bold disabled:opacity-50"
            >
              {saving ? "保存中..." : "保存资料"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
