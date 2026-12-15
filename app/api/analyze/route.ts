import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  analyzeSkinWithLocalModel,
  InvalidSkinImageError,
} from "@/lib/local-skin-model";

export const runtime = "nodejs";

const ANALYSIS_PROVIDER = (
  process.env.ANALYSIS_PROVIDER || "local"
).toLowerCase();
const DEFAULT_AUTODERM_API_URL = "https://api.autoderm.ai/v1/infer-diseases/v1";
const AUTODERM_API_URL =
  process.env.AUTODERM_API_URL ||
  process.env.NEXT_PUBLIC_AUTODERM_API_URL ||
  DEFAULT_AUTODERM_API_URL;
const AUTODERM_API_KEY =
  process.env.AUTODERM_API_KEY ||
  process.env.NEXT_PUBLIC_AUTODERM_API_KEY ||
  "";

interface AutodermV2Prediction {
  disease?: string;
  name?: string;
  confidence?: number;
  icd_10?: string;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") || formData.get("image");

    if (!file || typeof file === "string") {
      return NextResponse.json(
        { success: false, message: "Missing required 'file' parameter in FormData" },
        { status: 400 }
      );
    }

    if (ANALYSIS_PROVIDER !== "autoderm") {
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const inference = await analyzeSkinWithLocalModel(buffer);

        return NextResponse.json({
          success: true,
          message: "OK",
          id: crypto.randomUUID(),
          predictions: inference.predictions,
          fitzpatrick: inference.fitzpatrick,
          provider: "local",
          model: inference.model,
        });
      } catch (err) {
        if (err instanceof InvalidSkinImageError) {
          return NextResponse.json(
            {
              success: false,
              message: err.message,
            },
            { status: 400 }
          );
        }
        throw err;
      }
    }

    const { searchParams } = new URL(request.url);
    const anonFilter =
      (formData.get("anon_filter") as string) ||
      searchParams.get("anon_filter") ||
      "false";

    // If no server-side API key is present, signal demo mode to the client
    if (!AUTODERM_API_KEY) {
      return NextResponse.json(
        {
          success: false,
          demoMode: true,
          message: "DEMO_MODE: No Autoderm API key configured on the server.",
        },
        { status: 200 }
      );
    }

    // Build outbound FormData matching Autoderm API v2 (/v1/infer-diseases/v1 expects 'image')
    const outboundFormData = new FormData();
    outboundFormData.append("image", file);

    const queryParams = new URLSearchParams({
      include_skin_tone: "true",
      require_anonymous: anonFilter === "true" ? "true" : "false",
    });

    const targetUrl = `${AUTODERM_API_URL}?${queryParams.toString()}`;

    const apiResponse = await fetch(targetUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${AUTODERM_API_KEY}`,
      },
      body: outboundFormData,
    });

    if (!apiResponse.ok) {
      const errorText = await apiResponse.text();
      let errorJson: Record<string, unknown> | null = null;
      try {
        errorJson = JSON.parse(errorText) as Record<string, unknown>;
      } catch {
        // Raw text response
      }

      const detail =
        (typeof errorJson?.detail === "string" && errorJson.detail) ||
        (typeof errorJson?.message === "string" && errorJson.message) ||
        (typeof errorJson?.error === "string" && errorJson.error) ||
        errorText ||
        "Autoderm API error";

      return NextResponse.json(
        {
          success: false,
          status: apiResponse.status,
          message: detail,
          error: errorJson || errorText,
        },
        { status: apiResponse.status }
      );
    }

    const data = (await apiResponse.json()) as {
      predictions?: AutodermV2Prediction[];
      skin_tone?: { fitzpatrick?: number; prediction?: number } | null;
      id?: string;
    };

    const predictions = Array.isArray(data.predictions)
      ? data.predictions.map((p) => {
          const label = p.name || p.disease || "Unknown Condition";
          return {
            name: label,
            confidence: typeof p.confidence === "number" ? p.confidence : 0,
            icd: p.icd_10 || "N/A",
            readMoreUrl: `https://www.firstderm.com/?s=${encodeURIComponent(label)}`,
            classificationId: p.disease || "",
          };
        })
      : [];

    const fitzpatrick =
      data.skin_tone?.fitzpatrick ?? data.skin_tone?.prediction ?? 3;

    return NextResponse.json({
      success: true,
      message: "OK",
      id: data.id || crypto.randomUUID(),
      predictions,
      fitzpatrick,
    });
  } catch (error: unknown) {
    console.error("Error in /api/analyze proxy route:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error during analysis proxy";
    return NextResponse.json(
      {
        success: false,
        message,
      },
      { status: 500 }
    );
  }
}
