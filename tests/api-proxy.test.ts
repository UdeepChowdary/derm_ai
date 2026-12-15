// @vitest-environment node
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import sharp from "sharp";
import { POST as analyzeHandler } from "@/app/api/analyze/route";
import { GET as uvHandler } from "@/app/api/uv/route";

describe("Server API Proxy Routes", () => {
  describe("POST /api/analyze", () => {
    it("returns 400 if 'file' is missing from request", async () => {
      const formData = new FormData();
      formData.append("model", "autoderm_v2_2");

      const req = new NextRequest("http://localhost:3000/api/analyze", {
        method: "POST",
        body: formData,
      });

      const response = await analyzeHandler(req);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.message).toContain("Missing required 'file'");
    });

    it("handles invalid image bytes gracefully with 400", async () => {
      const formData = new FormData();
      const dummyFile = new File(["sample image bytes"], "test.jpg", { type: "image/jpeg" });
      formData.append("file", dummyFile);

      const req = new NextRequest("http://localhost:3000/api/analyze", {
        method: "POST",
        body: formData,
      });

      const response = await analyzeHandler(req);
      const data = await response.json();

      expect([400, 422]).toContain(response.status);
      expect(data.success).toBe(false);
    });

    it("runs local ONNX skin inference on a valid image without an external API key", async () => {
      const pngBuffer = await sharp({
        create: {
          width: 224,
          height: 224,
          channels: 3,
          background: { r: 210, g: 165, b: 140 },
        },
      })
        .png()
        .toBuffer();

      const formData = new FormData();
      formData.append(
        "file",
        new File([new Uint8Array(pngBuffer)], "skin-sample.png", {
          type: "image/png",
        })
      );

      const req = new NextRequest("http://localhost:3000/api/analyze", {
        method: "POST",
        body: formData,
      });

      const response = await analyzeHandler(req);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.provider).toBe("local");
      expect(Array.isArray(data.predictions)).toBe(true);
      expect(data.predictions.length).toBeGreaterThan(0);
      expect(typeof data.predictions[0].name).toBe("string");
      expect(typeof data.predictions[0].confidence).toBe("number");
      expect(typeof data.fitzpatrick).toBe("number");
    }, 30000);
  });

  describe("GET /api/uv", () => {
    it("returns 400 if coordinates are missing", async () => {
      const req = new NextRequest("http://localhost:3000/api/uv", {
        method: "GET",
      });

      const response = await uvHandler(req);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
    });

    it("returns environmental data for valid coordinates", async () => {
      const req = new NextRequest("http://localhost:3000/api/uv?lat=37.7749&lon=-122.4194", {
        method: "GET",
      });

      const response = await uvHandler(req);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.uv).toBeDefined();
      expect(typeof data.uv.index).toBe("number");
      expect(data.pollution).toBeDefined();
      expect(typeof data.pollution.aqi).toBe("number");
    });
  });
});
