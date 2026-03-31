"use client";

import { FormEvent, useEffect, useState } from "react";

import DashboardShell from "../components/dashboard-shell";
import { getSupabaseClient, hasSupabaseEnv } from "../../lib/supabase/client";

type SubmitResponse = {
  message: string;
  prompt: string;
  mode: GenerationMode;
  images: string[];
};

type StreamEvent =
  | { type: "start"; mode: GenerationMode; prompt: string; total: number }
  | { type: "image"; index: number; total: number; image: string }
  | {
      type: "complete";
      message: string;
      mode: GenerationMode;
      prompt: string;
      total: number;
    }
  | { type: "error"; error: string };

type GenerationMode =
  | "from_scratch"
  | "from_existing_images"
  | "from_prompt_template";

export default function ModelPicGeneratorPage() {
  const [connectionStatus, setConnectionStatus] = useState("Checking Supabase...");
  const [sku, setSku] = useState("");
  const [imageCount, setImageCount] = useState(30);
  const [generationMode, setGenerationMode] =
    useState<GenerationMode>("from_scratch");
  const [prompt, setPrompt] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [sourceImageName, setSourceImageName] = useState("");
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [streamedImages, setStreamedImages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const checkSupabase = async () => {
      if (!hasSupabaseEnv) {
        setConnectionStatus(
          "Missing env vars: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY",
        );
        return;
      }

      try {
        const supabase = getSupabaseClient();
        const { error: supabaseError } = await supabase
          .from("generation_requests")
          .select("id")
          .limit(1);

        if (supabaseError) {
          throw new Error(supabaseError.message);
        }

        setConnectionStatus("Connected to Supabase");
      } catch (caughtError) {
        const message =
          caughtError instanceof Error
            ? caughtError.message
            : "Unknown error while connecting to Supabase.";
        setConnectionStatus(`Supabase connection failed: ${message}`);
      }
    };

    checkSupabase();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setResult(null);
    setStreamedImages([]);
    setIsLoading(true);

    if (!hasSupabaseEnv) {
      setError(
        "Missing env vars: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY",
      );
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/generate-bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: sku.trim(),
          imageCount,
          mode: generationMode,
          prompt: prompt.trim() || null,
          templateId:
            generationMode === "from_prompt_template"
              ? templateId.trim() || null
              : null,
          sourceImageName:
            generationMode === "from_existing_images"
              ? sourceImageName || null
              : null,
        }),
      });

      if (!response.ok) {
        const responseData = (await response.json()) as { error?: string };
        throw new Error(
          responseData.error ?? "Failed to generate images.",
        );
      }

      if (!response.body) {
        throw new Error("Stream response is empty.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let completePayload: SubmitResponse | null = null;
      const collectedImages: string[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) {
            continue;
          }

          const event = JSON.parse(line) as StreamEvent;
          if (event.type === "image") {
            collectedImages.push(event.image);
            setStreamedImages((previous) => [...previous, event.image]);
          }

          if (event.type === "complete") {
            completePayload = {
              message: event.message,
              prompt: event.prompt,
              mode: event.mode,
              images: [],
            };
          }

          if (event.type === "error") {
            throw new Error(event.error);
          }
        }
      }

      setResult({
        message: completePayload?.message ?? "Bulk images generated.",
        prompt: completePayload?.prompt ?? "",
        mode: completePayload?.mode ?? generationMode,
        images: collectedImages,
      });
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unknown error while saving to Supabase.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <DashboardShell>
      <div className="mx-auto max-w-7xl">
        <h1 className="text-2xl font-semibold">Model Pic Generator</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Backend is powered by Supabase.
        </p>

        <p className="mt-4 text-sm">
          <strong>Status:</strong> {connectionStatus}
        </p>

        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-black/10 bg-white p-6 dark:border-white/20 dark:bg-zinc-900 lg:col-span-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="sku">
                  SKU
                </label>
                <input
                  id="sku"
                  className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black dark:border-white/30 dark:bg-zinc-800"
                  value={sku}
                  onChange={(event) => setSku(event.target.value)}
                  placeholder="Example: SKU-10045"
                  required
                />
              </div>

              <div>
                <label
                  className="mb-1 block text-sm font-medium"
                  htmlFor="imageCount"
                >
                  Image Count
                </label>
                <input
                  id="imageCount"
                  type="number"
                  min={1}
                  className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black dark:border-white/30 dark:bg-zinc-800"
                  value={imageCount}
                  onChange={(event) =>
                    setImageCount(Number.parseInt(event.target.value || "1", 10))
                  }
                  required
                />
              </div>

              <div>
                <label
                  className="mb-1 block text-sm font-medium"
                  htmlFor="generationMode"
                >
                  Generation Mode
                </label>
                <select
                  id="generationMode"
                  className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black dark:border-white/30 dark:bg-zinc-800"
                  value={generationMode}
                  onChange={(event) =>
                    setGenerationMode(event.target.value as GenerationMode)
                  }
                >
                  <option value="from_scratch">From Scratch</option>
                  <option value="from_existing_images">From Existing Images</option>
                  <option value="from_prompt_template">From Prompt Template</option>
                </select>
              </div>

              {generationMode === "from_existing_images" && (
                <div>
                  <label
                    className="mb-1 block text-sm font-medium"
                    htmlFor="sourceImage"
                  >
                    Source Image (for adapt mode)
                  </label>
                  <input
                    id="sourceImage"
                    type="file"
                    accept="image/*"
                    className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black dark:border-white/30 dark:bg-zinc-800"
                    onChange={(event) =>
                      setSourceImageName(event.target.files?.[0]?.name ?? "")
                    }
                    required
                  />
                </div>
              )}

              {generationMode === "from_prompt_template" && (
                <input
                  className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black dark:border-white/30 dark:bg-zinc-800"
                  value={templateId}
                  onChange={(event) => setTemplateId(event.target.value)}
                  placeholder="Prompt Template ID"
                  required
                />
              )}

              <button
                type="submit"
                className="rounded-md bg-black px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-white dark:text-black"
                disabled={isLoading}
              >
                {isLoading ? "Generating..." : "Generate Bulk Images"}
              </button>
            </form>

            {error && (
              <div className="mt-4 rounded-md border border-red-400/40 bg-red-100/50 p-3 text-sm dark:bg-red-900/20">
                {error}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-black/10 bg-white p-6 text-zinc-400 dark:border-white/20 dark:bg-zinc-900 lg:col-span-7">
            {isLoading ? (
              <div className="w-full space-y-4">
                <div className="rounded-md border border-blue-400/40 bg-blue-100/50 p-3 text-sm text-zinc-800 dark:bg-blue-900/20 dark:text-zinc-100">
                  <p>
                    <strong>Status:</strong> Generating images...
                  </p>
                  <p>
                    <strong>Generated:</strong> {streamedImages.length} /{" "}
                    {imageCount}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {streamedImages.map((imageUrl, index) => (
                    <img
                      key={`${index + 1}-${imageUrl.slice(0, 24)}`}
                      src={imageUrl}
                      alt={`Generated result ${index + 1}`}
                      className="h-48 w-full rounded-md border border-black/10 object-cover"
                    />
                  ))}
                </div>
              </div>
            ) : result ? (
              <div className="w-full space-y-4">
                <div className="rounded-md border border-emerald-400/40 bg-emerald-100/50 p-3 text-sm text-zinc-800 dark:bg-emerald-900/20 dark:text-zinc-100">
                  <p>
                    <strong>Message:</strong> {result.message}
                  </p>
                  <p>
                    <strong>Prompt:</strong> {result.prompt}
                  </p>
                  <p>
                    <strong>Mode:</strong> {result.mode}
                  </p>
                  <p>
                    <strong>Image Count:</strong> {imageCount}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {streamedImages.map((imageUrl, index) => (
                    <img
                      key={`${index + 1}-${imageUrl.slice(0, 24)}`}
                      src={imageUrl}
                      alt={`Generated result ${index + 1}`}
                      className="h-48 w-full rounded-md border border-black/10 object-cover"
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex min-h-[520px] items-center justify-center">
                <p className="text-center text-lg text-zinc-400">
                  Generated images preview appears here
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
