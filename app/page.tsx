"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnalyticsStats, TopPostBanner } from "@/app/components/AnalyticsSummary";
import { CaptionEditor } from "@/app/components/CaptionEditor";
import { GenerationSettings } from "@/app/components/GenerationSettings";
import { ImagePromptPanel } from "@/app/components/ImagePromptPanel";
import { PublishPanel } from "@/app/components/PublishPanel";
import { TopicPicker } from "@/app/components/TopicPicker";
import { postJson, requestJson } from "@/lib/apiClient";
import { DEFAULT_OPTIONS, readOptions, type GenerationOptions } from "@/lib/contentRules";
import { errorMessage } from "@/lib/errors";
import type {
  AnalyticsData,
  GeneratedPost,
  HookOption,
  SelectedImage,
  TopicItem,
} from "@/lib/types";

const SETTINGS_KEY = "codeprompt.settings";

interface PublishResult {
  imageCount: number;
  postId: string;
  igPostId: string | null;
  igError: string | null;
}

export default function Dashboard() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [settings, setSettings] = useState<GenerationOptions>(DEFAULT_OPTIONS);

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [fetchingTopics, setFetchingTopics] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState("");

  const [generatingPost, setGeneratingPost] = useState(false);
  const [changingStyle, setChangingStyle] = useState(false);
  const [loadingHooks, setLoadingHooks] = useState(false);
  const [hookOptions, setHookOptions] = useState<HookOption[]>([]);

  const [postData, setPostData] = useState<GeneratedPost | null>(null);

  const [images, setImages] = useState<SelectedImage[]>([]);
  const [shareToInstagram, setShareToInstagram] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  // Topics shown in earlier batches this session, so "Generate 5 Topics" keeps finding new ones.
  const shownTopics = useRef<string[]>([]);

  const loadAnalytics = useCallback(async () => {
    try {
      setAnalytics(await requestJson<AnalyticsData>("/api/analytics"));
    } catch {
      // Analytics are optional; ignore failures.
    }
  }, []);

  // Initial load: set state from the async callback (not synchronously in the effect),
  // and ignore the result if the component unmounted first.
  useEffect(() => {
    let cancelled = false;
    requestJson<AnalyticsData>("/api/analytics")
      .then((data) => {
        if (!cancelled) setAnalytics(data);
      })
      .catch(() => {
        // Analytics are optional; ignore failures.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Remember the post settings in this browser.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) setSettings(readOptions(JSON.parse(saved)));
    } catch {
      // ignore unreadable settings
    }
  }, []);

  const updateSettings = (next: GenerationOptions) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // storage can be full or blocked; settings still apply for this visit
    }
  };

  const replaceImages = (files: File[]) => {
    setImages((prev) => {
      prev.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      return files.map((file) => ({ file, previewUrl: URL.createObjectURL(file) }));
    });
  };

  const handleFetchTopics = async () => {
    setFetchingTopics(true);
    setStatus(null);
    try {
      const data = await postJson<{ topics: TopicItem[] }>("/api/topics", {
        excludeTopics: shownTopics.current.slice(-50),
        options: settings,
      });
      setTopics(data.topics);
      shownTopics.current.push(...data.topics.map((t) => t.title));
    } catch (err) {
      setStatus(`❌ Topic Error: ${errorMessage(err)}`);
    } finally {
      setFetchingTopics(false);
    }
  };

  const handleGeneratePost = async (topicTitle: string, topicFormat?: string) => {
    if (!topicTitle.trim() || generatingPost) return;
    setSelectedTopic(topicTitle);
    setGeneratingPost(true);
    setStatus(null);
    setHookOptions([]);
    replaceImages([]); // images from the previous post don't belong to the new one

    try {
      setPostData(
        await postJson<GeneratedPost>("/api/generate", {
          topic: topicTitle,
          // A format picked in the settings wins over the one suggested with the topic.
          options: { ...settings, formatId: settings.formatId ?? topicFormat },
        })
      );
    } catch (err) {
      setStatus(`❌ Generation Error: ${errorMessage(err)}`);
    } finally {
      setGeneratingPost(false);
    }
  };

  const handleGenerateHooks = async () => {
    if (!postData) return;
    setLoadingHooks(true);
    try {
      const data = await postJson<{ hooks: HookOption[] }>("/api/generate", {
        topic: selectedTopic || postData.title,
        mode: "hooks_only",
        currentCaption: postData.post_caption,
        options: settings,
      });
      setHookOptions(data.hooks);
    } catch (err) {
      setStatus(`❌ Hook Error: ${errorMessage(err)}`);
    } finally {
      setLoadingHooks(false);
    }
  };

  const applyHook = (newHook: string) => {
    setPostData((prev) => {
      if (!prev) return prev;
      const lines = prev.post_caption.split("\n");
      lines[0] = newHook;
      return { ...prev, post_caption: lines.join("\n") };
    });
  };

  const handleChangeImageStyle = async () => {
    if (!postData) return;
    setChangingStyle(true);
    setStatus(null);
    try {
      const data = await postJson<Pick<GeneratedPost, "style_theme" | "image_style" | "image_prompt" | "reference_photo" | "graphic_text">>(
        "/api/generate",
        {
          topic: selectedTopic || postData.title,
          mode: "image_only",
          excludeStyle: postData.style_theme,
          graphicText: postData.graphic_text, // keep the same words on the image
          // Keep the post's format (and reference photo); use the image style picked in the settings.
          options: { ...settings, formatId: postData.post_format_id },
        }
      );
      // reference_photo is left out for cheatsheet cards, so clear it explicitly.
      setPostData((prev) => (prev ? { ...prev, ...data, reference_photo: data.reference_photo } : prev));
    } catch (err) {
      setStatus(`❌ Style Change Error: ${errorMessage(err)}`);
    } finally {
      setChangingStyle(false);
    }
  };

  const handlePublish = async (publishMode: "publish" | "draft") => {
    if (!postData || images.length === 0) {
      setStatus("⚠️ Please generate a post and upload at least one image first.");
      return;
    }

    if (publishMode === "publish") {
      const targets = shareToInstagram ? "Facebook and Instagram" : "Facebook";
      if (!window.confirm(`Publish this post to ${targets} now? This is public right away.`)) return;
    }

    setPublishing(true);
    setStatus(null);

    try {
      const formData = new FormData();
      images.forEach((img) => formData.append("images", img.file));
      formData.append("caption", postData.post_caption);
      formData.append("publishMode", publishMode);
      formData.append("shareToInstagram", String(shareToInstagram));

      const data = await requestJson<PublishResult>("/api/publish", {
        method: "POST",
        body: formData,
      });

      const typeLabel = data.imageCount > 1 ? `Carousel (${data.imageCount} slides)` : "Post";
      if (publishMode === "draft") {
        setStatus(`📝 Saved ${typeLabel} as Facebook Draft! ID: ${data.postId}`);
        return;
      }

      if (data.igPostId) {
        setStatus(
          `✅ Published ${typeLabel} to Facebook (${data.postId}) & Instagram (${data.igPostId}) with AI Content = true!`
        );
      } else if (data.igError) {
        setStatus(
          `⚠️ Published ${typeLabel} to Facebook (${data.postId}), but Instagram failed: ${data.igError}`
        );
      } else {
        setStatus(`✅ Published ${typeLabel} to Facebook! Post ID: ${data.postId}`);
      }
      loadAnalytics();
    } catch (err) {
      setStatus(`❌ Publish Error: ${errorMessage(err)}`);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#07090E] text-white p-6 md:p-10 font-sans">
      <header className="max-w-6xl mx-auto mb-6 border-b border-gray-800 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
            Code & Prompt Studio
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            AI prompts · dev tools · cheatsheets → Facebook & Instagram
          </p>
        </div>
        <AnalyticsStats analytics={analytics} />
      </header>

      <div className="max-w-6xl mx-auto space-y-6">
        <TopPostBanner analytics={analytics} />

        <GenerationSettings settings={settings} onChange={updateSettings} />

        <TopicPicker
          topics={topics}
          selectedTopic={selectedTopic}
          fetchingTopics={fetchingTopics}
          generatingPost={generatingPost}
          onFetchTopics={handleFetchTopics}
          onPickTopic={handleGeneratePost}
        />

        {status && (
          <div role="status" className="p-3.5 bg-gray-800/90 rounded-lg text-sm border border-gray-700">
            {status}
          </div>
        )}

        {generatingPost && (
          <div className="p-10 text-center text-cyan-400 bg-[#0F1422] rounded-xl border border-gray-800 animate-pulse">
            Writing the post, checking its facts and drafting the image prompt...
          </div>
        )}

        {postData && !generatingPost && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <CaptionEditor
              caption={postData.post_caption}
              postFormat={postData.post_format}
              warnings={postData.warnings}
              factCheck={postData.fact_check}
              hookOptions={hookOptions}
              loadingHooks={loadingHooks}
              onCaptionChange={(post_caption) =>
                setPostData((prev) => (prev ? { ...prev, post_caption } : prev))
              }
              onGenerateHooks={handleGenerateHooks}
              onApplyHook={applyHook}
            />

            <div className="bg-[#0F1422] p-6 rounded-xl border border-gray-800 space-y-5">
              <ImagePromptPanel
                styleTheme={postData.style_theme}
                imagePrompt={postData.image_prompt}
                referencePhoto={postData.reference_photo}
                imageStyle={postData.image_style}
                graphicText={postData.graphic_text}
                changingStyle={changingStyle}
                onChangeStyle={handleChangeImageStyle}
                onPromptChange={(image_prompt) =>
                  setPostData((prev) => (prev ? { ...prev, image_prompt } : prev))
                }
              />
              <PublishPanel
                images={images}
                shareToInstagram={shareToInstagram}
                publishing={publishing}
                onImagesChange={replaceImages}
                onShareToInstagramChange={setShareToInstagram}
                onPublish={handlePublish}
              />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
