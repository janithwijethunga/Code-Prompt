"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TopPostBanner } from "@/app/components/AnalyticsSummary";
import { CaptionEditor } from "@/app/components/CaptionEditor";
import { EnginePanel } from "@/app/components/EnginePanel";
import { GenerationSettings } from "@/app/components/GenerationSettings";
import { PenIcon, Spinner } from "@/app/components/icons";
import { ImagePromptPanel } from "@/app/components/ImagePromptPanel";
import { PublishPanel } from "@/app/components/PublishPanel";
import { StatusBanner, type StatusMessage } from "@/app/components/StatusBanner";
import { StepIndicator } from "@/app/components/StepIndicator";
import { TopBar } from "@/app/components/TopBar";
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
  TopicSource,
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

  const handleGeneratePost = async (topicTitle: string, topicFormat?: string, topicSource?: TopicSource) => {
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
          // The idea's source page: the post is written from it.
          source: topicSource,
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
    { target: "step-topic", label: "Topic", done: postData !== null, available: true },
    { target: "step-caption", label: "Caption", done: postData !== null, available: postData !== null },
    { target: "step-image", label: "Image", done: images.length > 0, available: postData !== null },
    { target: "step-publish", label: "Publish", done: published, available: postData !== null },
  ];

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <TopBar analytics={analytics} hasUnsavedPost={hasUnsavedPost} />

      <main className="relative flex-1">
        {/* Soft colored light behind the page header */}
        <div aria-hidden="true" className="aurora pointer-events-none absolute inset-x-0 top-0 h-[560px]" />

        <div className="relative mx-auto max-w-6xl space-y-6 px-4 pt-10 pb-24 sm:px-6 sm:pt-14">
          <div className="space-y-8">
            <div className="max-w-2xl">
              <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Create a <span className="text-brand">post</span>
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-2 sm:text-[15px]">
                Pick a topic, review the caption, make the image, then publish to Facebook and Instagram.
              </p>
            </div>
            <StepIndicator steps={steps} />
          </div>

          <TopPostBanner analytics={analytics} />

          <GenerationSettings settings={settings} onChange={updateSettings} />

          <EnginePanel onStatus={setStatus} />

          <TopicPicker
            topics={topics}
            selectedTopic={selectedTopic}
            fetchingTopics={fetchingTopics}
            generatingPost={generatingPost}
            onFetchTopics={handleFetchTopics}
            onPickTopic={handleGeneratePost}
          />

          <div ref={resultsRef} className="scroll-mt-24">
            {generatingPost && <GeneratingState topic={selectedTopic} />}

            {!postData && !generatingPost && (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center">
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/12 text-violet-300 ring-1 ring-violet-400/25 ring-inset">
                  <PenIcon size={18} />
                </span>
                <p className="text-sm font-medium text-ink">No post yet</p>
                <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-ink-3">
                  Your caption and image prompt will appear here. Pick an idea above or write your own topic.
                </p>
              </div>
            )}

            {postData && !generatingPost && (
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
                <CaptionEditor
                  caption={postData.post_caption}
                  postFormat={postData.post_format}
                  warnings={postData.warnings}
                  factCheck={postData.fact_check}
                  sources={postData.sources}
                  hookOptions={hookOptions}
                  loadingHooks={loadingHooks}
                  onCaptionChange={(post_caption) =>
                    setPostData((prev) => (prev ? { ...prev, post_caption } : prev))
                  }
                  onGenerateHooks={handleGenerateHooks}
                  onApplyHook={applyHook}
                  onRestoreHook={originalHook !== null ? restoreHook : undefined}
                />

                <div className="space-y-6">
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

      <StatusBanner status={status} onDismiss={() => setStatus(null)} />
    </div>
  );
}

/** Placeholder shaped like the finished post, shown while it's being written. */
function GeneratingState({ topic }: { topic: string }) {
  return (
    <div role="status" className="animate-fade-in space-y-4">
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-4">
        <Spinner size={16} className="shrink-0 text-violet-400" />
        <div className="min-w-0">
          <p className="truncate text-sm text-ink">
            Writing <span className="font-medium">&ldquo;{topic}&rdquo;</span>
          </p>
          <p className="text-xs text-ink-3">Drafting, fact-checking and preparing the image prompt. Usually under a minute.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2" aria-hidden="true">
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
          <div className="skeleton h-5 w-40 rounded" />
          <div className="skeleton h-72 w-full rounded-xl" />
          <div className="skeleton h-20 w-full rounded-xl" />
        </div>
        <div className="space-y-6">
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
            <div className="skeleton h-5 w-32 rounded" />
            <div className="skeleton h-32 w-full rounded-xl" />
          </div>
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
            <div className="skeleton h-5 w-48 rounded" />
            <div className="skeleton h-28 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
