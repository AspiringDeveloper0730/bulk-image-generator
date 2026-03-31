import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type GenerationMode =
  | "from_scratch"
  | "from_existing_images"
  | "from_prompt_template";

type RequestBody = {
  sku?: string;
  imageCount?: number;
  mode?: GenerationMode;
  prompt?: string | null;
  templateId?: string | null;
  sourceImageName?: string | null;
};

type ProductOnboardingRow = {
  product_name: string;
  construction_details: string;
  fit_characteristics: string;
  colorways: string;
  seams_placement: string;
  fabric_type: string;
  reference_images: string[];
};

function buildStrictPrompt(
  row: ProductOnboardingRow,
  extraPrompt: string | null | undefined,
) {
  const promptSections = [
    `Generate an image of ${row.product_name} with the following strict specifications:`,
    `- Construction details: ${row.construction_details}`,
    `- Fit characteristics: ${row.fit_characteristics}`,
    `- Colorways: ${row.colorways}`,
    `- Seams placement: ${row.seams_placement}`,
    `- Fabric type: ${row.fabric_type}`,
  ];

  if (extraPrompt?.trim()) {
    promptSections.push(`- Additional direction: ${extraPrompt.trim()}`);
  }

  return promptSections.join("\n");
}

function extractImageDataUrl(geminiResponse: unknown): string | null {
  if (
    !geminiResponse ||
    typeof geminiResponse !== "object" ||
    !("candidates" in geminiResponse)
  ) {
    return null;
  }

  const candidates = (geminiResponse as { candidates?: unknown[] }).candidates;
  if (!Array.isArray(candidates)) {
    return null;
  }

  for (const candidate of candidates) {
    const parts = (candidate as { content?: { parts?: unknown[] } }).content
      ?.parts;
    if (!Array.isArray(parts)) {
      continue;
    }

    for (const part of parts) {
      const inlineData = (
        part as {
          inlineData?: { mimeType?: string; data?: string };
        }
      ).inlineData;
      if (inlineData?.data && inlineData?.mimeType) {
        return `data:${inlineData.mimeType};base64,${inlineData.data}`;
      }
    }
  }

  return null;
}

async function generateOneImage(
  apiKey: string,
  model: string,
  prompt: string,
  referenceImages: string[],
) {
  const contents = [
    {
      role: "user",
      parts: [
        { text: prompt },
        ...referenceImages.map((imageDataUrl) => {
          const match = imageDataUrl.match(/^data:(.*?);base64,(.*)$/);
          return {
            inlineData: {
              mimeType: match?.[1] ?? "image/png",
              data: match?.[2] ?? "",
            },
          };
        }),
      ],
    },
  ];

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
    },
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Gemini request failed: ${text}`);
  }

  const payload = (await response.json()) as unknown;
  const imageDataUrl = extractImageDataUrl(payload);
  if (!imageDataUrl) {
    throw new Error("Gemini did not return an image.");
  }

  return imageDataUrl;
}

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const geminiModel =
    process.env.GEMINI_IMAGE_MODEL ??
    "gemini-3-pro-image-preview";

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { error: "Missing Supabase env vars." },
      { status: 500 },
    );
  }

  if (!geminiApiKey) {
    return NextResponse.json(
      { error: "Missing GEMINI_API_KEY in env." },
      { status: 500 },
    );
  }

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const sku = body.sku?.trim();
  const imageCountRaw = Number(body.imageCount ?? 0);
  const imageCount = Math.max(1, Math.min(20, Number.isFinite(imageCountRaw) ? imageCountRaw : 1));
  const mode = body.mode ?? "from_scratch";

  if (!sku) {
    return NextResponse.json({ error: "SKU is required." }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  const { data: product, error: productError } = await supabase
    .from("product_onboarding")
    .select(
      "product_name,construction_details,fit_characteristics,colorways,seams_placement,fabric_type,reference_images",
    )
    .eq("sku", sku)
    .single<ProductOnboardingRow>();

  if (productError || !product) {
    return NextResponse.json(
      { error: `No product onboarding record found for SKU: ${sku}` },
      { status: 404 },
    );
  }

  const strictPrompt = buildStrictPrompt(product, body.prompt);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const images: string[] = [];
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };

      try {
        sendEvent({
          type: "start",
          mode,
          prompt: strictPrompt,
          total: imageCount,
        });

        for (let i = 0; i < imageCount; i += 1) {
          const image = await generateOneImage(
            geminiApiKey,
            geminiModel,
            strictPrompt,
            product.reference_images ?? [],
          );
          images.push(image);

          sendEvent({
            type: "image",
            index: i + 1,
            total: imageCount,
            image,
          });
        }

        const { error: insertError } = await supabase
          .from("generation_requests")
          .insert({
            sku,
            image_count: imageCount,
            mode,
            prompt: strictPrompt,
            template_id: body.templateId ?? null,
            source_image_name: body.sourceImageName ?? null,
          });

        if (insertError) {
          throw new Error(insertError.message);
        }

        sendEvent({
          type: "complete",
          message: "Bulk images generated successfully.",
          mode,
          prompt: strictPrompt,
          total: imageCount,
        });
      } catch (error) {
        sendEvent({
          type: "error",
          error:
            error instanceof Error
              ? error.message
              : "Unknown generation error.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
