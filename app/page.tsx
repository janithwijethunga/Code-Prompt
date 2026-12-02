"use client";

import React, { useState } from "react";

interface TopicItem {
  id: string;
  tag: string;
  title: string;
  summary: string;
}

interface GeneratedPost {
  title: string;
  style_theme: string;
  post_caption: string;
  comment_content: string;
  image_prompt: string;
}

export default function Dashboard() {
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [fetchingTopics, setFetchingTopics] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState("");
  const [customTopic, setCustomTopic] = useState("");

  const [generatingPost, setGeneratingPost] = useState(false);
  const [postData, setPostData] = useState<GeneratedPost | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isAiGenerated, setIsAiGenerated] = useState<boolean>(true);
  const [publishing, setPublishing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  // 1. Fetch 5 Trending Topics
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
    if (!res.ok || data.error) throw new Error(data.error || "Failed to fetch topics");
    setTopics(data.topics || []);
  } catch (err: any) {
    setStatus(`❌ Topic Error: ${err.message}`);
  } finally {
    setFetchingTopics(false);
  }
};

  // 2. Generate Caption, Comment & Image Prompt for Chosen Topic
  const handleGeneratePost = async (topicTitle: string) => {
    if (!topicTitle.trim()) return;
    setSelectedTopic(topicTitle);
    setGeneratingPost(true);
    setStatus(null);
    setCopiedPrompt(false);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topicTitle }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Failed to generate post");
      setPostData(data);
    } catch (err: any) {
      setStatus(`❌ Generation Error: ${err.message}`);
    } finally {
      setGeneratingPost(false);
    }
  };

  // Copy image prompt to clipboard
  const handleCopyPrompt = async () => {
    if (!postData?.image_prompt) return;
    await navigator.clipboard.writeText(postData.image_prompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  // Handle image file selection
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setImageFile(file);
    if (file) {
      setImagePreview(URL.createObjectURL(file));
    } else {
      setImagePreview(null);
    }
  };

  // 3. Publish Image + Caption + First Comment
  const handlePublish = async () => {
    if (!postData || !imageFile) {
      setStatus("⚠️ Please generate a post and upload your image first.");
      return;
    }

    setPublishing(true);
    setStatus(null);

    try {
      const formData = new FormData();
      formData.append("image", imageFile);
      formData.append("caption", postData.post_caption);
      formData.append("commentContent", postData.comment_content);
      formData.append("isAiGenerated", String(isAiGenerated));

      const res = await fetch("/api/publish", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Publish failed");

      setStatus(
        `✅ Published to Facebook! Post ID: ${data.postId}${
          data.commentId ? " (+ First Comment Posted)" : ""
        }`
      );
    } catch (err: any) {
      setStatus(`❌ Publish Error: ${err.message}`);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#07090E] text-white p-6 md:p-10 font-sans">
      <header className="max-w-6xl mx-auto mb-8 border-b border-gray-800 pb-5">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
          Code & Prompt Studio
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Trend Discovery → Custom Image Prompt → Auto-Comment Publisher
        </p>
      </header>

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Step 1: Topic Radar */}
        <section className="bg-[#0F1422] p-6 rounded-xl border border-gray-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-cyan-400 uppercase tracking-wide">
                1. Trending Topics
              </h2>
              <p className="text-xs text-gray-400">
                Generate 5 trending dev topics or enter your own below.
              </p>
            </div>
            <button
              onClick={handleFetchTopics}
              disabled={fetchingTopics}
              className="bg-purple-600 hover:bg-purple-500 text-white font-medium px-5 py-2.5 rounded-lg text-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              {fetchingTopics ? "Researching Trends..." : "⚡ Generate 5 Topics"}
            </button>
          </div>

          {/* Optional custom topic input */}
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Or type a custom topic..."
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
                  <h3 className="font-semibold text-sm text-white mt-2 mb-1">{t.title}</h3>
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
            Writing caption, step-by-step comment, and custom image prompt...
          </div>
        )}

        {/* Step 2 & 3: Review Copy, Copy Image Prompt, Upload Image & Publish */}
        {postData && !generatingPost && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left Column: Caption & First Comment */}
            <div className="bg-[#0F1422] p-6 rounded-xl border border-gray-800 space-y-5">
              <div>
                <label className="text-xs font-semibold text-cyan-400 block mb-1.5">
                  2. Facebook Post Caption
                </label>
                <textarea
                  rows={8}
                  value={postData.post_caption}
                  onChange={(e) => setPostData({ ...postData, post_caption: e.target.value })}
                  className="w-full bg-[#181F33] border border-gray-700 rounded-lg p-3 text-sm text-gray-200 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-purple-400 block mb-1.5">
                  3. Automated First Comment (Simple Step-by-Step Breakdown)
                </label>
                <textarea
                  rows={14}
                  value={postData.comment_content}
                  onChange={(e) => setPostData({ ...postData, comment_content: e.target.value })}
                  className="w-full bg-[#181F33] border border-gray-700 rounded-lg p-3 text-sm text-gray-200 focus:outline-none focus:border-purple-400"
                />
              </div>
            </div>

            {/* Right Column: Image Prompt + Upload + Publish */}
            <div className="bg-[#0F1422] p-6 rounded-xl border border-gray-800 space-y-5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-cyan-400">
                    4. Unique Image Prompt
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono bg-purple-900/60 text-purple-300 px-2 py-0.5 rounded border border-purple-500/30">
                      {postData.style_theme}
                    </span>
                    <button
                      onClick={handleCopyPrompt}
                      className="text-xs bg-gray-800 hover:bg-gray-700 border border-gray-600 px-2.5 py-1 rounded text-white cursor-pointer"
                    >
                      {copiedPrompt ? "✅ Copied!" : "📋 Copy Prompt"}
                    </button>
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={postData.image_prompt}
                  onChange={(e) => setPostData({ ...postData, image_prompt: e.target.value })}
                  className="w-full bg-[#181F33] border border-gray-700 rounded-lg p-3 text-xs font-mono text-gray-300 focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Upload Generated Image */}
              <div>
                <label className="text-xs font-semibold text-cyan-400 block mb-1.5">
                  5. Upload Your Generated Image
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="block w-full text-xs text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-600 file:text-white hover:file:bg-purple-500 cursor-pointer bg-[#181F33] border border-gray-700 rounded-lg p-2"
                />

                {imagePreview && (
                  <div className="mt-4 w-full aspect-square rounded-lg overflow-hidden border border-gray-700 bg-[#0B0F19]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreview}
                      alt="Upload preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              {/* AI Content Toggle */}
              <div className="flex items-center justify-between p-3.5 bg-[#131826] border border-gray-700 rounded-lg">
                <div>
                  <span className="text-xs font-semibold text-white">🤖 AI Content Label</span>
                  <p className="text-[11px] text-gray-400">
                    Disclose to Meta that this post includes AI content.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isAiGenerated}
                  onChange={(e) => setIsAiGenerated(e.target.checked)}
                  className="w-4 h-4 accent-cyan-500 cursor-pointer"
                />
              </div>

              {/* Publish Button */}
              <button
                onClick={handlePublish}
                disabled={publishing || !imageFile}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-lg text-sm transition-all shadow-lg disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                {publishing
                  ? "Publishing Post & First Comment..."
                  : "🚀 Publish Post + Auto-Comment to Facebook"}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}