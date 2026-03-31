"use client";

import { FormEvent, useState } from "react";

import DashboardShell from "../components/dashboard-shell";
import { getSupabaseClient, hasSupabaseEnv } from "../../lib/supabase/client";

export default function ProductOnboardingPage() {
  const [sku, setSku] = useState("");
  const [productName, setProductName] = useState("");
  const [constructionDetails, setConstructionDetails] = useState("");
  const [fitCharacteristics, setFitCharacteristics] = useState("");
  const [colorways, setColorways] = useState("");
  const [seamsPlacement, setSeamsPlacement] = useState("");
  const [fabricType, setFabricType] = useState("");
  const [referenceImageFiles, setReferenceImageFiles] = useState<File[]>([]);
  const [referenceImageCount, setReferenceImageCount] = useState(0);
  const [status, setStatus] = useState("Ready");
  const [isSaving, setIsSaving] = useState(false);

  const fileToDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
          return;
        }
        reject(new Error("Failed to convert file to data URL."));
      };
      reader.onerror = () => reject(new Error("Failed to read file."));
      reader.readAsDataURL(file);
    });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!hasSupabaseEnv) {
      setStatus(
        "Missing env vars: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY",
      );
      return;
    }

    setIsSaving(true);
    setStatus("Saving...");

    try {
      const referenceImages = await Promise.all(
        referenceImageFiles.map((file) => fileToDataUrl(file)),
      );

      const supabase = getSupabaseClient();
      const { error } = await supabase.from("product_onboarding").insert({
        sku: sku.trim(),
        product_name: productName.trim(),
        reference_images: referenceImages,
        construction_details: constructionDetails.trim(),
        fit_characteristics: fitCharacteristics.trim(),
        colorways: colorways.trim(),
        seams_placement: seamsPlacement.trim(),
        fabric_type: fabricType.trim(),
      });

      if (error) {
        throw new Error(error.message);
      }

      setStatus("Product onboarding saved to Supabase.");
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to save product onboarding.";
      setStatus(`Save failed: ${message}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardShell>
      <div className="mx-auto max-w-6xl rounded-xl border border-black/10 bg-white p-6">
        <h1 className="text-2xl font-semibold">Product Onboarding</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Add product details to drive accurate generation.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="sku">
              SKU
            </label>
            <input
              id="sku"
              value={sku}
              onChange={(event) => setSku(event.target.value)}
              className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black"
              placeholder="Example: SKU-10045"
              required
            />
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="productName"
            >
              Product Name
            </label>
            <input
              id="productName"
              value={productName}
              onChange={(event) => setProductName(event.target.value)}
              className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black"
              placeholder="Example: Men's Utility Jacket"
              required
            />
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="referenceImages"
            >
              Reference Images
            </label>
            <input
              id="referenceImages"
              type="file"
              accept="image/*"
              multiple
              className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                setReferenceImageFiles(files);
                setReferenceImageCount(files.length);
              }}
            />
            <p className="mt-1 text-xs text-zinc-500">
              {referenceImageCount} image(s) selected
            </p>
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="constructionDetails"
            >
              Construction Details
            </label>
            <textarea
              id="constructionDetails"
              value={constructionDetails}
              onChange={(event) => setConstructionDetails(event.target.value)}
              className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black"
              rows={3}
              placeholder="Describe layers, panel cuts, stitching style, and structure."
              required
            />
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="fitCharacteristics"
            >
              Fit Characteristics
            </label>
            <textarea
              id="fitCharacteristics"
              value={fitCharacteristics}
              onChange={(event) => setFitCharacteristics(event.target.value)}
              className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black"
              rows={3}
              placeholder="Describe silhouette, tight/relaxed areas, and drape behavior."
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="colorways">
              Colorways
            </label>
            <input
              id="colorways"
              value={colorways}
              onChange={(event) => setColorways(event.target.value)}
              className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black"
              placeholder="Example: Black/White, Navy/Teal, Rust"
              required
            />
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="seamsPlacement"
            >
              Seams Placement
            </label>
            <textarea
              id="seamsPlacement"
              value={seamsPlacement}
              onChange={(event) => setSeamsPlacement(event.target.value)}
              className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black"
              rows={3}
              placeholder="Describe seam lines: shoulders, side seams, yoke, hem, and sleeve joins."
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="fabricType">
              Fabric Type
            </label>
            <input
              id="fabricType"
              value={fabricType}
              onChange={(event) => setFabricType(event.target.value)}
              className="w-full rounded-md border border-black/20 px-3 py-2 text-sm outline-none focus:border-black"
              placeholder="Example: Cotton twill, Denim, Poly blend knit"
              required
            />
          </div>

          <button
            type="submit"
            className="rounded-md bg-[#5f84d1] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            disabled={isSaving}
          >
            {isSaving ? "Saving..." : "Save Product Onboarding"}
          </button>
        </form>

        <p className="mt-4 text-sm text-zinc-600">{status}</p>
      </div>
    </DashboardShell>
  );
}
