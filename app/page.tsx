"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnalyticsStats, TopPostBanner } from "@/app/components/AnalyticsSummary";
import { CaptionEditor } from "@/app/components/CaptionEditor";
import { GenerationSettings } from "@/app/components/GenerationSettings";
import { ImagePromptPanel } from "@/app/components/ImagePromptPanel";
import { PublishPanel } from "@/app/components/PublishPanel";
import { StatusBanner, type StatusMessage } from "@/app/components/StatusBanner";
import { StepIndicator } from "@/app/components/StepIndicator";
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
  /** The first line before a suggested hook replaced it, so the swap can be undone. */
  const [originalHook, setOriginalHook] = useState<string | null>(null);

  const [postData, setPostData] = useState<GeneratedPost | null>(null);
  /** True once the current post was published or saved as a draft. */
  const [published, setPublished] = useState(false);

  const [images, setImages] = useState<SelectedImage[]>([]);
  const [shareToInstagram, setShareToInstagram] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [status, setStatus] = useState<StatusMessage | null>(null);

  // Topics shown in earlier batches this session, so "Suggest 5 more" keeps finding new ones.
  const shownTopics = useRef<string[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);

  const hasUnsavedPost = postData !== null && !published;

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
      // Must run after mount: localStorage doesn't exist during server rendering, and reading it
      // in the first render would make the server and browser HTML disagree (hydration mismatch).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setSettings(readOptions(JSON.parse(saved)));
    } catch {
      // ignore unreadable settings
    }
  }, []);

  // Ask before closing or reloading the tab while a post hasn't been published or saved.
  useEffect(() => {
    if (!hasUnsavedPost) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedPost]);

  const updateSettings = (next: GenerationOptions) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // storage can be full or blocked; settings still apply for this visit
    }
  };

  // ------------------------------------------------------------------ images

  const addImages = (files: File[]) => {
    setImages((prev) => [...prev, ...files.map((file) => ({ file, previewUrl: URL.createObjectURL(file) }))]);
  };

  const removeImage = (index: number) => {
    setImages((prev) => {
      URL.revokeObjectURL(prev[index].previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const clearImages = () => {
    setImages((prev) => {
      prev.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      return [];
    });
  };

  // ------------------------------------------------------------------ topics & posts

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
      setStatus({ kind: "error", text: `Couldn't get ideas: ${errorMessage(err)}` });
    } finally {
      setFetchingTopics(false);
    }
  };

  const handleGeneratePost = async (topicTitle: string, topicFormat?: string) => {
    if (!topicTitle.trim() || generatingPost) return;
    if (
      hasUnsavedPost &&
      !window.confirm(
        "Start a new post? The current caption, image prompt and selected images will be replaced."
      )
    ) {
      return;
    }

    setSelectedTopic(topicTitle);
    setGeneratingPost(true);
    setStatus(null);
    setHookOptions([]);
    setOriginalHook(null);
    setPublished(false);
    clearImages(); // images from the previous post don't belong to the new one
    // Jump down to where the post will appear.
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));

    try {
      setPostData(
        await postJson<GeneratedPost>("/api/generate", {
          topic: topicTitle,
          // A format picked in the settings wins over the one suggested with the topic.
          options: { ...settings, formatId: settings.formatId ?? topicFormat },
        })
      );
    } catch (err) {
      setStatus({ kind: "error", text: `Couldn't write the post: ${errorMessage(err)}` });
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
      setStatus({ kind: "error", text: `Couldn't write new first lines: ${errorMessage(err)}` });
    } finally {
      setLoadingHooks(false);
    }
  };

  const setFirstLine = (line: string) => {
    setPostData((prev) => {
      if (!prev) return prev;
      const lines = prev.post_caption.split("\n");
      lines[0] = line;
      return { ...prev, post_caption: lines.join("\n") };
    });
  };

  const applyHook = (newHook: string) => {
    if (!postData) return;
    // Remember the first line from before the first swap, so "Undo" goes back to it.
    if (originalHook === null) setOriginalHook(postData.post_caption.split("\n")[0] ?? "");
    setFirstLine(newHook);
  };

  const restoreHook = () => {
    if (originalHook === null) return;
    setFirstLine(originalHook);
    setOriginalHook(null);
  };

  const handleChangeImageStyle = async () => {
    if (!postData) return;
    setChangingStyle(true);
    setStatus(null);
    try {
      const data = await postJson<
        Pick<GeneratedPost, "style_theme" | "image_style" | "image_prompt" | "reference_photo" | "graphic_text">
      >("/api/generate", {
        topic: selectedTopic || postData.title,
        mode: "image_only",
        excludeStyle: postData.style_theme,
        graphicText: postData.graphic_text, // keep the same words on the image
        // Keep the post's format (and reference photo); use the image style picked in the settings.
        options: { ...settings, formatId: postData.post_format_id },
      });
      // reference_photo is left out for cheatsheet cards, so clear it explicitly.
      setPostData((prev) => (prev ? { ...prev, ...data, reference_photo: data.reference_photo } : prev));
    } catch (err) {
      setStatus({ kind: "error", text: `Couldn't change the look: ${errorMessage(err)}` });
    } finally {
      setChangingStyle(false);
    }
  };

  // ------------------------------------------------------------------ publishing

  const handlePublish = async (publishMode: "publish" | "draft") => {
    if (!postData || images.length === 0) {
      setStatus({ kind: "warning", text: "Write a post and add at least one image first." });
      return;
    }
    if (!postData.post_caption.trim()) {
      setStatus({ kind: "warning", text: "The caption is empty." });
      return;
    }

    if (publishMode === "publish") {
      const targets = shareToInstagram ? "Facebook and Instagram" : "Facebook";
      if (!window.confirm(`Publish this post to ${targets} now? It goes public right away.`)) return;
    }

    setPublishing(true);
    setStatus({
      kind: "info",
      text: publishMode === "draft" ? "Saving the draft..." : "Publishing... this can take up to a minute.",
    });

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

      setPublished(true);
      const what = data.imageCount > 1 ? `Carousel (${data.imageCount} slides)` : "Post";
      if (publishMode === "draft") {
        setStatus({ kind: "success", text: `${what} saved as a Facebook draft. Find it in Meta Business Suite.` });
        return;
      }

      if (data.igPostId) {
        setStatus({ kind: "success", text: `${what} published to Facebook and Instagram.` });
      } else if (data.igError) {
        setStatus({
          kind: "warning",
          text: `${what} published to Facebook, but Instagram failed: ${data.igError}`,
        });
      } else {
        setStatus({ kind: "success", text: `${what} published to Facebook.` });
      }
      loadAnalytics();
    } catch (err) {
      setStatus({ kind: "error", text: `Couldn't publish: ${errorMessage(err)}` });
    } finally {
      setPublishing(false);
    }
  };

  const steps = [
    { target: "step-topic", label: "Choose a topic", done: postData !== null, available: true },
    { target: "step-caption", label: "Review the caption", done: postData !== null, available: postData !== null },
    { target: "step-image", label: "Make & add the image", done: images.length > 0, available: postData !== null },
    { target: "step-publish", label: "Publish", done: published, available: postData !== null },
  ];

  return (
    <main className="min-h-screen bg-[#07090E] text-white p-4 sm:p-6 md:p-10 font-sans">
      <header className="max-w-6xl mx-auto mb-6 border-b border-gray-800 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
            Code & Prompt Studio
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Pick a topic → review the post → make the image → publish to Facebook & Instagram
          </p>
        </div>
        <AnalyticsStats analytics={analytics} />
      </header>

      <div className="max-w-6xl mx-auto space-y-6">
        <StatusBanner status={status} onDismiss={() => setStatus(null)} />

        <StepIndicator steps={steps} />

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

        <div ref={resultsRef} className="scroll-mt-24">
          {generatingPost && (
            <div
              role="status"
              className="p-10 text-center bg-[#0F1422] rounded-xl border border-gray-800 space-y-2"
            >
              <p className="text-cyan-400 animate-pulse">
                Writing &ldquo;{selectedTopic}&rdquo;: drafting, fact-checking and preparing the image prompt...
              </p>
              <p className="text-xs text-gray-500">This usually takes under a minute.</p>
            </div>
          )}

          {!postData && !generatingPost && (
            <div className="p-8 text-center text-sm text-gray-500 rounded-xl border border-dashed border-gray-800">
              Your post will appear here. Pick an idea above or type your own topic.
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
                onRestoreHook={originalHook !== null ? restoreHook : undefined}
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
                  onAddImages={addImages}
                  onRemoveImage={removeImage}
                  onShareToInstagramChange={setShareToInstagram}
                  onPublish={handlePublish}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
