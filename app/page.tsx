"use client";

import React, { useEffect, useState } from "react";

interface TopicItem {
  id: string;
  tag: string;
  title: string;
  summary: string;
}

interface GeneratedPost {
  title: string;
  post_format?: string;
  style_theme: string;
  reference_photo?: string;
  post_caption: string;
  image_prompt: string;
}

interface HookOption {
  angle: string;
  text: string;
}

interface AnalyticsData {
  configured: boolean;
  postCount?: number;
  totals?: { reactions: number; comments: number; shares: number };
  topPost?: {
    hook: string;
    score: number;
    shares: number;
    comments: number;
  } | null;
}

export default function Dashboard() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [fetchingTopics, setFetchingTopics] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState("");
  const [customTopic, setCustomTopic] = useState("");

  const [generatingPost, setGeneratingPost] = useState(false);
  const [changingStyle, setChangingStyle] = useState(false);
  const [loadingHooks, setLoadingHooks] = useState(false);
  const [hookOptions, setHookOptions] = useState<HookOption[]>([]);

  const [postData, setPostData] = useState<GeneratedPost | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [shareToInstagram, setShareToInstagram] = useState<boolean>(true);
  const [publishing, setPublishing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const loadAnalytics = async () => {
    try {
      const res = await fetch("/api/analytics");
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }
    } catch {
      // Ignore analytics fetch errors silently
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  useEffect(() => {
    return () => {
      imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [imagePreviews]);

  const handleFetchTopics = async () => {
    setFetchingTopics(true);
    setStatus(null);
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          excludeTopics: topics.map((t) => t.title),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error)
        throw new Error(data.error || "Failed to fetch topics");
      setTopics(data.topics || []);
    } catch (err: any) {
      setStatus(`❌ Topic Error: ${err.message}`);
    } finally {
      setFetchingTopics(false);
    }
  };

  const handleGeneratePost = async (topicTitle: string) => {
    if (!topicTitle.trim()) return;
    setSelectedTopic(topicTitle);
    setGeneratingPost(true);
    setStatus(null);
    setCopiedPrompt(false);
    setHookOptions([]);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topicTitle }),
      });
      const data = await res.json();
      if (!res.ok || data.error)
        throw new Error(data.error || "Failed to generate post");
      setPostData(data);
    } catch (err: any) {
      setStatus(`❌ Generation Error: ${err.message}`);
    } finally {
      setGeneratingPost(false);
    }
  };

  const handleGenerateHooks = async () => {
    if (!postData) return;
    setLoadingHooks(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: selectedTopic || postData.title,
          mode: "hooks_only",
          currentCaption: postData.post_caption,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error)
        throw new Error(data.error || "Failed to generate hooks");
      setHookOptions(data.hooks || []);
    } catch (err: any) {
      setStatus(`❌ Hook Error: ${err.message}`);
    } finally {
      setLoadingHooks(false);
    }
  };

  const applyHook = (newHook: string) => {
    if (!postData) return;
    const lines = postData.post_caption.split("\n");
    lines[0] = newHook;
    setPostData({ ...postData, post_caption: lines.join("\n") });
  };

  const handleChangeImageStyle = async () => {
    if (!postData) return;
    setChangingStyle(true);
    setStatus(null);
    setCopiedPrompt(false);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: selectedTopic || postData.title,
          mode: "image_only",
          excludeStyle: postData.style_theme,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error)
        throw new Error(data.error || "Failed to change image style");

      setPostData((prev) =>
        prev
          ? {
              ...prev,
              style_theme: data.style_theme || prev.style_theme,
              image_prompt: data.image_prompt || prev.image_prompt,
              reference_photo: data.reference_photo || prev.reference_photo,
            }
          : prev
      );
    } catch (err: any) {
      setStatus(`❌ Style Change Error: ${err.message}`);
    } finally {
      setChangingStyle(false);
    }
  };

  const handleCopyPrompt = async () => {
    if (!postData?.image_prompt) return;
    await navigator.clipboard.writeText(postData.image_prompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setImageFiles(files);
    setImagePreviews(files.map((f) => URL.createObjectURL(f)));
  };

  const handlePublish = async (publishMode: "publish" | "draft") => {
    if (!postData || imageFiles.length === 0) {
      setStatus(
        "⚠️ Please generate a post and upload at least one image first."
      );
      return;
    }

    setPublishing(true);
    setStatus(null);

    try {
      const formData = new FormData();
      imageFiles.forEach((file) => formData.append("images", file));
      formData.append("caption", postData.post_caption);
      formData.append("publishMode", publishMode);
      formData.append("shareToInstagram", String(shareToInstagram));

      const res = await fetch("/api/publish", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || data.error)
        throw new Error(data.error || "Publish failed");

      const typeLabel =
        data.imageCount > 1 ? `Carousel (${data.imageCount} slides)` : "Post";
      if (publishMode === "draft") {
        setStatus(
          `📝 Saved ${typeLabel} as Facebook Draft! ID: ${data.postId} (Uploaded to Cloudinary)`
        );
      } else if (data.igPostId) {
        setStatus(
          `✅ Published ${typeLabel} to Facebook (${data.postId}) & Instagram (${data.igPostId}) with AI Content = true!`
        );
        loadAnalytics();
      } else if (data.igError) {
        setStatus(
          `⚠️ Published ${typeLabel} to Facebook (${data.postId}), but Instagram failed: ${data.igError}`
        );
        loadAnalytics();
      } else {
        setStatus(
          `✅ Published ${typeLabel} to Facebook! Post ID: ${data.postId}`
        );
        loadAnalytics();
      }
    } catch (err: any) {
      setStatus(`❌ Publish Error: ${err.message}`);
    } finally {
      setPublishing(false);
    }
  };

  const captionText = postData?.post_caption || "";
  const firstLine = captionText.split("\n")[0] || "";
  const wordCount = captionText.trim()
    ? captionText.trim().split(/\s+/).length
    : 0;
  const mobilePreviewSnippet =
    captionText.length > 125
      ? `${captionText.slice(0, 125).trim()}... See more`
      : captionText;

  return (
    <main className="min-h-screen bg-[#07090E] text-white p-6 md:p-10 font-sans">
      <header className="max-w-6xl mx-auto mb-6 border-b border-gray-800 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
            Code & Prompt Studio
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Student Learning Engine → Cloudinary Media → Facebook & Instagram
            Publisher
          </p>
        </div>

        {analytics?.configured && analytics.totals && (
          <div className="flex flex-wrap items-center gap-3 bg-[#0F1422] border border-gray-800 px-4 py-2.5 rounded-xl text-xs">
            <span className="text-gray-400">
              Last {analytics.postCount} Posts:
            </span>
            <span className="text-cyan-300 font-semibold">
              👍 {analytics.totals.reactions}
            </span>
            <span className="text-purple-300 font-semibold">
              💬 {analytics.totals.comments}
            </span>
            <span className="text-emerald-300 font-semibold">
              🔁 {analytics.totals.shares}
            </span>
          </div>
        )}
      </header>

      <div className="max-w-6xl mx-auto space-y-6">
        {analytics?.topPost && analytics.topPost.score > 0 && (
          <div className="bg-[#0F1422] border border-emerald-500/20 rounded-xl px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-emerald-400 font-semibold mr-2">
                🏆 Top Recent Hook:
              </span>
              <span className="text-gray-200">{analytics.topPost.hook}</span>
            </div>
            <span className="text-gray-400 font-mono shrink-0">
              Score: {analytics.topPost.score} (🔁 {analytics.topPost.shares} ·
              💬 {analytics.topPost.comments})
            </span>
          </div>
        )}

        <section className="bg-[#0F1422] p-6 rounded-xl border border-gray-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-cyan-400 uppercase tracking-wide">
                1. Student Learning Topics
              </h2>
              <p className="text-xs text-gray-400">
                Scans live AI & student trends + avoids repeats from your Page
                history.
              </p>
            </div>
            <button
              onClick={handleFetchTopics}
              disabled={fetchingTopics}
              className="bg-purple-600 hover:bg-purple-500 text-white font-medium px-5 py-2.5 rounded-lg text-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              {fetchingTopics
                ? "Researching Topics..."
                : "⚡ Generate 5 Topics"}
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Or type a custom student topic..."
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              className="flex-1 bg-[#181F33] border border-gray-700 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
            <button
              onClick={() => handleGeneratePost(customTopic)}
              disabled={generatingPost || !customTopic.trim()}
              className="bg-cyan-600 hover:bg-cyan-500 text-white font-medium px-4 py-2 rounded-lg text-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              Use Topic
            </button>
          </div>

          {topics.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
              {topics.map((t) => (
                <div
                  key={t.id}
                  onClick={() => handleGeneratePost(t.title)}
                  className={`p-4 rounded-lg border cursor-pointer transition-all ${
                    selectedTopic === t.title
                      ? "bg-[#182238] border-cyan-400 shadow-md"
                      : "bg-[#131826] border-gray-700/80 hover:border-purple-400"
                  }`}
                >
                  <span className="text-[10px] font-mono font-bold bg-purple-900/60 text-purple-300 px-2 py-0.5 rounded border border-purple-500/30">
                    {t.tag}
                  </span>
                  <h3 className="font-semibold text-sm text-white mt-2 mb-1">
                    {t.title}
                  </h3>
                  <p className="text-xs text-gray-400">{t.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {status && (
          <div className="p-3.5 bg-gray-800/90 rounded-lg text-sm border border-gray-700">
            {status}
          </div>
        )}

        {generatingPost && (
          <div className="p-10 text-center text-cyan-400 bg-[#0F1422] rounded-xl border border-gray-800 animate-pulse">
            Writing scenario-first post and 4:5 portrait image prompt...
          </div>
        )}

        {postData && !generatingPost && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-[#0F1422] p-6 rounded-xl border border-gray-800 flex flex-col space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-cyan-400">
                  2. Full Post Caption (FB + IG)
                </label>
                <div className="flex items-center gap-2">
                  {postData.post_format && (
                    <span className="text-[11px] font-mono bg-cyan-900/50 text-cyan-300 px-2 py-0.5 rounded border border-cyan-500/30">
                      {postData.post_format}
                    </span>
                  )}
                  <button
                    onClick={handleGenerateHooks}
                    disabled={loadingHooks}
                    className="text-xs bg-amber-600/80 hover:bg-amber-500 text-white px-2.5 py-1 rounded cursor-pointer disabled:opacity-50"
                  >
                    {loadingHooks ? "Writing..." : "⚡ 3 Stronger Hooks"}
                  </button>
                </div>
              </div>

              {hookOptions.length > 0 && (
                <div className="space-y-1.5 bg-[#131826] p-3 rounded-lg border border-amber-500/30">
                  <p className="text-[11px] text-amber-300 font-semibold">
                    Click any hook to replace Line 1:
                  </p>
                  {hookOptions.map((h, i) => (
                    <button
                      key={i}
                      onClick={() => applyHook(h.text)}
                      className="w-full text-left text-xs p-2 rounded bg-[#181F33] hover:bg-[#222C47] border border-gray-700 transition-all cursor-pointer"
                    >
                      <span className="text-[10px] font-mono text-amber-400 mr-2">
                        [{h.angle}]
                      </span>
                      <span className="text-gray-200">{h.text}</span>
                    </button>
                  ))}
                </div>
              )}

              <textarea
                rows={20}
                value={postData.post_caption}
                onChange={(e) =>
                  setPostData({ ...postData, post_caption: e.target.value })
                }
                className="w-full flex-1 bg-[#181F33] border border-gray-700 rounded-lg p-3.5 text-sm leading-relaxed text-gray-200 focus:outline-none focus:border-cyan-400"
              />

              <div className="bg-[#131826] border border-gray-800 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-gray-400">
                    📱 Mobile Feed Cutoff Preview:
                  </span>
                  <div className="flex gap-3 font-mono">
                    <span
                      className={
                        firstLine.length <= 115
                          ? "text-emerald-400"
                          : "text-amber-400"
                      }
                    >
                      Hook: {firstLine.length} chars
                    </span>
                    <span
                      className={
                        wordCount <= 300 ? "text-emerald-400" : "text-amber-400"
                      }
                    >
                      {wordCount} words
                    </span>
                  </div>
                </div>
                <p className="text-xs text-gray-300 whitespace-pre-line border-l-2 border-cyan-500 pl-2.5">
                  {mobilePreviewSnippet}
                </p>
              </div>
            </div>

            <div className="bg-[#0F1422] p-6 rounded-xl border border-gray-800 space-y-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="text-xs font-semibold text-cyan-400">
                    3. 4:5 Portrait Image Prompt
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono bg-purple-900/60 text-purple-300 px-2 py-0.5 rounded border border-purple-500/30">
                      {postData.style_theme}
                    </span>
                    <button
                      onClick={handleChangeImageStyle}
                      disabled={changingStyle}
                      className="text-xs bg-purple-700 hover:bg-purple-600 border border-purple-500/50 px-2.5 py-1 rounded text-white cursor-pointer disabled:opacity-50"
                    >
                      {changingStyle ? "Switching..." : "🎨 Change Style"}
                    </button>
                    <button
                      onClick={handleCopyPrompt}
                      className="text-xs bg-gray-800 hover:bg-gray-700 border border-gray-600 px-2.5 py-1 rounded text-white cursor-pointer"
                    >
                      {copiedPrompt ? "✅ Copied!" : "📋 Copy Prompt"}
                    </button>
                  </div>
                </div>

                {postData.reference_photo && (
                  <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded px-2.5 py-1.5 mb-2">
                    📸 Attach Reference Photo:{" "}
                    <strong className="font-mono">
                      {postData.reference_photo}
                    </strong>
                  </p>
                )}

                <textarea
                  rows={7}
                  value={postData.image_prompt}
                  onChange={(e) =>
                    setPostData({ ...postData, image_prompt: e.target.value })
                  }
                  disabled={changingStyle}
                  className="w-full bg-[#181F33] border border-gray-700 rounded-lg p-3 text-xs font-mono text-gray-300 focus:outline-none focus:border-cyan-400 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-cyan-400 block mb-1.5">
                  4. Upload Image (1 for Post, or 2+ for Carousel)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageChange}
                  className="block w-full text-xs text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-600 file:text-white hover:file:bg-purple-500 cursor-pointer bg-[#181F33] border border-gray-700 rounded-lg p-2"
                />

                {imagePreviews.length === 1 && (
                  <div className="mt-4 w-full max-w-sm mx-auto aspect-[4/5] rounded-lg overflow-hidden border border-gray-700 bg-[#0B0F19]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreviews[0]}
                      alt="Upload preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {imagePreviews.length > 1 && (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {imagePreviews.map((src, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-square rounded-lg overflow-hidden border border-gray-700 bg-[#0B0F19]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`Slide ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-1 left-1 bg-black/75 text-[10px] font-mono px-1.5 py-0.5 rounded text-cyan-300">
                          Slide {idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Instagram + AI Content Toggle */}
              <div className="flex items-center justify-between p-3.5 bg-[#131826] border border-gray-700 rounded-lg">
                <div>
                  <span className="text-sm font-semibold text-white flex items-center gap-2">
                    📸 Share to Instagram (AI Content: ON)
                  </span>
                  <p className="text-xs text-gray-400">
                    Uploads via Cloudinary & publishes with{" "}
                    <code className="text-cyan-300">is_ai_generated: true</code>
                    .
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareToInstagram}
                    onChange={(e) => setShareToInstagram(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => handlePublish("draft")}
                  disabled={publishing || imageFiles.length === 0}
                  className="w-full bg-slate-700 hover:bg-slate-600 text-white font-semibold py-3 rounded-lg text-sm transition-all disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  {publishing ? "Working..." : "📝 Save as FB Draft"}
                </button>
                <button
                  onClick={() => handlePublish("publish")}
                  disabled={publishing || imageFiles.length === 0}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-lg text-sm transition-all shadow-lg disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  {publishing ? "Publishing..." : "🚀 Publish Now"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}