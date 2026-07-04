"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Profile {
  nickname: string;
  bio: string;
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile>({ nickname: "", bio: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/profile");
        if (!res.ok) throw new Error("load failed");
        const data = await res.json();
        setProfile({ nickname: data.nickname || "", bio: data.bio || "" });
      } catch {
        setError("资料加载失败，请确认已经登录");
      }
      setLoading(false);
    }
    load();
  }, []);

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
        setProfile({ nickname: data.nickname || "", bio: data.bio || "" });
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
